// A focused Profile card. Bio, headshot and images remain independently available.
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

function illustration(kind) {
  const [file, width, height] = kind === 'bio'
    ? ['banner-application-figma.svg', 18, 22]
    : kind === 'review' ? ['banner-time-figma.svg', 70, 70]
    : ['welcome-camera-figma.svg', 103, 89];
  const scale = 28 / Math.max(width, height);
  return `<span class="banner-title-icon" aria-hidden="true"><span class="banner-title-art" style="width:${width * scale}px;height:${height * scale}px"><img src="${file}" alt="" style="transform:scale(${scale})"></span></span>`;
}

function taskPhase(task, active, preview) {
  if (preview) return 'pending';
  if (['Approved', 'Complete', 'Saved', 'Submitted'].includes(task.status)) return 'done';
  if (task.status === 'In review') return 'waiting';
  return task.id === active?.id ? 'current' : 'pending';
}

function marker(phase) {
  const path = phase === 'done' ? '<path d="m5 12 4.5 4.5L19 7"/>' : '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
  const content = ['done', 'waiting'].includes(phase)
    ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
    : '<span class="portfolio-dot"></span>';
  return `<span class="portfolio-marker" aria-hidden="true">${content}</span>`;
}

export function renderPortfolio({tasks = [], state = {}, view = {}, open = false, actionButton, reviewerNote}) {
  const items = tasks.filter(task => task.owner === 'you');
  if (!items.length) return '';
  const preview = !!view.preview;
  const pending = items.filter(task => ['To do', 'Changes requested'].includes(task.status) && task.action && !task.action.disabled);
  const active = preview ? null : pending.find(task => task.status === 'Changes requested') || pending[0];
  const approved = !preview && (view.status === 'Approved' || state.portfolio === 'approved');
  const action = preview ? null : active?.action || (view.secondary?.action === 'view_portfolio' ? view.secondary : null);
  const title = preview ? 'Profile' : active?.title || view.title;
  const description = preview ? 'Your profile includes your bio, headshot and selected images.' : active ? active.id === 'headshot' ? '' : active.description : view.description;
  const note = !preview && active?.id === 'images' && view.note ? reviewerNote(view.note) : '';
  const iconKind = active?.id || (approved || preview ? 'images' : 'review');
  const overview = `<details class="portfolio-overview"${open ? ' open' : ''}>
    <summary><span class="portfolio-show-label">View all profile tasks</span><span class="portfolio-hide-label">Hide profile tasks</span><span class="portfolio-chevron-wrap" aria-hidden="true"><span class="portfolio-chevron"></span></span></summary>
    <div class="portfolio-overview-content"><ul class="portfolio-items" aria-label="Profile tasks">${items.map(task => {
      const status = preview ? 'Required' : task.status === 'To do' ? '' : task.status;
      const showAction = !preview && task.id !== active?.id && task.action && task.action.action !== 'view_portfolio';
      const phase = taskPhase(task, active, preview);
      return `<li class="portfolio-item ${phase}" data-portfolio-item="${escapeHtml(task.id)}">${marker(phase)}<span class="portfolio-item-title">${escapeHtml(task.title)}</span>${status || showAction ? `<div class="portfolio-item-controls">${status ? `<span class="portfolio-item-status">${escapeHtml(status)}</span>` : ''}${showAction ? `<span class="portfolio-item-action">${actionButton(task.action, 'quiet')}</span>` : ''}</div>` : ''}</li>`;
    }).join('')}</ul></div>
  </details>`;
  return `<section class="simple-portfolio" aria-labelledby="portfolio-title">
    <div class="portfolio-heading"><h3 id="portfolio-title">Your Task</h3></div>
    <div class="portfolio-surface"><div class="portfolio-focus${note ? ' portfolio-has-note' : ''}${active?.status === 'Changes requested' ? ' portfolio-has-changes' : ''}${active ? '' : ' portfolio-outcome'}${description ? '' : ' portfolio-no-description'}">
      <div class="portfolio-copy"><h4 class="banner-title">${illustration(iconKind)}<span>${escapeHtml(title)}</span></h4>${description ? `<p>${escapeHtml(description)}</p>` : ''}</div>
      ${action ? `<div class="portfolio-action">${actionButton(action, 'primary')}</div>` : ''}${note}
    </div>${overview}</div>
  </section>`;
}
