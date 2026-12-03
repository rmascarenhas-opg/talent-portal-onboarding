// Proposed experience only. Provider receipts, document routes, support, and team
// updates below are browser-local simulations, not connected production features.
export const roles = ['Lead Photographer', 'Lead Videographer', 'Associate Photographer', 'Associate Videographer', 'Portrait Photographer', 'No role yet'];
export const stages = ['Work review', 'Interview', 'Media review', 'Paperwork', 'Portfolio', 'Complete'];
export const stageKeys = ['review', 'interview', 'media', 'paperwork', 'portfolio', 'complete'];
export const stageLabels = Object.fromEntries(stageKeys.map((key, i) => [key, stages[i]]));
const closedStages = ['rejected', 'withdrawn', 'outofarea', 'unknown'];
const button = (label, action) => ({label, action});
const scenario = (id, label) => ({id, label});
const isVideo = role => role.includes('Videographer');
const isLead = role => role.startsWith('Lead');
const paperworkOrder = role => role === 'Portrait Photographer' ? ['nda','w9','deposit','backgroundSigned'] : ['nda','rate','w9','deposit','backgroundSigned'];
const paperworkBlockedBy = (s,key) => {const order=paperworkOrder(s.role);return order.slice(0,order.indexOf(key)).find(prior=>!s[prior]);};
function normalizePaperwork(state) {
  if (state.stage !== 'paperwork' || typeof state.backgroundSigned === 'boolean') return state;
  // Older preview fixtures started a check before the new final signature task.
  // Preserve only explicit processing/completed examples with all prior forms done.
  const backgroundSigned = !paperworkBlockedBy(state, 'backgroundSigned') && (state.background === 'passed' || ['processing', 'passed', 'delayed'].includes(state.scenario));
  return {...state, backgroundSigned, background: backgroundSigned ? state.background : 'not_started'};
}
function normalizePortfolio(state) {
  if (!['portfolio', 'complete'].includes(state.stage)) return state;
  if (['draft', 'submitted', 'review', 'changes', 'approved'].includes(state.headshot)) return state;
  // Preserve the state of saved review examples when adding the new task.
  const approved = state.stage === 'complete' || ['approved', 'changes'].includes(state.portfolio) || ['approved', 'changes', 'changes_note'].includes(state.scenario);
  const reviewing = ['review', 'submitted'].includes(state.portfolio) || ['review', 'submitted'].includes(state.scenario);
  const headshot = approved ? 'approved' : reviewing ? 'review' : state.scenario === 'headshot_done' ? 'submitted' : 'draft';
  return {...state, headshot};
}
const portfolioReady = s => [s.bio, s.headshot, s.images].every(status => ['submitted', 'review', 'approved'].includes(status));

export function getTrack(role) {
  if (!roles.includes(role) || role === 'No role yet') return ['review'];
  if (role === 'Lead Photographer') return [...stageKeys];
  if (role === 'Lead Videographer') return stageKeys.filter(key => key !== 'portfolio');
  return stageKeys.filter(key => !['media', 'portfolio'].includes(key));
}

export function scenariosFor(stage, role = roles[0]) {
  const list = {
    review: [scenario('default', 'Team reviewing application'), scenario('changes', 'More samples requested · no note'), scenario('changes_note', 'More samples requested · with attached note'), scenario('missing_link', 'Upload link unavailable'), scenario('delayed', 'Review taking longer')],
    interview: [scenario('default', isLead(role) ? 'Ready to book' : 'Ready to record'), scenario('booked', isLead(role) ? 'Interview booked' : 'Recording submitted')],
    media: [scenario('default', 'Ready to submit samples'), scenario('review', 'Team assessing samples'), scenario('changes', 'Specific changes requested · no note'), scenario('changes_note', 'Specific changes requested · with attached note'), scenario('missing_link', 'Upload link unavailable'), scenario('delayed', 'Assessment taking longer')],
    paperwork: [scenario('all_pending', 'All tasks outstanding'), scenario('default', 'NDA done · other tasks outstanding'), scenario('remaining_forms', 'W-9 and direct deposit remaining'), scenario('deposit_only', 'Direct deposit remaining'), scenario('background_ready', 'Background check ready to sign'), scenario('processing', 'Your tasks done · background check processing'), scenario('passed', 'Background check complete · awaiting next stage'), scenario('delayed', 'Background check taking longer')],
    portfolio: [scenario('default', 'Start a portfolio'), scenario('draft', 'Portfolio draft in progress'), scenario('headshot_done', 'Bio and headshot saved · images remaining'), scenario('review', 'Team reviewing portfolio'), scenario('changes', 'Image updates requested · no note'), scenario('changes_note', 'Image updates requested · with attached note'), scenario('approved', 'Portfolio approved · awaiting completion')],
    complete: [scenario('default', 'Onboarding complete · set availability')],
    rejected: [scenario('default', 'Application outcome')],
    withdrawn: [scenario('default', 'Application withdrawn')],
    outofarea: [scenario('default', 'Outside current service area')],
    unknown: [scenario('default', 'Status temporarily unavailable')]
  };
  return list[stage] || list.unknown;
}

export function createState(role = roles[0], stage = 'paperwork', chosenScenario = stage === 'paperwork' ? 'all_pending' : 'default') {
  const validRole = roles.includes(role) ? role : 'No role yet';
  // Portal access begins after applying; normalize older preview selections.
  if (stage === 'applied') stage = 'review';
  const requestedStage = stage;
  const knownStage = stageKeys.includes(stage) || closedStages.includes(stage);
  const pathPending = knownStage && !closedStages.includes(stage) && !getTrack(validRole).includes(stage);
  stage = !knownStage ? 'unknown' : pathPending ? 'review' : stage;
  const requestedScenario = ['media', 'portfolio'].includes(stage) && chosenScenario === 'submitted' ? 'review' : stage === 'paperwork' && chosenScenario === 'missing_link' ? 'remaining_forms' : chosenScenario;
  const validScenario = scenariosFor(stage, validRole).some(item => item.id === requestedScenario) ? requestedScenario : 'default';
  const s = {
    role: validRole, stage, requestedStage, scenario: validScenario, pathPending,
    updated: 'Sample update: just now', linkAvailable: true, supportRequested: false,
    samples: 'review', reviewNote: '', interview: 'not_started', appointment: 'Wednesday, December 9 · 10:00 AM Central Time',
    media: 'draft', mediaNote: '', nda: true, rate: false, w9: false, deposit: false,
    availability: false, availabilityChoices: ['Weekends', 'Available for occasional travel'], background: 'not_started', backgroundSigned: false, formUnavailable: '',
    bio: 'draft', headshot: 'draft', images: 'draft', portfolio: 'draft', portfolioNote: '', completedDays: 0,
    bioText: 'I’m a photographer who enjoys documenting natural moments and the people behind them. My work combines thoughtful portraits with candid event coverage.',
    helpTopic: 'Finding or opening a task',
    log: [], statusChecked: false
  };
  if (validScenario === 'missing_link') s.linkAvailable = false;
  if (validScenario === 'delayed') s.updated = 'Sample last update: 5 days ago';
  if (stage === 'review') {
    if (['changes', 'changes_note', 'missing_link'].includes(validScenario)) s.samples = 'changes';
    if (validScenario === 'changes_note') s.reviewNote = isVideo(validRole) ? 'Please add footage that shows more of a complete event, including both ceremony and reception coverage.' : validRole === 'Portrait Photographer' ? 'Please add family photographs with a broader range of lighting, including indoor and outdoor portraits.' : 'Please add wedding photographs with a broader range of lighting, including indoor and evening moments.';
  }
  if (stage === 'interview') {
    if (validScenario === 'booked') s.interview = isLead(validRole) ? 'booked' : 'submitted';

  }
  if (stage === 'media') {
    if (['review', 'delayed'].includes(validScenario)) s.media = 'review';
    if (['changes', 'changes_note'].includes(validScenario)) s.media = 'changes';
    if (validScenario === 'changes_note') s.mediaNote = isVideo(validRole) ? 'Please add a continuous ceremony sequence and check that every video link is accessible. Your other footage remains on file.' : 'Please add unedited indoor and evening photographs. Your existing samples remain on file; only the requested additions are needed.';
  }
  if (stage === 'paperwork') {
    if (validScenario === 'all_pending') { s.nda = false; s.background = 'not_started'; }
    if (['remaining_forms', 'deposit_only'].includes(validScenario)) { s.rate = true; s.availability = true; s.background = 'not_started'; }
    if (validScenario === 'deposit_only') s.w9 = true;
    if (['background_ready', 'processing', 'passed', 'delayed'].includes(validScenario)) {
      s.nda = s.rate = s.w9 = s.deposit = s.availability = true;
      s.backgroundSigned = validScenario !== 'background_ready';
      s.background = validScenario === 'passed' ? 'passed' : s.backgroundSigned ? 'processing' : 'not_started';
    }
  }
  if (stage === 'portfolio') {
    if (validScenario === 'draft') s.bio = 'submitted';
    if (validScenario === 'headshot_done') s.bio = s.headshot = 'submitted';
    if (['review', 'approved'].includes(validScenario)) s.bio = s.headshot = s.images = s.portfolio = validScenario;
    if (['changes', 'changes_note'].includes(validScenario)) { s.bio = s.headshot = 'approved'; s.images = 'changes'; s.portfolio = 'changes'; }
    if (validScenario === 'changes_note') s.portfolioNote = 'Replace the two near-duplicate portraits and add a wider event scene. Keep your approved selections.';
  }
  if (stage === 'complete') {
    s.nda = s.rate = s.w9 = s.deposit = s.backgroundSigned = true;
    s.background = 'passed'; s.bio = s.headshot = s.images = s.portfolio = 'approved';
  }
  return s;
}

function task(id, title, description, status, tone, action = null, owner = 'you') {
  return {id, title, description, status, tone, action, owner};
}
function resource(title, description, body) { return {title, description, body}; }
const support = {
  title: 'Need a hand?',
  description: 'Get help from the onboarding team. Your current step will be included so you do not have to explain it again.',
  label: 'Contact onboarding team', action: 'request_support'
};
const photoGuide = resource('Prepare your photo samples', 'What to include and how to share it.', 'Use a representative set of unedited photographs that shows your work across an event. Keep original filenames and include varied lighting and moments. Check the accepted file formats, count and size limits on the upload screen before choosing your files.');
const videoGuide = resource('Prepare your video samples', 'Share footage the review team can access.', 'Share links to representative video footage. Check that the links open without a password, or include access instructions in the approved submission flow. Include varied scenes, clearly label each link, and check the footage requirements before submitting.');
const paperworkGuide = resource('Before you start your paperwork', 'Complete your documents in order.', 'Sign your authorization and NDA, confirm your rate card if required, complete your tax and payment forms, then sign the background check. Our team processes the check after signing. No tax, bank, or identity information is requested or stored in this local preview.');
const portfolioGuide = resource('Build a portfolio that represents you', 'Your bio, headshot and a focused image selection.', 'Write a short bio in your own voice, add a clear headshot and choose a consistent selection of your strongest work. Once all three are saved, the team will review them and either approve the portfolio or leave specific feedback against the items that need an update.');

function baseView(s) {
  return {stage: s.stage, resolvedStage: s.stage, title: stageLabels[s.stage] || 'Application update', status: 'In review', statusTone: 'review', description: '', primary: null, secondary: null, updated: s.updated, tasks: [], activity: [], resources: [], support, preview: false};
}

function finishView(s, view) {
  const quietReviewNotice = s.stage === 'review' && (!s.linkAvailable || s.scenario === 'delayed');
  const quietMediaNotice = s.stage === 'media' && (!s.linkAvailable || ['submitted', 'review', 'changes'].includes(s.media) || s.scenario === 'delayed');
  const quietPaperworkNotice = s.stage === 'paperwork' && s.scenario === 'delayed';
  if (s.supportRequested && !quietReviewNotice && !quietMediaNotice && !quietPaperworkNotice) view.notice = `Your sample help request about “${s.helpTopic || 'your current step'}” is saved in this preview. The onboarding team would receive this topic together with your current step.`;
  view.activity = [...(s.log || []), ...view.activity].slice(0, 4);
  return view;
}

export function getView(state, viewStage = state.stage) {
  // The onboarding tracker expires after day 7, including its stage previews.
  // The app renders its existing returning-user dashboard for this contract.
  if (state.stage === 'complete' && state.completedDays > 7) {
    return {...baseView(state), returningDashboard: true, title: '', status: '', statusTone: 'neutral', support: null};
  }
  // Complete has authoritative sample document flags. Preserve completion status;
  // other past milestones remain neutral overviews without invented data.
  if (state.stage === 'complete' && viewStage === 'paperwork') {
    const history = getView({...state, stage: 'paperwork', scenario: 'passed', log: [], supportRequested: false});
    return finishView(state, {...history, preview: true, history: true, title: 'Your completed paperwork', status: 'Document history', statusTone: 'success', description: 'Your completed paperwork is recorded below.', notice: 'You are viewing paperwork history. Your onboarding remains complete.', primary: null, secondary: button('Return to current step', 'return_current'), activity: [], tasks: history.tasks.filter(item => ['nda', 'rate', 'w9', 'deposit', 'background'].includes(item.id) && item.status === 'Complete')});
  }
  // Step navigation previews an overview; it never changes the application stage.
  if (viewStage !== state.stage && getTrack(state.role).includes(viewStage)) {
    const preview = getView(createState(state.role, viewStage));
    const descriptions = {
      review: 'The team reviews your initial experience and work samples. If additional examples are needed, the request includes feedback and an upload action.',
      interview: isLead(state.role) ? 'This stage includes scheduling and attending a live interview, followed by a review by the team.' : 'This stage includes a recorded video interview, followed by a review by the team.',
      media: 'The team assesses a more detailed set of samples. Requirements and feedback are tailored to your role.',
      paperwork: 'Complete your required documents in order, ending with your background-check signature.',
      portfolio: 'This stage covers your bio, headshot and image selection. The team reviews them and shares any requested changes.',
      complete: 'Once onboarding is complete, set your availability for assignments. The completion banner stays visible through day 7.'
    };
    const taskDescriptions = {
      samples: 'Additional initial samples are requested only when the team needs more examples.',
      application_review: 'The team reviews the application and initial work samples.',
      interview: isLead(state.role) ? 'Schedule and attend a live interview.' : 'Record and submit your video interview.',
      interview_review: 'The team reviews the interview before confirming the next stage.',
      media: isVideo(state.role) ? 'Share accessible footage links for assessment.' : 'Share a representative set of unedited photographs for assessment.',
      sample_assessment: 'The team assesses the submitted work and shares any specific feedback.',
      nda: 'Review and sign the background authorization and NDA.',
      rate: 'Confirm the rate card for your role.',
      w9: 'Complete the tax form through the secure paperwork flow.',
      deposit: 'Provide payment details through the secure paperwork flow.',
      availability: 'Share and maintain your availability for assignments.',
      background: 'Sign the background check after completing your tax and payment details.',
      bio: 'Prepare a short introduction to your experience and approach.',
      headshot: '',
      images: 'Choose a focused selection of portfolio images.',
      portfolio_review: 'The team reviews your bio, headshot and images and provides feedback or approval.'
    };
    return {...preview, preview: true, history: false, title: stageLabels[viewStage], description: descriptions[viewStage], status: 'Stage overview', statusTone: 'neutral', notice: `These are the requirements for this stage, not a new task list. Your current step is ${stageLabels[state.stage] || 'application update'}.`, primary: null, secondary: button('Return to current step', 'return_current'), activity: [], tasks: preview.tasks.map(item => ({...item, description: taskDescriptions[item.id] || item.description, status: item.owner === 'team' ? 'Team responsibility' : 'Your part', tone: 'neutral', action: null}))};
  }
  const s = normalizePortfolio(normalizePaperwork(state));
  const v = baseView(s);
  if (s.pathPending || (s.role === 'No role yet' && !closedStages.includes(s.stage))) {
    return finishView(s, {...v, stage: 'review', resolvedStage: 'review', title: 'We’re confirming your onboarding path', status: 'With our team', description: 'Your application has been received. We’re confirming the role and the steps that apply to you. No additional tasks are needed right now.', notice: 'Your full onboarding journey will appear once your role is confirmed.', activity: [{title: 'Application received', detail: 'Your application is safely on file.'}], resources: [resource('What happens next?', 'Your role determines your onboarding steps.', 'Our team reviews your application and confirms the appropriate role. Your tracker will then show only the interviews, assessments and documents relevant to that role.') ]});
  }
  if (closedStages.includes(s.stage)) {
    const copy = {
      rejected: ['Your application is closed', 'Application closed', 'Thank you for taking the time to apply. We’re unable to continue with this application. You can contact our team if you have questions about the outcome.'],
      withdrawn: ['Your application has been withdrawn', 'Application withdrawn', 'There are no outstanding onboarding tasks. Contact our team if you would like to discuss returning to the application process.'],
      outofarea: ['We’re not onboarding in your area right now', 'Application on hold', 'There are no tasks for you to complete at the moment. Contact our team to ask about coverage or future opportunities.'],
      unknown: ['We’re checking your application status', 'Update unavailable', 'Your progress has not been lost. We’re unable to show a reliable next step right now. Contact our team for help.']
    }[s.stage];
    return finishView(s, {...v, closed: true, title: copy[0], status: copy[1], statusTone: s.stage === 'unknown' ? 'warning' : 'neutral', description: copy[2], primary: null, secondary: null, activity: [{title: 'Application record retained', detail: 'You can still find this outcome when you return.'}]});
  }
  if (s.stage === 'review') {
    // Previously saved submitted states now use the normal team-reviewing view.
    const received = ['submitted', 'review'].includes(s.samples);
    Object.assign(v, {title: received ? 'We’re reviewing your application' : 'Add a few more samples', status: received ? 'With our team' : 'Action required', statusTone: received ? 'review' : 'action', description: received ? 'Our team is reviewing your initial experience and work samples. There is nothing else to submit right now. We’ll email you when the next step is ready.' : 'Please add a few more samples so our team can continue reviewing your application.', primary: received ? null : button('Add requested samples', 'submit_samples'), secondary: null, note: !received && s.reviewNote ? s.reviewNote : null, resources: [isVideo(s.role) ? videoGuide : photoGuide]});
    v.tasks = [task('samples', 'Initial work samples', received ? 'Received and available to the review team.' : 'The requested examples help us understand the range of your work.', received ? 'Submitted' : 'Changes requested', received ? 'review' : 'warning', received ? null : button('Add samples', 'submit_samples')), task('application_review', 'Application review', 'Our team reviews your experience and initial samples.', received ? 'In review' : 'Waiting for samples', received ? 'review' : 'neutral', null, 'team')];
    v.activity = [{title: received ? 'Application received' : 'Additional samples requested', detail: received ? 'No repeat upload needed.' : v.note ? 'Feedback is attached to this request.' : 'Additional examples are needed for the review.'}];
  }
  if (s.stage === 'interview') {
    const lead = isLead(s.role), booked = s.interview === 'booked', submitted = s.interview === 'submitted';
    Object.assign(v, {title: submitted ? 'Thank you—your interview is complete' : booked ? 'Your interview is booked' : lead ? 'Schedule your live interview' : 'Record your video interview', status: submitted ? 'With our team' : booked ? 'Booked' : 'Action required', statusTone: submitted ? 'review' : booked ? 'success' : 'action', description: submitted ? 'Your interview has been received. Our team will review it and email you about the next step. You do not need to book or record again.' : booked ? `${s.appointment}. Your confirmation contains the meeting details.` : lead ? 'Choose a convenient time for a conversation with our team. You’ll see the available times.' : 'Answer the interview questions in your own time. Before you begin, check your camera and microphone and find a quiet place.', primary: submitted ? null : booked ? button('View booking details', 'view_booking') : button(lead ? 'Choose an interview time' : 'Start video interview', lead ? 'book_interview' : 'record_interview'), secondary: submitted ? button('View confirmation', 'view_submission') : null, notice: null, resources: [resource('Prepare for your interview', 'Know what to expect before you start.', lead ? 'Have examples of your recent work ready to discuss. Check the timezone and meeting details in your confirmation. Review the expected duration and timezone before choosing a time.' : 'Use a quiet, well-lit place and test your camera, microphone and connection. Review the instructions and expected duration on Spark Hire before recording.')]});
    v.tasks = [task('interview', lead ? 'Live interview' : 'Video interview', booked ? s.appointment : submitted ? 'Your confirmation is saved.' : 'Complete the interview for your selected role.', submitted ? 'Submitted' : booked ? 'Booked' : 'To do', submitted ? 'review' : booked ? 'success' : 'action', v.primary), task('interview_review', 'Interview review', 'Our team will update your tracker when the review is complete.', submitted ? 'In review' : 'Not started', submitted ? 'review' : 'neutral', null, 'team')];
    v.activity = [{title: submitted ? 'Interview completed' : booked ? 'Interview booking confirmed' : 'Interview invitation ready', detail: submitted ? 'There is nothing else to submit.' : booked ? s.appointment : lead ? 'Choose a time in the scheduler.' : 'Complete your recording in Spark Hire.'}];
  }
  if (s.stage === 'media') {
    const video = isVideo(s.role), received = ['submitted', 'review'].includes(s.media), changes = s.media === 'changes';
    Object.assign(v, {title: received ? 'We’re assessing your samples' : changes ? 'Update the requested samples' : video ? 'Share your video footage' : 'Share your unedited photographs', status: received ? 'In review' : changes ? 'Changes requested' : 'Action required', statusTone: received ? 'review' : changes ? 'warning' : 'action', description: received ? 'Your submission is with our review team. No further upload is needed unless we ask for specific changes.' : changes ? 'Please update the requested samples so our team can continue the assessment.' : video ? 'Provide accessible links to your video footage so we can assess your coverage and technical work.' : 'Prepare about 200 unedited images that show your coverage across an event. Review the upload requirements before starting.', primary: received ? null : button(changes ? 'Update requested samples' : video ? 'Add video links' : 'Upload photo samples', 'submit_media'), secondary: null, notice: received || changes ? null : 'The upload screen explains accepted formats, file limits and progress before you submit.', resources: [video ? videoGuide : photoGuide]});
    if (changes) v.note = s.mediaNote || null;
    v.tasks = [task('media', video ? 'Video footage links' : 'Unedited photo samples', received ? 'Your submission receipt is saved.' : changes ? (s.mediaNote ? 'See the specific feedback above.' : 'Update the samples requested by our team.') : 'Choose samples that represent the range of your work.', received ? 'Submitted' : changes ? 'Changes requested' : 'To do', received ? 'review' : changes ? 'warning' : 'action', received ? null : v.primary), task('sample_assessment', 'Detailed sample assessment', 'Our team assesses the submitted work.', received ? 'In review' : 'Waiting for samples', received ? 'review' : 'neutral', null, 'team')];
    v.activity = [{title: received ? 'Samples received' : changes ? 'Reviewer feedback available' : 'Sample assessment unlocked', detail: received ? 'Your upload is complete. No duplicate submission is needed.' : changes ? 'Only the requested changes are outstanding.' : 'Requirements are tailored to your role.'}];
  }
  if (s.stage === 'paperwork') {
    const docs = [
      ['nda', 'Background authorization + NDA', 'Review the authorization and agreement before signing.', 'Sign now', 'sign_nda'],
      ...(s.role === 'Portrait Photographer' ? [] : [['rate', 'Rate card', 'Confirm the rate card for your role.', 'Confirm', 'sign_rate']]),
      ['w9', 'W-9', 'Complete your tax form through the secure paperwork flow.', 'Complete W-9', 'complete_w9'],
      ['deposit', 'Direct deposit', 'Provide payment details through the secure paperwork flow.', 'Set up direct deposit', 'complete_deposit'],
      ['backgroundSigned', 'Background check', 'Sign to authorize the final background check.', 'Sign now', 'sign_background']
    ];
    v.tasks = docs.map(([key, title, description, label, action], index) => {
      const background = key === 'backgroundSigned';
      const complete = background ? s.background === 'passed' : s[key];
      const waiting = background && s.backgroundSigned && !complete;
      const blocked = paperworkBlockedBy(s, key);
      const taskAction = complete || waiting ? null : {...button(label, action), ...(blocked ? {disabled: true} : {})};
      const detail = complete ? '' : waiting ? 'Your signature is received. Our team is processing the check.' : blocked ? `Available after ${docs[index - 1][1]} is completed.` : description;
      return task(background ? 'background' : key, title, detail, complete ? 'Complete' : waiting ? 'In progress' : 'To do', complete ? 'success' : waiting ? 'review' : 'action', taskAction);
    });
    const next = v.tasks.find(item => item.action && !item.action.disabled);
    const passed = s.background === 'passed';
    const queued = s.backgroundSigned && s.background === 'not_started';
    const nextCopy = {
      nda: ['Sign your authorization and NDA', 'Review and sign your authorization and NDA to continue.'],
      rate: ['Your rates', 'Confirm your rates before continuing to tax and payment details.'],
      w9: ['Your tax information', 'Submit your W-9 to unlock direct deposit.'],
      deposit: ['Your payment details', 'Set up the bank account where you want to receive payments.'],
      background: ['Sign your background check', 'Sign to authorize the final background check.']
    }[next?.id];
    Object.assign(v, {title: nextCopy ? nextCopy[0] : passed ? 'Your paperwork and checks are complete' : queued ? 'Background check queued' : 'Background check in progress', status: next ? 'Action required' : 'With our team', statusTone: next ? 'action' : 'review', description: nextCopy ? nextCopy[1] : passed ? 'Our team is preparing your next step. You do not need to sign or submit these documents again.' : queued ? 'Your signed background check is queued with our team. There is nothing else for you to sign.' : 'Our team is processing your background check. There is nothing else for you to submit right now.', primary: next?.action || null, secondary: null, resources: [paperworkGuide], activity: [{title: s.backgroundSigned ? 'All required documents received' : s.nda ? 'Authorization and NDA completed' : 'Paperwork ready', detail: s.backgroundSigned ? 'Your signed paperwork is complete.' : 'Continue with the outstanding tasks below.'}]});
  }
  if (s.stage === 'portfolio') {
    const progress = {draft: ['To do', 'action'], submitted: ['Submitted', 'review'], review: ['In review', 'review'], changes: ['Changes requested', 'warning'], approved: ['Approved', 'success']};
    const bioNeedsAction = ['draft', 'changes'].includes(s.bio), headshotNeedsAction = ['draft', 'changes'].includes(s.headshot), imagesNeedAction = ['draft', 'changes'].includes(s.images);
    const approved = s.portfolio === 'approved';
    // All three profile parts must be ready before a draft enters team review.
    const reviewing = !approved && (portfolioReady(s) || ['submitted', 'review'].includes(s.portfolio));
    v.tasks = [
      task('bio', 'Your bio', s.bio === 'approved' ? 'Your bio has been approved.' : bioNeedsAction ? 'Introduce your experience and the approach you bring to an event.' : 'Your bio is saved with your portfolio.', ...progress[s.bio], bioNeedsAction ? button('Write your bio', 'submit_bio') : button('View bio', 'view_portfolio')),
      task('headshot', 'Upload headshot', '', ...progress[s.headshot], headshotNeedsAction ? button('Upload', 'submit_headshot') : null),
      task('images', 'Portfolio images', s.images === 'changes' ? 'Update your portfolio images. Keep your approved selections.' : imagesNeedAction ? 'Choose a focused selection of your strongest images.' : 'Your image selection is saved.', ...progress[s.images], imagesNeedAction ? button(s.images === 'changes' ? 'Update images' : 'Choose images', 'submit_images') : button('View images', 'view_portfolio')),
      task('portfolio_review', 'Portfolio review', approved ? 'The team has approved your portfolio.' : reviewing ? 'The team will review your bio, headshot and images and share any feedback here.' : 'Our team reviews the portfolio once your bio, headshot and images are ready.', approved ? 'Complete' : reviewing ? 'In review' : 'Not started', approved ? 'success' : reviewing ? 'review' : 'neutral', null, 'team')
    ];
    Object.assign(v, {title: approved ? 'Your portfolio is approved' : reviewing ? 'Your portfolio is with our team' : s.portfolio === 'changes' ? 'A few updates will finish your portfolio' : 'Build a portfolio that represents you', status: approved ? 'Approved' : reviewing ? 'In review' : s.portfolio === 'changes' ? 'Changes requested' : 'Action required', statusTone: approved ? 'success' : reviewing ? 'review' : s.portfolio === 'changes' ? 'warning' : 'action', description: approved ? 'Your portfolio review is complete. Our team is finalizing onboarding.' : reviewing ? 'Your bio, headshot and images have been received. We’ll email you once they have been reviewed.' : s.portfolio === 'changes' ? 'Your bio and headshot are approved. Update your portfolio images so our team can review them.' : 'Add your bio, headshot and images. Our team will review them once all three are ready.', primary: approved || reviewing ? null : bioNeedsAction ? button('Write your bio', 'submit_bio') : headshotNeedsAction ? button('Upload', 'submit_headshot') : imagesNeedAction ? button(s.images === 'changes' ? 'Update portfolio images' : 'Choose portfolio images', 'submit_images') : null, secondary: approved || reviewing ? button('View portfolio', 'view_portfolio') : null, resources: [portfolioGuide], activity: [{title: approved ? 'Portfolio approved' : reviewing ? 'Portfolio received' : s.portfolio === 'changes' ? 'Image updates requested' : 'Portfolio workspace ready', detail: approved ? 'No further edits are required for onboarding.' : reviewing ? 'Your bio, headshot and images are available to the review team.' : s.portfolio === 'changes' ? 'Approved items do not need to be changed.' : 'You can work on your bio, headshot and images separately.'}]});
  }
  if (s.stage === 'portfolio' && !portfolioReady(s) && !['submitted', 'review', 'approved'].includes(s.portfolio)) {
    if (s.images === 'changes') v.note = s.portfolioNote || null;
    v.tasks = v.tasks.map(item => ['bio', 'headshot', 'images'].includes(item.id) && item.status === 'Submitted' ? {...item, status: 'Saved', tone: 'neutral'} : item);
  }
  if (s.stage === 'complete') {
    Object.assign(v, {returningDashboard: false, title: 'You’re ready for your next chapter', status: 'Onboarding complete', statusTone: 'success', description: s.availability ? 'Welcome to the team. Your onboarding is complete and your availability is saved.' : 'Welcome to the team. Your onboarding is complete. Set your availability so the team knows when you are available for assignments.', primary: button(s.availability ? 'Update availability' : 'Set your availability', 'save_availability'), secondary: null, activity: [{title: 'Onboarding completed', detail: 'Your onboarding is complete.'}], tasks: [task('availability', 'Availability', s.availability ? 'Saved. You can update this whenever your schedule changes.' : 'Share when you are available for future assignments.', s.availability ? 'Complete' : 'Recommended next step', s.availability ? 'success' : 'action', button(s.availability ? 'Update availability' : 'Set availability', 'save_availability'))], resources: [resource('Getting started with the team', 'Where to go after onboarding.', 'Keep your availability and profile up to date. Use your dashboard to find the tools and information relevant to your role.')]});
  }
  if (!s.linkAvailable && ['review', 'media'].includes(s.stage)) {
    const applicationReview = s.stage === 'review';
    v.title = 'Your upload link is not ready yet';
    v.status = applicationReview ? 'Link unavailable' : 'Help available'; v.statusTone = 'warning';
    v.hideStatus = true;
    v.description = 'You have not missed a step. The link needed to continue is unavailable.';
    v.primary = null;
    v.notice = 'Your existing application and submissions are still on file.';
    v.tasks = v.tasks.map(item => item.owner === 'you' && item.action ? {...item, status: 'Link unavailable', tone: 'warning', action: null} : item);
  }
  if (s.scenario === 'delayed') {
    v.notice = s.stage === 'review' ? 'This review is taking longer than usual. Your information is still with our team. No repeat submission is needed.' : ['media', 'paperwork'].includes(s.stage) ? 'This review is taking longer than usual. Your information is still with our team.' : 'This review is taking longer than usual. Your information is still with our team. Contact us for an update; no repeat submission is needed.';
    v.secondary = ['review', 'media', 'paperwork'].includes(s.stage) ? null : button('Ask for an update', 'request_support');
  }
  return finishView(s, v);
}

export function applyAction(state, action, payload = {}) {
  const s = structuredClone(normalizePortfolio(normalizePaperwork(state)));
  const record = (title, detail = 'Just now in this preview') => { s.updated = 'Sample update: just now'; s.log = [{title, detail}, ...s.log].slice(0, 4); };
  // Clicking a link or reading a receipt never changes completion or approval.
  if (action === 'request_support') {
    s.supportRequested = true;
    if (typeof payload.helpTopic === 'string') s.helpTopic = payload.helpTopic.trim() || 'Your current step';
    record('Sample support request saved', `Topic: ${s.helpTopic || 'Your current step'}. Your current step is included.`);
    return s;
  }
  if (s.pathPending || s.role === 'No role yet' || closedStages.includes(s.stage)) return s;
  if (action === 'submit_samples' && s.stage === 'review' && s.linkAvailable) { s.samples = 'review'; s.scenario = 'default'; s.reviewNote = ''; record('Samples submitted', 'Your application is with our review team.'); }
  if (action === 'book_interview' && s.stage === 'interview' && isLead(s.role) && s.linkAvailable) { s.interview = 'booked'; s.appointment = payload.appointment || s.appointment; record('Interview booking confirmed', s.appointment); }

  if (action === 'record_interview' && s.stage === 'interview' && !isLead(s.role) && s.linkAvailable) { s.interview = 'submitted'; record('Video interview received', 'Our team will review your recording.'); }
  if (action === 'submit_media' && s.stage === 'media' && s.linkAvailable) { s.media = 'review'; s.scenario = 'review'; s.mediaNote = ''; record('Sample submission received', 'Your samples are now with our team.'); }
  const docs = {sign_nda: 'nda', sign_rate: 'rate', complete_w9: 'w9', complete_deposit: 'deposit'};
  if (docs[action] && s.stage === 'paperwork' && !s[docs[action]] && !paperworkBlockedBy(s,docs[action]) && !(action === 'sign_rate' && s.role === 'Portrait Photographer')) {
    s[docs[action]] = true; record(`${{nda:'Authorization and NDA',rate:'Rate card',w9:'W-9',deposit:'Direct deposit'}[docs[action]]} completed`, 'Your paperwork progress is saved.');
  }
  if (action === 'sign_background' && s.stage === 'paperwork' && !s.backgroundSigned && s.background !== 'passed' && !paperworkBlockedBy(s, 'backgroundSigned')) {
    s.backgroundSigned = true; s.background = 'processing'; s.scenario = 'processing';
    record('Background check signed', 'Your signature is received. The check is now with our team.');
  }
  if (action === 'save_availability' && ['paperwork', 'complete'].includes(s.stage)) {
    if (Array.isArray(payload.availabilityChoices)) s.availabilityChoices = [...new Set(payload.availabilityChoices.filter(value => typeof value === 'string').map(value => value.trim()).filter(Boolean))];
    s.availability = true;
    record('Availability saved', s.availabilityChoices?.length ? s.availabilityChoices.join(' · ') : 'No recurring availability selected. You can update this later.');
  }
  if (action === 'submit_bio' && s.stage === 'portfolio' && ['draft', 'changes'].includes(s.bio)) {
    if (typeof payload.bioText === 'string') s.bioText = payload.bioText;
    s.bio = 'submitted'; record('Bio saved', 'It will be reviewed with your portfolio.');
  }
  if (action === 'submit_headshot' && s.stage === 'portfolio' && ['draft', 'changes'].includes(s.headshot)) { s.headshot = 'submitted'; record('Headshot saved', 'It will be reviewed with your portfolio.'); }
  if (action === 'submit_images' && s.stage === 'portfolio' && ['draft', 'changes'].includes(s.images)) { s.images = 'submitted'; record('Image selection saved', 'It will be reviewed with your portfolio.'); }
  // Saving the last required part hands the portfolio to the team, never approves it.
  if (['submit_bio', 'submit_headshot', 'submit_images'].includes(action) && s.stage === 'portfolio' && portfolioReady(s) && !['review', 'approved'].includes(s.portfolio)) { s.portfolio = 'review'; s.scenario = 'review'; s.portfolioNote = ''; record('Portfolio ready for review', 'Your bio, headshot and images are with our team for review.'); }
  if (action === 'refresh_status' && s.scenario === 'delayed') { s.statusChecked = true; record('Status checked', 'The review is still in progress. No action is needed.'); }
  return s;
}
