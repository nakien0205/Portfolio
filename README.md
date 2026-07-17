# The Unseen Layer

Nguyen Trung Kien's cinematic machine-learning engineering portfolio.

## Run locally

```powershell
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

## Production build

```powershell
npm run build
npm run preview
```

## Main implementation

- `src/App.jsx` - content, GSAP ScrollTrigger choreography, project evidence
- `src/components/SignalScene.jsx` - React Three Fiber signal visualization
- `src/styles.css` - visual system, responsive layout, reduced-motion fallback
- `public/assets/` - local CV and Maritime-SAR evaluation imagery

The 3D scene is lazy-loaded so the name and role render before WebGL finishes loading.

## UI vocabulary

Read [UI_REFERENCE.md](UI_REFERENCE.md) for the names, code locations, and interaction rules of every visible portfolio element.
