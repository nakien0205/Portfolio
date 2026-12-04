import { useLayoutEffect } from "react";
import { evidenceIndex } from "../data/evidence.js";
import "../evidence-index.css";

function ExternalLink({ href, children, className }) {
  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <span className="visually-hidden">, opens in a new tab</span>
      <span className="external-mark" aria-hidden="true">↗</span>
    </a>
  );
}

function ProfessionalDestination({ link }) {
  if (!link.available) {
    return (
      <li className="professional-destination is-unavailable">
        <div className="destination-heading">
          <span className="destination-label">{link.label}</span>
          <span className="destination-status">{link.status}</span>
        </div>
        <p>{link.statusNote}</p>
      </li>
    );
  }

  const linkContent = (
    <>
      <span className="destination-label">{link.label}</span>
      <span className="destination-status">{link.status}</span>
    </>
  );

  return (
    <li className="professional-destination">
      {link.type === "external" ? (
        <ExternalLink href={link.href} className="destination-link">
          {linkContent}
        </ExternalLink>
      ) : (
        <a
          className="destination-link"
          href={link.href}
          download={link.type === "download" ? true : undefined}
        >
          {linkContent}
          <span className="external-mark" aria-hidden="true">
            {link.type === "download" ? "↓" : "→"}
          </span>
        </a>
      )}
      <p>{link.statusNote}</p>
    </li>
  );
}

function VerificationBadge({ state, verificationStates }) {
  const verification = verificationStates.find(
    (candidate) => candidate.id === state,
  );

  return (
    <span className="verification-badge" data-verification={state}>
      <span className="verification-marker" aria-hidden="true" />
      {verification?.label ?? state}
    </span>
  );
}

function Claim({ claim, verificationStates }) {
  return (
    <div className="claim-group">
      <dt className="claim-key">
        <span>Claim</span>
        <code>{claim.id}</code>
      </dt>
      <dd className="claim-evidence">
        <p className="claim-text">{claim.text}</p>

        <div className="claim-field verification-field">
          <span className="field-label">Verification</span>
          <VerificationBadge
            state={claim.verification}
            verificationStates={verificationStates}
          />
        </div>

        <div className="claim-field">
          <span className="field-label">Proof</span>
          <ul className="proof-links">
            {claim.proofLinks.map((link) => (
              <li key={`${claim.id}-${link.href}`}>
                <ExternalLink href={link.href} className="proof-link">
                  {link.label}
                </ExternalLink>
              </li>
            ))}
          </ul>
        </div>

        <div className="claim-field source-field">
          <span className="field-label">Source and version</span>
          <p>{claim.provenance}</p>
        </div>

        <aside
          className="claim-limitation"
          aria-label={`Limitation for claim ${claim.id}`}
        >
          <span className="field-label">Limitation</span>
          <ul>
            {claim.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </aside>
      </dd>
    </div>
  );
}

function EvidenceRecord({ record, verificationStates }) {
  return (
    <li className="ledger-item">
      <article id={record.anchor} className="evidence-record">
        <header className="record-header">
          <p className="record-descriptor">{record.descriptor}</p>
          <h3>{record.title}</h3>
          <ExternalLink href={record.repository.href} className="repository-link">
            Repository
          </ExternalLink>
        </header>

        <div className="record-lineage">
          <dl className="record-summary" aria-label={`${record.title} summary`}>
            <div>
              <dt>Problem</dt>
              <dd>{record.problem}</dd>
            </div>
            <div>
              <dt>Contribution</dt>
              <dd>{record.contribution}</dd>
            </div>
            <div>
              <dt>Approach</dt>
              <dd>{record.approach}</dd>
            </div>
            <div>
              <dt>Maturity</dt>
              <dd>{record.maturity}</dd>
            </div>
          </dl>

          <dl className="claim-list" aria-label={`${record.title} claims`}>
            {record.claims.map((claim) => (
              <Claim
                key={claim.id}
                claim={claim}
                verificationStates={verificationStates}
              />
            ))}
          </dl>

          <div className="record-boundary">
            <div>
              <span className="field-label">Record provenance</span>
              <p>{record.provenance}</p>
            </div>
            <div>
              <span className="field-label">Record limitations</span>
              <ul>
                {record.limitations.map((limitation) => (
                  <li key={limitation}>{limitation}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </article>
    </li>
  );
}

function UtilityHeader({ professionalLinks }) {
  const email = professionalLinks.find((link) => link.id === "email");
  const cv = professionalLinks.find((link) => link.id === "cv");

  return (
    <header className="evidence-utility">
      <a className="utility-owner" href="#evidence" aria-label="Nguyen Trung Kien, Evidence Index">
        NTK
      </a>
      <nav aria-label="Portfolio">
        {import.meta.env.DEV && (
          <a href="/?preview=dark-pool">Dark pool</a>
        )}
        <a href="#evidence" aria-current="page">Evidence</a>
        <a href="#evidence-ledger">Evidence records</a>
        <a href="#evidence-professional-links">Contact</a>
        {email?.available && <a href={email.href}>Email</a>}
        {cv?.available ? (
          <a href={cv.href} download>CV</a>
        ) : (
          <span className="utility-unavailable">CV unavailable</span>
        )}
      </nav>
    </header>
  );
}

export default function EvidenceIndex() {
  const {
    positioning,
    capabilities,
    records,
    verificationStates,
    professionalLinks,
    version,
  } = evidenceIndex;

  useLayoutEffect(() => {
    const targetHashes = [
      ...evidenceIndex.routes.sectionHashes,
      ...evidenceIndex.routes.recordHashes,
    ];

    if (!targetHashes.includes(window.location.hash)) {
      return undefined;
    }

    const alignRecordTarget = () => {
      document
        .getElementById(window.location.hash.slice(1))
        ?.scrollIntoView({ block: "start" });
    };
    let cancelled = false;

    alignRecordTarget();
    document.fonts?.ready.then(() => {
      if (!cancelled) {
        alignRecordTarget();
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const focusEvidenceLedger = () => {
    document.getElementById("evidence-ledger")?.focus();
  };

  return (
    <div id="evidence" className="evidence-app">
      <a
        className="evidence-skip-link"
        href="#evidence-ledger"
        onClick={focusEvidenceLedger}
      >
        Skip to evidence
      </a>

      <div className="evidence-dark">
        <UtilityHeader professionalLinks={professionalLinks} />

        <main>
          <header
            className="evidence-orientation"
            aria-labelledby="idx-orientation-identity-heading"
          >
            <div className="orientation-copy">
              <p className="release-label">
                Public evidence · <span>release {version}</span>
              </p>
              <h1 id="idx-orientation-identity-heading" tabIndex="-1">
                {positioning.name}
              </h1>
              <p className="role-line">{positioning.targetRole}</p>
              <p className="evidence-thesis">{positioning.evidenceThesis}</p>
            </div>

            <div className="capability-index">
              <p className="orientation-label">Capabilities linked to evidence</p>
              <ul>
                {capabilities.map((capability) => {
                  const record = records.find(
                    (candidate) => candidate.id === capability.recordIds[0],
                  );

                  return (
                    <li key={capability.id}>
                      <a href={`#${record.anchor}`}>
                        {capability.label}
                        <span aria-hidden="true">↓</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </header>

          <div className="evidence-paper">
            <section className="evidence-contents" aria-labelledby="evidence-index-heading">
              <div className="contents-block">
                <p className="section-kicker">Direct record access</p>
                <h2 id="evidence-index-heading">Evidence index</h2>
                <nav aria-label="Evidence records">
                  <ul>
                    {records.map((record) => (
                      <li key={record.id}>
                        <a href={`#${record.anchor}`}>
                          <span>{record.title}</span>
                          <span aria-hidden="true">↓</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>

              <div className="verification-legend">
                <p className="section-kicker">How to read the ledger</p>
                <h3>Evidence status</h3>
                <dl>
                  {verificationStates.map((state) => (
                    <div key={state.id}>
                      <dt>
                        <VerificationBadge
                          state={state.id}
                          verificationStates={verificationStates}
                        />
                      </dt>
                      <dd>{state.definition}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>

            <section
              id="evidence-ledger"
              className="evidence-ledger"
              aria-labelledby="evidence-ledger-heading"
              tabIndex="-1"
            >
              <div className="ledger-heading">
                <p className="section-kicker">Claim-to-proof lineage</p>
                <h2 id="evidence-ledger-heading">Evidence records</h2>
                <p>
                  Four public records in alphabetical order. Their order does not
                  imply rank or recommendation.
                </p>
              </div>

              {records.length > 0 ? (
                <ul className="ledger-list">
                  {records.map((record) => (
                    <EvidenceRecord
                      key={record.id}
                      record={record}
                      verificationStates={verificationStates}
                    />
                  ))}
                </ul>
              ) : (
                <p className="inventory-unavailable">
                  Evidence inventory not approved for publication.
                </p>
              )}
            </section>
          </div>
        </main>
      </div>

      <footer id="evidence-professional-links" className="professional-close">
        <div className="professional-intro">
          <p className="section-kicker">After assessment</p>
          <h2>Professional links</h2>
          <p>
            Available destinations stay ordinary links. Unverified or blocked
            destinations remain visible as honest noninteractive states.
          </p>
        </div>
        <ul className="professional-destinations">
          {professionalLinks.map((link) => (
            <ProfessionalDestination key={link.id} link={link} />
          ))}
        </ul>
        <div className="ownership-line">
          <span>{positioning.name}</span>
          <span>Evidence release {version}</span>
          <span>Ho Chi Minh City · Vietnam</span>
        </div>
        <p className="media-credit">
          Frog croak:{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Single_Frog_Croak.oga">
            MichaeltheFox8621
          </a>
          ,{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, via
          Wikimedia Commons.
        </p>
      </footer>
    </div>
  );
}
