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

The `Deploy GitHub Pages` workflow builds the site on every push to `main`, uploads the
static output as a Pages artifact and deploys it with GitHub's own Pages token. The live
address is:

<https://mclarenfut0r1-crypto.github.io/beyond-the-page/>

The `gh-pages` branch keeps a prebuilt copy for reference. The Manus-hosted edition is not
modified by this deployment.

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
