# GlossaryMe

A browser extension for **Chrome and Firefox** that captures technical web pages you choose,
extracts glossary terms with the Anthropic Claude API, and stores a personal, searchable
glossary **entirely on your device**. No backend, no accounts, no sync.

Built with [WXT](https://wxt.dev) (Vite + React + TypeScript), producing both the Chrome
(Manifest V3) and Firefox builds from a single source.

## Features

- **Capture pages you choose** — manually capture the current page, or allowlist a domain
  for automatic capture. A default blocklist keeps mail, banking, and social feeds out.
- **AI term extraction** — sends cleaned page text to the Anthropic Messages API and gets
  back terms with definitions, categories, aliases, and context quotes.
- **Automatic dedupe** — the same term seen across multiple pages appears once, with a
  mention linking back to each source.
- **Searchable side panel** — search, browse terms by category, view definitions and the
  sources where each term appeared.
- **Term status** — mark terms as `learning`, `known`, or `ignored` so filed-away terms
  aren't re-surfaced on later captures.
- **Export** — export your glossary as Markdown or JSON.
- **Private by design** — full article text is never stored. Only URLs, titles, dates, and
  short context quotes are kept, all in local IndexedDB. Your Anthropic API key stays in
  local extension settings.

## Requirements

- [Node.js](https://nodejs.org) 18+ and npm
- An [Anthropic API key](https://console.anthropic.com/) (entered in the extension's
  settings — it is stored locally and used to call the Messages API directly)

## Getting started

```bash
npm install      # install dependencies
npm run dev      # WXT dev build for Chrome with HMR (auto-launches a browser)
```

### Build

```bash
npm run build          # Chrome (MV3) -> .output/chrome/
npm run build:firefox  # Firefox        -> .output/firefox/
npm run build:all      # both targets
npm run zip            # package a Chrome zip for distribution
```

### Load the extension manually

**Chrome** — build, then go to `chrome://extensions`, enable *Developer mode*, click
*Load unpacked*, and select `.output/chrome/`.

**Firefox** — go to `about:debugging#/runtime/this-firefox`, click *Load Temporary Add-on*,
and select `.output/firefox/manifest.json` (or just run `npm run dev:firefox`).

Once loaded, open the extension settings and paste in your Anthropic API key. The default
model is `claude-sonnet-4-6` and can be changed in settings.

## Usage

1. Visit a technical page (docs, an engineering blog, a README, a Stack Overflow answer).
2. Click the toolbar action and choose **Capture this page** — or **Always capture this
   domain** to allowlist it for auto-capture.
3. Open the side panel to search and browse the terms extracted from what you've read.
4. Mark terms as known/ignored, or export the glossary as Markdown or JSON.

## Development

```bash
npm run lint     # wxt prepare, then tsc --noEmit
npm run format   # prettier --write .
npm test         # run the test suite once (vitest)
npm run test:watch
```

### Architecture

The codebase follows a hexagonal (ports & adapters) design: a Chrome/DB/HTTP-agnostic
**domain core** sits behind **ports**, with **adapters** wired in a single composition root.

- `src/domain/` — the core: entity models, port interfaces, and services
  (capture, term, settings, glossary). Depends only on port interfaces.
- `src/adapters/` — port implementations: IndexedDB repositories, the settings store,
  and the Anthropic term extractor.
- `src/transport/` — the CRUD message contract and the worker's message router.
- `src/content/` — readable-DOM text extraction for the content script.
- `src/ui/` — the React side panel and popup surfaces.
- `src/entrypoints/` — WXT entry points (background worker, content script, popup, side panel).

## Privacy

Full article text is **never persisted**. Only URLs, titles, dates, and short context
quotes are stored, all in on-device IndexedDB. Page text is sent to Anthropic only for
extraction, and nothing beyond the extracted terms and quotes is kept. Your API key never
leaves your machine.

## License

MIT
