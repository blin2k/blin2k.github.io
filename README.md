# blin2k.github.io

Boshen Lin’s portfolio brings together selected product work, research, and an interactive material study.

## Stack

- Astro static output
- TypeScript
- Motion and OYN for tactile WebGPU controls, with CSS fallbacks
- Three.js for the material viewer, loaded when its section approaches the viewport
- HTML and SVG interface illustrations, plus generated cover artwork
- Locally hosted variable fonts
- GitHub Pages deployment through Actions

## Local development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The static output is written to `dist/`.

## Deployment

Pushing `main` runs `.github/workflows/deploy.yml` and publishes the static build through
GitHub Pages. The custom domain is `https://blin2k.github.io`.
