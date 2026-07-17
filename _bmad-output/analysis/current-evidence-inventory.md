# Current Portfolio Evidence Inventory

## Purpose and scope

This inventory covers only the active portfolio material requested for this audit:

- `src/App.jsx`
- `public/assets/`
- `README.md`
- `UI_REFERENCE.md`
- `_bmad-output/specs/spec-hero-signal-system/SPEC.md`
- `_bmad-output/specs/spec-hero-signal-system/experience-rules.md`

No external repository, LinkedIn profile, certificate provider, employer record, or live deployment was checked.

Evidence levels used below:

- **Verified local artifact:** the claim is supported by a file that exists in this checkout.
- **Locally asserted:** the portfolio or CV states the claim, but the requested local files do not contain enough proof to verify it.
- **External link only:** the portfolio links to an external source that was not checked in this audit.
- **Qualification:** wording that limits or explains the strength of a claim.

## Identity, role, and contact claims

| Current claim | Where it appears | Evidence level | Local evidence and gap |
| --- | --- | --- | --- |
| Nguyen Trung Kien | Hero, footer, CV | Verified local artifact for consistency only | The same name appears in `src/App.jsx` and the local CV. This confirms internal consistency, not legal identity. |
| Machine Learning Engineer | Hero and footer | Locally asserted | The CV describes an AI Engineering student seeking an AI Data Specialist role. It does not independently establish the exact current title “Machine Learning Engineer.” |
| Available for ML roles | Header | Locally asserted | No availability dates, role type, location preference, or work authorization details are supplied. |
| Ho Chi Minh City, Vietnam | Footer; CV work location | Locally asserted | The CV lists FPT Software work in Ho Chi Minh City. No independent location proof is present. |
| Email: `NTK.122405@gmail.com` | Header, footer, CV | Verified local artifact for consistency only | The address is consistent across the application and CV. Deliverability was not tested. |
| GitHub profile: `https://github.com/nakien0205` | Footer | External link only | The profile was not opened or checked. |
| LinkedIn: `https://www.linkedin.com/in/nguyen-trung-kien-jack/` | Footer | External link only | The profile was not opened or checked. |
| CV download | Footer | Verified local artifact | `public/assets/Nguyen-Trung-Kien-CV.pdf` exists and is a one-page PDF with extractable text. |

## Portfolio-level professional positioning

| Current claim or message | Evidence level | Notes |
| --- | --- | --- |
| “I build machines that find signal in noise.” | Positioning statement | This is a broad professional thesis, not a testable project claim. Its credibility depends on the project evidence below. |
| “Systems built to survive contact with reality.” | Locally asserted | The requested files do not contain production deployment records, uptime data, user outcomes, incident reports, or operational monitoring evidence. |
| Three selected projects were chosen for “visual clarity, engineering depth and honest evidence.” | Locally asserted | Maritime SAR has local visual artifacts. Kiosk Recommender and Snake use abstract visuals and have no local project artifacts in the requested asset set. |
| “Work in progress stays visible. Each entry links to the code, and its maturity is stated plainly.” | Partly supported | Six external repository links exist. The laboratory rows state only a field label, not an explicit maturity level for each entry. |
| “Start with the failure case. Measure what changes. Keep the claim smaller than the evidence.” | Working principle | This is a stated method. The current portfolio does not show a failure case, before/after comparison, or measurement protocol for most projects. |
| Reproducibility, Evaluation, Useful systems | Working-principle labels | These are themes, not demonstrated capabilities by themselves. The evidence index needs concrete proof beside each theme. |
| “Selected work · 2025–2026” | Locally asserted | The requested files do not map an exact date or release period to each selected project. |
| “Open laboratory” and “Experiments, not decorations.” | Positioning statement | The repository links support that projects exist as named destinations only if the external targets resolve; that was not checked here. |

## Selected project evidence

### Maritime SAR

Current professional claims:

- A YOLO-based search-and-rescue detector was trained for difficult aerial maritime scenes.
- It supports frame inference, video tracking, and portable model exports.
- It focuses on computer vision and small-object detection.
- Precision: **86.4%**
- Recall: **83.1%**
- mAP50: **83.6%**
- mAP50-95: **39.5%**
- “Small objects survive when the system keeps fine-grained spatial evidence in view.”
- The metrics are recorded in the repository's `metrics.json`.

Current qualification:

- The application calls the displayed numbers validation metrics.

Local evidence:

| Artifact | What it supports | What it does not prove |
| --- | --- | --- |
| `public/assets/sar-prediction.jpg` | Shows a grid of aerial-water images with bounding boxes and confidence labels for the `swimmer` class. It is credible visual evidence that detector predictions were rendered on maritime imagery. | Dataset split, model version, sample selection method, false-negative rate, video tracking, export formats, reproducibility, or the exact headline metrics. |
| `public/assets/sar-results.png` | Shows roughly 60 epochs of YOLO-style training/validation loss and metric curves. The curves improve and stabilize. | The exact displayed portfolio values. The plotted endpoints visually appear around 0.88 precision, 0.83 recall, 0.88 mAP50, and 0.43 mAP50-95, which do not plainly match all four portfolio numbers. The image lacks run ID, dataset version, model name, and a machine-readable metric table. |
| `public/assets/sar-confusion.png` | Shows a normalized confusion matrix for a `swimmer` class and background. A visible cell is 0.89, with a visible 0.11 background-related error. | The exact four headline metrics, the number of examples, class balance, or which model/run produced the matrix. The chart has an “ignored” label and an unusual layout that requires explanation before professional use. |
| Repository link: `https://github.com/nakien0205/Maritime-SAR` | Provides a stated destination for source and evidence. | The repository and its claimed `metrics.json` were not checked. No `metrics.json` exists in the requested local asset inventory. |

Assessment:

- The prediction image is the strongest current local project artifact.
- The exact four metrics are **not locally verified** by a machine-readable file.
- The local results chart may come from a different checkpoint, aggregation rule, or run than the values shown in `App.jsx`. This must be reconciled before the numbers are used as evidence-index facts.
- Frame inference, video tracking, portable exports, and the multi-scale-feature explanation are locally asserted but unsupported by the requested files.

### Kiosk Recommender

Current professional claims:

- A local recommendation system combines association rules, promotion context, time signals, and feedback weights.
- It includes deterministic generation, tests, and offline fallbacks.
- It is a hybrid ranking, evaluation, and product system.
- **4,194 eligible carts**
- **+10.14% top-3 uplift**
- **+1.82% conservative check**
- **local-first**

Current qualification:

- “Synthetic partial-cart backtest; not production sales evidence.”

Local evidence:

- `src/App.jsx` contains the claims and qualification.
- `UI_REFERENCE.md` explicitly says the visible recommender graphic is an abstract bar/grid display and not a product screenshot.
- Repository link: `https://github.com/nakien0205/KFC_Hackathon`.

Missing proof:

- No local benchmark report, dataset description, test output, generation seed, formula, baseline definition, panel-size definition, or screenshot exists in the requested portfolio assets.
- “Eligible cart,” “uplift,” “conservative check,” “local-first,” deterministic generation, tests, and offline fallback behavior are not defined in the portfolio.
- The external repository was not checked.

Assessment:

- The synthetic-data limitation is clear and should be preserved.
- Every numeric and implementation claim remains locally asserted in this audit.
- This project needs a compact benchmark artifact or cited repository file before it can satisfy the SPEC requirement for claims beside proof.

### Snake, learning

Current professional claims:

- A DQN agent uses replay memory and curriculum hooks.
- The project includes a hand-gesture control experiment.
- Technologies or components: DQN agent, replay buffer, PyTorch, gesture control.
- Discipline: deep reinforcement learning and computer vision.

Current qualifications:

- “Presented as active research until evaluation artifacts are added.”
- “Experimental project; no performance claim is made.”

Local evidence:

- `src/App.jsx` contains the structural claims and qualifications.
- `UI_REFERENCE.md` states that the current visual is an abstract tiled field, not a game screenshot.
- Repository link: `https://github.com/nakien0205/Snake-game`.

Missing proof:

- No checkpoint report, learning curve, evaluation protocol, held-out result, video, screenshot, architecture diagram, gesture-control artifact, or test output exists in the requested portfolio assets.
- The external repository was not checked.

Assessment:

- This is the most honestly qualified selected project.
- The lack of a performance claim is appropriate.
- The evidence index still needs at least one concrete artifact proving the DQN/gesture system exists, even if no model-quality claim is made.

## Open Laboratory inventory

All six entries are external links with a title and broad field label. None has a local evidence artifact, maturity statement, result, limitation, date, or proof summary in the requested files.

| Entry | Field label | Repository link | Local evidence status |
| --- | --- | --- | --- |
| Vietnamese NER | Language | `https://github.com/nakien0205/vietnamese-ner` | External link only |
| Speech emotion | Audio | `https://github.com/nakien0205/Emo_reg` | External link only |
| Face attendance | Vision | `https://github.com/nakien0205/Face_net_attendance` | External link only |
| Alecto | Agents | `https://github.com/nakien0205/Alecto` | External link only |
| Legal dataset | Data | `https://github.com/nakien0205/Vietnamese-Law-Dataset` | External link only |
| Intent recognition | Language | `https://github.com/nakien0205/Intent_recognition_BERT` | External link only |

The sentence “its maturity is stated plainly” is not supported by the current rows. A field label such as “Language” or “Agents” does not describe maturity.

## Local asset inventory

| Local artifact | Basic verification | Current use | Evidence value |
| --- | --- | --- | --- |
| `public/assets/sar-prediction.jpg` | Exists; 1920 x 1920 RGB JPEG | Hero field image and Maritime SAR project image | Strong visual example of swimmer detections; weak provenance without run/dataset metadata |
| `public/assets/sar-results.png` | Exists; 2400 x 1200 RGBA PNG | Not currently rendered in `App.jsx` | Training/validation curve evidence; exact headline values and provenance unresolved |
| `public/assets/sar-confusion.png` | Exists; 3000 x 2250 RGBA PNG | Not currently rendered in `App.jsx` | Error-pattern evidence; needs explanation and provenance |
| `public/assets/Nguyen-Trung-Kien-CV.pdf` | Exists; one page; extractable text | Footer CV link | Source for self-reported education, experience, skills, projects, languages, and extracurricular claims; not independent verification |

README claims that `public/assets/` contains a local CV and Maritime-SAR evaluation imagery. That is locally verified. README also says the 3D scene is lazy-loaded so the name and role render before WebGL finishes, but runtime loading behavior was outside this evidence-only audit.

## Claims contained in the local CV

The CV is a local professional source, but its contents are self-reported. It does not independently verify its own claims.

### Education and profile

- AI Engineering student with hands-on NLP/CV experience in Python and PyTorch.
- Focus on dataset annotation guidelines, QA, and evaluation.
- Seeking an AI Data Specialist role.
- FPT University, 2024-present.
- Bachelor, AI Engineer.
- GPA: 3.3/4.0.
- Coursework: Deep Learning, NLP, Computer Vision, Data Structures and Algorithms, Database Management Systems.

Missing proof:

- No transcript, enrollment record, GPA record, or coursework artifact is included.
- The CV's target role differs from the portfolio's “Machine Learning Engineer” title. The intended current positioning must be resolved in the brief.

### Certifications

The CV lists:

- AI Algorithms Models and Limitations
- Neural Networks and Deep Learning
- Data Analysis for Machine Learning
- Data Science Methodology
- SE Development Lifecycle
- Tools for Data Science
- Python for Data Science and AI
- Docker, Kubernetes and OpenShift

Missing proof:

- No issuer, credential ID, completion date, certificate file, or verification link is included.

### Work experience

The CV states:

- FPT Software, September 2025 to December 2025.
- Role: AI Consultant, Ho Chi Minh City.
- Proposed a logic-based material-selection engine for Japanese architectural projects.
- Converted raw Excel data to structured JSON with developer teams.
- Worked with a cross-functional team to align requirements with Japanese client standards.

Missing proof:

- No employer reference, public case study, deliverable, architecture diagram, code artifact, outcome metric, or allowed disclosure boundary is provided.
- The project may be confidential; the evidence index needs to know what can legally and professionally be shown.

### CV project claims not currently represented accurately in selected work

**Vietnamese NER**

- PhoBERT fine-tuning with a claimed 96% accuracy.
- Comparison of CRF, Softmax, and rule-based approaches.
- Claimed resolution of more than 90% of data inconsistencies through a custom rule-based validation model.

Evidence status:

- The current portfolio has only an external “Vietnamese NER” laboratory link.
- No local metric file, evaluation definition, split, label schema, comparison table, or data-quality report is present.
- “Accuracy” and “90%+ of data inconsistencies” need precise definitions before publication as proof.

**Attendance System**

- End-to-end facial recognition with MTCNN and FaceNet/ArcFace.
- Claimed 95% accuracy.
- Multi-modal anti-spoofing for photo/video attacks.
- Relational database for embeddings and real-time identification.

Evidence status:

- The current portfolio has only an external “Face attendance” laboratory link.
- No local evaluation artifact, anti-spoofing test, latency result, privacy note, consent model, or database evidence is present.
- Biometric/privacy limitations are absent and would be required for credible professional presentation.

**Shopping Assistant**

- Neural Collaborative Filtering model built from research papers.
- Web scraping with XPath and CSS selectors.
- Supabase/PostgreSQL storage for real-time retrieval.

Evidence status:

- No corresponding current portfolio entry or repository link is clearly identified.
- No local evaluation, scraping artifact, architecture diagram, data-source permission note, or operational result is present.

### Technical skills

The CV lists:

- Python
- SQL/PostgreSQL
- PyTorch
- TensorFlow
- Scikit-learn
- NLP
- Pandas
- NumPy
- OpenCV
- spaCy
- Git
- Data collection, annotation, curation, and evaluation

Evidence status:

- Some technologies are mentioned in project summaries, but no skill matrix maps each skill to a concrete repository artifact.
- The local portfolio source itself provides evidence for React, GSAP, and React Three Fiber implementation, but those web technologies are not listed in the CV.

### Languages and extracurricular claims

- English: professional, IELTS 7.0.
- Japanese: beginner.
- Helping Hand co-founder, 2024.
- Non-profit work helping disadvantaged children.
- Claimed fundraising of 15,800,260 VND.

Missing proof:

- No IELTS record, organization link, partner reference, fundraising record, dates, or impact evidence is included.

## Current qualifications and limitations worth preserving

These are the strongest examples of honest claim calibration in the current portfolio:

- Kiosk Recommender: the backtest is synthetic and is not production sales evidence.
- Snake: the project is experimental, evaluation artifacts are not yet presented, and no performance claim is made.
- Laboratory: work is described as in progress.
- Working principle: keep the claim smaller than the evidence.
- The SPEC requires one honest limitation in every evidence chapter.
- The evidence index rules require claims beside proof and honest limitations where relevant.

Qualification gaps:

- Maritime SAR does not state dataset size, split, model version, threshold, metric selection rule, or known failure mode.
- Laboratory entries do not actually state individual maturity.
- CV metric claims have no qualifications about dataset, evaluation method, or uncertainty.
- The portfolio does not distinguish “repository contains code” from “result was independently reproduced.”

## Direct link inventory

Project repositories:

- `https://github.com/nakien0205/Maritime-SAR`
- `https://github.com/nakien0205/KFC_Hackathon`
- `https://github.com/nakien0205/Snake-game`
- `https://github.com/nakien0205/vietnamese-ner`
- `https://github.com/nakien0205/Emo_reg`
- `https://github.com/nakien0205/Face_net_attendance`
- `https://github.com/nakien0205/Alecto`
- `https://github.com/nakien0205/Vietnamese-Law-Dataset`
- `https://github.com/nakien0205/Intent_recognition_BERT`

Professional/contact links:

- `mailto:NTK.122405@gmail.com`
- `https://github.com/nakien0205`
- `https://www.linkedin.com/in/nguyen-trung-kien-jack/`
- `/assets/Nguyen-Trung-Kien-CV.pdf`

All HTTP links are unverified external destinations in this audit.

## Material gaps blocking the project brief and evidence index

1. **The intended professional identity is inconsistent.**
   - Portfolio: Machine Learning Engineer, available for ML roles.
   - CV: AI Engineering student seeking an AI Data Specialist role.
   - The brief must choose the primary target role and audience before evidence is prioritized.

2. **Maritime SAR metric provenance is unresolved.**
   - The exact four portfolio metrics are not backed by a local machine-readable artifact.
   - The visible results chart does not plainly match all four numbers.
   - The brief or subsequent evidence work needs the accepted run, dataset/split, metric file, and known limitation.

3. **Kiosk Recommender numbers have no local proof in the portfolio.**
   - The synthetic qualification is good, but the benchmark definition and report are absent.
   - The evidence index cannot responsibly treat the three numbers as verified until the source artifact is selected.

4. **Snake has no concrete local evidence artifact.**
   - Its cautious wording avoids overclaiming, but a repository link alone is not enough for an evidence chapter.

5. **The evidence index inventory is incomplete.**
   - Nine repository links and one unlinked CV project are present, but there is no accepted rule for which become primary chapters, secondary evidence rows, or omitted experiments.
   - No destination count or mapping should be chosen until this content decision is made, matching the canonical SPEC.

6. **Most laboratory entries lack maturity and limitations.**
   - The current text claims maturity is plainly stated, but the UI supplies only field labels.
   - Each retained entry needs at least a status, one proof link/artifact, and one limitation.

7. **CV claims are not mapped to proof.**
   - GPA, certifications, employment, project metrics, IELTS, and fundraising are self-reported only.
   - The brief must decide which claims belong in the professional portfolio and which require verification or removal.

8. **The complete claim-to-proof model is not defined.**
   - The SPEC requires claims beside proof, normal anchors, direct repository links, and honest limitations.
   - A usable evidence record needs, at minimum: claim, artifact/link, evidence type, provenance, date/version, limitation, and verification status.

## Evidence readiness conclusion

The current checkout has enough material to start the brief and content-structure work, but not enough verified proof to finalize the evidence index or destination mapping.

The strongest locally visible evidence is the Maritime SAR prediction image plus its training and confusion charts. The Kiosk Recommender and Snake entries have useful qualifications but lack local project artifacts. The laboratory and CV contain a much wider claim inventory than the current portfolio proves.

The next planning step should resolve professional positioning and select the authoritative proof artifact for each retained primary claim. It should not invent final lotus destinations from repository titles alone.
