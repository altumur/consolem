if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Длинный список — с поиском (CLAUDE.md, «Правила интерфейса») ──
// Обычный <select> с CBX_MIN и больше пунктов открывается с полем поиска. Менять разметку не нужно: <select> остаётся
// на месте и хранит значение, выбор приходит к его обработчику обычным change. Сенсорным экранам — системный выбор.
const CBX_MIN=8;
let cbx=null;
function cbxFits(s){
  return!!s&&s.tagName==="SELECT"&&!s.multiple&&s.size<=1&&!s.disabled&&!matchMedia("(pointer:coarse)").matches
    &&[...s.options].filter(o=>o.value!=="").length>=CBX_MIN;
}
function cbxItems(s){
  const out=[];
  [...s.children].forEach(c=>{
    const one=(o,g)=>{if(!o.hidden)out.push({v:o.value,l:o.textContent,g,dis:o.disabled,on:o.selected})};
    if(c.tagName==="OPTGROUP")[...c.children].forEach(o=>one(o,c.label));else one(c,"");
  });
  return out;
}
function cbxOpen(s,text){
  if(cbx)cbxClose();
  const box=document.createElement("div");box.className="cbx";
  const q=document.createElement("input");q.type="text";q.className="cbx-q";q.autocomplete="off";
  q.placeholder=i18n("Поиск в списке…");
  q.setAttribute("role","combobox");q.setAttribute("aria-expanded","true");q.setAttribute("aria-controls","cbxList");q.setAttribute("aria-autocomplete","list");
  q.setAttribute("aria-label",s.getAttribute("aria-label")||s.parentElement?.querySelector("label")?.textContent||i18n("Поиск в списке"));
  const list=document.createElement("div");list.className="cbx-l";list.id="cbxList";list.setAttribute("role","listbox");
  const foot=document.createElement("div");foot.className="cbx-n";foot.hidden=true;foot.setAttribute("role","status");foot.setAttribute("aria-live","polite");
  const items=cbxItems(s),groups=[...new Set(items.filter(x=>x.g&&x.v!=="").map(x=>x.g))];
  // Категории — левой панелью: все группы видны сразу, клик оставляет одну справа (прототип 33)
  const chips=document.createElement("div");chips.className="cbx-c";chips.setAttribute("role","group");chips.setAttribute("aria-label",i18n("Категории: стрелки ← → в пустом поле поиска"));
  chips.hidden=groups.length<2;
  const body=document.createElement("div");body.className="cbx-b";body.append(chips,list);
  box.append(q,body,foot);document.body.append(box);
  cbx={sel:s,box,q,list,foot,chips,items,groups,cat:"",shown:[],act:-1,up:null,frame:0};
  box.classList.toggle("pane",!chips.hidden);
  chips.addEventListener("mousedown",e=>e.preventDefault());
  chips.addEventListener("click",e=>{const b=e.target.closest("[data-g]");if(b)cbxCat(b.dataset.g)});
  q.value=text||"";
  q.addEventListener("input",cbxType);
  q.addEventListener("keydown",cbxKey);
  list.addEventListener("mousedown",e=>e.preventDefault());
  list.addEventListener("mousemove",e=>{const o=e.target.closest(".cbx-o");if(o&&o.getAttribute("aria-disabled")!=="true")cbxActive(+o.dataset.i,false)});
  list.addEventListener("click",e=>{const o=e.target.closest(".cbx-o");if(o)cbxPick(+o.dataset.i)});
  box.addEventListener("click",e=>e.stopPropagation());
  // Щелчок в списке не считается щелчком мимо всплывающего окна, из которого открыт список
  box.addEventListener("mousedown",e=>e.stopPropagation());
  cbxPaint();cbxPlace();q.focus();
  q.setSelectionRange(q.value.length,q.value.length);
  cbxFollow();
}
// Набор в поиске списка — после паузы (typeLater): буква видна сразу, список — через TYPE_PAUSE_MS. Пустое поле — сразу
function cbxType(e){typeLater("cbx",cbxPaint,!cbx?.q.value.trim(),e)}
function cbxPaint(){
  const c=cbx;if(!c)return;
  const t=c.q.value.trim();
  const hit=c.items.filter(x=>matchesText(t,x.l,x.g));
  c.shown=c.cat?hit.filter(x=>x.g===c.cat||x.v===""&&!x.g):hit;
  if(!c.chips.hidden){
    const n=g=>hit.filter(x=>x.v!==""&&(!g||x.g===g)).length;
    c.chips.innerHTML=[["",i18n("Все")],...c.groups.map(g=>[g,g])].map(([g,l])=>{const k=n(g);
      return`<button type="button" tabindex="-1" class="cbx-cat ${c.cat===g?"on":""} ${k?"":"zero"}" data-g="${escHtml(g)}" aria-pressed="${c.cat===g}">${escHtml(l)}<span>${k}</span></button>`}).join("");
  }
  let g="",h="";
  c.shown.forEach((x,i)=>{
    if(x.g&&x.g!==g&&!c.cat)h+=`<div class="cbx-g" role="presentation">${hlText(x.g,t)}</div>`;
    g=x.g;
    h+=`<div class="cbx-o" id="cbxO${i}" role="option" data-i="${i}" aria-selected="${x.on}"${x.dis?` aria-disabled="true"`:""}>${hlText(x.l,t)}</div>`;
  });
  const other=c.cat&&t&&hit.some(x=>x.v!==""&&x.g!==c.cat);
  c.list.innerHTML=h||`<div class="cbx-none">${i18n(c.cat?`В «${c.cat}» ничего не найдено`:"Ничего не найдено")}${other?` — ${i18n("есть в других категориях. Выбрать «Все»")}`:""}</div>`;
  c.list.scrollTop=0;
  c.foot.hidden=!t&&!c.cat;
  c.foot.textContent=t||c.cat?`${i18n("Показано")} ${c.shown.filter(x=>x.v!=="").length} ${i18n("из")} ${c.items.filter(x=>x.v!=="").length}`:"";
  const cur=t?-1:c.shown.findIndex(x=>x.on&&!x.dis);
  cbxActive(cur>=0?cur:c.shown.findIndex(x=>!x.dis));
}
function cbxCat(g){
  const c=cbx;if(!c)return;
  c.cat=g||"";cbxPaint();c.q.focus();
}
// Стрелки влево и вправо в пустом поле листают категории
function cbxCatStep(d){
  const c=cbx;if(!c||c.chips.hidden)return false;
  const all=["",...c.groups],i=all.indexOf(c.cat);
  cbxCat(all[(i+d+all.length)%all.length]);return true;
}
function cbxActive(i,scroll=true){
  const c=cbx;if(!c)return;
  c.list.querySelector(".cbx-o.act")?.classList.remove("act");
  c.act=i;
  const el=i>=0?c.list.querySelector(`#cbxO${i}`):null;
  if(el){el.classList.add("act");c.q.setAttribute("aria-activedescendant",el.id);if(scroll)el.scrollIntoView({block:"nearest"})}
  else c.q.removeAttribute("aria-activedescendant");
}
function cbxStep(d){
  const c=cbx;if(!c||!c.shown.length)return;
  const n=c.shown.length,dir=Math.sign(d);
  let i=Math.max(0,Math.min(n-1,c.act+d));
  while(i>=0&&i<n&&c.shown[i].dis)i+=dir;
  if(i>=0&&i<n)cbxActive(i);
}
function cbxKey(e){
  const c=cbx;if(!c)return;
  if(e.key==="Tab"){const s=c.sel;cbxClose();s.focus();return}
  // Стрелки и Enter — по набранному, а не по прежнему списку: ожидающий набор применяется сразу (Enter — ещё и typeFlushAll)
  if(["ArrowDown","ArrowUp","PageDown","PageUp","Enter"].includes(e.key))typeFlush("cbx");
  e.stopPropagation();
  if(e.key==="ArrowDown"){e.preventDefault();cbxStep(1)}
  else if(e.key==="ArrowUp"){e.preventDefault();cbxStep(-1)}
  else if((e.key==="ArrowLeft"||e.key==="ArrowRight")&&!c.q.value&&cbxCatStep(e.key==="ArrowRight"?1:-1))e.preventDefault();
  else if(e.key==="PageDown"){e.preventDefault();cbxStep(8)}
  else if(e.key==="PageUp"){e.preventDefault();cbxStep(-8)}
  else if(e.key==="Enter"){e.preventDefault();if(c.act>=0)cbxPick(c.act)}
  else if(e.key==="Escape"){e.preventDefault();const s=c.sel;cbxClose();s.focus()}
}
function cbxPick(i){
  const c=cbx;if(!c)return;
  const x=c.shown[i];if(!x||x.dis)return;
  const s=c.sel;cbxClose();
  const lab=s.getAttribute("aria-label"),ks=s.dataset.ks,same=lab?`select[aria-label="${CSS.escape(lab)}"]`:"",nth=same?[...document.querySelectorAll(same)].indexOf(s):-1;
  if(s.value!==x.v){s.value=x.v;s.dispatchEvent(new Event("change",{bubbles:true}))}
  // Обработчик мог перерисовать карточку: фокус возвращается на такое же поле, клавиатура не теряет место
  const next=s.isConnected?s:ks?document.querySelector(`select[data-ks="${CSS.escape(ks)}"]`):same?document.querySelectorAll(same)[nth]:null;
  next?.focus({preventScroll:true});
}
function cbxClose(){
  typeDrop("cbx");
  if(!cbx)return;
  cancelAnimationFrame(cbx.frame);cbx.box.remove();cbx=null;
}
// Список лежит поверх страницы и не двигает соседей; идёт за полем при прокрутке, поле пропало — закрывается
function cbxPlace(){
  const c=cbx,r=c.sel.getBoundingClientRect(),gap=4,pad=8;
  const w=Math.min(Math.max(r.width,c.chips.hidden?320:580),innerWidth-pad*2);   // с категориями — две панели, окно шире
  const below=innerHeight-r.bottom-gap-pad,above=r.top-gap-pad;
  if(c.up===null)c.up=below<240&&above>below;
  const room=c.up?above:below;
  c.box.style.width=`${w}px`;
  c.box.style.maxHeight=`${Math.max(140,Math.min(380,room))}px`;
  // С категориями окно не меняет высоту при смене категории
  c.box.style.height=c.chips.hidden?"":c.box.style.maxHeight;
  c.box.style.left=`${Math.max(pad,Math.min(r.left,innerWidth-w-pad))}px`;
  c.box.style.top=c.up?"":`${r.bottom+gap}px`;
  c.box.style.bottom=c.up?`${innerHeight-r.top+gap}px`:"";
}
function cbxFollow(){
  if(!cbx)return;
  if(!cbx.sel.isConnected||!cbx.sel.getClientRects().length){cbxClose();return}
  cbxPlace();
  cbx.frame=requestAnimationFrame(cbxFollow);
}
document.addEventListener("mousedown",e=>{
  const s=e.target.closest?.("select"),same=!!cbx&&cbx.sel===s;
  if(cbx&&!cbx.box.contains(e.target))cbxClose();
  if(e.button===0&&cbxFits(s)){e.preventDefault();if(same)s.focus();else cbxOpen(s)}
},true);
// Клик без мыши (detail 0): показ или сценарий
document.addEventListener("click",e=>{
  const s=e.target.closest?.("select");
  if(e.detail===0&&cbxFits(s)&&!cbx)cbxOpen(s);
},true);
// Поле в одну строку: обрезанный текст виден целиком в подсказке
document.addEventListener("mouseover",e=>{
  const s=e.target.closest?.("select");
  if(s&&!s.multiple&&!s.classList.contains("sf-bad"))s.dataset.tip=s.selectedOptions[0]?.textContent||"";
},true);
document.addEventListener("keydown",e=>{
  const s=e.target;
  if(cbx||!cbxFits(s)||e.ctrlKey||e.metaKey)return;
  const text=e.key.length===1&&e.key!==" "&&!e.altKey;
  if(!text&&!["ArrowDown","ArrowUp","Enter"," ","F4"].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  cbxOpen(s,text?e.key:"");
},true);

// Старт: данные с сервера, затем первая отрисовка. Раскрыто — по treeOpenDefault (небольшие домены и домен
// открытого объекта) и то, что человек раскрыл раньше (TREE_OPEN_LS).
// ── Камера регистрируется из ядра (до выноса в cards/vms.camera.js) ──
cardRegister("vms.camera/1",{screen:"camera",tabs:camTabs,form:camForm,base:camFormBase,text:{diff:camText},
  check:{begin:camCheckBegin,err:camCheckErr,end:camCheckEnd},
  plan:{rows:camPlanRows,commit:camPlanCommit,restore:camPlanRestore,leave:camLeave,callOf:camCallOf,callRun:camCallRun,streams:camStreamsDiff,dirty:cvDirty,sendOff:camSendOff},
  ops:{osd:{canGet:otCanGet,max:otMax,server:otServer,norm:otNorm,wire:otWire,schema:otSchema,copyText:otCopyText,of:otOf}},
  acts:{ctx:camCtx},frame:{sync:edSync,stop:ptzStop},drv:{after:camDrvAfter},has:{ptz:ptzHas}});
window.appReady=capsLoad().then(()=>Promise.all([hwLoad(),appLoad()])).then(autoLoad).then(async()=>{
  sel=domains[0]?.id||null;appSel.srvs=sel;
  // Короткое дерево при первом входе; дальше — как оставил пользователь.
  treeOpenLoad();
  treeOpenRestore();
  domains.forEach(d=>open.add("accg:"+d.id));
  apiStream=API.subscribe(apiOnEvent,apiReload);
  await treeNeed();
  syncLocalePack();applyStaticUi();
  if(!applyDeepLink()){resetTreeSel(sel);paint();}
  if(!window.Tour?.demo)await draftRestore().catch(e=>console.warn("draftRestore",e));
  window.appReadyDone=true;promptsMount();asstLoad();
  // Старт уже на пределе запросов (tools/check_scale.py): вопросы читаются сразу после него, поток к этому моменту подключён
  setTimeout(promptsLoad,0);
}).catch(e=>{
  document.body.insertAdjacentHTML("afterbegin",`<div class="nt bk-warn" style="margin:16px">${i18n("Сервер не ответил")}: ${escHtml(e?.problem?.message||e?.message||String(e))}</div>`);
});
// ?selftest — самопроверка прототипа через API (tests/selftest.js); ?selftest-run=… — страница одного её сценария
if(/[?&]selftest(-run)?\b/.test(location.search)){const s=document.createElement("script");s.src="tests/selftest.js";document.body.appendChild(s)}
