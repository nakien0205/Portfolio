export const LOTUS_HUB_FIXTURE_PARAMETER = "hubFixture";

export const LOTUS_HUB_FIXTURE = Object.freeze({
  ODD: "odd",
  EVEN: "even",
  RETRIEVED: "retrieved",
  INVALID: "invalid",
});

const DEFAULT_LOTUS_HUB_FIXTURE = LOTUS_HUB_FIXTURE.ODD;

function createDestination(fixtureKey, identity) {
  return Object.freeze({
    id: `preview-${fixtureKey}-${identity}`,
    chapterRef: `preview-chapter-${fixtureKey}-${identity}`,
    available: true,
  });
}

function createFixture(fixtureKey, identities, retrievedIds = []) {
  const destinations = Object.freeze(
    identities.map((identity) => createDestination(fixtureKey, identity)),
  );

  return Object.freeze({
    key: fixtureKey,
    marker: `Development fixture · ${fixtureKey}`,
    destinations,
    approvedChapterRefs: Object.freeze(
      destinations.map((destination) => destination.chapterRef),
    ),
    retrievedIds: Object.freeze([...retrievedIds]),
  });
}

const ODD_FIXTURE = createFixture(
  LOTUS_HUB_FIXTURE.ODD,
  ["a", "b", "c", "d", "e"],
);

const EVEN_FIXTURE = createFixture(
  LOTUS_HUB_FIXTURE.EVEN,
  ["a", "b", "c", "d", "e", "f"],
);

const RETRIEVED_FIXTURE = createFixture(
  LOTUS_HUB_FIXTURE.RETRIEVED,
  ["a", "b", "c", "d", "e"],
  ["preview-retrieved-b", "preview-retrieved-e"],
);

const INVALID_FIXTURE = Object.freeze({
  key: LOTUS_HUB_FIXTURE.INVALID,
  marker: "Development fixture · invalid",
  destinations: Object.freeze([
    createDestination(LOTUS_HUB_FIXTURE.INVALID, "duplicate"),
    createDestination(LOTUS_HUB_FIXTURE.INVALID, "duplicate"),
  ]),
  approvedChapterRefs: Object.freeze([
    "preview-chapter-invalid-duplicate",
  ]),
  retrievedIds: Object.freeze([]),
});

const LOTUS_HUB_FIXTURES = Object.freeze({
  [LOTUS_HUB_FIXTURE.ODD]: ODD_FIXTURE,
  [LOTUS_HUB_FIXTURE.EVEN]: EVEN_FIXTURE,
  [LOTUS_HUB_FIXTURE.RETRIEVED]: RETRIEVED_FIXTURE,
  [LOTUS_HUB_FIXTURE.INVALID]: INVALID_FIXTURE,
});

export function resolveLotusHubPreview(targetWindow) {
  try {
    const parameters = new URLSearchParams(
      targetWindow?.location?.search ?? "",
    );
    const requestedFixture = parameters.get(
      LOTUS_HUB_FIXTURE_PARAMETER,
    );
    const fixtureKey =
      requestedFixture === null
        ? DEFAULT_LOTUS_HUB_FIXTURE
        : requestedFixture;

    return LOTUS_HUB_FIXTURES[fixtureKey] ?? null;
  } catch {
    return null;
  }
}
