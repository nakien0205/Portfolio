import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { evidenceIndex } from "../src/data/evidence.js";
import {
  assertValidEvidenceIndex,
  getEvidenceIntentHashes,
  getEvidenceReleaseBlockers,
  isEvidenceIntentHash,
  validateEvidenceIndex,
} from "../src/data/evidenceSchema.js";

const approvedRecordIds = [
  "alecto",
  "kiosk-recommender",
  "maritime-sar",
  "snake-learning",
];

const withheldRecordIds = [
  "face-attendance",
  "intent-recognition",
  "legal-dataset",
  "speech-emotion",
  "vietnamese-ner",
];

test("the publication data satisfies the complete evidence schema", () => {
  assert.deepEqual(validateEvidenceIndex(evidenceIndex), []);
  assert.equal(assertValidEvidenceIndex(evidenceIndex), evidenceIndex);
  assert.equal(Object.isFrozen(evidenceIndex), true);
  assert.equal(Object.isFrozen(evidenceIndex.records[0].claims[0]), true);
});

test("the schema rejects an incomplete public claim", () => {
  const invalidIndex = structuredClone(evidenceIndex);
  invalidIndex.records[0].claims[0].limitations = [];

  assert.deepEqual(validateEvidenceIndex(invalidIndex), [
    "records[0].claims[0].limitations: must be a non-empty array",
  ]);
  assert.throws(
    () => assertValidEvidenceIndex(invalidIndex),
    /Invalid evidence index/,
  );
});

test("the public inventory is exact, alphabetical, and excludes withheld records", () => {
  assert.deepEqual(
    evidenceIndex.records.map((record) => record.id),
    approvedRecordIds,
  );
  assert.deepEqual(
    evidenceIndex.records.map((record) => record.title),
    ["Alecto", "Kiosk Recommender", "Maritime SAR", "Snake Learning"],
  );

  const serializedPublicData = JSON.stringify(evidenceIndex.records);
  withheldRecordIds.forEach((recordId) => {
    assert.equal(
      serializedPublicData.includes(recordId),
      false,
      `${recordId} must not enter public record data`,
    );
  });
});

test("all 19 public claims have unique approved states and pinned proof", () => {
  const claims = evidenceIndex.records.flatMap((record) => record.claims);
  assert.equal(claims.length, 19);
  assert.equal(new Set(claims.map((claim) => claim.id)).size, claims.length);

  claims.forEach((claim) => {
    assert.match(claim.id, /^[A-Z]{3}-\d{2}$/);
    assert.ok(["reproduced", "source-supported"].includes(claim.verification));
    assert.ok(claim.provenance.length > 0);
    assert.ok(claim.limitations.length > 0);
    assert.ok(claim.proofLinks.length > 0);

    claim.proofLinks.forEach((link) => {
      assert.equal(link.type, "external");
      assert.equal(link.status, "verified");
      assert.match(link.href, /^https:\/\/github\.com\//);
      assert.match(link.sourceVersion, /^[a-f0-9]{40}$/);
      assert.ok(link.href.includes(link.sourceVersion));
      assert.notEqual(link.label.toLowerCase(), "learn more");
    });
  });
});

test("every capability is backed by its declared public records and claims", () => {
  const claimOwners = new Map(
    evidenceIndex.records.flatMap((record) =>
      record.claims.map((claim) => [claim.id, record.id]),
    ),
  );

  evidenceIndex.capabilities.forEach((capability) => {
    assert.ok(capability.recordIds.length > 0);
    assert.ok(capability.claimIds.length > 0);
    capability.claimIds.forEach((claimId) => {
      assert.ok(claimOwners.has(claimId));
      assert.ok(capability.recordIds.includes(claimOwners.get(claimId)));
    });
  });
});

test("direct evidence intent accepts only approved index, section, and record hashes", () => {
  assert.deepEqual(getEvidenceIntentHashes(evidenceIndex), [
    "#evidence",
    "#evidence-ledger",
    "#evidence-professional-links",
    "#evidence-alecto",
    "#evidence-kiosk-recommender",
    "#evidence-maritime-sar",
    "#evidence-snake-learning",
  ]);

  getEvidenceIntentHashes(evidenceIndex).forEach((hash) => {
    assert.equal(isEvidenceIntentHash(hash, evidenceIndex), true);
  });

  [
    "",
    "#",
    "#evidence-face-attendance",
    "#evidence-unknown",
    "#evidence-alecto-extra",
    "#Evidence",
  ].forEach((hash) => {
    assert.equal(isEvidenceIntentHash(hash, evidenceIndex), false);
  });
});

test("metric-bearing claims retain their exact non-production boundaries", () => {
  const claims = new Map(
    evidenceIndex.records.flatMap((record) =>
      record.claims.map((claim) => [claim.id, claim]),
    ),
  );

  assert.match(claims.get("KSK-04").text, /seed-42 synthetic replay/i);
  assert.match(
    claims.get("KSK-04").limitations.join(" "),
    /not sales or causal uplift/i,
  );
  assert.match(
    claims.get("SNK-04").limitations.join(" "),
    /one training seed/i,
  );
  assert.match(
    claims.get("SNK-04").limitations.join(" "),
    /collision_mask_v1/i,
  );
  assert.match(
    claims.get("SNK-04").limitations.join(" "),
    /not an untouched final test set/i,
  );
});

test("Maritime publishes no unresolved performance headline", () => {
  const maritime = evidenceIndex.records.find(
    (record) => record.id === "maritime-sar",
  );
  const claimText = maritime.claims.map((claim) => claim.text).join(" ");

  assert.doesNotMatch(claimText, /\bprecision\b/i);
  assert.doesNotMatch(claimText, /\brecall\b/i);
  assert.doesNotMatch(claimText, /\bmAP(?:50)?\b/);
  assert.doesNotMatch(claimText, /\bFPS\b/i);
  assert.doesNotMatch(claimText, /%/);
});

test("Snake publishes no gesture-control or computer-vision claim", () => {
  const snake = evidenceIndex.records.find(
    (record) => record.id === "snake-learning",
  );
  const publicSnakeText = JSON.stringify(snake);

  assert.doesNotMatch(publicSnakeText, /gesture/i);
  assert.doesNotMatch(publicSnakeText, /computer vision/i);
});

test("Alecto publishes no unsupported NCF or multimodal claim", () => {
  const alecto = evidenceIndex.records.find(
    (record) => record.id === "alecto",
  );
  const publicAlectoText = JSON.stringify(alecto);

  assert.doesNotMatch(publicAlectoText, /\bNCF\b/i);
  assert.doesNotMatch(publicAlectoText, /collaborative filtering/i);
  assert.doesNotMatch(publicAlectoText, /multimodal/i);
});

test("professional links expose only destinations that passed their current gate", () => {
  const links = new Map(
    evidenceIndex.professionalLinks.map((link) => [link.id, link]),
  );

  assert.equal(links.get("github").available, true);
  assert.match(links.get("github").href, /^https:\/\//);
  assert.equal(links.get("email").available, true);
  assert.match(links.get("email").href, /^mailto:/);

  assert.equal(links.get("linkedin").available, false);
  assert.equal("href" in links.get("linkedin"), false);
  assert.equal(links.get("cv").available, false);
  assert.equal("href" in links.get("cv"), false);

  assert.deepEqual(getEvidenceReleaseBlockers(evidenceIndex), [
    "LinkedIn: The configured profile URL still requires verification in a real release browser.",
    "CV: The current PDF conflicts with the approved role and republishes project claims withheld by the source audits.",
  ]);
});

test("the evidence data layer has no cinematic dependency", async () => {
  const sources = await Promise.all([
    readFile(new URL("../src/data/evidence.js", import.meta.url), "utf8"),
    readFile(new URL("../src/data/evidenceSchema.js", import.meta.url), "utf8"),
  ]);
  const dataLayerSource = sources.join("\n");
  const importSpecifiers = [
    ...dataLayerSource.matchAll(/\bfrom\s+["']([^"']+)["']/g),
  ].map((match) => match[1]);

  assert.equal(importSpecifiers.includes("gsap"), false);
  assert.equal(importSpecifiers.includes("@react-three/fiber"), false);
  assert.equal(importSpecifiers.includes("three"), false);
  assert.equal(
    importSpecifiers.some((specifier) => specifier.includes("SignalScene")),
    false,
  );
});
