/* صيانة العربية - app logic */
const KEY='car_maint_v1';
const DEF_CATS=['صيانة دورية','إطارات','فرامل','كهرباء','تكييف','سمكرة ودهان','إصلاح عطل','أخرى'];
const DEF_EXP=['بنزين','كهرباء'];
let db=load(), tab='home', draft=null, detailId=null, moreMsg='', logCat='الكل', expCat='الكل', expMsg='';
const $=s=>document.querySelector(s);
const view=()=>$('#view');

function load(){
  try{const r=JSON.parse(localStorage.getItem(KEY));if(r&&r.v){r.services=r.services||[];r.parts=r.parts||[];r.deferred=r.deferred||[];r.expenses=r.expenses||[];r.expCats=r.expCats&&r.expCats.length?r.expCats:DEF_EXP.slice();if(r.fuel&&r.fuel.length){r.fuel.forEach(f=>r.expenses.push({id:f.id,cat:'بنزين',date:f.date,amount:f.amount}));r.fuel=[];}r.license=r.license||{issue:'',expiry:''};r.car=r.car||{name:'عربيتي',plate:''};r.cats=r.cats&&r.cats.length?r.cats:DEF_CATS.slice();
    r.services.forEach(s=>{if(!s.cat)s.cat=(DEF_CATS.indexOf(s.title)>=0?s.title:'أخرى');});return r;}}catch(e){}
  return {v:1,car:{name:'عربيتي',plate:''},license:{issue:'',expiry:''},services:[],parts:[],deferred:[],expenses:[],expCats:DEF_EXP.slice(),cats:DEF_CATS.slice()};
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){alert('مش قادر يحفظ: مساحة التخزين مليانة. امسح صورة فاتورة قديمة أو اعمل تصدير للنسخة.');}}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function num(n){n=Number(n||0);return n.toLocaleString('en-US',{maximumFractionDigits:2});}
function money(n){return num(Math.round(Number(n||0)))+' ج.م';}
function nw(s){return '<span style="white-space:nowrap">'+s+'</span>';}
function fmtMonth(k){if(!k)return '—';const p=k.split('-');return p[1]+'/'+p[0];}
function monthKey(iso){return (iso||'').slice(0,7);}
function expCats(){return (db.expCats&&db.expCats.length)?db.expCats:DEF_EXP.slice();}
function expSum(l){return (l||[]).reduce((t,e)=>t+(+e.amount||0),0);}
function expList(cat){const l=(db.expenses||[]).filter(e=>cat==='الكل'||e.cat===cat);return l.slice().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));}
function expMonthSum(l,m){return expSum((l||[]).filter(e=>monthKey(e.date)===m));}
function todayISO(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fmtDate(iso){if(!iso)return '—';const p=iso.split('-');return p[2]+'/'+p[1]+'/'+p[0];}
function monthsBetween(isoA,isoB){if(!isoA||!isoB)return 0;const a=new Date(isoA),b=new Date(isoB);let m=(b.getFullYear()-a.getFullYear())*12+(b.getMonth()-a.getMonth());if(b.getDate()<a.getDate())m--;return Math.max(0,m);}
function daysBetween(isoA,isoB){if(!isoA||!isoB)return 0;return Math.round((new Date(isoB)-new Date(isoA))/86400000);}
function norm(s){return String(s||'').trim().replace(/\s+/g,' ').toLowerCase();}
function curOdo(){let m=0;db.services.forEach(s=>{m=Math.max(m,+s.odo||0)});return m||+db.car.odo||0;}
function sortedServices(){return db.services.slice().sort((a,b)=>(a.date<b.date?1:a.date>b.date?-1:(+b.odo||0)-(+a.odo||0)));}
function partsTotal(s){return (s.parts||[]).reduce((t,p)=>t+(+p.price||0)*(+p.qty||1),0);}
function svcTotal(s){return partsTotal(s)+(+s.labor||0);}
function allTotals(){let p=0,l=0;db.services.forEach(s=>{p+=partsTotal(s);l+=+s.labor||0});return {parts:p,labor:l,total:p+l,count:db.services.length};}
function partHistory(name,skipId){const n=norm(name),out=[];if(!n)return out;
  db.services.forEach(s=>{if(skipId&&s.id===skipId)return;(s.parts||[]).forEach(p=>{if(norm(p.name)===n)out.push({s,p});});});
  out.sort((a,b)=>(a.s.date<b.s.date?-1:a.s.date>b.s.date?1:(+a.s.odo||0)-(+b.s.odo||0)));
  return out;}
function openDeferred(){return db.deferred.filter(d=>!d.done);}
function partMeta(){
  const m={};
  db.services.forEach(s=>(s.parts||[]).forEach(p=>{
    const k=norm(p.name); if(!k)return;
    const e=m[k]||(m[k]={name:p.name,date:'',odo:0,count:0});
    e.count++;
    if(!e.date||s.date>e.date||(s.date===e.date&&(+s.odo||0)>e.odo)){e.date=s.date;e.odo=+s.odo||0;e.name=p.name;}
  }));
  return m;
}
function partSuggestions(q){
  const m=partMeta();
  const used=Object.keys(m).map(k=>m[k]).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
  const nq=norm(q);
  if(nq)return used.filter(x=>norm(x.name).indexOf(nq)>=0);
  const seen={};used.forEach(x=>seen[norm(x.name)]=1);
  const rest=db.parts.filter(p=>!seen[norm(p.name)]).map(p=>({name:p.name,date:'',odo:0,count:0}));
  return used.concat(rest);
}
function pickerInner(i){
  const q=(draft.parts[i]||{}).name||'';
  const list=partSuggestions(q);
  const typed=q.trim();
  let h='<div class="picker-h">قطع غيّرتها قبل كده — الأحدث الأول</div>';
  if(!list.length)h+='<div class="empty" style="padding:6px 0">لسه مفيش قطع مسجلة، اكتب اسمها وخلاص.</div>';
  list.slice(0,12).forEach(x=>{
    h+='<button class="pk" data-act="pick" data-i="'+i+'" data-name="'+esc(x.name)+'">'+esc(x.name)+
       (x.date?'<span>آخر مرة '+fmtDate(x.date)+' · '+num(x.odo)+' كم · '+x.count+' مرة</span>':'<span>في القائمة، لسه ماتغيرتش</span>')+'</button>';
  });
  const isNew=typed&&!list.some(x=>norm(x.name)===norm(typed));
  if(isNew)h+='<button class="pk newp" data-act="picknew" data-i="'+i+'">قطعة جديدة: '+esc(typed)+'</button>';
  return h;
}
function showPicker(i){
  document.querySelectorAll('.picker').forEach(e=>{e.style.display='none';});
  const el=document.getElementById('picker'+i);
  if(el){el.innerHTML=pickerInner(i);el.style.display='block';}
}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

/* ---------- header / nav ---------- */
function setTab(t){tab=t;draft=null;detailId=null;document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));render();window.scrollTo(0,0);}
function render(){
  const n=openDeferred().length;
  const hb=document.querySelector('#nav button[data-tab="home"]');
  if(hb){const ic=hb.querySelector('.ic');hb.innerHTML=(ic?ic.outerHTML:'')+'الرئيسية'+(n?'<span class="badge-n">'+n+'</span>':'');}
  if(tab==='home')renderHome();
  else if(tab==='service')renderService();
  else if(tab==='exp')renderExpenses();
  else if(tab==='log')renderLog();
  else if(tab==='parts')renderParts();
  else if(tab==='more')renderMore();
}

/* ---------- HOME ---------- */
function renderHome(){
  const t=allTotals(), odo=curOdo(), ss=sortedServices(), last=ss[0];
  const _m=monthKey(todayISO());
  const mSvc=ss.filter(s=>monthKey(s.date)===_m).reduce((a,s)=>a+svcTotal(s),0);
  const mExp=expMonthSum(db.expenses||[],_m);
  const expAll=expSum(db.expenses||[]);
  let alerts='';
  const lic=db.license||{};
  if(lic.expiry){const d=daysBetween(todayISO(),lic.expiry);
    if(d<0)alerts+='<div class="hint warn">رخصة العربية منتهية من '+Math.abs(d)+' يوم (انتهت '+fmtDate(lic.expiry)+').</div>';
    else if(d<=60)alerts+='<div class="hint warn">رخصة العربية تنتهي بعد '+d+' يوم ('+fmtDate(lic.expiry)+') — جدّدها.</div>';}
  const deferred=openDeferred();
  let h='<div class="card"><h2><span>'+esc(db.car.name||'عربيتي')+'</span><span class="pill">'+num(odo)+' كم</span></h2>'+alerts+
    '<div class="stat" style="background:#e8f3f0;padding:12px"><b style="font-size:23px">'+money(t.total+expAll)+'</b><span>الإجمالي الكلي (صيانة + مصاريف)</span></div>'+
    '<div style="margin-top:10px">'+
      '<div class="totbox"><span>صيانة</span><b>'+money(t.total)+'</b></div>'+
      '<div class="totbox" style="padding-right:16px"><span class="muted">قطع غيار</span><span class="muted">'+money(t.parts)+'</span></div>'+
      '<div class="totbox" style="padding-right:16px"><span class="muted">مصنعية</span><span class="muted">'+money(t.labor)+'</span></div>'+
      expCats().map(c=>'<div class="totbox"><span>'+esc(c)+'</span><b>'+money(expSum((db.expenses||[]).filter(e=>e.cat===c)))+'</b></div>').join('')+
      '<div class="totbox" style="border-top:1px solid #e5eeeb;margin-top:6px;padding-top:6px"><span><b>الإجمالي الكلي</b></span><b>'+money(t.total+expAll)+'</b></div>'+
    '</div>'+
    '<div class="muted" style="margin-top:8px">'+t.count+' صيانة · آخر صيانة '+(last?fmtDate(last.date):'—')+'</div>'+
    '<div class="muted" style="margin-top:2px">الشهر ده ('+fmtMonth(_m)+'): صيانة '+nw(money(mSvc))+' · مصاريف '+nw(money(mExp))+' · الإجمالي '+nw(money(mSvc+mExp))+'</div></div>';

  h+='<div class="card"><h2><span>الصيانة الجاية</span><span class="pill '+(deferred.length?'amber':'green')+'">'+deferred.length+' حاجة</span></h2>';
  if(!deferred.length)h+='<div class="empty">مفيش حاجة مؤجلة. أي حاجة تأجلها في صيانة هتظهر هنا لحد ما تتعمل.</div>';
  else{deferred.forEach(d=>{h+='<div class="list-item"><div><div class="t">'+esc(d.name)+'</div><div class="s">'+(d.note?esc(d.note)+' · ':'')+'اتأجلت '+fmtDate(d.addedAt)+(d.fromOdo?' عند '+num(d.fromOdo)+' كم':'')+'</div></div><span class="pill amber">مؤجل</span></div>';});
    h+='<button class="ghost sm" data-act="newservice" style="width:100%;margin-top:8px">اعمل صيانة وخلّيها تتعمل</button>';}
  h+='</div>';

  h+='<div class="card"><h2><span>الرخصة</span><button class="ghost sm" data-act="lic">تعديل</button></h2>'+
    '<div class="grid2"><div class="stat"><b>'+(lic.issue?fmtDate(lic.issue):'—')+'</b><span>تاريخ الإصدار</span></div>'+
    '<div class="stat"><b>'+(lic.expiry?fmtDate(lic.expiry):'—')+'</b><span>تاريخ الانتهاء</span></div></div>'+
    '<div class="muted" style="margin-top:6px">تنبيه قبل الانتهاء بشهرين.</div></div>';

  h+='<div class="card"><h2><span>آخر الصيانات</span><button class="ghost sm" data-act="tab" data-tab="log">السجل كله</button></h2>';
  if(!ss.length)h+='<div class="empty">لسه مفيش صيانات مسجلة. دوس ➕ وابدأ.<br>لو عندك ورق قديم، سجّل كل صيانة بتاريخها القديم وقراءة العداد.</div>';
  ss.slice(0,3).forEach(s=>{h+='<div class="list-item" data-act="detail" data-id="'+s.id+'"><div><div class="t">'+esc(s.cat||'أخرى')+(s.title?' — '+esc(s.title):'')+' · '+fmtDate(s.date)+'</div><div class="s">'+num(s.odo)+' كم · '+(s.parts||[]).length+' قطعة'+(s.photos&&s.photos.length?' · صور: '+s.photos.length:'')+'</div></div><span class="pill">'+money(svcTotal(s))+'</span></div>';});
  h+='</div>';
  view().innerHTML=h;
}

/* ---------- SERVICE FORM ---------- */
function newDraft(s){
  const odo=curOdo();
  if(s){
    const c=JSON.parse(JSON.stringify(s));
    c.parts=(c.parts&&c.parts.length)?c.parts:[{name:'',qty:1,price:''}];
    c.photos=c.photos||[];c.deferredDone=c.deferredDone||[];c.deferredNew=[''];
    c.isNew=false;if(c.labor==null)c.labor='';if(!c.cat)c.cat='أخرى';if(!c.title)c.title='';
    return c;
  }
  return {id:uid(),date:todayISO(),odo:odo||'',cat:'صيانة دورية',title:'',shop:'',labor:'',parts:[{name:'',qty:1,price:''}],photos:[],notes:'',deferredDone:[],deferredNew:[''],isNew:true};
}
function renderService(){
  if(!draft)draft=newDraft(null);
  const d=draft, isNew=!!d.isNew;
  let h='<div class="card"><h2><span>'+(isNew?'صيانة جديدة':'تعديل صيانة')+'</span></h2>'+
    '<div class="row"><div><label>التاريخ</label><input type="date" data-f="date" value="'+esc(d.date)+'"></div>'+
    '<div><label>قراءة العداد (كم)</label><input type="number" inputmode="numeric" data-f="odo" value="'+esc(d.odo)+'" placeholder="مثال 85000"></div></div>'+
    '<div class="row"><div><label>النوع (كاتيجوري)</label><select data-f="cat">'+db.cats.map(c=>'<option'+(c===d.cat?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div>'+
    '<div><label>مكان الصيانة</label><input data-f="shop" value="'+esc(d.shop)+'" placeholder="اسم المركز أو الميكانيكي"></div></div>'+
    '<button class="ghost sm" data-act="addcat" style="margin-top:6px">+ نوع جديد</button></div>';

  h+='<div class="card"><h2><span>قطع الغيار</span><span class="muted">'+(d.parts.length)+' قطعة</span></h2>';
  d.parts.forEach((p,i)=>{
    const hist=partHistory(p.name,d.isNew?'':d.id);
    let hint='';
    if(hist.length){
      const last=hist[hist.length-1], prevOdo=+last.s.odo||0, cur=+d.odo||curOdo();
      const km=cur&&prevOdo?Math.max(0,cur-prevOdo):0, mo=monthsBetween(last.s.date,d.date||todayISO());
      hint='<div class="hint">آخر مرة: '+fmtDate(last.s.date)+' عند '+num(prevOdo)+' كم — عدّى '+num(km)+' كم و '+mo+' شهر'+(last.price?' · سعرها آخر مرة '+money(last.price):'')+'</div>';
    }
    h+='<div class="partrow"><div><label'+(i?' style="visibility:hidden"':'')+'>القطعة</label><input data-p="'+i+'" data-pf="name" value="'+esc(p.name)+'" placeholder="دوس تختار من قطعك"></div>'+
      '<div><label'+(i?' style="visibility:hidden"':'')+'>عدد</label><input type="number" inputmode="numeric" data-p="'+i+'" data-pf="qty" value="'+esc(p.qty)+'"></div>'+
      '<div><label'+(i?' style="visibility:hidden"':'')+'>سعر القطعة</label><input type="number" inputmode="numeric" data-p="'+i+'" data-pf="price" value="'+esc(p.price)+'" placeholder="0"></div>'+
      '<button class="x" data-act="delpart" data-i="'+i+'">✕</button></div>'+
      '<div class="picker" id="picker'+i+'" style="display:none"></div>'+hint;
  });

    '<div class="row" style="margin-top:4px"><button class="ghost" data-act="addpart">أضف قطعة</button><button class="ghost" data-act="addcatalog">أضف قطعة جديدة للقائمة</button></div></div>';

  const dq=openDeferred();
  if(dq.length){h+='<div class="card"><h2><span>حاجات كانت مؤجلة للصيانة دي</span><span class="pill amber">'+dq.length+'</span></h2>'+
    '<div class="muted" style="margin-bottom:4px">عملت إيه منها في الصيانة دي؟ علّم على اللي اتعمل، وهيتضاف في قطع الصيانة ويتشال من المؤجل.</div>';
    dq.forEach(x=>{const done=d.deferredDone.indexOf(x.id)>=0||d.deferredDone.some(n=>norm(n)===norm(x.name));
      h+='<label class="chk"><input type="checkbox" data-act="dcheck" data-id="'+x.id+'" data-name="'+esc(x.name)+'"'+(done?' checked':'')+'><span>اتعملت: '+esc(x.name)+(x.note?' <span class="muted">('+esc(x.note)+')</span>':'')+'</span></label>';});
    h+='<div class="muted">اللي تعلّمه هيتسجل إنه اتعمل في الصيانة دي ويتشال من المؤجل.</div></div>';}

  h+='<div class="card"><h2><span>حاجة تتأجل للصيانة الجاية</span></h2>';
  d.deferredNew.forEach((v,i)=>{h+='<input data-dn="'+i+'" value="'+esc(v)+'" placeholder="مثال: تيل فرامل خلفي محتاج تغيير" style="margin-bottom:6px">';});
  h+='<button class="ghost sm" data-act="adddeferred">أضف حاجة مؤجلة</button></div>';

  h+='<div class="card"><h2><span>المصنعية وصورة الفاتورة</span></h2>'+
    '<label>المصنعية (ج.م)</label><input type="number" inputmode="numeric" data-f="labor" value="'+esc(d.labor)+'" placeholder="0">'+
    '<label>صورة الفاتورة / الإيصال</label><input type="file" accept="image/*" multiple data-act="photos">'+
    (d.photos.length?'<div class="photos">'+d.photos.map((ph,i)=>'<div class="wrap"><img src="'+ph+'"><button class="del" data-act="delphoto" data-i="'+i+'">✕</button></div>').join('')+'</div>':'')+
    '</div>';

  const pt=partsTotal(d), tt=pt+(+d.labor||0);
  h+='<div class="card"><div class="totbox"><span>إجمالي القطع</span><b>'+money(pt)+'</b></div>'+
    '<div class="totbox"><span>المصنعية</span><b>'+money(d.labor)+'</b></div>'+
    '<div class="totbox" style="border-top:1px solid #eef2f1;margin-top:4px;padding-top:8px"><span>الإجمالي</span><span class="big">'+money(tt)+'</span></div>'+
    '<button data-act="saveservice" style="width:100%;margin-top:10px;padding:14px">حفظ الصيانة</button>'+
    (isNew?'':'<button class="danger" data-act="delservice" data-id="'+d.id+'" style="width:100%;margin-top:8px">حذف الصيانة</button>')+
    '<button class="ghost" data-act="tab" data-tab="home" style="width:100%;margin-top:8px">إلغاء</button></div>';
  view().innerHTML=h;
}

/* ---------- LOG + DETAIL ---------- */
/* ---------- EXPENSES ---------- */
function renderExpenses(){
  const t=allTotals(), m=monthKey(todayISO()), cats=expCats(), all=db.expenses||[];
  const expAll=expSum(all), kulli=t.total+expAll;
  const mSvc=db.services.filter(s=>monthKey(s.date)===m).reduce((a,s)=>a+svcTotal(s),0);
  const mExp=expMonthSum(all,m);
  const sel=expCat, isSvc=sel==='صيانة';
  const list=isSvc?[]:expList(sel);
  const selTotal=isSvc?t.total:expSum(list);
  const selMonth=isSvc?mSvc:expMonthSum(list,m);
  const selCount=isSvc?db.services.length:list.length;
  const byM={};
  if(isSvc){db.services.forEach(s=>{const k=monthKey(s.date);if(!k)return;byM[k]=byM[k]||{t:0,n:0};byM[k].t+=svcTotal(s);byM[k].n++;});}
  else{list.forEach(e=>{const k=monthKey(e.date);if(!k)return;byM[k]=byM[k]||{t:0,n:0};byM[k].t+=+e.amount||0;byM[k].n++;});}
  const mk=Object.keys(byM).sort().reverse();
  const fuelT=expSum(all.filter(e=>e.cat==='بنزين'));
  const pills=['الكل','صيانة'].concat(cats).map(c=>'<button class="sm" data-act="expcat" data-cat="'+esc(c)+'" style="'+(c===sel?'':'background:#e6efed;color:#0f6b5c')+'">'+esc(c)+'</button>').join(' ');
  let h='<div class="card"><h2><span>سجّل مصروف</span></h2>'+
    '<div class="row"><div><label>المبلغ (ج.م)</label><input type="number" inputmode="numeric" id="expAmount" placeholder="مثال 500"></div>'+
    '<div><label>التاريخ</label><input type="date" id="expDate" value="'+todayISO()+'"></div></div>'+
    '<label>القسم</label><select id="expCatSel">'+cats.map(c=>'<option'+(c===sel?' selected':'')+'>'+esc(c)+'</option>').join('')+'<option value="__new">+ قسم جديد</option></select>'+
    '<button data-act="addexp" style="width:100%;margin-top:10px">سجّل المصروف</button>'+
    (expMsg?'<div class="hint" style="margin-top:8px">'+esc(expMsg)+'</div>':'')+'</div>';
  h+='<div class="card"><h2><span>الأقسام</span></h2><div style="display:flex;gap:6px;flex-wrap:wrap">'+pills+'</div>'+
    '<div class="muted" style="margin-top:9px">الإجمالي الكلي: صيانة '+money(t.total)+' + مصاريف '+money(expAll)+' = <b>'+money(kulli)+'</b></div>'+
    (sel!=='الكل'&&!isSvc?'<button class="ghost sm" data-act="delexpcat" data-cat="'+esc(sel)+'" style="margin-top:8px">حذف قسم «'+esc(sel)+'»</button>':'')+'</div>';
  h+='<div class="card"><h2><span>'+(sel==='الكل'?'كل المصاريف':esc(sel))+'</span><span class="pill">'+money(selTotal)+'</span></h2>'+
    '<div class="grid2"><div class="stat"><b>'+money(selTotal)+'</b><span>'+(isSvc?'إجمالي الصيانة':sel==='الكل'?'مصاريف (غير الصيانة)':'إجمالي القسم')+'</span></div>'+
    '<div class="stat"><b>'+money(selMonth)+'</b><span>الشهر ده ('+fmtMonth(m)+')</span></div>'+
    '<div class="stat"><b>'+selCount+'</b><span>'+(isSvc?'عدد الصيانات':'عدد الحركات')+'</span></div>'+
    '<div class="stat"><b>'+money(kulli)+'</b><span>الإجمالي الكلي</span></div></div>'+
    (sel==='الكل'?'<div class="muted" style="margin-top:8px">صيانة '+money(t.total)+' · بنزين '+money(fuelT)+' · باقي الأقسام '+money(expAll-fuelT)+'</div>':'')+
    '<div class="muted" style="margin-top:6px">الشهر ده: صيانة '+money(mSvc)+' · مصاريف '+money(mExp)+'</div>'+
    (isSvc?'<div class="muted" style="margin-top:6px">الصيانة بتتسجل من تاب «صيانة» بتفاصيلها وقطعها، وهنا بتظهر كقسم لوحده.</div>':'')+'</div>';
  if(mk.length)h+='<div class="card"><h2><span>بالشهر</span></h2><table><tr><th>شهر</th><th>'+(isSvc?'صيانات':'حركات')+'</th><th>المجموع</th></tr>'+
    mk.map(k=>'<tr><td>'+fmtMonth(k)+'</td><td>'+byM[k].n+'</td><td><b>'+money(byM[k].t)+'</b></td></tr>').join('')+'</table></div>';
  h+='<div class="card"><h2><span>الحركات</span><span class="muted">'+selCount+'</span></h2>';
  if(isSvc){
    const ss=sortedServices();
    h+=ss.length?ss.map(s=>'<div class="list-item" data-act="detail" data-id="'+s.id+'"><div><div class="t">'+esc(s.cat||'أخرى')+(s.title?' — '+esc(s.title):'')+'</div><div class="s">'+fmtDate(s.date)+' · '+num(s.odo)+' كم</div></div><span class="pill">'+money(svcTotal(s))+'</span></div>').join(''):'<div class="empty">لسه مفيش صيانات مسجلة.</div>';
  } else {
    h+=list.length?list.map(e=>'<div class="list-item"><div><div class="t">'+money(e.amount)+'</div><div class="s">'+fmtDate(e.date)+(sel==='الكل'?' · '+esc(e.cat):'')+'</div></div><button class="ghost sm" data-act="delexp" data-id="'+e.id+'">حذف</button></div>').join(''):'<div class="empty">مفيش مصاريف في القسم ده. سجّل أول مصروف من فوق.</div>';
  }
  h+='</div>';
  view().innerHTML=h;
}

function renderLog(){
  if(detailId){const s=db.services.find(x=>x.id===detailId);if(s)return renderDetail(s);detailId=null;}
  const t=allTotals(), ss=sortedServices();
  let h='<div class="card"><h2><span>السجل</span><span class="pill">'+t.count+' صيانة</span></h2>'+
    '<div class="grid3"><div class="stat"><b>'+money(t.parts)+'</b><span>إجمالي القطع</span></div>'+
    '<div class="stat"><b>'+money(t.labor)+'</b><span>إجمالي المصنعية</span></div>'+
    '<div class="stat"><b>'+money(t.total)+'</b><span>الإجمالي</span></div></div></div>';
  h+='<div style="display:flex;gap:6px;overflow-x:auto;padding:2px 2px 8px">'+['الكل'].concat(db.cats).map(c=>'<button class="'+(logCat===c?'':'ghost')+' sm" data-act="filter" data-cat="'+esc(c)+'" style="flex:0 0 auto">'+esc(c)+'</button>').join('')+'</div>';
  const shown=logCat==='الكل'?ss:ss.filter(s=>(s.cat||'أخرى')===logCat);
  if(!ss.length)h+='<div class="card"><div class="empty">مفيش صيانات مسجلة.</div></div>';
  if(ss.length&&!shown.length)h+='<div class="card"><div class="empty">مفيش صيانات في النوع ده.</div></div>';
  let year='';
  h+='<div class="card">';
  shown.forEach(s=>{
    const y=(s.date||'').slice(0,4);
    if(y!==year){year=y;h+='<div class="muted" style="margin:10px 0 2px;font-weight:700">سنة '+y+'</div>';}
    h+='<div class="list-item" data-act="detail" data-id="'+s.id+'"><div><div class="t">'+esc(s.cat||'أخرى')+(s.title?' — '+esc(s.title):'')+' · '+fmtDate(s.date)+'</div>'+
      '<div class="s">'+num(s.odo)+' كم · قطع '+money(partsTotal(s))+' · مصنعية '+money(s.labor)+(s.photos&&s.photos.length?' · صور: '+s.photos.length:'')+'</div></div>'+
      '<span class="pill">'+money(svcTotal(s))+'</span></div>';
  });
  h+='</div>';
  view().innerHTML=h;
}
function renderDetail(s){
  const hist=partHistory;
  let h='<div class="card"><h2><span>'+esc(s.cat||'أخرى')+'</span><span class="pill">'+money(svcTotal(s))+'</span></h2>'+
    (s.title?'<div class="muted" style="margin-bottom:8px">'+esc(s.title)+'</div>':'')+
    '<div class="grid2"><div class="stat"><b>'+fmtDate(s.date)+'</b><span>التاريخ</span></div>'+
    '<div class="stat"><b>'+num(s.odo)+' كم</b><span>قراءة العداد</span></div></div>'+
    (s.shop?'<div class="muted" style="margin-top:6px">'+esc(s.shop)+'</div>':'')+'</div>';
  h+='<div class="card"><h3>قطع الغيار</h3>';
  if(!(s.parts||[]).length)h+='<div class="empty">مفيش قطع مسجلة.</div>';
  else{h+='<table><tr><th>القطعة</th><th>عدد</th><th>سعر</th><th>إجمالي</th></tr>'+
    s.parts.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+num(p.qty||1)+'</td><td>'+money(p.price)+'</td><td>'+money((+p.price||0)*(+p.qty||1))+'</td></tr>').join('')+
    '<tr><td colspan="3"><b>إجمالي القطع</b></td><td><b>'+money(partsTotal(s))+'</b></td></tr></table>';}
  h+='<div class="totbox" style="margin-top:8px"><span>المصنعية</span><b>'+money(s.labor)+'</b></div>'+
     '<div class="totbox" style="border-top:1px solid #eef2f1;padding-top:8px"><span>إجمالي الصيانة</span><span class="big">'+money(svcTotal(s))+'</span></div></div>';
  if(s.notes)h+='<div class="card"><h3>ملاحظات</h3><div>'+esc(s.notes).replace(/\n/g,'<br>')+'</div></div>';
  if(s.photos&&s.photos.length)h+='<div class="card"><h3>صور الفاتورة</h3><div class="photos">'+s.photos.map(p=>'<img src="'+p+'">').join('')+'</div></div>';
  if((s.deferredDone||[]).length||(s.deferredAdded||[]).length){
    h+='<div class="card"><h3>المؤجل</h3>';
    (s.deferredDone||[]).forEach(n=>{const dd=db.deferred.find(x=>x.id===n);const nm=dd?dd.name:n;h+='<div class="list-item"><span>'+esc(nm)+'</span><span class="pill green">اتعملت</span></div>';});
    (s.deferredAdded||[]).forEach(n=>h+='<div class="list-item"><span>'+esc(n)+'</span><span class="pill amber">للمرة الجاية</span></div>');
    h+='</div>';}
  h+='<div class="card"><div class="row"><button data-act="edit" data-id="'+s.id+'">تعديل</button>'+
    '<button class="ghost" data-act="tab" data-tab="log">رجوع للسجل</button></div></div>';
  view().innerHTML=h;
}

/* ---------- PARTS ---------- */
function renderParts(){
  const rows=db.parts.slice().sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  const odo=curOdo(), td=todayISO();
  let h='<div class="card"><h2><span>قائمة القطع</span><span class="pill">'+rows.length+'</span></h2>'+
    '<label>اسم القطعة</label><input id="np" placeholder="مثال: فلتر زيت">'+
    '<button data-act="addcatalog2" style="width:100%;margin-top:8px">أضف القطعة للقائمة</button>'+
    '<div class="muted" style="margin-top:8px">أي قطعة تكتبها في صيانة بتتسجل هنا أوتوماتيك.</div></div>';
  if(!rows.length)h+='<div class="card"><div class="empty">القائمة فاضية.</div></div>';
  else{
    h+='<div class="card"><h2><span>عمر القطع</span></h2>';
    rows.forEach(p=>{
      const hs=partHistory(p.name);
      if(!hs.length){h+='<div class="list-item"><div><div class="t">'+esc(p.name)+'</div><div class="s">لسه ماتغيرتش</div></div>'+
        '<button class="ghost sm" data-act="delpart2" data-id="'+p.id+'">حذف</button></div>';return;}
      const last=hs[hs.length-1].s, lo=+last.odo||0, km=odo&&lo?Math.max(0,odo-lo):0, mo=monthsBetween(last.date,td);
      h+='<div class="list-item"><div><div class="t">'+esc(p.name)+'</div>'+
        '<div class="s">اتغيرت '+hs.length+' مرة · آخر مرة '+fmtDate(last.date)+' عند '+num(lo)+' كم</div>'+
        '<div class="s">عدّى '+num(km)+' كم و '+mo+' شهر</div></div>'+
        '<button class="ghost sm" data-act="delpart2" data-id="'+p.id+'">حذف</button></div>';
    });
    h+='</div>';
  }
  view().innerHTML=h;
}

/* ---------- REPORTS / SETTINGS ---------- */
function renderMore(){
  const t=allTotals(), ss=sortedServices();
  const odos=ss.map(s=>+s.odo||0).filter(x=>x>0);
  const km=odos.length>1?Math.max.apply(null,odos)-Math.min.apply(null,odos):0;
  const cpk=km>0?t.total/km:0;
  const years={};
  ss.forEach(s=>{const y=(s.date||'').slice(0,4);years[y]=years[y]||{p:0,l:0};years[y].p+=partsTotal(s);years[y].l+=+s.labor||0;});
  const ykeys=Object.keys(years).sort().reverse();
  const partSpend={};
  ss.forEach(s=>(s.parts||[]).forEach(p=>{const k=norm(p.name);if(!k)return;partSpend[k]=partSpend[k]||{name:p.name,t:0,n:0};partSpend[k].t+=(+p.price||0)*(+p.qty||1);partSpend[k].n++;}));
  const top=Object.values(partSpend).sort((a,b)=>b.t-a.t).slice(0,6);
  const maxTop=top.length?top[0].t:1;
  const expAllR=db.expenses||[], expTotalR=expSum(expAllR), kulliR=t.total+expTotalR, mNow=monthKey(todayISO());
  const mSvcR=ss.filter(s=>monthKey(s.date)===mNow).reduce((a,s)=>a+svcTotal(s),0), mExpR=expMonthSum(expAllR,mNow);
  let h='<div class="card"><h2><span>ملخص المصاريف</span></h2>'+
    '<div class="grid2"><div class="stat"><b>'+money(kulliR)+'</b><span>الإجمالي الكلي</span></div>'+
    '<div class="stat"><b>'+money(mSvcR+mExpR)+'</b><span>الشهر ده ('+fmtMonth(mNow)+')</span></div>'+
    '<div class="stat"><b>'+money(t.total)+'</b><span>صيانة</span></div>'+
    '<div class="stat"><b>'+money(expTotalR)+'</b><span>مصاريف تانية</span></div>'+
    '<div class="stat"><b>'+(t.count?money(t.total/t.count):'—')+'</b><span>متوسط الصيانة</span></div>'+
    '<div class="stat"><b>'+(cpk?num(cpk)+' ج.م':'—')+'</b><span>تكلفة الكيلومتر</span></div></div>'+
    '<div class="muted" style="margin-top:8px">المسافة المسجلة: '+num(km)+' كم</div></div>';
  const fM={};expAllR.forEach(e=>{const k=monthKey(e.date);if(!k)return;fM[k]=(fM[k]||0)+(+e.amount||0)});
  const sM={};ss.forEach(s=>{const k=monthKey(s.date);if(!k)return;sM[k]=(sM[k]||0)+svcTotal(s)});
  const allM=Array.from(new Set(Object.keys(fM).concat(Object.keys(sM)))).sort().reverse();
  if(allM.length){
    h+='<div class="card"><h2><span>الصيانة والمصاريف بالشهر</span></h2><table><tr><th>شهر</th><th>صيانة</th><th>مصاريف</th><th>إجمالي</th></tr>'+
      allM.map(k=>'<tr><td>'+fmtMonth(k)+'</td><td>'+money(sM[k]||0)+'</td><td>'+money(fM[k]||0)+'</td><td><b>'+money((sM[k]||0)+(fM[k]||0))+'</b></td></tr>').join('')+
      '<tr><td><b>الإجمالي</b></td><td><b>'+money(t.total)+'</b></td><td><b>'+money(expTotalR)+'</b></td><td><b>'+money(kulliR)+'</b></td></tr></table></div>';
  }
  const cRows=expCats().map(c=>{const l=expAllR.filter(e=>e.cat===c);return {c:c,t:expSum(l),n:l.length,m:expMonthSum(l,mNow)};}).sort((a,b)=>b.t-a.t);
  if(cRows.length){
    h+='<div class="card"><h2><span>المصاريف بالأقسام</span></h2><table><tr><th>قسم</th><th>حركات</th><th>الشهر ده</th><th>الإجمالي</th></tr>'+
      cRows.map(x=>'<tr><td>'+esc(x.c)+'</td><td>'+x.n+'</td><td>'+money(x.m)+'</td><td><b>'+money(x.t)+'</b></td></tr>').join('')+
      '<tr><td><b>الإجمالي</b></td><td><b>'+expAllR.length+'</b></td><td><b>'+money(mExpR)+'</b></td><td><b>'+money(expTotalR)+'</b></td></tr></table></div>';
  }
  if(ykeys.length){h+='<div class="card"><h2><span>بالسنة</span></h2><table><tr><th>سنة</th><th>قطع</th><th>مصنعية</th><th>إجمالي</th></tr>'+
    ykeys.map(y=>'<tr><td>'+y+'</td><td>'+money(years[y].p)+'</td><td>'+money(years[y].l)+'</td><td><b>'+money(years[y].p+years[y].l)+'</b></td></tr>').join('')+'</table></div>';}
  const cats={};ss.forEach(s=>{const k=s.cat||'أخرى';cats[k]=cats[k]||{p:0,l:0,n:0};cats[k].p+=partsTotal(s);cats[k].l+=+s.labor||0;cats[k].n++;});
  const ck=Object.keys(cats).sort((a,b)=>(cats[b].p+cats[b].l)-(cats[a].p+cats[a].l));
  if(ck.length){h+='<div class="card"><h2><span>بالحاجة (النوع)</span></h2><table><tr><th>النوع</th><th>مرات</th><th>قطع</th><th>مصنعية</th><th>إجمالي</th></tr>'+
    ck.map(k=>'<tr><td>'+esc(k)+'</td><td>'+cats[k].n+'</td><td>'+money(cats[k].p)+'</td><td>'+money(cats[k].l)+'</td><td><b>'+money(cats[k].p+cats[k].l)+'</b></td></tr>').join('')+'</table></div>';}
  if(top.length){h+='<div class="card"><h2><span>أكتر قطع بتصرف عليها</span></h2>'+
    top.map(x=>'<div style="margin-bottom:8px"><div class="totbox"><span>'+esc(x.name)+' <span class="muted">('+x.n+' مرة)</span></span><b>'+money(x.t)+'</b></div><div class="bar"><i style="width:'+Math.round(x.t/maxTop*100)+'%"></i></div></div>').join('')+'</div>';}
  const lic=db.license||{};
  h+='<div class="card"><h2><span>الرخصة</span></h2>'+
    '<div class="row"><div><label>تاريخ الإصدار</label><input type="date" id="licIssue" value="'+esc(lic.issue)+'"></div>'+
    '<div><label>تاريخ الانتهاء</label><input type="date" id="licExpiry" value="'+esc(lic.expiry)+'"></div></div>'+
    '<button data-act="savelic" style="width:100%;margin-top:8px">حفظ تواريخ الرخصة</button>'+
    '<div class="muted" style="margin-top:6px">هيظهرلك تنبيه على الرئيسية قبل الانتهاء بشهرين.</div></div>';
  h+='<div class="card"><h2><span>العربية والبيانات</span></h2>'+
    '<label>اسم العربية</label><input id="carName" value="'+esc(db.car.name||'')+'" placeholder="عربيتي">'+
    '<label>رقم اللوحة (اختياري)</label><input id="carPlate" value="'+esc(db.car.plate||'')+'">'+
    '<button data-act="savecar" style="width:100%;margin-top:8px">حفظ</button></div>';
  h+='<div class="card"><h2><span>نسخة احتياطية</span></h2>'+
    '<div class="muted">البيانات محفوظة على الجهاز ده بس. اعمل تصدير كل فترة، ولو غيرت الموبايل استورد الملف.</div>'+
    '<button data-act="export" style="width:100%;margin-top:10px">تصدير نسخة (ملف)</button>'+
    '<input type="file" accept="application/json,.json" id="impFile" style="margin-top:8px">'+
    '<button class="ghost" data-act="import" style="width:100%;margin-top:8px">استيراد نسخة</button>'+
    (moreMsg?'<div class="hint" style="margin-top:8px">'+esc(moreMsg)+'</div>':'')+
    '<button class="danger" data-act="reset" style="width:100%;margin-top:14px">مسح كل البيانات</button></div>';
  h+='<div class="card"><div class="muted" style="text-align:center">صيانة العربية · شغال أوفلاين · بياناتك على جهازك</div></div>';
  view().innerHTML=h;
}

/* ---------- EVENTS ---------- */
document.getElementById('nav').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)setTab(b.dataset.tab);});

view().addEventListener('focusin',e=>{const t=e.target;if(t.dataset&&t.dataset.pf==='name'){showPicker(+t.dataset.p);}});
view().addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.f&&draft){draft[t.dataset.f]=t.value;}
  if(t.dataset.p!==undefined&&draft){const i=+t.dataset.p;draft.parts[i][t.dataset.pf]=t.value;
    if(t.dataset.pf==='name'){const el=document.getElementById('picker'+i);if(el){el.innerHTML=pickerInner(i);el.style.display='block';}}}
  if(t.dataset.dn!==undefined&&draft){draft.deferredNew[+t.dataset.dn]=t.value;}
});
view().addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.pf==='name'&&draft){renderService();return;}      // show lifespan hint
  if(t.dataset.f==='date'&&draft){renderService();return;}
  if(t.dataset.f==='odo'&&draft){renderService();return;}
  if(t.dataset.act==='photos'){addPhotos(t.files);}
});

view().addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');if(!el)return;
  const a=el.dataset.act;
  if(a==='filter'){logCat=el.dataset.cat;renderLog();return;}
  if(a==='tab'){setTab(el.dataset.tab);return;}
  if(a==='newservice'){setTab('service');return;}
  if(a==='lic'){setTab('more');return;}
  if(a==='detail'){detailId=el.dataset.id;tab='log';render();window.scrollTo(0,0);return;}
  if(a==='edit'){const s=db.services.find(x=>x.id===el.dataset.id);if(s){draft=newDraft(s);tab='service';render();window.scrollTo(0,0);}return;}
  if(a==='pick'){const i=+el.dataset.i;draft.parts[i].name=el.dataset.name;renderService();return;}
  if(a==='picknew'){renderService();return;}
  if(a==='addpart'){draft.parts.push({name:'',qty:1,price:''});renderService();return;}
  if(a==='delpart'){draft.parts.splice(+el.dataset.i,1);if(!draft.parts.length)draft.parts.push({name:'',qty:1,price:''});renderService();return;}
  if(a==='addcat'){const n=prompt('اسم النوع الجديد (مثال: إكسسوارات):');if(n&&n.trim()){const c=n.trim();if(db.cats.indexOf(c)<0)db.cats.push(c);draft.cat=c;save();renderService();}return;}
  if(a==='addcatalog'){const n=prompt('اسم القطعة اللي عايز تضيفها للقائمة:');if(n&&n.trim()){addCatalog(n.trim());draft.parts.push({name:n.trim(),qty:1,price:''});renderService();}return;}
  if(a==='addcatalog2'){const n=$('#np').value.trim();if(!n){alert('اكتب اسم القطعة');return;}addCatalog(n);renderParts();return;}
  if(a==='delpart2'){if(confirm('تحذف القطعة من القائمة؟ الصيانات المسجلة مش هتتأثر.')){db.parts=db.parts.filter(p=>p.id!==el.dataset.id);save();renderParts();}return;}
  if(a==='adddeferred'){draft.deferredNew.push('');renderService();return;}
  if(a==='dcheck'){const id=el.dataset.id,nm=el.dataset.name||'';const i=draft.deferredDone.indexOf(id);
    if(el.checked){if(i<0)draft.deferredDone.push(id);if(nm&&!draft.parts.some(p=>norm(p.name)===norm(nm)))draft.parts.push({name:nm,qty:1,price:''});}
    else{if(i>=0)draft.deferredDone.splice(i,1);if(nm)draft.parts=draft.parts.filter(p=>norm(p.name)!==norm(nm));}
    renderService();return;}
  if(a==='delphoto'){draft.photos.splice(+el.dataset.i,1);renderService();return;}
  if(a==='saveservice'){saveService();return;}
  if(a==='delservice'){if(confirm('تحذف الصيانة دي نهائي؟')){db.services=db.services.filter(s=>s.id!==el.dataset.id);save();setTab('log');}return;}
  if(a==='savelic'){db.license={issue:$('#licIssue').value,expiry:$('#licExpiry').value};save();moreMsg='اتحفظت تواريخ الرخصة.';renderMore();return;}
  if(a==='savecar'){db.car.name=$('#carName').value.trim()||'عربيتي';db.car.plate=$('#carPlate').value.trim();save();moreMsg='اتحفظت بيانات العربية.';renderMore();return;}
  if(a==='expcat'){expCat=el.dataset.cat;expMsg='';renderExpenses();return;}
  if(a==='addexp'){let c=$('#expCatSel').value;
    if(c==='__new'){const n=prompt('اسم القسم الجديد (مثال: غسيل):');if(!n||!n.trim())return;c=n.trim();db.expCats=expCats();if(db.expCats.indexOf(c)<0)db.expCats.push(c);}
    const amt=+($('#expAmount').value||0),dt=$('#expDate').value||todayISO();
    if(!amt||amt<=0){alert('اكتب المبلغ');return;}
    db.expenses=db.expenses||[];db.expenses.push({id:uid(),cat:c,date:dt,amount:amt});save();
    expCat=c;expMsg='اتسجل مصروف '+money(amt)+' في «'+c+'» بتاريخ '+fmtDate(dt)+'.';renderExpenses();return;}
  if(a==='delexp'){if(confirm('تحذف المصروف ده؟')){db.expenses=(db.expenses||[]).filter(e=>e.id!==el.dataset.id);save();expMsg='';renderExpenses();}return;}
  if(a==='delexpcat'){const c=el.dataset.cat,n=(db.expenses||[]).filter(e=>e.cat===c).length;
    if(confirm('تحذف قسم «'+c+'»'+(n?' و'+n+' حركة فيه':'')+'؟')){db.expCats=expCats().filter(x=>x!==c);db.expenses=(db.expenses||[]).filter(e=>e.cat!==c);expCat='الكل';save();expMsg='';renderExpenses();}return;}

  if(a==='export'){exportJSON();return;}
  if(a==='import'){doImport();return;}
  if(a==='reset'){if(confirm('هتمسح كل الصيانات والقطع من الجهاز. متأكد؟')){if(confirm('آخر تأكيد: امسح كل حاجة؟')){db=load(),db={v:1,car:{name:'عربيتي',plate:''},license:{issue:'',expiry:''},services:[],parts:[],deferred:[],expenses:[],expCats:DEF_EXP.slice()};save();setTab('home');}}return;}
});

/* ---------- ACTIONS ---------- */
function addCatalog(name,price){
  const n=norm(name);
  if(!db.parts.some(p=>norm(p.name)===n))db.parts.push({id:uid(),name:name.trim(),price:+price||0});
  save();
}
function saveService(){
  const d=draft;
  if(!d.date){alert('اكتب تاريخ الصيانة');return;}
  if(!d.odo||+d.odo<=0){alert('اكتب قراءة العداد بالكيلومتر');return;}
  const canon={};
  db.parts.forEach(p=>{const k=norm(p.name);if(k&&!canon[k])canon[k]=p.name;});
  Object.keys(partMeta()).forEach(k=>{if(!canon[k])canon[k]=partMeta()[k].name;});
  const parts=d.parts.filter(p=>norm(p.name)).map(p=>{
    const k=norm(p.name);
    return {name:canon[k]||p.name.trim(),qty:+p.qty||1,price:+p.price||0};
  });
  const doneNames=d.deferredDone.map(x=>{const dd=db.deferred.find(y=>y.id===x);return dd?dd.name:(typeof x==='string'?x:null);}).filter(Boolean);
  const newDef=d.deferredNew.map(x=>String(x||'').trim()).filter(Boolean);
  const rec={id:d.id,date:d.date,odo:+d.odo,cat:d.cat||'أخرى',title:(d.title||'').trim(),shop:(d.shop||'').trim(),labor:+d.labor||0,parts:parts,photos:d.photos||[],notes:(d.notes||'').trim(),deferredDone:doneNames,deferredAdded:newDef};
  const i=db.services.findIndex(s=>s.id===d.id);
  const prev=i>=0?db.services[i]:null;
  if(i>=0)db.services[i]=rec;else db.services.push(rec);
  if(prev&&(prev.deferredDone||[]).length){
    prev.deferredDone.forEach(n=>{
      if(doneNames.some(x=>norm(x)===norm(n)))return;
      const x=db.deferred.find(y=>norm(y.name)===norm(n));
      if(x){x.done=false;delete x.doneServiceId;delete x.doneDate;}
    });
  }
  parts.forEach(p=>addCatalog(p.name,p.price));
  d.deferredDone.forEach(id=>{const x=db.deferred.find(y=>y.id===id);if(x){x.done=true;x.doneServiceId=d.id;x.doneDate=d.date;}});
  newDef.forEach(n=>db.deferred.push({id:uid(),name:n,note:'',addedAt:d.date,fromOdo:+d.odo,done:false}));
  save();
  draft=null;detailId=null;
  setTab('log');
  alert('اتحفظت الصيانة ✅');
}
function addPhotos(files){
  if(!files||!files.length)return;
  const list=Array.from(files);
  let left=list.length;
  list.forEach(f=>{
    const img=new Image(),rd=new FileReader();
    rd.onload=()=>{img.onload=()=>{
      const max=1100,sc=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement('canvas');c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      try{draft.photos.push(c.toDataURL('image/jpeg',0.72));}catch(e){}
      if(--left===0)renderService();
    };img.src=rd.result;};
    rd.readAsDataURL(f);
  });
}
function exportJSON(){
  const data=JSON.stringify(db,null,1), name='car-maintenance-backup-'+todayISO()+'.json';
  try{
    if(window.AndroidApp&&window.AndroidApp.saveFile){window.AndroidApp.saveFile(name,data);alert('اتحفظت النسخة في مجلد التنزيلات: '+name);return;}
  }catch(e){}
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.download=name;document.body.appendChild(a);a.click();a.remove();
}
function doImport(){
  const f=$('#impFile').files[0];
  if(!f){alert('اختار ملف النسخة الأول');return;}
  const rd=new FileReader();
  rd.onload=()=>{
    try{
      const o=JSON.parse(rd.result);
      if(!o||!o.v||!Array.isArray(o.services))throw 0;
      if(!confirm('هيتم استبدال البيانات الحالية بالنسخة ('+o.services.length+' صيانة). نكمل؟'))return;
      db=o;db.parts=db.parts||[];db.deferred=db.deferred||[];db.expenses=db.expenses||[];db.expCats=(db.expCats&&db.expCats.length)?db.expCats:DEF_EXP.slice();db.license=db.license||{issue:'',expiry:''};db.car=db.car||{name:'عربيتي',plate:''};
      save();moreMsg='تم الاستيراد: '+o.services.length+' صيانة.';renderMore();
    }catch(e){alert('الملف مش نسخة صحيحة.');}
  };
  rd.readAsText(f);
}

/* ---------- INIT ---------- */
render();
if('serviceWorker' in navigator&&location.protocol.indexOf('http')===0){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
}
