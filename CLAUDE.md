# ryuu.js / domo.js

JavaScript SDK (published as `ryuu.js` on npm) for building custom apps inside the Domo platform. Apps run in iframes; this library handles authenticated HTTP requests, messaging with the parent window, mobile WebView bridges, and provides high-level helpers for Data API, AppDB, Code Engine, Workflows, and AI services.

- **Version:** 6.0.12-alpha.0 (master's `package.json`; only X.Y.Z is read by Release, as a minimum)
- **Zero runtime dependencies**
- **Build:** Webpack 5 → UMD bundle at `dist/domo.js` (~28KB), exposed as global `Domo`
- **Tests:** Jest (`npm test`) — `sdk` project (jsdom, `src/`), `ci` project (node, `scripts/ci/`) and `demo` project (node, `demo/`)
- **Type check:** `npm run typecheck` (SDK + CI scripts + demo build scripts)
- **Releasing:** automated `beta` → `rc` (first beta 7d + 3d quiet) → `latest` (7d) pipeline; a `release:hotfix` PR label skips both soaks. See [RELEASING.md](RELEASING.md). Never `npm publish` by hand.

## Conventions

Always consume and apply [CONVENTIONS.md](CONVENTIONS.md) to all code you write or modify in this repo, tests and scripts included. It is imported here so it is in context every session; do not skip it for small changes.

@CONVENTIONS.md

The file was written for a JS/React codebase. Its JSX and Immer rules apply only where JSX or Immer are used, which this SDK does not.

## Commands

```
npm test            # jest --silent (all three projects)
npm run typecheck   # tsc --noEmit for src/, scripts/ci/ and demo/
npm run coverage    # jest --coverage --silent
npm run build       # webpack production build → dist/domo.js
npm run build:demo  # node demo/build.js
npm run upload:dev       # build + domo publish the demo app to the dev instance (ryuu.js@beta); needs `domo login -i dev.dev.domo.com` first
npm run upload:demo      # same for the demo instance (ryuu.js@rc)
npm run build:demo:dev   # the same builds without publishing → demo/.build/dev/ (build:demo:demo for demo)
npm run ci:build    # compile scripts/ci → .ci-out/
npm run release:plan      # what Release would do now (SIMULATE_NOW=+15d, MASTER_REF=HEAD supported)
npm run release:rehearse  # full merge → beta → publish rehearsal in a throwaway clone; never pushes or publishes
```

## Release Pipeline

```
.github/workflows/
├── pr-validate.yml     # PR gate: typecheck, test, build, package contents
├── release.yml         # push/cron/dispatch: plan (decides) -> prepare (builds, no secrets) -> push (deploy key, no repo code)
└── publish.yml         # dispatched on a v* tag: verifies the tag commit, rebuilds, npm publish via OIDC
scripts/ci/
├── lib.ts              # Pure decision logic (version line, beta/rc numbers, soak gates, Jira blocker rule)
├── jira.ts             # Jira Cloud search client (POST /rest/api/3/search/jql)
├── github.ts           # release:hotfix integrity: label applied before merge by a maintainer/admin
├── release.ts          # CLI: gathers npm/git/Jira state, writes the decision to $GITHUB_OUTPUT
├── prepare-release.sh  # No credentials: build, test, compare package, version-only commit + tag, verify, write a git bundle
├── push-release.sh     # Deploy key, no repo code: fetch the bundle, re-verify, push the tag (+ release branch), dispatch publish
├── verify-tag.sh       # Publish gate: every commit in the GA → rc → beta → master chain is a bot-made version bump
├── same-artifact.sh    # Compare two npm-pack tarballs (names, modes, symlinks, contents, install scripts)
├── rehearse.sh         # Local end-to-end rehearsal (npm run release:rehearse)
├── testing/repo.ts     # Test helper: throwaway git repos with stub npm/gh
└── __tests__/          # lib, jira, github, verify-tag, push-release, same-artifact
```

## Annotated File Tree

```
src/
├── index.ts                        # Re-exports everything (barrel file)
├── domo.ts                         # Domo class: static API surface, MessageChannel setup
├── domo.test.ts                    # Tests for the Domo class
├── init.ts                         # MutationObserver setup, __mutationObserverCallback export
├── transport.ts                    # Shared mutable HTTP transport — namespace services read from here,
│                                   #   Domo.extend() updates it so overrides propagate everywhere
│
├── types/
│   └── global.d.ts                 # Ambient types for mobile globals (domovariable, domofilter, webkit)
│
├── models/
│   ├── errors.ts                   # Structured error types: DomoHttpError, DomoAuthError,
│   │                               #   DomoTimeoutError, DomoValidationError, DomoConnectionError
│   │
│   ├── constants/
│   │   └── general.ts              # DomoEvent const object, eventToListenerMap, getToken()
│   │
│   ├── enums/
│   │   ├── askReply.ts             # EventType const: ASK, ACK, REPLY
│   │   ├── data-formats.ts         # DataFormats enum (MIME-based Accept headers)
│   │   ├── domo-data-types.ts      # DomoDataTypes enum (STRING, LONG, DECIMAL, etc.)
│   │   └── request-methods.ts      # RequestMethods enum (GET, POST, PUT, DELETE)
│   │
│   ├── interfaces/
│   │   ├── ask-reply.ts            # AskReplyMap, AskRequestStatus, AskResponseStatus
│   │   ├── filter.ts               # Filter union type, operator/dataType enums
│   │   ├── json.ts                 # Loose JSON type (Json, JsonMap, JsonArray)
│   │   ├── request.ts              # RequestOptions (incl. schema), QueryParams, ResponseBody types
│   │   └── variable.ts             # Variable interface { functionId?, name?, value }
│   │
│   └── services/                   # Business logic
│       ├── ai.ts                   # domo.ai.generateText, domo.ai.textToSQL
│       ├── appdata.ts              # requestAppDataUpdate, onAppDataUpdated, handleAppData
│       ├── appdb.ts                # domo.appdb.{list,get,create,update,remove,query,partialUpdate,bulk*,export,*Collection}
│       ├── codeengine.ts           # domo.codeEngine(alias, input)
│       ├── data.ts                 # domo.data.query(alias, opts), domo.data.sql(alias, sql)
│       ├── dataset.ts              # onDataUpdated, handleDataUpdated
│       ├── env.ts                  # buildEnv() — typed env from query params + GET /domo/environment/v1
│       ├── filters.ts              # requestFiltersUpdate, onFiltersUpdated, handleFiltersUpdated
│       ├── http.ts                 # domoHttp, get, getAll, post, put, delete (+ schema validation, interceptors, debug)
│       ├── interceptors.ts         # Request interceptor middleware (onion model)
│       ├── navigation.ts           # navigate(url, isNewWindow) via window.parent.postMessage
│       ├── variables.ts            # requestVariablesUpdate, onVariablesUpdated, handleVariablesUpdated
│       └── workflow.ts             # domo.workflow.start, domo.workflow.getInstance
│
└── utils/
    ├── ask-reply.ts                # handleAck, handleReply — request lifecycle tracking
    ├── data-helpers.ts             # domoFormatToRequestFormat (user format → DataFormats enum)
    ├── debug.ts                    # domoDebug singleton — category-based logging, localStorage persistence
    ├── domoutils.ts                # setContentHeaders, setAuthTokenHeader, handleNode, processBody
    ├── filter.ts                   # isFilter, isFilterArray, guardAgainstInvalidFilters
    ├── general.ts                  # isSuccess, isVerifiedOrigin, getQueryParams, setFormatHeaders, generateUniqueId, isIOS, isMobile
    └── variable.ts                 # isVariable, isVariableArray, guardAgainstInvalidVariables
```

## Key Architecture Decisions

- **Static class, no instantiation.** All public API is `Domo.get()`, `Domo.onFiltersUpdated()`, etc.
- **Service methods use `this`** referencing the Domo class. They're assigned directly as static properties (not `.bind()`); only handlers inside `connect()` use `.bind(this)`.
- **Namespace services** (`data`, `appdb`, `ai`, `workflow`) are plain objects with functions that call through `transport.ts` — a mutable registry of `get`/`post`/`put`/`delete`. `Domo.extend()` updates both the Domo class properties and the transport, so overrides propagate to all services.
- **MessageChannel (receive-only)** — SDK creates a `MessageChannel`, transfers `port2` to the parent via `window.parent.postMessage` during subscribe. Parent sends events (filtersUpdated, variablesUpdated, ack, etc.) through `port2`; SDK listens on `port1`. **Outbound SDK messages** (requestFiltersUpdate, requestVariablesUpdate, navigate, etc.) always use `window.parent.postMessage` — this is intentional: the parent can verify `event.origin` on postMessage, whereas MessagePort events carry no origin. Legacy `window.postMessage` listener for v4.7.0 compat.
- **MutationObserver** — single observer on `document.documentElement` with `subtree: true`, catches all DOM additions at any depth. Injects auth token (`ryuu_sid`) into relative `href`/`src` attributes. Token fetched once per batch, early bail if no token. Setup in `init.ts`.
- **Mobile bridge:** tries global `domofilter`/`domovariable` objects first (resolved with a `typeof` guard, since mobile browsers and some native hosts never define them), then `webkit.messageHandlers` (iOS), then `window.parent.postMessage` whenever a bridge is missing or throws (DOMO-509635).
- **`domo.env`** — synchronously populated from query params, then enriched in the background from `GET /domo/environment/v1`.
- **Structured error hierarchy** — `DomoHttpError` > `DomoAuthError` for HTTP; `DomoConnectionError` for network; `DomoValidationError` for input validation and schema failures.
- **Request interceptors** — onion-model middleware chain via `Domo.intercept()`. Wraps the fetch call in `domoHttp`.
- **Debug mode** — `Domo.debug.enable()` or `localStorage.__domo_debug__`. Logs HTTP requests, MessageChannel messages, filter/variable updates with category filtering.

## Debug Log Prefixes

All messaging is logged through `domoDebug.log('messages', prefix, eventType, payload)` with structured prefixes:

| Prefix | Direction | Transport | Where |
|---|---|---|---|
| `received:channel` | in | MessageChannel (port1) | `domo.ts` — port1.onmessage |
| `received:postMessage` | in | window.postMessage | `domo.ts` — legacy handler |
| `sent:postMessage` | out | window.parent.postMessage | subscribe, filter, variable, appData, navigate |
| `sent:mobile` | out | mobile bridge | domofilter, domovariable, webkit |
| `sent:ack` | out | window.postMessage | legacy ACKs in `domo.ts` |
| `sent:ack:channel` | out | MessagePort (responsePort) | ACKs in filters, variables, dataset, appdata handlers |

## New APIs (v6.0+)

| API | Description |
|---|---|
| `Domo.intercept(fn)` | Register request interceptor, returns unsubscribe |
| `Domo.debug.enable(categories?)` | Enable debug logging (`'http'`, `'messages'`, `'filters'`, `'variables'`, `'all'`) |
| `Domo.debug.disable()` | Disable debug logging |
| `RequestOptions.schema` | Optional `{ parse }` for runtime response validation |
| `requestAppDataUpdate(payload, onAck, onReply, { echoRequestId })` | Optional 4th opts bag — echoes a host correlation id (DOMO-483472) back on the wire |
| `requestFiltersUpdate(filters, pageStateUpdate, onAck, onReply, { echoRequestId })` | Optional 5th opts bag — echoes a host correlation id (DOMO-483472) back on the wire |

## Error Types

| Class | Thrown When |
|---|---|
| `DomoHttpError` | Non-2xx HTTP response (has `status`, `statusText`, `body`, `headers`) |
| `DomoAuthError` | 401 or 403 response (extends `DomoHttpError`) |
| `DomoConnectionError` | Network failure (fetch rejects) |
| `DomoValidationError` | Invalid filters/variables/schema parse failure (has `errors[]`) |
| `DomoTimeoutError` | Request or message timeout (has `url`) |

## Gotchas

- `DomoEvent` is a `const` object (not a TS enum).
- `DataFormats` enum values are MIME strings (e.g., `CSV = 'text/csv'`, `JSON = 'application/json'`).
- Auth header is `X-DOMO-Ryuu-Session`.
- Filter wire event name is `"filter"` (not `"filtersUpdated"`), and the wire format uses `columnName` + `operator` (desktop) or `column` + `operand` (mobile).
- `requestFiltersUpdate(null)` **clears all filters** on the parent page.
- `onFiltersUpdated` calls `connect()` without skipFilters; the SUBSCRIBE replay delivers initial filters. All other listeners call `connect(true)`. The SDK intentionally does NOT follow up with `requestFiltersUpdate(null, false)` — DomoWeb treats a null-filter request as a page-level clear (DOMO-483920).
- `handleNode(node, token)` takes two args and recurses into children.
- `setAuthTokenHeader(headers, token)` takes two args.
- `appdb.create` and `appdb.update` auto-wrap documents in `{ content: ... }` if not already wrapped.
- `data.sql` uses POST (not GET) with `Content-Type: text/plain`.
- Validation errors (`guardAgainstInvalidFilters`, `guardAgainstInvalidVariables`) log the expected data model as an actual object to `console.error` before throwing `DomoValidationError`.
- `Domo.listeners` is typed via `DomoListeners` interface — callback signatures are `(filters: Filter[]) => void`, `(variables: Variable[]) => void`, `(appData: string) => void`, `(alias: string) => void`.
- Interceptors wrap the fetch call (not the entire domoHttp flow), so headers/auth are already set when the interceptor runs.
- Host echo correlation (DOMO-483472): inbound `onAppDataUpdated` / `onFiltersUpdated` callbacks receive an optional 2nd `requestId?: string` arg holding the host's correlation id. Outbound `requestAppDataUpdate` / `requestFiltersUpdate` accept `{ echoRequestId }` in their opts bag; the SDK emits it as a wire field distinct from its own ACK-tracking `requestId`. Validated against `^[A-Za-z0-9_\-:.]{1,128}$` (mirrors DomoWeb's `sanitizeRequestId`).
