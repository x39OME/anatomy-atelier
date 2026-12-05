# Anatomy Atelier

An interactive 3D anatomy atelier for the browser: ten organs, twelve languages, X-ray, cross-sections and labelling quizzes. Built with Vite, TypeScript and three.js.

> Based on [Anatomy Atelier](https://github.com/thebuggeddev/anatomy) by [thebuggeddev](https://github.com/thebuggeddev).

## About

Anatomy Atelier is a web app for learning human anatomy in 3D. Pick an organ, rotate and zoom its model, tap the markers to learn its structures, slice it open to see a cross-section, then test yourself. Everything runs in the browser, with no backend and no account.

## Features

- **10 organs:** heart, brain, lungs, liver, kidneys, eye, intestine, stomach, pancreas and skin.
- **12 languages:** English, Arabic (full right-to-left layout), Spanish, Hindi, Chinese, Portuguese, French, German, Japanese, Russian, Indonesian and Korean.
- **Viewer tools:** rotate, zoom, isolate, cross-section, wireframe, X-ray, organ motion, compare and snapshot.
- **Study tools:** key facts, learning cards, lessons, a labelling quiz, personal notes and saved organs.
- **Light and dark themes**, with a layout that works on mobile.

Notes, saved organs and quiz scores are stored only in your browser (`localStorage`).

## Getting started

### Requirements

- [Git](https://git-scm.com)
- [Node.js](https://nodejs.org) 22.18 or newer (includes `npm`)
- A modern browser with WebGL support

### Install and run

1. Clone the repository:

```bash
git clone https://github.com/x39OME/anatomy-atelier.git
```

2. Enter the project folder:

```bash
cd anatomy-atelier
```

3. Install the dependencies:

```bash
npm install
```

4. Start the development server:

```bash
npm run dev
```

Then open <http://localhost:5173>. You are redirected to your browser's language, or you can open one directly, such as `/en` or `/ar`.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server with hot reload |
| `npm run build` | Type-checks, builds into `dist/`, then generates an HTML page for each language |
| `npm run preview` | Serves the production build locally |
| `npm run i18n:audit` | Checks the translations for consistency |
| `npm run i18n:export` | Exports the translation strings |

## Deployment

`npm run build` produces a static site in `dist/` that can be hosted on any static host. Routing is already configured for Vercel (`vercel.json`) and Netlify (`public/_redirects`).

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variable (optional) | `SITE_URL`: your site's address without a trailing slash, used for canonical and language links |

## Controls

- Drag to rotate, scroll to zoom, and select a marker to learn about that structure.
- Keyboard: arrow keys rotate, `+` and `-` zoom, `Esc` deselects, and `PageUp` / `PageDown` (or `[` / `]`) switch organs.
- **Authoring mode** for developers: open `/en?authoring=1` and click on a model to get the coordinates of a new marker.

## Project structure

```
index.html          Page shell
src/main.ts         Interface, state and events
src/viewer.ts       3D scene, viewer tools and lighting
src/organs/         GLB model loader and the procedural stomach
src/orig/           Interface and organ dictionaries for 12 languages, and marker positions
src/content.ts      Merges the dictionaries with the extra content
src/data.ts         Extended notes (Arabic and English)
src/extras.ts       Text for the added features and the stomach
src/style.css       Styles and the light and dark themes
public/models/      3D models
public/anatomy/     Illustrations
scripts/            Language page generation and translation checks
```

## Tech stack

Vite 6, TypeScript, three.js, three-mesh-bvh and lucide. No UI framework.

## Limitations

- The content is for education and has not been reviewed by a medical professional. Do not rely on it for health decisions.
- The stomach is a simplified model generated in code, unlike the other organs.
- The other nine models are hollow shells, so a cross-section shows a flat cut colour with no internal tissue.
- Some added features have text in Arabic and English only; other languages show the English version.

## Credits and licensing

The 3D models, illustrations and dictionaries come from the [original project](https://github.com/thebuggeddev/anatomy) by [thebuggeddev](https://github.com/thebuggeddev). That repository has no license file, so the rights to those materials remain with their owners. This repository does not grant a license to them.
