# Adrien Joliat — Portfolio

Personal portfolio of Adrien Joliat, built with Astro and deployed as a static website with GitHub Pages.

## Local development

Requirements:

- Node.js 22.12 or newer (use an even-numbered supported release)
- npm

```bash
npm install
npm run dev
```

Astro will print the local development URL in the terminal.

## Production build

```bash
npm run build
npm run preview
```

## Deployment

The site is configured for the special GitHub Pages repository:

`adrienjoliat/adrienjoliat.github.io`

Every push to `main` triggers `.github/workflows/deploy.yml` and publishes the built Astro site through GitHub Pages.

In GitHub repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

## Research scene

The Research section opens with an interactive three.js scene (Sun, Earth, SDO, CHIME, GRACE-FO and a survey drone).
Each spacecraft opens a window with that project's description, figure and resources.

- Project text, tags and resource links live in `src/data/research.ts`; the scene windows and the cards below both read from it.
  To add a paper, poster or repository link, add an entry to that project's `resources` list.
- The scene code is in `src/scripts/research-scene/` and loads only when the section scrolls near the viewport.
- Textures are in `public/research/scene/` (NASA imagery; see `THIRD_PARTY_NOTICES.md`).

## Design direction

The portfolio will use a dark scientific/space visual identity and an information architecture influenced by Brittany Chiang's v4 portfolio while being rebuilt as a modern Astro implementation.

Reference: https://github.com/bchiang7/v4

## Third-party notice

Brittany Chiang's `bchiang7/v4` repository is MIT licensed. If portions of its source code are incorporated later, its copyright and MIT license notice must be preserved in accordance with that license.
