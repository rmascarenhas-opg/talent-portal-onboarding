import {roles,stageLabels,getTrack,scenariosFor,createState,getView,applyAction} from './flow.js';
import {renderReturningDashboard} from './returning-dashboard.js';
import {getCtaDestination} from './cta-links.js';
import {renderPaperwork} from './paperwork.js';
import {renderPortfolio} from './portfolio.js';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={check:'<path d="m5 12 4.5 4.5L19 7"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',file:'<path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h6"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',external:'<path d="M14 4h6v6M20 4l-9 9M19 14v5H5V5h5"/>',alert:'<path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5M12 17h.01"/>'};
const icon=(name,size=18)=>name==='check'?`<span class="portal-check" style="width:${size}px;height:${size}px" aria-hidden="true"></span>`:`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.info}</svg>`;
const terminalLabels={rejected:'Application closed',withdrawn:'Application withdrawn',outofarea:'Outside service area',unknown:'Status unavailable'};
const defaultWelcomeIntro=document.querySelector('.onboarding-welcome-copy p:first-child').textContent;
const welcomeStageMessages={
  complete:'Your onboarding is complete. We look forward to working with you.',
  rejected:'Your application is closed. There are no further onboarding steps to complete.',
  withdrawn:'Your application has been withdrawn. There are no onboarding tasks to complete.',
  outofarea:'We’re not currently onboarding in your area. There are no tasks to complete right now.',
  unknown:'Your application status is currently unavailable. Please check back later.'
};
const labelOf=key=>key==='applied'?'Applied':key==='portfolio'?'Profile':stageLabels[key]||terminalLabels[key]||key;
// Applied is a completed marker, not an interactive portal stage.
const visibleTrack=role=>['applied',...getTrack(role)];
const key='orion-onboarding-design-system-v1';
const previewControlsKey='orion-design-system-preview-controls-v1';
const panelBackgroundKey='orion-design-system-panel-background-v1';
try{localStorage.removeItem('orion-design-system-onboarding-style-v1');}catch{}
// The light welcome card is confirmed, including for visitors who saved Dark.
try{localStorage.removeItem('orion-design-system-welcome-style-v1');}catch{}
let state=createState(),selectedStage=state.stage,view,dialogAction='',opener=null,uploadTimer,uploadProgress=0,paperworkOverviewOpen=false,portfolioOverviewOpen=false;
try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.version===1&&roles.includes(saved.state?.role)&&saved.state?.log){state={...saved.state,...(saved.state.stage==='applied'?{stage:'review',requestedStage:'review',pathPending:false}:{})};selectedStage=state.stage;}}catch{}
if(state.stage==='review'&&(state.scenario==='submitted'||state.samples==='submitted')){state={...state,scenario:'default',samples:'review',demoModified:false};}
if(state.stage==='media'&&(state.scenario==='submitted'||state.media==='submitted')){state={...state,scenario:'review',media:'review',mediaNote:'',demoModified:false};}
if(state.stage==='interview'&&['submitted','missing_link'].includes(state.scenario)){const booked=state.scenario==='submitted';state={...state,scenario:booked?'booked':'default',interview:booked?(state.role.startsWith('Lead')?'booked':'submitted'):'not_started',linkAvailable:true,supportRequested:false,demoModified:false};}
if(state.stage==='paperwork'&&state.scenario==='missing_link'){state={...state,scenario:'remaining_forms',formUnavailable:'',linkAvailable:true,supportRequested:false,demoModified:false};}
if(state.stage==='portfolio'&&(state.scenario==='submitted'||state.portfolio==='submitted')){state={...state,scenario:'review',portfolio:'review',portfolioNote:'',demoModified:false};}
if(state.stage==='complete'&&['ready','archived'].includes(state.scenario)){state={...state,scenario:'default',demoModified:false};}
if(new URLSearchParams(location.search).has('embedded'))document.body.classList.add('embedded');
document.querySelectorAll('.nav-item').forEach(button=>button.setAttribute('aria-label',button.textContent.trim().replace(/^\?\s*/,'')));
const option=(value,label)=>`<option value="${esc(value)}">${esc(label)}</option>`;
$('role').innerHTML=roles.map(role=>option(role,role)).join('');
const returningDashboard=document.createElement('section');
returningDashboard.id='returning-dashboard';
returningDashboard.tabIndex=-1;
returningDashboard.setAttribute('aria-label','Returning-user dashboard');
returningDashboard.hidden=true;
document.querySelector('.portal-grid').after(returningDashboard);
function setPreviewControlsHidden(hidden,{moveFocus=false,save=true}={}){
  $('preview-controls-panel').hidden=hidden;
  $('show-preview-controls').hidden=!hidden;
  $('show-preview-controls').setAttribute('aria-expanded',String(!hidden));
  $('hide-preview-controls').setAttribute('aria-expanded',String(!hidden));
  if(save){try{localStorage.setItem(previewControlsKey,hidden?'hidden':'visible');}catch{}}
  if(moveFocus)$(hidden?'show-preview-controls':'hide-preview-controls').focus({preventScroll:true});
}
let previewControlsHidden=false;
try{previewControlsHidden=localStorage.getItem(previewControlsKey)==='hidden';}catch{}
setPreviewControlsHidden(previewControlsHidden,{save:false});
function setPanelBackground(value,{save=true}={}){
  const background=['white','blue','white-icons','blue-icons'].includes(value)?value:'blue-icons';
  $('onboarding').dataset.panelBackground=background;
  $('panel-background').value=background;
  if(save){try{localStorage.setItem(panelBackgroundKey,background);}catch{}}
}
let panelBackground='blue-icons';
try{panelBackground=localStorage.getItem(panelBackgroundKey)||'blue-icons';}catch{}
setPanelBackground(panelBackground,{save:false});
function persist(){try{localStorage.setItem(key,JSON.stringify({version:1,state}));}catch{}}
function actionButton(action,cls='primary'){
  if(!action)return '';
  const destination=action.disabled?null:getCtaDestination(action.action,state);
  if(destination)return `<a class="${cls}" data-action="${esc(action.action)}" href="${esc(destination)}" target="_blank" rel="noopener noreferrer" title="Opens in a new tab">${esc(action.label)}</a>`;
  return `<button class="${cls}" data-action="${esc(action.action)}" ${action.disabled?'disabled aria-disabled="true"':''}>${esc(action.label)}</button>`;
}
function badge(text,tone='neutral'){return `<span class="status-badge ${esc(tone)}">${esc(text)}</span>`;}
// Portal illustrations and the custom interview conversation icon. Scale each
// canvas uniformly without changing the SVG's intrinsic dimensions or artwork.
const bannerIllustrations={
  application:['banner-application-figma.svg',18,22],
  interview:['banner-interview-conversation.svg',32,32],
  photo:['welcome-camera-figma.svg',103,89],
  video:['banner-video-figma.svg',47,30.0685],
  time:['banner-time-figma.svg',70,70],
  complete:['banner-complete-figma.svg',70,70]
};
function bannerTitleIcon(stage){
  const name=stage==='complete'?'complete':state.scenario==='delayed'||['outofarea','unknown'].includes(stage)?'time':stage==='interview'?'interview':stage==='media'?(state.role.includes('Videographer')?'video':'photo'):'application';
  const [src,width,height]=bannerIllustrations[name],scale=28/Math.max(width,height);
  return `<span class="banner-title-icon" aria-hidden="true"><span class="banner-title-art" style="width:${width*scale}px;height:${height*scale}px"><img src="${src}" alt="" style="transform:scale(${scale})"></span></span>`;
}
function stepState(key){if(key==='applied')return 'done';const track=visibleTrack(state.role),at=track.indexOf(state.stage),index=track.indexOf(key);return state.stage==='complete'?'done':at<0?'upcoming':index<at?'done':index===at?'current':'upcoming';}
function circle(key,index){const status=stepState(key),disc=status==='done'?'complete':status==='current'?'current':'disabled';return `<span class="step-circle" aria-hidden="true"><img class="step-disc" src="step-${disc}.svg" alt="">${status==='done'?'<img class="step-check" src="step-check.svg" alt="">':`<span class="step-number">${index+1}</span>`}</span>`;}
function renderSteps(){
  const track=visibleTrack(state.role);
  const desktop=track.map((key,index)=>`<li class="${stepState(key)}" aria-label="${esc(labelOf(key))}: ${stepState(key)==='done'?'complete':stepState(key)}" ${key===state.stage?'aria-current="step"':''}><span class="step-marker">${circle(key,index)}<span class="step-label">${esc(labelOf(key))}</span></span></li>`).join('');
  const mobile=track.map((key,index)=>`<li class="${stepState(key)}" ${key===state.stage?'aria-current="step"':''}><span class="mobile-step-row">${circle(key,index)}<span class="step-label">${esc(labelOf(key))}</span><span class="mobile-state">${stepState(key)==='done'?'Complete':stepState(key)==='current'?'Current':'Upcoming'}</span></span></li>`).join('');
  return `<ol class="steps desktop-steps" aria-label="Onboarding progress">${desktop}</ol><details class="mobile-steps"><summary><span class="mobile-steps-show">View all steps</span><span class="mobile-steps-hide">Hide steps</span></summary><ol class="mobile-step-list" aria-label="All onboarding steps">${mobile}</ol></details>`;
}
function reviewerNote(note){return note?`<section class="review-note" aria-label="Note from our team"><h4>Note from our team</h4><p>${esc(note)}</p></section>`:'';}
function renderTasks(){
  if(!['paperwork','portfolio'].includes(view.resolvedStage)||!view.tasks.length)return '';
  if(view.resolvedStage==='paperwork')return renderPaperwork({tasks:view.tasks,state,open:paperworkOverviewOpen,actionButton,preview:!!view.preview,history:!!view.history});
  return renderPortfolio({tasks:view.tasks,state,view,open:portfolioOverviewOpen,actionButton,reviewerNote});
}
function render(){
  const focused=document.activeElement;
  const focusedAction=focused?.dataset?.action;
  view=getView(state,selectedStage);$('role').value=state.role;
  const returning=!!view.returningDashboard;
  document.querySelector('.onboarding-welcome-copy p:first-child').textContent=terminalLabels[state.stage]?'Thank you for your interest in the Orion freelance network.':defaultWelcomeIntro;
  document.querySelector('.onboarding-welcome-copy p:last-child').textContent=welcomeStageMessages[state.stage]||'There are just a few more items we need to complete your application.';
  $('completion-timing').hidden=state.stage!=='complete';
  $('completed-days').value=state.completedDays||0;
  document.querySelector('.portal-grid').hidden=returning;
  returningDashboard.hidden=!returning;
  returningDashboard.innerHTML=returning?renderReturningDashboard({portraitOnly:state.role==='Portrait Photographer'}):'';
  document.querySelector('.welcome-row').hidden=!returning;
  document.querySelector('.welcome-row h1').textContent=returning?'Welcome Back Test!':'Welcome Test!';
  document.querySelector('.welcome-row p').hidden=returning;
  const skipLink=document.querySelector('.skip-link');
  skipLink.href=returning?'#returning-dashboard':'#onboarding';
  skipLink.textContent=returning?'Skip to dashboard':'Skip to onboarding';
  $('stage').innerHTML=[...getTrack(state.role),...Object.keys(terminalLabels)].map(key=>option(key,labelOf(key))).join('');$('stage').value=state.stage;
  const customScenario=state.demoModified&&state.stage!=='complete';
  $('scenario').innerHTML=scenariosFor(state.stage,state.role).map(x=>option(x.id,x.label)).join('')+(customScenario?option('custom','Your interaction · updated state'):'');$('scenario').value=customScenario?'custom':state.scenario;

  const track=visibleTrack(state.role),number=track.indexOf(state.stage)+1;
  const position=state.stage==='complete'?'':state.role==='No role yet'?'Your full journey is being confirmed':`Step ${number} of ${track.length}: <strong>${esc(labelOf(state.stage))}</strong>`;
  const trackerHeader=view.closed?'':`<div class="tracker-heading"><h2>Your onboarding</h2>${position?`<p>${position}</p>`:''}</div>${renderSteps()}`;
  const bannerHeading=view.closed?'h2':'h3';
  const mediaGuidance=view.resolvedStage==='media';
  const notice=view.notice?`<div class="notice${mediaGuidance?' notice-inline':''}">${mediaGuidance?icon('info',16):''}<span>${esc(view.notice)}</span></div>`:'';
  const reviewNote=reviewerNote(view.note);
  const taskOnlyStage=['paperwork','portfolio'].includes(view.resolvedStage);
  const hideBannerStatus=view.hideStatus||(['interview','media'].includes(view.resolvedStage)&&view.status==='Action required')||(view.resolvedStage==='interview'&&view.status==='Booked');
  const actionsBelow=['interview','media','complete'].includes(view.resolvedStage);
  const actionButtons=`<div class="action-buttons">${actionButton(view.primary)}${view.secondary?.action==='return_current'?'':actionButton(view.secondary,'secondary')}</div>`;
  const bannerDetails=actionsBelow?`${reviewNote}${actionButtons}${notice}`:`${reviewNote}${notice}${actionButtons}`;
  const bannerDescription=view.resolvedStage==='complete'?`<span class="banner-description-standard">${esc(view.description)}</span><span class="banner-description-illustrated">${state.availability?'Your availability is saved. Update it whenever your schedule changes.':'Welcome to the team. Set your availability for upcoming assignments.'}</span>`:esc(view.description);
  const actionCard=taskOnlyStage?'':`<div class="action-card ${view.statusTone} ${actionsBelow?'actions-below':''} ${view.primary||view.secondary&&view.secondary.action!=='return_current'?'has-actions':''}"><div class="action-copy">${hideBannerStatus?'':badge(view.status,view.statusTone)}<${bannerHeading} class="banner-title">${bannerTitleIcon(view.resolvedStage)}<span>${esc(view.title)}</span></${bannerHeading}><p>${bannerDescription}</p></div>${bannerDetails}</div>`;
  const preview=view.preview?`<div class="preview-notice"><div><p>Viewing <strong>${esc(labelOf(selectedStage))}</strong>. Your current step is ${esc(labelOf(state.stage))}.</p><button class="quiet demo-load" data-loadstage="${esc(selectedStage)}">Load this stage in the demo</button></div><button class="secondary" data-action="return_current">Return to current step</button></div>`:'';
  $('onboarding').classList.toggle('banner-only',!!view.closed);
  $('onboarding').classList.toggle('task-only',taskOnlyStage);
  $('onboarding').dataset.stage=view.resolvedStage;
  $('onboarding').setAttribute('aria-label',view.closed?'Application outcome':'Your onboarding');
  $('onboarding').innerHTML=returning?'':`${trackerHeader}${preview}${actionCard}${renderTasks()}`;
  const paperworkOverview=$('onboarding').querySelector('.simple-overview');
  if(paperworkOverview)paperworkOverview.addEventListener('toggle',()=>{if(paperworkOverview.isConnected)paperworkOverviewOpen=paperworkOverview.open;});
  const portfolioOverview=$('onboarding').querySelector('.portfolio-overview');
  if(portfolioOverview)portfolioOverview.addEventListener('toggle',()=>{if(portfolioOverview.isConnected)portfolioOverviewOpen=portfolioOverview.open;});
  persist();
  if(focused&&!focused.isConnected){const selector=focusedAction?`[data-action="${focusedAction}"]`:null;const replacement=selector?[...document.querySelectorAll(selector)].find(el=>el.getClientRects().length):null;(replacement||(returning?returningDashboard:$('onboarding'))).focus({preventScroll:true});}
}
function announce(message){$('announcement').textContent=message;}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,6500);announce(message);}
function changeStage(stage){state=createState(state.role,stage);selectedStage=state.stage;render();announce(`${labelOf(state.stage)} loaded in the demo.`);}
function openDialog(title,content,kicker='LOCAL WALKTHROUGH'){opener=document.activeElement;$('dialog-title').textContent=title;$('dialog-kicker').textContent=kicker;$('dialog-content').innerHTML=content;$('dialog').showModal();}
function closeDialog(){clearInterval(uploadTimer);$('dialog').close();const target=opener?.isConnected&&opener.getClientRects().length&&!opener.disabled?opener:view?.returningDashboard?returningDashboard:$('onboarding');target.focus({preventScroll:true});}
const demoNote='<p class="demo-note">Sample interaction only. No documents, personal details, bookings or messages are sent anywhere.</p>';
const modalButtons=(label,action)=>`<div class="dialog-actions"><button class="secondary" data-dismiss>Cancel</button><button class="primary" data-confirm="${esc(action)}">${esc(label)}</button></div>`;
const file=(title,detail)=>`<div class="sample-file">${icon('file',24)}<div><strong>${esc(title)}</strong><br><span>${esc(detail)}</span></div></div>`;
function receipt(title,detail){openDialog(title,`${demoNote}<div class="receipt"><strong>${esc(title)}</strong><p>${esc(detail)}</p><p>Reference: DEMO-2052 · Sample confirmation</p></div><div class="dialog-actions"><button class="primary" data-dismiss>Done</button></div>`,'SAVED CONFIRMATION');}
function openAction(action){
  // Existing destination pages are not recreated or relinked in this preview.
  if(['sign_nda','sign_rate','complete_w9','complete_deposit','submit_bio','submit_headshot','submit_images','view_portfolio',
    'submit_samples','submit_media','book_interview','record_interview','view_booking','sign_background'].includes(action))return;
  if(action==='save_availability'&&state.stage==='complete')return;
  if(action==='view_submission'&&state.stage==='interview')return;
  dialogAction=action;
  if(action==='return_current'){selectedStage=state.stage;render();return;}
  if(action==='design_notes'){openDialog('A closer fit with the Talent Portal',`<p>This version uses patterns verified in the Talent Portal screens, applied to the onboarding flow we have already reviewed.</p><ul class="design-list"><li><strong>Paperwork cards.</strong> White task rows, light borders, navy headings and blue text actions follow the portal’s Paperwork screens.</li><li><strong>Portal typography.</strong> Euclid Circular A with medium-weight headings and quieter supporting text.</li><li><strong>Blue actions and checks.</strong> Blue pill buttons and the check icon come from the Portfolio screen. Green and yellow treatments have been removed.</li><li><strong>Application progress.</strong> The selected Profile Onboarding screens supply blue completed circles, outlined numbered current steps and light gray disabled steps. Circles remain equally spaced above their labels, with the full list available on mobile.</li><li><strong>The same flow.</strong> Roles, scenarios, sequential paperwork, approved CTA links, profile and Helpful Resources are retained.</li></ul><p>Use Compare side by side to review this version against the previous proposal.</p><div class="dialog-actions"><button class="primary" data-dismiss>Back to the preview</button></div>`,'DESIGN COMPARISON');return;}
  if(['submit_samples','submit_media'].includes(action)){
    const video=state.role.includes('Videographer');
    openDialog(video?'Add your video footage':'Prepare your photo submission',`${demoNote}<p>${video?'Check that the review team can open every link. Add access instructions where needed.':'See the requirements before you start, and retain your existing samples when making requested changes.'}</p><div class="sample-box"><strong>Example requirements for this demo</strong><ul>${video?'<li>Two accessible footage links with descriptive titles.</li><li>Include ceremony and reception coverage.</li>':'<li>About 200 unedited photographs.</li><li>JPG or JPEG, up to 20 MB per file in this example.</li><li>Include indoor and evening coverage.</li>'}</ul></div><div id="sample-files">${file(video?'Ceremony and reception footage':'Wedding sample set',video?'2 sample links · access checked':'200 sample JPGs · 240 MB total')}</div><div id="upload-state" role="status" aria-live="polite"></div><div class="dialog-actions"><button class="secondary" data-dismiss>Cancel</button><button class="primary" data-upload="${action}">${video?'Submit sample links':'Upload sample set'}</button></div>${!video?'<button class="quiet small" data-interrupt-demo>Preview an interrupted upload</button>':''}`);return;
  }
  if(action==='book_interview'){
    openDialog('Choose an interview time',`${demoNote}<p>In the proposed flow, you continue to <strong>YouCanBookMe</strong>. Booking details return to your tracker after confirmation.</p><p class="small">The times below are example slots, shown in Central Time (Chicago). The live scheduler confirms the duration and your local timezone before booking.</p><div class="choice-group"><label class="choice"><input type="radio" name="slot" value="Wednesday, December 9 · 10:00 AM Central Time" checked> Wednesday, December 9 · 10:00 AM CT</label><label class="choice"><input type="radio" name="slot" value="Thursday, December 10 · 11:00 AM Central Time"> Thursday, December 10 · 11:00 AM CT</label></div>${modalButtons('Confirm sample booking',action)}`);return;
  }
  if(action==='record_interview'){openDialog('Prepare for your video interview',`${demoNote}<p>Your interview opens with <strong>Spark Hire</strong>. You will see the questions, expected duration and recording instructions before beginning.</p><ul><li>Choose a quiet, well-lit place.</li><li>Check your camera and microphone.</li><li>Keep examples of your recent work ready.</li></ul><div class="sample-box"><strong>Sample recording ready</strong><p>Continue to preview the confirmation that follows a successful submission.</p></div>${modalButtons('Submit sample recording',action)}`);return;}
  if(action==='save_availability'){const choices=state.availabilityChoices||['Weekends','Available for occasional travel'];openDialog('Set your availability',`${demoNote}<p>Choose your typical availability. You can update it later as your schedule changes.</p><div class="choice-group">${['Weekends','Weekdays','Available for occasional travel'].map(choice=>`<label class="choice"><input type="checkbox" name="availability" value="${esc(choice)}" ${choices.includes(choice)?'checked':''}> ${esc(choice)}</label>`).join('')}</div>${modalButtons('Save sample availability',action)}`);return;}
  if(action==='request_support'){openDialog('Get help with your next step',`${demoNote}<p>Your current step is included so you won’t need to explain your application from the beginning.</p><div class="sample-box"><strong>${esc(state.role)}</strong><p>${esc(labelOf(state.stage))} · ${esc(getView(state).status)}</p></div><label for="help-topic">What do you need help with?<select id="help-topic"><option>Finding or opening a task</option><option>Understanding a request</option><option>Checking on a review</option><option>Something else</option></select></label><p class="small">This prototype saves a sample request locally. The live version would send it to the agreed onboarding support channel.</p>${modalButtons('Save sample help request',action)}`);return;}
  if(action==='edit_profile'){openDialog('Complete your profile','<p>This opens the existing Profile page in the Talent Portal.</p><div class="sample-box"><strong>Profile page</strong></div><p class="demo-note">This local preview does not open or change your live profile.</p><div class="dialog-actions"><button class="primary" data-dismiss>Got it</button></div>','ACTION PREVIEW');return;}
  if(action==='open_blog'){openDialog('OPG Blog','<p>This opens the Orion Photo Group blog.</p><div class="dialog-actions"><button class="secondary" data-dismiss>Close</button><a class="primary" href="https://www.orionphotogroup.com/blogs/" target="_blank" rel="noopener">Open OPG Blog</a></div>','RESOURCE PREVIEW');return;}
  if(action==='view_booking'){receipt('Interview booking confirmed',`${state.appointment}. Meeting details stay with your confirmation.`);return;}
  if(action==='view_submission'){receipt(state.stage==='interview'?'Interview confirmation':'Submission received','Your sample submission is saved and available to the review team. We’ll notify you when there is an update.');return;}
  if(action==='resources'){openDialog('Resources for your next step',`<p>Guides are matched to your current application stage.</p>${getView(state).resources.map(r=>`<h3>${esc(r.title)}</h3><p>${esc(r.body)}</p>`).join('')||'<p>Contact the onboarding team for guidance about your application.</p>'}<div class="dialog-actions"><button class="primary" data-dismiss>Done</button></div>`,'ONBOARDING GUIDE');return;}
  if(action==='refresh_status'){completeAction(action);return;}
  receipt('Next step preview','This action is part of the proposed experience. Use the stage and scenario controls to explore its states.');
}
function completeAction(action,payload={}){
  const wasOpen=$('dialog').open;
  if(action==='book_interview')payload.appointment=document.querySelector('input[name=slot]:checked')?.value;
  if(action==='save_availability')payload.availabilityChoices=[...document.querySelectorAll('input[name=availability]:checked')].map(input=>input.value);
  if(action==='request_support')payload.helpTopic=$('help-topic')?.value;
  state=applyAction(state,action,payload);state.demoModified=true;selectedStage=state.stage;if(wasOpen)closeDialog();render();
  const messages={request_support:'Sample help request saved with your current step.',book_interview:'Sample interview booked. Your confirmation is now visible.',save_availability:'Sample availability saved.',submit_bio:'Sample bio saved.',submit_images:'Sample images saved.',submit_media:'Sample submission received. No repeat upload needed.',submit_samples:'Additional samples received. Your tracker now shows the review state.',record_interview:'Sample interview received. No need to record again.'};
  toast(messages[action]||'Sample task completed.');
}
function startUpload(action,resume=false){
  clearInterval(uploadTimer);if(!resume)uploadProgress=0;
  const region=$('upload-state');region.innerHTML=`<p>${resume?'Resuming':'Uploading'} sample files…</p><progress id="sample-progress" max="100" value="${uploadProgress}" aria-label="Sample upload progress" style="width:100%"></progress><p class="small" id="upload-count">${uploadProgress}% complete</p>`;
  const button=document.querySelector('[data-upload]');if(button)button.disabled=true;
  uploadTimer=setInterval(()=>{uploadProgress=Math.min(100,uploadProgress+25);if(!$('sample-progress')){clearInterval(uploadTimer);return;}$('sample-progress').value=uploadProgress;$('upload-count').textContent=`${uploadProgress}% complete`;if(uploadProgress===100){clearInterval(uploadTimer);completeAction(action);}},250);
}
$('role').addEventListener('change',()=>{const role=$('role').value;state=createState(role,getTrack(role).includes(state.stage)?state.stage:'review');selectedStage=state.stage;render();announce(`Showing ${role}.`);});
$('stage').addEventListener('change',()=>changeStage($('stage').value));
$('scenario').addEventListener('change',()=>{if($('scenario').value==='custom')return;state=createState(state.role,state.stage,$('scenario').value);selectedStage=state.stage;render();announce(`Scenario: ${$('scenario').selectedOptions[0].textContent}`);});
$('completed-days').addEventListener('change',()=>{const days=Number($('completed-days').value);if(!Number.isInteger(days)||days<0||days>3650){$('completed-days').value=state.completedDays||0;return;}state={...state,completedDays:days};selectedStage=state.stage;render();announce(days>7?'Returning-user dashboard shown.':`Onboarding completion shown for day ${days}.`);});
$('reset').addEventListener('click',()=>{paperworkOverviewOpen=portfolioOverviewOpen=false;state=createState();selectedStage=state.stage;render();toast('Returned to the Paperwork example.');});
$('hide-preview-controls').addEventListener('click',()=>setPreviewControlsHidden(true,{moveFocus:true}));
$('show-preview-controls').addEventListener('click',()=>setPreviewControlsHidden(false,{moveFocus:true}));
$('panel-background').addEventListener('change',()=>{setPanelBackground($('panel-background').value);announce(`${$('panel-background').selectedOptions[0].textContent} onboarding panels shown.`);});
document.addEventListener('click',event=>{
  if(event.target.closest('[data-close-overview]')){const overview=$('onboarding').querySelector('.simple-overview');if(overview){paperworkOverviewOpen=false;overview.open=false;overview.querySelector('summary').focus();}return;}
  document.querySelectorAll('.mobile-navigation[open],.portal-account-menu[open]').forEach(menu=>{const fromMenu=menu.contains(event.target);if(!fromMenu||event.target.closest('[data-action],[data-nav],[data-close-menu]')){menu.open=false;if(fromMenu)menu.querySelector('summary').focus({preventScroll:true});}});
  if(event.target.closest('[data-close-menu]')){document.querySelector('.mobile-menu-toggle').focus();return;}
  const dismiss=event.target.closest('[data-dismiss]');if(dismiss){closeDialog();return;}
  const load=event.target.closest('[data-loadstage]');if(load){changeStage(load.dataset.loadstage);return;}
  const resource=event.target.closest('[data-resource]');if(resource){const r=view.resources[Number(resource.dataset.resource)];openDialog(r.title,`<p>${esc(r.body)}</p><div class="dialog-actions"><button class="primary" data-dismiss>Done</button></div>`,'ONBOARDING GUIDE');return;}
  const nav=event.target.closest('[data-nav]');if(nav){const key=nav.dataset.nav;if(key==='home'||getTrack(state.role).includes(key)){selectedStage=key==='home'?state.stage:key;render();(view.returningDashboard?returningDashboard:$('onboarding')).scrollIntoView({behavior:'smooth',block:'start'});}else openDialog(state.role==='No role yet'?'Your onboarding path is being confirmed':'This step is not part of your onboarding',`<p>${state.role==='No role yet'?`We’ll show any required ${esc(labelOf(key).toLowerCase())} tasks once your role is confirmed. There is nothing to complete here yet.`:`Your ${esc(state.role)} journey does not require a separate ${esc(labelOf(key).toLowerCase())} step.`}</p><div class="dialog-actions"><button class="primary" data-dismiss>Done</button></div>`);return;}
  const confirm=event.target.closest('[data-confirm]');if(confirm){completeAction(confirm.dataset.confirm);return;}
  const upload=event.target.closest('[data-upload]');if(upload){startUpload(upload.dataset.upload);return;}
  if(event.target.closest('[data-interrupt-demo]')){clearInterval(uploadTimer);uploadProgress=Math.max(50,uploadProgress);$('upload-state').innerHTML=`<div class="notice"><strong>Connection interrupted at ${uploadProgress}% · sample scenario</strong><p>Your selection is saved. Resume from where you left off without selecting files again.</p><button class="secondary" data-resume>Resume sample upload</button></div>`;const b=document.querySelector('[data-upload]');if(b)b.disabled=true;return;}
  if(event.target.closest('[data-resume]')){startUpload(dialogAction,true);return;}
  const action=event.target.closest('[data-action]');if(action){if(action.matches('a[href]'))return;if($('dialog').open)closeDialog();openAction(action.dataset.action);}
});
$('close-dialog').addEventListener('click',closeDialog);
$('dialog').addEventListener('cancel',event=>{event.preventDefault();closeDialog();});
$('dialog').addEventListener('click',event=>{if(event.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeDialog();}});
document.addEventListener('keydown',event=>{if(event.key==='Escape')document.querySelectorAll('.mobile-navigation[open],.portal-account-menu[open]').forEach(menu=>{menu.open=false;menu.querySelector('summary').focus();});});
render();
