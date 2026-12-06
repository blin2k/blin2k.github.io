# blin2k.github.io

The personal site of Boshen Lin. It is a static, content-first portfolio built around three ideas:

- Dieter Rams: less, but better.
- Apple: one clear story per viewport, with motion used to explain sequence.
- Notion and Linear: modular information, quiet surfaces, and crisp functional details.

## Stack

- Astro static output
- TypeScript
- Motion for scroll-linked movement, counters, and in-view reveals
- Hand-authored SVG diagrams and CSS
- One generated material study for the hero artwork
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
