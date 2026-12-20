const directions=['macOS → Windows','Windows → macOS']
const practiceFiles=[
 {id:1,parent:0,name:'Test folder',dir:true},
 {id:2,parent:1,name:'Project notes.txt',size:5632},
 {id:3,parent:1,name:'Budget.xlsx',size:34528},
 {id:4,parent:1,name:'Receipt.pdf',size:710485},
 {id:5,parent:0,name:'Documents',dir:true},
 {id:6,parent:5,name:'Insurance summary.pdf',size:2317534},
 {id:7,parent:5,name:'Records',dir:true},
 {id:8,parent:7,name:'Annual statement.pdf',size:1563276},
 {id:9,parent:0,name:'Home inventory.xlsx',size:192834},
 {id:10,parent:0,name:'Travel receipts.zip',size:9500352}
]
function routeGraphic(direction){
 const [from,to]=direction.split(' → ')
 return `<div class="route"><div class="od-field"><span class="symbol">${icon('laptop')}</span><b>${from}</b><small>Original device</small></div>${icon('arrow-right')}<div class="od-field"><span class="symbol gold">${icon('monitor')}</span><b>${to}</b><small>New device</small></div></div>`
}
function checks(lines){
 return `<div class="checks">${lines.map(t=>`<div class="row od-row">${icon('circle-check')}<span>${esc(t)}</span></div>`).join('')}</div>`
}
Object.assign(actions,{
 recover(){
   openSession=false
   resetList()
   draft={direction:vault?.direction===directions[0]?directions[1]:directions[0]}
   actions.chooseSource()
 },
 chooseSource(){
   panel('Recover vault',`<p>Start with a complete copy of the encrypted folder and your offline recovery key.</p>
   ${select('Recovery direction','direction',directions,draft.direction)}
   <div id="devices">${routeGraphic(draft.direction)}</div>
   ${vault?`<div class="note od-row">${icon('folder-lock')}<span>Current encrypted folder · ${esc(vault.provider)}</span></div>`:select('Example encrypted folder','source',providers.map(p=>p+' / Sample vault'),draft.source)}
   <small>Only the encrypted folder transfers. Local settings stay on the original computer.</small>
   ${next('locate','Open encrypted folder')}`,vault?'lock':'home','Step 1 of 3')
   $('#direction').onchange=e=>{draft.direction=e.target.value;$('#devices').innerHTML=routeGraphic(draft.direction);paint()}
 },
 locate(){
   draft.direction=$('#direction').value
   draft.source=$('#source')?.value
   if(vault&&blocked()){
     popup('Folder unavailable',`<p>${vault.status==='Online-only files'?'Download every encrypted file to the replacement computer before trying again.':'Resolve the competing copies in your cloud client before making changes.'}</p>${next('readyFolder','Simulate resolved folder')}`)
     return
   }
   actions.recoveryKey()
 },
 readyFolder(){draft.resolved=true;actions.recoveryKey()},
 recoveryKey(){
   panel('Verify recovery key',`<p>Enter the key saved when the vault was created. A passphrase from another computer won’t work here.</p>
   ${field('Recovery key','recoveryInput')}
   ${!vault||vault.key===demoKey?`<div class="note od-field"><small>Practice key</small><strong>${demoKey}</strong></div>${btn('fillDemo','Use practice key','key-round')}`:'<small>Use the key you saved during setup. Awastu cannot retrieve it for you.</small>'}
   ${next('authenticate','Verify key and folder')}`,'chooseSource','Step 2 of 3')
 },
 fillDemo(){ $('#recoveryInput').value=demoKey;$('#recoveryInput').focus();$('.error').textContent='' },
 authenticate(){
   if($('#recoveryInput').value.trim().toUpperCase()!==(vault?.key||demoKey))return fail('The key does not match this folder. Check each group and try again.','recoveryInput')
   run('Verifying key and folder',()=>panel('Set a new passphrase',`
   <div class="note od-row">${icon('shield-check')}Recovery key and vault manifest verified</div>
   <p>Choose a passphrase for this ${draft.direction.split(' → ')[1]} computer. Your recovery key stays the same.</p>
   ${passFields()}
   <label class="od-row"><input type="checkbox" id="writer">I’ve stopped editing this vault on the original computer.</label>
   ${next('enroll','Finish recovery')}`,'recoveryKey','Step 3 of 3'),true)
 },
 enroll(){
   const pass=password()
   if(!pass)return
   if(!$('#writer').checked)return fail('Confirm that only the replacement computer will edit this vault.','writer')
   const source=vault||{name:sample,key:demoKey,provider:draft.source.split(' / ')[0],files:practiceFiles.map(f=>({...f})),status:statuses[0]}
   const direction=draft.direction
   enter({...source,pass,direction,tested:false,status:draft.resolved?statuses[0]:source.status,log:['Recovery completed · '+direction,'Encrypted folder verified']})
   popup('Vault recovered',`${routeGraphic(direction)}<p>Try a sample restore on the new computer before you make changes.</p>${next('test','Restore test folder')}${btn('close','Go to dashboard')}`)
 },
 test(){
   if(blocked())return actions.sync()
   const platform=vault.direction?.split(' → ')[1]
   const target=platform==='Windows'?'Documents\\Awastu Test':platform==='macOS'?'~/Documents/Awastu Test':'Documents / Awastu Test'
   popup('Restore test folder',`<p>This practice run uses three sample files. No files will be written to your computer.</p>
     <div class="note od-field"><small>Local destination</small><strong>${target}</strong></div>
     ${practiceFiles.slice(1,4).map(f=>`<div class="od-row">${icon('file-text')}<span class="od-fill">${f.name}</span><small>${bytes(f.size)}</small></div>`).join('')}
     ${next('practice','Restore and compare')}`)
 },
 practice(){
   run('Comparing restored files',()=>{
     vault.tested=true
     log('Sample restore completed · 3 of 3 matched')
     redraw()
     popup('Sample restore complete',`<div class="note"><strong>3 of 3 files matched</strong><br>Simulated comparison with the original folder</div>
       ${checks(['All relative paths matched','All SHA-256 checksums matched','No missing or extra files'])}
       ${next('browse','Open My Vault')}${btn('close','Done')}`)
   })
 }
})
