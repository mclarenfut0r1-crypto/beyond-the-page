# GitHub Pages static edition

This repository is the GitHub Pages mirror of **Beyond the Page**, the study guide for
Chinua Achebe's *A Man of the People*. The full, server-backed edition remains on Manus;
this copy is a static build for a shareable GitHub Pages address.

## Build

```sh
VITE_BASE=/beyond-the-page/ VITE_STATIC_SITE=true pnpm build:static
cp dist/public/index.html dist/public/404.html
touch dist/public/.nojekyll
```

`VITE_BASE` makes every bundled asset resolve under the project-page path.
`VITE_STATIC_SITE=true` starts the app in guest mode, keeps the notebook in this browser's
local storage, and hides the classroom and AI-tutor entry points because those require the
Manus server, managed MySQL database and model service.

## Publish

The built files are committed to the `gh-pages` branch and served by GitHub Pages at:

<https://mclarenfut0r1-crypto.github.io/beyond-the-page/>

The `main` branch keeps the source and this note. The Manus-hosted edition is not modified
by this deployment.

## What works in the static edition

- The 3D standing file drawer and all 13 chapters
- Curated evidence cards, sources, themes and exam guidance
- Timed and short exam practice
- The PDF notebook and notes stored locally in the browser

## What needs the Manus edition

- Classroom accounts, shared classes and teacher-visible submissions
- Cloud-synced notebooks and cross-student galleries
- The AI tutor

Those features depend on the Express API, managed MySQL and server-side model access, which
GitHub Pages does not run.
