# Developer integration guide

This repository is a runnable front-end design reference for the final Talent Portal onboarding tracker. It is not the full production portal and has no application API, authentication, signing service, upload storage or scheduling backend. Keep the accepted rendering and task rules while connecting them to existing portal services.

## Architecture and files

| File | Responsibility |
| --- | --- |
| `portal-design/index.html` | Shell, welcome card, Helpful Resources, footer, preview panel and shared dialog |
| `portal-design/app.js` | DOM rendering/events, sample persistence, visible label mapping, stepper, route-aware action markup |
| `portal-design/flow.js` | Pure role/fixture/view functions and sample state transitions |
| `portal-design/paperwork.js` | Sequential, focused Paperwork renderer |
| `portal-design/portfolio.js` | Independent Profile-task renderer |
| `portal-design/cta-links.js` | Allowed external destinations and unavailable-link classification |
| `portal-design/returning-dashboard.js` | Retained returning-dashboard sample shown after day 7 |
| `portal-design/*.css` | Existing shell styles, responsive rules, final design and task-component styles |
| `portal-design/assets/` and SVGs | Fonts, sprites, resource image and illustrations needed to run the preview |

The application uses native ES modules and browser APIs. Serve it over HTTP using the repository's `npm start` command; opening `index.html` directly is not the supported launch path. There is no front-end package build step.

## Model API

`flow.js` exports:

```js
roles
stages
stageKeys
stageLabels
getTrack(role)
scenariosFor(stage, role)
createState(role, stage, chosenScenario)
getView(state, viewStage = state.stage)
applyAction(state, action, payload = {})
```

`createState()` creates **fixtures**. Do not use it to infer a real applicant's completion state. `getView()` derives presentation data without fetching it. `applyAction()` clones and updates the sample model; it is not a provider callback or persistence service.

The default fixture is `createState('Lead Photographer', 'paperwork', 'all_pending')`. Invalid roles become `No role yet`; invalid stages become `unknown`; a known stage outside the role's track resolves to the path-confirmation view. The UI uses `portfolio` internally while displaying **Profile** in the stepper/selector.

`getView()` includes fields such as `title`, `description`, `status`, `statusTone`, `primary`, `secondary`, `tasks`, `note`, `notice`, `closed`, `preview`, `history`, `resolvedStage` and `returningDashboard`. Actions have `{label, action, disabled?}`. Tasks have `{id, title, description, status, tone, action, owner}`. See the source for exact copy rather than duplicating it in a second implementation.

Only Paperwork and Profile render the applicant task components. Other `tasks`, `activity`, support and resource metadata in `getView()` do not imply matching sections are visible. Recent Activity and the separate Our review panel are not part of the final design.

## State contract for a production adapter

The following fields drive the current view. Map authoritative portal data into a validated presentation model before rendering.

| Fields | Expected values / use |
| --- | --- |
| `role` | Exact supported role string listed in `FLOW-AND-SCENARIOS.md` |
| `stage` | `review`, `interview`, `media`, `paperwork`, `portfolio`, `complete`, `rejected`, `withdrawn`, `outofarea`, `unknown` |
| `scenario` | Fixture/UI variant key; production should derive the appropriate presentation from real data, not expose this selector |
| `requestedStage`, `pathPending` | Preview normalization and unconfirmed-role handling |
| `samples`, `reviewNote` | Initial work review state and optional reviewer note; fixtures use `review` / `changes` |
| `interview`, `appointment` | `not_started`, `booked` or `submitted`, with confirmed booking display text |
| `media`, `mediaNote` | `draft`, `review` or `changes`, plus optional reviewer note |
| `linkAvailable`, `applicationUploaderLink` | Explicit availability and a supplied, validated per-applicant uploader URL; fixtures have no personal URL |
| `nda`, `rate`, `w9`, `deposit` | Booleans for confirmed document completion; Portrait excludes `rate` from gating |
| `backgroundSigned` | Whether the final background-check authorization was signed |
| `background` | `not_started`, `processing` or `passed`; signing is not equivalent to passing |
| `bio`, `headshot`, `images` | Each one of `draft`, `submitted`, `review`, `changes`, `approved` |
| `portfolio`, `portfolioNote` | Overall portfolio state (`draft`, `submitted`, `review`, `changes`, `approved`) and optional image-change note |
| `completedDays` | Elapsed-day count supplied to the view; day 0–7 shows onboarding, greater than 7 shows the returning dashboard |
| `availability` | Whether availability is saved; controls completion CTA wording, not a Paperwork task |

Other fields such as `log`, `updated`, `demoModified`, `bioText`, `supportRequested`, `helpTopic`, `availabilityChoices`, `formUnavailable` and `statusChecked` support local fixtures or legacy sample interactions. They are not a production API specification. No raw tax, bank, identity or signed-document data is needed by this tracker.

The normalization functions support older saved preview data (including missing headshot/background-signature fields). Production must validate its own schema and handle unrecognized states explicitly; do not rely on the browser-local migration logic for backend compatibility.

## CTA resolution and navigation

The resolver exports:

```js
getCtaDestination(action, state) // string URL or null
destinationStatus(action, state) // { status, reason }
```

`destinationStatus().status` is one of `ready`, `personalized`, `pending`, `none`, `unspecified`. It explains route availability, not task completion. Stage and sequential-task gates are enforced by the view/action model and renderer; the resolver is not an authorization check.

The constants in `portal-design/cta-links.js` are the exact destinations supplied during design work. The following table describes their current use. Booking/provider URLs have not been revalidated as part of this handoff; confirm ownership, role mapping and environment before production release.

| Action key | Current destination behavior |
| --- | --- |
| `submit_samples`, `submit_media` | Valid supplied `applicationUploaderLink`; otherwise `personalized` with no URL |
| `book_interview` | Lead Photographer and Lead Videographer: `https://ambassadorsorionphoto.youcanbook.me/`; other roles return `none` |
| `record_interview` | Associate roles: the configured Spark Hire job URL. Portrait Photographer: the separately configured Spark Hire assessment link. Exact values are in `cta-links.js`; other roles return `none` |
| `submit_bio`, `submit_images`, `view_portfolio` | Lead Photographer: `https://talent.orionphotogroup.com/`; other roles return `none` |
| `submit_headshot` | No supplied route; falls through to `unspecified` |
| `save_availability` | Any of the five applicant roles: `https://talent.orionphotogroup.com/`; unconfirmed role returns `none` |
| `sign_nda`, `sign_rate`, `complete_w9`, `complete_deposit` | `pending`; no URL supplied/decided |
| `sign_background` | `none`; no background-check link supplied |
| `view_booking`, `view_submission` | `unspecified`; no confirmation-view URL supplied |
| Any other action | `unspecified` unless separately handled by the shell |

The portfolio/availability destinations are the supplied portal home URL, not newly invented deep links. Connect the existing production pages through the agreed application routing mechanism. Do not treat the home URL as evidence of the final internal route.

### Personal uploader validation

The resolver requires all of the following:

1. `linkAvailable === true` and a string `applicationUploaderLink`.
2. HTTPS, with no whitespace/control characters or backslashes and no username/password in the URL.
3. Exact origin `https://talent-uploader.orionphotogroup.com` and exact pathname `/uploader`.
4. Exactly one `talent_submission_id` query parameter with a nonempty value.

It preserves the supplied URL and complete query; it does not construct personal links from names, email addresses or record IDs. The repository contains no real per-applicant uploader link. Server authorization remains necessary even when a URL passes this client-side allowlist.

### Button behavior

`app.js` renders an available destination as an anchor with `target="_blank"` and `rel="noopener noreferrer"`. It renders a missing destination as a button. Sequentially locked actions have `disabled` and `aria-disabled="true"`, and never receive an href.

The final UI deliberately returns early for signing, tax/payment, bio/headshot/images, sample upload, interview booking/recording, booking-detail and background-signature action handlers. Availability at Complete and interview confirmation also return early. Therefore an unwired button remains visible but inert; it does not open a substitute modal or pretend that the task succeeded.

Some old sample-dialog and upload-simulation code remains below those early-return guards in `app.js`. Those branches are unreachable for the guarded final onboarding actions. Do not use their example file limits, sample receipts, slot choices or simulated progress as production requirements, and do not remove the guards merely to make an unwired button respond.

Shell interactions are separate: Profile navigation, Resource Center and Learn More still use explanatory preview dialogs; Settings, Notifications, Log Out and returning-dashboard controls are not fully connected. Replace these with the existing portal shell behavior during integration.

## Completion and review rules to preserve

- Clicking or opening a destination does not call `applyAction()` and does not confirm completion, signature, approval or booking.
- Use backend/provider-confirmed results to refresh the model after the user returns. Do not mark a document complete merely because its page opened.
- Enforce Paperwork order and the Portrait Rate-card exception on the server as well as in the presentation layer.
- Background signature sets processing; a separate check result marks it passed.
- Bio, headshot and images can be worked on independently. When all are submitted/reviewable, the portfolio moves to team review, not approval.
- Portfolio approval and overall stage advancement require authoritative team/backend state. The sample reducer does not automatically advance the application to another stage.
- Use the actual onboarding-completion timestamp for the day-8 switch, retaining the approved day-7-inclusive behavior. Agree timezone and elapsed-day semantics with the product owner.
- Preserve any approved items when requesting changes. Reviewer text is escaped before being inserted into HTML; keep this protection when using real notes.

## Browser storage and preview-only controls

| localStorage key | Value |
| --- | --- |
| `orion-onboarding-design-system-v1` | JSON `{version: 1, state}` for the sample application |
| `orion-design-system-preview-controls-v1` | `hidden` or `visible` |

The old onboarding-dark, welcome-dark and `orion-design-system-panel-background-v1` preference keys are removed on startup. The welcome card is light only. Onboarding panels are fixed to Light blue + icons (`data-panel-background="blue-icons"`); there is no background selector or saved background preference.

Production integration should replace fixture loading/local sample persistence with an authenticated data source and remove or restrict the role/stage/scenario/reset/completion-day controls. Keep only user-facing preferences explicitly intended for production. Never persist real tax, banking or identity-form contents in this sample storage.

`selectedStage` is an in-memory preview of another stage. It does not change `state.stage`; the real current stage must remain authoritative. Paperwork/Profile disclosure state is in-memory only. The `?embedded` query flag changes presentation for embedding, not the application state.

## Integration sequence

1. Run and review the final preview, including the role/scenario matrix in [Flow and scenarios](FLOW-AND-SCENARIOS.md).
2. Identify the existing production status fields, required document flags, review outcomes and completion timestamp. Add a small, validated adapter to the presentation model.
3. Reuse the real portal shell and account information. Replace fixture names, dates and calendar content.
4. Connect each agreed existing route/provider destination. Keep unspecified routes explicit until confirmed; do not introduce duplicate forms or new signing/upload modals.
5. Refresh progress from confirmed backend events and preserve the separation between submitted, processing and approved states.
6. Run the repository checks and verify real journeys at desktop/tablet/mobile widths, including keyboard operation and the documented outstanding accessibility findings.

## Items requiring production confirmation

- Final routes for NDA, Rate card, W-9, direct deposit, background signature, headshot upload and booking/submission confirmation.
- Correct existing internal pages for bio/images/portfolio/availability beyond the supplied portal home URL.
- Provider link ownership and correct production versus UAT environment.
- Source-of-truth field mapping, team-review transitions and approved document/portfolio status semantics.
- Actual uploader limits and validation/error/retry behavior, authentication and authorization.
- Day-boundary/timezone behavior for the post-completion dashboard switch.
- Production copy accuracy where the preview mentions email notifications or retained submissions.

These are integration boundaries, not evidence that those services are absent from the existing portal. The handoff does not create or replace them.
