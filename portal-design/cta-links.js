// Destinations from “Onboarding Tracker — Links by Stage.md” (December 1, 2026).
// This module resolves links only. The UI retains stage and disabled-task gates;
// opening a destination never confirms completion or changes application state.
const PORTAL_HOME = 'https://talent.orionphotogroup.com/';
const LEAD_INTERVIEW = 'https://ambassadorsorionphoto.youcanbook.me/';
const ASSOCIATE_INTERVIEW = 'https://app.sparkhire.com/job/22d851de-6ad5-4f53-95f7-241d5333af97';
const PORTRAIT_INTERVIEW = 'https://app.sparkhire.com/job_assessments/ca9285b0-3d36-42b3-9fcd-6c304c9a2495/links/4ffc0cab-e5eb-4424-8052-2bdc96d0fa2d';
const UPLOADER_ORIGIN = 'https://talent-uploader.orionphotogroup.com';
const leadRoles = new Set(['Lead Photographer', 'Lead Videographer']);
const associateRoles = new Set(['Associate Photographer', 'Associate Videographer']);
const applicantRoles = new Set([...leadRoles, ...associateRoles, 'Portrait Photographer']);
const paperworkActions = new Set(['sign_nda', 'sign_rate', 'complete_w9', 'complete_deposit']);
const portfolioActions = new Set(['submit_bio', 'submit_images', 'view_portfolio']);
const ready = url => ({status: 'ready', reason: 'A documented destination is available.', url});
const unavailable = (status, reason) => ({status, reason, url: null});

function personalUploaderLink(state) {
  if (state.linkAvailable !== true || typeof state.applicationUploaderLink !== 'string') return null;
  const supplied = state.applicationUploaderLink.trim();
  // URL parsing can normalize backslashes and strip control characters. Reject
  // those inputs before parsing, rather than silently changing a personal link.
  if (!/^https:\/\//i.test(supplied) || /[\u0000-\u0020\u007f\\]/.test(supplied)) return null;
  try {
    const url = new URL(supplied);
    if (url.origin !== UPLOADER_ORIGIN || url.pathname !== '/uploader' || url.username || url.password) return null;
    const ids = url.searchParams.getAll('talent_submission_id');
    if (ids.length !== 1 || !ids[0].trim()) return null;
    // Preserve the supplied query in full; never construct a link from names,
    // emails, record IDs, or example data.
    return supplied;
  } catch {
    return null;
  }
}

function resolveDestination(action, state = {}) {
  state = state || {};
  if (action === 'submit_samples' || action === 'submit_media') {
    const url = personalUploaderLink(state);
    return url ? ready(url) : unavailable('personalized', 'An available personal uploader link is required.');
  }
  if (action === 'book_interview') {
    return leadRoles.has(state.role) ? ready(LEAD_INTERVIEW) : unavailable('none', 'This booking link applies to Lead roles.');
  }
  if (action === 'record_interview') {
    if (associateRoles.has(state.role)) return ready(ASSOCIATE_INTERVIEW);
    if (state.role === 'Portrait Photographer') return ready(PORTRAIT_INTERVIEW);
    return unavailable('none', 'This interview link applies to Associate and Portrait roles.');
  }
  if (portfolioActions.has(action)) {
    return state.role === 'Lead Photographer' ? ready(PORTAL_HOME) : unavailable('none', 'This portfolio action applies to Lead Photographers.');
  }
  if (action === 'save_availability') {
    return applicantRoles.has(state.role) ? ready(PORTAL_HOME) : unavailable('none', 'The applicant role has not been confirmed.');
  }
  if (paperworkActions.has(action)) return unavailable('pending', 'The destination has not been provided or decided yet.');
  if (action === 'sign_background') return unavailable('none', 'The supplied link list specifies no background-check link.');
  if (action === 'view_booking' || action === 'view_submission') {
    return unavailable('unspecified', 'No confirmation-view destination was supplied.');
  }
  return unavailable('unspecified', 'No destination was supplied for this action.');
}

export function getCtaDestination(action, state) {
  return resolveDestination(action, state).url;
}

export function destinationStatus(action, state) {
  const {status, reason} = resolveDestination(action, state);
  return {status, reason};
}
