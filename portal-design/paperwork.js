// Approved Paperwork presentation. Task order and availability come from flow.js.
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

const taskPurpose = {
  nda: 'Review the authorization and confidentiality terms.',
  rate: 'Check and confirm the rates for your role.',
  w9: 'Provide your tax information for payment reporting.',
  deposit: 'Set up where you’ll receive your payments.',
  background: 'Authorize the background check. Our team will handle the review.'
};

function phaseOf(task, state, preview) {
  if (task.tone === 'success' || task.status === 'Complete') return 'done';
  if (!preview && (task.status === 'In progress' || (task.id === 'background' && state.backgroundSigned))) return 'waiting';
  if (preview) return 'locked';
  if (task.action?.disabled || !task.action) return 'locked';
  return 'current';
}

function illustration(active, passed) {
  const [file, width, height] = active
    ? ['banner-application-figma.svg', 18, 22]
    : passed ? ['banner-complete-figma.svg', 70, 70] : ['banner-time-figma.svg', 70, 70];
  const scale = 28 / Math.max(width, height);
  return `<span class="banner-title-icon" aria-hidden="true"><span class="banner-title-art" style="width:${width * scale}px;height:${height * scale}px"><img src="${file}" alt="" style="transform:scale(${scale})"></span></span>`;
}

function marker(phase) {
  const path = phase === 'done' ? '<path d="m5 12 4.5 4.5L19 7"/>' : '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
  const content = ['done', 'waiting'].includes(phase)
    ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
    : '<span class="overview-dot"></span>';
  return `<span class="overview-marker" aria-hidden="true">${content}</span>`;
}

export function renderPaperwork({tasks = [], state = {}, open = false, actionButton, preview = false, history = false}) {
  if (!tasks.length) return '';
  const futurePreview = preview && !history;
  const items = tasks.map(task => ({...task, phase: phaseOf(task, state, futurePreview)}));
  const active = futurePreview ? null : items.find(task => task.phase === 'current');
  const passed = !futurePreview && (state.background === 'passed' || items.every(task => task.phase === 'done'));
  const title = futurePreview ? 'Paperwork' : active?.title || (passed ? 'Paperwork complete' : 'Background check in progress');
  const description = futurePreview ? 'These are the documents included in your paperwork stage.'
    : active ? taskPurpose[active.id] || active.description
    : history ? 'Your paperwork and background check are complete.'
    : passed ? 'Your paperwork and background check are complete. Our team is preparing your next step.'
    : state.scenario === 'delayed' ? 'This check is taking longer than usual. No action is needed from you right now.'
    : 'Your authorization is received. Our team is processing the check.';
  const status = {done:'Complete', waiting:'In progress', current:'Ready to complete', locked:futurePreview?'Required':'Not available yet'};
  const overview = `<details class="simple-overview"${open ? ' open' : ''}>
    <summary><span class="overview-show-label">View all paperwork</span><span class="overview-hide-label">Hide paperwork</span><span class="simple-chevron-wrap" aria-hidden="true"><span class="simple-chevron"></span></span></summary>
    <div class="simple-overview-content"><ol class="overview-sequence" role="list" aria-label="Paperwork sequence">${items.map(task => `<li class="${task.phase}"${task.phase === 'current' ? ' aria-current="step"' : ''}>${marker(task.phase)}<span class="simple-task-title">${escapeHtml(task.title)}</span><span class="simple-task-status">${status[task.phase]}</span></li>`).join('')}</ol>
      <div class="overview-footer">${active ? '<p class="simple-order-note">Tasks become available in order.</p>' : ''}<button type="button" class="overview-close" data-close-overview>Hide paperwork</button></div>
    </div>
  </details>`;
  return `<section class="simple-paperwork" aria-labelledby="paperwork-title">
    <div class="simple-heading"><h3 id="paperwork-title">Your Task</h3></div>
    <div class="simple-surface"><div class="simple-active${active ? '' : ' simple-outcome'}">
      <div class="simple-copy"><h4 class="banner-title">${illustration(active || futurePreview, passed)}<span>${escapeHtml(title)}</span></h4><p>${escapeHtml(description)}</p></div>
      ${active ? `<div class="simple-action">${actionButton(active.action, 'primary')}</div>` : ''}
    </div>${overview}</div>
  </section>`;
}
