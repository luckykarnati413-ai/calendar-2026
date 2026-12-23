'use strict';
const $=id=>document.getElementById(id), app=$('app'), modal=$('modal')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const uid=()=>crypto.randomUUID(), pad=n=>String(n).padStart(2,'0')
const date=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-'), today=()=>date(new Date()), at=s=>new Date(s+'T12:00'), shift=(s,n)=>{let d=at(s);d.setDate(d.getDate()+n);return date(d)}
const diff=(a,b)=>Math.round((at(a)-at(b))/86400000), fmt=(d,opt={weekday:'short',day:'numeric',month:'short'})=>at(d).toLocaleDateString('en-GB',opt)
const clock=()=>new Date().toTimeString().slice(0,5), year=()=>new Date().getFullYear(), last=()=>year()+50
const vault='lifeos.v1', enc=new TextEncoder(), random=n=>crypto.getRandomValues(new Uint8Array(n)), base=a=>Array.from(new Uint8Array(a)), bytes=a=>new Uint8Array(a)
let db,key,salt,queue=Promise.resolve(),page='Dashboard',day=today(),view='Month',filter='',topic='All',quiet=false,activity=Date.now(),holidays={},busy=false,locked=false
const screens=['Dashboard','Calendar','Tasks','Habits','Goals','Focus','Journal','Life calendar','Analytics','News','Settings']
const icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4','M3 3h18v18H3z M7 12l3 3 7-7','M3 12h4l3-8 4 16 3-8h4','M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l9-9 M17 3v4h4','M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M10 2h4 M12 14V9','M4 3h16v18H4z M8 3v18 M11 8h6 M11 12h5','M12 21C-7 9 7 0 12 7 17 0 31 9 12 21Z','M4 20V10 M11 20V4 M18 20V7','M4 4h14v16H4z M18 8h3v12h-3 M7 8h8 M7 12h8 M7 16h4','M12 3v18 M3 12h18 M5 5l14 14 M5 19L19 5 M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0']
const icon=i=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>`
const logo='<div class="logo"><i class="mark"></i>LifeOS</div>'
function art(tall=false){
 const h=tall?600:200,y=h-64
 return `<svg viewBox="0 0 ${tall?460:1100} ${h}" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x2=".9" y2="1"><stop stop-color="#101e31"/><stop offset=".56" stop-color="#1d494f"/><stop offset="1" stop-color="#8ad4bb"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#sky)"/><g transform="translate(${tall?-640:0} ${y-136})"><circle cx="973" cy="90" r="68" fill="#ffe1a4" opacity=".1"/><circle cx="973" cy="90" r="45" fill="#fce5b6"/><path fill="#498583" d="M510 200L764 76 827 109 873 86 973 143 1100 60V200Z"/><path fill="#266367" d="M440 200L714 115 795 147 916 82 988 134 1100 95V200Z"/><path fill="#153f4a" d="M480 200L710 143 790 176 905 135 966 154 1100 110V200Z"/><path fill="#102934" d="M520 200L728 172 900 193 1100 137V200Z"/>${Array.from({length:41},(_,i)=>`<path fill="#102934" transform="translate(${1100-i*5} ${139+i*1.4}) scale(${.3+(i*13%9)/10})" d="M0 0l-7 0 4-9h-3l6-18 6 18H3L7 0Z"/>`).join('')}<path d="M842 44q6-3 10 2 4-6 11-5 M871 29q5-2 8 2 3-5 8-4" fill="none" stroke="#b3dacf" stroke-width="2"/></g></svg>`
}
const btn=(a,label,c='')=>`<button type="button" data-a="${esc(a)}" class="${c}">${label}</button>`
const field=(name,label,val='',type='text',attrs='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(val)}" ${attrs}></label>`
const check=(n,l,v)=>`<label><input type="checkbox" name="${n}" ${v?'checked':''}> ${l}</label>`
const select=(n,l,opts,v)=>`<label>${l}<select name="${n}">${opts.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`
const area=(n,l,v)=>`<label>${l}<textarea name="${n}">${esc(v)}</textarea></label>`
const row=(a,b)=>`<div class="row">${a}${b}</div>`, card=(t,body,actions='')=>`<section class="card">${row('<h2>'+t+'</h2>',actions)}${body}</section>`
const blank=s=>`<div class="empty">${s}</div>`, bar=n=>`<div class="bar"><i style="width:${Math.min(n,100)}%"></i></div>`
function notice(s){let n=document.createElement('div');n.textContent=s;$('alerts').append(n);setTimeout(()=>n.remove(),6000)}
function dialog(title,body,submit,action='Save'){
 modal.innerHTML=`${row('<h2>'+title+'</h2>',btn('close','✕','tiny'))}<form>${body}${submit?'<button class="primary">'+action+'</button>':''}</form>`
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();if(submit)submit(Object.fromEntries(new FormData(e.target)))}
 if(!modal.open)modal.showModal()
}
async function derive(p,s){
 const raw=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(s),iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function decrypt(obj,p){
 const k=await derive(p,obj.salt)
 const d=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(obj.iv)},k,typeof obj.data==='string'?Uint8Array.from(atob(obj.data),c=>c.charCodeAt(0)):bytes(obj.data))))
 if(!Array.isArray(d.items))throw Error()
 return [k,d]
}
function save(){
 const plain=enc.encode(JSON.stringify(db)),iv=random(12),k=key,s=salt
 queue=queue.catch(()=>{}).then(async()=>{
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,plain)
 localStorage.setItem(vault,JSON.stringify({salt:s,iv:base(iv),data:btoa(Array.from(new Uint8Array(data),b=>String.fromCharCode(b)).join(''))}))
 scheduleCloud()
 }).catch(e=>{alert('Save failed. Check browser storage before leaving.');throw e})
 return queue
}
function initial(){
 const items=JSON.parse(localStorage.cal2026_events||'[]').map(x=>({...x,kind:'Event',date:date(new Date(x.year||2026,x.month,x.day)),repeat:'Once'}))
 for(const x of JSON.parse(localStorage.calendar_tasks_v1||'[]'))items.push({...x,kind:'Task',repeat:x.daily?'Daily':'Once',reminder:!!x.time})
 return {items,logs:[],sent:{},marks:[],theme:'Dark',region:'IN',timeout:15,horizon:90,topics:topics.slice(),watch:indices.slice(),widgets:widgets.slice(),duration:25}
}
// Only the Firebase web client identifier is bundled. No privileged credentials.
const firebaseWebKey='AIzaSyBJKouLqOhnA8fROlMJmE7FifVW5b5hOsY'
let account=null
async function authRequest(method,body){
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:'+method+'?key='+firebaseWebKey,{
  method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',
  redirect:'error',referrerPolicy:'no-referrer',body:JSON.stringify(body)
 })
 const result=await response.json()
 if(!response.ok)throw new Error(result.error?.message||'AUTH_ERROR')
 return result
}
function accountCard(){
 const linked=db.identity
 const status=account?'Signed in as '+esc(account.email):linked?'Linked to '+esc(linked.email)+' · Local session':'Local session'
 const controls=account?btn('account-out','Sign out and lock'):btn('account-in','Sign in')
 return card('Firebase account','<p>'+status+'</p><small>Sign in to connect encrypted sync. Your local vault also works offline.</small><br><div class="stack">'+controls+(!linked?btn('account-new','Create account'):'')+(account&&linked?btn('account-unlink','Unlink device'):'')+'</div>')
}
function accountDialog(mode,email='',message=''){
 const signup=mode==='new',reset=mode==='reset',verify=mode==='verify'
 const title=signup?'Create account':reset?'Reset account password':verify?'Verify email':'Sign in'
 const password=reset?'':field('password','Firebase password','','password','required minlength="10" autocomplete="'+(signup?'new-password':'current-password')+'"')
 dialog(title,
  '<p>Firebase handles your account online. Use a different password from your local vault. Resetting the account password cannot recover the vault.</p>'+
  field('email','Account email',email,'email','required autocomplete="username"')+password+
  (signup?field('repeat','Confirm Firebase password','','password','required minlength="10" autocomplete="new-password"'):'')+
  '<p role="status" id="authStatus">'+esc(message)+'</p><div class="stack">'+
  (!signup?btn('account-new','Create account','tiny'):'')+((signup||reset||verify)?btn('account-in','Sign in','tiny'):'')+
  (!reset?btn('account-reset','Forgot password?','tiny'):'')+
  (!verify&&!reset&&!signup?btn('account-verify','Resend verification','tiny'):'')+'</div><br>',
  async f=>{
   const status=$('authStatus'),submit=modal.querySelector('button.primary')
   const fail=msg=>{status.textContent=msg;submit.disabled=false}
   if(signup&&f.password!==f.repeat)return fail('The passwords do not match.')
   submit.disabled=true
   status.textContent='Contacting Firebase…'
   try{
    if(reset){
     await authRequest('sendOobCode',{requestType:'PASSWORD_RESET',email:f.email})
     return fail('If this account exists, check your inbox for a reset link.')
    }
    if(signup&&localStorage.getItem(vault)){
     let same=false
     try{await decrypt(JSON.parse(localStorage.getItem(vault)),f.password);same=true}catch{}
     if(same)return fail('Choose a separate password for Firebase.')
    }
    const signed=await authRequest(signup?'signUp':'signInWithPassword',{email:f.email,password:f.password,returnSecureToken:true})
    const user=(await authRequest('lookup',{idToken:signed.idToken})).users[0]
    if(!status.isConnected||!modal.open||locked)return
    if(!user.emailVerified){
     if(signup||verify)await authRequest('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:signed.idToken})
     if(status.isConnected&&modal.open)accountDialog('in',f.email,'Verify your email before signing in. Check your inbox or resend verification.')
     return
    }
    if(db?.identity&&db.identity.uid!==user.localId)return fail('This device vault is linked to another account.')
    credentials={token:signed.idToken,refresh:signed.refreshToken,expires:Date.now()+3300000}
    account={uid:user.localId,email:user.email}
    modal.close()
    if(db){db.identity=account;change()}else gate()
   }catch(e){
    const code=e.message.split(' ')[0]
    const errors={EMAIL_EXISTS:'Email already registered. Sign in or reset your password.',INVALID_EMAIL:'Check your email address.',TOO_MANY_ATTEMPTS_TRY_LATER:'Too many attempts. Try again later.',CONFIGURATION_NOT_FOUND:'Firebase Authentication is not initialized.',OPERATION_NOT_ALLOWED:'Email sign-in is disabled in Firebase.',WEAK_PASSWORD:'Please use a stronger password.',EMAIL_NOT_FOUND:reset?'If this account exists, check your inbox.':'Check your email and password.'}
    fail(errors[code]||(e instanceof TypeError?'Check your internet connection and try again.':'Could not authenticate. Check your email and password.'))
   }
  },reset?'Send reset email':verify?'Send verification':title)
}
function accountGate(){
 const form=$('unlock')
 const block=document.createElement('div')
 block.innerHTML=account?'<p>Signed in as '+esc(account.email)+'. Unlock your local vault separately.</p>'+btn('account-local','Sign out','tiny'):
  '<div class="divider"></div><div class="stack">'+btn('account-in','Sign in with Firebase','tiny')+btn('account-new','Create account','tiny')+'</div><small>Optional online account · Vault unlock works offline.</small>'
 form.append(block)
}
document.addEventListener('click',event=>{
 const action=event.target.closest('[data-a]')?.dataset.a
 if(!action?.startsWith('account-'))return
 const mode=action.slice(8)
 if(mode==='out')return lock()
 if(mode==='local'){credentials=null;account=null;return gate()}
 if(mode==='unlink'){
  if(confirm('Remove the account link from this vault? Your Firebase account and local records will remain.')){
   stopCloud();credentials=null;delete db.cloudBase;delete db.identity;account=null;change()
  }
  return
 }
 accountDialog(mode,modal.querySelector('input[type=email]')?.value||'')
})

function gate(){
 const fresh=!localStorage.getItem(vault)
 app.innerHTML=`<div class="gate"><section class="art">${art(true)}<div>${logo}<h1>One day<br>at a time.</h1><p>Your plans, habits and memories in one private space.</p></div></section><form id="unlock"><p class="tag">Personal workspace</p><h1>${fresh?'Create your vault':'Welcome back'}</h1><p>${fresh?'Choose a password to encrypt your calendar and personal data on this browser.':'Unlock your personal dashboard.'}</p>${fresh?field('name','First name (optional)','','text','maxlength="40"'):''}${field('pass','Vault password','','password','required minlength="10" autocomplete="'+(fresh?'new':'current')+'-password"')}${fresh?field('confirm','Confirm password','','password','required autocomplete="new-password"'):''}<small id="error" class="warn"></small><button class="primary">${fresh?'Create private vault':'Unlock LifeOS'} →</button>${fresh?'<small>Use at least 10 characters. No password recovery. Existing local calendar records will be encrypted and their unencrypted copies removed.</small>'+btn('restore','Restore encrypted backup','flat'):'<small>Local unlock · Optional encrypted sync in Settings</small>'}</form></div>`
 accountGate()
 $('unlock').onsubmit=async e=>{
 e.preventDefault()
 const f=Object.fromEntries(new FormData(e.target)),submit=e.target.querySelector('button.primary')
 if(fresh&&f.pass!==f.confirm){$('error').textContent='Passwords do not match.';return}
 submit.disabled=true
 try{
 if(fresh){
 if(localStorage.getItem(vault))return location.reload()
 salt=base(random(16));key=await derive(f.pass,salt);db=initial();db.name=f.name;if(account)db.identity=account;await save()
 await decrypt(JSON.parse(localStorage.getItem(vault)),f.pass)
 for(const k of ['cal2026_events','calendar_tasks_v1','calendar_sent','calendar_notify'])localStorage.removeItem(k)
 }else{const obj=JSON.parse(localStorage.getItem(vault));salt=obj.salt;[key,db]=await decrypt(obj,f.pass)}
 if(account&&db.identity&&db.identity.uid!==account.uid){
  db=null;key=null;account=null;gate();$('error').textContent='Different account linked to this vault. Sign in with that account or unlock locally.';return
 }
 if(account&&!db.identity){db.identity=account;await save()}
 newsDefaults();activity=Date.now();render();if(db.online)refreshNews()
 }catch(err){db=null;key=null;submit.disabled=false;$('error').textContent=fresh?'Setup failed. Check local storage and reload.':'Check your password and try again.'}
 }
}
async function lock(){hideRailLabel();hidePraise();locked=true;stopCloud();credentials=null;modal.close();app.replaceChildren();$('alerts').replaceChildren();await queue;location.reload()}
window.addEventListener('storage',e=>{if(e.key===vault&&db)location.reload()})
for(const event of ['keydown','pointerdown','wheel','touchstart'])document.addEventListener(event,()=>{if(db&&!locked&&Date.now()-activity>db.timeout*60000)lock();else activity=Date.now()})


const topics=['Geopolitics','India','Markets','AI','Technology','Economy','Science','Business','AI research','AI releases'], indices=['Nifty 50','Sensex','Nasdaq','S&P 500','Gold','Silver','WTI crude','Bitcoin','Ethereum','USD/INR']
const widgets=['Overview','Tasks','Calendar','Schedule','Habits','Goals','News']
const kinds=['Task','Event','Birthday','Anniversary','Habit','Goal','Journal','Decision','Time capsule','Milestone','Bucket list']
const plans=kinds.slice(0,4), notes=kinds.slice(6,9)
const find=id=>db.items.find(x=>x.id===id), list=(...k)=>db.items.filter(x=>k.includes(x.kind))
function occurs(x,d){
 if(x.date>d)return false
 return x.date===d||x.repeat==='Daily'||x.repeat==='Weekly'&&diff(d,x.date)%7===0||x.repeat==='Monthly'&&x.date.slice(8)===d.slice(8)||x.repeat==='Yearly'&&x.date.slice(5)===d.slice(5)
}
const on=(d,...k)=>list(...k).filter(x=>occurs(x,d)).sort((a,b)=>(a.time||'25').localeCompare(b.time||'25'))
const done=(x,d)=>x.done?.includes(d), pct=(a,b)=>b?Math.round(100*a/b):0
const change=()=>{modal.close();save();render()}
function edit(kind,id,d=day){
 const x=find(id)||{kind,date:d},task=kind==='Task',event=plans.includes(kind),annual=plans.slice(2).includes(kind),journal=notes.includes(kind),goal=kind==='Goal'
 dialog((id?'Edit ':'New ')+kind.toLowerCase(),
 field('title',kind==='Habit'?'Habit name':'Title',x.title,'text','required maxlength="140" pattern=".*\\S.*"')+
 (kind==='Habit'?select('repeat','Frequency',['Daily','Weekly'],x.repeat)+field('date','First check-in',x.date,'date','required'):field('date',kind==='Time capsule'?'Open on':goal?'Target date':'Date',x.date,'date','required min="1900-01-01" max="'+last()+'-12-31"'))+
 (event?`<div class="two">${field('time','Time',x.time,'time')}${select('repeat','Repeat',['Once','Daily','Weekly','Monthly','Yearly'],x.repeat||(annual?'Yearly':'Once'))}</div>${check('reminder','Alert at scheduled time',x.reminder??task)}${field('category','Category',x.category)}${field('color','Color',x.color||'#76e5bf','color')}${field('emoji','Icon or emoji',x.emoji,'text','maxlength="10"')}`:'')+
 (task?select('priority','Priority',['High','Medium','Low'],x.priority||'Medium')+field('minutes','Estimated minutes',x.minutes||25,'number','required min="1" max="720"'):'')+
 (task||goal?area('steps',goal?'Milestones, one per line':'Subtasks, one per line',x.steps):'')+
 (goal?select('period','Goal period',['Weekly','Monthly','Yearly'],x.period)+field('progress','Progress % (without milestones)',x.progress||0,'number','min="0" max="100"'):'')+
 (kind==='Journal'?select('mood','Mood',['Great','Good','Okay','Low','Difficult'],x.mood)+area('gratitude','Grateful for',x.gratitude):'')+
 (kind==='Decision'?field('review','Review date',x.review,'date')+area('outcome','Outcome',x.outcome):'')+
 area('note',journal?'Entry':'Notes',x.note)+
 (id?`<div class="stack">${btn('delete:'+id,'Delete','danger')}${event&&x.time?btn('ics:'+id,'Export alarm'):''}</div><small>Changes apply to the entire record, including repeats.</small>`:''),
 f=>{
 if(!f.title.trim())return
 if(!f.time)delete f.reminder
 const item={...x,...f,id:id||uid(),reminder:kind==="Habit"&&!event?!!x.reminder:!!f.reminder,done:x.done||[],checks:x.steps===f.steps?x.checks||{}:{}}
 if(kind==='Habit')item.repeat=f.repeat
 if(id)Object.assign(x,item);else db.items.push(item)
 change()
 })
}
function steps(x){return (x.steps||'').split('\n').filter(s=>s.trim())}
function progress(x){return steps(x).length?pct((x.checks?.all||[]).length,steps(x).length):Number(x.progress||0)}
function item(x,d=x.date,showDate=false){
 const can=['Task','Habit','Bucket list'].includes(x.kind)&&(x.kind!=='Habit'||occurs(x,d)),checked=done(x,d),goal=x.kind==='Goal',k=goal?'all':d
 const meta=[showDate&&fmt(d,{day:'numeric',month:'short',year:'numeric'}),x.time,x.priority,x.category,x.period,x.mood,x.repeat!=='Once'&&x.repeat,x.reminder&&'Alert',x.kind==='Task'&&d<today()&&!checked&&'Overdue'].filter(Boolean).join(' · ')
 return `<div class="item">${can?`<input type="checkbox" aria-label="Complete ${esc(x.title)}" data-a="toggle:${x.id}:${d}" ${checked?'checked':''}>`:`<b style="color:${/^#[a-f0-9]{6}$/i.test(x.color)?x.color:'var(--mint)'}">●</b>`}${btn('edit:'+x.id,`<span class="${checked?'done':''}">${esc(x.emoji||'')} ${esc(x.title)}</span><small>${esc(meta)}</small>`,'grow')}${x.kind==='Habit'&&page==='Habits'?btn('edit:'+x.id,'Edit','tiny'):''}${goal?'<b>'+progress(x)+'%</b>':''}${x.kind==='Task'&&!checked?btn('focus:'+x.id,'▷','tiny'):''}</div>${goal?bar(progress(x)):''}${steps(x).map((s,i)=>`<label><input type="checkbox" data-a="step:${x.id}:${k}:${i}" ${x.checks?.[k]?.includes(i)?'checked':''}> ${esc(s)}</label>`).join('')}`
}
function holiday(d){
 if(db.region==='Off')return ''
 return holidays[db.region]?.[d]||holidays.IN?.[d]||({'01-26':'Republic Day','08-15':'Independence Day','10-02':'Gandhi Jayanti','12-25':'Christmas'}[d.slice(5)])||''
}
function month(d){
 const start=d.slice(0,8)+'01',n=new Date(+d.slice(0,4),+d.slice(5,7),0).getDate()
 return `<div class="days">${[...'SMTWTFS'].map(c=>'<small>'+c+'</small>').join('')}${'<i></i>'.repeat(at(start).getDay())}${Array.from({length:n},(_,i)=>{
 const s=shift(start,i)
 return btn('day:'+s,i+1,[s===today()?'today':'',s===day?'sel':'',holiday(s)||on(s,...plans).length?'dot':''].join(' '))
 }).join('')}</div>`
}
const tabs=(opts,chosen,act)=>'<div class="stack">'+opts.map(s=>btn(act+':'+s,s,'tiny '+(chosen===s?'active':''))).join('')+'</div>'
const add=(k,d=day)=>btn('add:'+k+':'+d,'+ '+k,'tiny')
function schedule(d){
 const rows=on(d,...plans)
 return card(fmt(d), (holiday(d)?'<p class="warn">'+esc(holiday(d))+'</p>':'')+(rows.map(x=>item(x,d)).join('')||blank('Free day'))+`<div class="stack">${plans.map(k=>add(k,d)).join('')}</div>`)
}
function calendar(){
 const y=+day.slice(0,4),start=shift(day,-at(day).getDay()),m=fmt(day,{month:'long'})
 let head=row(tabs(['Day','Week','Month','Year'],view,'view'),`<div class="stack">${btn('move:-1','‹')}${view==='Year'?'':m}<select id="years" aria-label="Year">${Array.from({length:last()-1900+1},(_,i)=>`<option ${y===1900+i?'selected':''}>${1900+i}</option>`).join('')}</select>${btn('move:1','›')}${btn('day:'+today(),'Today')}</div>`)
 if(view==='Year')return head+'<br><div class="year">'+Array.from({length:12},(_,i)=>{const s=y+'-'+pad(i+1)+'-01';return card(fmt(s,{month:'long'}),month(s))}).join('')+'</div>'
 const week='<div class="week">'+Array.from({length:7},(_,i)=>{const s=shift(start,i);return btn('week:'+s,fmt(s,{weekday:'short'})+'<br>'+s.slice(8)+'<small>'+on(s,...plans).length+'</small>',s===day?'active':'')}).join('')+'</div>'
 const days=Array.from({length:31},(_,i)=>day.slice(0,8)+pad(i+1)).filter(holiday)
 return head+`<br><div class="grid"><div>${view==='Day'?schedule(day):card(view==='Week'?'Week of '+fmt(start):m,view==='Week'?week:month(day))}${card('Holidays',days.map(d=>btn('day:'+d,fmt(d)+' · '+esc(holiday(d)),'flat')).join('')||blank('No holidays listed.'))}</div><div>${view==='Day'?upcoming():schedule(day)}${card('Annual dates',list('Birthday','Anniversary').map(x=>item(x,x.date,true)).join('')||blank('Add birthdays or anniversaries from a date.'))}</div></div>`
}
function upcoming(){
 let rows=[]
 for(let i=0;i<=366&&rows.length<5;i++){
 const d=shift(today(),i)
 for(const x of on(d,...plans.slice(1)))if(i||!x.time||x.time>=clock())rows.push([x,d,i])
 }
 for(const x of list(...plans.slice(1)))if(diff(x.date,today())>366)rows.push([x,x.date,diff(x.date,today())])
 return card('Coming up',rows.sort((a,b)=>a[2]-b[2]).slice(0,5).map(([x,d,i])=>`<div class="item">${btn('day:'+d,esc(x.title)+'<small>'+fmt(d)+' '+esc(x.time)+'</small>','grow')}<b ${!i&&x.time?'data-time="'+esc(x.time)+'"':''}>${i?i+'d':'Today'}</b></div>`).join('')||blank('No upcoming events.'),add('Event',today()))
}
function taskPage(){
 const tasks=list('Task'),other=tasks.filter(x=>!occurs(x,day))
 return row(field('day','Plan for',day,'date','id="date" required'),'<div class="stack">'+btn('plan','Suggest schedule')+btn('voice','Voice task')+add('Task')+'</div>')+`<div class="two">${card('Daily list',on(day,'Task').map(x=>item(x,day)).join('')||blank('No tasks planned.'))}${card('Other dates',other.sort((a,b)=>a.date.localeCompare(b.date)).map(x=>item(x,x.date,true)).join('')||blank('No other tasks.'))}</div>`
}
function plan(){
 const tasks=on(day,'Task').filter(x=>!done(x,day)&&!x.time).sort((a,b)=>['High','Medium','Low'].indexOf(a.priority)-['High','Medium','Low'].indexOf(b.priority))
 const mins=t=>+t.slice(0,2)*60+ +t.slice(3)
 let cursor=Math.max(540,day===today()?mins(clock())+1:0)
 const busy=on(day,...plans).filter(x=>x.time).map(x=>[mins(x.time),mins(x.time)+Number(x.minutes||60)])
 const suggestions=[]
 for(const x of tasks){
 const len=Number(x.minutes||25)
 for(const [s,e] of busy)if(cursor<e&&cursor+len>s)cursor=e
 if(cursor+len>1200)continue
 suggestions.push([x,pad(Math.floor(cursor/60))+':'+pad(cursor%60)]);cursor+=len
 }
 dialog('Suggested schedule','<p>'+fmt(day)+' · Priority order, 09:00–20:00. Timed events reserve an hour. Only untimed tasks are scheduled. Repeats use the same time each day.</p>'+suggestions.map(([x,t])=>'<p>'+t+' · '+esc(x.title)+'</p>').join('')+(suggestions.length?'':blank('No unscheduled tasks fit.')),suggestions.length?()=>{for(const [x,t] of suggestions)x.time=t;change()}:null,'Apply times')
}


function stats(entries){return '<div class="stats">'+entries.map(([label,n,sub])=>`<div class="card"><small>${label}</small><div class="num">${n}</div><small>${sub||''}</small></div>`).join('')+'</div>'}
function history(n,end=today()){return Array.from({length:n},(_,i)=>shift(end,i-n+1))}
function report(days){
 let total=0,count=0,h=0,minutes=0,entries=0
 for(const d of days){
 const tasks=on(d,'Task','Habit')
 total+=tasks.length
 count+=tasks.filter(x=>done(x,d)).length
 h+=tasks.filter(x=>x.kind==='Habit'&&done(x,d)).length
 minutes+=db.logs.filter(x=>x.date===d).reduce((a,b)=>a+b.minutes,0)
 entries+=on(d,'Journal').length
 }
 return {total,count,h,minutes,entries,score:pct(count,total)}
}
function habits(){
 return card('Habit tracker',list('Habit').map(x=>{
 let streak=0,best=0;const interval=x.repeat==='Weekly'?7:1
 for(const d of [...x.done].sort()){streak=x.done.includes(shift(d,-interval))?streak+1:1;best=Math.max(streak,best)}
 if(!history(interval+1).some(d=>done(x,d)))streak=0
 const days=history(84)
 return item(x,today())+(!occurs(x,today())?'<small>Check in on '+fmt(x.date,{weekday:'long'})+'s from '+x.date+'</small>':'')+`<small>${streak} ${interval===7?'week':'day'} streak · Best ${best} · ${pct(days.slice(-30).filter(d=>occurs(x,d)&&done(x,d)).length,days.slice(-30).filter(d=>occurs(x,d)).length)}% over the last 30 days</small><div class="habit-history"><small>${fmt(days[0])} – Today · Tap a square to check or undo</small><div class="heat">${days.map(d=>{
  const checked=done(x,d),off=x.repeat==='Weekly'&&diff(d,x.date)%7!==0&&!checked
  const label=fmt(d,{weekday:'short',day:'numeric',month:'short',year:'numeric'})+(off?' · Not scheduled':checked?' · Undo check-in':d<x.date?' · Before start date':' · Check in')
  return `<input type="checkbox" data-a="history:${esc(x.id)}:${d}" aria-label="${esc(x.title)} · ${label}" title="${label}" ${checked?'checked':''} ${off?'disabled':''} class="${d<x.date?'early':''}">`
 }).join('')}</div></div>`
 }).join('')||blank('Start a habit to track streaks and see your last 12 weeks.'),add('Habit',today()))
}
function goals(){return card('Goals',list('Goal').map(x=>item(x,x.date,true)).join('')||blank('Set a target date and break a goal into milestones.'),add('Goal',today()))}
function analytics(){
 const y=+day.slice(0,4)
 const review=(title,days)=>{const r=report(days);return card(title,`<div class="num">${r.score}%</div><p>${r.count} of ${r.total} tasks and habits completed, including ${r.h} habit check-ins. ${r.minutes} focus minutes and ${r.entries} journal entries.</p>${bar(r.score)}`)}
 const chart=(n)=>card('Last '+n+' days','<div class="mini">'+history(n).map(d=>{let v=report([d]);return `<i title="${d} · ${v.score}%" style="height:${v.score}%"></i>`}).join('')+'</div><small>Daily completion · oldest to newest</small>')
 return '<div class="two">'+review('Weekly review',history(7))+chart(7)+review('Monthly review',history(30))+chart(30)+'</div><br>'+row('<h2>Year in review</h2>',field('year','Year',y,'number','id="reviewYear" min="1900" max="'+year()+'"'))+review(String(y),history(diff((y+1)+'-01-01',y+'-01-01'),y+'-12-31').filter(d=>d<=today()))+card('Achievements',list('Goal','Milestone','Bucket list').filter(x=>x.date.startsWith(y)&&(x.kind==='Milestone'||progress(x)===100||x.done?.length)).map(x=>item(x,x.date,true)).join('')||blank('No achievements recorded for this year.'))
}
function journal(){
 const entries=list(...notes).sort((a,b)=>b.date.localeCompare(a.date))
 return `<div class="stack">${notes.map(k=>add(k,today())).join('')}</div><br>${card('On this day',entries.filter(x=>x.date<today()&&x.date.slice(5)===today().slice(5)).map(x=>item(x,x.date,true)).join('')||blank('Past memories from this date will appear here.'))}<input id="query" placeholder="Search journal" aria-label="Search journal"><br><br>${entries.map(x=>`<div class="entry">${card(x.kind+(x.review?' · Review '+esc(x.review):''),x.kind==='Time capsule'&&x.date>today()?'<p>Sealed until '+x.date+'</p>'+btn('delete:'+x.id,'Delete','tiny'):item(x,x.date,true)+'<div class="copy">'+esc([x.note,x.gratitude&&'Grateful for '+x.gratitude,x.outcome].filter(Boolean).join('\n'))+'</div>')}</div>`).join('')}`
}
function life(){
 let body=blank('Enter your birth date to map your life in weeks.')
 if(db.birth){
 const now=new Date(),born=at(db.birth),days=diff(today(),db.birth),weeks=Math.floor(days/7)
 let months=(year()-born.getFullYear())*12+now.getMonth()-born.getMonth()
 const anniversary=n=>date(new Date(born.getFullYear(),born.getMonth()+n,Math.min(born.getDate(),new Date(born.getFullYear(),born.getMonth()+n+1,0).getDate())))
 if(anniversary(months)>today())months--
 const n=Math.ceil(diff(anniversary(db.horizon*12),db.birth)/7)
 let marks=new Map(list('Milestone','Goal','Bucket list').map(x=>[Math.floor(diff(x.date,db.birth)/7),x.title]))
 body=stats([['Age',Math.floor(months/12)+'y '+months%12+'m '+diff(today(),anniversary(months))+'d'],['Days lived',days],['Weeks lived',weeks],['Planning horizon',pct(weeks,n)+'%']])+`<p><b>■ Lived</b> · <span class="warn">■ Current</span> · <span style="color:var(--blue)">■ Milestones</span> · □ Future</p><div class="weeks">${Array.from({length:n},(_,i)=>`<i title="${shift(db.birth,i*7)} ${esc(marks.get(i))}" class="${i===weeks?'now':marks.has(i)?'special':i<weeks?'on':''}"></i>`).join('')}</div><small>52 weeks per row. Your horizon is a planning choice.</small>`
 }
 return card('Life in weeks',body,'<div class="stack">'+btn('birth',db.birth?'Edit birth date':'Set birth date','tiny')+(db.birth?btn('removeBirth','Remove','tiny danger'):'')+'</div>')+'<div class="two">'+['Milestone','Bucket list'].map(k=>card(k,list(k).map(x=>item(x,x.date,true)).join(''),add(k,today()))).join('')+'</div>'
}
const remaining=()=>db.timer?.end?Math.max(0,Math.ceil((db.timer.end-Date.now())/1000)):db.timer?.left??db.duration*60
const duration=n=>pad(Math.floor(n/60))+':'+pad(n%60)
function setTiming(minutes,rest){
 const timer=db.timer
 const was=timer?.rest?(db.breakMinutes??5):db.duration
 const next=timer?.rest?rest:minutes
 if(timer&&was!==next){
  const delta=(next-was)*60
  if(remaining()+delta<=0){
   if(!confirm('The selected duration has already elapsed. Reset this timer to the new duration?'))return
   delete timer.end
   timer.left=next*60
  }else if(timer.end){
   timer.end+=delta*1000
  }else{
   timer.left=remaining()+delta
  }
 }
 db.duration=minutes
 db.breakMinutes=rest
 change()
}
function customizeTimer(){
 const limits='required min="1" max="180" step="1"'
 dialog('Customize timer',
  field('focusMinutes','Focus minutes',db.duration,'number',limits)+
  field('breakMinutes','Break minutes',db.breakMinutes??5,'number',limits)+
  '<p>Choose 1–180 minutes. Changes keep elapsed time and apply to future sessions.</p>',
  f=>setTiming(Number(f.focusMinutes),Number(f.breakMinutes)),'Apply')
}
function focus(){
 return `<div class="card timer"><div class="tag">${db.timer?.rest?'Break':'Focus session'}</div><h1 id="timer">${duration(remaining())}</h1><p>${esc(find(db.timer?.id)?.title||'Open focus')}</p>${btn('start',db.timer?.end?'Pause':'Start','primary')} ${btn('reset','Reset')} ${db.timer?.rest?btn('skipBreak','Skip break'):''} ${btn('quiet',quiet?'Show navigation':'Minimize distractions')}<div class="timing"><small>Focus · ${db.duration} min &nbsp; / &nbsp; Break · ${db.breakMinutes??5} min</small><div class="stack">${tabs(['15','25','45','60'],String(db.duration),'length')}${btn('customTimer','Customize','tiny')}</div></div></div>`+card('Choose a task',on(today(),'Task').filter(x=>!done(x,today())).map(x=>item(x,today())).join('')||blank('Add a task to link it to a session.'))+card('Session history',db.logs.slice(-20).reverse().map(x=>'<p>'+x.date+' · '+x.minutes+' min · '+esc(x.title)+'</p>').join(''))
}
function dashboard(){
 const d=today(),h=new Date().getHours(),r=report([d]),tasks=on(d,'Task'),show=(k,fn)=>db.widgets.includes(k)?fn():''
 return `<div class="hero art">${art()}<div><span class="tag">${fmt(d,{weekday:'long',day:'numeric',month:'long'})} · <span id="clock">${clock()}</span></span><h1>Good ${h<12?'morning':h<17?'afternoon':'evening'}${db.name?', '+esc(db.name):''}.</h1><p>${tasks.filter(x=>!done(x,d)).length} task${tasks.filter(x=>!done(x,d)).length===1?'':'s'} remaining · ${on(d,...plans.slice(1)).length} event${on(d,...plans.slice(1)).length===1?'':'s'} today</p></div></div>`+
 show('Overview',()=>stats([['Tasks done',tasks.filter(x=>done(x,d)).length+' / '+tasks.length],['Focus time',r.minutes+' min'],['Habit check-ins',r.h+' / '+on(d,'Habit').length],['Daily score',r.total?r.score+'%':'—','Tasks + habits']]))+
 '<div class="grid"><div>'+show('Tasks',()=>card('Today’s priorities',tasks.sort((a,b)=>['High','Medium','Low'].indexOf(a.priority)-['High','Medium','Low'].indexOf(b.priority)).map(x=>item(x,d)).join('')||blank('Your day is clear. Add a task to get started.'),add('Task',d)))+
 show('Schedule',()=>card('Today’s schedule',on(d,...plans).filter(x=>x.time||x.kind!=='Task').map(x=>item(x,d)).join('')||blank('No timed plans.'),btn('plan','Plan day','tiny')))+show('Habits',habits)+show('Goals',goals)+'</div><div>'+show('Calendar',()=>card(fmt(d,{month:'long',year:'numeric'}),month(d),btn('go:Calendar','Open ↗','tiny')))+show('Schedule',upcoming)+show('News',()=>card((h<12?'Morning':h<17?'Daily':'Evening')+' briefing',stories(4),btn('go:News','News ↗','tiny')))+'</div></div>'
}


const publishers=['BBC World','Al Jazeera','The Hindu','Indian Express','Economic Times','TechCrunch','The Decoder','BBC Technology','Ars Technica','BBC Science','NASA','BBC Business','MIT News','Google Research','OpenAI','Google AI']
let edition='',limit=25,onlyToday=false
const localFeeds=['localhost','127.0.0.1'].includes(location.hostname)
const mobileFeed='https://raw.githubusercontent.com/luckykarnati413-ai/calendar-2026/public-news/briefing.json'
function newsDefaults(){
 if(!db.publishers){
  db.publishers=publishers.slice()
  if(db.topics.includes('AI'))db.topics=[...new Set([...db.topics,'AI research','AI releases'])]
  if(db.watch.length===4&&indices.slice(0,4).every(x=>db.watch.includes(x)))db.watch=indices.slice()
 }
}
function newsStatus(){
 if(busy)return 'Checking feeds…'
 const last=db.feed?'Fetched '+new Date(db.feed.updated*1000).toLocaleString():'No saved edition'
 if(!db.online)return 'Updates off · '+last
 if(db.newsError)return 'Unable to refresh · '+last
 if(db.feed&&Date.now()/1000-db.feed.updated>1800)return 'Delayed edition · '+last
 return last
}
const published=x=>new Date(x.time*1000)
function age(x){
 const mins=Math.max(0,Math.floor((Date.now()-x.time*1000)/60000))
 return mins<1?'Just now':mins<60?mins+'m ago':mins<1440?Math.floor(mins/60)+'h ago':Math.floor(mins/1440)+'d ago'
}
const headlineKey=x=>x.title.toLowerCase().replace(/^(breaking news|breaking|live updates|live)\s*[:\-–|]\s*/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function uniqueStories(rows){
 const seen=new Set(),urls=new Set(),results=[]
 for(const x of [...rows].sort((a,b)=>b.time-a.time)){
  const key=headlineKey(x),url=x.url.split(/[?#]/)[0]
  if(!key||seen.has(key)||urls.has(url))continue
  seen.add(key);urls.add(url);results.push(x)
 }
 return results
}
function selectedStories(){
 return (db.feed?.stories||[]).filter(x=>db.topics.includes(x.topic)&&db.publishers.includes(x.source))
}
const breaking=x=>/\b(breaking|urgent|news alert|just in|developing story|flash alert)\b/i.test(x.title)
function checkBreaking(feed){
 const hits=uniqueStories(feed.stories.filter(x=>breaking(x)&&db.topics.includes(x.topic)&&db.publishers.includes(x.source)&&x.time>=Date.now()/1000-1800))
 const keys=hits.map(headlineKey)
 if(db.breaking&&db.alertBaseline){
  const fresh=hits.filter(x=>!db.alertBaseline.includes(headlineKey(x)))
  if(fresh.length){
   notice('Breaking · '+fresh[0].source+' — '+fresh[0].title)
   if(db.notify&&window.Notification?.permission==='granted')navigator.serviceWorker?.ready.then(r=>r.showNotification('LifeOS',{body:'A breaking news update is available.',tag:'lifeos-news'})).catch(()=>{})
  }
 }
 db.alertBaseline=[...new Set([...keys,...(db.alertBaseline||[])])].slice(0,150)
}
async function refreshNews(){
 if(!db?.online||busy)return
 busy=true;lastCheck=Date.now()
 if($('feedStatus'))$('feedStatus').textContent=newsStatus()
 try{
  const request={cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit'}
  if(typeof AbortSignal.timeout==='function')request.signal=AbortSignal.timeout(20000)
  if(localFeeds)request.headers={'X-LifeOS':'briefing'}
  const url=localFeeds?'./briefing':mobileFeed+'?edition='+Math.floor(Date.now()/300000)
  const res=await fetch(url,request)
  if(!res.ok)throw Error('News request failed')
  const feed=await res.json()
  if(!feed.stories?.length||!Number.isFinite(feed.updated))throw Error()
  if(!db.online||locked)return
  feed.stories=feed.stories.filter(x=>x.url.startsWith('https://')&&Number.isFinite(x.time))
  if(!localFeeds&&db.feed?.updated>feed.updated)throw Error('Older edition')
  checkBreaking(feed)
  db.feed=feed;db.newsError=false
 }catch{db.newsError=true}finally{busy=false}
 if(locked)return
 save()
 if(['Dashboard','News'].includes(page))render()
}
function article(x){
 const starred=db.marks.some(m=>m.url===x.url)
 return `<div class="item headline"><a class="grow" rel="noopener noreferrer" target="_blank" href="${esc(x.url)}"><small>${breaking(x)?'<strong class="warn">Breaking · </strong>':''}<b>${esc(x.topic)}</b> · ${esc(x.source)} · <time data-pub="${x.time}" title="${published(x).toLocaleString()}">${age(x)}</time></small>${esc(x.title)}</a>${btn('mark:'+encodeURIComponent(x.url),'<span aria-label="'+(starred?'Unsave':'Save')+' article">'+(starred?'★':'☆')+'</span>','tiny '+(starred?'active':''))}</div>`
}
function stories(n){
 const saved=page==='News'&&topic==='Saved'
 let rows=saved?db.marks:selectedStories()
 if(page==='News'){
  if(!saved&&topic!=='All')rows=rows.filter(x=>x.topic===topic)
  if(onlyToday)rows=rows.filter(x=>date(published(x))===today())
 }
 rows=uniqueStories(rows.filter(x=>x.url.startsWith('https://')))
 if(!rows.length)return blank(saved?'No saved headlines in this view.':db.feed?'No matches. Try another topic, date or source.':'Enable live news to fetch headlines.')
 return rows.slice(0,n).map(article).join('')+(page==='News'&&rows.length>n?btn('more','Show more · '+(rows.length-n)+' remaining','flat'):'')
}
function digest(){
 const period=edition||(new Date().getHours()<12?'Morning':'Evening')
 const now=new Date(),start=new Date(now),end=new Date(now)
 start.setHours(12,0,0,0);end.setHours(12,0,0,0)
 if(period==='Morning'){
  start.setDate(start.getDate()-1);start.setHours(18)
 }else if(now.getHours()<12){
  start.setDate(start.getDate()-1);end.setHours(0)
 }else {end.setDate(end.getDate()+1);end.setHours(0)}
 const candidates=uniqueStories(selectedStories().filter(x=>published(x)>=start&&published(x)<end&&published(x)<=now&&(!onlyToday||date(published(x))===today())))
 const lead=new Map()
 for(const x of candidates)if(!lead.has(x.topic))lead.set(x.topic,x)
 const summary=[...lead.values()].slice(0,4)
 const counts=new Map()
 for(const x of candidates)counts.set(x.topic,(counts.get(x.topic)||0)+1)
 const most=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,2).map(([name,n])=>esc(name)+' ('+n+')').join(' and ')
 const overview=most?'<p class="digestStats">Most coverage in this edition · '+most+'</p>':''
 const label=d=>d.toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 return card(period+' briefing',`<small>${label(start)} – ${label(end>now?now:end)} · ${candidates.length} stories across ${lead.size} topics</small>`+overview+
 (summary.length?summary.map(x=>`<a class="digestLine" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(x.topic)}</b> ${esc(x.title)}${x.excerpt?'<span class="excerpt">'+esc(x.excerpt)+'</span>':''} <small>${esc(x.source)} ↗</small></a>`).join(''):blank('No selected headlines for this edition.')),tabs(['Morning','Evening'],period,'edition'))
}
function markets(){
 const prices=db.feed?.quotes||[]
 const tiles=db.watch.map(name=>{
  const x=prices.find(q=>q.name===name)
  const unit=['Gold','Silver','WTI crude'].includes(name)?' · futures':''
  if(!x)return '<div class="quote">'+esc(name)+'<small>Unavailable</small></div>'
  const sign=name==='USD/INR'?'₹':indices.indexOf(name)>=4?'$':''
  return `<div class="quote"><small>${esc(name)+unit}</small><strong>${sign}${x.price.toLocaleString('en-IN',{maximumFractionDigits:3})}</strong>${Number.isFinite(x.change)?'<b class="'+(x.change<0?'warn':'')+'">'+(x.change>0?'+':'')+x.change+'%</b>':''}<small>${published(x).toLocaleString('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</small></div>`
 }).join('')
 return card('Market watch','<div class="ticker" tabindex="0">'+tiles+'</div><small>Yahoo Finance · May be delayed · Change vs previous daily close · Local times</small>','<div class="stack">'+btn('prices:-1','‹','tiny')+btn('prices:1','›','tiny')+btn('topics','Edit watchlist','tiny')+'</div>')
}
function news(){
 const missing=db.feed?.failed||[]
 return `<section class="card newsHero"><div class="planet" aria-hidden="true"></div><div class="tag">${db.online?'Updates enabled':'Private reader'}</div><h1>World briefing</h1><p id="feedStatus">${newsStatus()}</p><div class="stack">${btn('online',db.online?'Turn off':'Enable live news','primary')}${db.online?btn('refresh','↻ Refresh'):''}${btn('topics','Sources & topics')}${btn('breaking',db.breaking?'Breaking alerts on':'Breaking alerts off',db.breaking?'active':'')}</div><small>${localFeeds?'LifeOS checks public feeds every five minutes while unlocked. Publishers see your IP.':'LifeOS checks the public GitHub edition every five minutes while unlocked. Updates may be delayed. GitHub sees your IP.'} Filters and saved stories stay on this device.</small>${missing.length?'<small class="warn">Unavailable at last check · '+esc(missing.join(', '))+'</small>':''}</section>`+
 (db.watch.length&&db.feed?markets():'')+
 `<div class="newsGrid"><div>${card('Headlines','<div class="channels">'+tabs(['All',...db.topics,'Saved'],topic,'topic')+'</div>'+stories(limit),btn('todayOnly',onlyToday?'✓ Today only':'Today only','tiny '+(onlyToday?'active':'')))}</div><div>${digest()}${card('Reader settings','<p>Briefings group recent headlines by topic on this device. AI releases use announcement keywords from publisher feeds.</p><small>Breaking alerts flag new headlines marked breaking or urgent within the last 30 minutes. Enable notifications in Settings for generic system alerts.</small>',btn('go:Settings','Settings','tiny'))}</div></div>`
}
function options(groups){
 dialog('Customize',groups.map(([k,label,choices])=>'<h3>'+label+'</h3>'+choices.map(x=>check(x,x,db[k].includes(x))).join('')).join(''),f=>{for(const [k,l,choices] of groups)db[k]=choices.filter(x=>f[x]);topic='All';change()})
}
function settings(){
 return `<div class="two"><div>${card('Personal workspace',`<form id="prefs">${field('name','Display name',db.name,'text','maxlength="40"')}${select('theme','Theme',['Dark','Light','Automatic'],db.theme)}<small>Theme changes save immediately. Automatic uses light from 07:00 to 19:00 local time.</small>${select('region','Indian holidays · IN or state code',['Off',...Object.keys(holidays)],db.region)}<small>Regional holidays from python-holidays through 2035. Outside 2026–35 only selected fixed dates are shown. Festival dates may change.</small>${field('timeout','Lock after idle minutes',db.timeout,'number','min="1" max="120" required')}<button class="primary">Save settings</button></form>`)}${card('Dashboard',btn('widgets','Choose widgets'))}</div><div>${accountCard()}${cloudCard()}${card('Private vault','<p>Encrypted on this browser. Clearing site data deletes your vault. Back up regularly and keep your password safe.</p><div class="stack">'+btn('backup','Export encrypted backup')+btn('restore','Restore backup')+btn('lock','Lock now')+'</div>')}${card('Reminders','<p>In-app alerts run while unlocked. Unanswered task alerts repeat once after ten minutes. Browser notifications use generic text. Locked or sleeping browsers can delay alerts. Export a saved timed item to your calendar for independent alarms. Calendar exports contain readable event details.</p>'+btn('notify',db.notify?'Disable notifications':'Enable notifications'))}${card('Privacy','<p>Firebase sign-in is optional. Encrypted sync is optional. Live feeds are '+(db.online?'on':'off')+'. Voice input requires on-device recognition. Use your own browser profile, a locked computer and a strong password.</p>'+btn('go:News','Manage news'))}</div></div>`
}
function applyTheme(){
 const hour=new Date().getHours()
 const light=db.theme==='Light'||(db.theme==='Automatic'&&hour>=7&&hour<19)
 document.body.classList.toggle('light',light)
}
const railMode=matchMedia('(min-width:821px) and (hover:hover) and (pointer:fine)')
const railLabel=document.createElement('div')
railLabel.className='rail-label'
railLabel.setAttribute('aria-hidden','true')
document.body.append(railLabel)
let railTimeout
function hideRailLabel(){
 clearTimeout(railTimeout)
 railLabel.classList.remove('visible')
}
function showRailLabel(button){
 if(!railMode.matches)return
 clearTimeout(railTimeout)
 const rect=button.getBoundingClientRect()
 const y=Math.max(24,Math.min(innerHeight-24,rect.top+rect.height/2))
 const moving=railLabel.classList.contains('visible')
 railLabel.textContent=button.getAttribute('aria-label')
 railLabel.style.top=y+'px'
 if(!moving)void railLabel.offsetWidth
 railLabel.classList.add('visible')
}
function sidebar(current){
 const lockIcon='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>'
 const control=(name,action,svg,active=false)=>`<button type="button" class="rail-button ${active?'active':''}" aria-label="${name}" ${active?'aria-current="page"':''} data-a="${action}">${svg}<span>${name}</span></button>`
 return `<aside>${logo}<nav aria-label="LifeOS">${screens.map((name,j)=>control(name,'go:'+name,icon(j),j===current)).join('')}</nav><div class="divider"></div><small>Private · Encrypted</small>${control('Lock vault','lock',lockIcon)}</aside>`
}
function bindRail(){
 const rail=app.querySelector('aside')
 if(!rail)return
 for(const button of rail.querySelectorAll('.rail-button')){
  button.onpointerenter=e=>{if(e.pointerType!=='touch')showRailLabel(button)}
  button.onpointerleave=()=>{railTimeout=setTimeout(hideRailLabel,95)}
  button.onfocus=()=>{if(button.matches(':focus-visible'))showRailLabel(button)}
  button.onblur=()=>{railTimeout=setTimeout(hideRailLabel,95)}
 }
 rail.onscroll=hideRailLabel
}
window.addEventListener('resize',hideRailLabel)
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideRailLabel()})
function render(){
 hideRailLabel()
 hidePraise()
 if(!db||locked)return
 const i=screens.indexOf(page)
 applyTheme()
 const content=[dashboard,calendar,taskPage,habits,goals,focus,journal,life,analytics,news,settings][i]()
 app.innerHTML=`${quiet?'':`${sidebar(i)}`}<main ${quiet?'style="margin:auto;max-width:780px"':''}><header>${quiet?'':btn('menu','☰','menu')}<h2>${page}</h2><div class="stack">${btn('search','⌕ <span class="wide">Search · Ctrl K</span>')}${btn('go:Focus',db.timer?duration(remaining()):'Focus','wide')}${btn('quick','+ New','primary')}</div></header>${content}</main>`
 bindRail()
 if($('years'))$('years').onchange=e=>{day=e.target.value+day.slice(4,8)+'01';render()}
 if($('reviewYear'))$('reviewYear').onchange=e=>{if(e.target.value&&e.target.validity.valid){day=e.target.value+'-01-01';render()}}
 if($('date'))$('date').onchange=e=>{if(e.target.value){day=e.target.value;render()}}
 if($('query'))$('query').oninput=e=>document.querySelectorAll('.entry').forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(e.target.value.toLowerCase()))
 if($('prefs'))$('prefs').elements.theme.onchange=e=>{
  db.theme=e.target.value
  applyTheme()
  save()
 }
 if($('prefs'))$('prefs').onsubmit=e=>{e.preventDefault();Object.assign(db,Object.fromEntries(new FormData(e.target)));change();notice('Settings saved')}
}
function go(s){page=s;day=today();quiet=false;modal.close();render();document.querySelector('main').classList.add('enter');scrollTo(0,0)}
function search(){
 dialog('Search LifeOS','<input id="search" placeholder="Pages, tasks, notes…" autofocus><div id="matches"></div>')
 const update=()=>{
 const q=$('search').value.toLowerCase()
 $('matches').innerHTML=[...screens.map(s=>[s,'go:'+s]),...kinds.map(s=>['New '+s,'add:'+s]),...db.items.filter(x=>x.kind!=='Time capsule'||x.date<=today()).map(x=>[x.title,'edit:'+x.id,x.note])].filter(([s,a,n])=>(s+' '+(n||'')).toLowerCase().includes(q)).slice(0,40).map(([s,a])=>'<div>'+btn(a,esc(s),'flat')+'</div>').join('')
 }
 $('search').oninput=update;update()
}
function download(text,name,type){
 const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(new Blob([text],{type}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
function restore(){
 dialog('Restore encrypted backup',field('file','Backup file','','file','required accept=".json"')+field('pass','Backup password','','password','required')+'<p id="err">A successful restore replaces this vault. Export a backup first.</p>',async f=>{
 try{
 const obj=JSON.parse(await f.file.text())
 await decrypt(obj,f.pass)
 if(!db&&(localStorage.cal2026_events||localStorage.calendar_tasks_v1)){ $('err').textContent='Create a vault and export your existing calendar before restoring.';return }
 if(!confirm('Replace this browser’s LifeOS vault with this backup?'))return
 locked=true;await queue;localStorage.setItem(vault,JSON.stringify(obj));location.reload()
 }catch{$('err').textContent='Unable to restore. Check the file and password.'}
 },'Restore')
}
function ics(x){
 const title=x.title.replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/[\r\n]/g,' ')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LifeOS//EN','BEGIN:VEVENT','UID:'+x.id+'@lifeos','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART:'+x.date.replaceAll('-','')+'T'+x.time.replace(':','')+'00','SUMMARY:'+title,'DURATION:PT25M']
 if(x.repeat&&x.repeat!=='Once')lines.push('RRULE:FREQ='+x.repeat.toUpperCase())
 download([...lines,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+title,'TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n'),'reminder.ics','text/calendar')
}
async function voice(){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition
 try{
 if(!R?.available||await R.available({langs:['en-US'],processLocally:true})!=='available')throw Error()
 const r=new R();r.lang='en-US';r.processLocally=true
 r.onresult=e=>{if(locked)return;edit('Task');modal.querySelector('[name=title]').value=e.results[0][0].transcript}
 r.onerror=()=>notice('Local recognition failed. Type your task instead.')
 r.start();notice('Listening for a task title…')
 }catch{notice('Offline English recognition unavailable. No audio was sent.')}
}


document.addEventListener('keydown',e=>{if(db&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}})
// One shared floating message follows consecutive completions.
const praise=document.createElement('div')
praise.className='praise'
praise.setAttribute('role','status')
praise.setAttribute('aria-atomic','true')
document.body.append(praise)
let praiseTimeout, praiseIndex=0
function hidePraise(){
 clearTimeout(praiseTimeout)
 praise.classList.remove('shown')
}
function finishCheck(input,record,completed){
 const action=input.dataset.a
 const matches=()=>Array.from(app.querySelectorAll('input[data-a]')).filter(el=>el.dataset.a===action)
 const index=matches().indexOf(input)
 const keyboard=input.matches(':focus-visible')
 change()
 const box=matches()[index]
 if(keyboard&&box)box.focus({preventScroll:true})
 if(!completed||!box)return hidePraise()
 const messages=['Nice work!','Way to go!','You did it!','Keep it up!']
 let text=messages[praiseIndex++%messages.length]
 if(record.kind==='Habit')text='Habit checked off!'
 if(record.kind==='Bucket list')text='You made it happen!'
 if(record.kind==='Goal')text=progress(record)===100?'Goal achieved!':'Milestone reached!'
 const rect=box.getBoundingClientRect()
 const x=rect.left+rect.width/2, y=rect.top+rect.height/2
 praise.textContent=text
 praise.style.left=Math.max(8,Math.min(x-22,innerWidth-praise.offsetWidth-10))+'px'
 praise.style.top=(y>68?y-praise.offsetHeight-19:y+19)+'px'
 praise.classList.add('shown')
 clearTimeout(praiseTimeout)
 praiseTimeout=setTimeout(hidePraise,1650)
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 box.animate([{transform:'scale(.76)'},{transform:'scale(1.34)'},{transform:'scale(.95)'},{transform:'scale(1)'}],{duration:390,easing:'ease-out'})
 const burst=document.createElement('div')
 burst.className='check-burst'
 burst.setAttribute('aria-hidden','true')
 burst.style.left=x+'px'
 burst.style.top=y+'px'
 for(let i=0;i<10;i++){
  const angle=i*Math.PI/5, radius=i%2?32:47
  const bit=document.createElement('i')
  bit.style.setProperty('--dx',Math.cos(angle)*radius+'px')
  bit.style.setProperty('--dy',Math.sin(angle)*radius+'px')
  burst.append(bit)
 }
 document.body.append(burst)
 setTimeout(()=>burst.remove(),720)
}
window.addEventListener('scroll',hidePraise,{passive:true})
window.addEventListener('resize',hidePraise)

document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-a]')
 if(!el){if(!e.target.closest('aside'))document.querySelector('aside')?.classList.remove('open');return}
 const [a,b,c,n]=el.dataset.a.split(':'),x=db&&find(b)
 switch(a){
 case 'menu':document.querySelector('aside').classList.toggle('open');return
 case 'go':go(b);return
 case 'lock':return lock()
 case 'close':return modal.close()
 case 'quick':return dialog('Quick add','<div class="stack">'+kinds.map(k=>add(k,['Calendar','Tasks'].includes(page)?day:today())).join('')+'</div>')
 case 'search':return search()
 case 'add':return edit(b,null,c||today())
 case 'edit':return edit(x.kind,b)
 case 'delete':if(confirm('Delete this record and its history?')){db.items=db.items.filter(x=>x.id!==b);change()}return
 case 'history':
  if(!done(x,c)&&c<x.date){
   if(!confirm('Move the start date of '+x.title+' to '+fmt(c,{day:'numeric',month:'long',year:'numeric'})+' and check in? This changes the completion percentage.')){
    e.preventDefault();return
   }
   x.date=c
  }
  // History and today's checkbox share the same completion dates.
 case 'toggle':
  x.done??=[]
  x.done=done(x,c)?x.done.filter(d=>d!==c):[...x.done,c]
  return finishCheck(el,x,done(x,c))
 case 'step':
  x.checks??={}
  const v=x.checks[c]||[]
  x.checks[c]=v.includes(+n)?v.filter(i=>i!==+n):[...v,+n]
  return finishCheck(el,x,x.checks[c].includes(+n))
 case 'day':page='Calendar';day=b;view='Month';scrollTo(0,0);break
 case 'week':day=b;break
 case 'view':view=b;break
 case 'move':{
 const d=at(day)
 if(view==='Year')d.setFullYear(d.getFullYear()+Number(b),0,1)
 else if(view==='Month')d.setMonth(d.getMonth()+Number(b),1)
 else d.setDate(d.getDate()+Number(b)*(view==='Day'?1:7))
 if(d.getFullYear()>=1900&&d.getFullYear()<=last())day=date(d)
 break}
 case 'plan':return plan()
 case 'voice':return voice()
 case 'removeBirth':
  return dialog('Remove Life in weeks?', '<p>This deletes your birth date and planning horizon from this vault. Your milestones, goals and bucket list will stay. Existing backups are unchanged.</p>'+btn('close','Cancel'),()=>{
   delete db.birth
   delete db.horizon
   change()
  },'Remove')
 case 'birth':return dialog('Life calendar',field('birth','Birth date',db.birth,'date','required min="1900-01-01" max="'+today()+'"')+field('horizon','Planning horizon in years',db.horizon??90,'number','min="1" max="150" required'),f=>{Object.assign(db,f);change()})
 case 'focus':db.timer={id:b,left:db.duration*60};save();go('Focus');return
 case 'customTimer':return customizeTimer()
 case 'length':return setTiming(Number(b),db.breakMinutes??5)
 case 'skipBreak':db.timer=null;return change()
 case 'reset':db.timer={id:db.timer?.id,rest:!!db.timer?.rest,left:(db.timer?.rest?(db.breakMinutes??5):db.duration)*60};return change()
 case 'start':db.timer??={};db.timer=db.timer.end?{...db.timer,left:remaining(),end:null}:{...db.timer,end:Date.now()+remaining()*1000};return change()
 case 'quiet':quiet=!quiet;break
 case 'widgets':return options([['widgets','Dashboard widgets',widgets]])
 case 'topics':return options([['topics','Topics',topics],['publishers','Publishers',publishers],['watch','Watchlist',indices]])
 case 'topic':topic=b;limit=25;break
 case 'prices':{
  const strip=document.querySelector('.ticker')
  strip.scrollBy({left:Number(b)*strip.clientWidth*.8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  return
 }
 case 'more':limit+=25;break
 case 'edition':edition=b;break
 case 'todayOnly':onlyToday=!onlyToday;limit=25;break
 case 'breaking':
  db.breaking=!db.breaking
  db.alertBaseline=(db.feed?.stories||[]).filter(breaking).map(headlineKey)
  change()
  notice(db.breaking?'In-app breaking alerts enabled when live news is on.':'Breaking alerts disabled.')
  return
 case 'online':db.online=!db.online;change();if(db.online)refreshNews();return
 case 'refresh':return refreshNews()
 case 'mark':{
 const url=decodeURIComponent(b)
 if(db.marks.some(m=>m.url===url))db.marks=db.marks.filter(m=>m.url!==url)
 else db.marks.push(db.feed.stories.find(m=>m.url===url))
 return change()}
 case 'notify':if(!('Notification'in window))return notice('No system notification support')
 db.notify=!db.notify&&(await Notification.requestPermission())==='granted'
 if(!db.notify&&Notification.permission==='denied')notice('Notifications blocked in browser settings.')
 return change()
 case 'backup':await queue;return download(localStorage.getItem(vault),'lifeos-'+today()+'.json','application/json')
 case 'restore':return restore()
 case 'ics':return ics(x)
 case 'snooze':db.sent[b]=Date.now()+600000;el.parentElement.remove();return save()
 case 'dismiss':if(b){db.sent[b]=0;save()}el.parentElement.remove();return
 }
 render()
})
function alertItem(title,id){
 const node=document.createElement('div')
 if(id){$(id)?.remove();node.id=id}
 node.innerHTML=esc(title)+' '+(id?btn('snooze:'+id,'+10 min','tiny'):'')+btn('dismiss:'+(id||''),'×','tiny')
 $('alerts').append(node)
 if(db.notify&&window.Notification?.permission==='granted')navigator.serviceWorker?.ready.then(r=>r.showNotification('LifeOS',{body:'A private reminder is ready.'})).catch(()=>{})
}
let previous=today(),lastCheck=0,lastAge=0,previousHour=new Date().getHours()
function tick(){
 if(!db||locked||!key||$('unlock'))return
 const now=Date.now(),d=today()
 if(now-activity>db.timeout*60000)return lock()
 if(previousHour!==new Date().getHours()){previousHour=new Date().getHours();applyTheme();if(page==='Dashboard')render()}
 if(previous!==d){if(day===previous)day=d;previous=d;render()}
 if($('clock'))$('clock').textContent=new Date().toLocaleTimeString('en-GB')
 for(const el of document.querySelectorAll('[data-time]')){
 const sec=Math.ceil((new Date(d+'T'+el.dataset.time)-now)/1000)
 el.textContent=sec>0?duration(sec):'Due'
 }
 if($('timer'))$('timer').textContent=duration(remaining())
 const headerTimer=document.querySelector('header [data-a="go:Focus"]')
 if(headerTimer&&db.timer)headerTimer.textContent=duration(remaining())
 if(db.timer?.end&&remaining()===0){
 if(!db.timer.rest)db.logs.push({minutes:db.duration,date:date(new Date(db.timer.end)),title:find(db.timer.id)?.title||'Focus'})
 const rest=db.breakMinutes??5
 alertItem(db.timer.rest?'Break complete':'Session complete · Start a '+rest+' min break')
 db.timer=db.timer.rest?null:{rest:true,left:rest*60};save()
 if(page==='Focus'||page==='Dashboard')render()
 else if(headerTimer)headerTimer.textContent=db.timer?duration(remaining()):'Focus'
 }
 for(const x of db.items){
 const id=x.id+'_'+d+'_'+(x.time||'').replace(':','')
 if(done(x,d)){ $(id)?.remove();continue }
 const due=x.reminder&&occurs(x,d)&&x.time&&x.time<=clock()||x.kind==='Decision'&&x.review===d||x.kind==='Time capsule'&&x.date===d
 if((due&&db.sent[id]===undefined)||(db.sent[id]>0&&db.sent[id]<=now)){
 db.sent[id]=db.sent[id]===undefined&&x.kind==='Task'?now+600000:0;save();alertItem(x.title,id)
 }
 }
 if(now-lastAge>=60000){
  if($('feedStatus'))$('feedStatus').textContent=newsStatus()
  lastAge=now
  document.querySelectorAll('[data-pub]').forEach(el=>el.textContent=age({time:Number(el.dataset.pub)}))
 }
 if(db.online&&!busy&&now-lastCheck>=300000){lastCheck=now;refreshNews()}
}
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').then(r=>r.update()).catch(()=>{})
fetch('./holidays.json').then(r=>r.json()).then(data=>{holidays=data;if(db&&page==='Calendar')render()}).catch(()=>{})
// The Firebase session and the derived cloud key exist only while unlocked.
let credentials=null, cloud=null, cloudTimer, cloudMessage=''
const cloudFields=['items','logs','marks','name','birth','horizon','theme','region','widgets','duration','breakMinutes','topics','publishers','watch']
function snapshot(source=db){
 return JSON.stringify(Object.fromEntries(cloudFields.filter(k=>Object.hasOwn(source,k)).map(k=>[k,source[k]])))
}
const pack=data=>btoa(Array.from(new Uint8Array(data),b=>String.fromCharCode(b)).join(''))
const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
const fingerprint=async plain=>pack(await crypto.subtle.digest('SHA-256',enc.encode(plain)))
function cloudCard(){
 const status=cloudMessage||(account?'Ready to connect':'Sign in with your verified account to sync')
 return card('Encrypted cloud sync','<small>Cloud Firestore · Mumbai, India</small><p id="cloudStatus" role="status">'+esc(status)+'</p>'+
  '<div class="stack">'+(cloud?btn('sync-now','Sync now','primary')+btn('sync-stop','Pause sync'):account?btn('sync-start','Connect sync','primary'):btn('account-in','Sign in to sync'))+'</div>'+
  '<p>Sync tasks, calendar, journals, habits, goals, focus history, saved stories and preferences. News cache, alerts and device permissions stay local.</p><small>Checks every minute while connected and unlocked. Locking pauses sync. Keep a separate backup.</small>')
}
function cloudStatus(text){
 cloudMessage=text
 if($('cloudStatus'))$('cloudStatus').textContent=text
}
function stopCloud(){
 clearTimeout(cloudTimer)
 cloud?.controller.abort()
 cloud=null
 cloudMessage=''
}
function scheduleCloud(){
 if(!cloud||locked||cloud.last===snapshot())return
 clearTimeout(cloudTimer)
 cloudTimer=setTimeout(()=>syncCloud(),1500)
}
async function cloudRequest(c,query='',sealed){
 if(cloud!==c||locked)throw Error()
 const auth=credentials
 const common={cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:c.controller.signal}
 if(Date.now()>auth.expires){
  const result=await fetch('https://securetoken.googleapis.com/v1/token?key='+firebaseWebKey,{
   ...common,method:'POST',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:auth.refresh})
  })
  if(!result.ok)throw Error('session')
  const fresh=await result.json()
  if(fresh.user_id!==account?.uid)throw Error('session')
  Object.assign(auth,{token:fresh.id_token,refresh:fresh.refresh_token,expires:Date.now()+3300000})
 }
 const url='https://firestore.googleapis.com/v1/projects/lifeos-private-tmxpth6/databases/(default)/documents/vaults/'+encodeURIComponent(account.uid)
 const response=await fetch(url+query,{...common,method:sealed?'PATCH':'GET',
  headers:{Authorization:'Bearer '+auth.token,...(sealed?{'Content-Type':'application/json'}:{})},
  body:sealed?JSON.stringify({fields:{sealed:{stringValue:sealed}}}):undefined})
 if(!sealed&&response.status===404)return null
 if([401,403].includes(response.status))throw Error('session')
 if(!response.ok)throw Error('retry')
 return response.json()
}
async function syncCloud(pass){
 const c=cloud
 if(!c||c.busy||locked||!account||!credentials)return
 c.busy=true
 cloudStatus('Checking for changes…')
 try{
  await queue
  const doc=await cloudRequest(c)
  if(cloud!==c)return
  const revision=doc?.updateTime
  const envelope=doc?JSON.parse(doc.fields.sealed.stringValue):null
  if(!c.key){
   c.salt=envelope?.salt||pack(random(16))
   c.key=await derive(pass,unpack(c.salt))
  }
  const algorithm={name:'AES-GCM',additionalData:enc.encode('LifeOS/v1/'+account.uid)}
  let incoming
  if(doc){
   try{
    if(envelope.salt!==c.salt)throw Error()
    const plain=await crypto.subtle.decrypt({...algorithm,iv:unpack(envelope.iv)},c.key,unpack(envelope.data))
    incoming=JSON.parse(new TextDecoder().decode(plain))
    if(!['items','logs','marks'].every(k=>Array.isArray(incoming[k])))throw Error()
   }catch{throw Error('passphrase')}
  }
  if(cloud!==c||locked)return
  const local=snapshot(),remote=doc?snapshot(incoming):null
  const hash=await fingerprint(local), previous=db.cloudBase
  if(cloud!==c||locked||local!==snapshot())return
  let pull=false
  if(doc&&remote!==local&&previous?.revision!==revision){
   if(modal.open||document.activeElement?.matches('input,textarea,select')){
    cloudStatus('Finish editing before syncing.');return
   }
   if(previous?.hash===hash)pull=true
   else{
    const choice=prompt('Versions differ. This device has '+db.items.length+' records. Mumbai has '+incoming.items.length+' records from '+new Date(revision).toLocaleString()+'. Type CLOUD to replace local synced records or DEVICE to replace cloud records. Cancel to pause and export a backup first.')
    if(!['CLOUD','DEVICE'].includes(choice)){stopCloud();cloudStatus('Paused. Both versions kept.');render();return}
    pull=choice==='CLOUD'
   }
  }
  let next=revision, finalHash=hash
  if(pull){
   finalHash=await fingerprint(remote)
   if(cloud!==c||locked||local!==snapshot()||modal.open)return
   for(const k of cloudFields)delete db[k]
   Object.assign(db,JSON.parse(remote))
   newsDefaults()
  }else if(local!==remote){
   const iv=random(12)
   const data=await crypto.subtle.encrypt({...algorithm,iv},c.key,enc.encode(local))
   const sealed=JSON.stringify({salt:c.salt,iv:pack(iv),data:pack(data)})
   if(sealed.length>950000)throw Error('size')
   if(local!==snapshot())return
   const condition=doc?'?currentDocument.updateTime='+encodeURIComponent(revision):'?currentDocument.exists=false'
   next=(await cloudRequest(c,condition,sealed)).updateTime
  }
  if(cloud!==c||locked)return
  c.last=pull?remote:local
  if(previous?.revision!==next||previous?.hash!==finalHash||pull){
   db.cloudBase={revision:next,hash:finalHash}
   await save()
   if(pull)render()
  }
  if(cloud===c)cloudStatus('Synced · '+new Date().toLocaleTimeString())
 }catch(error){
  if(cloud!==c)return
  const reason={session:'Sign in again with the verified owner account.',passphrase:'Unable to decrypt. Check your sync passphrase.',size:'Vault exceeds the sync limit. Export a backup.'}[error.message]
  if(reason||!c.key){
   stopCloud();cloudStatus(reason||'Could not connect. Check your network and reconnect.');render()
  }else cloudStatus('Sync pending. Retrying in one minute.')
 }finally{c.busy=false}
}
document.addEventListener('click',event=>{
 const action=event.target.closest('[data-a]')?.dataset.a
 if(!action?.startsWith('sync-')||!db||!account||locked)return
 if(action==='sync-now')return syncCloud()
 if(action==='sync-stop'){stopCloud();cloudStatus('Paused. Your encrypted cloud copy remains in Mumbai.');render();return}
 dialog('Connect encrypted sync','<p>Use the same separate passphrase on each device. LifeOS cannot recover it. Connecting uploads your encrypted records if no cloud copy exists.</p>'+
  field('phrase','Sync passphrase','','password','required minlength="14" autocomplete="off"')+
  field('confirm','Repeat sync passphrase','','password','required autocomplete="off"')+'<small id="syncError" class="warn"></small>',f=>{
   if(f.phrase!==f.confirm){$('syncError').textContent='Passphrases do not match.';return}
   modal.close();modal.replaceChildren()
   cloud={controller:new AbortController()}
   render();syncCloud(f.phrase)
  },'Connect and sync')
})
setInterval(()=>{if(!document.hidden)syncCloud()},60000)
window.addEventListener('online',()=>syncCloud())
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncCloud()})
gate()
setInterval(tick,1000)
document.addEventListener('visibilitychange',tick)
window.addEventListener('online',()=>{if(db?.online&&!locked&&!$('unlock'))refreshNews()})
