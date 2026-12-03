import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roles, stageKeys, stageLabels, getTrack, scenariosFor, createState, getView, applyAction} from '../portal-design/flow.js';

test('role tracks contain only relevant milestones and preserve a clear pending path', () => {
  assert.deepEqual(roles.map(role => getTrack(role).length), [6, 5, 4, 4, 4, 1]);
  assert.equal(stageLabels.review, 'Work review');
  assert.equal(stageLabels.media, 'Media review');
  assert.ok(roles.every(role => getTrack(role)[0] === 'review' && !getTrack(role).includes('applied')));
  assert.equal(createState(roles[0], 'applied').stage, 'review');
  assert.equal(getTrack('Portrait Photographer').includes('portfolio'), false);
  const unknown = createState('No role yet', 'paperwork');
  assert.equal(unknown.stage, 'review');
  assert.match(getView(unknown).title, /confirming/);
  assert.equal(getView(unknown).primary, null);
  const mismatch = createState('Associate Photographer', 'media');
  assert.equal(mismatch.stage, 'review');
  assert.match(getView(mismatch).description, /confirming the role/);
});

test('outstanding W-9 and direct deposit remain sequential after the unavailable scenario is removed', () => {
  const s = createState(roles[0], 'paperwork', 'remaining_forms');
  const v = getView(s);
  assert.equal(v.primary.action, 'complete_w9');
  for (const id of ['w9', 'deposit']) assert.ok(v.tasks.find(item => item.id === id).action);
  const legacy = createState(roles[0], 'paperwork', 'missing_link');
  assert.equal(legacy.scenario, 'remaining_forms');
  assert.equal(legacy.formUnavailable, '');
  assert.equal(legacy.linkAvailable, true);
  const migrated = getView(legacy);
  assert.equal(migrated.tasks.find(item => item.id === 'w9').action.action, 'complete_w9');
  assert.equal(migrated.tasks.find(item => item.id === 'deposit').action.disabled, true);
  assert.equal(migrated.tasks.find(item => item.id === 'background').owner, 'you');
});

test('completed paperwork never routes back to signing an already-completed document', () => {
  let s = createState(roles[0], 'paperwork', 'remaining_forms');
  s = applyAction(s, 'complete_w9');
  assert.equal(getView(s).primary.action, 'complete_deposit');
  s = applyAction(s, 'complete_deposit');
  assert.equal(getView(s).primary.action, 'sign_background');
  s = applyAction(s, 'sign_background');
  assert.equal(getView(s).primary, null);
  assert.equal(s.stage, 'paperwork');
  const passed = getView(createState(roles[0], 'paperwork', 'passed'));
  assert.equal(passed.primary, null);
  assert.match(passed.description, /do not need to sign/);
  assert.equal(passed.tasks.find(item => item.id === 'nda').action, null);
});

test('submission and booking receipts replace repeated action requests', () => {
  for (const [stage, scenario, action] of [['review', 'changes', 'submit_samples'], ['media', 'changes', 'submit_media']]) {
    const original = createState(roles[0], stage, scenario);
    const next = applyAction(original, action);
    assert.equal(getView(next).status, stage === 'review' ? 'With our team' : 'In review');
    assert.equal(getView(next).primary, null);
    assert.equal(next.stage, stage);
    assert.equal(getView(original).statusTone === 'action' || getView(original).statusTone === 'warning', true);
  }
  assert.deepEqual(scenariosFor('interview').map(item => item.id), ['default', 'booked']);
  const ready = getView(createState(roles[0], 'interview'));
  assert.equal(ready.notice, null);
  assert.doesNotMatch(ready.description, /timezone before confirming/);
  const booked = applyAction(createState(roles[0], 'interview'), 'book_interview');
  assert.equal(getView(booked).status, 'Booked');
  assert.equal(getView(booked).primary.action, 'view_booking');
  assert.equal(getView(booked).secondary, null);
  assert.doesNotMatch(getView(booked).description, /change your booking/);
  const recorded = applyAction(createState('Associate Photographer', 'interview'), 'record_interview');
  assert.equal(getView(recorded).primary, null);
  assert.equal(getView(recorded).status, 'With our team');
});

test('unavailable links preserve stage-specific guidance and cannot create a submission receipt', () => {
  for (const [stage, action] of [['review', 'submit_samples'], ['media', 'submit_media']]) {
    const s = createState(roles[0], stage, 'missing_link');
    if (stage === 'review') {
      assert.equal(getView(s).primary, null);
      assert.equal(getView(s).hideStatus, true);
    } else {
      assert.equal(getView(s).primary, null);
      assert.equal(getView(s).status, 'Help available');
      assert.equal(getView(s).hideStatus, true);
    }
    assert.deepEqual(applyAction(s, action), s);
  }
});

test('saving all three profile parts starts team review in any order without user submission or approval', () => {
  const orders = [
    ['submit_bio', 'submit_headshot', 'submit_images'],
    ['submit_bio', 'submit_images', 'submit_headshot'],
    ['submit_headshot', 'submit_bio', 'submit_images'],
    ['submit_headshot', 'submit_images', 'submit_bio'],
    ['submit_images', 'submit_bio', 'submit_headshot'],
    ['submit_images', 'submit_headshot', 'submit_bio']
  ];
  for (const actions of orders) {
    const initial = createState(roles[0], 'portfolio');
    let partial = initial;
    for (const action of actions.slice(0, 2)) {
      partial = applyAction(partial, action);
      assert.equal(partial[action.replace('submit_', '')], 'submitted');
      assert.equal(partial.portfolio, 'draft');
      assert.equal(getView(partial).status, 'Action required');
      assert.equal(getView(partial).tasks.find(item => item.id === 'portfolio_review').status, 'Not started');
    }
    assert.equal(getView(partial).primary.action, actions[2]);
    const ready = applyAction(partial, actions[2]);
    assert.equal(ready.portfolio, 'review');
    assert.equal(ready.scenario, 'review');
    assert.equal(ready.stage, 'portfolio');
    assert.equal(getView(ready).status, 'In review');
    assert.equal(getView(ready).primary, null);
    assert.notEqual(ready.bio, 'approved');
    assert.notEqual(ready.headshot, 'approved');
    assert.notEqual(ready.images, 'approved');
    const teamReview = getView(ready).tasks.find(item => item.id === 'portfolio_review');
    assert.equal(teamReview.owner, 'team');
    assert.equal(teamReview.status, 'In review');
    assert.equal(teamReview.action, null);
    assert.equal(initial.bio, 'draft');
    assert.equal(initial.headshot, 'draft');
    assert.equal(initial.images, 'draft');
  }
  const changes = createState(roles[0], 'portfolio', 'changes_note');
  assert.equal(getView(changes).primary.action, 'submit_images');
  assert.doesNotMatch(getView(changes).tasks.find(item => item.id === 'images').description, /near-duplicate/);
  assert.match(getView(changes).note, /near-duplicate/);
  const updated = applyAction(changes, 'submit_images');
  assert.equal(updated.bio, 'approved');
  assert.equal(updated.headshot, 'approved');
  assert.equal(updated.images, 'submitted');
  assert.equal(updated.portfolio, 'review');
  assert.equal(updated.portfolioNote, '');
  assert.equal(getView(updated).primary, null);
  assert.equal(getView(updated).note, undefined);
});

test('all portfolio scenarios and saved drafts keep submission solely with the team', () => {
  for (const scenario of scenariosFor('portfolio')) {
    const state = createState(roles[0], 'portfolio', scenario.id);
    const view = getView(state);
    assert.deepEqual(view.tasks.map(item => item.id), ['bio', 'headshot', 'images', 'portfolio_review']);
    assert.equal(view.tasks.filter(item => item.owner === 'you').length, 3);
    assert.equal([view.primary, view.secondary, ...view.tasks.map(item => item.action)].some(action => action?.action === 'submit_portfolio'), false);
    assert.doesNotMatch(JSON.stringify(view), /resubmit|before submitting|submit your portfolio|send it to our team/i);
    assert.deepEqual(applyAction(state, 'submit_portfolio'), state);
    if (scenario.id === 'approved') {
      assert.equal(view.status, 'Approved');
      assert.equal(view.tasks.filter(item => item.owner === 'you').every(item => item.status === 'Approved'), true);
      assert.equal(view.tasks.find(item => item.id === 'portfolio_review').status, 'Complete');
    }
  }
  for (const portfolio of ['draft', 'changes']) {
    const saved = {...createState(roles[0], 'portfolio'), bio: 'approved', headshot: 'submitted', images: 'submitted', portfolio, scenario: portfolio};
    const view = getView(saved);
    assert.equal(view.status, 'In review');
    assert.equal(view.primary, null);
    assert.equal(view.tasks.find(item => item.id === 'portfolio_review').status, 'In review');
    assert.equal(view.tasks.find(item => item.id === 'bio').status, 'Approved');
    assert.deepEqual(applyAction(saved, 'submit_portfolio'), saved);
    assert.equal(saved.portfolio, portfolio);
  }
});

test('Profile headshot remains independent and required while saved tasks summarize accurately', () => {
  const initial = createState(roles[0], 'portfolio');
  const upload = getView(initial).tasks.find(item => item.id === 'headshot');
  assert.equal(upload.title, 'Upload headshot');
  assert.equal(upload.description, '');
  assert.deepEqual(upload.action, {label: 'Upload', action: 'submit_headshot'});
  const missingHeadshot = applyAction(applyAction(initial, 'submit_bio'), 'submit_images');
  const pending = getView(missingHeadshot);
  assert.equal(missingHeadshot.headshot, 'draft');
  assert.equal(missingHeadshot.portfolio, 'draft');
  assert.deepEqual(pending.primary, {label: 'Upload', action: 'submit_headshot'});
  assert.deepEqual(pending.tasks.filter(item => item.owner === 'you').map(item => item.status), ['Saved', 'To do', 'Saved']);
  assert.equal(pending.tasks.find(item => item.id === 'portfolio_review').status, 'Not started');
  const imagesRemaining = createState(roles[0], 'portfolio', 'headshot_done');
  assert.equal(imagesRemaining.bio, 'submitted');
  assert.equal(imagesRemaining.headshot, 'submitted');
  assert.equal(imagesRemaining.images, 'draft');
  assert.equal(getView(imagesRemaining).primary.action, 'submit_images');
  assert.deepEqual(getView(imagesRemaining).tasks.filter(item => item.owner === 'you').map(item => item.status), ['Saved', 'Saved', 'To do']);
});

test('Portfolio update requests distinguish an optional note and normalize old submitted scenarios', () => {
  const scenarios = scenariosFor('portfolio');
  assert.deepEqual(scenarios.map(item => item.id), ['default', 'draft', 'headshot_done', 'review', 'changes', 'changes_note', 'approved']);
  assert.match(scenarios.find(item => item.id === 'changes').label, /no note/);
  assert.match(scenarios.find(item => item.id === 'changes_note').label, /attached note/);
  const without = createState(roles[0], 'portfolio', 'changes');
  const withNote = createState(roles[0], 'portfolio', 'changes_note');
  const noNoteView = getView(without);
  const noteView = getView(withNote);
  assert.equal(without.portfolioNote, '');
  assert.equal(noNoteView.note, null);
  assert.equal(noteView.note, withNote.portfolioNote);
  assert.match(noteView.note, /near-duplicate/);
  assert.equal(noteView.description, noNoteView.description);
  assert.doesNotMatch(JSON.stringify(noNoteView), /near-duplicate|two portraits|wider event scene|below/);
  for (const state of [without, withNote]) {
    assert.equal(state.bio, 'approved');
    assert.equal(state.headshot, 'approved');
    assert.equal(state.images, 'changes');
    assert.equal(state.portfolio, 'changes');
    assert.equal(getView(state).primary.action, 'submit_images');
  }
  const migrated = createState(roles[0], 'portfolio', 'submitted');
  assert.equal(migrated.scenario, 'review');
  assert.equal(migrated.portfolio, 'review');
  assert.equal(migrated.portfolioNote, '');
  const legacy = getView({...migrated, scenario: 'submitted', portfolio: 'submitted', bio: 'submitted', images: 'submitted'});
  assert.equal(legacy.status, 'In review');
  assert.equal(legacy.title, getView(migrated).title);
  assert.equal(legacy.primary, null);
  assert.equal(legacy.tasks.find(item => item.id === 'portfolio_review').status, 'In review');
});

test('stage previews cannot mutate the current stage or offer premature completion actions', () => {
  const s = createState(roles[0], 'paperwork');
  const preview = getView(s, 'portfolio');
  assert.equal(preview.preview, true);
  assert.equal(preview.primary, null);
  assert.equal(preview.tasks.every(item => item.action === null), true);
  assert.equal(s.stage, 'paperwork');
  assert.deepEqual(applyAction(s, 'submit_images'), s);
});

test('closed outcomes retain their banner without action buttons', () => {
  for (const stage of ['rejected', 'withdrawn', 'outofarea', 'unknown']) {
    const v = getView(createState(roles[0], stage));
    assert.equal(v.closed, true);
    assert.ok(v.description);
    assert.equal(v.primary, null);
    assert.equal(v.secondary, null);
  }
});

test('the approved completion banner stays through day 7 and yields to the dashboard on day 8', () => {
  assert.deepEqual(scenariosFor('complete'), [{id: 'default', label: 'Onboarding complete · set availability'}]);
  for (const role of roles.filter(role => role !== 'No role yet')) {
    const initial = createState(role, 'complete');
    for (const day of [0, 1, 7]) {
      const view = getView({...initial, completedDays: day});
      assert.equal(view.returningDashboard, false);
      assert.equal(view.title, 'You’re ready for your next chapter');
      assert.equal(view.status, 'Onboarding complete');
      assert.equal(view.statusTone, 'success');
      assert.equal(view.description, 'Welcome to the team. Your onboarding is complete. Set your availability so the team knows when you are available for assignments.');
      assert.deepEqual(view.primary, {label: 'Set your availability', action: 'save_availability'});
      assert.equal(view.secondary, null);
      assert.equal(Object.hasOwn(view, 'completion'), false);
    }
    const elapsed = {...initial, completedDays: 8, supportRequested: true, log: [{title: 'Old onboarding event', detail: 'Previous activity'}]};
    for (const stage of getTrack(role)) {
      const view = getView(elapsed, stage);
      assert.equal(view.returningDashboard, true);
      assert.equal(view.primary, null);
      assert.equal(view.secondary, null);
      assert.equal(view.support, null);
      assert.deepEqual(view.tasks, []);
      assert.deepEqual(view.activity, []);
      assert.deepEqual(view.resources, []);
      assert.equal(Object.hasOwn(view, 'completion'), false);
      assert.equal(view.notice, undefined);
      assert.equal(view.preview, false);
    }
    for (const removedScenario of ['ready', 'archived']) {
      assert.deepEqual(createState(role, 'complete', removedScenario), initial);
    }
    const saved = applyAction({...initial, completedDays: 7}, 'save_availability');
    assert.equal(saved.scenario, 'default');
    assert.equal(saved.completedDays, 7);
    assert.equal(getView(saved).title, getView(initial).title);
    assert.deepEqual(getView(saved).primary, {label: 'Update availability', action: 'save_availability'});
    assert.equal(getView(saved).secondary, null);
    assert.equal(getView({...saved, completedDays: 8}).returningDashboard, true);
  }
  const unassigned = createState('No role yet', 'complete');
  assert.equal(getView({...unassigned, completedDays: 8}).resolvedStage, 'review');
  assert.notEqual(getView({...unassigned, completedDays: 8}).returningDashboard, true);
});

test('all role, stage, and scenario combinations return a complete usable view', () => {
  for (const role of roles) for (const stage of [...stageKeys, 'rejected', 'withdrawn', 'outofarea', 'unknown']) for (const scenario of scenariosFor(stage, role)) {
    const s = createState(role, stage, scenario.id);
    const v = getView(s);
    assert.ok(v.title && v.description && v.status);
    assert.ok(Array.isArray(v.tasks) && Array.isArray(v.resources) && Array.isArray(v.activity));
    assert.ok(['action', 'review', 'success', 'warning', 'neutral'].includes(v.statusTone));
    assert.equal(v.tasks.every(item => ['you', 'team'].includes(item.owner)), true);
  }
});

test('previewing Complete never exposes a fabricated completion receipt', () => {
  const s = createState(roles[0], 'paperwork');
  const preview = getView(s, 'complete');
  assert.equal(preview.status, 'Stage overview');
  assert.equal(Object.hasOwn(preview, 'completion'), false);
  assert.equal(preview.activity.length, 0);
  assert.equal(s.stage, 'paperwork');
});

test('support requests retain their selected topic and receipt in closed or unresolved paths', () => {
  const initialStates = [
    ...['rejected', 'withdrawn', 'outofarea', 'unknown'].map(stage => createState(roles[0], stage)),
    createState('No role yet', 'paperwork'),
    createState('Associate Photographer', 'media')
  ];
  for (const initial of initialStates) {
    const s = applyAction(initial, 'request_support', {helpTopic: 'Checking on a review'});
    const v = getView(s);
    assert.equal(s.helpTopic, 'Checking on a review');
    assert.match(v.notice, /Checking on a review/);
    assert.equal(v.activity[0].title, 'Sample support request saved');
    assert.match(v.activity[0].detail, /Checking on a review/);
    assert.equal(s.stage, initial.stage);
  }
});

test('completed applications retain paperwork status within the visible onboarding period', () => {
  for (const role of roles.filter(role => role !== 'No role yet')) {
    const s = {...createState(role, 'complete'), completedDays: 7};
    const history = getView(s, 'paperwork');
    assert.equal(history.history, true);
    assert.equal(history.preview, true);
    assert.equal(Object.hasOwn(history, 'completion'), false);
    assert.equal(history.primary, null);
    assert.equal(history.tasks.some(item => item.id === 'availability'), false);
    assert.equal(history.tasks.length, role === 'Portrait Photographer' ? 4 : 5);
    assert.equal(history.tasks.every(item => item.action === null && item.status === 'Complete' && item.tone === 'success' && item.description === ''), true);
    assert.doesNotMatch(history.description, /confirmation|receipt|open|view/i);
  }
  const ordinaryPast = getView(createState(roles[0], 'portfolio'), 'paperwork');
  assert.equal(ordinaryPast.history, false);
  assert.equal(ordinaryPast.tasks.every(item => item.action === null), true);
});

test('sample bio and availability choices are stored without mutating the original state', () => {
  const portfolio = createState(roles[0], 'portfolio');
  const bioText = 'A new sample bio with a different focus.';
  const savedBio = applyAction(portfolio, 'submit_bio', {bioText});
  assert.equal(savedBio.bioText, bioText);
  assert.notEqual(portfolio.bioText, bioText);
  const complete = createState(roles[0], 'complete');
  assert.deepEqual(complete.availabilityChoices, ['Weekends', 'Available for occasional travel']);
  const choices = ['Weekdays'];
  const savedAvailability = applyAction(complete, 'save_availability', {availabilityChoices: choices});
  choices.push('Weekends');
  assert.deepEqual(savedAvailability.availabilityChoices, ['Weekdays']);
  assert.match(savedAvailability.log[0].detail, /Weekdays/);
  assert.equal(complete.availability, false);
});

test('legacy paperwork avoids premature background processing while preserving signed review examples', () => {
  const legacy = {...createState(roles[0], 'paperwork'), background: 'processing'};
  delete legacy.backgroundSigned;
  const pending = getView(legacy).tasks.find(item => item.id === 'background');
  assert.equal(pending.status, 'To do');
  assert.equal(pending.action.action, 'sign_background');
  assert.equal(pending.action.disabled, true);
  const normalized = applyAction(legacy, 'sign_background');
  assert.equal(normalized.backgroundSigned, false);
  assert.equal(normalized.background, 'not_started');
  assert.equal(Object.hasOwn(legacy, 'backgroundSigned'), false);
  assert.equal(legacy.background, 'processing');
  for (const scenario of ['processing', 'passed', 'delayed']) {
    const saved = createState(roles[0], 'paperwork', scenario);
    delete saved.backgroundSigned;
    const row = getView(saved).tasks.find(item => item.id === 'background');
    assert.equal(row.status, scenario === 'passed' ? 'Complete' : 'In progress');
    assert.equal(row.action, null);
    assert.equal(getView(saved).primary, null);
  }
});

test('application review scenarios distinguish an attached note without a separate received state', () => {
  const scenarios = scenariosFor('review');
  assert.deepEqual(scenarios.map(item => item.id), ['default', 'changes', 'changes_note', 'missing_link', 'delayed']);
  assert.match(scenarios.find(item => item.id === 'changes').label, /no note/);
  assert.match(scenarios.find(item => item.id === 'changes_note').label, /attached note/);
  for (const role of roles.filter(role => role !== 'No role yet')) {
    const without = getView(createState(role, 'review', 'changes'));
    const withNoteState = createState(role, 'review', 'changes_note');
    const withNote = getView(withNoteState);
    assert.equal(without.note, null);
    assert.equal(withNote.note, withNoteState.reviewNote);
    assert.ok(withNote.note);
    assert.equal(without.description, withNote.description);
    assert.doesNotMatch(without.description, /ceremony|reception|indoor|evening|lighting/i);
    assert.equal(withNote.primary.action, 'submit_samples');
    if (role === 'Portrait Photographer') {
      assert.match(withNote.note, /family photographs/);
      assert.doesNotMatch(withNote.note, /wedding|ceremony|reception/);
    }
  }
});

test('application review returns to the ordinary waiting view after a sample upload', () => {
  const defaultView = getView(createState(roles[0], 'review'));
  assert.equal(defaultView.primary, null);
  assert.equal(defaultView.secondary, null);
  assert.equal(defaultView.tasks.every(item => item.action === null), true);
  const requested = createState(roles[0], 'review', 'changes_note');
  const submitted = applyAction(requested, 'submit_samples');
  const view = getView(submitted);
  assert.equal(submitted.scenario, 'default');
  assert.equal(submitted.samples, 'review');
  assert.equal(submitted.reviewNote, '');
  assert.equal(view.note, null);
  assert.equal(view.title, defaultView.title);
  assert.equal(view.status, defaultView.status);
  assert.equal(view.primary, null);
  assert.equal(view.secondary, null);
  assert.ok(requested.reviewNote);
  const legacyView = getView({...createState(roles[0], 'review'), samples: 'submitted', scenario: 'submitted'});
  assert.equal(legacyView.title, defaultView.title);
  assert.equal(legacyView.status, defaultView.status);
  assert.equal(legacyView.secondary, null);
  assert.equal(createState(roles[0], 'review', 'submitted').scenario, 'default');
});

test('application review missing-link and delayed views omit contact prompts, including stale support notices', () => {
  for (const scenario of ['missing_link', 'delayed']) {
    const state = {...createState(roles[0], 'review', scenario), supportRequested: true, helpTopic: 'Checking on a review'};
    const view = getView(state);
    assert.equal(view.primary, null);
    assert.equal(view.secondary, null);
    assert.doesNotMatch(`${view.description} ${view.notice}`, /contact|help|support/i);
    assert.equal(view.tasks.every(item => item.action === null), true);
    if (scenario === 'missing_link') assert.equal(view.hideStatus, true);
  }
});

test('Media review distinguishes requests with and without a note and has no received scenario', () => {
  const scenarios = scenariosFor('media');
  assert.deepEqual(scenarios.map(item => item.id), ['default', 'review', 'changes', 'changes_note', 'missing_link', 'delayed']);
  assert.match(scenarios.find(item => item.id === 'changes').label, /no note/);
  assert.match(scenarios.find(item => item.id === 'changes_note').label, /attached note/);
  for (const role of ['Lead Photographer', 'Lead Videographer']) {
    const without = getView(createState(role, 'media', 'changes'));
    const requested = createState(role, 'media', 'changes_note');
    const withNote = getView(requested);
    assert.equal(without.note, null);
    assert.ok(withNote.note);
    assert.equal(withNote.note, requested.mediaNote);
    assert.equal(without.description, withNote.description);
    assert.doesNotMatch(without.description, /ceremony|video link|indoor|evening/i);
    assert.equal(without.notice, null);
    assert.equal(withNote.notice, null);
    assert.equal(withNote.primary.action, 'submit_media');
    assert.match(withNote.note, role.includes('Videographer') ? /ceremony sequence/ : /indoor and evening photographs/);
  }
});

test('Media submissions and legacy received states become team assessment without a receipt CTA', () => {
  for (const role of ['Lead Photographer', 'Lead Videographer']) {
    const requested = createState(role, 'media', 'changes_note');
    const submitted = applyAction(requested, 'submit_media');
    const view = getView(submitted);
    const assessing = getView(createState(role, 'media', 'review'));
    assert.equal(submitted.media, 'review');
    assert.equal(submitted.scenario, 'review');
    assert.equal(submitted.mediaNote, '');
    assert.equal(view.title, assessing.title);
    assert.equal(view.status, 'In review');
    assert.equal(view.notice, null);
    assert.equal(view.primary, null);
    assert.equal(view.secondary, null);
    assert.equal(view.tasks.every(item => item.action === null), true);
    assert.ok(requested.mediaNote);
    const migrated = createState(role, 'media', 'submitted');
    assert.equal(migrated.scenario, 'review');
    assert.equal(migrated.media, 'review');
    const legacy = getView({...migrated, scenario: 'submitted', media: 'submitted'});
    assert.equal(legacy.title, assessing.title);
    assert.equal(legacy.status, assessing.status);
    assert.equal(legacy.primary, null);
    assert.equal(legacy.secondary, null);
    assert.equal(legacy.notice, null);
  }
});

test('Media notices and actions stay removed even with stale saved support requests', () => {
  for (const scenario of ['review', 'changes', 'changes_note', 'missing_link', 'delayed']) {
    const s = {...createState(roles[0], 'media', scenario), supportRequested: true};
    const view = getView(s);
    assert.equal(view.secondary, null);
    assert.doesNotMatch(`${view.description} ${view.notice || ''}`, /Contact our team|Contact us|help request|support request/i);
    if (['review', 'changes', 'changes_note'].includes(scenario)) assert.equal(view.notice, null);
    if (scenario === 'missing_link') {
      assert.equal(view.status, 'Help available');
      assert.equal(view.hideStatus, true);
      assert.equal(view.primary, null);
      assert.equal(view.notice, 'Your existing application and submissions are still on file.');
    }
    if (scenario === 'delayed') {
      assert.equal(view.primary, null);
      assert.equal(view.notice, 'This review is taking longer than usual. Your information is still with our team.');
    }
  }
});


test('paperwork unlocks one applicant task at a time through the final background signature', () => {
  for(const role of roles.filter(role=>role!=='No role yet')){
    let s=createState(role,'paperwork','all_pending');
    const order=role==='Portrait Photographer'?['sign_nda','complete_w9','complete_deposit','sign_background']:['sign_nda','sign_rate','complete_w9','complete_deposit','sign_background'];
    const ids=role==='Portrait Photographer'?['nda','w9','deposit','background']:['nda','rate','w9','deposit','background'];
    assert.deepEqual(getView(s).tasks.map(t=>t.id),ids);
    assert.ok(getView(s).tasks.every(t=>t.owner==='you'));
    assert.deepEqual(getView(s).primary,{label:'Sign now',action:'sign_nda'});
    for(let i=0;i<order.length;i++){
      assert.equal(getView(s).primary.action,order[i]);
      assert.ok(!getView(s).primary.disabled);
      assert.equal(getView(s).tasks.filter(t=>t.action&&!t.action.disabled).length,1);
      assert.equal(s.backgroundSigned,false);
      assert.equal(s.background,'not_started');
      for(const later of order.slice(i+1))assert.deepEqual(applyAction(s,later),s);
      s=applyAction(s,order[i]);
      assert.deepEqual(applyAction(s,order[i]),s);
    }
    assert.equal(getView(s).primary,null);
    assert.equal(s.backgroundSigned,true);
    assert.equal(s.background,'processing');
    assert.equal(s.stage,'paperwork');
    assert.equal(getView(s).tasks.find(t=>t.id==='background').status,'In progress');
    assert.equal(getView(s).tasks.find(t=>t.id==='background').action,null);
    if(role==='Portrait Photographer')assert.deepEqual(applyAction(s,'sign_rate'),s);
  }
});

test('paperwork uses a concise rates banner and concrete background-check progress', () => {
  for (const role of roles.filter(role => !['No role yet', 'Portrait Photographer'].includes(role))) {
    const rates = getView(createState(role, 'paperwork', 'default'));
    assert.equal(rates.title, 'Your rates');
    assert.equal(rates.description, 'Confirm your rates before continuing to tax and payment details.');
    assert.deepEqual(rates.primary, {label: 'Confirm', action: 'sign_rate'});
  }
  for (const scenario of ['processing', 'delayed']) {
    const view = getView(createState(roles[0], 'paperwork', scenario));
    assert.equal(view.title, 'Background check in progress');
    assert.equal(view.primary, null);
    assert.equal(view.tasks.filter(item => item.status === 'Complete').every(item => item.action === null && item.description === ''), true);
  }
});

test('direct-deposit and background-ready scenarios expose each remaining sequential task', () => {
  const scenarios = scenariosFor('paperwork').map(item => item.id);
  assert.ok(scenarios.includes('deposit_only'));
  assert.ok(scenarios.includes('background_ready'));
  assert.equal(scenarios.includes('missing_link'), false);
  for (const role of roles.filter(role => role !== 'No role yet')) {
    const state = createState(role, 'paperwork', 'deposit_only');
    const view = getView(state);
    assert.equal(state.nda && state.rate && state.w9, true);
    assert.equal(state.deposit, false);
    assert.equal(view.primary.action, 'complete_deposit');
    assert.equal(view.primary.disabled, undefined);
    const completeRows = view.tasks.filter(item => item.status === 'Complete');
    assert.equal(completeRows.every(item => item.action === null && item.description === ''), true);
    assert.equal(view.tasks.find(item => item.id === 'nda').status, 'Complete');
    assert.equal(view.tasks.find(item => item.id === 'nda').tone, 'success');
    assert.equal(view.tasks.find(item => item.id === 'background').action.disabled, true);
    const ready = createState(role, 'paperwork', 'background_ready');
    const background = getView(ready).tasks.find(item => item.id === 'background');
    assert.equal(ready.nda && ready.rate && ready.w9 && ready.deposit, true);
    assert.equal(ready.backgroundSigned, false);
    assert.equal(ready.background, 'not_started');
    assert.deepEqual(getView(ready).primary, {label: 'Sign now', action: 'sign_background'});
    assert.equal(background.status, 'To do');
    assert.equal(background.action.disabled, undefined);
  }
});

test('delayed background checks retain only the status notice without a contact action', () => {
  for (const supportRequested of [false, true]) {
    const view = getView({...createState(roles[0], 'paperwork', 'delayed'), supportRequested});
    assert.equal(view.primary, null);
    assert.equal(view.secondary, null);
    assert.equal(view.notice, 'This review is taking longer than usual. Your information is still with our team.');
    assert.doesNotMatch(view.notice, /contact|help|support|repeat submission/i);
  }
});

