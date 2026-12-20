const $=s=>document.querySelector(s), app=$('#app'),modal=$('#modal'),welcome=app.innerHTML,head=$('header').outerHTML
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=n=>n?`<i data-lucide="${n}" class="od-icon"></i>`:''
const btn=(a,t,i='',c='line',attr='')=>`<button class="${c}" data-a="${esc(a)}" ${attr}>${icon(i)}${t}</button>`
const next=(a,t)=>btn(a,t,'arrow-right','primary','data-next')
const field=(t,id,type='text',v='')=>`<label class="od-field">${t}<input autocomplete="off" id="${id}" type="${type}" value="${esc(v)}"></label>`
const select=(t,id,opts,v)=>`<label class="od-field">${t}<select id="${id}">${opts.map(o=>`<option ${o===v?'selected':''}>${o}</option>`).join('')}</select></label>`
const error='<div class="error" role="alert"></div>',fail=(msg,id)=>{(modal.open?modal:app).querySelector('.error').textContent=msg;if(id)$('#'+id)?.focus()}
const actions={},providers=['OneDrive','Google Drive','Dropbox','Local folder'],demoKey='AWST-74KD-P9MX-3QNL',sample='Sample vault'
let vault, draft={},openSession=false,activeView='home',idle=5,last=Date.now(),timer,trigger
function paint(){const b=$('[data-a=theme]');b.innerHTML=icon(document.body.classList.contains('dark')?'sun':'moon');window.lucide?.createIcons({attrs:{class:'od-icon'}})}
function render(body){modal.close();modal.innerHTML='';app.innerHTML=head+body;paint();$('h1')?.setAttribute('tabindex','-1');$('h1')?.focus();window.scrollTo(0,0)}
function popup(title,body){if(!modal.open)trigger=document.activeElement;modal.innerHTML=`<div class="stack"><div class="od-row between"><h2>${esc(title)}</h2>${btn('close','','x','round','aria-label="Close"')}</div>${body}${error}</div>`;if(!modal.open)modal.showModal();paint();modal.querySelector('input,select,[data-next]')?.focus()}
modal.oncancel=e=>{e.preventDefault();actions.close()}
function panel(title,body,back='home',step=''){render(`<main class="panel stack"><div class="od-row between">${btn(back,'Back','arrow-left','crumb')}<small>${step}</small></div><h1>${title}</h1>${body}${error}</main><footer>${icon('shield-check')}Interactive prototype · Use sample data only</footer>`)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b){let [a,id]=b.dataset.a.split(':');actions[a]?.(id,b)}})
document.addEventListener('keydown',e=>{last=Date.now();if(e.key==='Enter'&&e.target.matches('input:not([type=checkbox])'))(modal.open?modal:app).querySelector('[data-next]')?.click()})
for(const ev of ['pointerdown','pointermove','wheel'])document.addEventListener(ev,()=>last=Date.now())
setInterval(()=>{if(openSession&&Date.now()-last>=idle*60000)actions.lock()},1000)
document.addEventListener('visibilitychange',()=>{if(openSession&&Date.now()-last>=idle*60000)actions.lock()})
const passFields=()=>field('Local passphrase','pass','password')+field('Confirm passphrase','again','password')+'<small>Use at least 8 characters. Enter a sample passphrase only.</small>'
function password(){let p=$('#pass').value;if(p.length<8)return fail('Use at least 8 characters.','pass');if(p!==$('#again').value)return fail('Passphrases do not match. Enter the same value twice.','again');return p}
function enter(v){vault=v;openSession=true;last=Date.now();draft={};resetList();actions.dashboard()}
Object.assign(actions,{
theme(){document.body.classList.toggle('dark');paint()},
close(){clearInterval(timer);modal.close();if(trigger?.isConnected)trigger.focus();else $('h1')?.focus()},
help(){popup('Using Awastu',`<p>Create a vault to try setup, or choose Recover vault and use the example key to explore an existing folder.</p><div class="note">This prototype simulates file protection and cloud activity in memory. Reloading clears your changes. Never enter real credentials.</div><p>Use Tab to navigate, Enter to continue and Escape to dismiss dialogs.</p>`)},
home(){openSession=false;draft={};app.innerHTML=welcome;paint();if(vault){$('.welcome').insertAdjacentHTML('beforeend',btn('lock','Unlock current vault','lock','crumb'));paint()}},
create(){draft={name:'Personal Vault',provider:providers[0]};actions.location()},
location(){panel('Create vault',`<p>Choose where to keep the encrypted folder. Your existing cloud app handles uploads.</p>${field('Vault name','name','text',draft.name)}${select('Folder location','provider',providers,draft.provider)}<small>Example locations only. Original files stay where they are.</small>${next('details','Continue')}`,'home','Step 1 of 4')},
details(){let name=$('#name').value.trim();if(!safe(name))return fail('Enter a valid folder name without path separators.','name');Object.assign(draft,{name,provider:$('#provider').value});actions.passphrase()},
passphrase(){panel('Set a passphrase',`<p>Use this to unlock ${esc(draft.name)} on this computer.</p>${passFields()}${next('saveKey','Continue')}`,'location','Step 2 of 4')},
saveKey(){let p=password();if(!p)return;draft.pass=p;draft.key='AWST-'+Array.from({length:3},()=>Math.random().toString(36).slice(2,6).toUpperCase()).join('-');actions.keyPage()},
keyPage(){panel('Save your recovery key',`<p>Keep this sample key offline, separate from your vault. Without it and a working device, access is lost.</p><code>${draft.key}</code><small>Write it down or select the text to copy it. You’ll enter it on the next screen.</small>${next('confirm','I saved my key')}`,'passphrase','Step 3 of 4')},
confirm(){panel('Confirm recovery key',`${field('Saved recovery key','key')}${next('finish','Create vault')}`,'keyPage','Step 4 of 4')},
finish(){if($('#key').value.trim().toUpperCase()!==draft.key)return fail('Key does not match. Go back to check the saved key.','key');enter({...draft,files:[],status:'Available locally',log:['Vault created'],tested:false});actions.offer()},
offer(){popup('Try a sample restore',`<p>Practice restoring a test folder before importing your own files. This takes a few seconds.</p>${next('test','Restore test folder')}${btn('close','Maybe later')}`)},
lock(){clearInterval(timer);openSession=false;resetList();draft={};trigger=null;modal.innerHTML='';panel('Vault locked',`<p>Unlock with this computer’s local passphrase.</p>${field('Passphrase','unlock','password')}${next('unlock','Unlock vault')}${btn('recover','Recover vault','key-round')}`)},
unlock(){if($('#unlock').value!==vault.pass)return fail('Incorrect passphrase. Try again or use your recovery key.','unlock');enter(vault)}
})

