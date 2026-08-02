import {
  APPROVED_VERIFICATION_STATES,
  deepFreeze,
} from "./evidenceSchema.js";

const auditDate = "2026-07-17";

function sourceLink(label, href, sourceVersion) {
  return {
    label,
    href,
    type: "external",
    status: "verified",
    verifiedAt: auditDate,
    sourceVersion,
  };
}

const records = [
  {
    id: "alecto",
    anchor: "evidence-alecto",
    title: "Alecto",
    descriptor: "Shopping-assistant prototype",
    problem:
      "Shopping queries need current product details and structured results rather than relying only on a language model's prior knowledge.",
    contribution:
      "Integrated an owner-maintained Python and TypeScript prototype that combines tool-calling chat, catalog retrieval and ranking, an Amazon crawl fallback, Supabase persistence, a FastAPI API, and a React product-card interface.",
    approach:
      "The chat service exposes product-retrieval and web-search tools. Product retrieval loads catalog data from Supabase, applies BM25 plus exact-match, brand, popularity, and price signals, and falls back to Crawl4AI with XPath extraction when stored results do not meet a configured relevance threshold. FastAPI returns chat, session, and product data to the React interface.",
    maturity:
      "Source-available prototype. The source was inspected but not reproduced. It requires external credentials and services, and the repository contains no automated test or evaluation record.",
    capabilityIds: [
      "api-and-data-persistence-integration",
      "catalog-retrieval-and-ranking",
      "tool-calling-chat-orchestration",
    ],
    repository: sourceLink(
      "Alecto repository",
      "https://github.com/nakien0205/Alecto",
      "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
    ),
    provenance:
      "The repository is public under the portfolio GitHub account. The inspected head and preceding import commit use that account. The frontend README identifies the frontend as a Lovable project, so the contribution statement claims integration rather than exclusive authorship or original design of every frontend component. Retained claims come from inspected source, not from the CV.",
    limitations: [
      "The application was not run during the audit and requires external provider credentials and services.",
      "No automated tests, CI workflow, benchmark, model evaluation, or recorded end-to-end result was found.",
      "Setup paths and frontend/backend port documentation conflict.",
    ],
    claims: [
      {
        id: "ALE-01",
        text: "Uses an OpenRouter chat client with callable product-retrieval and web-search tools.",
        verification: "source-supported",
        provenance:
          "Inspected Python source at Alecto commit 78322433a23ca68dc6980bbae1e8229ec8e4ae05.",
        limitations: [
          "The path was not run and requires an external provider and credentials.",
        ],
        proofLinks: [
          sourceLink(
            "Chat orchestration source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/main/main.py",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
          sourceLink(
            "Tool definitions source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/main/tools.py",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
        ],
      },
      {
        id: "ALE-02",
        text: "Ranks stored catalog matches with BM25 plus exact-match, brand, popularity, and price signals, then invokes a crawl fallback when results are absent or below a configured threshold.",
        verification: "source-supported",
        provenance:
          "Inspected retrieval, crawler, and extraction source at Alecto commit 78322433a23ca68dc6980bbae1e8229ec8e4ae05.",
        limitations: [
          "No retrieval benchmark was found.",
          "The crawl path is Amazon-specific and selector-dependent.",
        ],
        proofLinks: [
          sourceLink(
            "Retrieval and ranking source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/main/finder.py",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
          sourceLink(
            "Crawl fallback source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/crawler/crawl.py",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
          sourceLink(
            "Extraction schema source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/crawler/schema.py",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
        ],
      },
      {
        id: "ALE-03",
        text: "Persists product records and chat messages through Supabase-backed storage modules.",
        verification: "source-supported",
        provenance:
          "Inspected storage source at Alecto commit 78322433a23ca68dc6980bbae1e8229ec8e4ae05.",
        limitations: [
          "No database migration or complete table schema is committed.",
          "The live Supabase service was not tested.",
        ],
        proofLinks: [
          sourceLink(
            "Product persistence source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/database/store_data.py",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
          sourceLink(
            "Chat persistence source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/database/store_chat.py",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
        ],
      },
      {
        id: "ALE-04",
        text: "Exposes chat, history, and health endpoints through FastAPI and renders returned chat and product data in a React interface.",
        verification: "source-supported",
        provenance:
          "Inspected API and React source at Alecto commit 78322433a23ca68dc6980bbae1e8229ec8e4ae05.",
        limitations: [
          "The end-to-end path was not run.",
          "Documented frontend and backend ports and paths conflict.",
        ],
        proofLinks: [
          sourceLink(
            "FastAPI source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/api.py",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
          sourceLink(
            "React chat page source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/frontend/src/pages/Index.tsx",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
          sourceLink(
            "React product-card source",
            "https://github.com/nakien0205/Alecto/blob/78322433a23ca68dc6980bbae1e8229ec8e4ae05/frontend/src/components/ProductCard.tsx",
            "78322433a23ca68dc6980bbae1e8229ec8e4ae05",
          ),
        ],
      },
    ],
  },
  {
    id: "kiosk-recommender",
    anchor: "evidence-kiosk-recommender",
    title: "Kiosk Recommender",
    descriptor: "Synthetic-data kiosk recommender prototype",
    problem:
      "Recommend relevant add-ons while a customer builds a kiosk cart, while keeping the core ranking and copy usable without an external AI service.",
    contribution:
      "Built a local hackathon prototype spanning seeded synthetic data generation, association-rule mining, hybrid recommendation ranking, promotion and feedback context, SQLite persistence, FastAPI endpoints, static kiosk and customer interfaces, a synthetic replay benchmark, and automated tests.",
    approach:
      "The data pipeline creates stratified synthetic orders and a promotion calendar, mines Apriori association rules, and stores menu, promotion, order, and rule data in SQLite. The reranker starts from rule confidence, applies promotion, time-of-day, and urgency context, and can use persisted beta-bandit feedback weights. When no association rule matches, it uses local cart-complement ranking. Optional Gemini, OpenRouter, or Ollama copy generation falls back to local templates when unavailable.",
    maturity:
      "Local hackathon prototype. The rebuild pipeline, benchmark, compile check, and automated suite were reproduced. The browser UI, external AI providers, deployment, real-user behavior, and production operation were not verified.",
    capabilityIds: [
      "api-and-data-persistence-integration",
      "catalog-retrieval-and-ranking",
      "reproducible-testing-and-artifact-evaluation",
      "synthetic-recommendation-evaluation",
    ],
    repository: sourceLink(
      "Kiosk Recommender repository",
      "https://github.com/nakien0205/KFC_Hackathon",
      "eecf4665992c4ce219d20b6e23e9060a579bbb51",
    ),
    provenance:
      "The public repository is owned by the portfolio account, and both inspected commits use that account. This supports the implementation contribution but does not establish rights to third-party brand names or imagery. The repository has no code license.",
    limitations: [
      "A clean checkout fails its declared tests and benchmark until data are rebuilt into the expected path.",
      "All benchmark data and outcomes are synthetic or simulated.",
      "The browser UI, live providers, deployment, security, privacy, and production behavior were not verified.",
    ],
    claims: [
      {
        id: "KSK-01",
        text: "Implements a hybrid add-on ranker using association-rule confidence, active promotions, time-of-day and promotion-urgency context, persisted feedback weights, cart exclusion, deduplication, and a local complement fallback.",
        verification: "source-supported",
        provenance:
          "Inspected recommender, feedback, and promotion source at Kiosk Recommender commit eecf4665992c4ce219d20b6e23e9060a579bbb51.",
        limitations: [
          "The source uses synthetic and local data.",
          "No production customer behavior or causal impact is established.",
        ],
        proofLinks: [
          sourceLink(
            "Hybrid recommender source",
            "https://github.com/nakien0205/KFC_Hackathon/blob/eecf4665992c4ce219d20b6e23e9060a579bbb51/recommender.py",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
          sourceLink(
            "Feedback weights source",
            "https://github.com/nakien0205/KFC_Hackathon/blob/eecf4665992c4ce219d20b6e23e9060a579bbb51/bandit.py",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
          sourceLink(
            "Promotion context source",
            "https://github.com/nakien0205/KFC_Hackathon/blob/eecf4665992c4ce219d20b6e23e9060a579bbb51/promo_engine.py",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
        ],
      },
      {
        id: "KSK-02",
        text: "Keeps recommendation copy available without a working external AI provider by falling back to local templates; Gemini, OpenRouter, and Ollama paths are optional.",
        verification: "reproduced",
        provenance:
          "Fallback tests passed after the documented rebuild at Kiosk Recommender commit eecf4665992c4ce219d20b6e23e9060a579bbb51 on 2026-07-17.",
        limitations: ["Live provider behavior was not called or verified."],
        proofLinks: [
          sourceLink(
            "Fallback implementation source",
            "https://github.com/nakien0205/KFC_Hackathon/blob/eecf4665992c4ce219d20b6e23e9060a579bbb51/recommender.py",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
          sourceLink(
            "Automated tests",
            "https://github.com/nakien0205/KFC_Hackathon/tree/eecf4665992c4ce219d20b6e23e9060a579bbb51/tests",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
        ],
      },
      {
        id: "KSK-03",
        text: "The documented seeded rebuild produced 92 menu items, 5,000 stratified synthetic transactions containing 11,622 item rows, 14 promotions, 255 mined rules, and a local SQLite database.",
        verification: "reproduced",
        provenance:
          "The documented generator, rule-mining, and database-build commands were run from a clean checkout at commit eecf4665992c4ce219d20b6e23e9060a579bbb51 on 2026-07-17.",
        limitations: [
          "A clean checkout uses the wrong generated-data location until the documented rebuild is run.",
          "Python and dependency versions are unpinned.",
        ],
        proofLinks: [
          sourceLink(
            "Synthetic generator source",
            "https://github.com/nakien0205/KFC_Hackathon/blob/eecf4665992c4ce219d20b6e23e9060a579bbb51/generate_data.py",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
          sourceLink(
            "Association-rule mining source",
            "https://github.com/nakien0205/KFC_Hackathon/blob/eecf4665992c4ce219d20b6e23e9060a579bbb51/affinity_engine.py",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
          sourceLink(
            "SQLite build source",
            "https://github.com/nakien0205/KFC_Hackathon/blob/eecf4665992c4ce219d20b6e23e9060a579bbb51/init_db.py",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
        ],
      },
      {
        id: "KSK-04",
        text: "A seed-42 synthetic replay produced 4,194 eligible partial carts, a +10.14% modeled top-3 AOV difference against the static Pepsi baseline, and a +1.82% full-order top-1 simulation.",
        verification: "reproduced",
        provenance:
          "The benchmark was run after the documented rebuild at commit eecf4665992c4ce219d20b6e23e9060a579bbb51 on 2026-07-17.",
        limitations: [
          "The source transactions are generated rather than observed customer transactions.",
          "The +10.14% result is a synthetic holdout-recovery pricing scenario, not sales or causal uplift.",
          "The +1.82% result treats recommender scores as simulated acceptance probabilities that are not calibrated customer probabilities.",
        ],
        proofLinks: [
          sourceLink(
            "Synthetic replay benchmark source",
            "https://github.com/nakien0205/KFC_Hackathon/blob/eecf4665992c4ce219d20b6e23e9060a579bbb51/backtest.py",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
        ],
      },
      {
        id: "KSK-05",
        text: "After the documented data rebuild, all 85 automated tests passed across benchmark, ranking context, fallbacks, API contracts, SQLite initialization, customer persistence, offers, and an offline frontend hook.",
        verification: "reproduced",
        provenance:
          "The complete declared unittest suite passed at commit eecf4665992c4ce219d20b6e23e9060a579bbb51 on 2026-07-17 after the documented rebuild.",
        limitations: [
          "The clean public checkout fails before rebuilding data into the expected path.",
          "Browser behavior, security, privacy, deployment, and live providers were not verified.",
        ],
        proofLinks: [
          sourceLink(
            "Automated test suite",
            "https://github.com/nakien0205/KFC_Hackathon/tree/eecf4665992c4ce219d20b6e23e9060a579bbb51/tests",
            "eecf4665992c4ce219d20b6e23e9060a579bbb51",
          ),
        ],
      },
    ],
  },
  {
    id: "maritime-sar",
    anchor: "evidence-maritime-sar",
    title: "Maritime SAR",
    descriptor: "Collaborative maritime detection-and-tracking prototype",
    problem:
      "Explore detection and tracking of swimmers in aerial maritime imagery as a course-project prototype for search-and-rescue analysis.",
    contribution:
      "Contributed to a five-person course project that prepared swimmer annotations, sliced imagery for small-object training, trained a custom YOLO-family detector, and demonstrated frame-sequence tracking. The inspected evidence does not identify the owner's individual tasks, so the record does not imply sole authorship or a specific personal role.",
    approach:
      "The notebook converts COCO swimmer annotations to YOLO labels and defines 640-by-640 SAHI slicing. Committed run artifacts describe a deterministic custom YOLOv8 P2/BiFPN training run. The inference script loads a YOLO checkpoint and applies ByteTrack across an ordered image sequence. PyTorch and TFLite model artifacts and demonstration videos are committed.",
    maturity:
      "Collaborative course prototype; source and artifacts inspected. The PyTorch checkpoint load was reproduced locally, but inference, benchmark metrics, TFLite behavior, and real-time performance were not reproduced.",
    capabilityIds: ["object-detection-and-tracking-workflows"],
    repository: sourceLink(
      "Maritime SAR repository",
      "https://github.com/nakien0205/Maritime-SAR",
      "7d93c771439380e30b8d128df156ad4b109a9b85",
    ),
    provenance:
      "The rendered report identifies five authors. The repository and report do not assign individual responsibilities, so only collaborative wording is approved. The checkpoint, notebook, scripts, plots, report, and videos were inspected. No source proves unrestricted dataset or asset rights.",
    limitations: [
      "Only checkpoint loading and Python compilation were reproduced.",
      "Conflicting metric sets are not linked to a checkpoint, exact data split, or reproducible evaluation command.",
      "The owner's individual tasks and complete dataset provenance are unresolved.",
    ],
    claims: [
      {
        id: "MAR-01",
        text: "The notebook defines COCO-to-YOLO conversion for swimmer labels and 640-by-640 SAHI slicing for train, validation, and test data.",
        verification: "source-supported",
        provenance:
          "Inspected notebook source at Maritime SAR commit 7d93c771439380e30b8d128df156ad4b109a9b85.",
        limitations: [
          "Dataset version, exact split membership, checksums, annotation validation, and reuse terms are not committed.",
        ],
        proofLinks: [
          sourceLink(
            "Data-conversion and slicing notebook",
            "https://github.com/nakien0205/Maritime-SAR/blob/7d93c771439380e30b8d128df156ad4b109a9b85/main.ipynb",
            "7d93c771439380e30b8d128df156ad4b109a9b85",
          ),
        ],
      },
      {
        id: "MAR-02",
        text: "Committed run artifacts record 60 result rows for a seed-42 deterministic custom YOLOv8 P2/BiFPN training configuration and include weights, plots, and validation imagery.",
        verification: "source-supported",
        provenance:
          "Inspected committed training configuration and run artifacts at Maritime SAR commit 7d93c771439380e30b8d128df156ad4b109a9b85.",
        limitations: [
          "The custom architecture source is absent.",
          "Conflicting result sets are not mapped to the checkpoint or exact data.",
        ],
        proofLinks: [
          sourceLink(
            "Training configuration",
            "https://github.com/nakien0205/Maritime-SAR/blob/7d93c771439380e30b8d128df156ad4b109a9b85/detect/runs/args.yaml",
            "7d93c771439380e30b8d128df156ad4b109a9b85",
          ),
          sourceLink(
            "Training results table",
            "https://github.com/nakien0205/Maritime-SAR/blob/7d93c771439380e30b8d128df156ad4b109a9b85/detect/runs/results.csv",
            "7d93c771439380e30b8d128df156ad4b109a9b85",
          ),
        ],
      },
      {
        id: "MAR-03",
        text: "The parameterized inference script applies Ultralytics tracking with ByteTrack to an ordered image sequence and draws class, confidence, and track identifiers; demonstration videos are committed.",
        verification: "source-supported",
        provenance:
          "Inspected inference source and committed video artifacts at Maritime SAR commit 7d93c771439380e30b8d128df156ad4b109a9b85.",
        limitations: [
          "Videos were inspected only as artifacts.",
          "Inference correctness, source frames, ground truth, speed, and real-time behavior were not reproduced.",
        ],
        proofLinks: [
          sourceLink(
            "Parameterized tracking source",
            "https://github.com/nakien0205/Maritime-SAR/blob/7d93c771439380e30b8d128df156ad4b109a9b85/inference.py",
            "7d93c771439380e30b8d128df156ad4b109a9b85",
          ),
          sourceLink(
            "Demonstration video artifact",
            "https://github.com/nakien0205/Maritime-SAR/blob/7d93c771439380e30b8d128df156ad4b109a9b85/demo.mp4",
            "7d93c771439380e30b8d128df156ad4b109a9b85",
          ),
        ],
      },
      {
        id: "MAR-04",
        text: "The committed best.pt loaded with Ultralytics 8.4.21 as a detection model whose class map is ignored and swimmer; both Python scripts compiled.",
        verification: "reproduced",
        provenance:
          "Checkpoint SHA-256 F8621E33234DCDC4134759ECF281D8AC7597E25115DE0DF868DC3C3464D899DE was loaded locally from Maritime SAR commit 7d93c771439380e30b8d128df156ad4b109a9b85 on 2026-07-17.",
        limitations: [
          "Loading and compilation do not reproduce inference, validation metrics, TFLite behavior, safety, or deployment.",
        ],
        proofLinks: [
          sourceLink(
            "Inspected PyTorch checkpoint",
            "https://github.com/nakien0205/Maritime-SAR/blob/7d93c771439380e30b8d128df156ad4b109a9b85/best.pt",
            "7d93c771439380e30b8d128df156ad4b109a9b85",
          ),
          sourceLink(
            "Inference source",
            "https://github.com/nakien0205/Maritime-SAR/blob/7d93c771439380e30b8d128df156ad4b109a9b85/inference.py",
            "7d93c771439380e30b8d128df156ad4b109a9b85",
          ),
        ],
      },
      {
        id: "MAR-05",
        text: "The submitted report identifies a five-person DAT301m course project and describes SeaDronesSee-derived data, SAHI slicing, YOLO-family detection, ByteTrack, and PT/TFLite comparison.",
        verification: "source-supported",
        provenance:
          "All seven pages of the committed report were rendered and visually inspected at Maritime SAR commit 7d93c771439380e30b8d128df156ad4b109a9b85.",
        limitations: [
          "The report does not identify the owner's personal tasks.",
          "The report conflicts with other artifacts on metrics and hardware.",
        ],
        proofLinks: [
          sourceLink(
            "Course report",
            "https://github.com/nakien0205/Maritime-SAR/blob/7d93c771439380e30b8d128df156ad4b109a9b85/report.pdf",
            "7d93c771439380e30b8d128df156ad4b109a9b85",
          ),
        ],
      },
    ],
  },
  {
    id: "snake-learning",
    anchor: "evidence-snake-learning",
    title: "Snake Learning",
    descriptor: "Masked-DQN training and evaluation prototype",
    problem:
      "Build an inspectable reinforcement-learning test bed for Snake while making environment semantics, model variants, checkpoint selection, reproducibility, and failure modes explicit enough to audit.",
    contribution:
      "Implemented and audited the Snake environment and PyTorch DQN pipeline, including shared action and collision contracts, n-step replay, typed algorithm variants, versioned checkpoints, deterministic evaluation, masked baselines, curriculum and ablation orchestration, and per-run provenance. Repository history contains only owner identity variants, but the record does not make an exclusivity claim.",
    approach:
      "The agent consumes a versioned 16-feature vector or 19-feature vector with three flood-fill features. Algorithm flags independently select Double DQN, dueling heads, and prioritized replay. Every training and evaluation policy is constrained by the explicit collision_mask_v1 controller. Training uses a fixed reward contract, n-step replay, deterministic seed controls, metadata-bearing checkpoints, periodic fixed-seed evaluation, and machine-readable run histories.",
    maturity:
      "Audited research prototype. One committed 10,000-episode checkpoint and its deterministic fixed-seed evaluation were reproduced, but no complete five-training-seed study, independent final test set, controlled ablation, or curriculum-benefit study is committed.",
    capabilityIds: [
      "reinforcement-learning-system-design",
      "reproducible-testing-and-artifact-evaluation",
    ],
    repository: sourceLink(
      "Snake Learning repository",
      "https://github.com/nakien0205/Snake-game",
      "ba700b3c7899781b04ccdb781e67dcd174224d38",
    ),
    provenance:
      "The public history contains owner identity variants. The inspected public commit is separate from later dirty local work, which is excluded. The completed run records an ancestor commit and a dirty-diff hash that cannot reconstruct the exact training source. The record claims implementation contribution but not exclusive authorship or reproducible training from that exact dirty state.",
    limitations: [
      "The public result covers one training seed and reuses fixed evaluation seeds during model selection.",
      "Every evaluated model and baseline uses the collision_mask_v1 safety controller.",
      "No completed five-seed study, independent final test set, controlled ablation, or curriculum-benefit study is committed.",
    ],
    claims: [
      {
        id: "SNK-01",
        text: "Implements a PyTorch DQN Snake system with typed independent Double-DQN, dueling, and prioritized-replay flags, uniform or prioritized replay, a shared n-step collector, and versioned 16/19-feature observation schemas.",
        verification: "source-supported",
        provenance:
          "Inspected public source at Snake Learning commit ba700b3c7899781b04ccdb781e67dcd174224d38.",
        limitations: [
          "Source structure does not prove that any optional algorithm component improves performance.",
        ],
        proofLinks: [
          sourceLink(
            "Typed algorithm configuration",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/algorithm.py",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "DQN agent source",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/agent.py",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "Replay buffer source",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/replay_buffer.py",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "Observation schema source",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/observation.py",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
        ],
      },
      {
        id: "SNK-02",
        text: "Implements deterministic seed controls, strict metadata-bearing checkpoints, fixed-seed model and baseline evaluation, five-training-seed study orchestration, curriculum gates, algorithm ablation orchestration, and local and W&B provenance recording.",
        verification: "source-supported",
        provenance:
          "Inspected reproducibility, checkpoint, evaluation, training, curriculum, and provenance source at Snake Learning commit ba700b3c7899781b04ccdb781e67dcd174224d38.",
        limitations: [
          "The five-seed, curriculum, and ablation mechanisms exist, but no completed five-seed or controlled study is committed.",
        ],
        proofLinks: [
          sourceLink(
            "Evaluation source",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/evaluation.py",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "Training and study orchestration",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/train.py",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "Checkpoint contract source",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/checkpoint.py",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
        ],
      },
      {
        id: "SNK-03",
        text: "A clean public checkout passed all 70 automated tests and compiled under Python 3.11.9 with the declared pinned package versions already installed.",
        verification: "reproduced",
        provenance:
          "The public test suite and compile check passed from a clean checkout at Snake Learning commit ba700b3c7899781b04ccdb781e67dcd174224d38 on 2026-07-17.",
        limitations: [
          "This verifies the inspected public commit in the audit environment, not later uncommitted work or other environments.",
        ],
        proofLinks: [
          sourceLink(
            "Automated test suite",
            "https://github.com/nakien0205/Snake-game/tree/ba700b3c7899781b04ccdb781e67dcd174224d38/tests",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "Pinned Python requirements",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/requirements.txt",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
        ],
      },
      {
        id: "SNK-04",
        text: "The committed final checkpoint reproduced a mean score of 26.54 and median 29 across fixed seeds 10000–10049 on the 6-by-6 environment. Included masked baselines reproduced means of 5.28 random, 13.22 food-chasing, and 12.30 planning.",
        verification: "reproduced",
        provenance:
          "The checkpoint with SHA-256 20C00258BD9DDF6F0B32A2BF4AA574FC5AC646BFEA6AF42ED1F4AB3F14DA56D8 was evaluated through the real repository evaluator at public commit ba700b3c7899781b04ccdb781e67dcd174224d38 on 2026-07-17.",
        limitations: [
          "The checkpoint comes from one training seed.",
          "Every model and baseline uses collision_mask_v1.",
          "The same fixed evaluation seeds are reused for periodic model selection and are not an untouched final test set.",
          "The run records an unreconstructable dirty source state.",
        ],
        proofLinks: [
          sourceLink(
            "Final checkpoint artifact",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/checkpoints/runs/20260715T092731-87252f006ee8/snake_double_ff_final.ckpt.pt",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "Evaluation implementation",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/evaluation.py",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "Completed run manifest",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/checkpoints/runs/20260715T092731-87252f006ee8/manifest.json",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
        ],
      },
      {
        id: "SNK-05",
        text: "The committed run record contains 10,000 episode events, ten evaluation events, seed and environment configuration, package and runtime metadata, checkpoint hashes, a completed status, and the full per-seed final evaluation table.",
        verification: "source-supported",
        provenance:
          "Inspected the committed manifest and machine-readable history at Snake Learning commit ba700b3c7899781b04ccdb781e67dcd174224d38.",
        limitations: [
          "The run covers one training seed.",
          "Its exact recorded dirty patch cannot be reconstructed from the stored hash.",
        ],
        proofLinks: [
          sourceLink(
            "Completed run manifest",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/checkpoints/runs/20260715T092731-87252f006ee8/manifest.json",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
          sourceLink(
            "Full run history",
            "https://github.com/nakien0205/Snake-game/blob/ba700b3c7899781b04ccdb781e67dcd174224d38/checkpoints/runs/20260715T092731-87252f006ee8/history.jsonl",
            "ba700b3c7899781b04ccdb781e67dcd174224d38",
          ),
        ],
      },
    ],
  },
];

const capabilities = [
  {
    id: "api-and-data-persistence-integration",
    label: "API and data-persistence integration",
    recordIds: ["alecto", "kiosk-recommender"],
    claimIds: ["ALE-03", "ALE-04", "KSK-03"],
  },
  {
    id: "catalog-retrieval-and-ranking",
    label: "Catalog retrieval and ranking",
    recordIds: ["alecto", "kiosk-recommender"],
    claimIds: ["ALE-02", "KSK-01"],
  },
  {
    id: "object-detection-and-tracking-workflows",
    label: "Object-detection and tracking workflows",
    recordIds: ["maritime-sar"],
    claimIds: ["MAR-01", "MAR-02", "MAR-03", "MAR-04"],
  },
  {
    id: "reinforcement-learning-system-design",
    label: "Reinforcement-learning system design",
    recordIds: ["snake-learning"],
    claimIds: ["SNK-01", "SNK-02"],
  },
  {
    id: "reproducible-testing-and-artifact-evaluation",
    label: "Reproducible testing and artifact evaluation",
    recordIds: ["kiosk-recommender", "snake-learning"],
    claimIds: [
      "KSK-03",
      "KSK-04",
      "KSK-05",
      "SNK-03",
      "SNK-04",
      "SNK-05",
    ],
  },
  {
    id: "synthetic-recommendation-evaluation",
    label: "Synthetic recommendation evaluation",
    recordIds: ["kiosk-recommender"],
    claimIds: ["KSK-04", "KSK-05"],
  },
  {
    id: "tool-calling-chat-orchestration",
    label: "Tool-calling chat orchestration",
    recordIds: ["alecto"],
    claimIds: ["ALE-01"],
  },
];

export const evidenceIndex = deepFreeze({
  version: "2026-07-17",
  positioning: {
    name: "Nguyen Trung Kien",
    targetRole:
      "AI Engineering student pursuing Machine Learning and AI Engineer roles.",
    evidenceThesis:
      "Each claim is paired with the inspected source, its verification state, its provenance, and the limitation that bounds it.",
  },
  verificationStates: APPROVED_VERIFICATION_STATES,
  capabilities,
  records,
  professionalLinks: [
    {
      id: "github",
      label: "GitHub",
      type: "external",
      href: "https://github.com/nakien0205",
      status: "verified",
      statusNote:
        "The profile returned HTTP 200 during the approved checkpoint and requires a release-browser recheck.",
      required: true,
      available: true,
    },
    {
      id: "email",
      label: "Email",
      type: "email",
      href: "mailto:NTK.122405@gmail.com",
      status: "self-reported",
      statusNote:
        "The address is consistent across the active source and local CV; deliverability was not tested.",
      required: true,
      available: true,
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      type: "external",
      status: "unverified",
      statusNote:
        "The configured profile URL still requires verification in a real release browser.",
      required: true,
      available: false,
    },
    {
      id: "cv",
      label: "CV",
      type: "download",
      href: "/assets/Nguyen-Trung-Kien-CV.pdf",
      status: "self-reported",
      statusNote:
        "The linked portfolio CV is provided as a self-reported PDF and has not been independently verified.",
      required: true,
      available: true,
    },
  ],
  routes: {
    indexHash: "#evidence",
    sectionHashes: [
      "#evidence-ledger",
      "#evidence-professional-links",
    ],
    recordHashes: records.map((record) => `#${record.anchor}`),
  },
});
