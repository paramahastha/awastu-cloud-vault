let folder=0,chosen=new Set(),query='',serial=100,pending=[],dest='',page=0
const safe=n=>n&&n.length<=120&&!/[<>:"/\\|?*\x00-\x1f]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)
const resetList=()=>{folder=page=0;chosen.clear();query='';pending=[]}
const statuses=['Available locally','Offline','Online-only files','Conflicting manifests']
const blocked=()=>statuses.indexOf(vault.status)>1
const files=()=>vault.files,find=id=>files().find(f=>f.id==id)
const bytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'
const log=msg=>vault.log.unshift(msg)
const nav=[['dashboard','Dashboard','layout-dashboard'],['browse','My Vault','folder'],['security','Security','shield-check']]
function desk(s,title,body,extra=''){
activeView=s;render(`<div class="desk"><nav><small class="od-truncate">${esc(vault.name)}</small>${nav.map(([a,t,i])=>btn(a,t,i,a===s?'active':'')).join('')}${btn('lock','Lock vault','lock-keyhole','')}<small>Sample data only</small></nav><main class="stack"><div class="od-cluster between"><h1>${title}</h1>${extra}</div>${body}</main></div>`)
}
function health(){return `<div class="note ${blocked()?'gold':''} od-cluster between"><span class="od-row">${icon(blocked()?'triangle-alert':'hard-drive')}${vault.status}${blocked()?' · Writes paused':''}</span>${btn('sync','Sync details','cloud','line')}</div>`}
function redraw(){actions[activeView]()}
function run(title,done,authenticating=false){
let n=0;popup(title,`<progress aria-label="${title}" max="100" value="0"></progress><p id="percent">0%</p>${btn('close','Cancel')}`)
timer=setInterval(()=>{n+=5;$('progress').value=n;$('#percent').textContent=n+'%';if(n===100){clearInterval(timer);modal.close();if(openSession||authenticating)done()}},95)
}
function complete(msg){log(msg);redraw();popup('Completed',`<p>${esc(msg)}</p>${next('close','Done')}`)}
const disabled=()=>blocked()?'disabled':''
Object.assign(actions,{
dashboard(){let list=files().filter(f=>!f.dir)
desk('dashboard','Dashboard',`<p>${esc(vault.name)} · ${vault.provider}</p>${health()}<div class="pair"><div class="box stack"><h2 class="od-row">${icon('shield-check')}Local protection</h2><div class="od-stat"><span class="stat">${list.length}</span><small>Encrypted files</small></div>${btn('verifyAll','Verify vault','list-checks','line',list.length?'':'disabled')}</div><div class="box stack"><h2 class="od-row">${icon('database')}Vault storage</h2><div class="od-stat"><span class="stat">${bytes(list.reduce((a,f)=>a+f.size,0))}</span><small>File content before encryption</small></div>${btn('browse','Open My Vault','folder')}</div></div>${vault.tested?'':`<div class="box od-cluster between"><div class="od-field"><b>Check your recovery setup</b><small>Practice with a sample folder.</small></div>${btn('offer','Try restore','rotate-ccw')}</div>`}<div class="box"><h2>Recent activity</h2>${vault.log.slice(0,6).map(x=>`<div class="row od-row">${icon('circle-check')}${esc(x)}</div>`).join('')}</div>`,btn('importRoot','Import files','plus','primary',disabled()))},
sync(){popup('Cloud availability',`<p>Awastu encrypts locally. ${vault.provider==='Local folder'?'This folder has no cloud client.':vault.provider+' handles uploads. Remote copies are unconfirmed.'}</p>${select('Example folder condition','condition',statuses,vault.status)}<div class="note">Offline files can still be used. For online-only files, download the full folder. For conflicts, stop other writers and resolve the manifest in your cloud client first.</div>${next('syncSet','Apply condition')}`)},
syncSet(){vault.status=$('#condition').value;log('Folder condition updated');redraw()},
security(){desk('security','Security & settings',`<div class="box stack"><h2>Local access</h2>${select('Lock after inactivity','idle',['1 minute','5 minutes','10 minutes','15 minutes'],idle+' minute'+(idle===1?'':'s'))}<p>Lock manually before leaving this computer. The browser prototype cannot detect operating system locks.</p>${btn('change','Change passphrase','key-round')}</div><div class="box stack"><h2>Recovery</h2><p>Keep your recovery key separate from the encrypted folder. The key cannot replace missing files. Only one computer should make changes at a time.</p>${btn('replacement','Recover on another computer','laptop')}${btn('offer','Restore a test folder','rotate-ccw')}</div><div class="box od-row between">Appearance${btn('theme','Switch theme','sun-moon')}</div>`);$('#idle').onchange=e=>idle=parseInt(e.target.value)},
change(){popup('Change passphrase',field('Current passphrase','old','password')+passFields()+next('savePass','Save passphrase'))},
savePass(){if($('#old').value!==vault.pass)return fail('Current passphrase does not match.','old');let p=password();if(p){vault.pass=p;complete('Local passphrase changed')}},
replacement(){openSession=false;resetList();actions.recover()},
browse(){let path=[],p=find(folder);while(p){path.unshift(p);p=find(p.parent)}
desk('browse','My Vault',`${health()}<div class="od-cluster">${btn('folder:0','My Vault','folder','crumb')}${path.map(f=>icon('chevron-right')+btn('folder:'+f.id,esc(f.name),'','crumb')).join('')}</div>${field('Search this folder','query','search',query)}<div id="list" class="box"></div><div class="drop" id="drop">Drop files here to simulate an import<br><small>Only names and sizes are used. Originals remain outside the vault.</small></div>`,btn('import','Import files','plus','primary',disabled()))
$('#query').oninput=e=>{query=e.target.value;page=0;chosen.clear();rows()}
const zone=$('#drop');zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};zone.ondragleave=()=>zone.classList.remove('over');zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');if(!blocked())prepare([...e.dataTransfer.files])};rows()},
folder(id){folder=+id;page=0;chosen.clear();query='';actions.browse()},
prev(){page--;rows()},more(){page++;rows()},
info(id){let f=find(id);popup(f.name,`<p>${bytes(total(f))} · Local vault</p>${btn('solo:'+id,'Restore','download')}${btn('rename:'+id,'Rename','pencil','line',disabled())}`)},
solo(id){chosen=new Set([+id]);rows();actions.restore()},
rename(id){if(blocked())return;const f=find(id);popup('Rename entry',field('Name','newName','text',f.name)+next('renamed:'+id,'Rename'))},
renamed(id){const f=find(id),n=$('#newName').value.trim();if(!safe(n)||files().some(x=>x!==f&&x.parent===f.parent&&x.name.toLowerCase()===n.toLowerCase()))return fail('Choose a valid, unique name.','newName');f.name=n;query='';complete('Entry renamed')},
importRoot(){resetList();actions.browse();actions.import()},
import(){if(blocked())return;popup('Import copies',`<p>Try the sample folder or choose files to simulate an import. Do not select sensitive files.</p>${btn('example','Use sample folder','folder-plus','primary')}<label class="od-field">Choose sample files<input type="file" id="pick" multiple></label><small>Your originals stay unprotected and may already sync to the cloud.</small>`);$('#pick').onchange=e=>prepare([...e.target.files])},
example(){const root=++serial;pending=[{id:root,parent:folder,name:'Test folder',dir:true},...['Project notes.txt','Budget.xlsx','Receipt.pdf'].map((name,i)=>({id:++serial,parent:root,name,size:[5632,34528,710485][i]}))];review()},
commit(){if(blocked())return;run('Encrypting and verifying',()=>{files().push(...pending);pending=[];query='';chosen.clear();complete('Import verified · originals unchanged')})},
verifyAll(){chosen.clear();actions.verify()},
verify(){let count=selection().length;if(blocked())return actions.sync();if(!count)return popup('Nothing to verify','Select a folder containing files.');run('Checking integrity',()=>complete('Integrity checked for '+count+' file(s)'))},
restore(){if(blocked())return actions.sync();if(!selection().length)return popup('Empty folder','No files to restore.');destination('restoreNow',selection().length)},
restoreNow(){let n=selection().length;dest=$('#dest').value;if(dest.includes('synced')&&!$('#accept').checked)return fail('Confirm that you understand the sync risk.');if(dest.includes('Existing')||new Set(selection().map(f=>f.name.toLowerCase())).size<n)return popup('Filename conflict',`<p>A file with this name already exists. Keep both copies by adding a number to restored filenames.</p>${next('copy','Keep both')}${btn('restore','Choose another folder')}`);actions.copy()},
copy(){run('Restoring and verifying',()=>complete('Restored '+selection().length+' file(s) to '+dest+' · simulation'))}
})
function destination(action,n){popup('Restore '+n+' file(s)',`${select('Example destination','dest',['Local documents','Existing folder','OneDrive (synced)'],dest)}<p>Restored copies are unencrypted. A synced destination may upload plaintext.</p><label class="od-row"><input type="checkbox" id="accept">I understand the risk of syncing restored files.</label>${next(action,'Restore copies')}`)}
function prepare(data){pending=data.map(f=>({id:++serial,name:f.name,size:f.size,parent:folder}));if(pending.length)review()}
function review(){let names=new Set(files().filter(f=>f.parent===folder).map(f=>f.name.toLowerCase()));for(let f of pending.filter(f=>f.parent===folder)){if(!safe(f.name))return popup('Unsupported name','Rename the file before importing.');let base=f.name,k=1;while(names.has(f.name.toLowerCase()))f.name=base+' ('+(k++)+')';names.add(f.name.toLowerCase())}
popup('Review import',`<p>${pending.filter(f=>!f.dir).length} files · ${bytes(pending.reduce((a,f)=>a+(f.size||0),0))}</p><small>${pending.slice(0,6).map(f=>esc(f.name)).join(' · ')}${pending.length>6?' …':''}</small><div class="note">Duplicate names get a number. This simulation leaves originals unchanged.</div>${next('commit','Import copies')}`)}
function total(f){return f.dir?files().filter(x=>x.parent===f.id).reduce((a,x)=>a+total(x),0):f.size}
function selection(){return files().filter(f=>{if(f.dir)return false;if(!chosen.size)return true;while(f){if(chosen.has(f.id))return true;f=find(f.parent)}return false})}
function rows(){
let items=files().filter(f=>f.parent===folder&&f.name.toLowerCase().includes(query.trim().toLowerCase())),n=chosen.size
$('#list').innerHTML=`<div class="od-cluster"><b class="od-fill">${n?n+' selected':items.length+' items'}</b>${n===1?btn('rename:'+ [...chosen][0],'Rename','pencil','line',disabled()):''}${btn('verify',n?'Verify':'Verify vault','shield-check','line',items.length?'':'disabled')}${btn('restore','Restore','download','line',n?'':'disabled')}</div>`+(items.length?items.slice(page*40,page*40+40).map(f=>`<div class="row od-row"><input type="checkbox" aria-label="Select ${esc(f.name)}" value="${f.id}" ${chosen.has(f.id)?'checked':''}><button class="od-fill" data-a="${f.dir?'folder':'info'}:${f.id}"><span class="symbol od-fixed ${f.dir?'gold':''}">${icon(f.dir?'folder':'file-text')}</span><span class="od-truncate">${esc(f.name)}</span></button><small>${bytes(total(f))}</small>${btn('info:'+f.id,'','ellipsis','round','aria-label="Item details"')}</div>`).join(''):`<p class="row">${query?'No matches. Try another name.':'This folder is empty. Import files to get started.'}</p>`)+`<div class="od-cluster">${page?btn('prev','Previous'):''}${items.length>(page+1)*40?btn('more','Next'):''}</div>`
$('#list').onchange=e=>{let id=+e.target.value;if(e.target.checked)chosen.add(id);else chosen.delete(id);rows();$('#list input[value="'+id+'"]')?.focus()};paint()
}

