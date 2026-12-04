import { evidenceIndex } from "./evidence.js";
import { deepFreeze } from "./evidenceSchema.js";

// Panel content for the planet flyby (rocket spec, "Pass 8"). Project text
// comes from the Evidence Index so the two never disagree.

const alecto = evidenceIndex.records.find((record) => record.id === "alecto");
const links = Object.fromEntries(
  evidenceIndex.professionalLinks.map((link) => [link.id, link]),
);

function contactLink(id) {
  const link = links[id];
  return link?.available && link.href
    ? { id, label: link.label, href: link.href, type: link.type }
    : null;
}

export const VOYAGE_STOPS = deepFreeze([
  {
    stop: 1,
    planet: "Venus",
    kind: "project",
    title: alecto.title,
    descriptor: alecto.descriptor,
    body: alecto.contribution,
    note: alecto.maturity,
    repository: { label: "Repository", href: alecto.repository.href },
    evidenceHash: `#${alecto.anchor}`,
  },
  {
    stop: 2,
    planet: "Mercury",
    kind: "placeholder",
    title: "Project coming soon",
    descriptor: "Placeholder",
    body: "This planet is reserved for the next project.",
    note: null,
    repository: null,
    evidenceHash: null,
  },
  {
    stop: 3,
    planet: "The Sun",
    kind: "contact",
    title: evidenceIndex.positioning.name,
    descriptor: evidenceIndex.positioning.targetRole,
    body: null,
    note: null,
    links: ["cv", "github", "email"].map(contactLink).filter(Boolean),
    evidenceHash: "#evidence",
  },
]);

export function getVoyageStop(stop) {
  return VOYAGE_STOPS.find((entry) => entry.stop === stop) ?? null;
}
