/* CSE370 Campus Lost & Found — frontend only.
 * This file displays the nine features and sends requests to separate PHP files.
 * Database rules are always checked again by PHP; hiding a button is not security.
 */
'use strict';
const app = document.querySelector('#app');
const state = {user: null, csrf: '', renderNumber: 0};
const categories = ['Book', 'Electronics', 'Accessory', 'Stationery', 'Clothing', 'Other'];
const locations = ['Library', 'Computer lab', 'Cafeteria', 'Sports field', 'Classroom', 'Other'];
let noticeTimer;

// Important: escape database text before placing it in HTML (prevents script injection).
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const e = escapeHTML;
function notify(message, error = false) {
  const node = document.querySelector('#notice');
  clearTimeout(noticeTimer);node.textContent = message;node.hidden = false;node.className = error ? 'error' : '';
  noticeTimer = setTimeout(() => {node.hidden = true;}, 6500);
}
async function api(file, params = {}, body = null) {
  const url = new URL(`backend/${file}.php`, location.href.split('#')[0]);
  Object.entries(params).forEach(([key,value]) => {if(value !== '' && value != null) url.searchParams.set(key,value);});
  let response;
  try {response = await fetch(url, {method: body ? 'POST' : 'GET',credentials: 'same-origin',
    headers: body ? {'Content-Type':'application/json','X-CSRF-Token':state.csrf} : {},
    body: body ? JSON.stringify(body) : null});}
  catch {throw new Error('Cannot reach the website. Start Apache and MySQL in XAMPP and open the localhost address.');}
  let data;
  try {data = await response.json();} catch {throw new Error('PHP is not responding correctly. Open this website through XAMPP, not by double-clicking index.html.');}
  if (!response.ok) {
    if (response.status === 401 && state.user) {state.user=null;location.hash='login';}
    throw new Error(data.error || 'The request could not be completed.');
  }
  return data;
}
function routeInfo() {
  const [page = '', search = ''] = location.hash.slice(1).split('?');
  return {page:page || (state.user?.role==='admin'?'overview':'browse'), params:new URLSearchParams(search)};
}
function go(hash) {if(location.hash.slice(1)===hash)render();else location.hash=hash;}
const link = (label,hash,style='primary') => `<a class="button ${style}" href="#${e(hash)}">${e(label)}</a>`;
const button = (label,style='primary',attrs='') => `<button class="button ${style}" ${attrs}>${e(label)}</button>`;
function tag(label) {
  const color = ['FOUND','OPEN','APPROVED','FULFILLED','Eligible'].includes(label)?'positive':
    ['LOST','PENDING','Blocked'].includes(label)?'warning':label==='REJECTED'?'danger':'';
  return `<span class="tag ${color}">${e(label.replaceAll('_',' '))}</span>`;
}
const heading = (title,subtitle='') => `<div class="page-heading"><h1>${e(title)}</h1>${subtitle?`<p>${e(subtitle)}</p>`:''}</div>`;
const notice = (title,body,tone='') => `<div class="notice ${tone}"><strong>${e(title)}</strong><p>${e(body)}</p></div>`;
const metric = (label,value,foot='') => `<div class="metric"><span class="label">${e(label)}</span><strong class="value">${e(value)}</strong><span class="foot">${e(foot)}</span></div>`;
const fact = (label,value,wide=false) => `<div class="fact ${wide?'wide':''}"><dt>${e(label)}</dt><dd>${e(value || 'Not supplied')}</dd></div>`;
const empty = (title,body,action='') => `<div class="empty"><h2>${e(title)}</h2><p>${e(body)}</p>${action}</div>`;
function field(label,name,value='',type='text',required=true,max=255,help='') {
  return `<label class="field"><span>${e(label)}${required?' *':''}</span><input name="${e(name)}" type="${e(type)}" value="${e(value)}" ${required?'required':''} maxlength="${max}" ${type==='password'?'minlength="8" autocomplete="current-password"':''}>${help?`<span class="help">${e(help)}</span>`:''}</label>`;
}
const textarea = (label,name,value='',help='',required=true,max=5000) => `<label class="field"><span>${e(label)}${required?' *':''}</span>${help?`<span class="help">${e(help)}</span>`:''}<textarea name="${e(name)}" ${required?'required':''} maxlength="${max}" rows="4">${e(value)}</textarea></label>`;
function select(label,name,options,value='',any='') {
  const values=[...new Set([...options,...(value&&!options.includes(value)?[value]:[])])];
  return `<label class="field"><span>${e(label)}${any?'':' *'}</span><select name="${e(name)}" ${any?'':'required'}>${any?`<option value="">${e(any)}</option>`:''}${values.map(v=>`<option ${v===value?'selected':''} value="${e(v)}">${e(v)}</option>`).join('')}</select></label>`;
}
function table(headers,rows) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const errorSlot = '<div class="form-error" role="alert"></div>';
function date(value, includeTime=false) {
  if (!value) return 'Not recorded';
  return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',day:'2-digit',month:'short',year:'numeric',...(includeTime?{hour:'2-digit',minute:'2-digit'}:{})}).format(new Date(value.replace(' ','T')+'Z'));
}
function localInput(value) {
  const time=value?new Date(value.replace(' ','T')+'Z'):new Date();
  // Fixed campus offset; all form labels identify campus time explicitly.
  return new Date(time.getTime()+6*60*60*1000).toISOString().slice(0,16);
}
const campusToday = () => localInput().slice(0,10);
function age(timestamp) {
  const days = Math.floor((Date.now()-new Date(timestamp.replace(' ','T')+'Z'))/86400000);
  return days===0?'reported today':`reported ${days} day${days===1?'':'s'} ago`;
}

function shell(page) {
  const admin=state.user.role==='admin';
  const studentLinks=[['browse','Browse items'],['report','Report an item'],['reports','My reports'],['claims','My claims'],['rewards','Contributions'],['statistics','Statistics']];
  const adminLinks=[['overview','Overview'],['verification','Claim verification'],['donations','Donation handling'],['activity','Activity history'],['browse','Browse reports'],['statistics','Statistics']];
  const active=({detail:'browse',edit:'reports',close:'reports',matches:'browse',claim:'claims',review:'verification',handover:'verification',donate:'donations'})[page]||page;
  app.innerHTML=`<header class="app-header"><div class="row"><a class="brand" href="#${admin?'overview':'browse'}">Campus Lost &amp; Found</a>${tag(admin?'Admin workspace':'Student community')}</div><div class="account"><span>${e(state.user.full_name)}</span>${button('Sign out','subtle','type="button" data-action="logout"')}</div></header><div class="workspace"><aside class="sidebar"><div><p class="nav-label">${admin?'ADMINISTRATION':'YOUR CAMPUS'}</p><nav class="nav" aria-label="Main navigation">${(admin?adminLinks:studentLinks).map(([hash,label])=>`<a href="#${hash}" class="${active===hash?'active':''}" ${active===hash?'aria-current="page"':''}>${label}</a>`).join('')}</nav></div><div class="sidebar-note"><strong>${admin?'Every handover counts.':'Help it find its way home.'}</strong>${admin?'Verify ownership before recording a return.':'Describe what you found. Someone may be looking for it.'}</div></aside><main class="main" id="main-content" aria-busy="true"><p class="muted">Loading…</p></main></div>`;
}
function authPage(register=false) {
  app.innerHTML=`<main id="main-content" class="auth-layout"><section class="welcome"><a href="#login" class="brand">Campus Lost &amp; Found</a><h1>A little help can bring something important home.</h1><p>Report what you lost. Describe what you found. Let your campus help with the rest.</p>${notice('Descriptions are all you need.','Clear written details and admin-verified claims make the return process simple.')}</section><section class="auth-side"><form class="auth-form" id="auth-form" data-register="${register}">${heading(register?'Join your campus community':'Welcome back',register?'Create a student account to report and recover items.':'Sign in with your campus account to continue.')}${errorSlot}${register?field('Full name','full_name','', 'text',true,100)+field('Student number','student_no','','text',true,30):''}${field('Email address','email','','email',true,150)}${field('Password','password','','password',true,72)}${button(register?'Create student account':'Sign in','primary full','type="submit"')}<p class="small muted">${register?'Already registered? <a href="#login">Sign in</a>':'New to the project? <a href="#register">Create a student account</a>'}</p>${!register?`<details><summary>Demo accounts for your lab presentation</summary><div class="demo-accounts"><p>Password for all demo accounts: <strong>Campus123!</strong></p>${[['Ayan Finder / Student','ayan@campus.test'],['Rafi Owner / Student','rafi@campus.test'],['Nila Student / Student','nila@campus.test'],['Campus Admin','admin@campus.test']].map(([name,email])=>button(name,'subtle',`type="button" data-demo-email="${email}"`)).join('')}</div></details>`:''}</form></section></main>`;
}

// FEATURES 03 + 04: shared item cards show written descriptions, never pictures.
function itemCard(item) {
  return `<a class="item-card" href="#detail?id=${item.report_id}">${tag(item.report_type)}<h3>${e(item.item_name)}</h3><p>${e(item.description.length>150?item.description.slice(0,147)+'…':item.description)}</p><p class="meta">${e(item.campus_location)} / ${e(age(item.submitted_at))}</p><span class="card-link">${item.match_score!=null?`${item.match_score} / possible match · `:''}View item details</span></a>`;
}
async function browsePage(params) {
  // FEATURE 04: search keyword + type/category/location/color/submission dates.
  const filters=Object.fromEntries(params);
  const data=await api('reports',filters);
  const type=params.get('type')||'';
  const tabs=[['','All reports'],['LOST','Lost'],['FOUND','Found']].map(([value,label])=>{
    const next=new URLSearchParams(params);next.set('type',value);return `<a href="#browse?${e(next.toString())}" class="${type===value?'active':''}">${label}</a>`;
  }).join('');
  return `${heading('Lost something on campus?','Search written reports and help someone recover what matters.')}<form id="search-form" class="panel stack"><div class="search-top">${field('Search item names or descriptions','q',params.get('q')||'','search',false,150)}${button('Search reports','primary','type="submit"')}</div><div class="filters">${select('Category','category',categories,params.get('category')||'','All categories')}${select('Campus location','campus_location',locations,params.get('campus_location')||'','All locations')}${field('Color','color',params.get('color')||'','text',false,40)}${field('Reported from','from',params.get('from')||'','date',false)}${field('Reported to','to',params.get('to')||'','date',false)}</div><input type="hidden" name="type" value="${e(type)}">${errorSlot}</form><div class="row between"><div class="tabs">${tabs}</div>${params.size?link('Clear filters','browse','subtle'):''}</div><div class="row between"><h2>Recent campus reports</h2><span class="result-count">${data.reports.length} open report${data.reports.length===1?'':'s'}</span></div>${data.reports.length?`<div class="cards">${data.reports.map(itemCard).join('')}</div>`:empty('No reports found','Try fewer filters or a different item description.')}`;
}

// FEATURE 01 + FEATURE 02: one form for lost/found creation and own-report editing.
async function reportFormPage(params,editing=false) {
  let item=null;
  if(editing){item=(await api('reports',{id:params.get('id')})).report;if(Number(item.reporter_id)!==Number(state.user.user_id))throw new Error('You may only edit your own reports.');if(item.status!=='OPEN')throw new Error('Only open reports can be edited.');}
  const type=item?.report_type||params.get('type')||'FOUND',found=type==='FOUND';
  const tabs=editing?'':`<div class="tabs">${[['LOST','I lost an item'],['FOUND','I found an item']].map(([value,label])=>`<a href="#report?type=${value}" class="${value===type?'active':''}">${label}</a>`).join('')}</div>`;
  return `${heading(editing?'Keep your report accurate.':'Tell your campus what happened.',editing?'Update your description. Your original submission time stays the same.':'Choose lost or found, then add a clear written description.')}<div class="split"><form id="report-form" class="panel stack" data-edit="${editing}">${tabs}${errorSlot}<p class="required-note">Fields marked * are required. Times use campus time (Asia/Dhaka).</p><input type="hidden" name="report_id" value="${item?.report_id||''}"><input type="hidden" name="report_type" value="${type}">${field('Item name','item_name',item?.item_name||'','text',true,100)}${textarea('Description','description',item?.description||'','Describe the item clearly. Keep private ownership details for verification.')}
    <div class="two-fields">${select('Category','category',categories,item?.category||'Book')}${select('Campus location','campus_location',locations,item?.campus_location||'Library')}</div><div class="two-fields">${field('Color','color',item?.color||'','text',false,40)}${field('Brand','brand',item?.brand||'','text',false,60)}</div>${field(found?'When did you find it? (campus time)':'When did you last see it? (campus time)','event_at',localInput(item?.event_at),'datetime-local',true)}${found?field('Where is the item being kept?','custody_note',item?.custody_note||'','text',false,255):''}<div class="row">${button(editing?'Save changes':'Publish report','primary','type="submit"')}${link('Cancel','reports','neutral')}${editing?link('Close this report',`close?id=${item.report_id}`,'subtle'):''}</div></form><aside class="panel soft stack"><h2>A good description helps.</h2><p class="muted">Include the item’s type, appearance and location. Pictures are not required.</p><p>Keep unique ownership clues private so an admin can verify the real owner.</p><p class="small muted">The original submission time starts the 14-day reward and donation period.</p></aside></div>`;
}
async function ownReportsPage() {
  // FEATURE 02: list, edit and close only the signed-in student's reports.
  const {reports}=await api('reports',{mine:1});
  return `${heading('Your reports, in one place.','View, edit and close the reports you submitted.')}<div class="row between"><h2>My reports</h2>${link('New report','report')}</div>${reports.length?table(['Item','Type','Submitted','Status','Actions'],reports.map(item=>[e(item.item_name),tag(item.report_type),e(date(item.submitted_at)),tag(item.status),`<div class="actions">${link('View',`detail?id=${item.report_id}`,'subtle')}${item.status==='OPEN'?link('Edit',`edit?id=${item.report_id}`,'subtle')+link('Close',`close?id=${item.report_id}`,'subtle'):''}${item.report_type==='LOST'&&item.status==='OPEN'?link('Find matches',`matches?id=${item.report_id}`,'subtle'):''}</div>`])):empty('No reports yet','Report a lost or found item to get started.',link('Report an item','report'))}`;
}
async function detailPage(params) {
  // FEATURE 03: all public written facts, with a link into ownership claiming.
  const {report:r}=await api('reports',{id:params.get('id')});
  const own=Number(r.reporter_id)===Number(state.user.user_id);
  return `${link('Back to reports','browse','subtle')}<div class="split"><article class="panel stack"><div class="row">${tag(r.report_type)}${tag(r.status)}</div><h1 class="detail-title">${e(r.item_name)}</h1><p class="detail-description">${e(r.description)}</p><dl class="facts">${fact('Category',r.category)}${fact('Color',r.color)}${fact('Brand',r.brand)}${fact('Campus location',r.campus_location)}${fact(r.report_type==='FOUND'?'Found on':'Last seen on',date(r.event_at,true))}${fact('Report submitted',date(r.submitted_at,true))}${fact('Reported by',r.reporter_name)}${r.report_type==='FOUND'?fact('Current custody',r.custody_note):''}</dl></article><aside class="panel soft stack"><h2>${own?'Your campus report':r.report_type==='FOUND'?'Does this belong to you?':'Have information about this item?'}</h2><p class="muted">${own?'You can manage this report from My reports.':r.report_type==='FOUND'?'Submit identifying details that only the owner would know. An admin will review them before handover.':'If you found this item, publish a found report so the owner can inspect it.'}</p>${state.user.role==='student'?(own?link('Go to My reports','reports'):r.status==='OPEN'&&r.report_type==='FOUND'?link('Submit ownership claim',`claim?id=${r.report_id}`):r.status==='OPEN'?link('Report a found item','report?type=FOUND'):''):''}${r.status!=='OPEN'?notice('This report is resolved or closed','New ownership claims are not accepted.'):''}<p class="small muted">A matching description alone does not confirm ownership.</p></aside></div>`;
}
async function closePage(params) {
  const {report}=await api('reports',{id:params.get('id')});
  if(Number(report.reporter_id)!==Number(state.user.user_id))throw new Error('You may only close your own reports.');
  return `${heading('Close this report?','Review the change before making your report inactive.')}<form id="close-form" class="panel stack" data-id="${report.report_id}">${errorSlot}<h2>${e(report.item_name)}</h2><p>Closing removes this report from active searches. Your report and linked history remain available.</p><div class="row">${button('Close report','primary','type="submit"')}${link('Keep report open',`edit?id=${report.report_id}`,'neutral')}</div></form>`;
}
async function matchesPage(params) {
  // FEATURE 04: visible scoring rules explain why a result is suggested.
  const data=await api('reports',{match_id:params.get('id')});
  return `${heading('Find the details that match.',`Possible found-item matches for your “${data.source.item_name}” report.`)}${notice('A suggestion is not proof of ownership','Score: same category 40 + location 20 + color 20 + a shared item-name word 20. An admin must still verify the owner.')}<div class="row">${link('Back to My reports','reports','neutral')}</div>${data.reports.length?`<div class="cards">${data.reports.map(itemCard).join('')}</div>`:empty('No possible matches yet','Check again after more found items are reported.')}`;
}

// FEATURE 07: private evidence submission, own status and retained decision history.
async function claimFormPage(params) {
  const {report}=await api('reports',{id:params.get('id')});
  if(report.report_type!=='FOUND'||report.status!=='OPEN')throw new Error('Select an open found item.');
  return `${heading('Help us verify this is yours.','Your evidence is private and is reviewed by an admin.')}<div class="split"><form id="claim-form" class="panel stack" data-id="${report.report_id}">${errorSlot}${textarea('Written ownership evidence','ownership_evidence','','Use identifying details that are not already in the public report.')}${notice('What happens next','An admin checks your evidence. Approval is required before you collect the item.')}<div class="row">${button('Submit claim','primary','type="submit"')}${link('Cancel',`detail?id=${report.report_id}`,'neutral')}</div></form><aside class="panel stack">${tag('FOUND')}<h2>${e(report.item_name)}</h2><p class="muted">${e(report.campus_location)} / reported by ${e(report.reporter_name)}</p></aside></div>`;
}
function reviewHistory(reviews) {
  return reviews.length?`<div class="stack"><h3>Review history</h3>${reviews.map(r=>`<div class="review-entry"><div class="row">${tag(r.decision==='APPROVE'?'APPROVED':'REJECTED')}<span class="small muted">${e(r.admin_name)} / ${e(date(r.reviewed_at,true))}</span></div><p>${e(r.review_note)}</p></div>`).join('')}</div>`:'<p class="muted">No admin decision recorded yet.</p>';
}
async function claimsPage(admin=false) {
  const {claims}=await api('claims');
  return `${heading(admin?'Ownership verification queue':'Track your ownership claims.',admin?'Review evidence, keep a reason, then record the actual owner handover.':'See which claims are waiting for review and which have been completed.')}${claims.length?table(['Item','Claimant','Submitted','Status','Next step'],claims.map(c=>[e(c.item_name),e(c.claimant_name),e(date(c.submitted_at)),tag(c.status),link(admin?(c.status==='APPROVED'?'Record handover':'View claim'):'View status',`${admin&&c.status==='APPROVED'?'handover':'review'}?id=${c.claim_id}`,'subtle')])):empty('No claims yet',admin?'Student ownership claims will appear here.':'Open a found report to submit ownership evidence.',admin?'':link('Browse items','browse'))}`;
}
async function reviewPage(params,handover=false) {
  const {claims}=await api('claims',{id:params.get('id')});const c=claims[0];if(!c)throw new Error('Claim not found.');
  const admin=state.user.role==='admin';
  if(handover&&(!admin||c.status!=='APPROVED'))throw new Error('An approved claim is required before handover.');
  const within=Date.now()<=new Date(c.report_submitted_at.replace(' ','T')+'Z').getTime()+14*86400000;
  let controls;
  if(handover)controls=`<form class="panel stack" id="handover-form" data-id="${c.claim_id}"><h2>Record actual collection</h2>${errorSlot}${field('Handover location','handover_location','Campus admin desk','text',true,100)}${textarea('Receipt note','receipt_note','','Optional note about the completed collection.',false,2000)}<label class="check"><input type="checkbox" required name="collected"><span>I confirm the verified owner has physically received this item.</span></label>${button('Confirm completed handover','primary full','type="submit"')}${link('Back to claim',`review?id=${c.claim_id}`,'neutral')}</form>`;
  else if(admin&&c.status==='PENDING')controls=`<form class="panel stack" id="review-form" data-id="${c.claim_id}"><h2>Admin decision</h2>${errorSlot}${textarea('Review reason','review_note','','Record what you checked and why.',true,2000)}${button('Approve claim','primary full','type="submit" name="decision" value="APPROVE"')}${button('Reject claim','neutral full','type="submit" name="decision" value="REJECT"')}<p class="small muted">Only one claim may be approved for an item. Approval alone does not complete a return.</p></form>`;
  else controls=`<aside class="panel soft stack"><h2>${c.status==='APPROVED'?'Ready for collection':'Claim status'}</h2>${tag(c.status)}<p>${e(({PENDING:'An admin will review your identifying details.',APPROVED:'Your claim is approved. Arrange collection at the campus admin desk.',REJECTED:'The admin reason is retained in the review history.',FULFILLED:'The item was handed to its verified owner.'})[c.status])}</p>${admin&&c.status==='APPROVED'?link('Record owner handover',`handover?id=${c.claim_id}`):''}${c.handover_id?`<p class="small">${e(date(c.handed_over_at,true))}<br>${e(c.handover_location)}</p>`:''}</aside>`;
  return `${heading(handover?'Record the actual collection.':admin?'Check the details before deciding.':'Your ownership claim',handover?'Complete this step only when the verified owner receives the item.':'The claim and every recorded review remain available.')}<div class="split"><article class="panel stack">${tag(c.status)}<h2>${e(c.item_name)}</h2><dl class="facts">${fact('Claimant',c.claimant_name)}${fact('Finder / report submitter',c.finder_name)}${fact('Ownership evidence',c.ownership_evidence,true)}${fact('Public report description',c.description,true)}${fact('Original report submission',date(c.report_submitted_at,true),true)}</dl>${handover?notice('Finder reward',`${c.finder_name} ${within?'qualifies for 10 points if the handover is completed before the deadline.':'earns 0 points because more than 14 days have elapsed.'} The claimant does not receive this reward.`):''}${reviewHistory(c.reviews)}</article>${controls}</div>`;
}

async function rewardsPage() {
  // FEATURE 05: backend supplies real derived scores; the browser never awards points.
  const data=await api('summary',{view:'rewards'});
  const rewarded=data.returns.filter(r=>Number(r.points)===10).length;
  return `${heading('Small actions. Real returns.','Your contribution score recognises completed returns of items you reported.')}<div class="reward-summary">${metric('Your contribution score',data.total,'From verified returns')}${metric('Rewarded returns',rewarded,'10 points for each eligible return')}${notice('10 points for a timely return','The admin-confirmed handover must occur within 14 days of your found report’s original submission, including the deadline.')}</div>${data.returns.length?table(['Found item you reported','Owner handover','Points','Reason'],data.returns.map(r=>[e(r.item_name),e(date(r.handed_over_at,true)),`<span class="score">${Number(r.points)===10?'+10':'0'}</span>`,Number(r.points)===10?'Returned within 14 days':'Returned after the deadline'])):empty('No completed returns yet','Your score updates when an admin records an eligible return.')}${notice('Only completed returns earn points','An approved claim without collection, a late return or a donation earns 0 points. Each found report can earn the reward once.')}`;
}
async function statisticsPage(params) {
  // FEATURE 06: summaries use raw SELECT, COUNT and GROUP BY in summary.php.
  const to=params.get('to')||campusToday();const from=params.get('from')||to.slice(0,8)+'01';
  const data=await api('summary',{view:'statistics',from,to});
  const summary=(key,title)=>`<section class="stack"><h2>${title}</h2>${data.groups[key].length?table([title,'Reports'],data.groups[key].map(r=>[e(r.label),e(r.count)])):empty('No reports','No matching records in this period.')}</section>`;
  return `${heading('What is happening around campus?','A summary of reporting and completed returns for the selected period.')}<form id="statistics-form" class="row">${field('From','from',from,'date',true)}${field('To','to',to,'date',true)}${button('Apply period','primary','type="submit"')}${errorSlot}</form><div class="metrics">${metric('Lost reports',data.counts.lost_reports,'Submitted in this period')}${metric('Found reports',data.counts.found_reports,'Submitted in this period')}${metric('Completed returns',data.counts.completed_returns,'Handovers in this period')}${metric('Donations',data.counts.donations,'Completed in this period')}</div><div class="columns">${summary('category','Item category')}${summary('campus_location','Campus location')}</div>${summary('status','Report status')}`;
}

async function overviewPage() {
  // FEATURE 09: live counts and attention links into FEATURE 07 and FEATURE 08.
  const [{counts:c},{claims}]=await Promise.all([api('summary',{view:'dashboard'}),api('claims')]);
  const pending=claims.filter(x=>x.status==='PENDING');
  return `${heading('Keep campus returns moving.','Review ownership claims and handle unclaimed items with a clear record.')}<div class="metrics">${metric('Total reports',c.total_reports,`${c.lost_reports} lost / ${c.found_reports} found`)}${metric('Pending claims',c.pending_claims,'Need verification')}${metric('Completed returns',c.completed_returns,'Recorded handovers')}${metric('Donation candidates',c.donation_candidates,'Ready for admin review')}</div><div class="split"><section class="panel stack"><h2>Claims needing attention</h2>${pending.length?pending.slice(0,5).map(item=>`<div class="row between queue-item"><div><h3>${e(item.item_name)}</h3><p class="small muted">Claim by ${e(item.claimant_name)}</p></div>${link('Review claim',`review?id=${item.claim_id}`,'neutral')}</div>`).join(''):'<p class="muted">No pending ownership claims.</p>'}${link('Open verification queue','verification','subtle')}</section><aside class="panel soft stack"><h2>Give unclaimed items a recorded next step.</h2><p>Only items older than 14 days with no pending or approved claims may be donated.</p>${link('Review donations','donations')}<p class="small muted">${e(c.completed_donations)} completed donations / ${e(c.total_reward_points)} total reward points</p></aside></div>${link('Open activity history','activity','subtle')}`;
}
async function donationsPage() {
  // FEATURE 08: blocked and eligible cases are visible; history is never erased.
  const data=await api('admin');
  return `${heading('Give unclaimed items a recorded next step.','Review eligible items and resolve ownership claims before donation.')}${notice('The 14-day rule','Donation review starts only after more than 14 days from original report submission. Pending and approved claims block donation.','warning')}<h2>Old unclaimed found reports</h2>${data.candidates.length?table(['Item','Age from submission','Ownership claims','Donation status','Action'],data.candidates.map(r=>[e(r.item_name),e(age(r.submitted_at).replace('reported ','')),Number(r.active_claims)>0?`${e(r.active_claims)} pending / approved`:'No active claims',tag(Number(r.active_claims)>0?'Blocked':'Eligible'),link(Number(r.active_claims)>0?'Review claims':'Review donation',Number(r.active_claims)>0?'verification':`donate?id=${r.report_id}`,'subtle')])):empty('No old unclaimed items','New reports and completed outcomes are excluded.')}<h2>Completed donation history</h2>${data.donations.length?table(['Item','Recipient','Donated at','Admin','Note'],data.donations.map(d=>[e(d.item_name),e(d.recipient),e(date(d.donated_at,true)),e(d.admin_name),e(d.note)])):'<p class="muted">No completed donations yet.</p>'}`;
}
async function donatePage(params) {
  const [{report:r},{candidates}]=await Promise.all([api('reports',{id:params.get('id')}),api('admin')]);
  const candidate=candidates.find(c=>Number(c.report_id)===Number(r.report_id));
  if(!candidate||Number(candidate.active_claims)>0)throw new Error('This report is not currently eligible for donation.');
  return `${heading('Review eligibility, then confirm availability.','A listing alone does not complete a donation.')}<div class="split"><article class="panel stack">${tag('Eligible')}<h2>${e(r.item_name)}</h2><p class="muted">${e(r.description)}</p><dl class="facts">${fact('Report submitted',date(r.submitted_at,true),true)}${fact('14-day deadline',date(candidate.deadline,true),true)}${fact('Ownership claims','No pending or approved claims',true)}${fact('Current custody',r.custody_note,true)}</dl>${notice('Eligibility does not complete a donation','Confirm the item is physically available, then record the actual recipient.','warning')}</article><form id="donation-form" class="panel stack" data-id="${r.report_id}">${errorSlot}${field('Donation recipient','recipient','','text',true,150)}${textarea('Donation note','note','','Record the completed handoff.',true,2000)}<label class="check"><input type="checkbox" name="available" required id="availability"><span>I confirm the item is physically available and is being handed to this recipient.</span></label>${button('Record completed donation','primary full','type="submit" id="donation-submit" disabled')}${link('Cancel','donations','neutral')}<p class="small muted">Donation earns 0 contribution points.</p></form></div>`;
}
async function activityPage() {
  // FEATURE 09: readable actor / action / time / detail audit trail.
  const {activities}=await api('admin',{view:'activity'});
  return `${heading('See who did what, and when.','The 200 most recent reporting, claim, handover, reward and donation actions.')}${activities.length?table(['Actor','Action','Time','Details'],activities.map(a=>[e(a.actor),e(a.action.replaceAll('_',' ')),e(date(a.occurred_at,true)),`<div class="activity-detail">${e(a.details)}</div>`])):empty('No recorded activity','Important actions will appear here as the website is used.')}`;
}

// Navigation: each page requests real records; refreshing never resets the database.
async function render() {
  const version=++state.renderNumber;const {page,params}=routeInfo();
  if(!state.user){authPage(page==='register');document.title='Sign in · Campus Lost & Found';return;}
  if(page==='login'||page==='register'){go(state.user.role==='admin'?'overview':'browse');return;}
  shell(page);const main=document.querySelector('#main-content');
  const adminPages=['overview','verification','handover','donations','donate','activity'];
  const studentPages=['report','reports','edit','close','claim','claims','rewards','matches'];
  try {
    if(adminPages.includes(page)&&state.user.role!=='admin')throw new Error('This page is for admins.');
    if(studentPages.includes(page)&&state.user.role!=='student')throw new Error('This page is for student accounts.');
    let html;
    switch(page){
      case 'browse':html=await browsePage(params);break;
      case 'report':html=await reportFormPage(params);break;
      case 'edit':html=await reportFormPage(params,true);break;
      case 'reports':html=await ownReportsPage();break;
      case 'detail':html=await detailPage(params);break;
      case 'close':html=await closePage(params);break;
      case 'matches':html=await matchesPage(params);break;
      case 'claim':html=await claimFormPage(params);break;
      case 'claims':html=await claimsPage();break;
      case 'review':html=await reviewPage(params);break;
      case 'handover':html=await reviewPage(params,true);break;
      case 'verification':html=await claimsPage(true);break;
      case 'rewards':html=await rewardsPage();break;
      case 'statistics':html=await statisticsPage(params);break;
      case 'overview':html=await overviewPage();break;
      case 'donations':html=await donationsPage();break;
      case 'donate':html=await donatePage(params);break;
      case 'activity':html=await activityPage();break;
      default:html=empty('Page not found','Choose a page from the navigation.');
    }
    if(version!==state.renderNumber)return;
    main.innerHTML=html;document.title=`${main.querySelector('h1')?.textContent||'Campus'} · Lost & Found`;
  }catch(error){if(version===state.renderNumber)main.innerHTML=notice('Unable to open this page',error.message,'error');}
  finally{if(version===state.renderNumber){main.setAttribute('aria-busy','false');window.scrollTo(0,0);}}
}

// Form submissions stay here; all SQL and permission checks stay in PHP.
document.addEventListener('submit',async event=>{
  const form=event.target;if(!(form instanceof HTMLFormElement))return;event.preventDefault();
  if(!form.reportValidity())return;
  const data=Object.fromEntries(new FormData(form));const error=form.querySelector('.form-error');if(error)error.textContent='';
  const submits=[...form.querySelectorAll('[type="submit"]')];const decision=event.submitter?.value;
  submits.forEach(b=>b.disabled=true);
  try{
    let response;
    switch(form.id){
      case 'auth-form':
        response=await api('auth',{}, {...data,action:form.dataset.register==='true'?'register':'login'});
        state.user=response.user;state.csrf=response.csrf;notify(response.message);go(state.user.role==='admin'?'overview':'browse');break;
      case 'search-form':if(data.from&&data.to&&data.from>data.to)throw new Error('The start date must come before the end date.');go('browse?'+new URLSearchParams(data));break;
      case 'report-form':response=await api('reports',{}, {...data,action:form.dataset.edit==='true'?'edit':'create'});notify(response.message);go('reports');break;
      case 'close-form':response=await api('reports',{}, {action:'close',report_id:form.dataset.id});notify(response.message);go('reports');break;
      case 'claim-form':response=await api('claims',{}, {...data,found_report_id:form.dataset.id});notify(response.message);go('claims');break;
      case 'review-form':response=await api('admin',{}, {...data,action:'review',decision,claim_id:form.dataset.id});notify(response.message);go(decision==='APPROVE'?`handover?id=${form.dataset.id}`:'verification');break;
      case 'handover-form':response=await api('admin',{}, {...data,collected:form.elements.collected.checked,action:'handover',claim_id:form.dataset.id});notify(response.message);go('overview');break;
      case 'donation-form':response=await api('admin',{}, {...data,action:'donate',available:form.elements.available.checked,found_report_id:form.dataset.id});notify(response.message);go('donations');break;
      case 'statistics-form':if(data.from>data.to)throw new Error('The start date must come before the end date.');go('statistics?'+new URLSearchParams(data));break;
    }
  }catch(problem){if(error)error.textContent=problem.message;else notify(problem.message,true);}
  finally{submits.forEach(b=>{if(b.isConnected)b.disabled=b.id==='donation-submit'&&!form.elements.available.checked;});}
});
document.addEventListener('change',event=>{if(event.target.id==='availability')document.querySelector('#donation-submit').disabled=!event.target.checked;});
document.addEventListener('click',async event=>{
  if(event.target.closest('a.skip-link')){event.preventDefault();const main=document.querySelector('#main-content');main.setAttribute('tabindex','-1');main.focus();return;}
  const target=event.target.closest('button');if(!target)return;
  if(target.dataset.demoEmail){const form=document.querySelector('#auth-form');form.elements.email.value=target.dataset.demoEmail;form.elements.password.value='Campus123!';form.querySelector('[type="submit"]').focus();}
  if(target.dataset.action==='logout'){
    target.disabled=true;
    try{await api('auth',{}, {action:'logout'});state.user=null;const session=await api('auth');state.csrf=session.csrf;go('login');notify('Signed out.');}catch(error){target.disabled=false;notify(error.message,true);}
  }
});
window.addEventListener('hashchange',render);
async function start(){
  try{const session=await api('auth');state.user=session.user;state.csrf=session.csrf;await render();}
  catch(error){app.innerHTML=`<main class="connection-help stack" id="main-content">${heading('Open the website through XAMPP',error.message)}<p>Start Apache and MySQL, import the two database files, and open <strong>http://localhost/campus-lost-found/</strong>.</p><p class="small muted">Database settings are in backend/config.php. Setup instructions are in README.md.</p></main>`;}
}
start();
