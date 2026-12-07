if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Запись по расписанию и «Отправлять настройки устройству» при добавлении (F14) ──
// Режим «По расписанию» — в найденных, в форме «По адресу», в строке плана и в групповой правке; рядом — расписание из списка
// расписаний домена (recSchedules). Без расписания строка плана не применится. Нового расписания мастер не создаёт:
// окно расписания поверх окна мастера — четвёртый вид окна. Признак streamsMode — свойство строки; по умолчанию выключен ("device")
function schOk(id){return!!id&&recSchedules().some(s=>s.id===id)}
function recKey(r){return r.arch&&["always","motion","sched"].includes(r.record)?r.record:"none"}
// Режим записи и расписание — в узел; без расписания узел несёт только режим
function recApply(node,r){
  node.rec=recKey(r);
  if(node.rec==="sched"&&schOk(r.recordScheduleId))node.recordScheduleId=r.recordScheduleId;
}
// «Отправлять настройки устройству» уходит в запрос только включённым; у RTSP и ACFA признака нет
function streamsApply(node,r){if(r.streamsMode==="console"&&!planIsRtsp(r)&&!handOf(r,"acfa"))node.streamsMode="console"}
function planStreamsDefault(source,r){return source!=="csv"&&wizd?.streamsMode==="console"&&!planIsRtsp(r)&&!handOf(r,"acfa")?"console":"device"}
function recSchedFieldHtml(val,on,o={}){
  const list=recSchedules();
  if(!list.length)return`<p class="sub rec-sched-none">${i18n("Создать расписание в разделе «Расписания».")}</p>`;
  const cur=schOk(val)?val:"";
  const cls=o.cls??"dev-inline-select";
  return`<select${cls?` class="${cls}"`:""}${o.pf?` data-pf="${o.pf}"`:""}${o.aria?` aria-label="${escHtml(o.aria)}"`:""} data-tip="${escHtml(schById(cur)?.name||"")}" ${o.lock?"disabled":""} ${o.stop?onEv("click",onEv.stop):""} ${onEv("change",[...on,onEv.value])}>${cur?"":`<option value="" selected disabled>${i18n("Выбрать расписание…")}</option>`}${list.map(s=>`<option value="${escHtml(s.id)}" ${s.id===cur?"selected":""}>${escHtml(s.name)}</option>`).join("")}</select>${o.hint===false?"":`<p class="sub">${i18n("Камера пишет в часы расписания.")}</p>`}`;
}
function streamsSwHtml(on,toggle,o={}){
  const t=i18n("Отправлять настройки устройству");
  return`<span class="cs-send" ${onEv("click",toggle)}><span class="sw ${on?"on":""}${o.lock?" dis":""}" role="switch" tabindex="0"${o.key?` data-send-key="${escHtml(o.key)}"`:""} aria-checked="${on}" aria-label="${escHtml(o.aria||t)}" ${onEv("keydown",["devSendKey",onEv.event,...toggle])}></span><b>${t}</b></span>`;
}
function streamsHintHtml(on){return`<p class="sub dev-send-hint">${i18n(on?"Включено: консоль передаёт камере свои настройки. Если кто-то изменит настройки в веб-интерфейсе камеры, консоль заменит их своими.":"Выключено: консоль показывает настройки камеры и не меняет их.")}</p>`}
function devSendKey(e,fn,...args){if(e.key===" "||e.key==="Enter"){e.preventDefault();onFn(fn)(...args)}}
// Профиль найденных: «Как на устройстве» или «По умолчанию» (в Axxon One — UseConfigByWeb). «С другой камеры» найденным не нужен.
// Строка плана запоминает профиль (row.devMode), planNode берёт его из строки
function devFoundMode(){return wizd.foundMode==="default"?"default":"current"}
function setFoundMode(v){wizd.foundMode=v==="default"?"default":"current";renderDeviceWizard()}
function deviceFoundProfileHtml(){
  const modes=deviceAddModes().filter(m=>m.id!=="template"),cur=devFoundMode();
  const tip=`<p>${i18n("Это не поля в таблице ниже (IP, логин, архив). Это профиль при добавлении: настройки потоков и блока «Прочее».")}</p>${modes.map(m=>`<p><b>${escHtml(i18n(m.label))}.</b> ${escHtml(i18n(m.hint))}</p>`).join("")}`;
  return`<div class="dev-footer-params"><div class="dev-mode-field"><span class="dev-mode-label">${i18n("Профиль при добавлении")}:</span><span class="dev-mode-help"><button type="button" class="dev-mode-help-btn" aria-label="${escHtml(i18n("Пояснение профиля при добавлении"))}">?</button><span class="dev-mode-tip" role="tooltip">${tip}</span></span><select class="dev-inline-select" aria-label="${escHtml(i18n("Профиль при добавлении"))}" ${onEv("change",["setFoundMode",onEv.value])}>${modes.map(m=>`<option value="${m.id}" ${m.id===cur?"selected":""}>${escHtml(i18n(m.label))}</option>`).join("")}</select></div></div>`;
}
function planHasProfile(row){return(row.r.type||"camera")==="camera"&&planIsCam(row)&&planRowChannels(row)<2&&!inputsOf(row.r)}
function planSetMode(pid,v){
  const row=planByPid(pid);if(!row||addPlan.applying)return;
  row.devMode=v;planTouch();planRender();
}
// Перерисовка заменяет переключатель: фокус клавиатуры возвращается на новый
function devSendFocused(){return!!document.activeElement?.closest?.(".cs-send")}
function devSendRefocus(key,was){if(was)document.querySelector(`[data-send-key="${CSS.escape(key)}"]`)?.focus()}
function wizSendToggle(){const f=devSendFocused();wizd.streamsMode=wizd.streamsMode==="console"?"device":"console";renderDeviceWizard();devSendRefocus("wiz",f)}
function planSendToggle(pid){
  const row=planByPid(pid);if(!row||addPlan.applying)return;
  const f=devSendFocused();
  planSetField(row,"streamsMode",row.r.streamsMode==="console"?"device":"console");planRender();devSendRefocus(`p${pid}`,f);
}
function planHasStreams(row){return!planIsRtsp(row.r)&&!handOf(row.r,"acfa")&&(row.source!=="csv"||planIsCam(row))}
function devSelectedCount(){return selectableDeviceResults().filter(r=>wizd.devSelected.has(r.id)).length}
function foundRecordOptions(r){
  return `<option value="none" ${(!r.record||r.record==="none")?"selected":""}>Нет</option><option value="always" ${r.record==="always"?"selected":""}>Всегда</option><option value="motion" ${r.record==="motion"?"selected":""}>По движению</option><option value="sched" ${r.record==="sched"?"selected":""}>По расписанию</option>`;
}
// cls: в форме «По адресу» — "" (обычное поле со стрелкой и высотой соседей), в карточках — малое поле
function devDisabledFieldHtml(label,cls="dev-inline-select"){
  return `<label>${label}</label><select${cls?` class="${cls}"`:""} disabled tabindex="-1" ${onEv("click",onEv.stop)}><option>—</option></select>`;
}
function foundRecordFieldHtml(r,lock){
  if(!hasLinkedArchive(r.arch))return devDisabledFieldHtml("Режим записи");
  if(lock)return `<label>Режим записи</label><select class="dev-inline-select" disabled tabindex="-1" ${onEv("click",onEv.stop)}><option>${escHtml(recordModeLabel(r.record))}</option></select>`;
  return `<label>Режим записи</label><select class="dev-inline-select" ${onEv("click",onEv.stop)} ${onEv("change",["updateFoundDevice",`${r.id}`,"record",onEv.value])}>${foundRecordOptions(r)}</select>`;
}
function devPassIconSvg(visible){
  if(visible)return lu("eye-off",16);
  return lu("eye",16);
}
function devPassToggleBtn(disabled){
  return `<button type="button" class="dev-pass-toggle" data-tip="Показать пароль" aria-pressed="false" ${disabled?"disabled":""} ${onEv("click",["toggleDevPassVisibility",onEv.event])}>${devPassIconSvg(false)}</button>`;
}
function devPassFieldHtml(value,lock,oninputAttr,label,pf){
  return `<div class="dev-pass-wrap"><input class="dev-inline-input dev-pass-input" type="password" value="${escHtml(value||"")}" placeholder="****" ${label?`aria-label="${escHtml(label)}"`:""} ${pf?`data-pf="${pf}"`:""} ${lock?"disabled":""} ${onEv("click",onEv.stop)} ${onEv("input",oninputAttr)}>${devPassToggleBtn(lock)}</div>`;
}
function toggleDevPassVisibility(e){
  e.stopPropagation();
  const btn=e.currentTarget,inp=btn.parentElement?.querySelector(".dev-pass-input");
  if(!inp)return;
  const show=inp.type==="password";
  inp.type=show?"text":"password";
  btn.dataset.tip=show?"Скрыть пароль":"Показать пароль";
  btn.setAttribute("aria-pressed",show?"true":"false");
  btn.classList.toggle("on",show);
  btn.innerHTML=devPassIconSvg(show);
}
// Камера подключается по адресу RTSP или по адресу с производителем и моделью
function csvRowHasImportRequired(row){
  return!!String(row.rtspUrl||"").trim()||(!!String(row.vendor||"").trim()&&!!String(row.model||"").trim()&&(!!String(row.ip||"").trim()||modelNoAddr({vendor:vendorKnownName(row.vendor)||row.vendor,model:row.model})));   // Пробел A36: у виртуальной камеры адреса нет
}
function inferCsvDeviceKind(row){
  const model=String(row.model||""),vendor=String(row.vendor||"");
  const chN=isRtspVendor(vendor)?rtspModelChannels(model):0;
  if(chN>1)return{type:"ipsrv",subtype:"nvr",channels:chN};
  if(/\bNVR\b|\bDVR\b|\bXVR\b/i.test(model))return{type:"ipsrv",subtype:"nvr"};
  if(/^MOXA$/i.test(vendor.trim())||/\bE1214\b/i.test(model))return{type:"ipsrv",subtype:"io"};
  if(/\bSIP\b/i.test(vendor)||/\bSIP\b/i.test(model))return{type:"ipsrv",subtype:"sip"};
  if(/\bE1210\b|\bмикрофон/i.test(model))return{type:"ipsrv",subtype:"mic"};
  return{type:"camera",subtype:null};
}
function cloneIpsrvChildDevices(source,parentId,shortPrefix){
  return(source||[]).filter(d=>canAdd(d.type)).map((d,i)=>{
    const id=parentId+"c"+i+Math.floor(Math.random()*1000);
    if(d.type==="camera"){
      const short=shortPrefix?(shortPrefix+(String(shortPrefix).endsWith(".")?"":".")+(d.short?.split(".").pop()||i+1)):d.short??"";
      const vch=d.vch!=null?d.vch:undefined;
      return{id,type:"camera",name:d.name,short,...(vch!=null?{vch}:{}),online:true,arch:d.arch||arch[0]?.id,rec:d.rec||"motion",devices:[],lat:d.lat,lon:d.lon,azimuth:d.azimuth};
    }
    if(handOf(d,"channel")){
      return{id,type:"channel",name:d.name,short:d.short??"",ch:d.ch??i,online:true,devices:cloneIpsrvChildDevices(d.devices,id,shortPrefix)};
    }
    return{id,type:d.type,name:d.name,short:d.short??"",online:d.online!==false,devices:[]};
  });
}
function autopopulateIpsrvChildren(node){
  if(node.subtype!=="nvr")return;
  const tpl=configuredDevices().find(d=>handOf(d,"ipsrv")&&d.subtype==="nvr"&&(d.devices||[]).length);
  const prefix=node.short!=null&&node.short!==""?String(node.short):String(node.identifier||"");
  node.devices=cloneIpsrvChildDevices(tpl?.devices||[
    {type:"camera",name:"Канал 1",short:"1",rec:"motion"},
    {type:"camera",name:"Канал 2",short:"2",rec:"motion"},
  ],node.id,prefix);
}
function deviceIpsrvNodeFromCsvRow(r,server){
  const s=server||deviceTarget();
  const kind=inferCsvDeviceKind(r);
  const id="obj"+Date.now()+Math.floor(Math.random()*1000);
  const autoName=isDefaultDeviceName(r.name)?(r.model||"IP-сервер"):r.name;
  const identifier=isAutoIdentifier(r.identifier)?"":String(r.identifier).trim();
  const node={id,type:"ipsrv",subtype:kind.subtype||"nvr",name:autoName,identifier,short:r.short??"",ip:r.ip,port:+r.port||80,vendor:r.vendor||"",model:r.model||"",online:true,user:r.user&&r.user!=="Авто"?r.user:"",pass:r.pass||"",devices:[],configMode:"current"};
  geoApply(node,r);
  return node;
}
function isAutoIdentifier(value){
  const id=String(value??"").trim();
  return !id||id==="Авто";
}
function deviceIdentifierValue(n){
  if(!n)return"";
  if(handCam(n)){
    const ips=ipsrvOwnerNode(n);
    if(ips){
      const base=ipsrvBaseIdentifier(ips),ch=ipsrvCameraVideoChannel(n,ips);
      if(base&&ch)return`${base}/${ch}`;
    }
  }
  if(n.identifier!=null&&n.identifier!==""&&n.identifier!=="Авто")return String(n.identifier);
  if(n.short!=null&&/^\d+$/.test(String(n.short)))return String(n.short);
  return"";
}
function deviceIdentifierPreview(r){
  if(r.added&&r.addedId){const n=cam(r.addedId);return deviceIdentifierValue(n)||"—"}
  if(!isAutoIdentifier(r.identifier))return r.identifier;
  return "";
}
function identifierTaken(server,value,excludeNodeId){
  const id=String(value||"").trim();
  if(!id||!server)return false;
  let taken=false;
  walk(n=>{
    if(!typeIn(n,["camera","ipsrv","eventsrc","acfa"])||n.id===excludeNodeId)return;
    if(deviceIdentifierValue(n)===id)taken=true;
  },server.devices||[],server);
  return taken;
}
function identifierConflict(list,server){
  const s=server||deviceTarget();
  const ids=new Set();
  for(const r of list){
    if(isAutoIdentifier(r.identifier))continue;
    const id=String(r.identifier).trim();
    if(ids.has(id))return`ID «${id}» указан несколько раз`;
    ids.add(id);
    if(identifierTaken(s,id))return`ID «${id}» уже используется`;
  }
  return"";
}
// ── ID и имя добавляемого устройства ──
// ID устройства — до 50 знаков: цифры, латинские буквы и «_» (Axxon One: IdNameView.idValue_KeyPress).
// Поле не принимает другие знаки, а занятый ID подсвечивает у самого поля, не тостом
const DEV_ID_MAX=50;
const DEV_ID_RULE="ID может содержать до 50 знаков: цифры, латинские буквы и «_».";
function devIdClean(v){return String(v??"").replace(/[^A-Za-z0-9_]/g,"").slice(0,DEV_ID_MAX)}
// Чистит значение в самом поле и сохраняет место курсора. Возвращает {value, cut}: cut — консоль убрала знаки
function devIdFilter(el){
  const raw=el.value,clean=devIdClean(raw);
  if(clean===raw)return{value:clean,cut:false};
  const pos=el.selectionStart??raw.length,before=devIdClean(raw.slice(0,pos)).length;
  el.value=clean;try{el.setSelectionRange(before,before)}catch(e){}
  return{value:clean,cut:true};
}
// Текст под полем: занятый ID — ошибка, убранные знаки — правило
function devIdNoteText(taken,cut){
  if(taken)return{err:true,text:`${i18n("ID")} «${taken}» ${i18n("уже используется. Ввести другой ID или очистить поле: консоль назначит ID сама.")}`};
  if(cut)return{err:false,text:i18n(DEV_ID_RULE)+" "+i18n("Консоль не принимает другие знаки.")};
  return{err:false,text:""};
}
function devIdMark(el,note){
  if(!el)return;
  el.classList.toggle("dev-id-bad",!!note.err);
  el.setAttribute("aria-invalid",note.err?"true":"false");
  const box=el.closest(".dev-field")||el.parentElement;
  const lb=box&&box.querySelector("label");if(lb)lb.classList.toggle("dev-id-bad-lb",!!note.err);
  let p=box&&box.querySelector(".dev-id-note");
  if(!p&&box){p=document.createElement("p");p.className="dev-id-note";p.setAttribute("aria-live","polite");box.appendChild(p)}
  if(p){p.textContent=note.text;p.classList.toggle("err",!!note.err)}
}
// Фокус в поле ID и выделение текста, как HighlightId в Axxon One
function devIdFocus(el){if(!el)return;el.focus();try{el.select()}catch(e){}}
function devIdAttrs(title){return`maxlength="${DEV_ID_MAX}" spellcheck="false" autocomplete="off" data-tip="${escHtml(title||i18n(DEV_ID_RULE))}"`}
// Форма «По адресу»
function manualIdTaken(){
  const m=wizd.manual,s=deviceTarget(),id=isAutoIdentifier(m.identifier)?"":String(m.identifier).trim();
  return id&&s&&identifierTaken(s,id)?id:"";
}
function manualIdInput(el){
  const f=devIdFilter(el);
  wizd.manual.identifier=f.value;
  devIdMark(el,devIdNoteText(manualIdTaken(),f.cut));
}
// Строка найденного устройства
function foundIdTaken(r){
  const id=isAutoIdentifier(r.identifier)?"":String(r.identifier||"").trim(),s=deviceTarget();
  if(!id)return"";
  if(s&&identifierTaken(s,id))return id;
  // Тот же ID у другой отмеченной строки — тоже повтор: консоль не добавит обе
  return wizd.devResults.some(x=>x!==r&&!x.added&&!isAutoIdentifier(x.identifier)&&String(x.identifier||"").trim()===id)?id:"";
}
function foundIdInput(id,el){
  const r=wizd.devResults.find(x=>x.id===id);if(!r)return;
  const f=devIdFilter(el);
  r.identifier=f.value;
  devIdMark(el,devIdNoteText(foundIdTaken(r),f.cut));
}
function foundIdHighlight(r){
  const el=document.querySelector(`[data-found-id="${CSS.escape(r.id)}"]`);
  if(!el){toast(`ID «${foundIdTaken(r)}» уже используется`);return}
  devIdMark(el,devIdNoteText(foundIdTaken(r),false));devIdFocus(el);
}
// Строка плана: повтор ID план и так называет в списке причин, поле подсвечено рядом
function planIdBad(row){
  const r=row.r,id=isAutoIdentifier(r.identifier)?"":String(r.identifier||"").trim();
  if(!id)return"";
  if(addPlan.rows.some(x=>x!==row&&!isAutoIdentifier(x.r.identifier)&&String(x.r.identifier).trim()===id))return id;
  return planIdTaken(id)?id:"";
}
function planIdInput(pid,el){
  const f=devIdFilter(el);
  planEdit(pid,"identifier",f.value);
  const row=planByPid(pid);if(!row)return;
  devIdMark(el,planIdBad(row)?{err:true,text:""}:devIdNoteText("",f.cut));
  // Повтор ID в плане касается и другой строки: её поле подсвечено или снято тоже
  for(const x of addPlan.rows){
    if(x===row)continue;
    const o=document.querySelector(`.plan-row[data-pid="${x.pid}"] [data-pf="identifier"]`);
    if(o)devIdMark(o,{err:!!planIdBad(x),text:""});
  }
}
// Источник событий: имя задаёт консоль, как в Axxon One (IdNameView.Bind: TextEventDevice — имя только для чтения)
const EVENTSRC_NAME_HINT="Консоль назначит имя источника событий сама.";
function nextDeviceIdentifier(server){
  let max=0;
  walk(n=>{
    if(typeIn(n,["camera","ipsrv","eventsrc","acfa"])){
      const v=+(deviceIdentifierValue(n)||0);
      if(v>max)max=v;
    }
  },server?.devices||[],server);
  return String(max+1);
}
function deviceNodeFromData(r,server,opts={}){
  const s=server||deviceTarget();
  const id="obj"+Date.now()+Math.floor(Math.random()*1000);
  const configMode=opts.configMode??wizd.devMode??"current";
  const template=configMode==="template"?deviceTemplates().find(x=>x.id===wizd.templateId):null;
  const autoName=isDefaultDeviceName(r.name)?foundDeviceTypeLabel(r):r.name;
  // Номер «Авто» выдаёт сервер (следующий свободный), введённый — проверяет
  const identifier=isAutoIdentifier(r.identifier)?"":String(r.identifier).trim();
  const node={id,type:r.type||"camera",name:autoName,identifier,short:r.short??"",ip:r.ip,port:+r.port||80,mac:r.mac||"",vendor:r.vendor||"",model:r.model||"",online:true,user:r.user&&r.user!=="Авто"?r.user:"",pass:r.pass||"",devices:[],configMode};
  if(node.configMode==="template"&&template){
    node.templateId=template.id;
  }
  if(node.type==="camera"&&!r.rtspUrl&&modelNoAddr(r)){node.ip=undefined;node.port=undefined}   // Пробел A36: адрес виртуальной камеры не уходит в запрос
  if(r.arch)node.arch=r.arch;
  if(r.rtspUrl)node._f={RTSP:r.rtspUrl};
  if(handOf(s,"server")&&(node.type==="camera"||handOf(node,"ipsrv")||(handOf(node,"acfa")&&acfaServerOn())))node.srvId=s.id;
  else bindArchServer(node);
  recApply(node,r);streamsApply(node,r);
  geoApply(node,r);
  if(node.rec==="motion")node.devices.push({id:id+"det",type:"det",name:"Детектор движения",kind:DET_KIND_RU.motion,online:true});
  if(opts.disabled)node.enabled=false;
  return node;
}
function addFoundDevice(id,bulk=false,opts={}){
  const r=wizd.devResults.find(x=>x.id===id),s=deviceTarget();
  if(!r||!s||r.status==="bad"||r.added)return false;
  applyFoundAuth(r);
  const conn=foundConnectionError(r);
  if(conn){if(!bulk)toast(conn);return false}
  if(!bulk&&foundIdTaken(r)){foundIdHighlight(r);return false}
  const noCred=missingDeviceCredentials(r);
  if(noCred&&!opts.allowNoCredentials){
    if(!bulk)askAddWithoutCredentials(()=>addFoundDevice(id,false,{allowNoCredentials:true,disabled:true}));
    return false;
  }
  const node=deviceNodeFromData(r,s,{configMode:"current",disabled:!!opts.disabled||(opts.allowNoCredentials&&noCred)});
  const row={node,r,domainId:folderDomain(r.group||wizd.folder)||folderDomain(s.id),folderId:r.group||wizd.folder||null,candidateId:r.id};
  if(bulk)return row;
  wizAddRows([row]).then(()=>{paint();renderDeviceWizard()});
  return true;
}
// Найденные устройства → POST /devices; строка мастера помечается «добавлено»
// по ответу сервера: номер устройства выдаёт он
function wizAddRows(rows){
  return devicesCreate(rows).then(res=>{
    res.done.forEach(d=>{const x=rows[d.index],dev=d.devices[0];x.r.added=true;x.r.addedId=dev.id;x.r.identifier=dev.identifier||x.r.identifier;wizd.devSelected.delete(x.r.id)});
    if(res.failed.length)toast(`${i18n("Не добавлено")}: ${res.failed.length} — ${problemText(res.failed[0].code)}`);
    open.add(deviceTarget()?.id);treeMatchCache.clear();searchMatchCache.clear();
    return res.done.length;
  }).catch(e=>{toast(problemText(e));return 0});
}
function goAddedDevice(id){closeWizard();openNode(id,{app:"hw",view:"cam",tab:"gen"});hwFlashLanding()}
function selectableDeviceResults(){
  return visibleDeviceResults().filter(r=>!r.added&&!r.planned&&r.status!=="bad");
}
function toggleDeviceSelected(id,checked){
  if(checked)wizd.devSelected.add(id);else wizd.devSelected.delete(id);
  if(!wizd.devSelected.size)wizd.devSelectedOnly=false;
  renderDeviceWizard();
}
function selectedDeviceResults(){
  const ids=wizd.devSelected;return wizd.devResults.filter(r=>ids.has(r.id)&&!r.added&&!r.planned&&r.status!=="bad");
}
function toggleSelectAllVisible(checked){
  if(checked)selectAllDeviceResults();else clearDeviceSelection();
}
function selectAllDeviceResults(){
  selectableDeviceResults().forEach(r=>wizd.devSelected.add(r.id));renderDeviceWizard();
}
function clearDeviceSelection(){wizd.devSelected.clear();wizd.devSelectedOnly=false;renderDeviceWizard()}
function foundDeviceTypeLabel(r){return LB[r.type]||"Камера"}
function resolveBulkName(r,templateKey){
  const type=foundDeviceTypeLabel(r),vendor=r.vendor||"",model=r.model||"",ip=r.ip||"";
  switch(templateKey){
    case"default":return type;
    case"vendor-model":return [vendor,model].filter(Boolean).join(" ").trim()||type;
    case"type-model":return [type,model].filter(Boolean).join(" ").trim()||type;
    case"type-ip":return ip?`${type} (${ip})`:type;
    case"model-ip":return model&&ip?`${model} (${ip})`:model||ip?`(${ip})`:"";
    case"type-model-ip":return [type,model].filter(Boolean).join(" ")+(ip?` (${ip})`:"");
    case"vendor-model-ip":return [vendor,model].filter(Boolean).join(" ")+(ip?` (${ip})`:"");
    default:return"";
  }
}
function addAllFoundDevices(){
  selectableDeviceResults().forEach(r=>wizd.devSelected.add(r.id));
  addSelectedFoundDevices();
}
function addSelectedFoundDevices(){
  const list=selectedDeviceResults();if(!list.length){toast("Выберите устройства");return}
  list.forEach(applyFoundAuth);
  const idErr=identifierConflict(list);
  if(idErr){const bad=list.find(foundIdTaken);if(bad)foundIdHighlight(bad);else toast(idErr);return}
  const connErr=list.find(r=>foundConnectionError(r));
  if(connErr){toast(foundConnectionError(connErr));return}
  if(list.some(missingDeviceCredentials)){
    askAddWithoutCredentials(()=>finishBulkDevices(list,true),list.length>1);
    return;
  }
  finishBulkDevices(list,false);
}
function finishBulkDevices(list,disableWithoutCreds=false){
  const rows=list.map(r=>addFoundDevice(r.id,true,{allowNoCredentials:disableWithoutCreds,disabled:disableWithoutCreds&&missingDeviceCredentials(r)})).filter(Boolean);
  wizAddRows(rows).then(count=>{
    wizd.devSelected.clear();wizd.deviceStep=1;
    paint();renderDeviceWizard();toast(`Добавлено устройств: ${count}`);
  });
}
// ── Геопозиция: проверка широты, долготы и азимута (F25) ──
// Число с точкой или запятой; широта −90…90, долгота −180…180, азимут 0…360. Пустое поле — «не задано»: в запрос оно не идёт.
// Проверяет только консоль: пределов в контракте нет
const GEO_LIM={lat:[-90,90,"Ввести число от −90 до 90."],lon:[-180,180,"Ввести число от −180 до 180."],azimuth:[0,360,"Ввести число от 0 до 360."]};
const GEO_ROW_ERR={lat:"Широта: ввести число от −90 до 90",lon:"Долгота: ввести число от −180 до 180",azimuth:"Азимут: ввести число от 0 до 360"};
const GEO_LABEL={lat:"Широта",lon:"Долгота",azimuth:"Азимут"};
const GEO_KEYS=["lat","lon","azimuth"];
function geoStr(v){return String(v??"").trim().replace("−","-").replace(",",".")}
function geoBad(k,v){
  const s=geoStr(v);if(s==="")return false;
  if(!/^[+-]?\d+(\.\d+)?$/.test(s))return true;
  const x=+s,l=GEO_LIM[k];return x<l[0]||x>l[1];
}
function geoErr(k,v){return geoBad(k,v)?i18n(GEO_LIM[k][2]):""}
// Первая ошибка геопозиции записи (строка мастера, строка плана); пусто — всё верно
function geoRowErr(r){const k=GEO_KEYS.find(x=>geoBad(x,r[x]));return k?GEO_ROW_ERR[k]:""}
// Записывает в узел только заданное: запятая уже стала точкой, пустое поле узел не получает
function geoApply(node,r){GEO_KEYS.forEach(k=>{const v=geoStr(r[k]);if(v!=="")node[k]=v})}
// Есть ли у вида поля геопозиции: у ACFA и источника событий их нет, поле скрыто
function geoKindOk(type){return kindHasProp(type||"camera","lat")}
// Поле геопозиции в карточке найденного, в строке плана и в групповой правке; в форме «По адресу» — свои поля (manualFieldErrors)
// Рамка и текст под полем — после ухода из поля (geoBlur); верное значение снимает ошибку сразу
function geoInputHtml(k,val,on,o={}){
  const err=geoErr(k,val);
  return`<input class="dev-inline-input${err?" dev-id-bad":""}" data-geo="${k}"${o.pf?` data-pf="${o.pf}"`:""} value="${escHtml(val??"")}" placeholder="${escHtml(i18n(o.ph||"Не задано"))}" inputmode="decimal" autocomplete="off" aria-invalid="${err?"true":"false"}"${o.aria?` aria-label="${escHtml(o.aria)}"`:""} data-tip="${escHtml(i18n("Ввести градусы. Дробную часть можно отделить точкой или запятой."))}" ${o.lock?"disabled":""} ${o.stop?onEv("click",onEv.stop):""} ${onEv("input",[...on,onEv.value])} ${onEv("blur",["geoBlur",onEv.el])}><p class="dev-err" aria-live="polite">${escHtml(err)}</p>`;
}
function geoMark(el,show){
  const err=show?geoErr(el.dataset.geo,el.value):"";
  el.classList.toggle("dev-id-bad",!!err);el.setAttribute("aria-invalid",err?"true":"false");
  const p=el.parentElement?.querySelector(".dev-err");if(p)p.textContent=err;
}
function geoBlur(el){if(el&&el.isConnected)geoMark(el,true)}
onListen(import.meta.url,document,"input",e=>{const el=e.target;if(el?.dataset?.geo&&el.classList.contains("dev-id-bad")&&!geoBad(el.dataset.geo,el.value))geoMark(el,false)});
function devCardFieldHtml(r,lock,type){
  const id=lock?`<div class="dev-ro">${escHtml(deviceIdentifierPreview(r)||"—")}</div>`:`${(()=>{const t=foundIdTaken(r),nt=devIdNoteText(t,false);return`<input class="dev-inline-input${nt.err?" dev-id-bad":""}" data-found-id="${escHtml(r.id)}" aria-invalid="${nt.err?"true":"false"}" value="${escHtml(r.identifier||"")}" placeholder="Авто" ${devIdAttrs()} ${onEv("click",onEv.stop)} ${onEv("input",["foundIdInput",`${r.id}`,onEv.el])}><p class="dev-id-note${nt.err?" err":""}" aria-live="polite">${escHtml(nt.text)}</p>`})()}`;
  switch(type){
    case"name":return `<label>Название</label><input class="dev-inline-input" value="${escHtml(isDefaultDeviceName(r.name)?"":(r.name||""))}" placeholder="По умолчанию" ${lock?"disabled":""} ${onEv("click",onEv.stop)} ${onEv("input",["updateFoundDevice",`${r.id}`,"name",onEv.value])}>`;
    case"group":return `<label>Папка</label>${comboGroupHtml(r.group,["updateFoundDevice",`${r.id}`,"group"],{lock})}`;
    case"arch":{
      const fixed=lanArchFixed();
      if(fixed)return `<label>Привязать к архиву</label><div class="dev-ro">${escHtml(locName(fixed))}</div>`;
      return `<label>Привязать к архиву</label>${comboArchHtml(r.arch,["updateFoundDevice",`${r.id}`,"arch"],{lock})}`;
    }
    case"record":return foundRecordFieldHtml(r,lock);
    case"id":return `<label class="${!lock&&foundIdTaken(r)?"dev-id-bad-lb":""}">ID</label>${id}`;
    case"lat":case"lon":case"azimuth":return `<label>${i18n(GEO_LABEL[type])}</label>${geoInputHtml(type,r[type],["updateFoundDevice",`${r.id}`,type],{lock,stop:true})}`;
    default:return"";
  }
}
function recShowsSched(r){return hasLinkedArchive(r.arch)&&r.record==="sched"}
function deviceResultCard(r){
  const conflict=addressDeviceDuplicate(r),lock=r.added||r.planned||r.status==="bad";
  const mode=deviceViewMode();
  const ipHtml=`<a class="dev-web" href="http://${r.ip}:${r.port}" target="_blank" ${onEv("click",onEv.stop)}>${escHtml(r.ip)}</a>`;
  const net=`<div class="dev-net-group dev-gc1r1"><div class="dev-field dev-net-ip"><label>IP-адрес</label><div class="dev-ro">${ipHtml}</div></div><div class="dev-field dev-net-port"><label>Порт</label><div class="dev-ro">${r.port||80}</div></div></div>`;
  const user=`<div class="dev-field dev-gc${mode==="compact"?"4":"3"}r1"><label>Имя пользователя</label><input class="dev-inline-input" value="${escHtml(r.user||"")}" placeholder="Авто" ${lock?"disabled":""} ${onEv("click",onEv.stop)} ${onEv("input",["updateFoundDevice",`${r.id}`,"user",onEv.value])}></div>`;
  const pass=`<div class="dev-field dev-gc${mode==="compact"?"5":"3"}r${mode==="compact"?"1":"2"}"><label>Пароль</label>${devPassFieldHtml(r.pass||"",lock,`updateFoundDevice('${r.id}','pass',this.value)`)}</div>`;
  const parts=[net];
  let rows=1;
  if(mode==="compact"){
    parts.push(`<div class="dev-field dev-gc2r1"><label>Производитель</label>${foundVendorField(r)}</div>`);
    parts.push(`<div class="dev-field dev-gc3r1"><label>Модель</label>${foundModelField(r)}</div>`);
    parts.push(user,pass);
  }else{
    rows=mode==="extended"?3:2;
    parts.push(`<div class="dev-field dev-net-mac dev-gc1r2"><label>MAC-адрес</label><div class="dev-ro">${escHtml(r.mac||"—")}</div></div>`);
    parts.push(`<div class="dev-field dev-gc2r1"><label>Производитель</label>${foundVendorField(r)}</div>`);
    parts.push(`<div class="dev-field dev-gc2r2"><label>Модель</label>${foundModelField(r)}</div>`);
    parts.push(user,pass);
    parts.push(`<div class="dev-field dev-gc4r1">${devCardFieldHtml(r,lock,"name")}</div>`);
    parts.push(`<div class="dev-field dev-gc4r2">${devCardFieldHtml(r,lock,"group")}</div>`);
    parts.push(`<div class="dev-field dev-gc5r1">${devCardFieldHtml(r,lock,"arch")}</div>`);
    parts.push(`<div class="dev-field dev-gc5r2">${devCardFieldHtml(r,lock,"record")}</div>`);
    // Столбец «Расписания» шириной 0, пока режим не «По расписанию»: выбор режима плавно открывает столбец (devSchedFlip)
    parts.push(recShowsSched(r)?`<div class="dev-field dev-gc6r2 dev-slot${wizd.appear===`sched:${r.id}`?" dev-appear":""}"><label>${i18n("Расписание")}</label>${recSchedFieldHtml(r.recordScheduleId,["updateFoundDevice",`${r.id}`,"recordScheduleId"],{lock,stop:true,hint:false})}</div>`:`<div class="dev-field dev-gc6r2 dev-slot off" aria-hidden="true"></div>`);
    if(mode==="extended"){
      parts.push(`<div class="dev-field dev-gc2r3">${devCardFieldHtml(r,lock,"id")}</div>`);
      if(geoKindOk(r.type)){
        parts.push(`<div class="dev-field dev-geo dev-gc3r3">${devCardFieldHtml(r,lock,"lat")}</div>`);
        parts.push(`<div class="dev-field dev-geo dev-gc4r3">${devCardFieldHtml(r,lock,"lon")}</div>`);
        parts.push(`<div class="dev-field dev-geo dev-gc5r3">${devCardFieldHtml(r,lock,"azimuth")}</div>`);
      }
    }
  }
  // Смена режима записи: карточку рисуют в прежнем состоянии столбца, devSchedFlip меняет его плавно
  const flip=mode!=="compact"&&wizd.schedFlip===r.id,sched=mode!=="compact"&&recShowsSched(r)!==flip;
  const rowCls=(rows===1?"dev-card-1row":rows===2?"dev-card-2row":"dev-card-3row")+(sched?" dev-card-sched":"");
  const conflictHtml=conflict?`<div class="dev-conflict" style="grid-column:1/-1;grid-row:${rows+1}">Другое устройство уже использует этот IP-адрес и порт, но у него другой MAC-адрес.</div>`:"";
  return `<div class="dev-card-wrap"><div class="dev-card ${rowCls}"${flip?" data-sched-flip":""}>${parts.join("")}${conflictHtml}</div></div>`;
}
function deviceFocusIconSvg(){
  return lu("crosshair",16);
}
// Групповая правка — в шаге «План»: там все строки, из сети, по адресу и из файла (из прототипа 87)
function deviceHeadActionsHtml(selectedCount,showViewBtn){return showViewBtn?deviceFieldsBtnHtml():""}
function deviceFieldsBtnHtml(){
  const open=!!wizd.devFieldsPop,mode=deviceViewMode();
  const items=DEV_VIEW_MODES.map(([k,label,hint])=>`<label class="dev-view-opt"><input type="radio" name="devViewMode" value="${k}" ${mode===k?"checked":""} ${onEv("change",["setDeviceViewMode",`${k}`])}><span><b>${label}</b><small>${hint}</small></span></label>`).join("");
  const cur=DEV_VIEW_MODES.find(([k])=>k===mode);
  return `<div class="dev-fields-wrap" id="devFieldsWrap">
    <button type="button" class="ch-act dev-view-act ${open?"on":""}" data-tip="Вид списка устройств" ${onEv("click",["toggleDeviceFieldsPop",onEv.event])}>${cur?cur[1]:"Вид"}${CHEV_BTN}</button>
    <div class="dev-filt-pop dev-fields-pop ${open?"open":""}" ${onEv("click",onEv.stop)}>
      <div class="dev-fields-list">${items}</div>
    </div>
  </div>`;
}
function deviceFilterFieldHtml(selectedCount){
  const open=!!wizd.devFiltPop,hot=devFilterHot(),q=wizd.devFilter||"";
  const focusOn=deviceSelectedOnlyActive();
  const focusHidden=!selectedCount;
  const focusBtn=`<span class="sq-focus-wrap ${focusHidden?"is-reserved":""}"><button type="button" class="sq-focus ${focusOn?"on":""}" data-tip="${focusOn?"Показать все найденные":`Показать только выбранные (${selectedCount||0})`}" aria-pressed="${focusOn?"true":"false"}" aria-label="${focusOn?"Показать все найденные":`Показать только выбранные (${selectedCount||0})`}" ${onEv("click",["toggleDeviceSelectedOnly"])} ${focusHidden?"disabled tabindex=\"-1\"":""}>${deviceFocusIconSvg()}</button></span>`;
  return `<div class="dev-sq-wrap" id="devFiltWrap">
    <div class="sq">
      <span class="sq-lead" aria-hidden="true">${lu("search")}</span>
      <input id="devFilter" value="${escHtml(q)}" placeholder="Поиск в найденном" data-tip="${escHtml(i18n("Ввести слова через пробел. Консоль ищет каждое слово в IP-адресе, производителе, модели, названии и MAC-адресе."))}" ${onEv("input",["setDeviceFilter",onEv.value])} autocomplete="off">
      <button type="button" class="sq-clear ${q.trim()?"":"hide"}" data-tip="Очистить" ${onEv("click",["setDeviceFilter",""])}>${lu("x")}</button>
      ${focusBtn}
      <span class="sq-focus-wrap sq-filt-wrap"><button type="button" class="sq-focus ${open?"on":""} ${hot?"hot":""}" id="devFiltBtn" data-tip="${i18n(hot?"Фильтр списка применён":"Фильтр списка")}" aria-label="${i18n(hot?"Фильтр списка применён":"Фильтр списка")}" aria-pressed="${open?"true":"false"}" ${onEv("click",["toggleDeviceFiltPop",onEv.event])}>${lu("funnel")}</button></span>
    </div>
  </div>`;
}
function deviceSearchRefreshBtn(searching){
  return searching
    ?`<button type="button" class="ch-act" data-tip="Остановить поиск" ${onEv("click",["abortDeviceSearch"])}>${lu("square")}Остановить</button>`
    :`<button type="button" class="ch-act" data-tip="Обновить список" ${onEv("click",["refreshDeviceSearch"])}>${lu("refresh-cw")}Обновить</button>`;
}
function deviceListStatusHtml(searching){
  const progress=wizd.devSearchProgress||0,n=discoveredDeviceCount();
  if(wizd.devState==="error")return `<div class="dev-search-end err" role="alert">${lu("triangle-alert")}<span>${i18n("Консоль не смогла запустить поиск.")} ${escHtml(devErrSentence(wizd.devErr))}</span><button type="button" class="btn s" ${onEv("click",["refreshDeviceSearch"])}>${lu("refresh-cw")}${i18n("Искать снова")}</button></div>`;
  if(!searching){
    if(wizd.devEndState!=="done"&&wizd.devEndState!=="stopped")return "";
    const at=devClock(wizd.devFinishedAt);
    const what=wizd.devEndState==="done"?(at?"Консоль закончила поиск в":"Консоль закончила поиск"):(at?"Консоль остановила поиск в":"Консоль остановила поиск");
    return `<div class="dev-search-end ${wizd.devEndState}" aria-live="polite">${lu(wizd.devEndState==="done"?"circle-check":"square")}<span>${i18n(what)}${at?` ${at}`:""}. ${i18n("Устройств в списке:")} ${n}.</span></div>`;
  }
  const eta=devSearchEta();
  return `<div class="dev-search-progress" aria-live="polite"><div class="dev-search-progress-meta">${i18n("Поиск…")} ${progress}% · ${i18n("Найдено:")} ${n}${eta?` · ${i18n("Консоль закончит поиск около")} ${eta}`:""}</div><div class="dev-search-bar" role="progressbar" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100"><div class="dev-search-bar-fill" style="width:${progress}%"></div></div></div>`;
}
function discoveredDeviceCount(){
  return (wizd.devResults||[]).length;
}
function deviceSearchHtml(){
  const visibleRows=visibleDeviceResults(),rows=listDeviceResults(),searching=wizd.devState==="searching";
  const foundTotal=discoveredDeviceCount();
  const available=visibleRows.filter(r=>!r.added&&!r.planned&&r.status!=="bad").length;
  const selectable=selectableDeviceResults();
  const selectedCount=selectable.filter(r=>wizd.devSelected.has(r.id)).length;
  const selectedOnly=deviceSelectedOnlyActive();
  const allSelected=selectable.length>0&&selectedCount===selectable.length;
  const progress=wizd.devSearchProgress||0;
  const statusHtml=deviceListStatusHtml(searching);
  const resultsHtml=rows.length?rows.map(r=>{
    const action=devRowActions(r);
    return `<div class="dev-result ${r.added?"added":""}${r.planned?" planned":""}"><div class="dev-result-main">
      <input type="checkbox" aria-label="Выбрать ${escHtml(r.ip)}" ${wizd.devSelected.has(r.id)?"checked":""} ${r.added||r.planned||r.status==="bad"?"disabled":""} ${r.planned?`data-tip="Уже в плане"`:""} ${onEv("click",onEv.stop)} ${onEv("change",["toggleDeviceSelected",`${r.id}`,onEv.checked])}>
      <span class="dev-dot ${r.status}" data-tip="${DEVICE_STATUS_LABELS[r.status]}"></span>
      ${deviceResultCard(r)}
      <div class="dev-actions">${action}</div>
    </div></div>`;
  }).join("")+(searching?`<div class="dev-searching-note"><span class="dev-spin" aria-hidden="true"></span> Поиск продолжается… ${progress}%</div>`:""):searching?`<div class="dev-empty dev-empty-search"><span class="dev-spin" aria-hidden="true"></span>Ожидание первых результатов… ${progress}%</div>`:wizd.devState==="error"?`<div class="dev-empty">${i18n("Консоль не выполнила поиск.")}</div>`:wizd.devState==="idle"?`<div class="dev-empty">Запуск поиска устройств…</div>`:foundTotal?`<div class="dev-empty">Нет устройств, которые подходят под выбранные фильтры.</div>`:`<div class="dev-empty">Консоль не нашла устройства в сети.</div>`;
  // Одна строка управления вместо трёх: выбор, поиск по списку, обновление и
  // действие над выбранным — всё там же, где на него смотрят.
  return `<div class="dev-search-head">
  ${deviceArchiveWarning()}
  <div class="dev-toolbar">
    ${deviceSearchWhereHtml()}
    <div class="dev-toolbar-row">
      <input type="checkbox" id="devSelectAll" aria-label="Выбрать все найденные устройства" ${allSelected?"checked":""} ${available&&!selectedOnly?"":"disabled"} data-tip="${selectedOnly?"Чтобы изменить выбор, снять «Показать только выбранные»":""}" ${onEv("change",["toggleSelectAllVisible",onEv.checked])}>
      <span class="dev-list-head-spacer" aria-hidden="true"></span>
      ${deviceFilterFieldHtml(selectedCount)}
      <div class="dev-toolbar-actions">${deviceSearchRefreshBtn(searching)}${deviceHeadActionsHtml(selectedCount,!!(rows.length||foundTotal))}</div>
    </div>
    ${statusHtml}
  </div>
  </div>
  <div class="dev-list-area">${wizd.devFiltPop?`<aside class="dev-filt-side${wizd.appear==="filt"?" dfs-in":""}${wizd.devFiltClosing?" dfs-out":""}" id="devFiltSide" aria-label="${escHtml(i18n("Фильтр списка"))}">${devFilterBlockHtml()}</aside>`:""}<div class="dev-results-scroll"><div class="dev-results">${resultsHtml}</div></div></div>`;
}
function manualModels(vendor){return Object.hasOwn(DEVICE_MODELS,vendor||"")?DEVICE_MODELS[vendor]:[]}
// ── Каталог по виду и ветка модели (F21, A2, A3, A4, F16, F17, F20, F26) ──
// Производители и модели берутся из описания вида строки: «IP-устройство» — camera, «с хранилищем» — ipsrv, источник событий — eventsrc,
// ACFA — acfa. Поля модели лежат в части allOf схемы вида: if {vendor, model} then {properties}. Консоль решает ветку тем же drvSolve,
// что и карточка объекта: подпись, пример и подсказку адреса, умолчание порта, скрытые поля (x-hidden) и свои поля модели.
// В HTML нет ни одного особого случая по имени производителя или модели
function rowKind(r){return({storage:"ipsrv",ipsrv:"ipsrv",eventsrc:"eventsrc",acfa:"acfa"})[r?.type]||"camera"}
function catalogOf(kind){return DEVICE_CATALOG[kind]||DEVICE_MODELS}
function catalogVendors(kind){return Object.keys(catalogOf(kind))}
function catalogHas(kind,vendor){return Object.hasOwn(catalogOf(kind),vendor||"")}
function catalogModels(kind,vendor){const c=catalogOf(kind);return Object.hasOwn(c,vendor||"")?c[vendor]:[]}
// Поля формы, которые образуют ядро строки: их ветка модели не рисует блоком, а меняет (подпись, пример, скрытие)
const MODEL_CORE=new Set(["ip","port","login","password","vendor","model"]);
const modelMemo=new Map(),modelCondMemo=new Map();
// Поля, от которых зависят ветки вида (в условиях if, и во вложенных): только их значения влияют на решение схемы
function modelConds(kind){
  if(modelCondMemo.has(kind))return modelCondMemo.get(kind);
  const out=new Set(),walk=x=>{if(!x)return;(x.allOf||[]).forEach(walk);if(x.if){Object.keys(x.if.properties||{}).forEach(f=>out.add(f));walk(x.then);walk(x.else)}};
  walk(KINDS.get(kind)?.schema);modelCondMemo.set(kind,out);return out;
}
function modelSolveProps(kind,vals){
  const k=kind+"|"+JSON.stringify(vals),hit=modelMemo.get(k);
  if(hit)return hit;
  const p=drvSolve(KINDS.get(kind)?.schema,vals).properties||{};
  modelMemo.set(k,p);return p;
}
// Схема строки, решённая по производителю, модели и значениям, от которых зависят ветки (kp — значения полей модели)
function modelSchema(r){
  const kind=rowKind(r),vals={},cf=modelConds(kind);
  if(r?.vendor)vals.vendor=r.vendor;
  if(r?.model)vals.model=r.model;
  Object.entries(r?.kp||{}).forEach(([f,v])=>{if(cf.has(f))vals[f]=v});
  return modelSolveProps(kind,vals);
}
function modelBase(kind){return modelSolveProps(kind,{})}
function modelHidden(r,f){return!!modelSchema(r)[f]?.["x-hidden"]}
// Свой адрес модели: ветка задала ip с примером (экран, окно, USB, RTP, Interop). У него нет проверки IPv4, диапазона и «Определить»
function modelAddr(r){const p=r?.vendor&&r?.model?modelSchema(r).ip:null;return p?.examples?.length?p:null}
function modelNoCreds(r){return!!r?.vendor&&modelHidden(r,"login")&&modelHidden(r,"password")}
// Пробел A36: ветка модели скрыла ip (виртуальная камера): адреса у устройства нет — ни поля в форме, ни проверки, ни повтора
function modelNoAddr(r){return!!r?.vendor&&rowKind(r)==="camera"&&modelHidden(r,"ip")}
function modelChannelsOn(r){const p=r?.vendor?modelSchema(r).channels:null;return!!p&&!p["x-hidden"]}
// ── Виртуальные входы IP-сервера HttpListener (A5) ──
// Число входов задаёт поле inputs ветки модели. Есть поле — консоль создаёт IP-сервер и N входов одним запросом
const INPUTS_MAX=64;
function modelInputsOn(r){const p=r?.vendor?modelSchema(r).inputs:null;return!!p&&!p["x-hidden"]}
function inputsRaw(m){return String(m?.inputs??modelSchema(m).inputs?.default??"").trim()}
function inputsErr(m){
  const p=modelSchema(m).inputs,v=inputsRaw(m),n=+v,lo=p?.minimum??1,hi=p?.maximum??INPUTS_MAX;
  return/^\d+$/.test(v)&&n>=lo&&n<=hi?"":i18n("Ввести число от {lo} до {hi}.").replace("{lo}",lo).replace("{hi}",hi)
}
function inputsOf(m){return m?.type==="camera"&&modelInputsOn(m)&&!inputsErr(m)?+inputsRaw(m):0}
function inputsNote(m){
  const n=inputsOf(m);
  return n?i18n(`Консоль создаст IP-сервер и {n} ${plural(n,"вход|входа|входов")}. Номера входам даст сервер.`).replace(/\{n\}/g,n):""
}
function inputSensors(parentId,n){return Array.from({length:n},(_,i)=>({id:parentId+"in"+(i+1),type:"sensor",name:i18n("Вход")+" "+(i+1),norm:NORM_RU.open,online:true,devices:[]}))}
// Поля модели: открыты веткой (в схеме вида скрыты), кроме ядра. «Каналы» у RTSP стоят на своём месте, а не в блоке
function modelFields(m){
  if(!m?.vendor)return[];
  const base=modelBase(rowKind(m)),rtsp=manualIsRtsp(m);
  return sfEntries({properties:modelSchema(m)}).filter(([f,p])=>!MODEL_CORE.has(f)&&base[f]?.["x-hidden"]&&(!p["x-transient"]||f==="channels"&&!rtsp));
}
// Значения полей модели для запроса: заданные в форме, иначе умолчание схемы
function modelNodeProps(m){
  const out={};
  modelFields(m).forEach(([f,p])=>{
    if(f==="channels"||f==="inputs")return;
    const v=m.kp?.[f]??p.default;
    if(v!==undefined&&v!==null&&v!=="")out[f]=v;
  });
  return out;
}
// Сменили производителя или модель: поля модели и порт — как у новой ветки. Порт, который человек не правил, берёт умолчание ветки
function modelPortSync(m){
  if(m.portTyped)return;
  const d=modelSchema(m).port?.default;
  if(d!=null){m.port=d;m.portSynced=true}
  else if(m.portSynced){m.port=80;m.portSynced=false}
}
function modelReset(m,keepChannels){
  m.kp={};
  if(!keepChannels){const c=modelSchema(m).channels;m.channels=c&&!c["x-hidden"]?(c.default??1):1}
  const inp=modelSchema(m).inputs;m.inputs=inp&&!inp["x-hidden"]?String(inp.default??1):"";
  modelPortSync(m);
}
// Схема адреса: «dshow://…» — dshow, «192.168.10.5:Server1:3» — без схемы, три части через «:». Пример модели — образец вида адреса
function addrScheme(s){const x=/^([a-z]+)\d*:\/\//i.exec(String(s||"").trim());return x?x[1].toLowerCase():""}
// Мягкая проверка: не блокирует «В план», только предупреждает под полем
function modelAddrWarn(m){
  const ma=modelAddr(m),v=String(m.ip||"").trim();
  if(!ma||!v)return"";
  const ok=ma.examples.some(e=>{const a=addrScheme(e);return a?addrScheme(v)===a:!addrScheme(v)&&v.split(":").length===String(e).split(":").length});
  return ok?"":`${i18n("Адрес не похож на пример модели")}: ${ma.examples[0]}. ${i18n("Проверить адрес.")}`;
}
// Предупреждение модели (F26): description ветки, который отличается от описания поля в самом виде
function modelWarnText(r){
  if(!r?.vendor||!r?.model)return"";
  const t=modelSchema(r).model?.description;
  return t&&t!==modelBase(rowKind(r)).model?.description?t:"";
}
function modelWarnHtml(r){
  const t=modelWarnText(r);
  return t?`<span class="dev-warn-ic" role="img" tabindex="0" aria-label="${escHtml(i18n("Ограничения общего драйвера"))}" data-tip="${escHtml(i18n(t))}">${lu("triangle-alert",16)}</span>`:"";
}
// Название IP-сервера из каналов модели: «Axis General Device»; модель, что уже начинается с производителя, — как есть
function modelServerName(m){
  const v=String(m.vendor||"").trim(),t=String(m.model||"").trim();
  return t.toLowerCase().startsWith(v.toLowerCase())?t:`${v} ${t}`.trim();
}
// Камеры каналов модели «N каналов» (не RTSP): «Канал 1…N», videoChannel 1…N, производитель и поля модели — у каждой
function modelChannelCams(parentId,n,o){
  return Array.from({length:n},(_,k)=>{
    const id=parentId+"c"+(k+1),pre=o.short!=null&&o.short!==""?String(o.short):"";
    const c={id,type:"camera",name:`${i18n("Канал")} ${k+1}`,short:pre?`${pre}.${k+1}`:String(k+1),online:true,arch:o.arch||null,rec:o.rec||"none",devices:[],vendor:o.vendor,vch:k+1};
    if(Object.keys(o.kp||{}).length)c.kp={...o.kp};
    if(c.rec==="sched"&&schOk(o.sched))c.recordScheduleId=o.sched;
    if(c.rec==="motion"&&o.arch)c.devices.push({id:id+"det",type:"det",name:"Детектор движения",kind:DET_KIND_RU.motion,online:true});
    return c;
  });
}
function modelChannelsNote(m,n){
  // Предложения целиком, с {n}: перевод ищет ключ по всей фразе
  const d=modelSchema(m).channels?.description||"",w=plural(n,"камеру|камеры|камер");
  const t=n<2?"Консоль добавит одну камеру.":d?`Консоль добавит IP-сервер и {n} ${w}.`:`Консоль добавит IP-сервер и {n} ${w}: от «Канал 1» до «Канал {n}».`;
  return i18n(t).replace(/\{n\}/g,n)+(d?" "+i18n(d):"");
}
// Подсказки под адресом: описание адреса и порта из ветки и мягкое предупреждение
function modelAddrHintsHtml(m){
  const ma=modelAddr(m),lines=[ma?.description,!modelHidden(m,"port")&&modelSchema(m).port?.description].filter(Boolean);
  const w=wizd.manualShow?.has("ip")?modelAddrWarn(m):"";
  return`<div class="full dev-addr-hints">${lines.map(t=>`<p class="rtsp-ch-hint">${escHtml(i18n(t))}</p>`).join("")}<p class="rtsp-ch-hint dev-addr-warn" id="devAddrWarn" aria-live="polite">${escHtml(w)}</p></div>`;
}
// Блок «Параметры модели» внизу формы: поля — из схемы по sfFieldHtml (область mdl), значения — m.kp
// Подсказка под переключателем — текст состояния из x-enum-labels поля (true / false)
function modelSwitchText(p,on){const t=p?.["x-enum-labels"]?.[String(!!on)];return t?textOf(t):""}
function modelSwitchHtml(f,p,v){
  const on=!!v,t=escHtml(propLabel(p,f)),tx=modelSwitchText(p,on)||p.description||"";
  return`<div class="full dev-model-sw"><span class="cs-send" ${onEv("click",["sfToggle","mdl","m",f])}><span class="sw ${on?"on":""}" role="switch" tabindex="0" data-sm="${escHtml(f)}" aria-checked="${on}" aria-label="${t}" ${onEv("keydown",["devSendKey",onEv.event,"sfToggle","mdl","m",f])}></span><b>${t}</b></span><p class="sub dev-send-hint" data-sm-hint="${escHtml(f)}">${escHtml(i18n(tx))}</p></div>`;
}
function modelChannelsFieldHtml(m,p){
  const n=Math.max(1,Math.min(RTSP_CH_MAX,parseInt(m.channels,10)||1));
  return`<div><label>${escHtml(propLabel(p,"channels"))}</label><input type="number" min="${p.minimum??1}" max="${p.maximum??RTSP_CH_MAX}" value="${n}" data-tip="${i18n("Ввести число каналов регистратора. Один канал — одна камера.")}" ${onEv("change",["changeManualChannels",onEv.value])}></div>
  <p class="full rtsp-ch-hint dev-model-note" aria-live="polite">${escHtml(modelChannelsNote(m,n))}</p>`;
}
// Поле стоит под моделью (как «Каналы» у RTSP) и проявляется на своём месте, не сдвигая соседей
function modelInputsFieldHtml(m,p,appear){
  const err=inputsErr(m),note=err||inputsNote(m);
  return`<div class="dev-slot${appear?" dev-appear":""}"><label>${escHtml(propLabel(p,"inputs"))}</label><input id="devManInputs" type="number" min="${p.minimum??1}" max="${p.maximum??INPUTS_MAX}" value="${escHtml(inputsRaw(m))}"${err?` class="dev-bad" aria-invalid="true"`:""} aria-describedby="devManInputsNote" data-tip="${escHtml(i18n(p.description))}" ${onEv("input",["changeManualInputs",onEv.value])}></div>
  <p class="full rtsp-ch-hint dev-model-note${err?" dev-addr-warn":""}" id="devManInputsNote" aria-live="polite">${escHtml(note)}</p>`;
}
// Число входов правят на ходу: меняем только подпись и рамку поля, чтобы курсор остался в поле
function changeManualInputs(v){
  const m=wizd.manual;if(!m)return;
  m.inputs=String(v).trim();wizd.manualAddedId=null;
  const err=inputsErr(m),el=document.getElementById("devManInputs"),nt=document.getElementById("devManInputsNote");
  if(el){el.classList.toggle("dev-bad",!!err);el.setAttribute("aria-invalid",err?"true":"false")}
  if(nt){nt.textContent=err||inputsNote(m);nt.classList.toggle("dev-addr-warn",!!err)}
}
function modelBlockHtml(m,appear){
  const fs=modelFields(m);
  wizd.mSig=JSON.stringify(fs.map(([f])=>f));
  if(!fs.length)return"";
  const cls=appear==="model"?" dev-appear":"";
  const body=fs.map(([f,p])=>{
    if(f==="channels")return modelChannelsFieldHtml(m,p);
    const v=m.kp?.[f]??p.default;
    if(sfWidget(p)==="switch")return modelSwitchHtml(f,p,v);
    return sfFieldHtml("mdl","m",f,p,v,{desc:true,ph:p.examples?.[0]});
  }).join("");
  return`<div class="dev-model${cls}"><div class="full dev-model-hd"><b>${i18n("Параметры модели")}: ${escHtml(m.model)}</b></div>${body}</div>`;
}
// Поле модели изменили: поля блока, что зависят от него, и порт — как у новой ветки; блок целиком — только если его состав изменился
function modelChanged(f){
  const m=wizd?.manual;if(!m)return;
  const was=m.port,hint=document.querySelector(`[data-sm-hint="${CSS.escape(f)}"]`);
  if(hint){const p=modelSchema(m)[f];hint.textContent=i18n(modelSwitchText(p,m.kp?.[f]??p?.default)||p?.description||"")}
  modelPortSync(m);
  const sig=JSON.stringify(modelFields(m).map(([x])=>x));
  if(sig!==wizd.mSig){wizd.appear="model";renderDeviceWizard();return}
  if(m.port!==was){const el=document.getElementById("devManPort");if(el)el.value=m.port}
}
// Камеру с производителем RTSP подключают по адресу потока: вместо IP и порта — одно поле RTSP
function isRtspVendor(v){return /^rtsp$/i.test(String(v||"").trim())}
function manualIsRtsp(m){return m.type==="camera"&&isRtspVendor(m.vendor)}
// RTSP-регистратор на N каналов. В Axxon One это модель N_channel_device производителя RTSP:
// сервер создаёт IP-сервер и N камер. Адрес канала — шаблон с {канал}, его можно поправить у каждого канала
const RTSP_CH_MAX=64;
// Число каналов задаёт поле channels ветки модели (RTSP, General Device, Virtual IP server): нет такого поля у модели — один канал
function rtspChannelsOf(m){const n=parseInt(m?.channels,10);return m?.type==="camera"&&modelChannelsOn(m)&&n>1?Math.min(n,RTSP_CH_MAX):1}
function rtspChannelModel(n){return`${n}_channel_device`}
function rtspModelChannels(model){const x=/^(\d+)_channel_device$/i.exec(String(model||"").trim());return x?Math.min(+x[1],RTSP_CH_MAX):0}
const RTSP_CH_RE=/\{(канал|ch|n)\}/gi;
function rtspChannelUrl(tpl,i){const t=String(tpl||"").trim();return t.search(RTSP_CH_RE)>=0?t.replace(RTSP_CH_RE,String(i)):""}
function rtspChannelUrls(m,n){return Array.from({length:n},(_,k)=>{const own=String(m.chUrls?.[k+1]||"").trim();return own||rtspChannelUrl(m.rtsp||m.rtspUrl,k+1)})}
// Камеры каналов регистратора: «Канал 1…N», адрес RTSP — у каждой своё
function rtspChannelCams(parentId,urls,o={}){
  const pre=o.short!=null&&o.short!==""?String(o.short):"";
  return urls.map((url,k)=>{
    const id=parentId+"c"+(k+1);
    const c={id,type:"camera",name:`${i18n("Канал")} ${k+1}`,short:pre?`${pre}.${k+1}`:String(k+1),online:true,arch:o.arch||null,rec:o.rec||"none",devices:[]};
    if(c.rec==="sched"&&schOk(o.sched))c.recordScheduleId=o.sched;
    if(url)c._f={RTSP:url};
    if(c.rec==="motion"&&o.arch)c.devices.push({id:id+"det",type:"det",name:"Детектор движения",kind:DET_KIND_RU.motion,online:true});
    return c;
  });
}
function changeManualChannels(v){
  const m=wizd.manual,n=Math.max(1,Math.min(RTSP_CH_MAX,parseInt(v,10)||1));
  m.channels=n;
  if(manualIsRtsp(m)){if(n>1)m.model=rtspChannelModel(n);else if(rtspModelChannels(m.model))m.model=""}
  wizd.manualAddedId=null;renderDeviceWizard();
}
// Шаблон и правки каналов меняют только подсказки в списке: перерисовка окна сбросила бы фокус поля
function rtspChPreview(){
  const m=wizd.manual;
  document.querySelectorAll("[data-rtsp-ch]").forEach(el=>{const i=+el.dataset.rtspCh;el.placeholder=rtspChannelUrl(m.rtsp,i)||i18n("Указать позже");el.classList.toggle("own",!!String(m.chUrls?.[i]||"").trim())});
}
function updateManualChannelUrl(i,v){const m=wizd.manual;m.chUrls={...(m.chUrls||{}),[i]:v};rtspChPreview()}
function rtspChannelsHtml(m,n){
  const rows=Array.from({length:n},(_,k)=>{const i=k+1,own=m.chUrls?.[i]||"";
    return`<label for="rtspCh${i}">${i18n("Канал")} ${i}</label><input id="rtspCh${i}" data-rtsp-ch="${i}" class="${own.trim()?"own":""}" value="${escHtml(own)}" placeholder="${escHtml(rtspChannelUrl(m.rtsp,i)||i18n("Указать позже"))}" ${onEv("input",["updateManualChannelUrl",i,onEv.value])}>`}).join("");
  return`<div class="full rtsp-ch"><div class="rtsp-ch-hd"><b>${i18n("Каналы регистратора")}</b><span>${escHtml(`${i18n("Консоль создаст IP-сервер с моделью")} ${rtspChannelModel(n)} ${i18n("и")} ${n} ${i18n(plural(n,"камеру|камеры|камер"))}.`)}</span></div>
    <div class="rtsp-ch-list">${rows}</div>
    <p class="rtsp-ch-hint">${i18n("Пустое поле берёт адрес из шаблона. Адрес канала можно указать и позже, в карточке камеры.")}</p></div>`;
}
// ── GB/T28181: строка адреса и один SIP-сервер ──
// Axxon One, «Connecting cameras via the GB/T28181 protocol» (lexiro 292016): у производителя GBT28181 в поле адреса —
// [gbt://]deviceID[/videoPort | /первый-последний]@serverID[-serverLocalIP[/serverExternalIP]]; deviceID и serverID — 20 цифр.
// Порт — локальный SIP-порт сервера (по умолчанию 5060), логин и пароль не нужны. Модель контракт требует, как у всех камер без RTSP. Часть после @ и порт — SIP-сервер:
// он один на все устройства GB/T, иначе драйвер не запустит устройство. Контракт строку не разбирает (ip — свободная строка),
// поэтому проверяет консоль; уже добавленные устройства GB/T — GET /units?q=GBT28181&fields=vendor
const GBT_PORT=5060;
function isGbtVendor(v){return /^gbt28181$/i.test(String(v||"").trim())}
function manualIsGbt(m){return m.type==="camera"&&isGbtVendor(m.vendor)}
function gbtIpOk(s){return /^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(s)&&s.split(".").every(x=>+x<=255)}
function gbtParse(s){
  const t=String(s||"").trim();
  if(!t)return{err:"Ввести адрес GB/T28181."};
  const m=t.match(/^(?:gbt:\/\/)?([^/@]*)(?:\/([^@]*))?@(.*)$/i);
  if(!m)return{err:"После ID устройства ввести знак @ и ID SIP-сервера."};
  const [,dev,ports,rest]=m;
  if(!/^\d{20}$/.test(dev))return{err:"ID устройства должен содержать 20 цифр."};
  let p1=null,p2=null;
  if(ports!==undefined){
    const pm=ports.match(/^(\d{1,5})(?:-(\d{1,5}))?$/);
    if(!pm)return{err:"Порт видео должен быть числом или диапазоном «первый-последний»."};
    p1=+pm[1];p2=pm[2]?+pm[2]:null;
    if(p1<1||p1>65535||(p2!==null&&(p2>65535||p2<p1)))return{err:"Порт видео должен быть от 1 до 65535. Первый порт диапазона не может быть больше последнего."};
  }
  const sm=rest.match(/^([^-]*)(?:-([^/]*)(?:\/(.*))?)?$/);
  if(!sm||!/^\d{20}$/.test(sm[1]))return{err:"ID SIP-сервера после @ должен содержать 20 цифр."};
  const loc=sm[2]||"",ext=sm[3]||"";
  // Хвост без адреса («…@S-», «…-IP/») драйвер прочтёт иначе, чем консоль сравнит: такой строки не пускаем
  if(sm[2]!==undefined&&!loc&&!ext)return{err:"После знака «-» ввести локальный или внешний IP-адрес сервера."};
  if(sm[3]!==undefined&&!ext)return{err:"После знака «/» ввести внешний IP-адрес сервера."};
  if(loc&&!gbtIpOk(loc))return{err:"Локальный IP-адрес сервера неверный. Пример: 10.0.40.246."};
  if(ext&&!gbtIpOk(ext))return{err:"Внешний IP-адрес сервера неверный. Пример: 113.125.160.58."};
  return{dev,p1,p2,server:sm[1],loc,ext,sip:sm[1]+(loc||ext?"-"+loc+(ext?"/"+ext:""):"")};
}
// Ключ SIP-сервера: часть после @ и порт — Axxon One требует, чтобы совпадало всё
function gbtKey(sip,port){return sip+" : "+(+port||GBT_PORT)}
// Порт по умолчанию: у GB/T — SIP-порт 5060, у остальных — 80
function gbtDefPort(vendor,type){return(type||"camera")==="camera"&&isGbtVendor(vendor)?GBT_PORT:80}
// Устройства GB/T на серверах: GET /units?q=GBT28181&fields=vendor. Счётчик — общий: ответ закрытого мастера не попадёт в новый
let gbtLoadSeq=0;
function gbtPeersLoad(){
  if(!wizd)return;
  wizd.gbtPeers=null;wizd.gbtPeersFailed=false;
  const seq=++gbtLoadSeq,w=wizd;
  const done=()=>{if(addPlan)addPlan.gbtMemo=null;gbtNotePaint();if(addPlan?.rows?.some(r=>isGbtVendor(r.r?.vendor)))planRepaint()};
  unitsAll({q:"GBT28181",fields:"vendor"}).then(items=>{
    if(seq!==gbtLoadSeq||w!==wizd)return;
    wizd.gbtPeers=items.filter(u=>isGbtVendor(u.properties?.vendor)).map(u=>({name:u.name,ip:String(u.properties?.ip||""),port:+u.properties?.port||GBT_PORT,serverId:u.properties?.serverId||null}));
    done();
  }).catch(()=>{if(seq===gbtLoadSeq&&w===wizd){wizd.gbtPeers=[];wizd.gbtPeersFailed=true;done()}});
}
// Список ещё не пришёл: проверять не с чем. undefined — не просили: просим (план из файла, правка строки плана)
function gbtPeersPending(){
  if(!wizd)return false;
  if(wizd.gbtPeers===undefined)gbtPeersLoad();
  return wizd.gbtPeers===null;
}
// SIP-серверы одного сервера Axxon (serverID и локальный IP — адреса этого сервера, правило «один SIP-сервер» — на сервер):
// устройства на нём и строки плана, что встанут на него. Ключ → {sip, port, n, names, pids}. Память сбрасывает planTouch
function gbtCounts(sid){
  const memo=addPlan.gbtMemo||(addPlan.gbtMemo=new Map());
  if(memo.has(sid))return memo.get(sid);
  const by=new Map(),add=(ip,port,name,pid)=>{
    const g=gbtParse(ip);if(g.err)return;
    const key=gbtKey(g.sip,port),x=by.get(key)||{key,sip:g.sip,port:+port||GBT_PORT,n:0,names:[],pids:new Set()};
    x.n++;if(name&&!x.names.includes(name))x.names.push(name);if(pid)x.pids.add(pid);by.set(key,x);
  };
  (wizd?.gbtPeers||[]).forEach(p=>{if(!sid||!p.serverId||p.serverId===sid)add(p.ip,p.port,p.name,null)});
  (addPlan.rows||[]).forEach(row=>{
    const r=row.r||{};
    if((r.type||"camera")!=="camera"||!isGbtVendor(r.vendor)||row.state==="fail")return;
    if(sid&&row.serverId&&row.serverId!==sid)return;
    const ip=String(r.ip||"").trim();
    add(ip,r.port,`${r.name||gbtParse(ip).dev||ip} — ${i18n("в плане")}`,row.pid);
  });
  memo.set(sid,by);
  return by;
}
// Что принято на сервере без проверяемой строки (pid — её строка плана, её не считаем): ref — SIP-сервер большинства,
// same и diff — сколько других устройств с ключом key и с другим
function gbtRef(sid,key,pid){
  let ref=null,same=0,diff=0;
  gbtCounts(sid).forEach(x=>{
    const n=x.n-(pid&&x.pids.has(pid)?1:0);if(n<=0)return;
    if(x.key===key)same+=n;else diff+=n;
    if(!ref||n>ref.n)ref={...x,n};
  });
  return{ref,same,diff};
}
// Сервер, на который встанет устройство из формы: выбранный в дереве сервер или сервер плана
function gbtFormSid(){const s=deviceTarget();return handOf(s,"server")?s.id:planServerId()}
const GBT_ONE_SIP="Все устройства GB/T одного сервера должны использовать один SIP-сервер. Взять SIP-сервер других устройств или изменить его у них.";
const GBT_WAIT="Подождать: консоль проверяет SIP-сервер других устройств GB/T.";
// Что мешает добавить: текст ошибки или "". pid — строка плана, sid — её сервер
function gbtIssue(ip,port,sid,pid){
  const g=gbtParse(ip);
  if(g.err)return g.err;
  if(gbtPeersPending())return GBT_WAIT;
  const {ref}=gbtRef(sid,gbtKey(g.sip,port),pid);
  return ref&&ref.key!==gbtKey(g.sip,port)?GBT_ONE_SIP:"";
}
function gbtBlock(m){return manualIsGbt(m)?gbtIssue(m.ip,m.port,gbtFormSid(),null):""}
function gbtNoteHtml(m){
  const ex="34020000001320000008@34020000002000000001";
  const fmt=`<span>${i18n("Формат")}: <code>[gbt://]${i18n("ID устройства")}[/${i18n("порт видео")}]@${i18n("ID SIP-сервера")}[-[${i18n("локальный IP")}][/${i18n("внешний IP")}]]</code>. ${i18n("Пример")}: <code>${ex}</code></span>`;
  const t=String(m.ip||"").trim();
  if(!t)return fmt;
  const g=gbtParse(t);
  if(g.err)return `${fmt}<span class="gbt-st err">${lu("triangle-alert",14)} ${escHtml(i18n(g.err))}</span>`;
  const parts=[`${i18n("устройство")} ${g.dev}`,`${i18n("SIP-сервер")} ${g.server}`];
  if(g.p1)parts.push(`${i18n("порт видео")} ${g.p1}${g.p2?"–"+g.p2:""}`);
  if(g.loc)parts.push(`${i18n("локальный IP")} ${g.loc}`);
  if(g.ext)parts.push(`${i18n("внешний IP")} ${g.ext}`);
  const ok=`<span class="gbt-st ok">${lu("circle-check",14)} ${escHtml(parts.join(", "))}</span>`;
  if(gbtPeersPending())return `${fmt}${ok}<span class="gbt-st">${i18n("Консоль проверяет SIP-сервер других устройств GB/T…")}</span>`;
  const mine=gbtKey(g.sip,m.port),{ref,same,diff}=gbtRef(gbtFormSid(),mine,null);
  if(!ref)return `${fmt}${ok}<span class="gbt-st">${i18n(wizd.gbtPeersFailed?"Консоль не смогла проверить другие устройства GB/T.":"На этом сервере других устройств GB/T нет. Следующие устройства GB/T этого сервера должны использовать этот же SIP-сервер и порт.")}</span>`;
  if(ref.key===mine&&!diff)return `${fmt}${ok}<span class="gbt-st ok">${lu("circle-check",14)} ${escHtml(i18n("SIP-сервер и порт совпадают с другими устройствами GB/T этого сервера")+": "+same)}</span>`;
  if(ref.key===mine)return `${fmt}${ok}<span class="gbt-st warn">${lu("triangle-alert",14)} ${escHtml(i18n("У других устройств GB/T этого сервера другой SIP-сервер или порт. Драйвер не запустит их")+": "+diff)}</span>`;
  const names=ref.names.slice(0,3).join(", ");
  return `${fmt}${ok}<span class="gbt-st err">${lu("triangle-alert",14)} ${escHtml(i18n("Другие устройства GB/T этого сервера используют SIP-сервер")+` ${ref.sip}, ${i18n("порт")} ${ref.port} (${names}${ref.names.length>3?" …":""}). `+i18n("Консоль может подключить устройства GB/T одного сервера только к одному SIP-серверу."))}
    <button type="button" class="btn s" ${onEv("click",["gbtUseRef"])}>${escHtml(i18n("Взять этот SIP-сервер"))}</button></span>`;
}
function gbtNotePaint(){
  const m=wizd?.manual,el=document.getElementById("gbtNote");
  if(!el||!m||!manualIsGbt(m))return;
  el.innerHTML=gbtNoteHtml(m);
  const bad=!!String(m.ip||"").trim()&&!!gbtBlock(m)&&gbtBlock(m)!==GBT_WAIT;
  document.getElementById("devManIp")?.classList.toggle("gbt-bad",bad);
}
// Подставить SIP-сервер и порт других устройств: ID устройства и порт видео остаются
function gbtUseRef(){
  const m=wizd.manual,g=gbtParse(m.ip);
  if(g.err)return;
  const {ref}=gbtRef(gbtFormSid(),gbtKey(g.sip,m.port),null);
  if(!ref)return;
  m.ip=String(m.ip).trim().replace(/@.*$/,"")+"@"+ref.sip;m.port=ref.port;
  renderDeviceWizard();
  document.getElementById("devManIp")?.focus();
}
function updateManual(key,value){
  const was=wizd.manual[key];
  wizd.manual[key]=value;
  if(key==="port")wizd.manual.portTyped=true;
  if(key==="rtsp"){rtspChPreview();const h=document.getElementById("devRtspUrls");if(h)h.innerHTML=rtspUrlsHintHtml(value)}
  // Модель N_channel_device, набранную руками, консоль понимает так же, как выбор в поле «Каналы»
  if(key==="model"&&manualIsRtsp(wizd.manual)){const n=rtspModelChannels(value);if(n&&n!==rtspChannelsOf(wizd.manual)){changeManualChannels(n);return}}
  // Другая модель — другая ветка схемы: поля модели, адрес и порт меняются, блок «Параметры модели» проявляется без сдвига соседей
  if(key==="model"&&value!==was){modelReset(wizd.manual,manualIsRtsp(wizd.manual));wizd.appear="model";wizd.manualAddedId=null;renderDeviceWizard();return}
  if((key==="ip"||key==="port")&&manualIsGbt(wizd.manual))gbtNotePaint();
  if(key==="arch"&&!hasLinkedArchive(value))wizd.manual.record="none";
  if(key==="record")wizd.appear=value==="sched"?"sched":"";
  if(key==="arch"||key==="record")renderDeviceWizard();
  else if(key==="ip"||key==="ipTo"||key==="port"||GEO_KEYS.includes(key)){
    if(!manualFieldErrors(wizd.manual)[key])wizd.manualShow?.delete(key);   // верное значение сразу снимает ошибку
    manualCheckPaint();
  }
}
function changeManualType(type){
  const m=wizd.manual,pos=posDrivers();
  m.type=type;wizd.manualAddedId=null;wizd.manualShow=new Set();wizd.manualStrict=false;
  // У каждого типа свой каталог (F21). Источник событий: производитель — драйвер кассы из вида eventsrc.
  // Производителя, которого нет в каталоге нового типа, консоль очищает вместе с моделью
  if(handOf(m,"eventsrc")){const v=pos.includes(m.vendor)?"":pos[0]||"";if(v){m.vendor=v;m.model=catalogModels("eventsrc",v)[0]||"";m.channels=1}}
  else if(!catalogHas(rowKind(m),m.vendor)){m.vendor="";m.model="";m.channels=1}
  modelReset(m);
  wizd.appear="model";
  renderDeviceWizard();
}
// Список драйверов кассы — 4 пункта, обычный список без поиска
function posVendorSelectHtml(v){return`<select aria-label="${escHtml(i18n("Производитель"))}" ${onEv("change",["changeManualVendor",onEv.value])}>${posDrivers().map(d=>`<option value="${escHtml(d)}" ${d===v?"selected":""}>${escHtml(d)}</option>`).join("")}</select>`}
function changeManualVendor(vendor){
  vendor=vendorNorm(vendor);
  const m=wizd.manual,was=isGbtVendor(m.vendor);
  m.vendor=vendor;m.model=catalogModels(rowKind(m),vendor)[0]||"";
  modelReset(m);wizd.appear="model";
  // Пробел A36: у другого производителя другой адрес и другие ошибки: показанные ошибки и строгий режим сбрасываем
  wizd.manualShow=new Set();wizd.manualStrict=false;
  // GB/T: в поле «Порт» — SIP-порт сервера, по умолчанию 5060; при уходе с GB/T — прежний порт по умолчанию
  if(isGbtVendor(vendor)&&!was){if(!+m.port||+m.port===80)m.port=GBT_PORT;gbtPeersLoad()}
  else if(was&&!isGbtVendor(vendor)&&+m.port===GBT_PORT)m.port=80;
  renderDeviceWizard();
}
let detectManualModel=function(){
  const m=wizd.manual;
  if(handOf(m,"acfa")||modelAddr(m)||modelNoAddr(m))return;   // у ACFA адреса нет: модель выбирают вручную; у модели со своим адресом модель уже названа
  if(!m.ip||!m.port||!m.vendor){toast("Указать IP, порт и производителя");return}
  const fe=manualFieldErrors(m),feKey=["ip","ipTo","port",...GEO_KEYS].find(k=>fe[k]);
  if(feKey){manualShowAll();manualCheckPaint();toast(fe[feKey]);return}
  if(manualIsRange(m)){toast(i18n("Консоль определяет модель только по одному адресу. Ввести один адрес"));return}
  // Модель сообщает само устройство: спрашиваем через сервер. Определить модель может только драйвер: вместе с адресом
  // уходят логин и пароль, если введены. Команда probe вида камеры (ipsrv): устройства ещё нет — POST /kinds/{kind}/actions/probe
  const kind=handOf(m,"ipsrv")?"ipsrv":"camera",probeVendor=m.vendor;
  if(!kindActionOn(kind,"probe")){toast("Система не может определить модель. Выбрать модель вручную");return}
  kindAction(kind,"probe",Object.assign({ip:m.ip,port:+m.port||80,vendor:m.vendor},m.user?{login:m.user}:{},m.pass?{password:m.pass}:{})).then(r=>{
    if(m.vendor!==probeVendor)return;   // ответ пришёл после смены производителя: модель не меняем
    if(!r.model){toast(m.user&&m.pass?"Подходящая модель не найдена":"Модель не определена. Указать логин и пароль");return}
    m.model=r.model;
    renderDeviceWizard();toast("Модель устройства определена");
  }).catch(e=>toast(problemText(e)));
};
function detectManualModelSet(f){return detectManualModel=f}
function addManualDevice(){
  const m=wizd.manual,s=deviceTarget();
  if(!s){toast("Выберите папку");return}
  if(wizd.devMode==="template"&&!wizd.templateId){toast("Выбрать камеру-источник профиля");return}
  const gbtErr=gbtBlock(m);
  if(gbtErr){toast(i18n(gbtErr));document.getElementById("devManIp")?.focus();return}
  if(m.type==="camera"&&!m.rtsp&&(!m.vendor||!m.model)){toast("Указать производителя и модель или адрес RTSP");return}
  if(modelInputsOn(m)&&inputsErr(m)){toast(inputsErr(m));document.getElementById("devManInputs")?.focus();return}
  if(m.type!=="camera"&&!handOf(m,"acfa")&&(!m.ip||!m.vendor||!m.model)){toast("Заполните IP, производителя и модель");return}
  if(handOf(m,"acfa")&&(!m.vendor||!m.model)){toast("Заполните производителя и модель");return}
  const fe=manualFieldErrors(m,true),feKey=["ip","ipTo","port",...GEO_KEYS].find(k=>fe[k]);
  if(feKey){manualShowAll();manualCheckPaint();toast(fe[feKey]);return}
  if(manualIsRange(m)){toast(i18n("Ввести один адрес"));return}
  if(missingManualCredentials(m)){askAddWithoutCredentials(()=>commitManualDevice(true));return}
  commitManualDevice(false);
}
// Узел устройства по полям формы «По адресу»; s — сервер или папка, куда оно встанет
// prof — профиль, снятый со строки плана ({devMode, templateId}); без него — тот, что выбран в окне
function manualNode(m,s,disabled,prof){
  const identifier=isAutoIdentifier(m.identifier)?"":String(m.identifier).trim();
  const autoName=handOf(m,"eventsrc")||isDefaultDeviceName(m.name.trim())?(LB[m.type]||"Камера"):m.name.trim();
  const configMode=prof?prof.devMode:(wizd.devMode||"current");
  const template=configMode==="template"?(prof?find(prof.templateId)?.n:deviceTemplates().find(x=>x.id===wizd.templateId)):null;
  // Модель может скрыть порт, логин и пароль (экран, окно, USB, RTP): в запрос они не идут
  const noPort=modelHidden(m,"port")||modelNoAddr(m),noUser=modelHidden(m,"login")||manualIsGbt(m),noPass=modelHidden(m,"password")||manualIsGbt(m);
  // Пробел A36: модель без адреса — ip в запрос не идёт (undefined не попадает в JSON)
  const noAddr=modelNoAddr(m);
  const common={id:"obj"+Date.now()+Math.floor(Math.random()*1000),name:autoName,identifier,short:m.short??"",ip:noAddr?undefined:handOf(m,"acfa")?"":m.ip,port:noPort?undefined:handOf(m,"acfa")?80:+m.port||gbtDefPort(m.vendor,m.type),vendor:m.vendor,model:m.model,user:m.user&&m.user!=="Авто"&&!noUser?m.user:"",pass:noPass?"":m.pass||"",online:true,devices:[],configMode};
  const kp=modelNodeProps(m);if(Object.keys(kp).length)common.kp=kp;
  if(m.rtsp)common._f={RTSP:m.rtsp};
  if(disabled)common.enabled=false;
  if(configMode==="template"&&template){
    common.templateId=template.id;
  }
  let node;
  const chN=rtspChannelsOf(m),inN=inputsOf(m);
  if(inN){
    // HttpListener — IP-сервер ввода-вывода и N виртуальных входов; номера входам даст сервер
    node={...common,type:"ipsrv",subtype:"io",name:isDefaultDeviceName(m.name.trim())?modelServerName(m):common.name};
    delete node.kp;delete node._f;
    node.devices=inputSensors(node.id,inN);
    if(handOf(s,"server"))setDevServer(node,s.id);else bindArchServer(node);
    return node;
  }
  if(chN>1){
    delete common._f;
    const rtsp=manualIsRtsp(m);
    // RTSP-регистратор — модель N_channel_device, адрес у каждого канала свой. Другая модель с каналами (General Device, Virtual IP server) —
    // IP-сервер своей модели и камеры «Канал 1…N»: поля модели получает каждая камера, у самого сервера их нет
    node={...common,type:"ipsrv",subtype:"nvr",...(rtsp?{model:rtspChannelModel(chN)}:{}),name:isDefaultDeviceName(m.name.trim())?(rtsp?i18n("RTSP-регистратор"):modelServerName(m)):common.name};
    if(!rtsp)delete node.kp;
    geoApply(node,m);
    node.devices=rtsp?rtspChannelCams(node.id,rtspChannelUrls(m,chN),{short:m.short,arch:m.arch,rec:recKey(m),sched:m.recordScheduleId})
      :modelChannelCams(node.id,chN,{vendor:m.vendor,kp,short:m.short,arch:m.arch,rec:recKey(m),sched:m.recordScheduleId});
    if(handOf(s,"server"))setDevServer(node,s.id);else bindArchServer(node);
    return node;
  }
  if(handOf(m,"storage"))node={...common,type:"ipsrv",subtype:"nvr",devices:[{id:common.id+"storage",type:"storage",name:"Встроенное хранилище",online:true,devices:[]}]};
  else if(handOf(m,"eventsrc"))node={...common,type:"eventsrc",...(m.server?{srvId:m.server}:{})};
  else if(handOf(m,"acfa"))node={...common,type:"acfa"};
  else node={...common,type:"camera",arch:m.arch||null};
  if(node.type==="camera"){recApply(node,m);geoApply(node,m)}
  if(node.type==="camera"&&m.record==="motion")node.devices.push({id:node.id+"det",type:"det",name:"Детектор движения",kind:DET_KIND_RU.motion,online:true});
  streamsApply(node,m);
  if(handOf(s,"server"))setDevServer(node,s.id);else bindArchServer(node);
  return node;
}
function commitManualDevice(disabled){
  const m=wizd.manual,s=deviceTarget();
  if(!s)return;
  if(manualIdTaken()){const el=document.getElementById("devManId");if(el){devIdMark(el,devIdNoteText(manualIdTaken(),false));devIdFocus(el)}else toast("ID уже используется");return}
  const node=manualNode(m,s,disabled);
  // Регистратор — IP-сервер, но папку в форме выбирают: её сохраняют, как у IP-сервера из файла
  const fid=node.type==="camera"||rtspChannelsOf(m)>1?(m.group||wizd.folder||null):null;
  devicesCreate([{node,domainId:folderDomain(m.group||wizd.folder)||folderDomain(s.id),folderId:fid}]).then(res=>{
    if(!res.done.length){toast(problemText(res.failed[0]?.code));return}
    open.add(s.id);treeMatchCache.clear();searchMatchCache.clear();wizd.manualAddedId=res.done[0].devices[0].id;
    if(manualIsGbt(m))gbtPeersLoad();
    paint();renderDeviceWizard();
  }).catch(e=>toast(problemText(e)));
}
// ── Форма «По адресу»: диапазон IP и проверка адреса и порта ──
// Как в Axxon One (web-configurator manually-add-camera): «Одно устройство» или «Несколько устройств» с первым и последним адресом,
// не больше 500 адресов за один раз, порт 1–65535. Параметр Axxon One «Break Unused Connections» в форму не взят: редкая настройка (решение владельца макета).
// Диапазон есть только у IP-устройства (с хранилищем или без): у RTSP, GB/T28181, источника событий и ACFA адрес другого вида.
// Из прототипа 90 (объединён с 89): у источника событий адрес может быть именем хоста, у ACFA адреса и порта нет, Enter в поле адреса или порта — «Определить».
// Ошибку поля показывают после ухода из поля, Enter или «В план», а не пока адрес набирают; верное значение сразу её убирает
const IP_RANGE_MAX=500;
// Разбор и запись IPv4 — те же, что у опроса сети (ipToInt, intToIp): ведущие нули и пробелы по краям допустимы
function ipv4Num(s){return ipToInt(s)}
function ipv4Str(n){return intToIp(n)}
// Адрес и порт в строке плана — в одном виде: «192.168.1.010» и «192.168.1.10», «080» и «80» — один адрес
function manualNormIp(s){const n=ipv4Num(s);return n==null?String(s||"").trim():ipv4Str(n)}
function manualNormPort(p){const t=String(p??"").trim();return/^\d+$/.test(t)?String(+t):t}
function manualRangeAllowed(m){return!manualIsRtsp(m)&&!manualIsGbt(m)&&!modelAddr(m)&&!modelNoAddr(m)&&(m.type==="camera"||handOf(m,"storage"))}
function manualIsRange(m){return m.ipMode==="range"&&manualRangeAllowed(m)}
function manualHostOk(v){return!/^[\d.\s-]+$/.test(v)&&!/(^|\.)[\d-]+$/.test(v)&&/^(?=.{1,253}$)[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i.test(v)}
// Поля адреса и порта проверяет форма; у RTSP и GB/T28181 — свои поля и проверки, у ACFA полей нет
// Свой адрес модели (modelAddr) — не IPv4: его формат описывает ветка, консоль только предупреждает
function manualAddrChecked(m){return!manualIsRtsp(m)&&!manualIsGbt(m)&&!handOf(m,"acfa")&&!modelAddr(m)&&!modelNoAddr(m)}
// Все ошибки полей формы: пустое поле — не ошибка, о нём скажет «В план». Что из них видно — manualShownErrors
// strict — для «В план» и строки плана: пустой порт тоже ошибка (в форме пустое поле не красим, пока не нажали «В план»)
function manualFieldErrors(m,strict){
  const e={};
  if(m.type==="camera")GEO_KEYS.forEach(k=>{const t=geoErr(k,m[k]);if(t)e[k]=t});
  if(manualIsRtsp(m)||handOf(m,"acfa"))return e;
  const ev=handOf(m,"eventsrc"),addrCheck=manualAddrChecked(m);
  const ipT=String(m.ip||"").trim(),toT=String(m.ipTo||"").trim(),portT=String(m.port??"").trim();
  if(addrCheck&&ipT&&ipv4Num(ipT)==null&&!(ev&&manualHostOk(ipT)))e.ip=i18n(ev?"Ввести адрес IPv4 или имя хоста":"Ввести адрес IPv4, например 192.168.1.100");
  if((portT||strict)&&!modelHidden(m,"port")&&!modelNoAddr(m)&&!(/^\d+$/.test(portT)&&+portT>=1&&+portT<=65535))e.port=i18n("Ввести порт от 1 до 65535");
  if(manualIsRange(m)){
    const a=ipv4Num(ipT),b=ipv4Num(toT);
    if(toT&&b==null)e.ipTo=i18n("Ввести адрес IPv4, например 192.168.1.150");
    else if(a!=null&&b!=null&&b<a)e.ipTo=i18n("Последний адрес меньше первого");
    else if(a!=null&&b!=null&&b-a+1>IP_RANGE_MAX)e.ipTo=`${i18n("Адресов в диапазоне")}: ${b-a+1}. ${i18n("Консоль добавляет не больше 500 адресов за один раз")}.`;
  }
  return e;
}
// Видимые ошибки: поле, из которого ушли (blur), или все после Enter и «В план»
function manualShownErrors(m){
  const e=manualFieldErrors(m,!!wizd.manualStrict),sh=wizd.manualShow||new Set(),out={};
  Object.keys(e).forEach(k=>{if(sh.has(k))out[k]=e[k]});
  return out;
}
function manualShowAll(strict){wizd.manualShow=new Set(["ip","ipTo","port",...GEO_KEYS]);if(strict)wizd.manualStrict=true}
// Перерисовка мастера убирает поле с фокусом, и браузер шлёт ему blur: такой уход из поля не считается
function manualFieldBlur(k,el){if(manualRendering||el&&!el.isConnected)return;(wizd.manualShow||(wizd.manualShow=new Set())).add(k);manualCheckPaint()}
// Enter в поле адреса или порта: показать ошибки; один верный адрес — «Определить», как в Axxon One
function manualFieldKey(e){
  if(e.key!=="Enter")return;
  e.preventDefault();
  const m=wizd.manual;
  manualShowAll();manualCheckPaint();
  if(Object.keys(manualFieldErrors(m)).length||manualIsRange(m)||modelAddr(m)||!String(m.ip||"").trim())return;
  detectManualModel();
}
// Вставили «первый-последний» в поле адреса (любое из двух) — консоль включает «Несколько устройств» и раскладывает адреса
// по двум полям. Только вставка: набранный руками дефис не трогаем, иначе «10.0.0.1-10.0.0.2» разложится до конца ввода
function manualRangePaste(e){
  const m=wizd.manual,x=/^\s*([\d.]+)\s*-\s*([\d.]+)\s*$/.exec(e?.clipboardData?.getData("text")||"");
  if(!x||!manualRangeAllowed(m)||ipv4Num(x[1])==null||ipv4Num(x[2])==null)return;
  e.preventDefault();
  m.ipMode="range";m.ip=x[1];m.ipTo=x[2];
  renderDeviceWizard();
  const to=document.getElementById("devManIpTo");
  if(to){to.focus();to.setSelectionRange(to.value.length,to.value.length)}
}
// Адреса диапазона; null — диапазон не задан или с ошибкой
function manualRangeIps(m){
  const a=ipv4Num(m.ip),b=ipv4Num(m.ipTo);
  if(a==null||b==null||b<a||b-a+1>IP_RANGE_MAX)return null;
  const out=[];for(let n=a;n<=b;n++)out.push(ipv4Str(n));
  return out;
}
function manualRangeSumHtml(m){
  const ips=manualRangeIps(m);
  if(!ips){const fe=manualShownErrors(m);return fe.ip||fe.ipTo?"":`<span class="dev-range-wait">${i18n("Ввести первый и последний IP-адрес")}</span>`}
  const did=SERVER_DOMAIN[planServerId()]||wizd.domain;
  const dup=ips.filter(ip=>planFindByAddr({ip,port:manualNormPort(m.port)},did)).length;
  return`${i18n("Адресов в диапазоне")}: <b>${ips.length}</b>. ${i18n("Консоль добавит в план строку для каждого адреса.")}${dup?` <span class="dev-range-dup">${i18n("Уже в плане")}: ${dup}. ${i18n("Консоль не добавит их снова.")}</span>`:""}`;
}
// «В план» неактивна, пока ошибка показана, а в режиме диапазона — пока диапазон не задан
function manualPlanBlocked(m){return Object.keys(manualShownErrors(m)).length>0||manualIsRange(m)&&!manualRangeIps(m)}
// Ввод не перерисовывает форму (фокус и курсор остаются в поле): правим только подсказки, рамки и кнопку
function manualCheckPaint(){
  const m=wizd?.manual;if(!m)return;
  const e=manualShownErrors(m);
  [["ip","devManIp"],["ipTo","devManIpTo"],["port","devManPort"],["lat","devManLat"],["lon","devManLon"],["azimuth","devManAz"]].forEach(([k,id])=>{
    if(k==="ip"&&manualIsGbt(m))return;   // у адреса GB/T своя проверка и своя рамка (gbtBlock, gbt-bad)
    const inp=document.getElementById(id),msg=document.getElementById(id+"Err");
    if(inp){inp.classList.toggle("dev-bad",!!e[k]);inp.setAttribute("aria-invalid",e[k]?"true":"false")}
    if(msg)msg.textContent=e[k]||"";
  });
  const sum=document.getElementById("devRangeSum");if(sum)sum.innerHTML=manualRangeSumHtml(m);
  const aw=document.getElementById("devAddrWarn");if(aw)aw.textContent=wizd.manualShow?.has("ip")?modelAddrWarn(m):"";
  const st=manualToPlanState();
  document.querySelectorAll(".manual-to-plan").forEach(b=>{b.disabled=st.disabled;b.textContent=st.label});
}
// Кнопка «В план» формы «По адресу» одна и та же в ящике мастера и на панели «Найденных»: состояние и подпись — отсюда
function manualToPlanState(){
  const m=wizd.manual,ips=manualIsRange(m)&&manualRangeIps(m);
  return{disabled:(wizd.devMode==="template"&&!wizd.templateId)||manualPlanBlocked(m),label:ips?`${i18n("В план")}: ${ips.length}`:i18n("В план")};
}
function manualToPlanBtnHtml(id){
  const st=manualToPlanState();
  // mousedown без фокуса: поле не теряет фокус до click, иначе его blur покажет ошибку и выключит кнопку раньше, чем дойдёт click
  return`<button class="btn pri manual-to-plan"${id?` id="${id}"`:""} ${onEv("mousedown",onEv.prevent)} ${onEv("click",["planAddManual"])} ${st.disabled?"disabled":""}>${escHtml(st.label)}</button>`;
}
function setManualIpMode(mode){
  const m=wizd.manual;
  m.ipMode=mode==="range"?"range":"one";
  // Как в Axxon One: последний адрес начинается с первого — остаётся поправить последнюю цифру
  if(m.ipMode==="range"&&!String(m.ipTo||"").trim())m.ipTo=m.ip||"";
  renderDeviceWizard();
  document.getElementById(m.ipMode==="range"?"devManIpTo":"devManIp")?.focus();
}
function manualErrHtml(id,msg){return`<p class="dev-err" id="${id}Err" aria-live="polite">${escHtml(msg||"")}</p>`}
function manualIpModeHtml(m){
  if(!manualRangeAllowed(m))return"";
  const r=manualIsRange(m);
  return`<div class="full dev-ipmode"><span class="dev-ipmode-lb">${i18n("Добавить")}:</span><span class="vw-seg" role="group" aria-label="${escHtml(i18n("Сколько устройств добавить"))}"><button type="button" class="vw-segb" aria-pressed="${!r}" ${onEv("click",["setManualIpMode","one"])}>${i18n("Одно устройство")}</button><button type="button" class="vw-segb" aria-pressed="${r}" ${onEv("click",["setManualIpMode","range"])}>${i18n("Несколько устройств")}</button></span></div>`;
}
function deviceManualHtml(){
  const m=wizd.manual,camera=m.type==="camera",rtsp=manualIsRtsp(m),gbt=manualIsGbt(m),chN=rtspChannelsOf(m);
  if(gbt&&wizd.gbtPeers===undefined)gbtPeersLoad();
  const idLocked=!!wizd.manualAddedId;
  const idVal=idLocked?deviceIdentifierValue(cam(wizd.manualAddedId))||"—":m.identifier;
  const range=manualIsRange(m),acfa=handOf(m,"acfa"),fe=manualShownErrors(m),bad=k=>fe[k]?` class="dev-bad" aria-invalid="true"`:"";
  const ma=modelAddr(m),kind=rowKind(m),noAddr=modelNoAddr(m);
  const appear=wizd.appear;wizd.appear="";
  return `${deviceArchiveWarning()}<div class="dev-manual">
    <div class="dev-grid dev-grid-man">
      ${manualIpModeHtml(m)}
      <div class="dev-man-type"><label>Тип устройства</label><select ${onEv("change",["changeManualType",onEv.value])}>
        <option value="camera" ${m.type==="camera"?"selected":""}>IP-устройство</option>
        ${canAdd("storage")?`<option value="storage" ${handOf(m,"storage")?"selected":""}>IP-устройство с хранилищем</option>`:""}
        ${canAdd("eventsrc")?`<option value="eventsrc" ${handOf(m,"eventsrc")?"selected":""}>Источник событий</option>`:""}
        ${canAdd("acfa")?`<option value="acfa" ${handOf(m,"acfa")?"selected":""}>Устройство ACFA</option>`:""}
      </select></div>
      <div><label>Производитель</label>${handOf(m,"eventsrc")&&posDrivers().length?posVendorSelectHtml(m.vendor):comboVendorHtml(m.vendor,["changeManualVendor"],{inline:false,kind})}</div>
      <div class="dev-span2"><label>Модель</label><div class="inline-field">${comboModelHtml(m.vendor,m.model,["updateManual","model"],{inline:false,kind,ph:rtsp?i18n("Необязательно"):""})}${modelWarnHtml(m)}${rtsp||gbt||ma||noAddr||handOf(m,"acfa")?"":`<button type="button" class="btn s" data-tip="Определить модель по данным подключения" ${onEv("click",["detectManualModel"])}>${ic("search")} Определить</button>`}</div></div>
      ${modelInputsOn(m)?modelInputsFieldHtml(m,modelSchema(m).inputs,appear==="model"):""}
      ${rtsp?`<div><label>${i18n("Каналы")}</label><input type="number" min="1" max="${RTSP_CH_MAX}" value="${chN}" data-tip="${i18n("Ввести число каналов регистратора. Один канал — одна камера.")}" ${onEv("change",["changeManualChannels",onEv.value])}></div>
      <div class="full"><label>${chN>1?i18n("Шаблон адреса RTSP"):"RTSP"}</label><input id="devManIp" value="${escHtml(m.rtsp||"")}" placeholder="${chN>1?"rtsp://адрес:554/ch{канал}":"rtsp://адрес:554/поток"}" ${onEv("input",["updateManual","rtsp",onEv.value])}>${chN>1?`<p class="rtsp-ch-hint">${i18n("Вместо {канал} консоль подставит номер канала: 1, 2, 3…")}</p>`:cvSrvOk("rtspUrl")?`<p class="rtsp-ch-hint" id="devRtspUrls" aria-live="polite">${rtspUrlsHintHtml(m.rtsp)}</p>`:""}</div>
      ${chN>1?rtspChannelsHtml(m,chN):""}`
      :gbt?`<div class="full"><label>${i18n("Адрес GB/T28181")}</label><input id="devManIp" class="${String(m.ip||"").trim()&&gbtBlock(m)&&gbtBlock(m)!==GBT_WAIT?"gbt-bad":""}" value="${escHtml(m.ip)}" placeholder="34020000001320000008@34020000002000000001" spellcheck="false" autocomplete="off" ${onEv("input",["updateManual","ip",onEv.value])}></div>
      <div class="gbt-note" id="gbtNote" aria-live="polite">${gbtNoteHtml(m)}</div>
      <div><label>${i18n("Порт SIP")}</label><input id="devManPort" type="number" min="1" max="65535"${bad("port")} aria-describedby="devManPortErr" value="${m.port}" data-tip="${escHtml(i18n("Локальный порт, на который сервер принимает сообщения SIP от устройства. По умолчанию 5060"))}" ${onEv("input",["updateManual","port",onEv.value])} ${onEv("blur",["manualFieldBlur","port",onEv.el])}>${manualErrHtml("devManPort",fe.port)}</div>`
      :range?`<div class="full dev-range"><div><label>${i18n("Первый IP-адрес")}</label><input id="devManIp"${bad("ip")} aria-describedby="devManIpErr" value="${escHtml(m.ip)}" placeholder="192.168.1.100" spellcheck="false" autocomplete="off" ${onEv("input",["updateManual","ip",onEv.value])} ${onEv("blur",["manualFieldBlur","ip",onEv.el])} ${onEv("paste",["manualRangePaste",onEv.event])} ${onEv("keydown",["manualFieldKey",onEv.event])}>${manualErrHtml("devManIp",fe.ip)}</div>
        <span class="dev-range-dash" aria-hidden="true">—</span>
        <div><label>${i18n("Последний IP-адрес")}</label><input id="devManIpTo"${bad("ipTo")} aria-describedby="devManIpToErr" value="${escHtml(m.ipTo||"")}" placeholder="192.168.1.150" spellcheck="false" autocomplete="off" ${onEv("input",["updateManual","ipTo",onEv.value])} ${onEv("blur",["manualFieldBlur","ipTo",onEv.el])} ${onEv("paste",["manualRangePaste",onEv.event])} ${onEv("keydown",["manualFieldKey",onEv.event])}>${manualErrHtml("devManIpTo",fe.ipTo)}</div></div>
      <p class="dev-range-sum" id="devRangeSum" aria-live="polite">${manualRangeSumHtml(m)}</p>
      <div><label>Порт</label><input id="devManPort" type="number" min="1" max="65535"${bad("port")} aria-describedby="devManPortErr" value="${m.port}" ${onEv("input",["updateManual","port",onEv.value])} ${onEv("blur",["manualFieldBlur","port",onEv.el])} ${onEv("keydown",["manualFieldKey",onEv.event])}>${manualErrHtml("devManPort",fe.port)}</div>`
      :noAddr?""   // Пробел A36: адреса нет — ни полей, ни пустых ячеек: следующая строка формы встаёт сразу под «Моделью»
      :acfa?`<div><label>IP-адрес</label><input id="devManIp" disabled placeholder="${escHtml(i18n("Не нужен для ACFA"))}" data-tip="${escHtml(i18n("Устройство ACFA подключается без IP-адреса и порта"))}"></div>
      <div><label>Порт</label><input id="devManPort" disabled placeholder="${escHtml(i18n("Не нужен для ACFA"))}"></div>`
      :`<div${ma?` class="${modelHidden(m,"port")?"full":"dev-addr3"}"`:""}><label>${ma?escHtml(textOf(ma["x-label"])):handOf(m,"eventsrc")?"Адрес кассы или сервера":"IP-адрес"}</label><input id="devManIp"${bad("ip")} aria-describedby="devManIpErr" value="${escHtml(m.ip)}" placeholder="${escHtml(ma?ma.examples[0]:"192.168.1.100")}" spellcheck="false" autocomplete="off" ${onEv("input",["updateManual","ip",onEv.value])} ${onEv("blur",["manualFieldBlur","ip",onEv.el])} ${onEv("paste",["manualRangePaste",onEv.event])} ${onEv("keydown",["manualFieldKey",onEv.event])}>${manualErrHtml("devManIp",fe.ip)}</div>
      ${handOf(m,"eventsrc")?`<div><label>Сервер</label><select ${onEv("change",["updateManual","server",onEv.value])}><option value="">Выберет система</option>${allocatedServers(wizd.domain).map(x=>`<option value="${x.id}" ${x.id===m.server?"selected":""}>${escHtml(locName(x))}</option>`).join("")}</select></div>`:""}
      ${modelHidden(m,"port")?"":`<div><label>Порт</label><input id="devManPort" type="number" min="1" max="65535"${bad("port")} aria-describedby="devManPortErr" value="${m.port}" ${onEv("input",["updateManual","port",onEv.value])} ${onEv("blur",["manualFieldBlur","port",onEv.el])} ${onEv("keydown",["manualFieldKey",onEv.event])}>${manualErrHtml("devManPort",fe.port)}</div>`}
      ${ma?modelAddrHintsHtml(m):""}`}
      ${gbt?`<div><label>Имя пользователя</label><input disabled placeholder="${escHtml(i18n("Не нужно для GB/T"))}"></div>
      <div><label>Пароль</label><input disabled placeholder="${escHtml(i18n("Не нужно для GB/T"))}"></div>`
      :`${modelHidden(m,"login")?"":`<div><label>Имя пользователя</label><input value="${escHtml(m.user)}" placeholder="Авто" ${onEv("input",["updateManual","user",onEv.value])}></div>`}
      ${modelHidden(m,"password")?"":`<div><label>Пароль</label>${devPassFieldHtml(m.pass,false,"updateManual('pass',this.value)")}</div>`}`}
      ${(()=>{const t=idLocked||range?"":manualIdTaken(),nt=devIdNoteText(t,false);return`<div class="dev-field"><label class="${nt.err?"dev-id-bad-lb":""}">ID</label><input id="devManId" class="${nt.err?"dev-id-bad":""}" aria-invalid="${nt.err?"true":"false"}" value="${escHtml(range?"":idVal)}" placeholder="Авто" ${devIdAttrs(range?i18n("Консоль назначит ID каждому устройству диапазона"):"")} ${idLocked||range?"readonly disabled":""} ${onEv("input",["manualIdInput",onEv.el])}><p class="dev-id-note${nt.err?" err":""}" aria-live="polite">${escHtml(nt.text)}</p></div>`})()}
      <div><label>Короткое имя</label><input value="${escHtml(m.short)}" placeholder="Авто" ${onEv("input",["updateManual","short",onEv.value])}></div>
      ${handOf(m,"eventsrc")?`<div><label>Название</label><input disabled placeholder="${escHtml(i18n("Авто"))}" data-tip="${escHtml(i18n(EVENTSRC_NAME_HINT))}" aria-describedby="devManNameNote"><p class="dev-id-note" id="devManNameNote">${i18n(EVENTSRC_NAME_HINT)}</p></div>`
      :`<div><label>Название</label><input value="${escHtml(m.name)}" placeholder="По умолчанию" ${onEv("input",["updateManual","name",onEv.value])}></div>`}
      ${camera?`<div><label>Папка</label>${comboGroupHtml(m.group,["updateManual","group"],{inline:false})}</div>
      <div class="dev-c1"><label>Архив</label>${comboArchHtml(m.arch,["updateManual","arch"],{inline:false})}</div>
      <div>${hasLinkedArchive(m.arch)?`<label>Запись</label><select ${onEv("change",["updateManual","record",onEv.value])}><option value="none" ${(!m.record||m.record==="none")?"selected":""}>Нет</option><option value="always" ${m.record==="always"?"selected":""}>Всегда</option><option value="motion" ${m.record==="motion"?"selected":""}>По движению</option><option value="sched" ${m.record==="sched"?"selected":""}>По расписанию</option></select>`:devDisabledFieldHtml("Запись","")}</div>
      ${recShowsSched(m)?`<div class="dev-slot${appear==="sched"?" dev-appear":""}"><label>${i18n("Расписание")}</label>${recSchedFieldHtml(m.recordScheduleId,["updateManual","recordScheduleId"],{cls:""})}</div>`:`<div class="dev-slot off" aria-hidden="true"></div>`}
      ${[["lat","devManLat"],["lon","devManLon"],["azimuth","devManAz"]].map(([k,id])=>`<div${k==="lat"?` class="dev-c1"`:""}><label>${i18n(GEO_LABEL[k])}</label><input id="${id}"${bad(k)} aria-describedby="${id}Err" value="${escHtml(m[k])}" placeholder="${escHtml(i18n("Не задано"))}" inputmode="decimal" autocomplete="off" data-tip="${escHtml(i18n("Ввести градусы. Дробную часть можно отделить точкой или запятой."))}" ${onEv("input",["updateManual",k,onEv.value])} ${onEv("blur",["manualFieldBlur",k,onEv.el])}>${manualErrHtml(id,fe[k])}</div>`).join("")}
      ${m.record==="motion"?`<p class="motion-note">${i18n(camRecRuleOk()&&!autoRulesOn()?"Консоль создаст детектор движения на сервере и правило записи. Камера будет писать, пока детектор видит движение, и ещё 10 секунд после. Предзапись — 3 секунды. Встроенный детектор можно выбрать в карточке камеры, когда устройство ответит.":camRecRuleOk()?"Консоль создаст детектор движения на сервере, а сервер — правило записи. Камера будет писать, пока детектор видит движение, и ещё 10 секунд после. Предзапись — 3 секунды. Встроенный детектор можно выбрать в карточке камеры, когда устройство ответит.":"Консоль создаст детектор движения на сервере. Создать правило записи в «Автоматизации», иначе запись не начнётся.")}</p>`:""}`:""}
      ${modelBlockHtml(m,appear)}
    </div>
  </div>${wizd.manualAddedId?`<div class="nt ok">Устройство добавлено в конфигурацию</div>`:""}`;
}
function splitCsvLine(line){
  const out=[];let cur="",quote=false;
  for(let i=0;i<line.length;i++){const c=line[i];
    if(c==='"'){quote=!quote;continue}
    if(c==="\\"&&line[i+1]===","){cur+=",";i++;continue}
    if(c===","&&!quote){out.push(cur.trim());cur="";continue}
    cur+=c;
  }
  out.push(cur.trim());return out;
}
function decodeCsvBuffer(buf){
  const b=new Uint8Array(buf);
  if(b.length>=4&&b[0]===0xff&&b[1]===0xfe&&b[2]===0&&b[3]===0){
    const v=new DataView(buf),chars=[];for(let i=4;i+3<b.length;i+=4)chars.push(String.fromCodePoint(v.getUint32(i,true)));return chars.join("");
  }
  if(b.length>=4&&b[0]===0&&b[1]===0&&b[2]===0xfe&&b[3]===0xff){
    const v=new DataView(buf),chars=[];for(let i=4;i+3<b.length;i+=4)chars.push(String.fromCodePoint(v.getUint32(i,false)));return chars.join("");
  }
  return new TextDecoder("utf-8").decode(b).replace(/^\uFEFF/,"");
}
// Производитель без учёта регистра и пробелов: «hik vision» — «Hikvision». Так сверяют производителя из любого источника
function vendorKey(v){return String(v||"").replace(/\s+/g,"").toLowerCase()}
function vendorKnownName(v){const k=vendorKey(v);return k?Object.keys(DEVICE_MODELS).find(x=>vendorKey(x)===k)||"":""}
function vendorNorm(v){return vendorKnownName(v)||v}
function csvColMapFromHeader(headerCols){
  const map={};
  headerCols.forEach((h,i)=>{const key=CSV_HEADER_TO_KEY[String(h||"").trim().toLowerCase()];if(key!=null&&map[key]==null)map[key]=i});
  return map;
}
// Есть заголовок — столбец только по заголовку: номер столбца годится лишь файлу без заголовка
function csvPick(cols,map,key,fallback){
  if(map)return map[key]!=null?cols[map[key]]??"":"";
  return fallback!=null?cols[fallback]??"":"";
}
function csvRowFrom(cols,index,colMap){
  const legacy=!colMap||colMap.ip==null;
  const ip=legacy?cols[0]:csvPick(cols,colMap,"ip",0);
  const port=legacy?cols[1]:csvPick(cols,colMap,"port",1);
  const vendor=legacy?cols[2]:csvPick(cols,colMap,"vendor",2);
  const model=legacy?cols[3]:csvPick(cols,colMap,"model",3);
  const user=legacy?cols[4]:csvPick(cols,colMap,"user",4);
  const pass=legacy?cols[5]:csvPick(cols,colMap,"pass",5);
  const identifier=legacy?(cols[6]||""):csvPick(cols,colMap,"identifier",6);
  // Файл без заголовка: до 13 столбцов — порядок Axxon One (…, ID, «Имя объекта», широта, долгота, азимут, архив, режим записи),
  // 14 и больше — порядок консоли: «Короткое имя» после ID, в конце «Папка» и «Адрес RTSP».
  // Пустые ячейки после 13-й (лишняя запятая в конце строки) порядок не меняют
  let len=cols.length;while(len>13&&!String(cols[len-1]||"").trim())len--;
  const ao=legacy&&len<=13;
  const L=(aoIdx,conIdx)=>(ao?cols[aoIdx]:cols[conIdx])??"";
  const shortName=legacy?(ao?"":L(7,7)):csvPick(cols,colMap,"short",7);
  const name=legacy?L(7,8):csvPick(cols,colMap,"name",8);
  const lat=legacy?L(8,9):csvPick(cols,colMap,"lat",9);
  const lon=legacy?L(9,10):csvPick(cols,colMap,"lon",10);
  let azimuth=legacy?L(10,11):csvPick(cols,colMap,"azimuth",11);
  let archiveName=legacy?L(11,12):csvPick(cols,colMap,"archive",12);
  let recordName=legacy?L(12,13):csvPick(cols,colMap,"record",13);
  // Пример в справке Axxon One теряет одну запятую: на столбец меньше, в последнем режим записи.
  // Число перед ним — азимут (пропала запятая архива), иначе — архив (пропала запятая азимута)
  const recAt=legacy?(ao?12:-1):colMap.record;
  const azAt=legacy?(ao?10:-1):colMap.azimuth;
  if(recAt>0&&azAt===recAt-2&&(legacy||colMap.archive===recAt-1)&&cols.length===recAt&&csvRecordKey(cols[recAt-1])){
    recordName=cols[recAt-1];
    const prev=String(cols[recAt-2]??"").trim();
    if(/^-?\d+(\.\d+)?$/.test(prev)){azimuth=prev;archiveName=""}else{archiveName=prev;azimuth=""}
  }
  const groupName=legacy?(ao?"":L(14,14)):csvPick(cols,colMap,"group");
  const rtspUrl=String(legacy?(ao?"":L(15,15)):csvPick(cols,colMap,"rtspUrl")||"").trim();
  const row={id:"csv"+index,ip,port:+port||gbtDefPort(vendor),vendor,model,user,pass,identifier,short:shortName,name,lat,lon,azimuth,arch:"",record:"motion",group:"",rtspUrl,errors:[],skipImport:false};
  if(!csvRowHasImportRequired(row)){row.skipImport=true;return row;}
  const kind=inferCsvDeviceKind(row);
  if(!row.name)row.name=kind.channels?i18n("RTSP-регистратор"):handOf(kind,"ipsrv")?(row.model||"IP-сервер"):`Камера ${ip||index}`;
  const errors=row.errors;
  // Регистр в файле — не ошибка. Производитель или модель вне списка — предупреждение: строку поправят в плане
  row.warns=[];
  const known=vendorKnownName(vendor);
  if(known)row.vendor=known;
  const ck=rowKind(row);
  if(!handOf(kind,"ipsrv")&&!rtspUrl){
    if(isRtspVendor(row.vendor))row.warns.push("нет адреса RTSP");
    else if(vendor&&!catalogHas(ck,vendor)&&!(known&&catalogHas(ck,known))&&catalogVendors(ck).length)row.warns.push("производителя нет в списке");
    else if(known&&model&&catalogModels(ck,known).length&&!catalogModels(ck,known).includes(model))row.warns.push("модели нет в справочнике");
  }
  if(identifier&&identifier!=="Авто"&&!/^[A-Za-z0-9_]+$/.test(identifier))errors.push("некорректный ID");
  if(legacy&&cols.length<4)errors.push("недостаточно столбцов");
  const a=arch.find(x=>x.name===archiveName||x.id===archiveName);
  if(a&&!archMainOk(a))errors.push("камера не может писать в это хранилище");
  else if(a&&!wizArchList().includes(a))errors.push("архив другого домена или сервера");
  row.arch=a&&wizArchList().includes(a)?a.id:"";
  row.record=csvRecordKey(recordName)||(row.arch?"motion":"none");
  row.group=resolveGroupIdFromName(groupName);
  if(groupName&&!row.group)errors.push("неизвестная группа");
  return row;
}
function parseCsvDeviceRows(text){
  const lines=text.split(/\r?\n/).filter(x=>x.trim());
  if(!lines.length)return[];
  const first=splitCsvLine(lines[0]);
  const colMap=csvColMapFromHeader(first);
  const hasHeader=colMap.ip!=null||/^ip[- ]?адрес/i.test(String(first[0]||""));
  const dataLines=hasHeader?lines.slice(1):lines;
  const map=hasHeader?colMap:null;
  const rows=dataLines.map((line,i)=>csvRowFrom(splitCsvLine(line),i+1,map)),seen=new Set();
  rows.forEach(r=>{
    if(r.skipImport)return;
    const k=planAddrKey(r,"");
    if(seen.has(k))r.errors.push("адрес повторяется в файле");else seen.add(k);
  });
  return rows;
}
function csvImportableRows(rows){return rows.filter(r=>!r.skipImport&&!r.errors.length&&!r.added&&!r.planned)}
async function handleCsvFiles(files){
  const file=files&&files[0];if(!file)return;
  wizd.csvName=file.name;wizd.csvError="";
  try{
    const text=decodeCsvBuffer(await file.arrayBuffer());
    wizd.csvRows=parseCsvDeviceRows(text);
    if(!wizd.csvRows.length)wizd.csvError="Файл не содержит данных";
  }catch(e){wizd.csvRows=[];wizd.csvError="Не удалось прочитать CSV-файл"}
  // Новый файл — новый выбор: поиск и отметки прежнего к нему не относятся
  Object.assign(wizd,{csvSel:new Set(),csvFilter:"",csvSelOnly:false,csvFiltPop:false,csvStatuses:{ok:true,manual:true,bad:true}});
  renderDeviceWizard();
  devListToTop();
}
function csvDrop(e){e.preventDefault();e.currentTarget.classList.remove("over");handleCsvFiles(e.dataTransfer.files)}
function downloadCsvExample(){
  const sample=buildDeviceCsvText([
    {ip:"192.168.1.101",port:"80",vendor:"Hikvision",model:"DS-2CD2143G2",user:"admin",pass:"password",identifier:"16",short:"1",name:"Камера 101",lat:"53.212558",lon:"50.204991",azimuth:"0",archive:arch[0]?.name||"Архив офиса",record:"По движению",group:"Входы"},
    {ip:"192.168.1.200",port:"80",vendor:"Hikvision",model:"DS-7716NI-I4/16P",user:"admin",pass:"password",identifier:"",short:"nvr1",name:"NVR офис",lat:"53.21",lon:"50.20",azimuth:"",archive:"",record:"Нет",group:""},
    {ip:"192.168.1.210",port:"554",vendor:"RTSP",model:"8_channel_device",user:"admin",pass:"password",identifier:"",short:"dvr1",name:"DVR склад",lat:"",lon:"",azimuth:"",archive:"",record:"Нет",group:"",rtspUrl:"rtsp://192.168.1.210:554/ch{канал}"},
  ]);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([sample],{type:"text/csv;charset=utf-8"}));a.download="devices-example.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
// Узел одной строки файла: регистратор с каналами или камера
// mode — «current» для плана; без него режим берётся из окна, как делал прежний импорт
function csvDeviceNode(r,s,disabled,mode){
  const kind=inferCsvDeviceKind(r);
  let n;
  if(handOf(kind,"ipsrv")){
    n=deviceIpsrvNodeFromCsvRow(r,s);
    if(kind.channels){
      n.model=rtspChannelModel(kind.channels);   // консоль берёт не больше 64 каналов: модель называет то же число
      n.devices=rtspChannelCams(n.id,rtspChannelUrls({rtsp:r.rtspUrl},kind.channels),{short:r.short,arch:r.arch,rec:recKey(r),sched:r.recordScheduleId});
    }
    else autopopulateIpsrvChildren(n);
  }else n=deviceNodeFromData({...r,type:"camera"},s,{...(mode?{configMode:mode}:{}),...(disabled?{disabled:true}:{})});
  if(disabled)n.enabled=false;
  if(mode&&handOf(s,"server"))setDevServer(n,s.id);   // регистратор из файла тоже встаёт на сервер строки
  return n;
}
function importCsvDevices(){
  const valid=csvImportableRows(wizd.csvRows),s=deviceTarget();if(!s||!valid.length){toast("Нет правильных строк для импорта");return}
  // Номера «Авто» — по порядку строк, как раньше: от номера регистратора считаются короткие имена его каналов
  let next=+nextDeviceIdentifier(s)||1;
  const rows=valid.map(r0=>{
    const r=isAutoIdentifier(r0.identifier)?{...r0,identifier:String(next++)}:r0;
    const n=csvDeviceNode(r,s);
    return{node:n,r:r0,domainId:folderDomain(r.group||wizd.folder)||folderDomain(s.id),folderId:r.group||wizd.folder||null};
  });
  devicesCreate(rows).then(res=>{
    res.done.forEach(d=>{const x=rows[d.index];x.r.added=true;x.r.addedId=d.devices[0].id});
    open.add(s.id);treeMatchCache.clear();searchMatchCache.clear();paint();renderDeviceWizard();
    toast(res.failed.length?`${i18n("Импортировано устройств")}: ${res.done.length} · ${i18n("не импортировано")}: ${res.failed.length}`:`Импортировано устройств: ${res.done.length}`);
  }).catch(e=>toast(problemText(e)));
}
// Подсветка зоны, над которой тащат файл
function dropOver(el,on){el.classList.toggle("over",on)}
// Что есть в файле: готово, поправят в плане, в план не пойдёт. Значки — те же, что у найденных в сети
const CSV_STATUS_LABELS={ok:"Готово",manual:"Поправить в плане",bad:"Ошибка или пропуск"};
function csvRowKind(r){return r.skipImport||r.errors.length?"bad":r.warns?.length?"manual":"ok"}
function csvVisibleRows(){
  const q=(wizd.csvFilter||"").trim().toLowerCase(),ws=q?queryWords(q):[],only=wizd.csvSelOnly&&csvPickedRows().length>0;
  return wizd.csvRows.filter(r=>{
    if(!wizd.csvStatuses[csvRowKind(r)])return false;
    if(only&&!wizd.csvSel.has(r.id))return false;
    return!q||deviceFilterMatch(r,ws)||[r.identifier,r.short,r.rtspUrl].some(v=>String(v||"").toLowerCase().includes(q));
  });
}
// В план уходят отмеченные, в том числе скрытые поиском: кнопка считает именно их
function csvPickedRows(){return csvImportableRows(wizd.csvRows).filter(r=>wizd.csvSel.has(r.id))}
function csvSelChanged(){
  if(!csvPickedRows().length)wizd.csvSelOnly=false;
  renderDeviceWizard();
}
function toggleCsvRow(id,on){
  if(on)wizd.csvSel.add(id);else wizd.csvSel.delete(id);
  csvSelChanged();
}
function toggleCsvAll(on){
  csvImportableRows(csvVisibleRows()).forEach(r=>{if(on)wizd.csvSel.add(r.id);else wizd.csvSel.delete(r.id)});
  csvSelChanged();
}
function toggleCsvSelOnly(){wizd.csvSelOnly=!wizd.csvSelOnly&&csvPickedRows().length>0;renderDeviceWizard()}
function setCsvFilter(v){wizd.csvFilter=v;typeLater("wcsv",late=>wizFiltPaint("csvFilter",late),!String(v||"").trim())}
// Фильтр списка мастера — перерисовка после паузы в наборе (typeLater); курсор — на место, если человек из поля не ушёл
function wizFiltPaint(id,late){
  if(late&&!wizOpen()&&!wizardInlineHost())return;   // мастер закрыли, пока ждали паузы
  const back=typeFocused(late,"#"+id),pos=back?document.activeElement?.selectionStart:null;
  renderDeviceWizard();
  const el=back&&document.getElementById(id);if(el){el.focus();if(pos!=null)el.setSelectionRange(pos,pos)}
}
function setCsvStatus(k,v){wizd.csvStatuses[k]=v;renderDeviceWizard()}
function toggleCsvFiltPop(e){e.stopPropagation();wizd.csvFiltPop=!wizd.csvFiltPop;renderDeviceWizard()}
function csvSyncAll(){
  const el=document.getElementById("csvSelectAll");if(!el)return;
  const vis=csvImportableRows(csvVisibleRows()),n=vis.filter(r=>wizd.csvSel.has(r.id)).length;
  el.checked=vis.length>0&&n===vis.length;
  el.indeterminate=n>0&&n<vis.length;
}
function csvFilterFieldHtml(picked){
  const q=wizd.csvFilter||"",st=wizd.csvStatuses,open=!!wizd.csvFiltPop,hot=!st.ok||!st.manual||!st.bad,on=wizd.csvSelOnly&&picked>0;
  const focusText=on?"Показать все строки файла":`Показать только выбранные (${picked})`;
  return`<div class="dev-sq-wrap" id="csvFiltWrap">
    <div class="sq">
      <span class="sq-lead" aria-hidden="true">${lu("search")}</span>
      <input id="csvFilter" value="${escHtml(q)}" placeholder="${i18n("Поиск в файле")}" aria-label="${i18n("Поиск в файле")}" ${onEv("input",["setCsvFilter",onEv.value])} autocomplete="off">
      <button type="button" class="sq-clear ${q.trim()?"":"hide"}" data-tip="Очистить" ${onEv("click",["setCsvFilter",""])}>${lu("x")}</button>
      <span class="sq-focus-wrap ${picked?"":"is-reserved"}"><button type="button" class="sq-focus ${on?"on":""}" id="csvFocusBtn" data-tip="${focusText}" aria-label="${focusText}" aria-pressed="${on}" ${onEv("click",["toggleCsvSelOnly"])} ${picked?"":"disabled tabindex=\"-1\""}>${deviceFocusIconSvg()}</button></span>
      <span class="sq-focus-wrap sq-filt-wrap"><button type="button" class="sq-focus ${open?"on":""} ${hot?"hot":""}" id="csvFiltBtn" data-tip="Фильтры${hot?" — применены":""}" aria-pressed="${open}" ${onEv("click",["toggleCsvFiltPop",onEv.event])}>${lu("funnel")}</button></span>
    </div>
    <div class="dev-filt-pop ${open?"open":""}" id="csvFiltPop" ${onEv("click",onEv.stop)}><div class="dev-statuses">${Object.entries(CSV_STATUS_LABELS).map(([k,n])=>`<label><input type="checkbox" ${st[k]?"checked":""} ${onEv("change",["setCsvStatus",`${k}`,onEv.checked])}><span class="dev-dot ${k}"></span>${i18n(n)}</label>`).join("")}</div></div>
  </div>`;
}
function csvRowHtml(r){
  const can=csvImportableRows([r]).length>0;
  const st=r.added?`${i18n("Добавлено")} · <button class="lk lk-act" ${onEv("click",["goAddedDevice",`${r.addedId}`])}>${i18n("Перейти")}</button>`:r.planned?`${i18n("В плане")} · <button class="lk lk-act" ${onEv("click",["planRemove",`${r.planned}`])}>${i18n("Убрать")}</button>`:r.skipImport?i18n("Пропуск (отчёт)"):r.errors.length?`<span class="csv-error">${r.errors.join(", ")}</span>`:r.warns?.length?`${i18n("Готово")} · ${escHtml(r.warns.join(", "))}: ${i18n("исправить в плане")}`:i18n("Готово");
  const cls=r.added||r.planned?"ok":r.skipImport?"":r.errors.length?"err":"ok";
  const why=i18n(r.added?"Уже добавлено":r.planned?"Уже в плане":can?"":"Консоль не добавит эту строку в план");
  return`<tr class="${cls}"><td class="csv-chk"><input type="checkbox" aria-label="Выбрать ${escHtml(r.ip||r.name||r.id)}" ${wizd.csvSel.has(r.id)&&can?"checked":""} ${can?"":`disabled data-tip="${why}"`} ${onEv("change",["toggleCsvRow",`${r.id}`,onEv.checked])}></td><td>${escHtml(r.id.replace("csv",""))}</td><td>${escHtml(r.ip||"—")}:${r.port}</td><td>${escHtml(r.vendor||"—")}</td><td>${escHtml(r.model||"—")}</td><td>${escHtml(r.name||"—")}</td><td>${st}</td></tr>`;
}
function csvListHtml(){
  const all=wizd.csvRows,vis=csvVisibleRows(),picked=csvPickedRows().length,avail=csvImportableRows(vis).length;
  const valid=csvImportableRows(all).length,skipped=all.filter(r=>r.skipImport).length;
  return`<div class="csv-drop csv-file" ${onEv("dragover",onEv.prevent,["dropOver",onEv.el,true])} ${onEv("dragleave",["dropOver",onEv.el,false])} ${onEv("drop",["csvDrop",onEv.event])}>
    <span class="csv-file-name">${escHtml(wizd.csvName)} · ${i18n("строк")}: ${all.length} · ${i18n("можно добавить")}: ${valid}${skipped?` · ${i18n("пропуск")}: ${skipped}`:""}</span>
    <label class="btn s" style="display:inline-flex">${i18n("Другой файл")}<input type="file" accept=".csv,text/csv" ${onEv("change",["handleCsvFiles",onEv.files])}></label>
  </div>
  <div class="dev-search-head"><div class="dev-toolbar"><div class="dev-toolbar-row">
    <input type="checkbox" id="csvSelectAll" aria-label="Выбрать все строки файла" ${avail?"":"disabled"} ${onEv("change",["toggleCsvAll",onEv.checked])}>
    <span class="dev-list-head-spacer" aria-hidden="true"></span>
    ${csvFilterFieldHtml(picked)}
    <div class="dev-toolbar-actions"><button type="button" class="btn pri s" id="csvToPlan" ${onEv("click",["planAddCsv"])} ${picked?"":`disabled data-tip="${i18n("Отметить строки в списке")}"`}>${i18n("В план")} (${picked})</button></div>
  </div></div></div>
  ${vis.length?`<div class="csv-preview dev-results-scroll"><table><thead><tr><th class="csv-chk"></th><th>${i18n("Строка")}</th><th>${i18n("IP:порт")}</th><th>${i18n("Производитель")}</th><th>${i18n("Модель")}</th><th>${i18n("Название")}</th><th>${i18n("Статус")}</th></tr></thead><tbody>${vis.map(csvRowHtml).join("")}</tbody></table></div>`:`<div class="dev-empty">${i18n("Ничего не найдено")}</div>`}`;
}
function deviceCsvHtml(){
  if(wizd.csvRows.length)return`${deviceArchiveWarning()}${wizd.csvError?`<div class="nt err">${wizd.csvError}</div>`:""}${csvListHtml()}`;
  return `${deviceArchiveWarning()}<div class="csv-drop" ${onEv("dragover",onEv.prevent,["dropOver",onEv.el,true])} ${onEv("dragleave",["dropOver",onEv.el,false])} ${onEv("drop",["csvDrop",onEv.event])}>
    <b>Перетащите CSV-файл сюда</b><p class="sub">или выберите файл. Поддерживаются UTF-8 BOM и UTF-32 BOM.</p>
    <label class="btn pri" style="display:inline-flex;color:var(--one-accent-on)">Выбрать CSV<input type="file" accept=".csv,text/csv" ${onEv("change",["handleCsvFiles",onEv.files])}></label>
    <button type="button" class="btn" ${onEv("click",["downloadCsvExample"])}>Скачать пример</button>
    <p class="sub" style="margin:10px 0 0">Обязательны для импорта: IP-адрес, производитель, модель. Строки без них — отчёт (камеры под IP-сервером: пустые IP/производитель/модель, в ID — «3/1»: ID сервера / номер видеоканала). IP-сервер импортируется одной строкой.</p>
  </div>${wizd.csvError?`<div class="nt err">${wizd.csvError}</div>`:""}`;
}
function renderDeviceWizardFooter(){
  const df=document.querySelector("#wiz .df"),foot=document.getElementById("wizFoot"),wb=document.getElementById("wb"),wn=document.getElementById("wn"),fr=document.getElementById("wizFootR");
  if(!df||!foot||!wb||!wn)return;
  const step=wizd.planStep||0,n=addPlan.rows.length+addPlan.links.length;
  df.style.display="";
  const warn=step?planWarnText():"";
  foot.textContent=warn||n?(warn||`${i18n("В плане")}: ${n}`):addPlan.added.length?`${i18n("Добавлено")}: ${addPlan.added.length}`:i18n("Отметить устройства и нажать «В план»");
  wb.style.display=step?"":"none";wb.textContent=i18n("Назад");
  wn.style.display=step?"none":"";wn.textContent=i18n("Далее");wn.disabled=!n&&!addPlan.added.length;
  fr.innerHTML=step?`<span id="planFoot" class="wz-plan-ft">${planFootHtml()}</span>`:"";
}
// Нижняя строка вкладок «В сети» и «По адресу»: признак «Отправлять настройки устройству» и «В план». Форма «По адресу»
// прокручивается, а строка под ней остаётся на месте: кнопка видна всегда. У RTSP и ACFA признака нет
function devFoundToPlanBtnHtml(){
  const n=devSelectedCount();
  return`<button type="button" class="btn pri" id="foundToPlan" ${onEv("click",["planAddFound"])} ${n?"":`disabled data-tip="${i18n("Отметить устройства в списке")}"`}>${i18n("В план")} (${n})</button>`;
}
function devFootHtml(){
  const search=wizd.deviceTab==="search",m=wizd.manual;
  if(!search&&wizd.manualAddedId)return`<div class="plan-left-ft dev-footer-manual"><div class="dev-action-btns dev-action-btns-inline">${devAddedActionsHtml(wizd.manualAddedId)}</div></div>`;
  const hasSw=search||!(manualIsRtsp(m)||handOf(m,"acfa")),on=wizd.streamsMode==="console";
  return`<div class="plan-left-ft dev-footer-manual dev-foot-col"><div class="dev-foot-row">${search?deviceFoundProfileHtml():deviceAddParamsHtml()}${hasSw?streamsSwHtml(on,["wizSendToggle"],{key:"wiz"}):""}${search?devFoundToPlanBtnHtml():manualToPlanBtnHtml("manualToPlan")}</div>${hasSw?streamsHintHtml(on):""}</div>`;
}
// Список прокручивается сам, а строка управления над ним остаётся на месте; форма и пустая вкладка файла прокручиваются целиком
function devWrapCls(){return wizd.deviceTab==="search"||(wizd.deviceTab==="csv"&&wizd.csvRows.length)?"":" dev-wrap-scroll"}
// Панель найденных устройств живёт в двух местах: в ящике мастера и на
// основной панели, когда выбран узел «Найденные». Разметка одна и та же —
// иначе два экрана начнут расходиться в мелочах, а чинить придётся оба.
function wizardInlineHost(){
  const el=document.getElementById("foundPanel");
  if(!el)return null;
  return document.getElementById("wiz")?.classList.contains("open")?null:el;
}
function renderDeviceWizardInline(host){
  planRemark();
  const body=wizd.deviceTab==="manual"?deviceManualHtml():wizd.deviceTab==="csv"?deviceCsvHtml():deviceSearchHtml();
  const st=viewState(host);
  host.innerHTML=`<div class="dev-wrap${devWrapCls()}">${planServerBarHtml()}${body}</div>`;
  restoreView(host,st);
  csvSyncAll();
  const allCb=document.getElementById("devSelectAll");
  if(allCb){
    const selectable=selectableDeviceResults();
    const selected=selectable.filter(r=>wizd.devSelected.has(r.id)).length;
    allCb.checked=selectable.length>0&&selected===selectable.length;
    allCb.indeterminate=selected>0&&selected<selectable.length;
  }
  const foot=document.getElementById("foundFoot");
  if(foot)foot.innerHTML=foundFootHtml();
  document.removeEventListener("mousedown",onDeviceFiltOutside);
  if(wizd.devFiltPop||wizd.csvFiltPop||wizd.modePop||wizd.devFieldsPop)document.addEventListener("mousedown",onDeviceFiltOutside);
}
// На панели «Найденных» вкладок нет: вернуться из формы к поиску в сети можно ссылкой
function devTabBackHtml(){
  return can("startDiscovery")?`<button type="button" class="lk lk-act" ${onEv("click",["setDeviceTab","search"])}>← В сети</button>`:"";
}
function foundFootHtml(){
  if(wizd.deviceTab!=="search")
    return`${devTabBackHtml()}
      <span style="flex:1"></span>
      ${wizd.deviceTab==="manual"?`${wizd.manualAddedId?devAddedActionsHtml(wizd.manualAddedId):manualToPlanBtnHtml("")}`:""}`;
  // Управление списком — в его же строке; внизу — признак и «В план», как в ящике мастера
  return devFootHtml();
}
// ── Поле с автокомплитом ─────────────────────────────────────────────────────
// Длинный список — папки, архивы, производители, модели: вводят часть имени, выбирают из общего всплывающего
// списка. Он поверх окна, поэтому не обрезается краем ящика. Значение уходит вызовом on с дописанным в конец значением.
// free — можно оставить своё значение (производитель, модель); иначе выбор только из списка, ввод — лишь поиск.
const COMBO_MAX=100;
let combo=null;
function comboArchNote(a){
  const owner=a.server?find(a.server)?.n:domains.find(d=>d.id===archDomainId(a));
  return[archKindLabel(a),owner?locName(owner):""].filter(Boolean).join(" · ");
}
// Варианты считаются при открытии: в разметке карточки нужна только подпись значения
function comboOptions(spec){
  const c=spec.ctx||{};
  let list=[];
  if(spec.src==="folder"){
    const many=!c.did&&domains.length>1;
    list=domains.filter(d=>!c.did||d.id===c.did).flatMap(d=>flatFolders().filter(f=>folderDomain(f.id)===d.id).map(f=>({v:f.id,l:folderPathName(f.id),g:many?locName(d):""})));
  }else if(spec.src==="arch"){
    const all=c.pairs?[...new Map(c.pairs.flatMap(([s,d])=>planAllowedArchives(s,d)).map(a=>[a.id,a])).values()]:c.sid?planAllowedArchives(c.sid,c.did):c.lan?lanTargets(find(c.lan)?.n):wizArchList();
    list=(all||[]).map(a=>({v:a.id,l:locName(a),sub:comboArchNote(a)}));
  }else if(spec.src==="vendor")list=catalogVendors(c.kind).sort((a,b)=>a.localeCompare(b)).map(v=>({v,l:v}));
  else if(spec.src==="model")list=catalogModels(c.kind,c.vendor).map(v=>({v,l:v}));
  else if(spec.src==="port")list=(c.examples||[]).map(v=>({v,l:v}));   // порт пульта: варианты — port.examples вида
  else if(spec.src==="lstent"){const u=lstById(c.listId);list=u&&!lstEntPath()?lstComboRows(u,u.properties?.entries):[]}
  return[...(spec.head||[]).map(([v,l])=>({v,l})),...list];
}
function comboLabel(spec,value){
  const head=(spec.head||[]).find(x=>x[0]===(value??""));
  if(head)return head[1];
  if(!value)return"";
  if(spec.src==="folder")return folderById(value)?folderPathName(value):"";
  if(spec.src==="arch"){const a=archById(value);return a?locName(a):""}
  if(spec.src==="lstent"){
    const u=lstById(spec.ctx?.listId);
    if(!u&&!lstStore.done)return"…";
    const e=u&&(lstEntPath()?lstEntOne(u.uid,value):(u.properties?.entries||[]).find(x=>x.id===value));
    if(e===undefined&&u)return"…";
    if(e==="fail")return i18n("Консоль не прочитала запись");
    return e?(u.kind==="platelist"?e.plate||e.id:e.name||e.id):i18n("Запись удалена из списка");
  }
  return String(value);
}
function comboHtml(o){
  const spec={src:o.src,on:o.on,...(o.ctx?{ctx:o.ctx}:{}),...(o.head?{head:o.head}:{}),...(o.free?{free:true}:{})};
  const text=comboLabel(spec,o.value);
  return`<span class="combo"><input class="${o.inline===false?"":"dev-inline-input"}" role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded="false" autocomplete="off" spellcheck="false"
    value="${escHtml(text)}" data-tip="${escHtml(text)}" placeholder="${escHtml(o.ph||i18n("Начните вводить…"))}" data-combo="${escHtml(JSON.stringify(spec))}" data-cv="${escHtml(o.value??"")}" data-ck="${escHtml(o.on.join("|"))}"
    ${o.pf?`data-pf="${o.pf}"`:""} ${o.aria?`aria-label="${o.aria}"`:""} ${o.lock?"disabled":""} ${onEv("click",onEv.stop,["comboClick",onEv.el])} ${onEv("input",["comboInput",onEv.el])} ${onEv("keydown",["comboKey",onEv.event])} ${onEv("blur",["comboBlur",onEv.el])}><span class="combo-chev" aria-hidden="true">${CHEV_BTN}</span></span>`;
}
function comboFolderHtml(value,on,o={}){return comboHtml({src:"folder",value,on,...o})}
function comboGroupHtml(value,on,{defFolder,...o}={}){
  const fid=defFolder!==undefined?defFolder:wizd?.noFolder?null:wizd?.folder,def=fid&&folderById(fid);
  const ctx=wizd?.mode==="device-add"&&wizd.domain?{did:wizd.domain}:undefined;
  return comboFolderHtml(value,on,{head:[["",def?`${i18n("По умолчанию")} — ${folderPathName(def.id)}`:i18n(wizd?.mode==="device-add"?"Без папки":"Папка мастера")]],ctx,...o});
}
function comboArchHtml(value,on,o={}){return comboHtml({src:"arch",value,on,head:[["",i18n("Не задано")]],...o})}
function comboVendorHtml(value,on,o={}){return comboHtml({src:"vendor",value,on,free:true,...o,ctx:{kind:o.kind||"camera"}})}
function comboModelHtml(vendor,value,on,o={}){return comboHtml({src:"model",value,on,free:true,...o,ctx:{vendor,kind:o.kind||"camera"}})}
function comboPop(){
  let p=document.getElementById("comboPop");
  if(!p){
    p=document.createElement("div");p.id="comboPop";p.className="combo-pop";p.setAttribute("role","listbox");
    p.setAttribute("data-on-mousedown",JSON.stringify([[".prevent"]]));   // список не забирает фокус у поля
    document.body.appendChild(p);
  }
  return p;
}
function comboPlace(){
  if(!combo)return;
  const p=comboPop(),r=combo.inp.getBoundingClientRect(),w=Math.max(r.width,280);
  p.style.width=w+"px";
  p.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+"px";
  const below=innerHeight-r.bottom-12,above=r.top-12,h=Math.min(p.scrollHeight,300),up=h>below&&above>below;
  const max=Math.min(300,Math.max(120,up?above:below));
  p.style.maxHeight=max+"px";
  p.style.top=(up?Math.max(8,r.top-Math.min(h,max)-4):r.bottom+4)+"px";
}
function comboRender(){
  const c=combo;if(!c)return;
  const q=normText(c.q).trim(),words=q.split(/\s+/).filter(Boolean);
  let list=c.all;
  // Записи списка ищет сервер; пока ответа нет, прежние строки сужает сама страница — без пустого списка между нажатиями
  if(words.length&&!(c.srv&&!c.wait)){
    list=list.filter(o=>{const hay=normText(`${o.l} ${o.g||""} ${o.sub||""} ${o.k||""}`);return words.every(w=>hay.includes(w))});
    const rank=o=>{const l=normText(o.l);return l===q?0:l.startsWith(words[0])?1:2};
    list=[...list].sort((a,b)=>rank(a)-rank(b));
  }
  c.list=list;
  // Enter берёт подсвеченное: производителя выбирают по части имени, а модель может быть своя — её подменять нельзя
  if(c.typed){c.typed=false;c.idx=!q||(c.spec.src==="model"&&normText(list[0]?.l)!==q)?-1:0}
  if(c.idx>=list.length)c.idx=list.length-1;
  let g="";
  // С сервера пришли COMBO_MAX записей; пункт «любая» сверху в это число не входит
  const cap=COMBO_MAX+(c.srv&&!q?(c.spec.head||[]).length:0);
  const rows=list.slice(0,cap).map((o,i)=>{
    const head=!words.length&&o.g&&o.g!==g?`<div class="combo-g">${escHtml(o.g)}</div>`:"";
    if(o.g)g=o.g;
    return`${head}<div id="comboO${i}" role="option" aria-selected="${i===c.idx}" class="combo-opt ${i===c.idx?"on":""} ${o.v===c.cv?"cur":""}" ${onEv("click",onEv.stop,["comboPick",i])}>${hlText(o.l,c.q)}${o.sub?`<span class="combo-sub">${hlText(o.sub,c.q)}</span>`:""}</div>`;
  }).join("");
  const none=list.length?"":c.srv&&c.wait?`<div class="combo-note">${i18n("Консоль читает записи…")}</div>`:c.srv&&c.err?`<div class="combo-note">${i18n("Консоль не прочитала записи")}</div>`:`<div class="combo-note">${i18n(c.spec.free&&q?"Этого нет в списке. Консоль сохранит введённое значение":c.spec.src==="arch"&&!q?"Архивы не созданы":"Ничего не найдено")}</div>`;
  // Сервер отдал первые COMBO_MAX записей и итог: «из N» — записей списка, без пунктов «любая»
  const tot=c.srv?c.total||0:list.length;
  const more=tot>COMBO_MAX?`<div class="combo-note">${i18n("Показаны первые")} ${COMBO_MAX} ${i18n("из")} ${tot}: ${i18n("уточните запрос")}</div>`:"";
  const p=comboPop();
  p.innerHTML=rows+none+more;
  p.style.display="block";
  c.inp.setAttribute("aria-activedescendant",c.idx>=0?`comboO${c.idx}`:"");
  comboPlace();
}
function comboOpen(el){
  if(el.disabled)return;
  if(combo&&combo.inp===el)return;
  comboClose();
  const spec=JSON.parse(el.dataset.combo),cv=el.dataset.cv||"";
  let all=comboOptions(spec),idx=all.findIndex(o=>o.v===cv);
  // Текущее значение дальше показанных строк — ставим первым, иначе его не видно и стрелки начинают с пустоты
  if(idx>=COMBO_MAX){all=[all[idx],...all.slice(0,idx),...all.slice(idx+1)];idx=0}
  combo={inp:el,spec,all,cv,q:"",idx,list:all};
  el.setAttribute("aria-expanded","true");el.setAttribute("aria-controls","comboPop");
  if(spec.src==="lstent"&&lstEntPath())lstComboFetch(combo);
  comboRender();
  document.getElementById(`comboO${combo.idx}`)?.scrollIntoView({block:"nearest"});
  // Окно могли перерисовать, пока список открыт (поиск в сети шлёт события): находим поле заново и продолжаем
  combo.mo=new MutationObserver(comboRebind);
  combo.mo.observe(document.body,{childList:true,subtree:true});
  addEventListener("scroll",comboOnScroll,true);addEventListener("resize",comboPlace);
}
function comboClose(){
  if(!combo)return;
  const c=combo;combo=null;
  c.mo?.disconnect();
  removeEventListener("scroll",comboOnScroll,true);removeEventListener("resize",comboPlace);
  c.inp.setAttribute("aria-expanded","false");c.inp.removeAttribute("aria-activedescendant");
  const p=document.getElementById("comboPop");if(p){p.style.display="none";p.innerHTML=""}
}
function comboOnScroll(e){if(e.target?.id!=="comboPop")comboPlace()}
function comboFind(ck){return[...document.querySelectorAll("input[data-ck]")].find(x=>x.dataset.ck===ck)||null}
function comboRebind(){
  if(!combo||combo.inp.isConnected)return;
  const c=combo,el=comboFind(c.inp.dataset.ck);
  if(!el||el.disabled){comboClose();return}
  el.value=c.inp.value;c.inp=el;
  el.setAttribute("aria-expanded","true");el.setAttribute("aria-controls","comboPop");
  el.focus();
  comboPlace();
}
function comboClick(el){const was=combo&&combo.inp===el;comboOpen(el);if(!was)el.select()}
function comboInput(el){
  comboOpen(el);if(!combo)return;
  combo.q=el.value;combo.typed=true;
  if(combo.spec.src==="lstent"&&lstEntPath())lstComboFetch(combo);
  comboRender();
}
function comboMove(d){
  const c=combo,n=Math.min(c.list.length,COMBO_MAX);if(!n)return;
  c.idx=c.idx<0&&d<0?n-1:(c.idx+d+n)%n;
  comboRender();
  document.getElementById(`comboO${c.idx}`)?.scrollIntoView({block:"nearest"});
}
function comboCommit(el,spec,v){
  const text=comboLabel(spec,v);
  el.value=text;el.dataset.tip=text;el.dataset.cv=v;
  const[fn,...args]=spec.on;
  onFn(fn)(...args,v);
}
function comboPick(i){
  const c=combo,o=c&&c.list[i];if(!o)return;
  const el=c.inp,ck=el.dataset.ck;
  comboClose();
  if(o.v===c.cv)el.value=comboLabel(c.spec,c.cv);else comboCommit(el,c.spec,o.v);
  (el.isConnected?el:comboFind(ck))?.focus();
}
// Что осталось в поле, когда из него ушли: своё значение — у free, иначе прежний выбор
function comboSettle(c){
  const el=c.inp,text=el.value.trim();
  if(!c.spec.free||text===comboLabel(c.spec,c.cv)){el.value=comboLabel(c.spec,c.cv);return}
  // Совпало с вариантом с точностью до регистра — берём вариант: так rtsp станет RTSP
  const same=c.all.find(o=>normText(o.l)===normText(text));
  comboCommit(el,c.spec,same?same.v:text);
}
function comboKey(e){
  const el=e.currentTarget,on=combo&&combo.inp===el;
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
    e.preventDefault();
    if(on)comboMove(e.key==="ArrowDown"?1:-1);else comboOpen(el);
    return;
  }
  if(e.key==="Enter"&&on){
    e.preventDefault();e.stopPropagation();
    if(combo.idx>=0){comboPick(combo.idx);return}
    const c=combo;comboClose();comboSettle(c);
    return;
  }
  if(e.key==="Escape"&&on){
    e.stopPropagation();
    el.value=comboLabel(combo.spec,combo.cv);
    comboClose();
    return;
  }
  // Первая буква заменяет значение и открывает список
  if(!on&&e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){el.select();comboOpen(el)}
}
function comboBlur(el){
  const c=combo;if(!c||c.inp!==el)return;
  // Отложено: фокус мог уйти из-за перерисовки окна, тогда поле заново найдёт comboRebind
  Promise.resolve().then(()=>{
    if(combo!==c||c.inp!==el||!el.isConnected||document.activeElement===el)return;
    comboClose();
    comboSettle(c);
  });
}
// ── План добавления устройств ────────────────────────────────────────────────
// Всё, что набирают в «Добавить устройства» — найденное в сети, адрес руками, строки
// файла, — сначала попадает в один видимый план. В системе ничего не появится, пока
// его не применили. План живёт в памяти (в нём пароли): закрытие окна и переходы по
// дереву его не трогают, закрытие страницы — предупреждает.
const addPlan={rows:[],links:[],key:null,keySig:null,applying:false,last:null,added:[]};
let planSeq=0;
// Закрытие вкладки спрашивает и о неприменённых правках карточки, и об идущей операции (F53): браузер показывает своё окно
onListen(import.meta.url,window,"beforeunload",e=>{if(!window.Tour?.demo&&(addPlan.rows.length||addPlan.links.length||(cardDraft&&cardDiff().length)||draftsParked().length||(bq&&!bq.finished))){e.preventDefault();e.returnValue=""}});
// Набор строк изменился — прежний ключ запроса уже не про этот набор
function planTouch(){addPlan.key=null;addPlan.keySig=null;addPlan.gbtMemo=null}
// Счётчик на верхней панели: цифра сама по себе не говорит, что это несохранённый план
function planBtnCount(){const n=addPlan.rows.length+addPlan.links.length;return n?`${i18n("В плане")}: ${n}`:""}
function planBtnHint(){
  const n=addPlan.rows.length+addPlan.links.length;
  return n?`${i18n("В плане")} ${n} ${planPlural(n,"устройство|устройства|устройств")}. ${i18n(addPlan.rows.length?"Их ещё нет в системе. Открыть и нажать «Применить план»":"Открыть и нажать «Применить план»")}`:"";
}
function planHeadSync(){
  wzDock();
  const b=document.getElementById("hdPlan");if(!b)return;
  b.hidden=!planBtnCount();b.textContent=planBtnCount();b.dataset.tip=planBtnHint();
}
// Адрес считается в пределах домена: один IP в двух доменах — два устройства
// Свой адрес модели (экран, окно) — в пределах сервера: на двух серверах один и тот же gdigrab://desktop — два устройства
function planAddrKey(r,did,sid){return`${did||""}|${sid&&modelAddr(r)?sid+"|":""}${r.ip||r.rtspUrl||r.rtsp||""}:${r.port||80}`}
function planFindByAddr(r,did,sid){const k=planAddrKey(r,did,sid);return addPlan.rows.find(x=>planAddrKey(x.r,x.domainId,x.serverId)===k)||null}
function planByPid(pid){return addPlan.rows.find(x=>x.pid===pid)||null}
// Серверы домена, куда можно добавить: без нераспределённых
function planServerList(did){
  const d=did||wizd?.foundDomain||wizd?.domain||domains[0]?.id;
  return allocatedServers(d).filter(s=>!isUnallocated(s.id));
}
// Куда по умолчанию: сервер, на котором открыли; сервер хранилища; первый, что отвечает
function planDefaultServer(list,node){
  const n=node||addContext().node;
  const pref=(handOf(n,"server")?n.id:n?.type==="archive"?n.server:null)||wizd?.server;
  if(pref&&list.some(s=>s.id===pref))return pref;
  return(list.find(s=>s.online!==false)||list[0])?.id||null;
}
function planServerId(){
  const list=planServerList();
  if(!wizd.planServer||!list.some(s=>s.id===wizd.planServer)){wizd.planServer=planDefaultServer(list);planSyncServer()}
  return wizd.planServer;
}
// Архивы мастера сужаются до выбранного сервера, форма «По адресу» берёт первый из них
function planSyncServer(){
  if(wizd.lanOwner||wizd.foundDomain||!wizd.planServer)return;
  wizd.server=wizd.planServer;
  const ids=wizArchList().map(a=>a.id);
  if(!ids.includes(wizd.manual.arch)){wizd.manual.arch=ids[0]||"";if(!wizd.manual.arch)wizd.manual.record="none"}
  // Находкам с хранилищем прежнего сервера — первое доступное новому, как при подстановке по умолчанию; строки плана не трогаем
  (wizd.devResults||[]).forEach(r=>{
    // Находка встанет на свой сервер (сервер поиска или тот, что её нашёл) — сверяем с его хранилищами
    const own=typeof devFoundServer==="function"?devFoundServer(r):undefined;
    const okIds=own&&own!==wizd.planServer?devArchIdsFor(own):ids;
    if(r.planned||r.added||!r.arch||okIds.includes(r.arch))return;
    r.arch=okIds[0]||"";if(!r.arch)r.record="none";
  });
}
function planSetServer(id){
  if(addPlan.applying)return;
  wizd.planServer=id;planSyncServer();
  planRepaint();
}
function planServerBarHtml(){
  const list=planServerList(),cur=planServerId();
  const nm=s=>escHtml(locName(s))+(s.online===false?` (${i18n("нет связи")})`:"");
  let ctl;
  if(!list.length)ctl=`<span class="sub">${i18n("В домене нет серверов")}</span>`;
  else if(list.length===1)ctl=`<span class="plan-srv-one">${nm(list[0])}</span>`;
  else ctl=`<select id="planSrv" ${onEv("change",["planSetServer",onEv.value])}>${list.map(s=>`<option value="${s.id}" ${s.id===cur?"selected":""} ${s.online===false?"disabled":""}>${nm(s)}</option>`).join("")}</select>`;
  return`<div class="plan-srv"><label for="planSrv">${i18n("Сервер")}:</label>${ctl}<span class="sub">${i18n("Действует на строки, которые вы добавите потом")}</span></div>`;
}
function planAllowedArchives(sid,did){return[...serverArchives(sid),...domainArchives(did)].filter(archMainOk)}
// Сервер, к которому привязано хранилище; у сетевого хранилища домена его нет
function planArchServer(archId){return(archId&&archById(archId)?.server)||null}
// Архив строки должен быть доступен её серверу: иначе первый из доступных, иначе пусто — и строка об этом скажет
function planFixArch(row){
  const r=row.r,ok=planAllowedArchives(row.serverId,row.domainId);
  if(r.arch&&!ok.some(a=>a.id===r.arch)){
    row.archWas=archById(r.arch)?.name||"";
    r.arch=ok[0]?.id||"";if(!r.arch)r.record="none";
  }
}
// Адрес правят только в строках, набранных руками или из файла: найденное в сети отвечает по своему адресу
function planShowsAddr(source){return source==="manual"||source==="csv"}
// Пробел A36: у строки из формы с моделью без адреса (виртуальная камера) адреса нет: ни поля, ни ошибки, ни повтора, ни правки
function planNoAddr(row){return(row.source==="manual"||row.source==="csv")&&modelNoAddr(row.r)}
// Пробел A37: у вида acfa есть свойство serverId (сервер, на котором работает модуль СКУД); у системы без него объект СКУД на сервер не ставят
function acfaServerOn(){return!!KINDS.get("acfa")?.schema?.properties?.serverId}
// Находка вкладки «В сети» встаёт на сервер поиска; поиск на всех серверах — на сервер, который её видит
function devFoundServer(r){
  if(!wizd||wizd.deviceTab!=="search"||wizd.lanOwner)return undefined;
  const list=planServerList(),sid=wizd.searchServer||r.seenBy;
  return sid&&list.some(x=>x.id===sid)?sid:undefined;
}
// Хранилище находки по умолчанию — из тех, что доступны серверу, на который она встанет
function devFoundArch(r){
  const sid=devFoundServer(r);
  if(!sid)return wizd.defaultArch||wizArchList()[0]?.id||"";
  // Как в index.html: первое хранилище сервера, затем хранилища домена; выбранное человеком по умолчанию — если серверу оно доступно
  const ok=devArchIdsFor(sid);
  return wizd.defaultArch&&ok.includes(wizd.defaultArch)?wizd.defaultArch:(ok[0]||"");
}
// Хранилища сервера sid для находки: список мастера (wizArchList), только те, куда камера пишет сама (archMainOk;
// хранилище инцидентов с admits: false — нет)
function devArchIdsFor(sid){
  const keep=wizd.server;wizd.server=sid;
  try{return wizArchList().map(a=>a.id)}finally{wizd.server=keep}
}
function planPush(source,r0,x={}){
  if(addPlan.applying){toast(i18n("Идёт применение плана"));return null}
  const did0=x.domainId||wizd.foundDomain||wizd.domain;
  // Привязку архива к серверу уважаем вне ящика; в ящике сервер выбран в строке «Сервер»
  const bound=(wizd.foundDomain||wizd.lanOwner)?planArchServer(r0.arch):null,list=planServerList(did0);
  // Архив привязан к серверу — устройство встанет на него: молча подменять архив незачем
  const sid=x.serverId||(bound&&list.some(s=>s.id===bound)?bound:null)||planServerId();
  if(!sid){toast(i18n("В домене нет сервера для добавления"));return null}
  const did=x.domainId||SERVER_DOMAIN[sid]||wizd.domain;
  wizardFolder();
  const r={...r0};delete r.planned;delete r.errors;delete r.warns;
  if(r.vendor)r.vendor=vendorNorm(r.vendor);   // производитель любого источника — по написанию из списка драйверов
  // У производителя RTSP адрес — только поток: IP и порта в строке нет, значит, и в запросе им быть незачем
  if(planShowsAddr(source)&&(r.type||"camera")==="camera"&&isRtspVendor(r.vendor)){r.ip="";r.port=80}
  r.streamsMode=planStreamsDefault(source,r);
  const folder=x.folderId!==undefined?x.folderId:(!wizd.noFolder&&wizd.folder&&folderDomain(wizd.folder)===did?wizd.folder:null);
  const row={pid:"pl"+(++planSeq),source,r,serverId:sid,domainId:did,folderId:folder,state:"plan",src:x.src||null,candidateId:x.candidateId||null};
  planFixArch(row);
  addPlan.rows.push(row);planTouch();addPlan.added=[];
  if(row.src)row.src.planned=row.pid;
  planHeadSync();
  return row;
}
// Строки списков сети, чей кандидат уже в плане, получают пометку «В плане»: окно закрывали и открывали заново, поиск перечитывали.
// Узнаём по кандидату, а не по адресу: у двух кандидатов может быть один адрес
function planRemark(){
  if(!addPlan.rows.length)return;
  const by=new Map(addPlan.rows.filter(x=>x.candidateId).map(x=>[x.candidateId,x]));
  [wizd?.devResults,lan.net,...Object.values(found)].forEach(l=>(l||[]).forEach(x=>{
    if(x.planned||x.added)return;
    const row=by.get(x.id);
    if(row){x.planned=row.pid;if(!row.src)row.src=x}
  }));
  // Строку файла узнаём по адресу: кандидата у неё нет, а отправить тот же адрес второй раз план всё равно не даст
  if(wizd?.csvRows?.length){
    const did=SERVER_DOMAIN[planServerId()]||wizd.domain;
    wizd.csvRows.forEach(x=>{
      if(x.planned||x.added||x.skipImport||x.errors.length)return;
      const row=planFindByAddr(x,did,planServerId());
      if(row){x.planned=row.pid;wizd.csvSel.delete(x.id)}
    });
  }
}
function planUnmark(pid){
  [wizd?.devResults,wizd?.csvRows,lan.net,...Object.values(found)].forEach(l=>(l||[]).forEach(x=>{if(x.planned===pid)delete x.planned}));
}
function planAddFound(list,source="found"){
  if(addPlan.applying){toast(i18n("Идёт применение плана"));return}
  list=list||selectedDeviceResults();
  if(!list.length){toast("Выберите устройства");return}
  let n=0,dup=0;
  list.forEach(r=>{
    if(r.planned||r.added)return;
    applyFoundAuth(r);
    if(addPlan.rows.some(x=>x.candidateId===r.id)){dup++;return}
    const row=planPush(source,r,{src:r,candidateId:r.id,serverId:devFoundServer(r)});
    if(row){row.devMode=devFoundMode();n++}
    wizd.devSelected.delete(r.id);
  });
  planDone(n,dup);
}
function planAddOne(id){
  const r=wizd.devResults.find(x=>x.id===id);
  if(!r||r.added||r.planned||r.status==="bad")return;
  planAddFound([r]);
}
// Левая часть (список, форма, строки таблицы) и панель плана после любой правки плана
function planRepaint(){
  planHeadSync();
  if(wizd&&wizd.mode==="device-add"){
    if(wizd.lanOwner){if(app==="hw")gear()}
    else if(planInDrawer()||document.getElementById("foundPanel"))renderDeviceWizard();
    else if(app==="hw"&&sel&&find(sel)?.n?.type==="founddev")gear();
  }
  planRender();
}
function planAddedText(n){return`${i18n("Добавлено в план")}: ${n} (${i18n("всего")} ${addPlan.rows.length+addPlan.links.length})`}
function planDone(n,dup){
  const parts=[];
  if(n)parts.push(planAddedText(n));
  if(dup)parts.push(`${i18n("Уже в плане")}: ${dup}`);
  if(parts.length)toast(parts.join("; "));
  planRepaint();
}
function planAddManual(){
  if(addPlan.applying){toast(i18n("Идёт применение плана"));return}
  const m=wizd.manual;
  if(wizd.devMode==="template"&&!wizd.templateId){toast("Выбрать камеру-источник профиля");return}
  const rtsp=manualIsRtsp(m);
  const chN=rtspChannelsOf(m);
  if(rtsp&&chN<2&&!String(m.rtsp||"").trim()){toast(i18n("Укажите адрес RTSP"));return}
  // Несколько адресов через «;» (пробел AX1): первый — адрес камеры, остальные — потоки камеры со своим адресом
  const urls=rtsp&&chN<2&&cvSrvOk("rtspUrl")?rtspUrlsSplit(m.rtsp):[];
  if(urls.length>RTSP_URLS_MAX){toast(i18n("Ввести не больше трёх адресов RTSP через «;»"));document.getElementById("devManIp")?.focus();return}
  const gbtErr=gbtBlock(m);
  if(gbtErr){toast(i18n(gbtErr));document.getElementById("devManIp")?.focus();return}
  const fe=manualFieldErrors(m,true),feKey=["ip","ipTo","port",...GEO_KEYS].find(k=>fe[k]);
  if(feKey){manualShowAll(true);manualCheckPaint();toast(fe[feKey]);document.getElementById({ip:"devManIp",ipTo:"devManIpTo",port:"devManPort",lat:"devManLat",lon:"devManLon",azimuth:"devManAz"}[feKey])?.focus();return}
  const acfa=handOf(m,"acfa"),noAddr=modelNoAddr(m);
  if(modelInputsOn(m)&&inputsErr(m)){toast(inputsErr(m));document.getElementById("devManInputs")?.focus();return}
  // Пробел A36: у модели без адреса (виртуальная камера) адрес не просят и в строку не кладут
  if(m.type==="camera"&&!rtsp&&!noAddr&&!m.ip){toast(i18n("Укажите IP-адрес"));return}
  if(m.type==="camera"&&!rtsp&&(!m.vendor||!m.model)){toast(i18n("Заполните производителя и модель"));return}
  if(acfa&&(!m.vendor||!m.model)){toast(i18n("Заполните производителя и модель"));return}
  if(m.type!=="camera"&&!acfa&&(!m.ip||!m.vendor||!m.model)){toast(i18n("Заполните IP, производителя и модель"));return}
  // Уходит только адрес, который виден в форме: набранный раньше другой адрес в строку не попадает
  const addrNorm=!rtsp&&!manualIsGbt(m)&&!handOf(m,"eventsrc")&&!modelAddr(m);
  const r={...m,ip:rtsp||acfa||noAddr?"":addrNorm?manualNormIp(m.ip):m.ip,port:rtsp||acfa||noAddr?80:manualNormPort(m.port),rtsp:rtsp?(urls[0]||m.rtsp):"",rtspUrl:rtsp?(urls[0]||m.rtsp):"",rtspMore:urls.slice(1),channels:chN,chUrls:chN>1?{...(m.chUrls||{})}:{},kp:{...(m.kp||{})},status:"ok",...(manualIsGbt(m)?{user:"",pass:""}:{})};
  const sid=planServerId();
  if(manualIsRange(m)){planAddManualRange(m,r,sid);return}
  if(planAddrKey(r,"")!=="|:80"&&planFindByAddr(r,SERVER_DOMAIN[sid]||wizd.domain,sid)){planDone(0,1);return}
  const row=planPush("manual",r);
  if(!row)return;
  // Профиль, под которым набрали строку, остаётся за ней, что бы потом ни выбрали в окне
  row.devMode=wizd.devMode||"current";row.templateId=wizd.templateId||"";
  // Следующую камеру вводят с теми же производителем, учётными данными и архивом
  Object.assign(m,{ip:"",name:"",short:"",identifier:"",rtsp:"",chUrls:{}});
  wizd.manualAddedId=null;wizd.manualShow=new Set();wizd.manualStrict=false;
  planDone(1,0);
  document.getElementById("devManIp")?.focus();
}
// Диапазон: строка плана на каждый адрес с общими полями формы; адрес, который уже в плане, консоль пропускает
function planAddManualRange(m,r,sid){
  const ips=manualRangeIps(m);
  if(!ips){toast(i18n("Ввести первый и последний IP-адрес"));document.getElementById("devManIpTo")?.focus();return}
  const did=SERVER_DOMAIN[sid]||wizd.domain;
  let n=0,dup=0;
  for(const ip of ips){
    const ri={...r,ip,identifier:"",ipMode:"one",ipTo:""};
    if(planFindByAddr(ri,did)){dup++;continue}
    const row=planPush("manual",ri);
    // Строку не взяли (нет сервера, идёт применение): planPush уже сказал почему; набранный диапазон остаётся в форме
    if(!row){if(n)planDone(n,dup);return}
    row.devMode=wizd.devMode||"current";row.templateId=wizd.templateId||"";
    n++;
  }
  // Поля очищаем, только если что-то легло в план: диапазон целиком из повторов остаётся в форме
  if(n){Object.assign(m,{ip:"",ipTo:"",name:"",short:"",identifier:""});wizd.manualAddedId=null;wizd.manualShow=new Set();wizd.manualStrict=false}
  planDone(n,dup);
  document.getElementById("devManIp")?.focus();
}
function planAddCsv(){
  if(addPlan.applying){toast(i18n("Идёт применение плана"));return}
  const picked=csvPickedRows();
  if(!picked.length){toast(i18n("Отметить строки в списке"));return}
  const did=SERVER_DOMAIN[planServerId()]||wizd.domain;
  let n=0,dup=0;
  picked.forEach(r0=>{
    if(!modelNoAddr(r0)&&planFindByAddr(r0,did,planServerId())){wizd.csvSel.delete(r0.id);dup++;return}
    if(planPush("csv",r0,{src:r0})){wizd.csvSel.delete(r0.id);n++}
  });
  if(!csvPickedRows().length)wizd.csvSelOnly=false;
  planDone(n,dup);
}
// Строка таблицы «Устройства»: объект, на котором стоим, подсказывает сервер, папку и архив
function planFromLan(key){
  const n=find(lan.owner)?.n,src=lanNetRow(key);
  if(!n||!src||src.planned||src.added)return false;
  lanPrefill(n,src);
  if(addPlan.rows.some(x=>x.candidateId===src.id)){toast(i18n("Уже в плане"));return false}
  const did=lanDomainOf(n),list=planServerList(did),bound=planArchServer(src.arch);
  // Сервер — тот, на котором стоим; иначе тот, к которому привязано выбранное хранилище; иначе первый, что отвечает
  const sid=handOf(n,"server")?n.id:(bound&&list.some(s=>s.id===bound)?bound:planDefaultServer(list,n));
  return!!planPush("lan",src,{serverId:sid,domainId:did,folderId:lanIsFolder(n)?n.id:(src.group||null),src,candidateId:src.id});
}
function planFromLanOne(key){if(planFromLan(key))planDone(1,0)}
function planRemove(pid){
  if(addPlan.applying)return;
  const row=planByPid(pid);if(!row)return;
  const i=addPlan.rows.indexOf(row);
  addPlan.rows=addPlan.rows.filter(x=>x!==row);planTouch();
  planUnmark(pid);if(row.src)delete row.src.planned;
  planRepaint();
  const next=addPlan.rows[Math.min(i,addPlan.rows.length-1)];
  (next&&document.querySelector(`.plan-row[data-pid="${next.pid}"] .plan-row-main`)||document.querySelector("#planApplyBtn:not(:disabled)")||document.querySelector(".plan-tab.on")||document.getElementById("wb"))?.focus();
}
function planClear(){
  if(addPlan.applying||!addPlan.rows.length&&!addPlan.links.length)return;
  const snap=addPlan.rows.slice(),links=addPlan.links.slice();
  snap.forEach(x=>{planUnmark(x.pid);if(x.src)delete x.src.planned});
  addPlan.rows=[];addPlan.links=[];planTouch();
  toastAction("planclear",`${i18n("План очищен")}: ${snap.length+links.length}`,i18n("Вернуть"),()=>{
    if(addPlan.applying)return;
    addPlan.links=links.filter(x=>!faLinked(x.id,x.folderId)&&!folderById(x.folderId)?.items.includes(x.id)).concat(addPlan.links);
    // Пока плана не было, строку могли добавить заново или уже добавить в систему: такую не возвращаем
    const back=snap.filter(x=>!(x.src&&x.src.added)
      &&!(x.candidateId&&addPlan.rows.some(y=>y.candidateId===x.candidateId))
      &&!(x.src&&addPlan.rows.some(y=>y.src===x.src))
      &&!((x.source==="manual"||x.source==="csv")&&planFindByAddr(x.r,x.domainId,x.serverId)));
    addPlan.rows=back.concat(addPlan.rows);planTouch();
    back.forEach(x=>{if(x.src){x.src.planned=x.pid;wizd?.csvSel?.delete(x.src.id)}});
    planRemark();
    if(back.length<snap.length)toast(`${i18n("Не возвращено")}: ${snap.length-back.length}`);
    planRepaint();
  },8000);
  planRepaint();
}
function planToggle(pid){const row=planByPid(pid);if(row){row.open=!row.open;planRender()}}
function planEdit(pid,key,value){
  const row=planByPid(pid);if(!row||addPlan.applying)return;
  planSetField(row,key,value);
  if(key==="channels"||key==="model"&&isRtspVendor(row.r.vendor)&&rtspModelChannels(value)){planChannelsSync(row);return}
  if(key==="arch"||key==="record"||key==="vendor"||key==="model"){planRender();return}
  planSyncRow(row);
}
// Правка одного поля строки без перерисовки: её зовут и поле строки, и групповая правка отмеченных
function planSetField(row,key,value){
  if(key==="vendor")value=vendorNorm(value);
  const was=row.r[key];
  row.r[key]=value;
  if(key==="port")row.r.portTyped=true;
  // Другая модель — другая ветка схемы: поля модели сбрасываются, порт берёт умолчание ветки, если его не правили
  if((key==="vendor"||key==="model")&&value!==was&&planShowsAddr(row.source)&&(row.r.type||"camera")==="camera"){row.r.kp={};modelPortSync(row.r)}
  if(key==="vendor"){
    // Адрес следует за производителем, модель другого производителя теряет смысл
    if(planShowsAddr(row.source)&&(row.r.type||"camera")==="camera"){
      if(isRtspVendor(value)){row.r.ip="";row.r.port=80}
      else if(isRtspVendor(was)){row.r.rtspUrl="";row.r.rtsp=""}
      // GB/T: порт — SIP-порт 5060; уход с GB/T возвращает 80, если порт не меняли
      if(isGbtVendor(value)&&!isGbtVendor(was)&&(!+row.r.port||+row.r.port===80))row.r.port=GBT_PORT;
      else if(isGbtVendor(was)&&!isGbtVendor(value)&&+row.r.port===GBT_PORT)row.r.port=80;
    }
    if(value!==was&&catalogModels(rowKind(row.r),value).length&&!catalogModels(rowKind(row.r),value).includes(row.r.model)){
      row.r.model=catalogModels(rowKind(row.r),value)[0];
      // Модель заменена — другая ветка схемы: порт берёт её умолчание
      if(planShowsAddr(row.source)&&(row.r.type||"camera")==="camera")modelPortSync(row.r);
    }
  }
  if(key==="arch"){if(!value)row.r.record="none";row.archWas=null}
  if(key==="rtspUrl"){
    // Адреса через «;» и в строке плана: первый — адрес камеры, остальные — потоки (пробел AX1)
    const urls=rtspUrlsSplit(value);
    if(urls.length>1&&rtspChannelsOf(row.r)<2&&cvSrvOk("rtspUrl")){row.r.rtspUrl=urls[0];row.r.rtspMore=urls.slice(1,RTSP_URLS_MAX)}
    else row.r.rtspMore=[];
    row.r.rtsp=row.r.rtspUrl;
  }
  if(key==="vendor"&&!isRtspVendor(value))row.r.rtspMore=[];
  if(key==="channels"||key==="model"&&isRtspVendor(row.r.vendor)&&rtspModelChannels(value)){
    const n=key==="channels"?Math.max(1,Math.min(RTSP_CH_MAX,parseInt(value,10)||1)):rtspModelChannels(value);
    row.r.channels=n;
    if(n>1)row.r.rtspMore=[];
    if(isRtspVendor(row.r.vendor)){if(n>1)row.r.model=rtspChannelModel(n);else if(key==="channels"&&rtspModelChannels(row.r.model))row.r.model=""}
  }
  if(key==="arch")row.archSkip=null;
  if(key==="group")row.groupSkip=null;
  if(row.state==="fail")row.code=null;   // правка снимает прежнюю причину отказа
  planTouch();
}
// Поле правят на ходу: перерисовываем только то, что от него зависит, а не поле под курсором
// Число каналов меняет подпись строки, модель, подпись и подсказку адреса и итог записи.
// Консоль правит эти места на месте: перерисовка всей панели увела бы курсор из поля и съела бы нажатие на кнопку
function planChannelsSync(row){
  const el=document.querySelector(`.plan-row[data-pid="${row.pid}"]`);
  const chN=planRowChannels(row);
  if(el){
    const mo=el.querySelector('[data-pf="model"]');if(mo&&mo.value!==(row.r.model||""))mo.value=row.r.model||"";
    const ch=el.querySelector('[data-pf="channels"]');if(ch&&document.activeElement!==ch&&ch.value!==String(row.r.channels||1))ch.value=row.r.channels||1;
    const url=el.querySelector('[data-pf="rtspUrl"]');
    if(url){
      url.placeholder=chN>1?"rtsp://адрес:554/ch{канал}":"rtsp://адрес:554/поток";
      const lb=url.closest(".dev-field")?.querySelector("label");
      if(lb)lb.textContent=chN>1?i18n("Шаблон адреса RTSP"):"RTSP";
    }
  }
  const sum=document.querySelector("[data-plan-rec-sum]");
  if(sum)sum.outerHTML=planRecSumHtml(addPlan.rows)||`<div class="plan-rec-sum" data-plan-rec-sum hidden></div>`;
  planSyncRow(row);
}
function planInputsBad(row){return row.source==="manual"&&modelInputsOn(row.r)&&!!inputsErr(row.r)}
function planSyncRow(row){
  const el=document.querySelector(`.plan-row[data-pid="${row.pid}"]`);
  if(el){
    const fi=el.querySelector('[data-pf="inputs"]');
    if(fi){const b=planInputsBad(row);fi.classList.toggle("dev-bad",b);fi.setAttribute("aria-invalid",String(b))}
    const hd=el.querySelector(".plan-row-hd");if(hd)hd.innerHTML=planRowHeadHtml(row);
    const is=el.querySelector(".plan-issues");if(is)is.innerHTML=planIssuesHtml(row);
  }
  if(planInDrawer())renderDeviceWizardFooter();
}
let planIdTaken=function(id){
  return identifierTaken({devices:devicePool},id)||configuredDevices().some(n=>deviceIdentifierValue(n)===id);
};
function planIdTakenSet(f){return planIdTaken=f}
// Камеры лежат в devicePool: адрес, набранный руками или из файла, сверяем и с ними. В другом домене тот же адрес — другая сеть
function planAddrInPool(row){
  if(row.source==="found"||row.source==="lan"||planNoAddr(row))return false;
  const r=row.r;
  const own=modelAddr(r)?row.serverId:null;
  return devicePool.some(n=>n.ip===r.ip&&+(n.port||80)===+(r.port||80)&&nodeDomainId(n)===row.domainId&&(!own||path(n.id).some(x=>x.id===own)));
}
function planConnError(row){
  const r=row.r;
  if(row.source==="found"||row.source==="lan"){
    if(!r.ip)return"Укажите IP-адрес";
    if(!r.port)return"Укажите порт";
    if(r.status==="bad"||!r.vendor||!r.model)return"Указать производителя и модель";
    return"";
  }
  if((r.type||"camera")==="camera"&&(r.rtspUrl||r.rtsp))return"";
  // Регистратор без шаблона проходит: адрес каждого канала указывают в полях каналов или позже, в карточке камеры
  if(planRowChannels(row)>1&&isRtspVendor(r.vendor))return"";
  if((r.type||"camera")==="camera"&&isRtspVendor(r.vendor))return"Укажите адрес RTSP";
  // GB/T28181: строка адреса и SIP-сервер — те же проверки, что в форме «По адресу»; модель — как у всех
  if((r.type||"camera")==="camera"&&isGbtVendor(r.vendor)){
    const issue=gbtIssue(r.ip,r.port,row.serverId,row.state==="fail"?null:row.pid);if(issue)return issue;
    if(!r.model)return"Указать производителя и модель";
    return"";
  }
  // Из прототипа 90 (объединён с 89): у ACFA адреса нет; адрес и порт строки из формы — те же проверки, что в самой форме
  if(r.type==="acfa"&&row.source==="manual")return r.vendor&&r.model?"":"Указать производителя и модель";
  if(planNoAddr(row))return r.vendor&&r.model?"":"Указать производителя и модель";
  if(!r.ip)return"Укажите IP-адрес";
  if(row.source==="manual"){const fe=manualFieldErrors({...r,ipMode:"one"},true);const e=fe.ip||fe.port;if(e)return e}
  if(!r.vendor||!r.model)return"Указать производителя и модель";
  return"";
}
// ── Адреса RTSP потоков (пробел AX1, профиль vms.stream/1 1.3) ──
// В Axxon One поле адреса RTSP принимает до трёх адресов через «;»: основной поток и дополнительные. Консоль делит строку:
// первый адрес — rtspUrl камеры, остальные — rtspUrl потоков камеры. Сервер потоки по адресам сам не создаёт: консоль после
// добавления камеры правит её второй поток (если он есть и адреса у него нет) и создаёт недостающие (POST /units)
const RTSP_URLS_MAX=3;
function rtspUrlsSplit(v){return String(v||"").split(";").map(x=>x.trim()).filter(Boolean)}
function rtspUrlsHintHtml(v){
  const n=rtspUrlsSplit(v).length;
  if(n>RTSP_URLS_MAX)return`<span class="rtsp-urls-bad">${i18n("Адресов")}: ${n}. ${i18n("Ввести не больше трёх адресов RTSP через «;»")}.</span>`;
  if(n>1)return`${i18n("Консоль добавит камеру с потоками")}: ${n}. ${i18n("Первый адрес — основной поток.")}`;
  return i18n("Для дополнительных потоков ввести их адреса через «;», всего до трёх адресов.");
}
function planRtspStreams(rows,done){
  const jobs=[];
  done.forEach(d=>{
    const more=rows[d.index]?.r?.rtspMore||[],u=d.units.find(x=>hasStreams(x.kind));
    if(!more.length||!u)return;
    const have=find(u.uid)?.n?.streams||[];
    jobs.push(more.reduce((p,url,k)=>p.then(()=>{
      const s=have[k+1];
      if(s?.uid&&!s.rtspUrl)return API.patch(`/units/${s.uid}`,{properties:{rtspUrl:url}},hwVer.get(s.uid)).then(x=>{if(x?.version!=null)hwVer.set(s.uid,x.version)});
      return unitsCreate([{kind:kindToCreate("stream",u.kind),parentId:u.uid,name:`${i18n("Поток")} ${k+2}`,properties:{rtspUrl:url}}]);
    }),Promise.resolve()).then(()=>hwStreamsRead(u.uid)));
  });
  if(!jobs.length)return;
  Promise.all(jobs).then(()=>{mainSeen.html=null;paint()}).catch(e=>toast(`${i18n("Консоль не добавила потоки RTSP")}: ${problemText(e)}`));
}
// Камера ли строка: у регистратора из файла архива нет
function planIsRtsp(r){return!!(r.rtspUrl||r.rtsp)||((r.type||"camera")==="camera"&&isRtspVendor(r.vendor))}
// Сколько каналов у строки плана: у строки формы — поле «Каналы», у строки файла — модель N_channel_device
function planRowChannels(row){return row.source==="csv"?(inferCsvDeviceKind(row.r).channels||1):rtspChannelsOf(row.r)}
// Геопозиция есть у камеры и регистратора; у ACFA, источника событий и устройства с хранилищем её нет
function planHasGeo(row){return(row.r.type||"camera")==="camera"&&geoKindOk(row.r.type)}
function planIsCam(row){return(row.r.type||"camera")==="camera"&&!(row.source==="csv"&&handOf(inferCsvDeviceKind(row.r),"ipsrv"))}
// Сервер, который уйдёт в запросе: у источника событий — выбранный в форме (или «выберет система»), у СКУД — как у камеры (пробел A37)
function planRowServer(row){
  const r=row.r;
  if(row.source==="manual"&&handOf(r,"acfa")&&!acfaServerOn())return null;   // у системы без serverId у объекта СКУД сервера нет
  if(row.source==="manual"&&handOf(r,"eventsrc"))return r.server||null;
  return row.serverId;
}
// Что мешает строке (err: она не применится) и что с ней будет, если применить (warn)
function planRowIssues(row){
  const r=row.r,out=[],err=t=>out.push({err:true,text:i18n(t)}),warn=t=>out.push({err:false,text:i18n(t)});
  const conn=planConnError(row);if(conn)err(conn);
  // Производитель решает, какой драйвер возьмёт устройство: не из списка — поправить здесь же, в строке
  const typed=planIsCam(row)&&!planIsRtsp(r);
  const keys=catalogVendors(rowKind(r)).length;
  if(!conn&&typed&&keys&&!catalogHas(rowKind(r),r.vendor))err("Этого производителя нет в списке драйверов. Выбрать производителя из списка");
  const sid=planRowServer(row);
  if(sid){const s=find(sid)?.n;if(!s)err("Сервер не найден");else if(s.online===false)err("Сервер не отвечает")}
  else if(handOf(r,"acfa")&&acfaServerOn())err("Выбрать сервер, на котором работает модуль СКУД")   // Пробел A37: сервер объекта СКУД обязателен
  // Число входов вне границ схемы: без него строка создала бы камеру, а не IP-сервер с входами
  if(planInputsBad(row))out.push({err:true,text:inputsErr(r)});
  if(planHasGeo(row)){const g=geoRowErr(r);if(g)err(g)}
  if(planIsCam(row)&&recShowsSched(r)&&!schOk(r.recordScheduleId))err("Выбрать расписание записи");
  const id=isAutoIdentifier(r.identifier)?"":String(r.identifier).trim();
  if(id){
    if(addPlan.rows.some(x=>x!==row&&!isAutoIdentifier(x.r.identifier)&&String(x.r.identifier).trim()===id))err(`ID «${id}» ${i18n("указан в плане несколько раз")}`);
    else if(planIdTaken(id))err(`ID «${id}» ${i18n("уже используется")}`);
  }
  if(r.ip&&!planNoAddr(row)){
    if(addressDeviceDuplicate(r,row.serverId)||planAddrInPool(row))err("Устройство с таким адресом уже есть");
    const k=planAddrKey(r,row.domainId,row.serverId),me=addPlan.rows.indexOf(row);
    if(addPlan.rows.some((x,i)=>i<me&&planAddrKey(x.r,x.domainId,x.serverId)===k))err("Этот адрес уже есть в плане выше");
  }
  const fid=r.group||row.folderId;
  if(fid&&folderDomain(fid)!==row.domainId)err("Папка в другом домене");
  if(!out.some(x=>x.err)){
    if(missingDeviceCredentials(r)){
      const noUser=!r.user||r.user==="Авто",noPass=!r.pass;
      warn(`${i18n(noUser&&noPass?"Нет логина и пароля":noPass?"Нет пароля":"Нет логина")} — ${i18n("добавится выключенным")}`);
    }
    if(typed&&keys&&catalogModels(rowKind(r),r.vendor).length&&!catalogModels(rowKind(r),r.vendor).includes(r.model))warn("Модели нет в справочнике. Проверить, что драйвер поддерживает эту модель");
    if(planIsCam(row)&&!r.arch)warn("Без архива. Запись не будет работать");
    if(row.archSkip)warn(`${i18n("Архив")} «${row.archSkip}» ${i18n("недоступен серверу этой строки.")} ${i18n(r.arch?"Строка оставила прежний архив":"Архив строки не задан")}`);
    if(row.groupSkip)warn(`${i18n("Папка")} «${row.groupSkip}» ${i18n("находится в другом домене. Строка оставила прежнюю папку")}`);
    if(row.archWas)warn(`${i18n("Архив")} «${row.archWas}» ${i18n("недоступен выбранному серверу")} — ${r.arch?i18n("выбран другой"):i18n("архив не задан")}`);
  }
  return out;
}
function planFailIssue(row){
  return row.state==="fail"&&row.code?{err:true,text:problemText(row.code)+(row.field?` (${row.field})`:"")}:null;
}
function planOkRows(){return addPlan.rows.filter(x=>x.state==="plan"&&!planRowIssues(x).some(i=>i.err))}
function planFailRows(){return addPlan.rows.filter(x=>x.state==="fail")}
// Узел для POST /devices строится в момент применения: правки в плане учтены, номера «Авто» у строк файла — по порядку
function planNode(row,ctx){
  const r=row.r,s={id:row.serverId,type:"server",devices:devicePool};
  const off=missingDeviceCredentials(r);
  if(row.source==="manual")return manualNode(r,s,off,{devMode:row.devMode||"current",templateId:row.templateId||""});
  if(row.source==="csv"){
    let r1=r;
    if(isAutoIdentifier(r.identifier)){
      while(ctx.used.has(String(ctx.next)))ctx.next++;
      r1={...r,identifier:String(ctx.next)};
    }
    return csvDeviceNode(r1,s,off,row.devMode||"current");
  }
  return deviceNodeFromData(r,s,{configMode:row.devMode||"current",disabled:off});
}
function planPlural(n,forms){return i18n(plural(n,forms))}
// Повтор неудачных — то же, что применение: то же предупреждение, то же окно
function planApply(retry){
  if(addPlan.applying)return;
  retry=retry===true;
  const pool=retry?planFailRows():addPlan.rows.filter(x=>x.state==="plan");
  const rows=pool.filter(x=>!planRowIssues(x).some(i=>i.err));
  const bad=pool.filter(x=>planRowIssues(x).some(i=>i.err));
  const go=()=>{if(!retry&&addPlan.links.length)planLinksApply().catch(e=>toast(problemText(e)));planSend(rows,retry)};
  if(!rows.length){if(retry)toast(i18n("Исправьте ошибки в строках"));else go();return}
  // Модель с общим драйвером (F26): окно открывается и из-за неё, и называет число таких строк
  const generic=rows.filter(x=>modelWarnText(x.r)).length;
  const warned=rows.filter(x=>planRowIssues(x).some(i=>!i.err)||modelWarnText(x.r));
  if(!warned.length&&!bad.length){go();return}
  const per=new Map();rows.forEach(x=>{const k=planRowServer(x)||"";per.set(k,(per.get(k)||0)+1)});
  const where=[...per].map(([sid,k])=>`${sid?locName(find(sid)?.n||{name:"—"}):i18n("сервер выберет система")} — ${k}`).join(", ");
  const off=rows.filter(x=>missingDeviceCredentials(x.r)).length,noArch=rows.filter(x=>planIsCam(x)&&!x.r.arch).length;
  // Строки с ошибками остаются в плане: окно называет, сколько их и по какой причине
  const why=new Map();bad.forEach(x=>planRowIssues(x).filter(i=>i.err).slice(0,1).forEach(i=>{const t=i.text.replace(/\s*«[^»]*»/g,"");why.set(t,(why.get(t)||0)+1)}));   // «ID «cam_1» уже используется» → вид ошибки без ID
  const skip=bad.length?` ${escHtml(i18n("Консоль пропустит строки с ошибками"))}: ${bad.length}. ${escHtml(i18n("Они останутся в плане."))}${[...why].map(([t,k])=>`<br>• ${escHtml(t)} — ${k}`).join("")}`:"";
  const msg=escHtml(`${i18n("Консоль добавит")} ${rows.length} ${planPlural(rows.length,"устройство|устройства|устройств")}: ${where}.`
    +(off?` ${i18n("Нет логина или пароля. Консоль добавит устройства выключенными")}: ${off}.`:"")+(noArch?` ${i18n("Без архива, запись не будет работать")}: ${noArch}.`:"")+(generic?` ${i18n("Устройства с общим драйвером")}: ${generic}. ${i18n("Сервер добавит их, только если они отвечают.")}`:""))+skip;
  askConfirm("Применить план",msg,"",`${i18n("Добавить")} ${rows.length}`,go,{html:true});
}
function planRetry(){planApply(true)}
function planSend(rows,retry){
  if(addPlan.applying||!rows.length)return;
  addPlan.bulk=null;addPlan.bulkClosing=false;   // во время применения групповую правку не открывают
  const sig=rows.map(x=>x.pid).join();
  // Повтор после обрыва связи идёт с тем же ключом: если запрос дошёл, второй раз ничего не создастся
  if(!addPlan.key||addPlan.keySig!==sig){addPlan.key=opKey();addPlan.keySig=sig}
  const key=addPlan.key;
  const ctx={next:+nextDeviceIdentifier({devices:devicePool})||1,used:new Set(rows.filter(x=>!isAutoIdentifier(x.r.identifier)).map(x=>String(x.r.identifier).trim()))};
  const items=rows.map(row=>{
    const node=planNode(row,ctx);
    if(isAutoIdentifier(row.r.identifier))ctx.next++;   // номер получит каждая строка с «Авто»: дальше строки файла считают от него
    const fid=row.r.group||row.folderId||null;
    return{node,domainId:row.domainId,parentId:row.parentId||null,folderId:row.source==="manual"&&node.type!=="camera"&&planRowChannels(row)<2?null:fid,candidateId:row.candidateId};
  });
  addPlan.applying=true;addPlan.added=[];addPlan.addedRules=[];
  planRender();
  devicesCreate(items,key).then(res=>{
    addPlan.applying=false;planTouch();
    const got=[];
    res.done.forEach(d=>{
      const row=rows[d.index],dev=d.devices[0];
      got.push({id:dev.id,name:dev.name||row.r.name||row.r.ip,ip:row.r.ip||row.r.rtspUrl||""});
      planMarkAdded(row,dev);
      open.add(row.serverId);
    });
    res.failed.forEach(f=>{const row=rows[f.index];if(row){row.state="fail";row.code=f.code;row.field=f.field||null}});
    const gone=new Set(res.done.map(d=>rows[d.index]));
    addPlan.rows=addPlan.rows.filter(x=>!gone.has(x));
    addPlan.added=got;
    // Правила записи по движению новых камер создал сервер (контракт 0.50.0, флаг autoRules=true): строка ответа их называет.
    // Без возможности autoRules (0.57.0) правило создаёт консоль после добавления (planRecRulesCreate)
    addPlan.addedRules=res.done.flatMap(d=>d.rules||[]).filter(x=>x.change==="created");
    if(!autoRulesOn())planRecRulesCreate(rows,res.done);
    planRtspStreams(rows,res.done);
    addPlan.last={done:(retry&&addPlan.last?addPlan.last.done:0)+res.done.length};
    treeMatchCache.clear();searchMatchCache.clear();
    toast(res.failed.length?`${i18n("Добавлено")} ${res.done.length} · ${i18n("не добавлено")} ${res.failed.length}`:`${i18n("Добавлено устройств")}: ${res.done.length}`);
    paint();planRepaint();
    if(rows.some(r=>(r.r?.type||"camera")==="camera"&&isGbtVendor(r.r?.vendor)))gbtPeersLoad();
  }).catch(e=>{
    addPlan.applying=false;
    // Ответ был — сервер отказал всему запросу: ключ больше не нужен, а причина видна на каждой строке.
    // Ответа не было (связь оборвалась): план не меняется, ключ остаётся — повтор безопасен
    if(e&&(e.status||e.problem)){
      planTouch();
      rows.forEach(row=>{row.state="fail";row.code=e.problem?.code||e.code||"UPSTREAM_UNAVAILABLE";row.field=e.problem?.field||null});
    }
    toast(problemText(e));
    planRepaint();
  });
}
// Исходная строка списка становится «добавлено», как после обычного добавления
function planMarkAdded(row,dev){
  const mark=x=>{x.added=true;x.addedId=dev.id;x.identifier=dev.identifier||x.identifier;delete x.planned};
  [wizd?.devResults,wizd?.csvRows,lan.net,...Object.values(found)].forEach(l=>(l||[]).forEach(x=>{if(x.planned===row.pid)mark(x)}));
  if(row.src&&row.src.planned===row.pid)mark(row.src);
  lan.net=lan.net.filter(x=>!(x.added&&x.addedId===dev.id));
}
function planGoAdded(id){goAddedDevice(id)}
function planDismissAdded(){addPlan.added=[];addPlan.addedRules=[];if(!planFailRows().length)addPlan.last=null;planRender()}
function planIssuesHtml(row){
  const f=planFailIssue(row);
  return[...(f?[f]:[]),...planRowIssues(row)].map(i=>`<div class="${i.err?"plan-err":"plan-warn"}">${escHtml(i.text)}</div>`).join("");
}
function planIssueHtml(row){
  const f=planFailIssue(row),first=f||planRowIssues(row)[0];
  if(addPlan.applying)return`<span class="plan-busy">${i18n("идёт…")}</span>`;
  if(!first)return`<span class="plan-ok">${i18n("Готово к добавлению")}</span>`;
  return`<span class="${first.err?"plan-err":"plan-warn"}">${escHtml(first.text)}</span>`;
}
// Название — имя или, пока имени нет, адрес; адрес не повторяется в подписи
function planRowTitle(row){
  const r=row.r,named=r.name&&!isDefaultDeviceName(r.name);
  const noAddr=planNoAddr(row),addr=r.ip&&!noAddr?`${r.ip}${r.port&&+r.port!==80?":"+r.port:""}`:"";
  const chN=planRowChannels(row);
  const model=[r.vendor,r.model].filter(Boolean).join(" ")+(chN>1?` · ${chN} ${i18n(plural(chN,"канал|канала|каналов"))}`:"");
  const more=r.rtspMore?.length?`${i18n("потоки")}: ${r.rtspMore.join(", ")}`:"";
  // Пробел A36: без имени и без адреса строку называет модель
  if(noAddr&&!named)return{title:model||"—",sub:more};
  return{title:named?r.name:(addr||r.rtspUrl||r.rtsp||"—"),sub:[...(named?[addr]:[]),model,more].filter(Boolean).join(" · ")};
}
function planRowHeadHtml(row){
  const f=planFailIssue(row),iss=planRowIssues(row),lock=addPlan.applying;
  const bad=f||iss.find(i=>i.err),warn=!bad&&iss.length;
  const {title,sub}=planRowTitle(row);
  const ic=lock?`<span class="dev-spin" aria-hidden="true"></span>`:bad?`<span class="plan-ic plan-err">${lu("triangle-alert")}</span>`:warn?`<span class="plan-ic plan-warn">${lu("triangle-alert")}</span>`:`<span class="plan-ic plan-ok">${lu("circle-check")}</span>`;
  const chk=addPlan.rows.length<2?"":`<input type="checkbox" class="plan-chk" data-fk="plan-chk-${row.pid}" aria-label="${escHtml(i18n("Отметить")+" "+title)}" ${addPlan.sel.has(row.pid)?"checked":""} ${lock?"disabled":""} ${onEv("change",["planPick",row.pid,onEv.checked])}>`;
  return`${chk}${ic}<button type="button" class="plan-row-main" data-fk="plan-main-${row.pid}" aria-expanded="${!!row.open}" ${onEv("click",["planToggle",row.pid])}><b>${escHtml(title)}</b>${sub?`<span class="sub">${escHtml(sub)}</span>`:""}<span class="plan-iss">${planIssueHtml(row)}</span></button>
    <button type="button" class="plan-x" data-fk="plan-x-${row.pid}" data-tip="${lock?i18n("Идёт применение плана"):i18n("Убрать")}" aria-label="${i18n("Убрать")}" ${lock?"disabled":""} ${onEv("click",["planRemove",row.pid])}>${lu("x",14)}</button>`;
}
function planRowHtml(row){
  const r=row.r,lock=addPlan.applying,dis=lock?"disabled":"";
  const rtsp=planIsRtsp(r),chN=planRowChannels(row);
  const who=planRowTitle(row).title,al=l=>escHtml(`${i18n(l)} · ${who}`);   // подпись поля называет и строку: полей «Название» в плане много
  const inp=(k,label,val,ph,bad)=>`<div class="dev-field"><label>${i18n(label)}</label><input class="dev-inline-input${bad?" dev-bad":""}" data-pf="${k}" aria-label="${al(label)}"${bad?' aria-invalid="true"':""} value="${escHtml(val??"")}" placeholder="${escHtml(ph||"")}" ${dis} ${onEv("input",["planEdit",row.pid,k,onEv.value])}></div>`;
  let body="";
  if(row.open){
    body=`<div class="plan-edit"><div class="plan-issues">${planIssuesHtml(row)}</div>
      ${row.source==="manual"&&handOf(r,"eventsrc")?`<div class="dev-field"><label>${i18n("Название")}</label><input class="dev-inline-input" aria-label="${al("Название")}" disabled placeholder="${escHtml(i18n("Авто"))}" data-tip="${escHtml(i18n(EVENTSRC_NAME_HINT))}"><p class="dev-id-note">${i18n(EVENTSRC_NAME_HINT)}</p></div>`:inp("name","Название",isDefaultDeviceName(r.name)?"":r.name,i18n("По умолчанию"))}
      <div class="plan-two"><div class="dev-field"><label>${i18n("Производитель")}</label>${comboVendorHtml(r.vendor,["planEdit",row.pid,"vendor"],{lock,pf:"vendor",aria:al("Производитель"),kind:rowKind(r)})}</div>
      <div class="dev-field"><label>${i18n("Модель")}</label><div class="inline-field">${comboModelHtml(r.vendor,r.model,["planEdit",row.pid,"model"],{lock,pf:"model",aria:al("Модель"),kind:rowKind(r)})}${modelWarnHtml(r)}</div></div></div>
      ${row.source==="manual"&&(rtsp||modelChannelsOn(r))?inp("channels","Каналы",r.channels||1,"1"):""}
      ${row.source==="manual"&&modelInputsOn(r)?inp("inputs","Число входов",inputsRaw(r),"4",planInputsBad(row)):""}
      ${planShowsAddr(row.source)?`${rtsp?inp("rtspUrl",chN>1?"Шаблон адреса RTSP":"RTSP",r.rtspUrl||r.rtsp,chN>1?"rtsp://адрес:554/ch{канал}":"rtsp://адрес:554/поток"):""}${planNoAddr(row)?"":!rtsp||r.ip?(()=>{const ma=modelAddr(r);return`<div class="plan-two">${inp("ip",ma?textOf(ma["x-label"]):"IP-адрес",r.ip,ma?.examples[0])}${modelHidden(r,"port")?"":inp("port","Порт",r.port)}</div>`})():""}`:""}
      ${(()=>{const bad=planIdBad(row);return`<div class="dev-field"><label class="${bad?"dev-id-bad-lb":""}">${i18n("ID")}</label><input class="dev-inline-input${bad?" dev-id-bad":""}" data-pf="identifier" aria-label="${al("ID")}" aria-invalid="${bad?"true":"false"}" value="${escHtml(isAutoIdentifier(r.identifier)?"":r.identifier??"")}" placeholder="${escHtml(i18n("Авто"))}" ${devIdAttrs()} ${dis} ${onEv("input",["planIdInput",row.pid,onEv.el])}><p class="dev-id-note" aria-live="polite"></p></div>`})()}
      <div class="plan-two">${modelHidden(r,"login")?"":inp("user","Имя пользователя",r.user,i18n("Авто"))}
      ${modelHidden(r,"password")?"":`<div class="dev-field"><label>${i18n("Пароль")}</label>${devPassFieldHtml(r.pass||"",lock,`planEdit('${row.pid}','pass',this.value)`,`${i18n("Пароль")} · ${who}`,"pass")}</div>`}</div>
      ${planHasProfile(row)?`<div class="dev-field"><label>${i18n("Профиль при добавлении")}</label><select class="dev-inline-select" data-pf="devMode" aria-label="${al("Профиль при добавлении")}" ${dis} ${onEv("change",["planSetMode",row.pid,onEv.value])}>${deviceAddModes().filter(m=>m.id!=="template"||row.devMode==="template").map(m=>`<option value="${m.id}" ${m.id===(row.devMode||"current")?"selected":""}>${escHtml(i18n(m.label))}</option>`).join("")}</select></div>`:""}
      ${planHasStreams(row)?`<div class="plan-send">${streamsSwHtml(r.streamsMode==="console",["planSendToggle",row.pid],{key:`p${row.pid}`,lock,aria:al("Отправлять настройки устройству")})}${streamsHintHtml(r.streamsMode==="console")}</div>`:""}
      ${planIsCam(row)?`<div class="dev-field"><label>${i18n("Архив")}</label>${comboArchHtml(r.arch,["planEdit",row.pid,"arch"],{ctx:{sid:row.serverId,did:row.domainId},lock,pf:"arch",aria:al("Архив")})}</div>
      ${r.arch?`<div class="dev-field"><label>${i18n("Режим записи")}</label><select class="dev-inline-select" data-pf="record" aria-label="${al("Режим записи")}" ${dis} ${onEv("change",["planEdit",row.pid,"record",onEv.value])}>${foundRecordOptions(r)}</select></div>
      ${recShowsSched(r)?`<div class="dev-field"><label>${i18n("Расписание")}</label>${recSchedFieldHtml(r.recordScheduleId,["planEdit",row.pid,"recordScheduleId"],{lock,pf:"recordScheduleId",aria:al("Расписание")})}</div>`:""}`:""}
      <div class="dev-field"><label>${i18n("Папка")}</label>${comboGroupHtml(r.group,["planEdit",row.pid,"group"],{lock,pf:"group",aria:al("Папка"),defFolder:row.folderId,ctx:{did:row.domainId}})}</div>`:""}
      ${planHasGeo(row)?`<div class="plan-three">${GEO_KEYS.map(k=>`<div class="dev-field"><label>${i18n(GEO_LABEL[k])}</label>${geoInputHtml(k,r[k],["planEdit",row.pid,k],{lock,pf:k,aria:al(GEO_LABEL[k])})}</div>`).join("")}</div>`:""}
    </div>`;
  }
  return`<div class="plan-row ${row.state==="fail"?"fail":""} ${row.open?"open":""} ${addPlan.sel.has(row.pid)?"picked":""} ${addPlan.hit?.has(row.pid)?"plan-hit":""}" data-pid="${row.pid}"><div class="plan-row-hd">${planRowHeadHtml(row)}</div>${body}</div>`;
}
function planWarnText(){
  const badN=addPlan.rows.filter(x=>x.state==="plan").length-planOkRows().length;
  return badN>0?`${badN} ${planPlural(badN,"строка с ошибкой останется в плане|строки с ошибками останутся в плане|строк с ошибками останутся в плане")}`:"";
}
function planFootHtml(){
  if(addPlan.added.length&&!addPlan.rows.length&&!addPlan.links.length&&!planFailRows().length)return`<button type="button" class="btn pri" ${onEv("click",["closeWizard"])}>${i18n("Готово")}</button>`;
  const ok=planOkRows().length+addPlan.links.length;
  const failN=planFailRows().length,busy=addPlan.applying;
  const why=busy?i18n("Идёт применение плана"):!addPlan.rows.length&&!addPlan.links.length?i18n("План пуст"):!ok?i18n("В плане нет новых устройств. Исправить ошибки в строках."):"";
  return`${failN?`<button type="button" class="btn" id="planRetryBtn" ${busy?`data-loading aria-busy="true" aria-disabled="true" data-tip="${i18n("Идёт применение плана")}"`:""} ${onEv("click",["planRetry"])}>${i18n("Повторить неудачные")} (${failN})</button>`:""}
    <button type="button" class="btn pri" id="planApplyBtn" data-fk="plan-apply" ${busy?`data-loading aria-busy="true" aria-disabled="true"`:ok?"":"disabled"} ${why?`data-tip="${escHtml(why)}"`:""} ${onEv("click",["planApply"])}>${i18n("Добавить")} ${ok} ${planPlural(ok,"устройство|устройства|устройств")}</button>`;
}
function planPanelHtml(){
  const rows=addPlan.rows;
  const added=addPlan.added.length?`<div class="plan-added"><div class="plan-sec"><b>${i18n("Добавлено")} (${addPlan.added.length})</b><button type="button" class="lk" ${onEv("click",["planDismissAdded"])}>${i18n("Скрыть")}</button></div>${addPlan.added.map(a=>`<div class="plan-added-row"><span data-tip="${escHtml(a.name)} · ${escHtml(a.ip)}">${escHtml(a.name)}${a.ip?` · ${escHtml(a.ip)}`:""}</span><button type="button" class="lk lk-act" ${onEv("click",["planGoAdded",`${a.id}`])}>${i18n("Перейти")}</button></div>`).join("")}${(addPlan.addedRules||[]).map(x=>`<div class="plan-added-rule" data-plan-added-rule="${escHtml(x.id)}"><span data-tip="${escHtml(x.name)}">${bridgeT("Сервер создал правило: «{имя}»",{имя:escHtml(x.name)})}</span><button type="button" class="lk lk-act" ${onEv("click",["closeWizard"],["ruleGoRule",`${x.id}`])}>${i18n("Открыть")}</button></div>`).join("")}</div>`:"";
  const failN=planFailRows().length;
  const sum=addPlan.last&&failN?`<div class="plan-sum">${i18n("Добавлено")} ${addPlan.last.done} · ${i18n("не добавлено")} ${failN}</div>`:"";
  let list="";
  const groups=new Map();rows.forEach(x=>{const k=planRowServer(x)||"";(groups.get(k)||groups.set(k,[]).get(k)).push(x)});
  if(!rows.length&&!addPlan.links.length)list=`<div class="plan-empty">${i18n("План пуст. На шаге «Что добавить» отметить устройства и нажать «В план». Пока вы не примените план, в системе ничего не изменится.")}</div>`;
  else list=planLinksHtml()+[...groups].map(([sid,part])=>`<div class="plan-grp">${sid?escHtml(locName(find(sid)?.n||{name:"—"})):i18n("Сервер выберет система")} · ${part.length}</div>`+part.map(planRowHtml).join("")).join("");
  return`<div class="plan-hd"><b>${i18n("План")} · ${rows.length+addPlan.links.length}</b>${rows.length||addPlan.links.length?`<button type="button" class="lk" ${addPlan.applying?`data-loading aria-busy="true" aria-disabled="true" data-tip="${i18n("Идёт применение плана")}"`:""} ${onEv("click",["planClear"])}>${i18n("Очистить план")}</button>`:""}</div>
    ${planRecSumHtml(rows)}${planBulkBarHtml()}<div class="plan-rows">${added}${sum}${list}</div>`;
}
// Итог записи по плану — строкой, без отдельного шага: сколько детекторов движения и правил записи создаст консоль
// После добавления (система без autoRules, контракт 0.57.0): одно правило «движение — запись» на камеры плана в режиме «По движению».
// Событие правила — на камерах, поэтому правило не ждёт, пока сервер создаст детекторы
function planRecRulesCreate(rows,done){
  // У RTSP-регистратора правило получают камеры каналов. Другие IP-серверы берут правило сами, как раньше
  const cams=done.filter(d=>{const r=rows[d.index]?.r;return r&&(r.type||"camera")==="camera"&&r.arch&&r.record==="motion"}).flatMap(d=>{
    const top=d.devices[0];
    if(planRowChannels(rows[d.index])<2)return[top];
    const n=top&&find(top.id)?.n;
    return handOf(n,"ipsrv")?(n.devices||[]).filter(handCam):[top];
  })
    .filter(d=>{const n=d&&find(d.id)?.n;return d&&!(n&&camRecMotionRules(n).length)});   // папку или сервер камеры уже пишет правило — второе не нужно
  if(!cams.length||!camRecRuleOk())return;
  const name=cams.length===1?`${cams[0].name||cams[0].id} — ${i18n("запись по движению")}`:`${i18n("Запись по движению")}: ${cams.length} ${i18n(plural(cams.length,"камера|камеры|камер"))}`;
  camRecRuleCreate(cams.map(d=>d.id),name).then(x=>toastAction("planrecrule",`${i18n("Консоль создала правило")}: «${x.name}»`,i18n("Открыть"),()=>ruleGoRule(x.id),12000)).catch(e=>toast(problemText(e)));
}
function planRecSumHtml(rows){
  const mot=rows.filter(x=>(x.r.type||"camera")==="camera"&&x.r.arch&&x.r.record==="motion").reduce((t,x)=>t+planRowChannels(x),0);
  if(!mot)return"";
  return`<div class="plan-rec-sum" data-plan-rec-sum><div>${escHtml(`${i18n("Камер в режиме «По движению»:")} ${mot}. ${i18n(camRecRuleOk()&&!autoRulesOn()?"Консоль создаст им детекторы движения на сервере и правило записи по движению.":camRecRuleOk()?"Консоль создаст им детекторы движения на сервере, а сервер — правило записи по движению каждой камере.":"Консоль создаст им детекторы движения на сервере. Создать правило записи в «Автоматизации», иначе запись не начнётся.")}`)}</div></div>`;
}
// Панель плана — только в ящике: панель «Найденных» в дереве остаётся одна. Ящик открыт — значит, он и есть wizd
function planInDrawer(){return!!document.getElementById("wiz")?.classList.contains("open")&&wizd?.mode==="device-add"}
function planRender(){
  planHeadSync();planSelPrune();
  if(!planInDrawer())return;
  renderDeviceWizardFooter();
  const el=document.getElementById("planPanel");if(!el)return;
  // Фокус и прокрутка переживают перерисовку: человек мог стоять на строке, кнопке или поле
  const a=document.activeElement&&el.contains(document.activeElement)?document.activeElement:null;
  const was=a?{pid:a.closest(".plan-row")?.dataset.pid,cls:a.className&&String(a.className).split(" ").find(c=>c==="plan-row-main"||c==="plan-x"),id:a.id,pf:a.dataset?.pf}:null;
  const sc=el.querySelector(".plan-rows"),top=sc?sc.scrollTop:0;
  el.innerHTML=planPanelHtml();
  const n=el.querySelector(".plan-rows");if(n)n.scrollTop=top;
  if(was){
    const row=was.pid?el.querySelector(`.plan-row[data-pid="${was.pid}"]`):null;
    (was.id?document.getElementById(was.id):row&&(was.pf?row.querySelector(`[data-pf="${was.pf}"]`):was.cls?row.querySelector("."+was.cls):null))?.focus();
  }
}
// ── Групповые настройки строк плана (из прототипа 87) ─────────────────────────────
// Логин и пароль, архив, режим записи, папку часто задают сразу многим камерам. Администратор отмечает строки плана
// и задаёт значения один раз. Пустое поле — «не менять». Строки из сети, по адресу и из файла правятся одинаково:
// к этому шагу все они уже строки плана. Контракт не нужен: значения уходят тем же запросом, что и правка строки
const PB_EMPTY={user:"",pass:"",vendor:"",model:"",name:"",arch:"",record:"",sched:"",group:"",ip:"",server:"",id:"",lat:"",lon:"",azimuth:""};
addPlan.sel=new Set();addPlan.bulk=null;addPlan.hit=null;
function planSelRows(){return addPlan.rows.filter(x=>addPlan.sel.has(x.pid))}
// Вид каталога для групповой правки: общий вид отмеченных строк; строки разных видов — камеры
function planSelKind(){const ks=new Set(planSelRows().map(x=>rowKind(x.r)));return ks.size===1?[...ks][0]:"camera"}
function planSelPrune(){
  // С одной строкой полосы нет: отметки и открытая панель не должны вернуться со следующей строкой
  if(addPlan.rows.length<2){addPlan.sel.clear();addPlan.bulk=null;addPlan.bulkClosing=false;return}
  if(!addPlan.sel.size)return;
  const ids=new Set(addPlan.rows.map(x=>x.pid));
  [...addPlan.sel].forEach(p=>{if(!ids.has(p))addPlan.sel.delete(p)});
  if(!addPlan.sel.size)addPlan.bulk=null;
}
function planPick(pid,on){if(on)addPlan.sel.add(pid);else addPlan.sel.delete(pid);if(!addPlan.sel.size)addPlan.bulk=null;planRender()}
function planPickAll(on){addPlan.sel.clear();if(on)addPlan.rows.forEach(x=>addPlan.sel.add(x.pid));else addPlan.bulk=null;planRender()}
// Быстрый выбор по тому, чего не хватает строке: так отмечают все камеры без пароля одним нажатием
const PLAN_PICKS=[["cred","Без логина или пароля",x=>missingDeviceCredentials(x.r),"user"],["arch","Без архива",x=>planIsCam(x)&&!x.r.arch,"arch"]];
function planPickBy(k){
  const p=PLAN_PICKS.find(x=>x[0]===k);if(!p||addPlan.applying)return;
  addPlan.sel.clear();addPlan.rows.filter(p[2]).forEach(x=>addPlan.sel.add(x.pid));
  planBulkOpen(p[3]);
}
// Панель раскрывается и сворачивается по высоте. Анимация идёт только при открытии и закрытии,
// а не при каждой перерисовке плана
function planBulkMotion(){return!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches}
function planBulkAnim(el,open){
  const h=el.scrollHeight,cs=getComputedStyle(el),full={height:h+"px",minHeight:cs.minHeight,opacity:1,marginTop:cs.marginTop,marginBottom:cs.marginBottom,paddingTop:cs.paddingTop,paddingBottom:cs.paddingBottom},zero={height:"0px",minHeight:"0px",opacity:0,marginTop:"0px",marginBottom:"0px",paddingTop:"0px",paddingBottom:"0px"};
  el.style.overflow="hidden";
  const a=el.animate(open?[zero,full]:[full,zero],{duration:open?220:180,easing:open?"cubic-bezier(.2,.7,.3,1)":"ease-in",fill:open?"none":"forwards"});
  a.onfinish=()=>{if(open)el.style.overflow=""};
  return a;
}
function planBulkOpen(focus){
  if(!addPlan.sel.size||addPlan.applying)return;
  const was=!!addPlan.bulk&&!addPlan.bulkClosing;addPlan.bulkClosing=false;
  addPlan.bulk=addPlan.bulk||{...PB_EMPTY};planRender();
  const el=document.getElementById("planBulk");
  if(!was&&el&&planBulkMotion())planBulkAnim(el,true);
  if(focus)requestAnimationFrame(()=>document.querySelector(`#planBulk [data-pf="pb-${focus}"]`)?.focus());
}
function planBulkClose(){
  const el=document.getElementById("planBulk");
  if(!addPlan.bulk)return;
  if(!el||!planBulkMotion()||addPlan.bulkClosing){addPlan.bulk=null;addPlan.bulkClosing=false;planRender();return}
  // Перерисовка во время анимации не рисует панель заново во всю высоту
  addPlan.bulkClosing=true;
  // Скрытая вкладка может не вести анимацию: таймер закрывает панель и без события конца анимации
  let done=false;const fin=()=>{if(done)return;done=true;if(!addPlan.bulkClosing)return;addPlan.bulk=null;addPlan.bulkClosing=false;planRender()};
  planBulkAnim(el,false).onfinish=fin;setTimeout(fin,260);
}
// Кнопка «Задать для отмеченных» открывает панель, второй щелчок закрывает её
function planBulkToggle(){if(addPlan.bulk&&!addPlan.bulkClosing)planBulkClose();else planBulkOpen()}
function planBulkAny(){const b=addPlan.bulk;return!!b&&Object.keys(PB_EMPTY).some(k=>b[k])}
// Текстовое поле не перерисовывает панель: курсор остаётся в поле. Меняется только кнопка «Задать»
function planBulkSet(key,value){
  const b=addPlan.bulk;if(!b)return;
  b[key]=value;
  if(key==="vendor")b.model="";
  if(key==="arch"&&value==="__none__"){b.record="";b.sched=""}
  if(key==="vendor"||key==="arch"){planRender();return}
  const btn=document.getElementById("planBulkApply");if(btn)btn.disabled=!planBulkAny()||planBulkInvalid();
}
// Строки плана видны по серверам, внутри сервера — по порядку плана; «Первый ID» и «Первый IP-адрес» нумеруют так же.
// Перенос на один сервер (b.server) оставляет порядок плана
function planBulkOrder(rows,toServer){
  if(toServer)return rows;
  const grp=[];addPlan.rows.forEach(x=>{const k=planRowServer(x)||"";if(!grp.includes(k))grp.push(k)});
  return rows.slice().sort((a,c)=>grp.indexOf(planRowServer(a)||"")-grp.indexOf(planRowServer(c)||""));
}
function planBulkApply(){
  const b=addPlan.bulk,rows=planBulkOrder(planSelRows(),b?.server);
  if(!b||!rows.length||addPlan.applying)return;
  if(!planBulkAny()){toast("Указать минимум один параметр");return}
  if(planBulkInvalid())return;
  let skip=0,gskip=0,askip=0,nosrv=0,nogeo=0,mskip=0,noaddr=0;
  const ids=b.id&&b.id!=="__auto__"?planBulkIds(rows,b.id):null;
  // Адреса по порядку плана — только строкам «По адресу» и из файла; RTSP и GB/T адреса IP не имеют
  let ipN=b.ip?ipv4Num(b.ip):null;
  rows.forEach(row=>{
    const r=row.r;
    if(b.server){
      if(row.source==="manual"&&handOf(r,"acfa")&&!acfaServerOn())nosrv++;   // Пробел A37: сервер есть у объекта СКУД, только если в схеме есть serverId
      else if(row.serverId!==b.server)planBulkMoveServer(row,b.server);
    }
    if(b.id==="__auto__")planSetField(row,"identifier","");
    else if(ids)planSetField(row,"identifier",ids.get(row));
    if(GEO_KEYS.some(k=>b[k])){
      if(!planHasGeo(row))nogeo++;
      else GEO_KEYS.forEach(k=>{if(b[k])planSetField(row,k,geoStr(b[k]))});
    }
    if(b.vendor){planSetField(row,"vendor",b.vendor);if(b.model)planSetField(row,"model",b.model)}
    else if(b.model)planSetField(row,"model",b.model);
    // Адрес — после производителя и модели: у виртуальной камеры его нет, у другого производителя он есть
    if(b.ip){
      if(!planShowsAddr(row.source))askip++;
      else if(modelAddr(r))mskip++;
      else if(planNoAddr(row))noaddr++;
      else if(!planIsRtsp(r)&&!isGbtVendor(r.vendor)&&!handOf(r,"acfa")&&ipN!=null&&ipv4Str(ipN)){planSetField(row,"ip",ipv4Str(ipN));ipN++}
    }
    if(b.user)planSetField(row,"user",b.user);
    if(b.pass)planSetField(row,"pass",b.pass);
    if(b.name)planSetField(row,"name",b.name==="default"?"":resolveBulkName(r,b.name));
    if(planIsCam(row)){
      if(b.arch==="__none__")planSetField(row,"arch","");
      else if(b.arch){
        // Архив другого сервера строка не берёт: оставляет прежний и говорит об этом
        if(planAllowedArchives(row.serverId,row.domainId).some(a=>a.id===b.arch))planSetField(row,"arch",b.arch);
        else{row.archSkip=archById(b.arch)?.name||"";skip++}
      }
      if(b.record&&r.arch)planSetField(row,"record",b.record);
      if(b.sched)planSetField(row,"recordScheduleId",b.sched);
      if(b.group==="__none__")planSetField(row,"group","");
      else if(b.group){
        // Папка другого домена строке не подходит: строка оставляет прежнюю и говорит об этом
        if(folderDomain(b.group)===row.domainId)planSetField(row,"group",b.group);
        else{row.groupSkip=locName(folderById(b.group))||"";gskip++}
      }
    }
  });
  const n=rows.length;
  addPlan.bulk=null;addPlan.bulkClosing=false;addPlan.hit=new Set(rows.map(x=>x.pid));
  planRender();
  addPlan.hit=null;   // вспышка — один раз: следующая перерисовка её не повторит
  setTimeout(()=>{addPlan.hit=null;document.querySelectorAll("#planPanel .plan-hit").forEach(e=>e.classList.remove("plan-hit"))},1600);
  const notes=[askip?`${i18n("Адрес найденного устройства консоль не меняет. Таких строк")}: ${askip}`:"",nosrv?`${i18n("У ACFA нет сервера. Таких строк")}: ${nosrv}`:"",nogeo?`${i18n("У ACFA и источников событий нет геопозиции. Таких строк")}: ${nogeo}`:"",skip?`${i18n("Архив недоступен серверу строки. Таких строк")}: ${skip}`:"",gskip?`${i18n("Папка находится в другом домене. Таких строк")}: ${gskip}`:"",mskip?`${i18n("У модели свой адрес источника, консоль его не меняет. Таких строк")}: ${mskip}`:"",noaddr?`${i18n("У виртуальной камеры нет адреса. Таких строк")}: ${noaddr}`:""].filter(Boolean).join(". ");
  toast(`${i18n("Консоль задала значения отмеченным строкам плана")}: ${n}${notes?`. ${notes}`:""}`);
}
function planBulkRecOptions(v){
  return[["","— не менять —"],["none","Нет"],["always","Всегда"],["motion","По движению"],["sched","По расписанию"]].map(([k,l])=>`<option value="${k}" ${v===k?"selected":""}>${i18n(l)}</option>`).join("");
}
// Первый ID: число в конце растёт на 1 по порядку плана; занятые ID и ID других строк плана пропускаются, ширина нуля сохраняется
function planBulkIdErr(v){return v&&v!=="__auto__"&&!/\d$/.test(String(v).trim())?i18n("ID должен заканчиваться цифрой, например cam_1."):""}
function planBulkIpErr(v){return v&&ipv4Num(v)==null?i18n("Ввести IPv4-адрес, например 192.168.1.10."):""}
function planBulkInvalid(){
  const b=addPlan.bulk;if(!b)return false;
  return!!planBulkIdErr(b.id)||!!planBulkIpErr(b.ip)||GEO_KEYS.some(k=>geoBad(k,b[k]));
}
function planBulkIds(rows,first){
  const m=/^(.*?)(\d+)$/.exec(String(first).trim());if(!m)return null;
  const w=m[2].length,pad=m[2].startsWith("0")&&w>1,sel=new Set(rows);
  const used=new Set(addPlan.rows.filter(x=>!sel.has(x)&&!isAutoIdentifier(x.r.identifier)).map(x=>String(x.r.identifier).trim()));
  const out=new Map();let n=+m[2];
  rows.forEach(row=>{let id;do{id=m[1]+(pad?String(n).padStart(w,"0"):String(n));n++}while(used.has(id)||planIdTaken(id));used.add(id);out.set(row,id)});
  return out;
}
// Поле «Первый ID» и «Первый IP-адрес»: ввод не перерисовывает панель, ошибка — после ухода из поля
function planBulkBlur(el){
  const k=el.dataset.pbv,e=k==="id"?planBulkIdErr(el.value):planBulkIpErr(el.value);
  el.classList.toggle("dev-id-bad",!!e);el.setAttribute("aria-invalid",e?"true":"false");
  const p=el.parentElement?.querySelector(".dev-err");if(p)p.textContent=e;
}
function planBulkIdAuto(){const b=addPlan.bulk;if(!b)return;b.id=b.id==="__auto__"?"":"__auto__";planRender()}
function planBulkMoveServer(row,sid){
  row.serverId=sid;
  if(row.source==="manual"&&handOf(row.r,"eventsrc"))row.r.server=sid;
  planFixArch(row);planTouch();
}
function planBulkHtml(){
  const b=addPlan.bulk,rows=planSelRows(),n=rows.length,cams=rows.filter(planIsCam).length,geos=rows.filter(planHasGeo).length;
  const keep=[["",i18n("— не менять —")]];
  const pairs=[...new Map(rows.map(x=>[`${x.serverId}|${x.domainId}`,[x.serverId,x.domainId]])).values()];
  const dids=[...new Set(rows.filter(planIsCam).map(x=>x.domainId))],fDid=dids.length===1?dids[0]:wizd?.domain;
  const f=(label,html,cls="")=>`<div class="dev-field ${cls}"><label>${i18n(label)}</label>${html}</div>`;
  const inp=(k,label)=>f(label,`<input class="dev-inline-input" data-pf="pb-${k}" value="${escHtml(b[k])}" placeholder="${escHtml(i18n("Не менять"))}" autocomplete="off" ${onEv("input",["planBulkSet",k,onEv.value])}>`);
  const grp=(t,html)=>`<div class="plan-bulk-g"><div class="plan-bulk-gh">${i18n(t)}</div><div class="plan-bulk-grid">${html}</div></div>`;
  const camOnly=cams?"":`<p class="sub plan-bulk-note">${i18n("Среди отмеченных нет камер: архив, режим записи и папку задают только камерам.")}</p>`;
  // Сервер — серверы домена отмеченных строк; строки разных доменов одним сервером не задать
  const rdids=[...new Set(rows.map(x=>x.domainId))],oneDom=rdids.length===1;
  const srvList=oneDom?planServerList(rdids[0]):[];
  const srv=oneDom?f("Сервер",`<select class="dev-inline-select" data-pf="pb-server" ${onEv("change",["planBulkSet","server",onEv.value])}><option value="">${i18n("Не менять")}</option>${srvList.map(s=>`<option value="${s.id}" ${b.server===s.id?"selected":""} ${s.online===false?"disabled":""}>${escHtml(locName(s))}${s.online===false?` (${i18n("нет связи")})`:""}</option>`).join("")}</select>`)
    :f("Сервер",`<select class="dev-inline-select" disabled><option>${i18n("Не менять")}</option></select><p class="sub">${i18n("Отмеченные строки находятся в разных доменах. Отметить строки одного домена.")}</p>`);
  const idErr=planBulkIdErr(b.id),ipErr=planBulkIpErr(b.ip);
  const idF=f("Первый ID",`<input class="dev-inline-input${idErr?" dev-id-bad":""}" data-pf="pb-id" data-pbv="id" value="${escHtml(b.id==="__auto__"?i18n("Авто"):b.id)}" placeholder="${escHtml(i18n("Не менять"))}" aria-invalid="${idErr?"true":"false"}" autocomplete="off" ${b.id==="__auto__"?"readonly":""} ${onEv("input",["planBulkSet","id",onEv.value])} ${onEv("blur",["planBulkBlur",onEv.el])}><p class="dev-err" aria-live="polite">${escHtml(idErr)}</p><p class="sub">${i18n("Консоль даст строкам ID по порядку: 20, 21, 22… Занятые ID консоль пропустит.")} <button type="button" class="lk lk-act" ${onEv("click",["planBulkIdAuto"])}>${i18n(b.id==="__auto__"?"Не менять":"Авто")}</button></p>`);
  const ipF=f("Первый IP-адрес",`<input class="dev-inline-input${ipErr?" dev-id-bad":""}" data-pf="pb-ip" data-pbv="ip" value="${escHtml(b.ip)}" placeholder="${escHtml(i18n("Не менять"))}" aria-invalid="${ipErr?"true":"false"}" spellcheck="false" autocomplete="off" ${onEv("input",["planBulkSet","ip",onEv.value])} ${onEv("blur",["planBulkBlur",onEv.el])}><p class="dev-err" aria-live="polite">${escHtml(ipErr)}</p><p class="sub">${i18n("Консоль даст строкам «По адресу» адреса по порядку. Адрес найденного устройства консоль не меняет.")}</p>`);
  return`<div class="plan-bulk" id="planBulk" role="group" aria-label="${escHtml(i18n("Задать для отмеченных"))}">
    <div class="plan-bulk-hd"><b>${i18n("Задать для отмеченных")}: ${n}</b><span class="sub">${i18n("Пустое поле не меняет значение в строках.")}</span></div>
    <div class="plan-bulk-body">
    ${grp("Подключение",`${inp("user","Имя пользователя")}
      ${f("Пароль",devPassFieldHtml(b.pass,false,["planBulkSet","pass",onEv.value],i18n("Пароль"),"pb-pass"))}
      ${f("Производитель",comboVendorHtml(b.vendor,["planBulkSet","vendor"],{head:keep,pf:"pb-vendor",ph:i18n("Не менять"),kind:planSelKind()}))}
      ${f("Модель",b.vendor?comboModelHtml(b.vendor,b.model,["planBulkSet","model"],{head:keep,pf:"pb-model",kind:planSelKind()}):`<select class="dev-inline-select" disabled><option>${i18n("Сначала производитель")}</option></select>`)}
      ${ipF}${srv}`)}
    ${grp("Название и ID",`${f("Название",`<select class="dev-inline-select" data-pf="pb-name" ${onEv("change",["planBulkSet","name",onEv.value])}>${BULK_NAME_TEMPLATES.map(([v,l])=>`<option value="${v}" ${b.name===v?"selected":""}>${escHtml(i18n(l))}</option>`).join("")}</select>`)}${idF}`)}
    ${cams?grp("Запись",`${f("Архив",comboHtml({src:"arch",value:b.arch,on:["planBulkSet","arch"],head:[...keep,["__none__",i18n("Не задано")]],ctx:{pairs},pf:"pb-arch",ph:i18n("Не менять")}))}
      ${f("Режим записи",`<select class="dev-inline-select" data-pf="pb-record" ${b.arch==="__none__"?"disabled":""} ${onEv("change",["planBulkSet","record",onEv.value])}>${planBulkRecOptions(b.record)}</select>`)}
      ${f("Расписание",recSchedules().length?`<select class="dev-inline-select" data-pf="pb-sched" ${b.arch==="__none__"?"disabled":""} ${onEv("change",["planBulkSet","sched",onEv.value])}><option value="">${i18n("Не менять")}</option>${recSchedules().map(s=>`<option value="${escHtml(s.id)}" ${b.sched===s.id?"selected":""}>${escHtml(s.name)}</option>`).join("")}</select>`:recSchedFieldHtml("",[]))}
      ${f("Папка",comboFolderHtml(b.group,["planBulkSet","group"],{head:[...keep,["__none__",i18n("По умолчанию")]],ctx:{did:fDid},pf:"pb-group",ph:i18n("Не менять")}))}`):""}
    ${geos?grp("Геопозиция",GEO_KEYS.map(k=>f(GEO_LABEL[k],geoInputHtml(k,b[k],["planBulkSet",k],{pf:`pb-${k}`,ph:"Не менять"}))).join("")):""}
    ${camOnly}
    </div>
    <div class="plan-bulk-ft"><button type="button" class="btn s" ${onEv("click",["planBulkClose"])}>${i18n("Отмена")}</button><button type="button" class="btn s pri" id="planBulkApply" ${planBulkAny()&&!planBulkInvalid()?"":"disabled"} ${onEv("click",["planBulkApply"])}>${i18n("Задать")} ${n} ${planPlural(n,"строке|строкам|строкам")}</button></div>
  </div>`;
}
// Полоса над строками: отметить все, быстрый выбор по нехватке, «Задать для отмеченных»
function planBulkBarHtml(){
  const rows=addPlan.rows;if(rows.length<2)return"";
  const n=addPlan.sel.size,all=n===rows.length,lock=addPlan.applying;
  const picks=PLAN_PICKS.map(([k,l,fn])=>[k,l,rows.filter(fn).length]).filter(p=>p[2]);
  return`<div class="plan-bulk-bar">
    <label class="plan-bulk-all"><input type="checkbox" class="plan-chk" data-fk="plan-chk-all" ${all?"checked":""} ${lock?"disabled":""} ${onEv("change",["planPickAll",onEv.checked])}>${i18n("Отметить все")}</label>
    ${picks.length?`<span class="plan-picks"><span class="sub">${i18n("Отметить")}:</span>${picks.map(([k,l,c])=>`<button type="button" class="stchip" ${lock?"disabled":""} ${onEv("click",["planPickBy",k])}><span class="stchip-lab">${i18n(l)}</span><span class="stchip-cnt">${c}</span></button>`).join("")}</span>`:""}
    <span class="plan-bulk-go">${n?`<span class="sub">${i18n("Отмечено")}: ${n}</span>`:""}<button type="button" class="btn s ${n&&(!addPlan.bulk||addPlan.bulkClosing)?"pri":""}" ${n&&!lock?"":`disabled data-tip="${escHtml(i18n("Отметить строки плана"))}"`} aria-expanded="${!!addPlan.bulk&&!addPlan.bulkClosing}" ${onEv("click",["planBulkToggle"])}>${lu("square-check",14)}${i18n("Задать для отмеченных")}</button></span>
  </div>${addPlan.bulk&&n&&!addPlan.bulkClosing?planBulkHtml():""}`;
}
// ── Уже в системе: заведённое кладут в папку тем же планом ─────────────────
const faS={q:"",chip:"free",sel:new Set()},faRead=new Set();
function faFolder(){return wizd&&!wizd.noFolder&&wizd.folder?folderById(wizd.folder):null}
function faRows(){
  const f=faFolder();if(!f)return[];
  const did=folderDomain(f.id),own={id:f.id,type:"folder"},q=faS.q.trim(),ws=queryWords(q);
  return lanSysDevices(own).filter(d=>deviceDomain(d.id)===did&&inFolders(d)).map(d=>({d,b:lanBindOf(own,d)})).filter(x=>x.b.k!=="here")
    .filter(x=>!q||ws.some(words=>matchWords(words,[locName(x.d),x.d.ip,modelOf(x.d),x.b.t])));
}
function faSetQ(v){faS.q=v;typeLater("fa",faQPaint,!String(v||"").trim())}
function faQPaint(late){if(late&&!wizOpen()&&!wizardInlineHost())return;const back=typeFocused(late,"#faQ");renderDeviceWizard();if(back)requestAnimationFrame(()=>{const el=document.getElementById("faQ");if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length)}})}
function faSetChip(k){faS.chip=k;renderDeviceWizard()}
function faPick(id,on){if(on)faS.sel.add(id);else faS.sel.delete(id);renderDeviceWizard()}
function faPickAll(on,ids){ids.forEach(id=>on?faS.sel.add(id):faS.sel.delete(id));renderDeviceWizard()}
function faLinked(id,fid){return addPlan.links.some(x=>x.id===id&&x.folderId===fid)}
function faToPlan(){
  const f=faFolder();if(!f||!faS.sel.size)return;
  const ok=new Set(faRows().map(x=>x.d.id));
  let n=0;
  faS.sel.forEach(id=>{if(ok.has(id)&&!faLinked(id,f.id)){addPlan.links.push({id,folderId:f.id});n++}});
  faS.sel.clear();planDone(n,0);
  renderDeviceWizard();
}
const faLoaded=new Set();
async function faLoadAll(did){
  if(faLoaded.has(did))return;
  faLoaded.add(did);
  await flReadBranch(nofolderId(did));
  for(const x of flatFolders().filter(x=>folderDomain(x.id)===did))await flReadBranch(x.id);
  if(planInDrawer()&&wizd.deviceTab==="sys")renderDeviceWizard();
}
function deviceSysHtml(){
  const f=faFolder();
  if(!f)return`<p class="sub">${i18n("Выбрать папку сверху. Уже добавленные устройства помещают в определённую папку.")}</p>`;
  faLoadAll(folderDomain(f.id));
  const rows=faRows(),cnt=k=>rows.filter(x=>x.b.k===k).length;
  // В строке перечня нет адреса и модели: дочитываем то, что показываем
  const unread=rows.map(x=>x.d.id).filter(id=>find(id)?.n?._row&&!faRead.has(id));
  if(unread.length){unread.forEach(id=>faRead.add(id));hwFullAll(unread.slice(0,200)).catch(()=>{}).then(()=>{if(planInDrawer()&&wizd.deviceTab==="sys")renderDeviceWizard()})}
  const chips=[["free","Без папки",cnt("free")],["other","В других папках",cnt("other")],["all","Все",rows.length]];
  const shown=faS.chip==="all"?rows:rows.filter(x=>x.b.k===faS.chip);
  const ids=shown.filter(x=>!faLinked(x.d.id,f.id)).map(x=>x.d.id),on=ids.length&&ids.every(id=>faS.sel.has(id));
  const tr=shown.map(({d,b})=>{
    const inPlan=faLinked(d.id,f.id);
    return`<tr class="gtbl-r ${faS.sel.has(d.id)?"ts-on":""}"><td class="lan-chk"><input type="checkbox" class="ts-chk" ${faS.sel.has(d.id)?"checked":""} ${inPlan?"disabled":""} aria-label="${escHtml(locName(d))}" ${onEv("change",["faPick",`${d.id}`,onEv.checked])}></td>
      <td><span class="fl-nm"><span class="fl-nm-ic">${ic(d.type)}</span><span class="lan-name">${escHtml(locName(d))}</span></span></td><td>${escHtml(d.ip||"—")}</td><td>${escHtml(modelOf(d)||"—")}</td>
      <td>${inPlan?`<span class="tag plan-tag">${i18n("В плане")}</span>`:`<span class="lan-bind lan-bind-${b.k}" data-tip="${escHtml(b.t)}">${escHtml(b.t)}</span>`}</td></tr>`}).join("");
  return`<div class="fa-wrap">
    <p class="sub fa-lead">${i18n("Устройства, которые уже работают в системе. Они останутся на своём месте и также появятся в папке")} «${escHtml(locName(f))}».</p>
    <div class="lan-chips">${chips.map(([k,l,c])=>`<button type="button" class="stchip ${faS.chip===k?"on":""}" ${onEv("click",["faSetChip",`${k}`])}><span class="stchip-lab">${i18n(l)}</span><span class="stchip-cnt">${c}</span></button>`).join("")}</div>
    <div class="fl-tools"><div class="sq lan-sq"><span class="sq-lead" aria-hidden="true">${lu("funnel")}</span><input id="faQ" value="${escHtml(faS.q)}" placeholder="${i18n("Имя, IP или модель…")}" ${onEv("input",["faSetQ",onEv.value])} autocomplete="off"></div>
      <button type="button" class="btn pri s" ${faS.sel.size?"":"disabled"} ${onEv("click",["faToPlan"])}>${i18n("В план")} (${faS.sel.size})</button></div>
    <div class="lan-wrap fa-tbl"><table class="gtbl-cams lan-tbl"><thead><tr class="gtbl-h"><th class="lan-chk"><input type="checkbox" class="ts-chk" ${on?"checked":""} ${ids.length?"":"disabled"} aria-label="${i18n("Отметить все")}" ${onEv("change",["faPickAll",onEv.checked,ids])}></th><th>${i18n("Имя")}</th><th>${i18n("IP-адрес")}</th><th>${i18n("Модель")}</th><th>${i18n("Сейчас")}</th></tr></thead>
    <tbody>${tr||`<tr><td class="empty" colspan="5">${i18n("Таких устройств нет")}</td></tr>`}</tbody></table></div>
  </div>`;
}
// Куда попадут новые строки — всегда на виду: папка не должна подставляться молча
function planFolderBarHtml(){
  const cur=wizd.noFolder?"":wizd.folder||"";
  return`<div class="plan-srv plan-fld"><label>${i18n("Папка")}:</label><span class="plan-fld-c">${comboFolderHtml(cur,["planSetFolder"],{head:[["",i18n("Без папки")]],aria:i18n("Папка"),ctx:{did:wizd.domain}})}</span><span class="sub">${i18n(cur?"Куда поместить устройства, которые вы добавите потом":"Поместить в папку можно позже. До этого устройство будет в «Без папки»")}</span></div>`;
}
function planSetFolder(id){
  faS.sel.clear();
  wizd.noFolder=!id;
  if(id)wizd.folder=id;
  else if(wizd.deviceTab==="sys")wizd.deviceTab=can("startDiscovery")?"search":"manual";
  renderDeviceWizard();
}
function planLinksHtml(){
  const by=new Map();addPlan.links.forEach(x=>(by.get(x.folderId)||by.set(x.folderId,[]).get(x.folderId)).push(x.id));
  return[...by].map(([fid,ids])=>`<div class="plan-grp">${i18n("Уже в системе → в папку")} «${escHtml(locName(folderById(fid)||{name:"—"}))}» · ${ids.length}</div>`+
    ids.map(id=>{const d=find(id)?.n;return`<div class="plan-row"><div class="plan-row-hd plan-link"><span>${d?ic(d.type):""}</span><span class="lan-name">${escHtml(d?locName(d):id)}</span><button type="button" class="plan-x lk" aria-label="${i18n("Убрать")}" data-tip="${i18n("Убрать")}" ${onEv("click",["planLinkRemove",`${id}`,`${fid}`])}>${lu("x")}</button></div></div>`}).join("")).join("");
}
function planLinkRemove(id,fid){addPlan.links=addPlan.links.filter(x=>!(x.id===id&&x.folderId===fid));planRepaint();renderDeviceWizard()}
async function planLinksApply(){
  const by=new Map();addPlan.links.forEach(x=>(by.get(x.folderId)||by.set(x.folderId,[]).get(x.folderId)).push(x.id));
  let done=0,err=null;
  for(const[fid,ids]of by){
    try{await folderChange(fid,ids,[]);addPlan.links=addPlan.links.filter(x=>x.folderId!==fid);done+=ids.length}
    catch(e){err=err||e}
  }
  if(done)toast(`${i18n("Положено в папку")}: ${done}`);
  paint();planRepaint();
  if(err)throw err;
}
function planTabsHtml(){
  const tabs=[...(can("startDiscovery")?[["search","В сети"]]:[]),["manual","По адресу"],["csv","Из файла"],...(faFolder()?[["sys","Уже в системе"]]:[])];
  return`<div class="plan-tabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" class="plan-tab ${wizd.deviceTab===k?"on":""}" aria-selected="${wizd.deviceTab===k}" ${onEv("click",["setDeviceTab",k])}>${i18n(l)}</button>`).join("")}</div>`;
}
// Вход один: кнопка «Добавить устройства» открывает ящик, стрелка — то, что добавляют не в план (серверы, службы, хранилища)
function planOpen(t){
  lanOpenWizard(t||(can("startDiscovery")?"search":"manual"));
  if(wizd.deviceTab==="search"&&wizd.devState==="idle")refreshDeviceSearch();
}
// Счётчик виден из любого раздела, а план открывается в «Оборудовании».
// Открытое окно не подменяем. Черновик правила спрашивает первым, после ответа план всё равно откроется
function planHeadOpen(){
  if(document.getElementById("wiz").classList.contains("open"))return;
  if(app==="rules"&&ruleGuard(planHeadOpen))return;
  if(app!=="hw"&&!setApp("hw"))return;
  planOpen();
  // Пришли за планом: сразу к нему
  if(addPlan.rows.length||addPlan.links.length){wizd.planStep=1;renderDeviceWizard()}
}
function folderAddBtn(){return!needsMet(DOMAIN_TAB_NEEDS.cams)?"":`<button type="button" class="btn pri s" ${onEv("click",["planOpen"])}>${lu("plus")}${i18n("Добавить в папку")}</button>`}
function addSplitItems(n){
  const items=[];
  if(handOf(n,"domain")){
    if(needsMet(DOMAIN_TAB_NEEDS.srvs))items.push(["Серверы…",`openAddServers('${n.id}')`,srvLicReason(n.id)]);
    if(canCreateKind("archive"))items.push(["Хранилище…",`addArchive('${n.id}')`]);
  }
  if(handOf(n,"server")&&WIZ.svc)items.push(["Службу…","openW('svc')"]);
  if(handOf(n,"server")&&canCreateKind("archive"))items.push(["Хранилище…",`addArchive('${n.id}')`]);
  if(handOf(n,"domain")&&pluginDomainOk(n))items.push(["Плагин…",`pluginAddOpen('${n.id}')`]);
  // Плагин — вид с origin.plugin, который создаётся под сервером (F82); модули называет сервер при открытии мастера
  if(handOf(n,"server")&&pluginKindsUnder(n).length)items.push(["Плагин…",`pluginAddOpen('${n.id}')`]);
  if((handOf(n,"domain")||handOf(n,"server"))&&WIZ.acfa)items.push(["Единицу СКУД…","openW('unit')"]);
  return items;
}
function addSplitBtn(n){
  if(!lanHost(n)&&n?.type!=="found")return"";
  const lb=`${lu("plus")}${i18n("Добавить устройства")}`;
  const items=addSplitItems(n);
  // Устройств VMS система не знает (DOMAIN_TAB_NEEDS.cams): «Добавить устройства» нет, остальное — меню «Добавить другое»
  if(!needsMet(DOMAIN_TAB_NEEDS.cams))return items.length?`<button type="button" class="btn s" aria-haspopup="menu" aria-expanded="false" ${onEv("click",["addSplitMenu",onEv.event,`${n.id}`])}>${lu("plus")}${i18n("Добавить другое")}</button>`:"";
  if(!items.length)return`<button type="button" class="btn s" ${onEv("click",["planOpen"])}>${lb}</button>`;
  return`<span class="btn-split"><button type="button" class="btn s" ${onEv("click",["planOpen"])}>${lb}</button>`+
    `<button type="button" class="btn s btn-split-arrow" aria-haspopup="menu" aria-expanded="false" aria-label="${i18n("Добавить другое")}" data-tip="${i18n("Добавить другое")}" ${onEv("click",["addSplitMenu",onEv.event,`${n.id}`])}>${CHEV_BTN}</button></span>`;
}
function addSplitMenu(e,id){
  e.stopPropagation();
  const f=find(id),btn=e.currentTarget;if(!f)return;
  const menu=document.getElementById("tctx");if(!menu)return;
  menu.innerHTML=addSplitItems(f.n).map(([l,a,why])=>tctxItem(i18n(l),`closeTreeCtx();${a}`,tctxPlusIcon(),!!why,"",why)).join("");
  menu.classList.add("open");btn.setAttribute("aria-expanded","true");
  menu.style.left="0px";menu.style.top="0px";
  const r=btn.getBoundingClientRect(),mw=menu.offsetWidth,mh=menu.offsetHeight;
  menu.style.left=Math.max(8,Math.min(Math.round(r.right-mw),innerWidth-mw-8))+"px";
  menu.style.top=Math.round(r.bottom+4+mh>innerHeight-8?Math.max(8,r.top-mh-4):r.bottom+4)+"px";
  addSplitMenu.from=btn;
  menu.querySelector("button:not(:disabled)")?.focus();
}
// Перерисовка убирает поле с фокусом, и браузер шлёт ему blur до того, как поле уйдёт из документа: пока идёт перерисовка,
// уход из поля формы «По адресу» не показывает ошибку (manualFieldBlur)
let manualRendering=0;
function renderDeviceWizard(){
  manualRendering++;
  try{renderDeviceWizardBody()}finally{manualRendering--}
}
function renderDeviceWizardBody(){
  const inline=wizardInlineHost();
  if(inline){renderDeviceWizardInline(inline);return}
  planRemark();
  const target=deviceTarget();
  const wbd=document.getElementById("wbd"),wst=viewState(wbd);
  document.getElementById("wizT").textContent=deviceWizardTitle();
  const step=wizd.planStep||0,n=addPlan.rows.length+addPlan.links.length;
  const ch=wizChromeSync("dev"+step,step?"xl":"xxl tall");
  document.getElementById("wst").style.display="";
  document.getElementById("wst").innerHTML=wzBarHtml(DEV_STEPS,step,i=>!i||n>0||addPlan.added.length>0,["wizStepGo"]);
  document.getElementById("wizTools").outerHTML=wzToolsHtml("plan","wz-tools","wizTools");
  document.getElementById("wizDr").classList.add("device-wizard");
  document.getElementById("wizDr").classList.remove("server-add");
  const body=wizd.deviceTab==="manual"?deviceManualHtml():wizd.deviceTab==="csv"?deviceCsvHtml():wizd.deviceTab==="sys"?deviceSysHtml():deviceSearchHtml();
  // Слева — откуда берём (вкладки), справа — один план на все источники
  wbd.innerHTML=step?`<aside class="plan-right wz-plan" id="planPanel" aria-label="План добавления">${planPanelHtml()}</aside>`:`${planFolderBarHtml()}${wizd.deviceTab==="search"?"":planServerBarHtml()}<div class="plan-split"><div class="plan-left">${planTabsHtml()}<div class="plan-left-body"><div class="dev-wrap${devWrapCls()}">${!target?`<div class="csv-error">Нет папок для размещения устройств</div>`:""}${body}</div></div>${wizd.deviceTab==="manual"||wizd.deviceTab==="search"?devFootHtml():""}</div></div>`;
  restoreView(wbd,wst);
  csvSyncAll();
  const allCb=document.getElementById("devSelectAll");
  if(allCb){
    const selectable=selectableDeviceResults();
    const selected=selectable.filter(r=>wizd.devSelected.has(r.id)).length;
    allCb.checked=selectable.length>0&&selected===selectable.length;
    allCb.indeterminate=selected>0&&selected<selectable.length;
  }
  renderDeviceWizardFooter();
  ch.fit();
  document.removeEventListener("mousedown",onDeviceFiltOutside);
  if(wizd.devFiltPop||wizd.csvFiltPop||wizd.modePop||wizd.devFieldsPop)document.addEventListener("mousedown",onDeviceFiltOutside);
  const tplFilter=document.getElementById("devTplFilter");
  if(wizd.modePop&&tplFilter)tplFilter.focus();
}
function openW(preset){
  // Причина лицензии (F89) — только у мастера серверов: другое окно мастера начинает без неё
  document.getElementById("wizFoot")?.classList.remove("wiz-lic");
  const c=addContext(),n=c.node;
  const existing=handOf(n,"server")&&isUnallocated(n.id)?n.id:null;
  const serverOnly=preset==="server"||handOf(n,"domain")||n?.type==="unalloc";
  // Все входы в окно серверов идут через openAddServers: там черновик
  if(serverOnly&&!openW.inner){openAddServers(c.domain?.id||(handOf(n,"domain")?n.id:null)||(n?.type==="unalloc"?n.domainId:null));return}
  // Служба и единица: незавершённое того же вида и с того же места продолжаем, другое — спрашиваем
  if(!serverOnly&&!openW.objNew&&(preset==="svc"||preset==="detsrv"||preset==="unit"||c.view==="sys")){
    const wantCat=preset==="svc"||preset==="detsrv"?preset:preset==="unit"?"acfa":null;
    wzStart("obj",()=>{openW.objNew=true;openW(preset);openW.objNew=false;wizd.from=n?.id||null},d=>!!d.unit===(preset==="unit")&&(d.lockedCat||null)===wantCat&&d.from===(n?.id||null));
    return;
  }
  const unit=preset==="unit";
  const svcP=preset==="svc"||preset==="detsrv",deviceWizard=!serverOnly&&!svcP&&!unit&&c.view!=="sys";
  wizdSet(unit?{mode:null,cat:null,lockedCat:"acfa",type:null,view:"acfa",unit:true,domain:nodeDomainId(n)||domains[0]?.id,parentId:n?.id||null}:deviceWizard?initDeviceWizard(c):{
      mode:serverOnly?"server-add":null,
      existing,cat:svcP?preset:null,lockedCat:svcP?preset:null,type:null,
      view:svcP?"sys":c.view,
      domain:c.domain?.id||(handOf(n,"domain")?n.id:null)||(n?.type==="unalloc"?n.domainId:null)||domains[0]?.id,
      server:serverOnly?null:(c.server?.id||null),
      folder:serverOnly?null:((handOf(c.node,"folder")?c.node.id:selFolder)||null),
      parentId:serverOnly?null:(c.parent?.id||null),
      serverOnly,
      ipPhase:null,ipText:"",ipRows:null,ipBad:[],ipMsg:"",ipPick:new Set(),ipFail:{}
    });
  wsSet(1);
  wizObjShow(deviceWizard,!!serverOnly);
  if(deviceWizard)refreshDeviceSearch();
}
function wizObjShow(deviceWizard=false,serverOnly=false){
  document.getElementById("wizDr").classList.toggle("device-wizard",deviceWizard);
  document.getElementById("wizDr").classList.toggle("server-add",serverOnly);
  document.querySelector("#wiz .df").style.display="";
  document.getElementById("wiz").classList.add("open");
  wd();
}
// Поля шага «Куда и параметры» живут в разметке: перед перерисовкой и сохранением забираем их в состояние
const WIZ_OBJ_FIELDS=["wizName","wizPath","wizObjIp","wizSmtp","wizUnitModel","wizSpkMode","wizSpkVol","wizKbModel"];
function wizObjGrab(){
  if(wizd.drawn!==2)return;
  wizd.vals=wizd.vals||{};
  WIZ_OBJ_FIELDS.forEach(id=>{const el=document.getElementById(id);if(el)wizd.vals[id]=el.value});
}
function wizObjVal(id,def){return escHtml(wizd.vals?.[id]??def)}
function refreshUnallocInWizard(domainId){
  if(!(document.getElementById("wiz").classList.contains("open")&&wizd.mode==="server-add")){refreshUnalloc(domainId);return}
  unitsAll({implements:"vms.server/1"}).then(list=>{
    list.map(unitRec).forEach(hwApplyServer);
    resetUnallocDisplay(domainId);
    toast("Список серверов обновлён");
    wd();
  }).catch(e=>toast(problemText(e)));
}
function chooseAdd(mode,cat,type){
  if(wizd.mode!==mode||wizd.cat!==(cat||null)||wizd.type!==(type||null))wizd.vals={};
  wizd.mode=mode;wizd.cat=cat||null;wizd.type=type||null;wizd.drawn=0;
  if(mode!=="object"){wizd.server=null;wizd.parentId=null}
  wd();
}
function wizBack(){
  if(wizd.mode==="server-add"){wizd.srvStep=0;wd();return}
  if(wizd.mode==="device-add"){wizd.planStep=0;renderDeviceWizard();return}
  if(ws>1){wsSet(ws-1);wd()}
}
function wizStepGo(i){
  i=+i;
  if(wizd.mode==="server-add"){wizd.srvStep=i;wd();return}
  if(wizd.mode==="device-add"){wizd.planStep=i;renderDeviceWizard();return}
  wsSet(i+1);wd();
}
function wizCancel(){
  if(wizd?.mode==="server-add"){wzCancel("srv");return}
  if(wizd?.mode==="device-add"){wzCancel("plan");return}
  wzCancel("obj");
}
function wizChromeSync(key,size){
  const box=document.getElementById("wizDr");
  return{was:wzFitSt.has(box)?box.getBoundingClientRect():null,fit(){wzSize(box,size);wzFit(box,this.was,key)}};
}
const SRV_STEPS=[{t:"Какие серверы"},{t:"Проверка"}];
const OBJ_STEPS=[{t:"Что добавить"},{t:"Куда и параметры"}];
const DEV_STEPS=[{t:"Что добавить"},{t:"План"}];
// Окно одно: серверы из сети и серверы по адресам — строки одного списка с одной кнопкой.
// Шагов и «Назад» нет: поле адресов всегда на виду и не очищается, опросил не то — поправил и опросил снова.
// Адреса серверов приходят таблицей, поэтому поле принимает весь список сразу.
function srvDid(){return wizd.domain||domains[0]?.id}
function ipBulkText(){
  const el=document.getElementById("wizIps");
  return el?el.value:(wizd.ipText||"");
}
function ipTextSet(el){
  wizd.ipText=el.value;
  el.rows=Math.min(4,el.value.split("\n").length);
}
// Enter — искать, Shift+Enter — новая строка
function ipBulkKey(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();runIpProbe()}}
function runIpProbe(){
  if(wizd.ipBusy)return;
  const w=wizd,text=ipBulkText();
  w.ipText=text;
  const{targets,bad,over}=parseIpTargets(text);
  w.ipBad=bad;
  w.ipMsg=!targets.length&&!bad.length?i18n("Указать адреса серверов"):over?`${i18n("Консоль опрашивает за один раз не больше")} ${IP_SCAN_LIMIT} ${i18n("адресов")}`:"";
  if(!targets.length){wd();return}
  // Отвечает ли адрес и заведён ли уже такой сервер — знает система: команда probe вида сервера (POST /kinds/{вид}/actions/probe;
  // вид — любой вид экрана сервера, который её объявил)
  const pk=screenActionKind("server","probe");
  if(!pk){w.ipMsg=i18n("Система не может опросить адреса. Серверы появляются сами");wd();return}
  w.ipBusy=true;wd();
  kindAction(pk,"probe",{targets:targets.map(t=>({ip:t.ip,port:t.port}))}).then(res=>{
    if(wizd!==w)return;
    w.ipRows=res.items.map(r=>({key:r.ip+":"+r.port,ip:r.ip,port:r.port,status:r.status,serverId:r.serverId,domain:domainById(r.domainId),added:false}));
    if(!w.ipPick)w.ipPick=new Set();
    // Адрес ввели нарочно: найденное отмечено сразу
    w.ipRows.filter(r=>r.status==="found").forEach(r=>w.ipPick.add(r.key));
    w.ipPhase="done";
    w.ipFail={};
    // Фильтр списка не должен прятать только что найденное
    delete listQ[srvKey()];
    resetPage(srvKey());
  }).catch(e=>{w.ipMsg=problemText(e)}).finally(()=>{w.ipBusy=false;if(wizd===w)wd()});
}
function ipClear(){
  (wizd.ipRows||[]).forEach(r=>wizd.ipPick.delete(r.key));
  wizd.ipRows=null;wizd.ipPhase=null;wizd.ipBad=[];wizd.ipMsg="";
  wd();
}
function srvKey(){return"srvadd:"+srvDid()}
// В сети — без тех, что уже показаны строкой опроса: один сервер — одна строка
function srvNetRows(){
  const known=new Set((wizd.ipRows||[]).map(r=>r.serverId).filter(Boolean));
  return unallocDisplayList(srvDid()).filter(r=>!known.has(r.id)).map(r=>({key:"srv:"+r.id,serverId:r.id,ip:r.ip,port:r.port,name:r.name,cls:r.cls,status:"found",added:r.added,net:true}));
}
function srvRowOffline(r){return servers.find(x=>x.id===r.serverId)?.online===false}
function srvRowName(r){return r.name||servers.find(x=>x.id===r.serverId)?.name||r.ip}
function srvRows(){
  return listFound({key:srvKey(),items:[...(wizd.ipRows||[]),...srvNetRows()],text:r=>[srvRowName(r),r.ip]});
}
function ipRowAddable(r){return r.status==="found"&&!r.added&&!lnkHas(r.serverId)&&(!!r.serverId||canCreateKind("server"))}
function ipRowsAddable(){return srvRows().filter(ipRowAddable)}
function ipPicked(){const set=wizd.ipPick||new Set();return ipRowsAddable().filter(r=>set.has(r.key))}
function toggleIpPick(key,on){
  if(!wizd.ipPick)wizd.ipPick=new Set();
  if(on)wizd.ipPick.add(key);else wizd.ipPick.delete(key);
  if(wizd.ipFail)delete wizd.ipFail[key];
  wd();
}
function toggleIpRow(key){toggleIpPick(key,!wizd.ipPick?.has(key))}
function toggleIpPickAll(on){
  wizd.ipPick=new Set(on?ipRowsAddable().map(r=>r.key):[]);
  wd();
}
function wizLive(w){return wizd===w&&document.getElementById("wiz").classList.contains("open")}
// okIds — чьи отпечатки уже сверены. Заведённый на повторном проходе в них не входит и сверяется отдельно
async function addProbedServers(okIds){
  const w=wizd,list=ipPicked();
  if(w.ipAdding)return;
  if(!list.length){toast("Ничего не выбрано");return}
  const did=srvDid();
  w.ipFail={};w.ipAdding=true;wd();
  const release=()=>{w.ipAdding=false;if(wizd===w)wd()};
  // Новый адрес сначала заводится (нераспределённым), затем встаёт в домен
  for(const r of list){
    if(r.serverId)continue;
    try{const[u]=await unitsCreate([{kind:kindToCreate("server",null),domainId:did,properties:{ip:r.ip,port:r.port}}]);hwApplyServer(unitRec(u));r.serverId=u.uid}
    catch(e){w.ipFail[r.key]=problemText(e)}
  }
  // Окно закрыли, пока заводили: заведённые остаются нераспределёнными, без просмотра в домен их не ставим
  if(!wizLive(w)){release();return}
  const srv=r=>servers.find(x=>x.id===r.serverId);
  list.filter(r=>r.serverId&&!srv(r)).forEach(r=>{w.ipFail[r.key]=i18n("Сервер не найден")});
  const ready=list.filter(srv);
  const unseen=ready.map(srv).filter(x=>x.fingerprint&&!okIds?.has(x.id));
  if(unseen.length){
    release();
    askFingerprints(unseen,()=>addProbedServers(new Set([...(okIds||[]),...unseen.map(x=>x.id)])));
    return;
  }
  let n=0,m=0;
  try{
    const res=ready.length?await serversAssign(ready.map(r=>({s:srv(r),domainId:did,allocated:true,gate:true}))):{done:[],failed:[],waiting:[]};
    res.done.forEach(placeInDomain);
    n=res.done.length;m=res.waiting.length;
    res.waiting.forEach(x=>{const r=ready.find(y=>y.serverId===x.uid);if(r)w.ipPick.delete(r.key)});
    srvLicLoad(did,true);
    const doneIds=new Set(res.done.map(x=>x.id));
    ready.filter(r=>doneIds.has(r.serverId)).forEach(r=>{r.added=true;w.ipPick.delete(r.key)});
    res.failed.forEach(f=>{
      const r=ready.find(x=>x.serverId===f.serverId);
      if(r)w.ipFail[r.key]=problemText(f.code,servers.find(x=>x.id===f.serverId));
    });
  }catch(e){toast(problemText(e))}
  const bad=Object.keys(w.ipFail).length;
  if(m)toast(bad?bridgeT("Добавлено серверов: {n} · ждут связи: {m} · не добавлено: {k}",{n,m,k:bad}):bridgeT("Добавлено серверов: {n} · ждут связи: {m}",{n,m}));
  else if(n||bad)toast(bad?`${i18n("Добавлено серверов")}: ${n} · ${i18n("не добавлено")}: ${bad}`:n===1?"Сервер добавлен":`Добавлено серверов: ${n}`);
  release();
  // Всё добавилось или ждёт связи — мастеру больше нечего показать. Что не добавилось, остаётся на проверке с причиной
  if((n||m)&&!bad){wzDrop("srv");if(wizLive(w)){closeWizard();paint()}}
}
function srvAddrHtml(){
  if(!screenActionOn("server","probe"))return"";
  const msg=[wizd.ipMsg,(wizd.ipBad||[]).length?`${i18n("Не распознано")}: ${wizd.ipBad.join(", ")}`:""].filter(Boolean).join(". ");
  return`<div class="srv-addr">
    <label class="srv-lbl" for="wizIps">${i18n("Адреса серверов")}</label>
    <div class="srv-addr-row">
      <textarea class="ip-bulk-ta" id="wizIps" rows="${Math.min(4,(wizd.ipText||"").split("\n").length)}" spellcheck="false" placeholder="10.30.0.12, 10.30.0.20-40, 10.30.1.0/24" ${onEv("input",["ipTextSet",onEv.el])} ${onEv("keydown",["ipBulkKey",onEv.event])}>${escHtml(wizd.ipText||"")}</textarea>
      <button type="button" class="btn" ${wizd.ipBusy?`data-loading aria-busy="true" aria-disabled="true"`:""} ${onEv("click",["runIpProbe"])}>${i18n(wizd.ipBusy?"Опрашиваем…":"Найти")}</button>
    </div>
    ${msg?`<p class="srv-bad" role="alert">${escHtml(msg)}</p>`:`<p class="srv-hint">${i18n("IP, диапазон или подсеть, можно списком. Порт указывают через двоеточие. Порт по умолчанию — 20111.")}</p>`}
  </div>`;
}
function srvRowHtml(r){
  const on=ipRowAddable(r),fail=wizd.ipFail?.[r.key];
  const chk=on?`<span class="unalloc-chk"><input type="checkbox" aria-label="${escHtml(i18n("Выбрать")+" "+(r.ip||srvRowName(r)))}" ${wizd.ipPick?.has(r.key)?"checked":""} ${onEv("click",onEv.stop)} ${onEv("change",["toggleIpPick",`${r.key}`,onEv.checked])}></span>`:`<span class="unalloc-chk"></span>`;
  const sub=[r.ip&&srvRowName(r)!==r.ip?r.ip:"",r.port&&r.port!==20111?`${i18n("порт")} ${r.port}`:"",r.cls?i18n(r.cls==="camera"?"камера":"сервер"):""].filter(Boolean).join(" · ");
  const go=id=>`<button type="button" class="btn s" ${onEv("click",onEv.stop,["goAddedServer",`${id}`])}>${i18n("Перейти")}</button>`;
  const cls={found:"ok",dead:"dead","in-domain":"dup"};
  const st=r.added?`<span class="unalloc-added"><span class="unalloc-added-st">${i18n("Добавлен")}</span>${go(r.serverId)}</span>`
    :lnkHas(r.serverId)?`<span class="ip-st dup">${i18n("Ждёт связи")}</span>`
    :fail?`<span class="ip-st bad">${escHtml(fail)}</span>`
    :r.status==="in-domain"?`<span class="unalloc-added"><span class="ip-st dup">${escHtml(probeLabel(r))}</span>${go(r.serverId)}</span>`
    :r.status==="found"&&!r.serverId&&!canCreateKind("server")?`<span class="ip-st dead">${i18n("Здесь нельзя добавить сервер по адресу")}</span>`
    :r.net?"":`<span class="ip-st ${cls[r.status]||""}">${escHtml(probeLabel(r))}</span>`;
  return`<div class="it${on?"":" srv-off"}"${on?` ${onEv("click",["toggleIpRow",`${r.key}`])}`:""}>${chk}<span>${ic("server")}</span>
    <span style="flex:1;min-width:0">${escHtml(srvRowName(r))}${sub?`<small>${escHtml(sub)}</small>`:""}</span>${st}</div>`;
}
function srvListHtml(){
  const did=srvDid(),how="unalloc:"+did,key=srvKey(),rows=srvRows();
  const probed=wizd.ipRows||[],netAll=srvNetRows(),page=pageSlice(key,rows);
  const pAddr=page.filter(r=>!r.net),pNet=page.filter(r=>r.net);
  const counts=["found","in-domain","dead"].map(k=>{
    const n=probed.filter(r=>r.status===k).length;
    return n?`${escHtml(probeLabel({status:k,domain:{name:"…"}}).replace(/ «…»$/,"")).toLowerCase()}: ${n}`:"";
  }).filter(Boolean).join(", ");
  const addrCap=`<div class="srv-cap"><b>${i18n("По адресам")}</b><span>${i18n("опрошено")} ${probed.length}${counts?` · ${counts}`:""}</span><button type="button" class="ch-act" ${onEv("click",["ipClear"])}>${i18n("Убрать")}</button></div>`;
  const netCap=`<div class="srv-cap"><b>${i18n("В сети")}</b><span>${netAll.length||""}</span><button type="button" class="ch-act" data-tip="${i18n("Обновить список")}" ${onEv("click",["refreshUnallocInWizard",`${did}`])}>${lu("refresh-cw")}${i18n("Обновить")}</button></div>`;
  const q=(listQ[key]||"").trim();
  const netEmpty=!netAll.length&&!q?`<p class="srv-empty">${i18n(screenActionOn("server","probe")?"Консоль не нашла серверы в сети. Ввести адреса выше.":"Консоль не нашла серверы в сети.")}</p>`:"";
  const none=q&&!rows.length?`<p class="srv-empty">${i18n("Ничего не найдено")}</p>`:"";
  const showNet=pNet.length||!netAll.length;
  return(pAddr.length?addrCap+pAddr.map(srvRowHtml).join(""):"")
    +(showNet&&!none?netCap+pNet.map(srvRowHtml).join("")+netEmpty:"")+none;
}
function srvHeadHtml(){
  const did=srvDid(),key=srvKey(),how="unalloc:"+did,add=ipRowsAddable(),picked=ipPicked().length;
  const total=(wizd.ipRows||[]).length+srvNetRows().length;
  if(!total)return"";
  const box=`<label class="unalloc-all"><input type="checkbox" ${add.length&&picked===add.length?"checked":""} ${add.length?"":"disabled"} ${onEv("change",["toggleIpPickAll",onEv.checked])}><span>${i18n("Выбрать все")}</span></label>`;
  return`<div class="srv-hd">${box}${total>6||(listQ[key]||"").trim()?listSearchHtml(key,"Имя или IP в списке…",how):""}</div>`;
}
function renderServerAdd(){
  const did=srvDid(),key=srvKey(),how="unalloc:"+did,n=ipPicked().length,wbd=document.getElementById("wbd"),st=viewState(wbd);
  if(wizd.srvStep&&!n&&!wizd.ipAdding)wizd.srvStep=0;
  const step=wizd.srvStep||0,wn=document.getElementById("wn"),wb=document.getElementById("wb");
  const ch=wizChromeSync("srv"+step,"l");
  document.getElementById("wizDr").classList.toggle("server-add",!step);
  document.getElementById("wst").innerHTML=wzBarHtml(SRV_STEPS,step,i=>!i||n>0,["wizStepGo"],true);
  wb.style.display=step?"":"none";wb.textContent=i18n("Назад");
  wn.textContent=step?`${i18n("Добавить")} ${n} ${i18n(plural(n,"сервер|сервера|серверов"))}`:i18n("Далее");
  // F89: в лицензии нет места или отмечено больше свободных мест — кнопка неактивна, причина в подвале
  const why=srvLicWhy(did,ipPicked());
  wn.disabled=!n||!!wizd.ipAdding||!!why;
  if(why)wn.dataset.tip=why;else delete wn.dataset.tip;
  document.getElementById("wizFoot").classList.toggle("wiz-lic",!!why);
  document.getElementById("wizFoot").innerHTML=why?`${lu("triangle-alert")} <span class="srv-lic-why">${escHtml(why)}</span> <button type="button" class="ch-act" ${onEv("click",["srvLicOpen"])}>${i18n("Открыть лицензии")}</button>`
    :escHtml(n?`${i18n("Выбрано")} ${n} · ${i18n("в домен")} «${locName(domainById(did)||{})}»`:`${i18n("Отметить серверы или ввести адреса")} · ${i18n("в домен")} «${locName(domainById(did)||{})}»`);
  if(step){
    wbd.innerHTML=srvCheckHtml(did);
  }else{
    const shown=srvRows();
    wbd.innerHTML=`${lnkHost(did)}${srvAddrHtml()}${srvHeadHtml()}<div class="srv-list">${srvListHtml()}</div>`
      +(shown.length?`<div class="tfoot tfoot-flat">${pagerHtml(key,shown.length,how,"сервер|сервера|серверов")}</div>`:"");
    restoreView(wbd,st);
  }
  ch.fit();
  if(wizd.ipFocus){wizd.ipFocus=false;document.getElementById("wizIps")?.focus()}
  wzSave("srv");
}
// Последний шаг и есть план: ничего ещё не добавлено, здесь видно всё, что произойдёт
function srvCheckHtml(did){
  const list=ipPicked(),fail=wizd.ipFail||{};
  const tr=list.map((r,i)=>`<tr><td class="bk-num">${i+1}</td><td>${escHtml(srvRowName(r))}</td><td>${escHtml(r.ip||"—")}${r.port?`:${r.port}`:""}</td><td>${i18n(r.net?"Из сети":"По адресу")}</td><td>${fail[r.key]?`<span class="dl-warn">${lu("triangle-alert",11)} ${escHtml(fail[r.key])}</span>`:srvRowOffline(r)?i18n("Нет связи: войдёт в домен, когда появится связь"):i18n("будет добавлен")}</td></tr>`).join("");
  return`<p class="dc-total"><b>${list.length}</b> ${i18n(plural(list.length,"сервер|сервера|серверов"))} ${i18n("в домен")} <b>«${escHtml(locName(domainById(did)||{}))}»</b></p>
    <table class="bk-table"><thead><tr><th>#</th><th>${i18n("Сервер")}</th><th>${i18n("Адрес")}</th><th>${i18n("Откуда")}</th><th>${i18n("Что будет")}</th></tr></thead><tbody>${tr}</tbody></table>
    <p class="sub dc-note">${i18n("Перед добавлением консоль покажет отпечатки сертификатов каждого нового сервера для сравнения.")}</p>`;
}
// Нужен ли родитель: вид не создаётся в корне (createParents без null). Единицу СКУД заводят под СКУД и в мастере
function needsParent(type){
  const cp=KINDS.get(type)?.createParents;
  return(cp?!cp.includes(null):["acfa_sensor","acfa_lock","acfa_fence"].includes(type))||!!wizd.unit;
}
// Родитель единицы — объекты видов из createParents: acfa и контроллер, домофон-камера, регистратор; реле — в СКУД
function parentOpts(type){
  const cp=KINDS.get(type)?.createParents,out=[];
  walkAll(d=>{
    if(nodeDomainId(d)!==wizd.domain)return;
    if(cp?cp.includes(nodeKind(d)):type==="acfa"?handOf(d,"acfa"):type==="relay"?typeIn(d,ACS_TYPES):typeIn(d,["acfa","camera","ipsrv"]))out.push(d);
  });
  return out;
}
function unitStepHtml(){
  const label=WIZ[wizd.cat]?.types.find(t=>t[0]===wizd.type)?.[1]||"Объект",opts=parentOpts(wizd.type);
  if(!wizd.parentId||!opts.some(o=>o.id===wizd.parentId))wizd.parentId=opts[0]?.id||null;
  const tpls=wizd.parentId?unitOptionsOf(find(wizd.parentId).n).filter(o=>o.type===wizd.type):[];
  return`<div class="wsec">${i18n("Куда добавить")}</div><div class="g"><div><label>${i18n("Родительский объект")}</label><select id="wizParent" ${onEv("change",["wizParentSet",onEv.value])}>
    ${opts.length?opts.map(o=>`<option value="${o.id}" ${o.id===wizd.parentId?"selected":""}>${escHtml(locName(o))} (${escHtml(i18n(LB[o.type]))})</option>`).join(""):`<option value="">${i18n("Нет подходящих объектов")}</option>`}</select></div></div>
    <div class="wsec">${i18n("Параметры")}: ${escHtml(i18n(label))}</div><div class="g">
    <div><label>${i18n("Имя")}</label><input id="wizName" value="${wizObjVal("wizName",`${i18n("Новый")} ${i18n(label).toLowerCase()}`)}"></div>
    <div><label>${i18n("Адрес")}</label><input id="wizPath" value="${wizObjVal("wizPath","")}"></div>
    ${tpls.length?`<div><label>${i18n("Шаблон")}</label><select id="wizUnitModel">${tpls.map(o=>`<option value="${escHtml(o.model)}" ${o.model===wizd.vals?.wizUnitModel?"selected":""}>${escHtml(o.name)}</option>`).join("")}</select></div>`:""}</div>`;
}
function unitAdd(){
  if(!wizd.parentId){toast("Нет подходящего родительского объекта");return}
  const parent=find(wizd.parentId).n,name=document.getElementById("wizName")?.value.trim()||"Новый объект",path=document.getElementById("wizPath")?.value.trim(),model=document.getElementById("wizUnitModel")?.value;
  if(wizd.adding)return;
  const w=wizd;w.adding=true;
  const node={id:"obj"+Date.now(),type:wizd.type,name,online:true,devices:[]};
  if(path)node.path=path;
  if(model)node.model=model;
  devicesCreate([{node,domainId:nodeDomainId(parent),parentId:parent.id,folderId:null}]).then(res=>{
    if(!res.done.length){toast(problemText(res.failed[0]?.code));return}
    open.add(parent.id);selSet(res.done[0].devices[0].id);tabSet("gen");treeMatchCache.clear();searchMatchCache.clear();
    wzDrop("obj");
    document.getElementById("wiz").classList.remove("open");toast(name+" добавлен");paint();
  }).catch(e=>toast(problemText(e))).finally(()=>{w.adding=false});
}
function wizardTitle(){
  if(wizd.unit)return"Добавить единицу СКУД";
  if(wizd.mode==="device-add")return"Добавить устройство";
  if(wizd.serverOnly)return"Добавить серверы";
  if(wizd.view==="acfa")return"Добавить ACFA";
  if(wizd.lockedCat==="detsrv")return"Добавить на сервер";
  if(wizd.view==="sys"||wizd.cat==="svc")return"Добавить службу";
  return"Добавить устройство";
}
function wizardServerOptions(){
  // Черновик помнит свой домен: выделение в дереве могло уйти в другой
  const list=allocatedServers(wizd.resumed?wizd.domain:addContext().domain?.id);
  // Сервер, где такая служба уже есть и больше одной нельзя, не выбирается: выбор переходит на первый свободный
  const taken=wizSvcTaken();
  if(!wizd.server||!list.some(s=>s.id===wizd.server)||taken.has(wizd.server))wizd.server=(list.find(s=>!taken.has(s.id))||{}).id||null;
  return list;
}
// Службы, которых у сервера не больше одной: сервер отказывает отказом 422 с причиной onlyOne, а в описании вида признака
// нет. Серверы, где такая служба уже есть, консоль читает отбором GET /units по виду и показывает неактивными
const SVC_ONE_PER_SERVER=new Set(["spk"]);
function wizSvcTaken(){return SVC_ONE_PER_SERVER.has(wizKind(wizd.type))&&wizd.taken?wizd.taken:new Set()}
// Заранее читает серверы с такой службой; пока чтение идёт, все серверы активны. Ответ перерисовывает шаг
function wizSvcTakenRead(){
  const kind=wizKind(wizd.type||"");
  if(!SVC_ONE_PER_SERVER.has(kind)||wizd.takenFor===kind)return;
  const w=wizd;w.takenFor=kind;w.taken=null;
  unitsAll({kind}).then(list=>{
    if(wizd!==w||w.takenFor!==kind)return;
    w.taken=new Set(list.map(u=>u.parentId).filter(id=>serverById(id)));
    if(document.getElementById("wiz").classList.contains("open")&&w.drawn===2)wd();
  }).catch(e=>console.error("wizSvcTakenRead",e));
}
// Значения «Режима воспроизведения» динамика — из схемы вида: код и подпись x-enum-labels
function wizSpkModes(){
  const p=kindProps("spk").playbackMode||{};
  return(p.enum||[]).map(v=>[v,textOf(p["x-enum-labels"]?.[v]||v)]);
}
// Режим по умолчанию — default схемы; без него — звук на сервере (первый режим, который играет)
function wizSpkModeDef(){const p=kindProps("spk").playbackMode||{};return p.default??(p.enum||[]).find(v=>v!=="disabled")??""}
// Громкость: границы и умолчание — из схемы вида «Динамик»
function wizSpkVolErr(v){
  const p=kindProps("spk").volume||{},lo=p.minimum??0,hi=p.maximum??100;
  return/^\d+$/.test(String(v).trim())&&+v>=lo&&+v<=hi?"":i18n("Ввести число от {lo} до {hi}.").replace("{lo}",lo).replace("{hi}",hi);
}
// Куда добавить: сменили сервер или папку — родитель выбирается заново
function wizPlace(k,v){wizd[k]=v;wizd.parentId=null;wd()}
function wizParentSet(v){wizd.parentId=v}
function wd(){
  if(wizd.mode==="device-add"){renderDeviceWizard();return}
  const srv=wizd.mode==="server-add";
  document.getElementById("wizDr").classList.remove("device-wizard");
  document.getElementById("wizDr").classList.toggle("server-add",srv);
  const df=document.querySelector("#wiz .df"),foot=document.getElementById("wizFoot");
  if(df)df.classList.remove("device-footer");
  if(foot)foot.innerHTML="";
  document.getElementById("wizFootR").innerHTML="";
  df.style.display="";
  document.getElementById("wst").style.display="";
  document.getElementById("wizTools").outerHTML=wzToolsHtml(srv?"srv":"obj","wz-tools","wizTools");
  const wb=document.getElementById("wb"),wn=document.getElementById("wn");
  wn.style.display="";
  document.getElementById("wizT").textContent=i18n(wizardTitle());
  if(srv){renderServerAdd();return}
  wizObjGrab();
  const ch=wizChromeSync("obj"+ws,ws===1?"l":"m");
  document.getElementById("wst").innerHTML=wzBarHtml(OBJ_STEPS,ws-1,i=>!i||!!wizd.mode,["wizStepGo"]);
  wb.style.display=ws===1?"none":"";
  wb.textContent=i18n("Назад");
  wn.textContent=ws===2?i18n("Добавить"):i18n("Далее");
  wn.disabled=ws===1&&!wizd.mode;
  // Все серверы домена уже заняты такой службой: «Добавить» неактивна, причина — в подсказке
  const svcAll=ws===2&&(wizd.view==="sys"||wizd.cat==="svc")&&!wizd.unit,svcFull=svcAll&&allocatedServers(wizd.resumed?wizd.domain:addContext().domain?.id).every(x=>wizSvcTaken().has(x.id))&&wizSvcTaken().size>0;
  if(svcFull){wn.disabled=true;wn.dataset.tip=i18n("У сервера может быть только один динамик.")}else wn.removeAttribute("data-tip");
  const picked=WIZ[wizd.cat]?.types.find(t=>t[0]===wizd.type)?.[1];
  foot.textContent=picked?i18n(picked):i18n("Выбрать, что нужно добавить");
  let h="";
    if(ws===1){
    h+=`<div class="wsec">Тип объекта</div>`;
    Object.entries(WIZ).forEach(([cat,blk])=>{
      if(blk.view!==wizd.view||(cat==="detsrv"&&wizd.lockedCat!=="detsrv")||(wizd.lockedCat&&wizd.lockedCat!==cat&&!(wizd.lockedCat==="svc"&&blk.view==="sys")))return;
      h+=`<div style="margin-bottom:10px"><b style="font-size:12px;color:var(--mu)">${blk.label}</b>
        <div class="g" style="margin-top:6px">${blk.types.map(([id,n,d])=>`<button type="button" class="chc ${wizd.mode==="object"&&wizd.type===id?"on":""}" ${onEv("click",["chooseAdd","object",`${cat}`,`${id}`])}><b>${i18n(n)}</b><small>${i18n(d)}</small></button>`).join("")}</div></div>`;
    });
  }else if(wizd.unit){
    h+=unitStepHtml();
  }else{
    const svcFlow=wizd.view==="sys"||wizd.cat==="svc";
    const list=svcFlow?wizardServerOptions():[];
    const s=svcFlow?list.find(x=>x.id===wizd.server):deviceTarget();
    const label=WIZ[wizd.cat]?.types.find(t=>t[0]===wizd.type)?.[1]||"Объект";
    h+=`<div class="wsec">Куда добавить</div>`;
    if(svcFlow)wizSvcTakenRead();
    const kb=kbWizOn();if(kb)kbWizRead();
    const taken=svcFlow?wizSvcTaken():new Set(),allTaken=svcFlow&&!!list.length&&list.every(x=>taken.has(x.id));
    const spk=wizKind(wizd.type)==="spk";
    if(svcFlow&&!list.length)h+=`<div class="nt">Сначала добавить сервер в домен.</div>`;
    else if(!svcFlow&&!flatFolders().length)h+=`<div class="nt">Сначала создать папку в разделе «Устройства».</div>`;
    else{
      h+=svcFlow
        ?`<div class="g g-form"><div><label>Сервер</label><select id="wizServer" ${onEv("change",["wizPlace","server",onEv.value])}>
        ${list.map(x=>taken.has(x.id)?`<option value="${x.id}" disabled>${escHtml(x.name)} — ${i18n("уже есть динамик")}</option>`:`<option value="${x.id}" ${x.id===wizd.server?"selected":""}>${escHtml(x.name)} · ${x.ip||"без IP"}</option>`).join("")}</select>${wizd.kbErr?.server?`<p class="sub dev-addr-warn">${escHtml(wizd.kbErr.server)}</p>`:""}</div>`
        :`<div class="g"><div><label>Папка</label>${comboFolderHtml(wizd.folder,["wizPlace","folder"],{inline:false})}</div>`;
      h+=`</div>${allTaken?`<div class="nt">${i18n("У всех серверов домена уже есть динамик.")}</div>`:""}<div class="wsec">Параметры: ${label}</div><div class="g${svcFlow?" g-form":""}">
        <div><label>Имя</label><input id="wizName" value="${wizObjVal("wizName",spk?label:kb?kbWizNameDef():`Новый ${label.toLowerCase()}`)}"></div>
        ${kb?kbWizFields():""}
        ${spk?`<div><label>${i18n("Режим воспроизведения")}</label><select id="wizSpkMode">${wizSpkModes().map(([v,t])=>`<option value="${v}" ${v===(wizd.vals?.wizSpkMode??wizSpkModeDef())?"selected":""}>${escHtml(t)}</option>`).join("")}</select></div>
        <div><label>${i18n("Громкость")}</label><div class="gb-in"><input id="wizSpkVol" type="number" min="${kindProps("spk").volume?.minimum??0}" max="${kindProps("spk").volume?.maximum??100}" step="1" value="${wizObjVal("wizSpkVol",kindProps("spk").volume?.default??kindProps("spk").volume?.maximum??100)}"${wizd.spkErr?` class="dev-bad" aria-invalid="true"`:""}><span>${kindProps("spk").volume?.["x-ui-unit"]||"%"}</span></div>${wizd.spkErr?`<p class="sub dev-addr-warn">${escHtml(wizd.spkErr)}</p>`:""}</div>`:""}
        ${["camera","ipsrv-nvr","ipsrv-io","ipsrv-sip","ipsrv-mic","eventsrc","acfa"].includes(wizd.type)?`<div><label>IP-адрес</label><input id="wizObjIp" value="${wizObjVal("wizObjIp","192.168.1.50")}"></div>`:""}
        ${handOf(wizd,"export")?`<div><label>Папка</label><input id="wizPath" value="${wizObjVal("wizPath","D:\\Export")}"></div>`:""}
        ${handOf(wizd,"email")?`<div><label>SMTP</label><input id="wizSmtp" value="${wizObjVal("wizSmtp","")}"></div>`:""}
      </div>`;
    }
  }
  document.getElementById("wbd").innerHTML=h;
  wizd.drawn=ws;
  ch.fit();
}
function wnx(){
  if(wizd.mode==="device-add"){wizd.planStep=1;renderDeviceWizard();return}
  if(wizd.mode==="server-add"){if(wizd.srvStep)addProbedServers();else{wizd.srvStep=1;wd()}return}
  if(ws===1){
    if(!wizd.mode){toast("Выбрать, что нужно добавить");return}
    wsSet(2);wd();return;
  }
  if(wizd.unit){unitAdd();return}
  const svcFlow=wizd.view==="sys"||wizd.cat==="svc";
  const s=svcFlow?domains.flatMap(d=>d.servers).find(x=>x.id===wizd.server):deviceTarget();
  if(!s){if(kbWizOn()){wizd.kbErr={server:i18n("Выбрать сервер.")};wd()}else toast(svcFlow?"Выберите сервер":"Выберите папку");return}
  // Вид, который создают под сервером (динамик сервера), берёт сервер родителем; Email, SMS и экспорт — в корне, с serverId
  const cpKind=KINDS.get(wizKind(wizd.type))?.createParents||[],underSrv=svcFlow&&!wizd.parentId&&cpKind.includes("server")&&!cpKind.includes(null);
  if(needsParent(wizd.type)&&!wizd.parentId&&!underSrv){toast("Нет подходящего родительского объекта");return}
  const spkVol=document.getElementById("wizSpkVol");
  if(spkVol){
    wizd.spkErr=wizSpkVolErr(spkVol.value);
    if(wizd.spkErr){(wizd.vals||(wizd.vals={})).wizSpkVol=spkVol.value;wd();document.getElementById("wizSpkVol")?.focus();return}
  }
  if(wizd.adding)return;
  const w=wizd;w.adding=true;
  const rawType=wizd.type,type=rawType.startsWith("ipsrv-")?"ipsrv":rawType,subtype=rawType.startsWith("ipsrv-")?rawType.slice(6):null;
  const name=(document.getElementById("wizName")||{}).value?.trim()||"Новый объект";
  const id="obj"+Date.now(),node={id,type,name,online:true,devices:[]};
  if(subtype)node.subtype=subtype;
  const ip=(document.getElementById("wizObjIp")||{}).value?.trim();if(ip)node.ip=ip;
  const ch=(document.getElementById("wizChannel")||{}).value;if(ch!=="undefined"&&ch!=null&&ch!=="")node.ch=+ch;
  if(rawType==="export")node.path=(document.getElementById("wizPath")||{}).value||"D:\\Export";
  if(rawType==="email")node.smtp=(document.getElementById("wizSmtp")||{}).value||"";
  const parent=wizd.parentId?find(wizd.parentId)?.n:s;
  // Служба — сервера, объект — под родителем или в папке; домен — их
  if(svcFlow&&!wizd.parentId&&!underSrv)node.srvId=s.id;
  if(spkVol)node.kp={playbackMode:document.getElementById("wizSpkMode").value,volume:+spkVol.value};
  const kb=kbWizOn();
  if(kb){wizd.kbErr=null;node.kp={model:document.getElementById("wizKbModel").value,port:String(wizd.vals?.wizKbPort??(kindProps("input.keyboard").port?.examples||[])[0]??"").trim()}}
  const domainId=wizd.parentId?nodeDomainId(parent):svcFlow?SERVER_DOMAIN[s.id]:folderDomain(wizd.folder);
  devicesCreate([{node,domainId,parentId:wizd.parentId||(underSrv?s.id:null),folderId:!svcFlow&&!wizd.parentId?wizd.folder:null}]).then(res=>{
    if(!res.done.length){
      const f=res.failed[0];
      // Сервер уже занят такой службой (чтение серверов могло устареть): сервер остаётся занятым, выбор — другой
      if(f?.params?.reason==="onlyOne"){(w.taken||(w.taken=new Set())).add(s.id);toast(i18n("У сервера уже есть динамик. Выбрать другой сервер."));if(wizd===w)wd();return}
      // Отказ по полю пульта — под полем, остальное — тост
      const fld=kb?sfPointer(f?.field):"";
      if(kb&&(fld==="model"||fld==="port")){w.kbErr={[fld]:sfErrText(KINDS.get("input.keyboard")?.schema,f)};if(wizd===w)wd();return}
      toast(problemText(f?.code));return}
    const nid=res.done[0].devices[0].id;
    open.add(parent.id);selSet(nid);tabSet(kb?"btn":"gen");treeMatchCache.clear();searchMatchCache.clear();
    wzDrop("obj");
    document.getElementById("wiz").classList.remove("open");toast(kb?`${i18n("Консоль подключила пульт")} «${name}»`:name+" добавлен");paint();
  }).catch(e=>toast(problemText(e))).finally(()=>{w.adding=false});
}
// paintTreeSoon — то же, что paint, но дерево просит кадр (renderTreeSoon): событие потока об открытом объекте
// перерисовывает карточку сразу, а дерево — вместе с прочими событиями пачки
let paintTreeLater=false;
function paintTreeSoon(){paintTreeLater=true;try{paint()}finally{paintTreeLater=false}}
function paint(){if(xpZoom&&(app!=="sys"||sys!=="export"))xpZoomClose();ruleIdxDrop();renderRail();syncGoInput();if(_lastApp!==app){aside();_lastAppSet(app)}else if(paintTreeLater)renderTreeSoon();else renderTree();syncDomainChrome();renderFavs();hdModePaint();
  const ui={hw:gear,dev:gear,srvs:gear,rules:rulesUI,acc:accUI,sys:sysUI,log:logUI,exp:expUI,learn:learnUI};
  (appsShown().length?ui[app]||gear:appsNoneUI)();
  pjaHdSync();
  syncHeaderLoad();
}
function upd(){paint()}
const rsz=document.getElementById("rsz");let asideDrag=false;
rsz.onmousedown=e=>{asideDrag=true;rsz.classList.add("on");e.preventDefault()};
window.onmousemove=e=>{if(!asideDrag)return;
  const left=document.getElementById("aside")?.getBoundingClientRect().left||0;
  setAsideWidth(e.clientX-left,false);if(filtPop)placeFiltPop();if(domainPop)placeDomainPop()};
window.onmouseup=()=>{if(asideDrag)setAsideWidth(asideW,true);asideDrag=false;rsz.classList.remove("on")};
// Реестр обработчиков: функции файла, которые зовут по имени-строкой. Пишет python3 tools/onreg.py --write
onReg({addSplitMenu,changeManualChannels,changeManualInputs,changeManualType,changeManualVendor,chooseAdd,comboBlur,
  comboClick,comboInput,comboKey,comboPick,comboPop,csvDrop,
  detectManualModel:function(...a){return detectManualModel.apply(this,a)},devSendKey,downloadCsvExample,dropOver,
  faPick,faPickAll,faSetChip,faSetQ,faToPlan,foundIdInput,gbtUseRef,geoBlur,goAddedDevice,handleCsvFiles,ipBulkKey,
  ipClear,ipTextSet,manualFieldBlur,manualFieldKey,manualIdInput,manualRangePaste,openW,planAddCsv,planAddFound,
  planAddManual,planAddOne,planApply,planBulkApply,planBulkBlur,planBulkClose,planBulkIdAuto,planBulkSet,
  planBulkToggle,planClear,planDismissAdded,planEdit,planFromLanOne,planGoAdded,planHeadOpen,planIdInput,
  planLinkRemove,planOpen,planPick,planPickAll,planPickBy,planRemove,planRetry,planSendToggle,planSetFolder,
  planSetMode,planSetServer,planToggle,refreshUnallocInWizard,rowKind,runIpProbe,setCsvFilter,setCsvStatus,
  setFoundMode,setManualIpMode,toggleCsvAll,toggleCsvFiltPop,toggleCsvRow,toggleCsvSelOnly,toggleDeviceSelected,
  toggleDevPassVisibility,toggleIpPick,toggleIpPickAll,toggleIpRow,toggleSelectAllVisible,upd,updateManual,
  updateManualChannelUrl,wizBack,wizCancel,wizParentSet,wizPlace,wizSendToggle,wizStepGo,wizSvcTakenRead,wnx});
// Связи модуля: что файл берёт у других файлов набора и что отдаёт. Пишет python3 tools/esm_imports.py --write
import {_lastApp,_lastAppSet,app,asideW,BULK_NAME_TEMPLATES,CHEV_BTN,CSV_HEADER_TO_KEY,csvRecordKey,DEV_VIEW_MODES,
  DEVICE_CATALOG,DEVICE_MODELS,DEVICE_STATUS_LABELS,domainPop,filtPop,i18n,ic,isDefaultDeviceName,LB,locName,lu,onEv,
  onFn,onListen,onReg,open,searchMatchCache,sel,selFolder,selSet,setAsideWidth,sys,tabSet,treeMatchCache,typeFocused,
  typeLater,WIZ} from "./boot.js";
import {ACS_TYPES,API,can,canAdd,canCreateKind,DET_KIND_RU,domains,handCam,handOf,hasStreams,hwStreamsRead,hwVer,
  inFolders,kindAction,kindActionOn,kindHasProp,kindProps,KINDS,kindToCreate,nodeKind,NORM_RU,propLabel,
  screenActionKind,screenActionOn,servers,sfEntries,sfErrText,sfFieldHtml,sfPointer,sfWidget,textOf,typeIn,unitRec,
  unitsAll,unitsCreate,wizKind} from "./data-kinds.js";
import {devicesCreate,folderChange,hwApplyServer,hwFullAll,pluginDomainOk,pluginKindsUnder,
  problemText} from "./schema-forms.js";
import {bridgeT} from "./subsystem-pages.js";
import {appsNoneUI,appsShown,arch,archById,archDomainId,archKindLabel,archMainOk,bindArchServer,deviceDomain,
  devicePool,DOMAIN_TAB_NEEDS,domainArchives,flatFolders,folderById,folderDomain,folderPathName,lnkHas,lnkHost,
  needsMet,nodeDomainId,nofolderId,SERVER_DOMAIN,serverArchives,setDevServer,srvLicLoad,srvLicReason,
  srvLicWhy} from "./system-model.js";
import {askFingerprints,cam,find,ipsrvBaseIdentifier,ipsrvCameraVideoChannel,ipsrvOwnerNode,isUnallocated,path,
  placeInDomain,resetUnallocDisplay,serverById,serversAssign,srv,unallocDisplayList,walk,
  walkAll} from "./automation-server.js";
import {cardDiff,cardDraft,domainById,draftsParked} from "./drafts.js";
import {addContext,allocatedServers,intToIp,IP_SCAN_LIMIT,ipToInt,openAddServers,openNode,parseIpTargets,
  probeLabel} from "./net-poll.js";
import {aside,askAddWithoutCredentials,askConfirm,escHtml,hlText,matchWords,missingDeviceCredentials,
  missingManualCredentials,normText,placeDomainPop,placeFiltPop,queryWords,renderRail,setApp,syncGoInput,
  syncHeaderLoad,toast,wizOpen} from "./nav-toasts.js";
import {fld,fs,hwFlashLanding,mainSeen,renderFavs,renderTree,renderTreeSoon,restoreView,syncDomainChrome,
  viewState} from "./tree.js";
import {tctxItem,tctxPlusIcon} from "./tree-menu.js";
import {lanHost,refreshUnalloc,xpZoom,xpZoomClose} from "./export-template.js";
import {found,vis} from "./tree-slices.js";
import {learnUI} from "./learn.js";
import {gear} from "./card-tabs.js";
import {pagerHtml,pageSlice,plural,resetPage} from "./pager.js";
import {buildDeviceCsvText,lan,lanBindOf,lanDomainOf,lanIsFolder,lanNetRow,lanOpenWizard,lanPrefill,lanSysDevices,
  lanTargets,listFound,listQ,listSearchHtml,resolveGroupIdFromName} from "./tables.js";
import {drvSolve} from "./devices.js";
import {flReadBranch} from "./folders.js";
import {lstById,lstComboFetch,lstComboRows,lstEntOne,lstEntPath,lstStore} from "./detectors.js";
import {wzBarHtml,wzCancel,wzDock,wzDrop,wzFit,wzFitSt,wzSave,wzSize,wzStart,wzToolsHtml} from "./detector-wizard.js";
import {cvSrvOk,expUI} from "./video.js";
import {posDrivers,unitOptionsOf} from "./server-props.js";
import {ruleGoRule,ruleGuard,ruleIdxDrop,rulesUI} from "./rules.js";
import {hdModePaint,schById} from "./schedules-modes.js";
import {accUI} from "./access-roles.js";
import {taken} from "./access-groups.js";
import {kbWizFields,kbWizNameDef,kbWizOn,kbWizRead,sysUI} from "./system-pages.js";
import {addressDeviceDuplicate,closeWizard,configuredDevices,deviceArchiveWarning,deviceTarget,deviceTemplates,
  deviceViewMode,devListToTop,initDeviceWizard,logUI,pjaHdSync,wizardFolder,wizd,wizdSet,ws,
  wsSet} from "./journal.js";
import {applyFoundAuth,devAddedActionsHtml,devClock,devErrSentence,devFilterBlockHtml,devFilterHot,deviceAddModes,
  deviceAddParamsHtml,deviceFilterMatch,deviceSearchWhereHtml,deviceSelectedOnlyActive,deviceWizardTitle,
  devRowActions,devSearchEta,foundConnectionError,foundModelField,foundVendorField,hasLinkedArchive,lanArchFixed,
  listDeviceResults,onDeviceFiltOutside,refreshDeviceSearch,visibleDeviceResults,
  wizArchList} from "./found-filter.js";
import {autoRulesOn,camRecMotionRules,camRecRuleCreate,camRecRuleOk,recordModeLabel,recSchedules} from "./storage.js";
import {cpKind,modelOf} from "./bulk-ops.js";
import {bq} from "./assistant.js";
import {cp,opKey,toastAction} from "./queue.js";
export {acfaServerOn,addAllFoundDevices,addFoundDevice,addManualDevice,addPlan,addProbedServers,addrScheme,
  addSelectedFoundDevices,addSplitBtn,addSplitItems,addSplitMenu,asideDrag,autopopulateIpsrvChildren,catalogHas,
  catalogModels,catalogOf,catalogVendors,changeManualChannels,changeManualInputs,changeManualType,changeManualVendor,
  chooseAdd,clearDeviceSelection,cloneIpsrvChildDevices,combo,COMBO_MAX,comboArchHtml,comboArchNote,comboBlur,
  comboClick,comboClose,comboCommit,comboFind,comboFolderHtml,comboGroupHtml,comboHtml,comboInput,comboKey,comboLabel,
  comboModelHtml,comboMove,comboOnScroll,comboOpen,comboOptions,comboPick,comboPlace,comboPop,comboRebind,comboRender,
  comboSettle,comboVendorHtml,commitManualDevice,CSV_STATUS_LABELS,csvColMapFromHeader,csvDeviceNode,csvDrop,
  csvFilterFieldHtml,csvImportableRows,csvListHtml,csvPick,csvPickedRows,csvRowFrom,csvRowHasImportRequired,
  csvRowHtml,csvRowKind,csvSelChanged,csvSyncAll,csvVisibleRows,decodeCsvBuffer,detectManualModel,
  detectManualModelSet,DEV_ID_MAX,DEV_ID_RULE,DEV_STEPS,devArchIdsFor,devCardFieldHtml,devDisabledFieldHtml,
  devFootHtml,devFoundArch,devFoundMode,devFoundServer,devFoundToPlanBtnHtml,deviceCsvHtml,deviceFieldsBtnHtml,
  deviceFilterFieldHtml,deviceFocusIconSvg,deviceFoundProfileHtml,deviceHeadActionsHtml,deviceIdentifierPreview,
  deviceIdentifierValue,deviceIpsrvNodeFromCsvRow,deviceListStatusHtml,deviceManualHtml,deviceNodeFromData,
  deviceResultCard,deviceSearchHtml,deviceSearchRefreshBtn,deviceSysHtml,devIdAttrs,devIdClean,devIdFilter,devIdFocus,
  devIdMark,devIdNoteText,devPassFieldHtml,devPassIconSvg,devPassToggleBtn,devSelectedCount,devSendFocused,devSendKey,
  devSendRefocus,devTabBackHtml,devWrapCls,discoveredDeviceCount,downloadCsvExample,dropOver,EVENTSRC_NAME_HINT,
  faFolder,faLinked,faLoadAll,faLoaded,faPick,faPickAll,faQPaint,faRead,faRows,faS,faSetChip,faSetQ,faToPlan,
  finishBulkDevices,folderAddBtn,foundDeviceTypeLabel,foundFootHtml,foundIdHighlight,foundIdInput,foundIdTaken,
  foundRecordFieldHtml,foundRecordOptions,GBT_ONE_SIP,GBT_PORT,GBT_WAIT,gbtBlock,gbtCounts,gbtDefPort,gbtFormSid,
  gbtIpOk,gbtIssue,gbtKey,gbtLoadSeq,gbtNoteHtml,gbtNotePaint,gbtParse,gbtPeersLoad,gbtPeersPending,gbtRef,gbtUseRef,
  GEO_KEYS,GEO_LABEL,GEO_LIM,GEO_ROW_ERR,geoApply,geoBad,geoBlur,geoErr,geoInputHtml,geoKindOk,geoMark,geoRowErr,
  geoStr,goAddedDevice,handleCsvFiles,identifierConflict,identifierTaken,importCsvDevices,inferCsvDeviceKind,
  INPUTS_MAX,inputSensors,inputsErr,inputsNote,inputsOf,inputsRaw,IP_RANGE_MAX,ipBulkKey,ipBulkText,ipClear,ipPicked,
  ipRowAddable,ipRowsAddable,ipTextSet,ipv4Num,ipv4Str,isAutoIdentifier,isGbtVendor,isRtspVendor,manualAddrChecked,
  manualCheckPaint,manualErrHtml,manualFieldBlur,manualFieldErrors,manualFieldKey,manualHostOk,manualIdInput,
  manualIdTaken,manualIpModeHtml,manualIsGbt,manualIsRange,manualIsRtsp,manualModels,manualNode,manualNormIp,
  manualNormPort,manualPlanBlocked,manualRangeAllowed,manualRangeIps,manualRangePaste,manualRangeSumHtml,
  manualRendering,manualShowAll,manualShownErrors,manualToPlanBtnHtml,manualToPlanState,MODEL_CORE,modelAddr,
  modelAddrHintsHtml,modelAddrWarn,modelBase,modelBlockHtml,modelChanged,modelChannelCams,modelChannelsFieldHtml,
  modelChannelsNote,modelChannelsOn,modelCondMemo,modelConds,modelFields,modelHidden,modelInputsFieldHtml,
  modelInputsOn,modelMemo,modelNoAddr,modelNoCreds,modelNodeProps,modelPortSync,modelReset,modelSchema,
  modelServerName,modelSolveProps,modelSwitchHtml,modelSwitchText,modelWarnHtml,modelWarnText,needsParent,
  nextDeviceIdentifier,OBJ_STEPS,openW,paint,paintTreeLater,paintTreeSoon,parentOpts,parseCsvDeviceRows,PB_EMPTY,
  PLAN_PICKS,planAddCsv,planAddedText,planAddFound,planAddManual,planAddManualRange,planAddOne,planAddrInPool,
  planAddrKey,planAllowedArchives,planApply,planArchServer,planBtnCount,planBtnHint,planBulkAnim,planBulkAny,
  planBulkApply,planBulkBarHtml,planBulkBlur,planBulkClose,planBulkHtml,planBulkIdAuto,planBulkIdErr,planBulkIds,
  planBulkInvalid,planBulkIpErr,planBulkMotion,planBulkMoveServer,planBulkOpen,planBulkOrder,planBulkRecOptions,
  planBulkSet,planBulkToggle,planByPid,planChannelsSync,planClear,planConnError,planDefaultServer,planDismissAdded,
  planDone,planEdit,planFailIssue,planFailRows,planFindByAddr,planFixArch,planFolderBarHtml,planFootHtml,planFromLan,
  planFromLanOne,planGoAdded,planHasGeo,planHasProfile,planHasStreams,planHeadOpen,planHeadSync,planIdBad,planIdInput,
  planIdTaken,planIdTakenSet,planInDrawer,planInputsBad,planIsCam,planIsRtsp,planIssueHtml,planIssuesHtml,
  planLinkRemove,planLinksApply,planLinksHtml,planMarkAdded,planNoAddr,planNode,planOkRows,planOpen,planPanelHtml,
  planPick,planPickAll,planPickBy,planPlural,planPush,planRecRulesCreate,planRecSumHtml,planRemark,planRemove,
  planRender,planRepaint,planRetry,planRowChannels,planRowHeadHtml,planRowHtml,planRowIssues,planRowServer,
  planRowTitle,planRtspStreams,planSelKind,planSelPrune,planSelRows,planSend,planSendToggle,planSeq,planServerBarHtml,
  planServerId,planServerList,planSetField,planSetFolder,planSetMode,planSetServer,planShowsAddr,planStreamsDefault,
  planSyncRow,planSyncServer,planTabsHtml,planToggle,planTouch,planUnmark,planWarnText,posVendorSelectHtml,recApply,
  recKey,recSchedFieldHtml,recShowsSched,refreshUnallocInWizard,renderDeviceWizard,renderDeviceWizardBody,
  renderDeviceWizardFooter,renderDeviceWizardInline,renderServerAdd,resolveBulkName,rowKind,rsz,RTSP_CH_MAX,
  RTSP_CH_RE,RTSP_URLS_MAX,rtspChannelCams,rtspChannelModel,rtspChannelsHtml,rtspChannelsOf,rtspChannelUrl,
  rtspChannelUrls,rtspChPreview,rtspModelChannels,rtspUrlsHintHtml,rtspUrlsSplit,runIpProbe,schOk,
  selectableDeviceResults,selectAllDeviceResults,selectedDeviceResults,setCsvFilter,setCsvStatus,setFoundMode,
  setManualIpMode,splitCsvLine,SRV_STEPS,srvAddrHtml,srvCheckHtml,srvDid,srvHeadHtml,srvKey,srvListHtml,srvNetRows,
  srvRowHtml,srvRowName,srvRowOffline,srvRows,streamsApply,streamsHintHtml,streamsSwHtml,SVC_ONE_PER_SERVER,
  toggleCsvAll,toggleCsvFiltPop,toggleCsvRow,toggleCsvSelOnly,toggleDeviceSelected,toggleDevPassVisibility,
  toggleIpPick,toggleIpPickAll,toggleIpRow,toggleSelectAllVisible,unitAdd,unitStepHtml,upd,updateManual,
  updateManualChannelUrl,vendorKey,vendorKnownName,vendorNorm,wd,WIZ_OBJ_FIELDS,wizAddRows,wizardInlineHost,
  wizardServerOptions,wizardTitle,wizBack,wizCancel,wizChromeSync,wizFiltPaint,wizLive,wizObjGrab,wizObjShow,
  wizObjVal,wizParentSet,wizPlace,wizSendToggle,wizSpkModeDef,wizSpkModes,wizSpkVolErr,wizStepGo,wizSvcTaken,
  wizSvcTakenRead,wnx};
