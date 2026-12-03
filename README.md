# Talent Portal onboarding — final developer handoff

Runnable source for the final reviewed Talent Portal onboarding design, including the selected accessibility color corrections. Snapshot: **3 December 2026, published preview version 14**.

- [View the stakeholder preview](https://orion-talent-onboarding-preview.orion-photo-3492.chatgpt.site/)
- [Original Jira ticket: TP-2052](https://orionphotogroup.atlassian.net/browse/TP-2052)
- [Talent Portal Figma](https://www.figma.com/design/YqRaQXMtYz2C12qeiUoTzK/Orion-Talent-Portal)
- [Figma component library](https://www.figma.com/design/IW4drdFZthOZxbVt39yAcJ/Orion-Talent-Portal-Design-System)

This is a front-end implementation reference with sample data. It contains the final UI and its assets; it is not the production Rails application or a connected onboarding backend. The original application code is preserved so developers can inspect the exact reviewed behavior.

## Run locally

Use **Node.js 24** (verified with 24.18.0) and npm. Node 24 is an LTS line; see the [official Node release information](https://nodejs.org/en/about/previous-releases).

```sh
git clone https://github.com/rmascarenhas-opg/talent-portal-onboarding.git
cd talent-portal-onboarding
npm start
```

Open **http://127.0.0.1:4176/**. No npm installation, environment file, API credentials or database is required: there are no third-party runtime dependencies and no build step. Serve through HTTP; do not open the HTML file directly.

If port 4176 is occupied:

```powershell
# Windows PowerShell
$env:PORT = '4180'
npm start
```

```sh
# macOS / Linux
PORT=4180 npm start
```

Stop the server with Ctrl+C. The server listens only on your own computer's loopback address. Any static HTTP server can also serve the contents of `portal-design/` at its root.

## Explore the design

Scroll to the **Preview controls** below the footer. Choose an applicant role, application stage and scenario. The design is fixed to **Light blue + icons**; there is no panel-background selector. Hide controls for an unobstructed preview, then use **Show preview controls** to bring them back.

Applied starts completed. The top stepper is informational; change scenarios using the preview panel. Paperwork and Profile have expandable task details. In Complete, **Days since completion** demonstrates the transition from the completion view through day 7 to the returning-user dashboard from day 8.

The example is saved in browser localStorage. **Reset example** resets sample state; the control-visibility preference is separate. Previous panel-background preferences are cleared on startup and cannot override the fixed design. This storage is not a production data source. Some documented links open real provider/portal pages in a new tab. Missing destinations remain intentionally unwired and never simulate successful completion.

## Start here for implementation

| Guide | What it covers |
| --- | --- |
| [Flow and scenarios](docs/FLOW-AND-SCENARIOS.md) | Role tracks, every stage/scenario key, task sequence, Profile states and completion rules |
| [Integration guide](docs/INTEGRATION.md) | State model, file responsibilities, CTA destinations, missing routes and production integration checklist |
| [Design and accessibility](docs/DESIGN-AND-ACCESSIBILITY.md) | Accepted styling, responsive behavior, verified fixes, remaining WCAG issues and QA |
| [Handoff validation](docs/VALIDATION.md) | Checks run against this standalone package and source provenance |
| [Asset notice](NOTICE.md) | Company artwork/font provenance and licensing limits |

The visible **Profile** stage uses the internal key `portfolio`. Preserve that mapping or migrate it deliberately. Source files named `proposal.css` and `portfolio.js` are still required parts of the final version.

## Commands

```sh
npm run check   # Syntax and local asset/module references
npm test        # Role/state/CTA rules and standalone HTTP server
npm run verify # Both checks
```

Tests do not call the live portal, book interviews, sign paperwork or upload real applicant information.

## Repository layout

```text
portal-design/   Final HTML, CSS, JavaScript, SVGs and assets/
docs/           Developer flow, integration, design and QA guidance
tests/          Node built-in test-runner checks
scripts/        Source/reference verification
server.mjs      Dependency-free local static server
```

The old UAT replica, earlier proposals, comparison page and design lab are excluded. No production credentials or applicant-specific uploader URLs are included. Existing CTA invitation links are documented in `cta-links.js`.

## What the development team still needs to connect

Use authenticated server-side role/status data; map approved task and review states; supply the actual W-9, rate-card, authorization, bank-detail, background-check, headshot and booking-detail routes as applicable. Use server confirmations or approved provider callbacks to advance progress. Wire the existing portal pages rather than recreating the removed dialogs. Remove the preview controls and sample persistence from the applicant-facing production view.

The prototype is **not fully WCAG 2.2 AA conformant**. The requested text CTA, welcome, upcoming-label and tag color fixes are included. The accessibility guide lists the remaining issues and the two colors intentionally left unchanged. Complete production keyboard, screen-reader, zoom and real-form testing before sign-off.

This repository is public under the owner's personal GitHub account. Anyone can view the code and developer instructions or clone it without an invitation. Public access does not grant permission to push changes or an open-source license to the included assets; see NOTICE.md. No company repository is modified by this handoff.
