# Architecture

GlossaryMe follows a **hexagonal (ports & adapters)** design. A browser/DB/HTTP-agnostic
**domain core** sits behind a set of **ports**; **adapters** implement those ports and are
wired together in a single **composition root**. Domain services depend only on port
interfaces — never on `chrome.*`, IndexedDB, or `fetch` — which keeps the core testable and
lets any adapter be swapped (or faked in tests) without touching business logic.

## Component diagram

```mermaid
flowchart TB
    subgraph UI["UI surfaces (React)"]
        popup["Popup<br/>(capture this page /<br/>allowlist domain)"]
        sidepanel["Side panel<br/>(glossary · activity · settings)"]
    end

    subgraph CS["Content script"]
        dom["dom-extraction<br/>(readable page text)"]
    end

    subgraph SW["Background service worker (MV3)"]
        router["Message router<br/>(CRUD contract)"]

        subgraph CORE["Domain core (ports & adapters)"]
            direction TB
            subgraph SVC["Services"]
                capture["CaptureService"]
                terms["TermService"]
                settings["SettingsService"]
                glossary["GlossaryService"]
            end
            ports{{"Ports<br/>PageReader · TermExtractor(Registry)<br/>Term/Source/Mention/CaptureRepository<br/>SettingsStore · CaptureProgressSink · Clock"}}
            SVC --> ports
        end

        subgraph ADAPT["Adapters"]
            pagereader["TabPageReader"]
            registry["TermExtractorRegistry"]
            repos["IndexedDB repositories<br/>terms · sources · mentions · captureLog"]
            store["ChromeSettingsStore"]
            sink["ChromeCaptureProgressSink"]
            clock["SystemClock"]
        end

        ports -.implemented by.-> ADAPT
        comproot["composition-root<br/>(builds & injects adapters)"]
    end

    subgraph EXT["External"]
        idb[("IndexedDB<br/>glossary data")]
        chromestore[("chrome.storage.local<br/>settings only")]
        anthropic["Anthropic API"]
        openai["OpenAI API"]
        ollama["Ollama (local)"]
    end

    popup -- sendMessage --> router
    sidepanel -- sendMessage --> router
    router --> capture & terms & settings & glossary
    capture -- reads tab --> dom

    pagereader --> dom
    repos --> idb
    store --> chromestore
    registry --> anthropic & openai & ollama
    comproot -.wires.-> SVC
    comproot -.wires.-> ADAPT
```

## Capture pipeline

`CaptureService.addCapture` is the heart of the app. Every capture writes a **capture-log
entry regardless of outcome** (success / error / skipped) so the UI can always show what
happened — and so **API errors never interrupt browsing**. Term dedupe is the core
invariant: the same term seen on multiple pages is stored **once** with a mention per source.

```mermaid
sequenceDiagram
    autonumber
    participant U as User / auto-trigger
    participant Cap as CaptureService
    participant PR as PageReader
    participant EX as TermExtractor<br/>(chosen provider)
    participant VAL as validateExtractedTerms
    participant DB as IndexedDB<br/>(terms/sources/mentions)
    participant LOG as captureLog

    U->>Cap: addCapture(tabId, trigger)
    Cap->>PR: read readable page text
    PR-->>Cap: ExtractedPage
    Cap->>EX: extract(page, options)
    EX-->>Cap: raw candidate terms
    Cap->>VAL: drop low-confidence / generic /<br/>quote-less / not-on-page terms
    VAL-->>Cap: validated terms
    Cap->>DB: merge — upsert term,<br/>add mention if new (term, source)
    Cap->>LOG: write capture-log entry (always)
    Cap-->>U: Capture result
```

## Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| **Domain core** | `src/domain/` | Entities, `*Query`/`*Spec`/`*Collective` types, port interfaces, and the services (capture, term, settings, glossary). No `chrome.*` / IndexedDB / `fetch`. |
| **Adapters** | `src/adapters/` | Port implementations: IndexedDB repositories (+ a generic `IndexedDbRepository<T>` base), the settings store, the term extractors behind a provider registry, page reader, progress sink, clock. |
| **Transport** | `src/transport/` | `messages.ts` (the CRUD message contract) and `message-router.ts`, a thin worker adapter mapping each message to a service call. |
| **Content** | `src/content/` | Readable-DOM text extraction run in the page. |
| **UI** | `src/ui/` | React side panel and popup surfaces; talk to the worker only via `sendMessage`. |
| **Entrypoints** | `src/entrypoints/` | WXT entry points: `background.ts` boots the composition root and registers the router, auto-capture, and the selection context menu; plus content, popup, and side-panel mounts. |
| **Composition root** | `src/composition-root.ts` | The one place adapters are constructed and injected into services. |

## Data & privacy

All glossary data lives in **IndexedDB** inside the service worker across four stores —
`terms` (keyed by normalized term key), `sources`, `mentions` (term↔source, indexed by
`termKey` / `sourceId` / compound `term_source`), and `captureLog`. `chrome.storage.local`
holds **only settings**.

Full article text is **never persisted** — only URLs, titles, dates, and short context
quotes. Page text is sent to the chosen LLM provider for extraction and nothing beyond the
extracted terms and quotes is kept. With Ollama, extraction runs entirely on-device.
