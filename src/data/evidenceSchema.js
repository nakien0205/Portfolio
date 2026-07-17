const RECORD_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CLAIM_ID_PATTERN = /^[A-Z]{3}-\d{2}$/;
const SHA_PATTERN = /^[a-f0-9]{40}$/;

export const APPROVED_VERIFICATION_STATES = Object.freeze([
  Object.freeze({
    id: "reproduced",
    label: "Reproduced",
    definition:
      "The stated result was rerun from an identified version under documented conditions.",
  }),
  Object.freeze({
    id: "source-supported",
    label: "Source-supported",
    definition:
      "An inspected, identified source directly supports the bounded claim, but the result was not independently rerun.",
  }),
  Object.freeze({
    id: "self-reported",
    label: "Self-reported",
    definition:
      "The statement appears in the CV or portfolio, but no supporting source has been inspected.",
  }),
]);

export const PUBLIC_CLAIM_STATES = Object.freeze([
  "reproduced",
  "source-supported",
]);

export const REQUIRED_PROFESSIONAL_LINK_IDS = Object.freeze([
  "github",
  "email",
  "linkedin",
  "cv",
]);

export const APPROVED_EVIDENCE_SECTION_HASHES = Object.freeze([
  "#evidence-ledger",
  "#evidence-professional-links",
]);

export function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) {
    return value;
  }

  Object.freeze(value);
  Object.values(value).forEach(deepFreeze);
  return value;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isHttpsUrl(value) {
  if (!isNonEmptyString(value)) {
    return false;
  }

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isMailtoUrl(value) {
  if (!isNonEmptyString(value)) {
    return false;
  }

  try {
    return new URL(value).protocol === "mailto:";
  } catch {
    return false;
  }
}

function addError(errors, path, message) {
  errors.push(`${path}: ${message}`);
}

function validateStringArray(errors, path, value) {
  if (!Array.isArray(value) || value.length === 0) {
    addError(errors, path, "must be a non-empty array");
    return;
  }

  value.forEach((item, index) => {
    if (!isNonEmptyString(item)) {
      addError(errors, `${path}[${index}]`, "must be a non-empty string");
    }
  });
}

function validateExternalLink(errors, path, link, { pinned = false } = {}) {
  if (!link || typeof link !== "object") {
    addError(errors, path, "must be an object");
    return;
  }

  if (!isNonEmptyString(link.label)) {
    addError(errors, `${path}.label`, "must be a non-empty string");
  }

  if (link.type !== "external") {
    addError(errors, `${path}.type`, 'must equal "external"');
  }

  if (link.status !== "verified") {
    addError(errors, `${path}.status`, 'must equal "verified"');
  }

  if (!isHttpsUrl(link.href)) {
    addError(errors, `${path}.href`, "must be a valid HTTPS URL");
  }

  if (pinned && !SHA_PATTERN.test(link.sourceVersion ?? "")) {
    addError(
      errors,
      `${path}.sourceVersion`,
      "must be the inspected 40-character lowercase commit SHA",
    );
  }
}

export function validateEvidenceIndex(index) {
  const errors = [];

  if (!index || typeof index !== "object") {
    return ["evidenceIndex: must be an object"];
  }

  if (!isNonEmptyString(index.version)) {
    addError(errors, "version", "must be a non-empty string");
  }

  if (!index.positioning || typeof index.positioning !== "object") {
    addError(errors, "positioning", "must be an object");
  } else {
    ["name", "targetRole", "evidenceThesis"].forEach((field) => {
      if (!isNonEmptyString(index.positioning[field])) {
        addError(errors, `positioning.${field}`, "must be a non-empty string");
      }
    });
  }

  const expectedStates = APPROVED_VERIFICATION_STATES;
  if (!Array.isArray(index.verificationStates)) {
    addError(errors, "verificationStates", "must be an array");
  } else {
    const actualStateIds = index.verificationStates.map((state) => state?.id);
    const expectedStateIds = expectedStates.map((state) => state.id);
    if (JSON.stringify(actualStateIds) !== JSON.stringify(expectedStateIds)) {
      addError(
        errors,
        "verificationStates",
        `must use the approved order: ${expectedStateIds.join(", ")}`,
      );
    }

    index.verificationStates.forEach((state, indexPosition) => {
      const expected = expectedStates[indexPosition];
      if (
        expected &&
        (state?.label !== expected.label ||
          state?.definition !== expected.definition)
      ) {
        addError(
          errors,
          `verificationStates[${indexPosition}]`,
          "must match the approved label and definition exactly",
        );
      }
    });
  }

  const records = Array.isArray(index.records) ? index.records : [];
  if (records.length === 0) {
    addError(errors, "records", "must contain the approved public inventory");
  }

  const recordIds = new Set();
  const recordAnchors = new Set();
  const claimIds = new Set();
  const claimsById = new Map();

  records.forEach((record, recordIndex) => {
    const path = `records[${recordIndex}]`;

    if (!record || typeof record !== "object") {
      addError(errors, path, "must be an object");
      return;
    }

    if (!RECORD_ID_PATTERN.test(record.id ?? "")) {
      addError(errors, `${path}.id`, "must be lowercase ASCII kebab case");
    } else if (recordIds.has(record.id)) {
      addError(errors, `${path}.id`, "must be unique");
    } else {
      recordIds.add(record.id);
    }

    if (record.anchor !== `evidence-${record.id}`) {
      addError(
        errors,
        `${path}.anchor`,
        `must equal "evidence-${record.id}"`,
      );
    } else if (recordAnchors.has(record.anchor)) {
      addError(errors, `${path}.anchor`, "must be unique");
    } else {
      recordAnchors.add(record.anchor);
    }

    [
      "title",
      "descriptor",
      "problem",
      "contribution",
      "approach",
      "maturity",
    ].forEach((field) => {
      if (!isNonEmptyString(record[field])) {
        addError(errors, `${path}.${field}`, "must be a non-empty string");
      }
    });

    validateStringArray(errors, `${path}.capabilityIds`, record.capabilityIds);
    validateStringArray(errors, `${path}.limitations`, record.limitations);

    validateExternalLink(errors, `${path}.repository`, record.repository);
    if (!SHA_PATTERN.test(record.repository?.sourceVersion ?? "")) {
      addError(
        errors,
        `${path}.repository.sourceVersion`,
        "must be the inspected 40-character lowercase commit SHA",
      );
    }

    if (!isNonEmptyString(record.provenance)) {
      addError(errors, `${path}.provenance`, "must be a non-empty string");
    }

    if (!Array.isArray(record.claims) || record.claims.length === 0) {
      addError(errors, `${path}.claims`, "must be a non-empty array");
      return;
    }

    record.claims.forEach((claim, claimIndex) => {
      const claimPath = `${path}.claims[${claimIndex}]`;

      if (!claim || typeof claim !== "object") {
        addError(errors, claimPath, "must be an object");
        return;
      }

      if (!CLAIM_ID_PATTERN.test(claim.id ?? "")) {
        addError(
          errors,
          `${claimPath}.id`,
          "must use the approved three-letter and two-digit form",
        );
      } else if (claimIds.has(claim.id)) {
        addError(errors, `${claimPath}.id`, "must be globally unique");
      } else {
        claimIds.add(claim.id);
        claimsById.set(claim.id, {
          claim,
          recordId: record.id,
        });
      }

      if (!isNonEmptyString(claim.text)) {
        addError(errors, `${claimPath}.text`, "must be a non-empty string");
      }

      if (!PUBLIC_CLAIM_STATES.includes(claim.verification)) {
        addError(
          errors,
          `${claimPath}.verification`,
          "must be Reproduced or Source-supported for public content",
        );
      }

      if (!isNonEmptyString(claim.provenance)) {
        addError(
          errors,
          `${claimPath}.provenance`,
          "must be a non-empty string",
        );
      }

      validateStringArray(
        errors,
        `${claimPath}.limitations`,
        claim.limitations,
      );

      if (!Array.isArray(claim.proofLinks) || claim.proofLinks.length === 0) {
        addError(
          errors,
          `${claimPath}.proofLinks`,
          "must contain at least one pinned proof link",
        );
      } else {
        claim.proofLinks.forEach((link, linkIndex) => {
          validateExternalLink(
            errors,
            `${claimPath}.proofLinks[${linkIndex}]`,
            link,
            { pinned: true },
          );

          if (
            isNonEmptyString(link?.href) &&
            isNonEmptyString(link?.sourceVersion) &&
            !link.href.includes(link.sourceVersion)
          ) {
            addError(
              errors,
              `${claimPath}.proofLinks[${linkIndex}].href`,
              "must include its inspected source version",
            );
          }
        });
      }
    });
  });

  const sortedTitles = records
    .map((record) => record.title)
    .slice()
    .sort((left, right) => left.localeCompare(right, "en"));
  if (
    JSON.stringify(records.map((record) => record.title)) !==
    JSON.stringify(sortedTitles)
  ) {
    addError(errors, "records", "must remain alphabetical by approved title");
  }

  const capabilities = Array.isArray(index.capabilities)
    ? index.capabilities
    : [];
  if (capabilities.length === 0) {
    addError(
      errors,
      "capabilities",
      "must contain project-linked public capabilities",
    );
  }

  const capabilityIds = new Set();
  capabilities.forEach((capability, capabilityIndex) => {
    const path = `capabilities[${capabilityIndex}]`;

    if (!RECORD_ID_PATTERN.test(capability?.id ?? "")) {
      addError(errors, `${path}.id`, "must be lowercase ASCII kebab case");
    } else if (capabilityIds.has(capability.id)) {
      addError(errors, `${path}.id`, "must be unique");
    } else {
      capabilityIds.add(capability.id);
    }

    if (!isNonEmptyString(capability?.label)) {
      addError(errors, `${path}.label`, "must be a non-empty string");
    }

    validateStringArray(errors, `${path}.recordIds`, capability?.recordIds);
    validateStringArray(errors, `${path}.claimIds`, capability?.claimIds);

    capability?.recordIds?.forEach((recordId, recordIdIndex) => {
      if (!recordIds.has(recordId)) {
        addError(
          errors,
          `${path}.recordIds[${recordIdIndex}]`,
          "must reference a public record",
        );
      }
    });

    capability?.claimIds?.forEach((claimId, claimIdIndex) => {
      const claimOwner = claimsById.get(claimId);
      if (!claimOwner) {
        addError(
          errors,
          `${path}.claimIds[${claimIdIndex}]`,
          "must reference a public claim",
        );
      } else if (!capability.recordIds.includes(claimOwner.recordId)) {
        addError(
          errors,
          `${path}.claimIds[${claimIdIndex}]`,
          "must be owned by one of the capability recordIds",
        );
      }
    });
  });

  const sortedCapabilityLabels = capabilities
    .map((capability) => capability.label)
    .slice()
    .sort((left, right) => left.localeCompare(right, "en"));
  if (
    JSON.stringify(capabilities.map((capability) => capability.label)) !==
    JSON.stringify(sortedCapabilityLabels)
  ) {
    addError(
      errors,
      "capabilities",
      "must remain alphabetical and non-ranked",
    );
  }

  records.forEach((record, recordIndex) => {
    record.capabilityIds?.forEach((capabilityId, capabilityIdIndex) => {
      if (!capabilityIds.has(capabilityId)) {
        addError(
          errors,
          `records[${recordIndex}].capabilityIds[${capabilityIdIndex}]`,
          "must reference a public capability",
        );
      }
    });
  });

  const professionalLinks = Array.isArray(index.professionalLinks)
    ? index.professionalLinks
    : [];
  const professionalLinkIds = new Set();
  professionalLinks.forEach((link, linkIndex) => {
    const path = `professionalLinks[${linkIndex}]`;

    if (!RECORD_ID_PATTERN.test(link?.id ?? "")) {
      addError(errors, `${path}.id`, "must be lowercase ASCII kebab case");
    } else if (professionalLinkIds.has(link.id)) {
      addError(errors, `${path}.id`, "must be unique");
    } else {
      professionalLinkIds.add(link.id);
    }

    if (!isNonEmptyString(link?.label)) {
      addError(errors, `${path}.label`, "must be a non-empty string");
    }

    if (link?.required !== true) {
      addError(errors, `${path}.required`, "must be true");
    }

    if (typeof link?.available !== "boolean") {
      addError(errors, `${path}.available`, "must be a boolean");
    }

    if (
      !["verified", "self-reported", "unverified", "blocked"].includes(
        link?.status,
      )
    ) {
      addError(errors, `${path}.status`, "is not an approved link status");
    }

    if (!isNonEmptyString(link?.statusNote)) {
      addError(errors, `${path}.statusNote`, "must be a non-empty string");
    }

    if (link?.available) {
      if (link.status === "unverified" || link.status === "blocked") {
        addError(
          errors,
          path,
          "an unverified or blocked link cannot be marked available",
        );
      }

      let validHref = false;
      if (link.type === "email") {
        validHref = isMailtoUrl(link.href);
      } else if (link.type === "external") {
        validHref = isHttpsUrl(link.href);
      } else if (link.type === "download") {
        validHref =
          isNonEmptyString(link.href) && link.href.startsWith("/");
      }

      if (!validHref) {
        addError(errors, `${path}.href`, "does not match its link type");
      }
    } else if ("href" in link) {
      addError(
        errors,
        `${path}.href`,
        "must be omitted while the destination is unavailable",
      );
    }
  });

  REQUIRED_PROFESSIONAL_LINK_IDS.forEach((linkId) => {
    if (!professionalLinkIds.has(linkId)) {
      addError(
        errors,
        "professionalLinks",
        `must contain required destination "${linkId}"`,
      );
    }
  });

  if (!index.routes || typeof index.routes !== "object") {
    addError(errors, "routes", "must be an object");
  } else {
    if (index.routes.indexHash !== "#evidence") {
      addError(errors, "routes.indexHash", 'must equal "#evidence"');
    }

    if (
      JSON.stringify(index.routes.sectionHashes) !==
      JSON.stringify(APPROVED_EVIDENCE_SECTION_HASHES)
    ) {
      addError(
        errors,
        "routes.sectionHashes",
        "must match the approved Evidence Index section hashes exactly",
      );
    }

    const expectedRecordHashes = records.map(
      (record) => `#evidence-${record.id}`,
    );
    if (
      JSON.stringify(index.routes.recordHashes) !==
      JSON.stringify(expectedRecordHashes)
    ) {
      addError(
        errors,
        "routes.recordHashes",
        "must match the public record order exactly",
      );
    }
  }

  return errors;
}

export function assertValidEvidenceIndex(index) {
  const errors = validateEvidenceIndex(index);
  if (errors.length > 0) {
    throw new Error(`Invalid evidence index:\n- ${errors.join("\n- ")}`);
  }

  return index;
}

export function getEvidenceIntentHashes(index) {
  return Object.freeze([
    index.routes.indexHash,
    ...index.routes.sectionHashes,
    ...index.routes.recordHashes,
  ]);
}

export function isEvidenceIntentHash(hash, index) {
  return getEvidenceIntentHashes(index).includes(hash);
}

export function getEvidenceReleaseBlockers(index) {
  const blockers = validateEvidenceIndex(index).map(
    (error) => `Schema: ${error}`,
  );

  index.professionalLinks?.forEach((link) => {
    if (link.required && !link.available) {
      blockers.push(`${link.label}: ${link.statusNote}`);
    }
  });

  return blockers;
}
