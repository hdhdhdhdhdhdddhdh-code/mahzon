/* SAT release management: same-origin metadata only. No database or auth storage access. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script || !window.isSecureContext || !/^https?:$/.test(location.protocol)) return;
  const root = new URL('../', script.src);
  const current = Number(document.querySelector('meta[name="sat-build"]')?.content);
  const currentVersion = document.querySelector('meta[name="sat-version"]')?.content || '';
  if (!Number.isSafeInteger(current) || current <= 0) return;
  const interval = 60000, reminder = 15*60000;
  let available = null, deferredUntil = 0, checking = false, applying = false, lastCheck = 0, blocked = false, lastFocus = null;
  let panel = null, shade = null, previousInert = new Map(), failureUntil = 0;
  const types = {optional:'تحديث عادي', important:'تحديث مهم', mandatory:'تحديث إجباري'};
  const el = (tag, cls, text) => { const n = document.createElement(tag); if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n; };
  function safety() {
    try {
      if (typeof window.SATUpdateSafety !== 'function') return 'لم يكتمل تحميل النظام. حاول مجدداً بعد قليل.';
      const busy = window.SATUpdateSafety(); if (busy) return busy;
      // Draft inputs in persistent forms, login, and stock reconciliation.
      const fields = document.querySelectorAll('#app input, #app textarea, #app select, #modalHost input, #modalHost textarea, #modalHost select');
      for (const f of fields) {
        if (f.disabled || f.readOnly || !f.getClientRects().length || f.type==='hidden' || f.type==='button' || f.type==='submit') continue;
        if (f.closest('form') || f.id==='reconNote748' || f.isContentEditable) {
          const dirty = f.type==='file' ? !!f.files?.length : ['checkbox','radio'].includes(f.type) ? f.checked!==f.defaultChecked : f.tagName==='SELECT' ? [...f.options].some((o,i)=>o.selected!==(o.defaultSelected || (!f.multiple && i===0 && ![...f.options].some(x=>x.defaultSelected)))) : f.value!==f.defaultValue;
          if(dirty) return 'توجد بيانات مدخلة لم تُحفظ. أكملها أو امسحها قبل التحديث.';
        }
      }
      if(document.activeElement?.matches('#app input, #app textarea, #app select, #app [contenteditable=true]')) return 'أنه إدخال البيانات أولاً.';
      return '';
    } catch(e){return 'تعذر التحقق من حالة العمل. حاول مرة أخرى.';}
  }
  function lock(on) {
    if(on===blocked)return;
    blocked=on;
    if(on){
      lastFocus=document.activeElement;
      for(const id of ['app','modalHost']){const n=document.getElementById(id);if(n){previousInert.set(n,n.inert);n.inert=true;}}
      shade.hidden=false;panel.classList.add('satUpdateRequired');panel.setAttribute('aria-modal','true');panel.setAttribute('role','dialog');panel.querySelector('button').focus();
    } else {
      for(const [n,v] of previousInert)n.inert=v;previousInert.clear();
      if(shade)shade.hidden=true;
      if(panel){panel.classList.remove('satUpdateRequired');panel.removeAttribute('aria-modal');panel.setAttribute('role','region');}
      if(lastFocus?.isConnected)lastFocus.focus();lastFocus=null;
    }
  }
  function valid(d){return d && Number.isSafeInteger(d.build) && d.build>0 && typeof d.version==='string' && d.version.length<=50 && Object.hasOwn(types,d.type) && Array.isArray(d.changes) && d.changes.length<=20 && d.changes.every(x=>typeof x==='string'&&x.length<=500);}
  async function getJSON(){
    const url=new URL('version.json',root);url.searchParams.set('_',Date.now());
    const res=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error'});
    if(!res.ok)throw Error('version unavailable');const d=await res.json();if(!valid(d))throw Error('invalid release');return d;
  }
  async function ready(d){
    // Confirm the new HTML actually reached hosting before offering a reload.
    const url=new URL('index.html',root);url.searchParams.set('_sat_probe',Date.now());
    const res=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error'});
    if(!res.ok)return false;
    const doc=new DOMParser().parseFromString(await res.text(),'text/html');
    return Number(doc.querySelector('meta[name="sat-build"]')?.content)===d.build && doc.querySelector('meta[name="sat-version"]')?.content===d.version;
  }
  function clear(){lock(false);panel?.remove();shade?.remove();panel=shade=null;}
  function draw(){
    if(!available){clear();return;}
    if(!panel){
      shade=el('div','satUpdateShade');shade.hidden=true;document.body.append(shade);
      panel=el('section','satUpdatePanel');panel.setAttribute('role','region');panel.setAttribute('aria-label','تحديث تطبيق SAT');panel.dir='rtl';
      document.body.append(panel);
    }
    const d=available;
    panel.replaceChildren();
    const head=el('div','satUpdateHead');const mark=el('span','satUpdateMark','↻');mark.setAttribute('aria-hidden','true');const h=el('div');h.append(el('strong','satUpdateTitle','يتوفر تحديث جديد'),el('small','satUpdateVersion',`${currentVersion} ← ${d.version}`));head.append(mark,h,el('span','satUpdateType '+d.type,types[d.type]));panel.append(head);
    if(d.changes.length){const list=el('ul','satUpdateChanges');d.changes.forEach(c=>list.append(el('li','',c)));panel.append(list);}
    panel.append(el('p','satUpdateInfo','سيُعاد تحميل التطبيق فقط. لا يتم حذف بيانات المخزون أو الحسابات المحفوظة.'));
    const status=el('p','satUpdateStatus');status.setAttribute('role','status');panel.append(status);
    const actions=el('div','satUpdateActions');const now=el('button','satUpdateNow','التحديث الآن');now.type='button';now.onclick=apply;actions.append(now);
    if(d.type!=='mandatory'){const later=el('button','satUpdateLater','لاحقاً');later.type='button';later.onclick=()=>{deferredUntil=Date.now()+(d.type==='important'?reminder:60*60000);clear();};actions.append(later);}
    panel.append(actions);tick();
  }
  function tick(){
    if(!available)return;
    if(!panel){if(Date.now()>=deferredUntil)draw();return;}
    const reason=safety(), mandatory=available.type==='mandatory';
    const status=panel.querySelector('.satUpdateStatus');
    const button=panel.querySelector('.satUpdateNow');
    const msg=applying?'جارٍ التحقق من جاهزية الإصدار…':reason|| (Date.now()<failureUntil?'تعذر التحقق من جاهزية التحديث. حاول بعد اكتمال النشر.':mandatory?'يلزم التحديث قبل متابعة العمل.':'يمكنك التحديث في الوقت المناسب.');
    if(status.textContent!==msg)status.textContent=msg;
    button.disabled=applying||!!reason;
    // Do not lock while working. No automatic reload, even for mandatory releases.
    if(mandatory && !reason && !applying && document.visibilityState==='visible')lock(true);
    else if(blocked && !mandatory && !applying)lock(false);
  }
  async function check(){
    if(checking||applying||!navigator.onLine||document.visibilityState!=='visible')return;
    checking=true;lastCheck=Date.now();
    try{
      const d=await getJSON();
      if(d.build<=current){available=null;deferredUntil=0;clear();return;}
      if(!await ready(d))return;
      const changed=!available||d.build!==available.build||d.type!==available.type||d.version!==available.version||JSON.stringify(d.changes)!==JSON.stringify(available.changes);
      available=d;
      if(changed){deferredUntil=0;if(blocked)lock(false);draw();}else tick();
    }catch(e){/* Offline, malformed or mid-deployment: retain current working app. */}
    finally{checking=false;}
  }
  async function apply(){
    if(applying||!available||safety())return;
    applying=true;tick();
    try{
      const d=await getJSON();if(d.build<=current||!await ready(d))throw Error('release not ready');
      if(safety())return;
      // Keep path, query, hash, origin and existing session/local storage intact.
      const dest=new URL(location.href);dest.searchParams.set('_sat_build',String(d.build));location.replace(dest.href);
    }catch(e){failureUntil=Date.now()+10000;applying=false;if(panel)panel.querySelector('.satUpdateStatus').textContent='تعذر التحقق من جاهزية التحديث. حاول بعد اكتمال النشر.';return;}
    finally{applying=false;}
  }
  const recheck=()=>{if(Date.now()-lastCheck>=5000)check();};
  window.addEventListener('online',recheck);window.addEventListener('focus',recheck);document.addEventListener('visibilitychange',recheck);
  setInterval(check,interval);setInterval(tick,700);check();
})();
