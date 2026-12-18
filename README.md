<a href="https://webanatomy.vercel.app">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/readme/header-dark.png">
  <img src="brand/readme/header-light.png" alt="Anatomy of a Website: Showing how a website works, from the DNS lookup to the AI answer.">
</picture>
</a>

**[Try it live →](https://webanatomy.vercel.app)**

An illustrated, growing encyclopedia of how a website works, from the DNS lookup to the pixels, and from the `<head>` tag to search results and AI answers.

**The idea:** SEO and GEO start with the website. If the foundation is weak, no keyword strategy or AI optimization can fix it.

## Screenshots

![The home page: the title Anatomy of a Website, the line "SEO and GEO start with the website", and the start of "The journey of a request".](docs/screenshots/home.jpg)

## What's inside

1. **The journey of a request**: an animated diagram that follows one page load through DNS, TLS, the CDN edge, the origin and the database, back to the browser, plus the crawlers that make the same trip.
2. **The layers**: the stack of a website (network, hosting, backend, HTML, CSS, JS, assets, SEO/GEO, quality, workflow), split into what visitors see and what only machines read. The encyclopedia also has an AI group (tokens, RAG, agents and the like). It isn't a layer of a website, so it is marked `stack: false` in `data.js` and left out of this picture.
3. **One head, three audiences**: an example `<head>` linked line by line to the search result, the social card and the AI answer it produces.
4. **Encyclopedia**: 87 terms, each with a plain-English definition, how it works, a real snippet and related terms. It's searchable and filterable, every entry can be deep-linked (`#canonical`), and every term has its own static page ([/terms/canonical](https://webanatomy.vercel.app/terms/canonical), A–Z at [/terms](https://webanatomy.vercel.app/terms)).

**Simple version** ([/basics](https://webanatomy.vercel.app/basics)): the website explained as a restaurant, what happens when you visit, how Google and AI find you, and a history of the web from 1969 to AI search.

## Run it

No build step. Open `index.html`, or serve the folder:

```
python3 -m http.server 8000
```

## Build

The site has no build step to *run* it, but some parts are generated. After editing any page, `data.js`, `app.js`, `steps.js` or `style.css`:

```
node scripts/build.mjs
```

This regenerates `terms/<id>.html` (one page per term), `terms/index.html`, the server-rendered term list and term count inside `index.html` (so crawlers and no-JS visitors get every definition), and `sitemap.xml`. It also stamps every link to `style.css`, `steps.js`, `app.js` and `data.js` with a content fingerprint (`style.css?v=…`). `vercel.json` caches those four files for a year, so a changed file must get a new URL. Sitemap `lastmod` dates only change when a page's content changes, not its styling (tracked in `scripts/lastmod.json`). Commit everything it writes.

A `pre-push` hook in `.githooks/` runs the build and blocks the push if it changed anything, so a stale fingerprint can't ship. In a fresh clone, enable it once with `git config core.hooksPath .githooks`.

## Add a deep-dive page

Deep-dive pages (such as `/api-calls`) are listed in `window.START` in `data.js`, the same list that draws the "Where to start" map. To publish one: write its `<main>` content in `pages/<slug>.html`, give its stop in `START` a `page: "<slug>"` (plus `title`, `summary`, optional `description`), then run `node scripts/build.mjs`. The build writes `/<slug>.html` with the shared head, header and footer, canonical, JSON-LD, a fingerprinted `steps.js`, a sitemap entry and the map link. Render its share card with `node scripts/build-cards.mjs page-<slug>` (needs Chrome). Put `<!-- route -->` in the page for the "you are here" strip. Step-through diagrams use `<figure class="sd">` and `steps.js`.

## Add an entry

All content lives in [`data.js`](data.js). Add an object to `TERMS`:

```js
{ id: "hsts", layer: "quality", term: "HSTS",
  short: "One line.", body: "A few sentences.", code: "optional snippet",
  related: ["https-tls"],
  pic: "logins-and-security#ls-session" }   // optional: adds "See it in pictures"
```

`pic` is optional. It points at one figure in a deep-dive page (`<page-slug>#<figure-id>`); the term page shows a link using that figure's own heading, and the build stops if the page or figure doesn't exist. `layer` must be an id from `LAYERS`. Give a layer `stack: false` to keep it out of the homepage layer picture.

Then run `node scripts/build.mjs`.

## Status

Live and still growing. Today it has 87 encyclopedia terms and 10 deep-dive pages, and new pages are added one at a time. There are no automated tests: the `pre-push` hook only checks that the build output is up to date. Rendering share cards needs Chrome.

---

<p align="center"><a href="https://chaekim.vercel.app"><img src="brand/readme/seal.svg" width="10" height="10" alt=""> <sub>a Chae Kim build</sub></a></p>
