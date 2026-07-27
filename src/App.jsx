import { lazy, Suspense, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import "./styles.css";

const SignalScene = lazy(() => import("./components/SignalScene"));

gsap.registerPlugin(ScrollTrigger, useGSAP);

function useMediaQuery(query) {
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const updateMatch = () => setMatches(mediaQuery.matches);

    updateMatch();
    mediaQuery.addEventListener("change", updateMatch);
    return () => mediaQuery.removeEventListener("change", updateMatch);
  }, [query]);

  return matches;
}

const probeAnchors = [
  { progress: 0, x: 0.36, y: 0.18 },
  { progress: 0.46, x: -0.24, y: -0.04 },
  { progress: 1, x: 0.32, y: 0.08 },
];

function resolveProbeAnchor(progress, target) {
  const start = progress <= probeAnchors[1].progress ? probeAnchors[0] : probeAnchors[1];
  const end = progress <= probeAnchors[1].progress ? probeAnchors[1] : probeAnchors[2];
  const range = end.progress - start.progress;
  const localProgress = range > 0 ? (progress - start.progress) / range : 0;
  const clampedProgress = gsap.utils.clamp(0, 1, localProgress);

  target.x = gsap.utils.interpolate(start.x, end.x, clampedProgress);
  target.y = gsap.utils.interpolate(start.y, end.y, clampedProgress);
}

const projects = [
  {
    code: "FIELD / 01",
    title: "Maritime SAR",
    role: "Computer vision · small-object detection",
    description:
      "A YOLO-based search-and-rescue detector trained for difficult aerial maritime scenes, with frame inference, video tracking and portable model exports.",
    proof: ["86.4% precision", "83.1% recall", "83.6% mAP50", "39.5% mAP50–95"],
    note: "Validation metrics recorded in the repository's metrics.json.",
    href: "https://github.com/nakien0205/Maritime-SAR",
    asset: "/assets/sar-prediction.jpg",
    assetAlt: "Maritime search-and-rescue model predictions identifying swimmers in aerial images",
  },
  {
    code: "SYSTEM / 02",
    title: "Kiosk Recommender",
    role: "Hybrid ranking · evaluation · product system",
    description:
      "A local recommendation system combining association rules, promotion context, time signals and feedback weights—with deterministic generation, tests and offline fallbacks.",
    proof: ["4,194 eligible carts", "+10.14% top-3 uplift", "+1.82% conservative check", "local-first"],
    note: "Synthetic partial-cart backtest; not production sales evidence.",
    href: "https://github.com/nakien0205/KFC_Hackathon",
  },
  {
    code: "LEARNING / 03",
    title: "Snake, learning",
    role: "Deep reinforcement learning · computer vision",
    description:
      "A DQN agent with replay memory and curriculum hooks, paired with a hand-gesture control experiment. Presented as active research until evaluation artifacts are added.",
    proof: ["DQN agent", "replay buffer", "PyTorch", "gesture control"],
    note: "Experimental project; no performance claim is made.",
    href: "https://github.com/nakien0205/Snake-game",
  },
];

const experiments = [
  ["Vietnamese NER", "Language", "https://github.com/nakien0205/vietnamese-ner"],
  ["Speech emotion", "Audio", "https://github.com/nakien0205/Emo_reg"],
  ["Face attendance", "Vision", "https://github.com/nakien0205/Face_net_attendance"],
  ["Alecto", "Agents", "https://github.com/nakien0205/Alecto"],
  ["Legal dataset", "Data", "https://github.com/nakien0205/Vietnamese-Law-Dataset"],
  ["Intent recognition", "Language", "https://github.com/nakien0205/Intent_recognition_BERT"],
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 19 19 5M9 5h10v10" />
    </svg>
  );
}

function Navigation() {
  return (
    <header className="site-header">
      <a className="monogram" href="#top" aria-label="Nguyen Trung Kien, home">NTK</a>
      <nav aria-label="Primary navigation">
        <a href="#selected-work">Work</a>
        <a href="#laboratory">Laboratory</a>
        <a href="#contact">Contact</a>
      </nav>
      <a className="availability" href="mailto:NTK.122405@gmail.com">
        <span aria-hidden="true" /> Available for ML roles
      </a>
    </header>
  );
}

function Beat({ className = "", eyebrow, children }) {
  return (
    <div className={`beat ${className}`}>
      <p className="eyebrow">{eyebrow}</p>
      {children}
    </div>
  );
}

function ProjectBand({ project, index }) {
  return (
    <article className={`project-band reveal project-${index + 1}`}>
      <div className="project-topline">
        <span>{project.code}</span>
        <span>{project.role}</span>
      </div>
      <div className="project-main">
        <div className="project-copy">
          <h3>{project.title}</h3>
          <p>{project.description}</p>
          <a className="text-link" href={project.href} target="_blank" rel="noreferrer">
            Inspect repository <ArrowIcon />
          </a>
        </div>
        {project.asset ? (
          <figure className="project-image">
            <img src={project.asset} alt={project.assetAlt} loading="lazy" />
            <figcaption>Repository validation frame / SeaDroneSee</figcaption>
          </figure>
        ) : (
          <div className={`project-visual abstract-${index}`} aria-hidden="true">
            {Array.from({ length: index === 1 ? 14 : 20 }, (_, item) => <i key={item} />)}
          </div>
        )}
      </div>
      <div className="proof-row">
        {project.proof.map((item) => <span key={item}>{item}</span>)}
      </div>
      <p className="evidence-note">{project.note}</p>
    </article>
  );
}

export default function App() {
  const root = useRef(null);
  const heroStage = useRef(null);
  const reticle = useRef(null);
  const sceneProgress = useRef({ value: 0 });
  const sceneInvalidate = useRef(null);
  const probeAnchor = useRef({ x: probeAnchors[0].x, y: probeAnchors[0].y });
  const probeViewport = useRef({
    height: 1,
    lastPointerTime: 0,
    lastPointerX: probeAnchors[0].x,
    lastPointerY: probeAnchors[0].y,
    left: 0,
    top: 0,
    width: 1,
  });
  const probeRef = useRef({
    active: false,
    lastMoveTime: 0,
    mode: "scroll",
    speed: 0,
    targetX: probeAnchors[0].x,
    targetY: probeAnchors[0].y,
    velocityX: 0,
    velocityY: 0,
  });
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const finePointer = useMediaQuery("(hover: hover) and (pointer: fine)");
  const lowQuality = useMediaQuery("(max-width: 900px)");

  useGSAP((_, contextSafe) => {
    if (reducedMotion) {
      sceneProgress.current.value = 0;
      gsap.set(".beat", { autoAlpha: 1, y: 0 });
      return undefined;
    }

    const stage = heroStage.current;
    const reticleElement = reticle.current;
    const probe = probeRef.current;
    let settleTimer = 0;
    let currentScrollProgress = sceneProgress.current.value;
    let previousScrollProgress = sceneProgress.current.value;
    let previousScrollTime = performance.now();

    const invalidateScene = () => sceneInvalidate.current?.();
    const cacheViewport = () => {
      if (!stage) return;
      const bounds = stage.getBoundingClientRect();
      probeViewport.current.left = bounds.left;
      probeViewport.current.top = bounds.top;
      probeViewport.current.width = Math.max(bounds.width, 1);
      probeViewport.current.height = Math.max(bounds.height, 1);
    };

    cacheViewport();
    resolveProbeAnchor(sceneProgress.current.value, probeAnchor.current);
    probe.targetX = probeAnchor.current.x;
    probe.targetY = probeAnchor.current.y;
    probe.mode = "scroll";

    const reticleX = gsap.quickTo(reticleElement, "x", {
      duration: 0.18,
      ease: "power3.out",
      overwrite: "auto",
    });
    const reticleY = gsap.quickTo(reticleElement, "y", {
      duration: 0.18,
      ease: "power3.out",
      overwrite: "auto",
    });
    const reticleOpacity = gsap.quickTo(reticleElement, "opacity", {
      duration: 0.18,
      ease: "power3.out",
      overwrite: "auto",
    });
    const reticleReturnX = gsap.quickTo(reticleElement, "x", {
      duration: 0.6,
      ease: "power3.out",
      overwrite: "auto",
    });
    const reticleReturnY = gsap.quickTo(reticleElement, "y", {
      duration: 0.6,
      ease: "power3.out",
      overwrite: "auto",
    });

    const moveReticle = (x, y, returning = false) => {
      const xPixels = x * probeViewport.current.width * 0.5;
      const yPixels = -y * probeViewport.current.height * 0.5;
      if (returning) {
        reticleReturnX(xPixels);
        reticleReturnY(yPixels);
      } else {
        reticleX(xPixels);
        reticleY(yPixels);
      }
    };

    const scaleReticle = (value, returning = false) => {
      reticleElement.style.setProperty(
        "--probe-scale-duration",
        returning ? "420ms" : "180ms",
      );
      reticleElement.style.setProperty("--probe-scale", value.toFixed(3));
    };

    gsap.set(reticleElement, {
      opacity: finePointer ? 0.42 : 0.62,
      x: probe.targetX * probeViewport.current.width * 0.5,
      y: -probe.targetY * probeViewport.current.height * 0.5,
    });
    scaleReticle(0.92);

    const settleProbe = contextSafe(() => {
      probe.speed = 0;
      probe.velocityX = 0;
      probe.velocityY = 0;
      scaleReticle(1, true);
      reticleElement.style.setProperty("--probe-speed", "0");
      reticleElement.style.setProperty("--probe-trail-x", "0px");
      reticleElement.style.setProperty("--probe-trail-y", "0px");
      invalidateScene();
    });

    const updateScrollProbe = (progress) => {
      const now = performance.now();
      const elapsed = Math.max((now - previousScrollTime) / 1000, 1 / 120);
      const scrollVelocity = (progress - previousScrollProgress) / elapsed;
      currentScrollProgress = progress;
      sceneProgress.current.value = progress;
      resolveProbeAnchor(progress, probeAnchor.current);

      if (!finePointer || probe.mode !== "pointer" || !probe.active) {
        const velocityX = gsap.utils.clamp(
          -1,
          1,
          (probeAnchor.current.x - probe.targetX) / elapsed / 2.5,
        );
        const velocityY = gsap.utils.clamp(
          -1,
          1,
          (probeAnchor.current.y - probe.targetY) / elapsed / 2.5,
        );
        const speed = gsap.utils.clamp(
          0,
          1,
          Math.abs(scrollVelocity) * 0.16 + Math.hypot(velocityX, velocityY) * 0.55,
        );

        probe.targetX = probeAnchor.current.x;
        probe.targetY = probeAnchor.current.y;
        probe.velocityX = velocityX;
        probe.velocityY = velocityY;
        probe.speed = speed;
        probe.active = true;
        probe.lastMoveTime = now;
        probe.mode = "scroll";
        moveReticle(probe.targetX, probe.targetY);
        scaleReticle(1 + speed * 0.2);
      }

      previousScrollProgress = progress;
      previousScrollTime = now;
      invalidateScene();
    };

    const returnToChapterAnchor = contextSafe(() => {
      window.clearTimeout(settleTimer);
      resolveProbeAnchor(currentScrollProgress, probeAnchor.current);
      probe.active = false;
      probe.mode = "scroll";
      probe.speed = 0;
      probe.velocityX = 0;
      probe.velocityY = 0;
      gsap.killTweensOf(probe);
      gsap.to(probe, {
        targetX: probeAnchor.current.x,
        targetY: probeAnchor.current.y,
        duration: 0.6,
        ease: "power3.out",
        overwrite: true,
        onUpdate: invalidateScene,
      });
      moveReticle(probeAnchor.current.x, probeAnchor.current.y, true);
      scaleReticle(0.92, true);
      reticleOpacity(0.42);
      reticleElement.style.setProperty("--probe-speed", "0");
      reticleElement.style.setProperty("--probe-trail-x", "0px");
      reticleElement.style.setProperty("--probe-trail-y", "0px");
      invalidateScene();
    });

    const handlePointerMove = contextSafe((event) => {
      const viewport = probeViewport.current;
      const x = gsap.utils.clamp(
        -0.86,
        0.86,
        ((event.clientX - viewport.left) / viewport.width) * 2 - 1,
      );
      const y = gsap.utils.clamp(
        -0.76,
        0.76,
        1 - ((event.clientY - viewport.top) / viewport.height) * 2,
      );
      const firstMove = viewport.lastPointerTime === 0;
      const elapsed = firstMove
        ? 1 / 60
        : Math.max((event.timeStamp - viewport.lastPointerTime) / 1000, 1 / 120);
      const rawVelocityX = firstMove ? 0 : (x - viewport.lastPointerX) / elapsed;
      const rawVelocityY = firstMove ? 0 : (y - viewport.lastPointerY) / elapsed;
      const velocityX = gsap.utils.clamp(-1, 1, rawVelocityX / 3.2);
      const velocityY = gsap.utils.clamp(-1, 1, rawVelocityY / 3.2);
      const speed = gsap.utils.clamp(0, 1, Math.hypot(rawVelocityX, rawVelocityY) / 3.2);

      window.clearTimeout(settleTimer);
      gsap.killTweensOf(probe);
      probe.targetX = x;
      probe.targetY = y;
      probe.velocityX = velocityX;
      probe.velocityY = velocityY;
      probe.speed = speed;
      probe.active = true;
      probe.lastMoveTime = event.timeStamp;
      probe.mode = "pointer";
      viewport.lastPointerX = x;
      viewport.lastPointerY = y;
      viewport.lastPointerTime = event.timeStamp;

      moveReticle(x, y);
      scaleReticle(1 + speed * 0.24);
      reticleOpacity(0.96);
      reticleElement.style.setProperty("--probe-speed", speed.toFixed(3));
      reticleElement.style.setProperty("--probe-trail-x", `${-velocityX * 12}px`);
      reticleElement.style.setProperty("--probe-trail-y", `${velocityY * 12}px`);
      invalidateScene();
      settleTimer = window.setTimeout(settleProbe, 140);
    });

    gsap.set(".beat", { autoAlpha: 0, y: 24 });
    gsap.set(".beat-intro", { autoAlpha: 1, y: 0 });
    gsap.set(".field-image", { autoAlpha: 0, scale: 1.04 });

    const hero = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: ".hero-sequence",
        start: "top top",
        end: "bottom bottom",
        scrub: 0.18,
        invalidateOnRefresh: true,
        onUpdate: (self) => updateScrollProbe(self.progress),
      },
    });

    hero
      .addLabel("introduction", 0)
      .to(sceneProgress.current, { value: 1, duration: 1 }, 0)
      .to(".beat-intro", { autoAlpha: 0, y: -24, duration: 0.06 }, 0.22)
      .addLabel("scan", 0.28)
      .to(".beat-scan", { autoAlpha: 1, y: 0, duration: 0.07 }, 0.28)
      .to(".field-image", { scale: 1.08, autoAlpha: 0.16, duration: 0.08 }, 0.28)
      .to(".beat-scan", { autoAlpha: 0, y: -24, duration: 0.07 }, 0.55)
      .to(".field-image", { scale: 1.1, autoAlpha: 0, duration: 0.09 }, 0.53)
      .addLabel("decision", 0.62)
      .to(".beat-resolution", { autoAlpha: 1, y: 0, duration: 0.08 }, 0.62);

    updateScrollProbe(hero.scrollTrigger.progress);

    gsap.to(".progress-fill", {
      scaleY: 1,
      ease: "none",
      scrollTrigger: { trigger: "main", start: "top top", end: "bottom bottom", scrub: 0.12 },
    });

    ScrollTrigger.batch(".reveal", {
      start: "top 84%",
      once: true,
      onEnter: (elements) => gsap.fromTo(
        elements,
        { autoAlpha: 0, y: 56 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.9,
          stagger: 0.08,
          ease: "power3.out",
          overwrite: true,
        },
      ),
    });

    if (finePointer && stage) {
      stage.addEventListener("pointermove", handlePointerMove, { passive: true });
      stage.addEventListener("pointerleave", returnToChapterAnchor);
      stage.addEventListener("pointercancel", returnToChapterAnchor);
      window.addEventListener("blur", returnToChapterAnchor);
    }

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("resize", cacheViewport, { passive: true });
    window.addEventListener("load", refresh, { once: true });
    ScrollTrigger.addEventListener("refresh", cacheViewport);

    return () => {
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", cacheViewport);
      window.removeEventListener("load", refresh);
      ScrollTrigger.removeEventListener("refresh", cacheViewport);
      if (finePointer && stage) {
        stage.removeEventListener("pointermove", handlePointerMove);
        stage.removeEventListener("pointerleave", returnToChapterAnchor);
        stage.removeEventListener("pointercancel", returnToChapterAnchor);
        window.removeEventListener("blur", returnToChapterAnchor);
      }
    };
  }, {
    dependencies: [reducedMotion, finePointer],
    revertOnUpdate: true,
    scope: root,
  });

  return (
    <div ref={root} id="top" className="app-shell">
      <a className="skip-link" href="#selected-work">Skip to selected work</a>
      <Navigation />
      <div className="progress-rail" aria-hidden="true"><span className="progress-fill" /></div>

      <main>
        <section className="hero-sequence" aria-label="The Unseen Layer introduction">
          <div ref={heroStage} className="hero-stage">
            <img
              className="field-image"
              src="/assets/sar-prediction.jpg"
              alt=""
              aria-hidden="true"
            />
            <div className="field-wash" aria-hidden="true" />
            {!reducedMotion && (
              <div className="scene-canvas" aria-hidden="true">
                <Suspense fallback={null}>
                  <SignalScene
                    progressRef={sceneProgress}
                    probeRef={probeRef}
                    quality={lowQuality ? "low" : "full"}
                    invalidateRef={sceneInvalidate}
                  />
                </Suspense>
              </div>
            )}
            <div className="instrument-corners" aria-hidden="true"><i /><i /><i /><i /></div>
            <div ref={reticle} className="probe-anchor" aria-hidden="true">
              <div className="screen-reticle"><span>PROBE / 01</span></div>
            </div>

            <div className="hero-copy-layer">
              <Beat className="beat-intro" eyebrow="Nguyen Trung Kien · Machine Learning Engineer">
                <h1><span>The</span> Unseen<br />Layer</h1>
                <p className="hero-thesis">I build machines that find signal in noise.</p>
                <div className="scroll-cue"><span /> Scroll to resolve</div>
              </Beat>

              <Beat className="beat-scan beat-right" eyebrow="Field study · Maritime search and rescue">
                <p className="beat-kicker">What looks empty<br />is not empty.</p>
                <div className="metric-cluster">
                  <span><b>86.4</b> Precision</span>
                  <span><b>83.1</b> Recall</span>
                  <span><b>83.6</b> mAP50</span>
                </div>
                <div className="chapter-support">
                  <p className="chapter-label">Model interior · multi-scale features</p>
                  <p className="beat-body">Small objects survive when the system keeps fine-grained spatial evidence in view.</p>
                </div>
              </Beat>

              <Beat className="beat-resolution beat-right" eyebrow="From perception to decision systems">
                <p className="beat-kicker">A prediction<br />is useful<br />only when it<br />can act.</p>
                <p className="beat-body">Ranking, evaluation and fallback behavior turn model output into a dependable product.</p>
                <div className="resolution-evidence">
                  <p className="chapter-label">Selected work · evidence first</p>
                  <p className="resolution-statement">The model is only as trustworthy as the evidence behind it.</p>
                  <a href="#selected-work" className="enter-work">Enter selected work <span aria-hidden="true">↓</span></a>
                </div>
              </Beat>
            </div>

            <div className="stage-meta" aria-hidden="true">
              <span>10.8231° N</span><span>106.6297° E</span><span>FRAME / LIVE</span>
            </div>
          </div>
        </section>

        <section id="selected-work" className="selected-work content-section">
          <div className="section-intro reveal">
            <p className="eyebrow dark">Selected work · 2025–2026</p>
            <h2>Systems built<br />to survive contact<br />with reality.</h2>
            <p>Three projects chosen for visual clarity, engineering depth and honest evidence.</p>
          </div>
          <div className="project-list">
            {projects.map((project, index) => <ProjectBand key={project.title} project={project} index={index} />)}
          </div>
        </section>

        <section id="laboratory" className="laboratory content-section">
          <div className="lab-heading reveal">
            <div>
              <p className="eyebrow">Open laboratory</p>
              <h2>Experiments,<br />not decorations.</h2>
            </div>
            <p>Work in progress stays visible. Each entry links to the code, and its maturity is stated plainly.</p>
          </div>
          <div className="experiment-index">
            {experiments.map(([title, field, href], index) => (
              <a className="experiment-row reveal" href={href} target="_blank" rel="noreferrer" key={title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{title}</strong>
                <em>{field}</em>
                <ArrowIcon />
              </a>
            ))}
          </div>
        </section>

        <section className="principle content-section">
          <div className="principle-grid reveal">
            <p className="eyebrow dark">Working principle</p>
            <blockquote>Start with the failure case. Measure what changes. Keep the claim smaller than the evidence.</blockquote>
            <div className="principle-notes">
              <span>01 / Reproducibility</span>
              <span>02 / Evaluation</span>
              <span>03 / Useful systems</span>
            </div>
          </div>
        </section>

        <footer id="contact" className="site-footer">
          <div className="footer-signal" aria-hidden="true">
            {Array.from({ length: 32 }, (_, index) => <i key={index} />)}
          </div>
          <p className="eyebrow">Ho Chi Minh City · Vietnam</p>
          <h2>Build the next<br />useful model.</h2>
          <div className="footer-links">
            <a href="mailto:NTK.122405@gmail.com">Email <ArrowIcon /></a>
            <a href="https://github.com/nakien0205" target="_blank" rel="noreferrer">GitHub <ArrowIcon /></a>
            <a href="https://www.linkedin.com/in/nguyen-trung-kien-jack/" target="_blank" rel="noreferrer">LinkedIn <ArrowIcon /></a>
            <a href="/assets/Nguyen-Trung-Kien-CV.pdf" target="_blank" rel="noreferrer">CV <ArrowIcon /></a>
          </div>
          <div className="footer-bottom">
            <span>Nguyen Trung Kien</span>
            <span>Machine Learning Engineer</span>
            <span>© 2026</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
