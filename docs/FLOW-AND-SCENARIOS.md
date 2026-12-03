# Onboarding flow and scenario reference

This document describes the final preview in `portal-design/`, prepared for developer handoff on 3 December 2026. It describes the current implementation, including its deliberate prototype behavior. The stage/scenario controls are sample-data tools, not a production status API.

## Source of truth

| Responsibility | File |
| --- | --- |
| Role tracks, fixtures, task gates, view data and sample transitions | `portal-design/flow.js` |
| Visible labels, welcome copy, stepper, preview controls and rendering | `portal-design/app.js` |
| Focused Paperwork task and expandable sequence | `portal-design/paperwork.js` |
| Focused Profile task and expandable task list | `portal-design/portfolio.js` |
| CTA destinations and unavailable-link reasons | `portal-design/cta-links.js` |
| Returning-user dashboard sample | `portal-design/returning-dashboard.js` |

Do not infer the final UI from the raw `getView()` object alone: `app.js` and the two task renderers deliberately omit some model fields and legacy actions.

## Role tracks and visible labels

`Applied` is always a completed, nonclickable marker. It has no scenario or task content. It is prepended by the renderer; it is not returned by `getTrack()` and is not an active application stage. A saved `applied` stage is normalized to `review`.

| Role value | Stages after Applied |
| --- | --- |
| `Lead Photographer` | Work review → Interview → Media review → Paperwork → Profile → Complete |
| `Lead Videographer` | Work review → Interview → Media review → Paperwork → Complete |
| `Associate Photographer` | Work review → Interview → Paperwork → Complete |
| `Associate Videographer` | Work review → Interview → Paperwork → Complete |
| `Portrait Photographer` | Work review → Interview → Paperwork → Complete |
| `No role yet` | Work review only, displaying the onboarding-path confirmation message |

| Internal stage key | Visible stage selector / stepper label |
| --- | --- |
| `review` | Work review |
| `interview` | Interview |
| `media` | Media review |
| `paperwork` | Paperwork |
| `portfolio` | Profile |
| `complete` | Complete |

The internal key remains `portfolio`. `flow.js` also retains `Portfolio` in its raw `stageLabels`; `app.js` maps it to **Profile** for the current stage control and stepper. Existing task wording such as **Portfolio images** and **View portfolio** is retained.

The stepper itself does not navigate. Completed, current and upcoming states are derived from the application stage and role track. At Complete, all markers are completed. The stage position text is omitted at Complete. Smaller cards use an expandable vertical list of the same stages.

The local preview initially opens **Lead Photographer → Paperwork → All tasks outstanding**. This is the review fixture, not a claim that a newly admitted applicant starts at Paperwork in production.

## Scenario catalog

These keys are accepted by `scenariosFor(stage, role)` and selected through the preview panel. Only stages included in the selected role's track appear, plus the four application-outcome states below.

### Work review (`review`)

| Scenario key | Preview label | Behavior |
| --- | --- | --- |
| `default` | Team reviewing application | Review message; no submission CTA |
| `changes` | More samples requested · no note | Add requested samples; no reviewer note |
| `changes_note` | More samples requested · with attached note | Same action plus the shared attached-note treatment |
| `missing_link` | Upload link unavailable | No upload action; existing submission reassurance |
| `delayed` | Review taking longer | Waiting message; no ask-for-update action |

Reviewer-note fixture copy varies for video, portrait and other photo roles. With `No role yet`, these scenario choices still exist in the preview, but the view resolves to the generic onboarding-path confirmation message with no tasks.

### Interview (`interview`)

| Scenario key | Lead roles | Associate and Portrait roles |
| --- | --- | --- |
| `default` | Ready to book; Choose an interview time | Ready to record; Start video interview |
| `booked` | Interview booked; View booking details | Recording submitted; View confirmation |

Lead roles use a live scheduling flow; Associate and Portrait roles use recorded interviews. See `INTEGRATION.md` for the exact resolver destinations and currently unwired confirmation actions. The sample appointment is fixed fixture text, not a live booking. There is no reschedule CTA and no separate completed/unavailable-interview scenario.

### Media review (`media`)

This stage applies only to Lead Photographer and Lead Videographer.

| Scenario key | Preview label | Behavior |
| --- | --- | --- |
| `default` | Ready to submit samples | Photo upload or video-link action according to role |
| `review` | Team assessing samples | Team review message; no view-submission action |
| `changes` | Specific changes requested · no note | Update requested samples |
| `changes_note` | Specific changes requested · with attached note | Same action plus reviewer feedback |
| `missing_link` | Upload link unavailable | No upload action or help CTA |
| `delayed` | Assessment taking longer | Waiting message; no ask-for-update action |

In non-illustrated panel options, the initial upload guidance is plain text with an info icon. It is hidden in both illustrated options. The displayed photo quantity is existing prototype copy; the real uploader remains the authority for accepted formats, count and size limits.

### Paperwork (`paperwork`)

All required items belong to **Your Task**. There is no separate Our review section or duplicated upper banner. One currently actionable task is shown prominently; **View all paperwork** expands the complete sequence. The overview can be closed from its summary or its bottom Hide paperwork button.

| Order | State flag / result | Task title | CTA |
| --- | --- | --- | --- |
| 1 | `nda` | Background authorization + NDA | Sign now |
| 2 | `rate` | Rate card | Confirm |
| 3 | `w9` | W-9 | Complete W-9 |
| 4 | `deposit` | Direct deposit | Set up direct deposit |
| 5 | `backgroundSigned`, then `background` | Background check | Sign now |

**Portrait Photographer skips Rate card.** Every other applicable role follows all five items. Each action is gated by completion of all preceding items. Locked items have no actionable CTA in the focused UI. Completion of a document removes its action; there are no confirmation-view links for completed documents.

Signing the background check is distinct from passing it: after signature it shows **In progress**, with no further signature action. Only `background === 'passed'` marks that last item complete. The overview uses dots for unfinished items, checks for complete items and a clock for processing.

| Scenario key | Preview label | First action / outcome |
| --- | --- | --- |
| `all_pending` | All tasks outstanding | Sign NDA |
| `default` | NDA done · other tasks outstanding | Confirm Rate card, or W-9 for Portrait |
| `remaining_forms` | W-9 and direct deposit remaining | Complete W-9 |
| `deposit_only` | Direct deposit remaining | Set up direct deposit |
| `background_ready` | Background check ready to sign | Sign background check |
| `processing` | Your tasks done · background check processing | Processing outcome; no CTA |
| `passed` | Background check complete · awaiting next stage | Paperwork complete; wait for stage update |
| `delayed` | Background check taking longer | Processing delay; no CTA |

Entering Paperwork or resetting the preview selects `all_pending`. The state model still contains an `availability` field, but availability is not a Paperwork task in the final UI.

### Profile (`portfolio`)

Only Lead Photographer has this stage. Its three applicant tasks are **Your bio**, **Upload headshot** and **Portfolio images**. These are independent: the visual order is not a sequential access restriction. The focused card prioritizes a requested image change, otherwise the first unfinished task. Other available actions remain in the expanded overview.

- The headshot has no description line; its CTA is **Upload**.
- The overview is **View all profile tasks / Hide profile tasks**, with no bottom close button.
- Pending rows omit “To do”. Saved, In review and Approved remain on the right.
- The overview does not render View bio or View images actions. Overall review/approved states may still show **View portfolio** on the main card.
- An image-change CTA aligns with the Portfolio images title, above any attached note.
- Team portfolio review is not a fourth applicant task. The renderer includes only tasks owned by `you`.

| Scenario key | Preview label | State represented |
| --- | --- | --- |
| `default` | Start a portfolio | Bio, headshot and images are draft |
| `draft` | Portfolio draft in progress | Bio saved; headshot and images remaining |
| `headshot_done` | Bio and headshot saved · images remaining | Images remaining |
| `review` | Team reviewing portfolio | All three parts and overall portfolio in review |
| `changes` | Image updates requested · no note | Bio and headshot approved; images need changes |
| `changes_note` | Image updates requested · with attached note | Same state with reviewer note |
| `approved` | Portfolio approved · awaiting completion | All parts approved; wait for overall stage update |

The three item statuses may be `draft`, `submitted`, `review`, `changes` or `approved`. Partial submitted work is presented as **Saved**. Saving the last required part in the model moves the portfolio to team review; it does not approve it or advance the application to Complete.

### Complete (`complete`)

The only scenario is `default`: **Onboarding complete · set availability**. Show the completion card through **day 7 inclusive**. From **day 8** (`completedDays > 7`), remove the onboarding/welcome row and display the existing returning-user dashboard representation.

The preview's Days since completion input accepts integers from 0 to 3650. Production must calculate elapsed days from the actual completion timestamp and an agreed timezone/day-boundary rule. No such calculation or backend clock is implemented here.

The returning dashboard is sample-only. Its calendar, equipment actions and name are not connected to a real account. There is no separate “ready for the next opportunity”, archived-completion or completion-record card.

### Application outcomes

Each of these has only scenario `default` and remains available in the stage selector for every role.

| Stage key | Selector label |
| --- | --- |
| `rejected` | Application closed |
| `withdrawn` | Application withdrawn |
| `outofarea` | Outside service area |
| `unknown` | Status unavailable |

These render a single outcome banner without the Your onboarding header, stage position, stepper or onboarding-team CTA. Helpful Resources remains below the onboarding/welcome row. `getView().closed` is a presentation flag for all four outcomes; it should not be interpreted as a backend deletion or legal/business equivalence between them.

## Welcome copy

The welcome card is Light only and uses the sample name Hailey. Active stages use the shared introduction and “There are just a few more items we need to complete your application.”

| Stage | Second paragraph |
| --- | --- |
| `complete` | Your onboarding is complete. We look forward to working with you. |
| `rejected` | Your application is closed. There are no further onboarding steps to complete. |
| `withdrawn` | Your application has been withdrawn. There are no onboarding tasks to complete. |
| `outofarea` | We’re not currently onboarding in your area. There are no tasks to complete right now. |
| `unknown` | Your application status is currently unavailable. Please check back later. |

The four outcome states also change the first paragraph to “Thank you for your interest in the Orion freelance network.” At day 8 the welcome card is hidden with the onboarding row.

## Preview preferences and navigation

- Bottom controls select role, application stage and scenario. Hide controls leaves a Show preview controls button.
- Panels are fixed to `blue-icons` (Light blue + icons). The background selector is removed, and previous background preferences are cleared on startup. Task overview rows stay white.
- Banner status tags are hidden in the fixed design, including Interview Action required / Booked, Media Action required and unavailable-upload tags. Task-row statuses remain part of Paperwork and Profile.
- Sidebar Paperwork/Portfolio buttons may show a stage overview without changing the application's current stage. `selectedStage` is display-only. Home returns to the current stage. A role without the requested stage receives a preview explanation.
- Reset creates the initial Lead Photographer / Paperwork / `all_pending` fixture and closes both task overviews. The control-visibility preference is separate and is retained; the panel design remains Light blue + icons.
- Disclosure openness is held in memory during the page session, not saved in localStorage.

See [Integration](INTEGRATION.md) for storage keys, server-state boundaries and CTA behavior.

## Design references

- [Jira TP-2052](https://orionphotogroup.atlassian.net/browse/TP-2052)
- [Talent Portal design file](https://www.figma.com/design/YqRaQXMtYz2C12qeiUoTzK/Orion-Talent-Portal)
- [Talent Portal component library](https://www.figma.com/design/IW4drdFZthOZxbVt39yAcJ/Orion-Talent-Portal-Design-System)

These are project references supplied during design work. Access is controlled by the respective services. This repository's final code and handoff notes describe the implemented preview; earlier proposals are not included.
