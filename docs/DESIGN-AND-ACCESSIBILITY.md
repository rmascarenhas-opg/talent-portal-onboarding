# Design and accessibility handoff

This document describes the final onboarding preview, including the selected contrast corrections published as Site version 13 on 3 December 2026. It is an implementation reference, not a declaration of WCAG conformance.

## Design source and accepted presentation

- [Talent Portal designs](https://www.figma.com/design/YqRaQXMtYz2C12qeiUoTzK/Orion-Talent-Portal) and [component library](https://www.figma.com/design/IW4drdFZthOZxbVt39yAcJ/Orion-Talent-Portal-Design-System).
- Stepper reference: Talent Portal node `103:1442`, with disabled styling from adjacent `103:1154`. Completed circles, numbered current/upcoming circles and equal horizontal spacing are retained. Steps display progress and are not links or buttons.
- Welcome reference: node `5724:94413`. Light welcome card only; the dark welcome and dark onboarding options were removed. Illustration sits above the left-aligned title. Copy changes for Complete and the four terminal outcomes.
- Tag reference: component-library node `16:436`, tag `57:4739`. Shape and typography remain; final text color is intentionally darker than the original reference.
- **Light blue + icons is the fixed panel design** (`blue-icons`). The Panel background selector is removed, and previous saved background preferences are cleared on startup.
- The light-blue tint applies to active/banner areas, not the white Paperwork/Profile overview rows. Illustrations support the adjacent copy.
- Paperwork and Profile use a compact current-task card and a native expandable overview with vertical dots/checkmarks. No second horizontal stepper was added. Their section begins 32px below the preceding area.
- Helpful Resources sits below both onboarding and welcome columns. The old profile-percentage card, Recent Activity, extra help card and comparison toolbar are absent.
- Preview controls are below the footer and can be hidden. They are review tooling, not applicant controls for production.

The UI label **Profile** still uses the internal `portfolio` stage key. See [flow documentation](FLOW-AND-SCENARIOS.md) before renaming any state fields.

## CSS ownership and load order

Keep the load order in [index.html](../portal-design/index.html). Later files deliberately override the retained foundation:

1. `proposal.css`: font declarations and shared base styles. Despite its filename, this is a required dependency of the final UI.
2. `returning-dashboard.css`: retained returning-user view.
3. `portal-foundation.css`: portal navigation, header, page columns and footer.
4. `component-responsive.css`: container sizing and responsive behavior.
5. `design-system.css`: final tracker, welcome, tag and action styling.
6. `paperwork.css`, `portfolio.css`: final compact task components.

Do not copy the earlier top-level `proposal/`, `dist/` replica or Paperwork lab as the current design. This repository's `portal-design/` is the final source.

## Current tokens and typography

Tokens are in [design-system.css](../portal-design/design-system.css).

| Purpose | Value | Notes |
| --- | --- | --- |
| Navigation/title navy | `#060721` | `--orion-navy` |
| Text actions | `#060721` | `--orion-link` now references navy |
| Filled primary actions/checks | `#3F70FA` | `--orion-blue`; unchanged by the text-action correction |
| Main text | `#293544` | `--orion-text` |
| Secondary/welcome/upcoming text | `#465972` | `--orion-secondary`; `--orion-description` references it |
| Tag text | `#375CAE` | `--orion-tag-ink` |
| Light-blue fill | `#CCEEFB` | `--orion-info` |
| Gray panel | `#F8FAFB` | `--orion-surface` |
| Subtle control fill | `#F3F7F9` | `--orion-subtle` |
| Borders | `#EAEFF3` | `--orion-line` |
| Upcoming circles/connectors | `#D4DBE1` | Kept distinct from the darker upcoming text |

Euclid Circular A is loaded locally at weights 400, 500 and 600. The root size is 16px. Onboarding/welcome titles are 24px, weight 500, reducing to 22px on mobile. Banner titles are generally 20px; body copy is 14px regular. Step labels and many CTA labels are 13px. Preserve the current hierarchy; there is no WCAG rule that all text must be a particular minimum font size.

The final text-action correction covers Profile actions and their hover state, Paperwork/Profile disclosures, mobile step disclosure, preview-control actions, secondary dialog/onboarding actions and the returning dashboard's secondary action. It does not recolor filled primary buttons or illustrations.

## Responsive behavior

| Condition | Final behavior |
| --- | --- |
| Above 1024px viewport | 255px sidebar, 40px page gutters |
| 768–1024px viewport | 72px icon sidebar, 20px gutters; navigation retains accessible names |
| Below 768px viewport | Sidebar replaced by mobile navigation; 20px page gutters |
| Below 1200px viewport | Welcome stacks below onboarding |
| Onboarding container at most 34rem | Horizontal steps replaced by expandable vertical list |
| Onboarding container at least 38rem | Illustrated banner/task action can sit to the right |
| Onboarding container at most 25rem | Task/action groups wrap; narrow controls use 44px minimum heights |
| Preview-controls container at most 48rem / 30rem | Two columns / one column |
| Below 576px viewport | Footer items stack |

Container widths refer to the card's available space, not the viewport. The page has a 1280px maximum width; the 72px-sidebar breakpoint uses a 1240px maximum.

At desktop widths, the welcome card uses a 332px minimum height from the Light blue + icons Work review baseline. Text can grow without clipping. Stacked layouts use content height. Helpful Resources has a 24px top gap below the combined card row.

## Accessibility changes completed

Normal-sized text must reach 4.5:1. Meaningful graphics and required UI indicators use 3:1. Ratios below are rounded for display, not for pass/fail decisions. [W3C text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [W3C non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

| Corrected element | Final contrast | Result for this pair |
| --- | --- | --- |
| Navy text action on white | 19.81:1 | Pass |
| Welcome description/upcoming labels on gray | 6.84:1 | Pass |
| Secondary body text on light blue | 5.86:1 | Pass |
| General/status tag text on light blue | 5.20:1 | Pass |

The white check on a blue completed circle is 4.28:1 and passes the 3:1 graphic requirement. This does **not** make white normal-sized button text on that same blue pass its higher 4.5:1 text requirement.

Before the panel design was fixed to Light blue + icons, the contrast correction was checked in 396 combinations: 33 Lead Photographer scenarios × four backgrounds × 1440/768/320px. No contrast violations remained in the targeted changed elements. Profile-action hover, shown preview controls, the resource-dialog secondary action and returning-dashboard secondary action were also checked. These are historical results, not a new accessibility audit of the selector removal.

## Known remaining issues

Do not describe this build as fully WCAG 2.2 AA compliant.

| Finding | Criterion / status | Developer follow-up |
| --- | --- | --- |
| White normal-sized text on filled blue primary buttons is 4.28:1 | 1.4.3 AA; unchanged | Agree an accessible primary-button treatment before sign-off |
| Learn More `#0283FF` on white is 3.69:1 | 1.4.3 AA; explicitly left unchanged by product owner | Keep the accepted preview; track a production accessibility decision |
| Footer copyright is 2.85:1 | 1.4.3 AA; explicitly left unchanged by product owner | Track a production accessibility decision |
| Footer social icons are 2.70:1 | 1.4.11 AA; unchanged | Increase icon contrast to at least 3:1 |
| Returning-dashboard availability description is 3.99:1 on white | 1.4.3 AA; unchanged | Darken the retained dashboard description |
| Account menu's accessible name is “Account menu”, omitting visible “Test fdfs” | 2.5.3 A | Include the displayed account name in the control's accessible name |
| Open mobile navigation obscures the next focused control | 2.4.11 AA | Close navigation when focus leaves, or use an appropriate modal navigation pattern |
| Returning calendar exposes dates without available/unavailable state | 1.3.1 A | Provide each date's availability in accessible text |

Mobile focus reproduction: at 320×800, open navigation and Tab past Resource Center. Focus moves to “View all steps”, fully hidden behind the menu while the page is at scroll position 0. Escape closes the menu but returns focus to its trigger rather than revealing the focused disclosure.

Further manual review remains for SVG-backed step-number contrast and the Profile overview's visual current-task dot. The main task card may provide equivalent context, but the current row itself does not explicitly expose that state. Mobile-navigation hover also uses a source color pair of approximately 3.97:1; verify and correct that interaction state in production.

## Verification scope and production QA

The earlier audit used axe-core 4.11.4 with WCAG 2.0/2.1/2.2 A/AA rule tags: 487 scenario/background/viewport scans, 10 additional interface scans and a published-site spot check. All role selections were covered; all four backgrounds were fully scanned for Lead Photographer at desktop/mobile, while other role selections used Light blue + icons. The 396-check contrast follow-up above supersedes the earlier audit only for the selected corrected colors.

No horizontal overflow or detected text clipping was found in 792 standard/text-spacing layout combinations at 1440, 768 and 320px. Spacing overrides used line height 1.5, paragraph spacing 2em, letter spacing .12em and word spacing .16em. These are test overrides, not mandatory default design values.

The skip link, keyboard-operated disclosures, focus outlines, dialog Escape/focus restoration and tablet icon names were checked. Native dialog Tab traversal did not reach underlying page controls. These observations are limited to the tested states.

Before release, complete the following:

- Retest all role/state transitions using real server data, including partial completion, missing destinations and terminal outcomes.
- Retest keyboard navigation after fixing the mobile menu; verify focus order, visibility and absence of traps throughout the integrated portal.
- Test NVDA/JAWS/VoiceOver and speech-input journeys. Inspect names, current/completed states, reviewer notes and dynamic announcements.
- Test actual browser zoom at 200% and 400%, plus user text spacing and high-contrast/forced-colors behavior. Viewport tests alone do not certify browser zoom.
- Test real signing, tax/bank-detail forms, file uploads, booking and authentication for labels, instructions, validation, error recovery and successful completion.
- Re-run automated checks, manually adjudicate incomplete results, and resolve the remaining issues above before claiming conformance.

[W3C Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), [Text Spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html), [Focus Not Obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html), [Label in Name](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html), and [Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html) explain the relevant criteria.

## Assets and handoff boundaries

The included Euclid fonts, Orion logo/icon sprites, resource image and Figma-derived artwork reproduce existing Talent Portal assets. No separate font or artwork license grant was found in the working files, and this repository does not establish an open-source license for them. Use the organization's existing authorized asset pipeline for production; preserve attribution/license material available in the original system.

Keep credentials, access tokens, Git authentication data, personal uploader URLs, localStorage exports and applicant information out of commits. The sample names in the preview are placeholders. Applicant-specific uploader links must come from the authenticated integration, not committed examples.

The handoff intentionally excludes prior proposals, design labs, old comparison pages, raw internal Rails/reference exports, local tool state, hosting credentials and deployment archives. They are not required to execute the final preview.

