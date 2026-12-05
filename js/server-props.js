if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Карточка POS-устройства (источник событий, профиль vms.pos/1) ───────────────────────────────────────────────────
// Драйверы кассы — из вида eventsrc: kinds[eventsrc].schema.properties.vendor.examples
function posDrivers(){return kindProps("eventsrc").vendor?.examples||[]}
// Подписи кодов в плане «было → станет»
const POS_ENUM_RU={protocol:{tcp:"TCP",udp:"UDP",rs232:"RS-232"},receiptSplit:{skip:"По словам начала и конца",none:"Только по словам начала"},
  parity:{none:"Нет",even:"Чётная",odd:"Нечётная"},encoding:{auto:"Windows-1251",utf8:"UTF-8",dos2win:"DOS (CP866)"},processing:{line:"Построчно",event:"По событию",json:"JSON"}};
const POS_BOOL=new Set(["ignoreCase","billsOnly","eraseOnEnd","retalix"]);
function posFmt(k,v){
  const pc=x=>Math.round(x*100);
  if(k==="overlays")return v?.length?v.map(o=>`${locName(find(o.cameraId)?.n||{name:o.cameraId})} (${i18n("слева")} ${pc(o.area.x)}, ${i18n("сверху")} ${pc(o.area.y)}, ${pc(o.area.w)}×${pc(o.area.h)} %)`).join("; "):"—";
  if(k==="receiptStartWords"||k==="receiptEndWords")return v.length?v.join(", "):"—";
  if(k==="words"&&Array.isArray(v))return v.length?v.map(w=>`${w.msg} ${w.color}/${w.bgEnabled===false?i18n("без фона"):w.bg}${w.caseSensitive?`, ${i18n("с учётом регистра")}`:""}${w.wholeLine?`, ${i18n("вся строка")}`:""}`).join("; "):"—";
  if(k==="overlayFontStyle")return Array.isArray(v)&&v.length?v.map(x=>i18n((POS_STYLES.find(y=>y[0]===x)||[,,x])[2]).toLowerCase()).join(", "):i18n("обычное");
  if(k==="overlayFontHeight")return`${Math.round(v*100)} %`;
  if(POS_ENUM_RU[k])return i18n(POS_ENUM_RU[k][v]||String(v));
  if(POS_BOOL.has(k))return i18n(v?"да":"нет");
  return null;
}
// Протокол и его поля связаны (RS-232 требует порт и скорость, у другого протокола их нет): каждая строка плана несёт всю
// группу целиком, поэтому шаг верен сам по себе, в каком бы порядке ни шли строки
const POS_PROTO_KEYS=new Set(["protocol","comPort","baudRate","parity","udpMaxPacket"]);
function posProtoSet(n){return Object.fromEntries([...POS_PROTO_KEYS].map(k=>[k,n[k]===undefined?null:n[k]]))}
// Строки плана по протоколу и его полям — одна: шаг уходит один и несёт всю группу (posProtoSet)
function posProtoText(o){
  const p=o.protocol||"tcp",x=[i18n(POS_ENUM_RU.protocol[p]||p)];
  if(p==="rs232")x.push(o.comPort,o.baudRate);
  if(p==="udp"&&o.udpMaxPacket!=null)x.push(o.udpMaxPacket);
  return x.filter(v=>v!=null&&v!=="").join(", ");
}
function posMergeProto(out,n){
  if(!handOf(n,"eventsrc")||!cardDraft?.snap)return;
  const g=out.filter(r=>r.node===n&&POS_PROTO_KEYS.has(r.key));
  if(g.length<2)return;
  const first=g.find(r=>r.key==="protocol")||g[0];
  Object.assign(first,{key:"protocol",from:cardDraft.snap.protocol,to:n.protocol,label:i18n("Приём данных"),fromT:posProtoText(cardDraft.snap),toT:posProtoText(n)});
  g.forEach(r=>{if(r!==first)out.splice(out.indexOf(r),1)});
}
const POS_STYLES=[["bold","Ж","Жирный"],["italic","К","Курсив"],["underline","Ч","Подчёркнутый"],["strikeout","З","Зачёркнутый"]];
// ── Единицы СКУД ──────────────────────────────────────────────────────────
function unitOptionsOf(n){for(let p=n;p;p=find(p.id)?.p)if(p.unitOptions)return p.unitOptions;return[]}
function unitOption(n){return n?unitOptionsOf(find(n.id)?.p||n).find(o=>o.model===n.model&&o.type===n.type)||null:null}
const UNIT_OPS={open:"Открыть",close:"Закрыть",block:"Заблокировать",arm:"На охрану",disarm:"Снять с охраны",on:"Включить",off:"Выключить"};
function unitOpLabel(x){return i18n(UNIT_OPS[x]||x)}
function unitCardHtml(n){
  const o=unitOption(n),off=n.online===false;
  const props=(o?.properties||[]).map(p=>{const v=(n.properties||{})[p.key]??p.default??p.options?.[0]??"";
    return`<div><label>${escHtml(p.key)}</label>${p.options?`<select ${onEv("change",["unitPropSet",`${n.id}`,`${p.key}`,onEv.value])}>${p.options.map(x=>`<option value="${escHtml(x)}" ${x===v?"selected":""}>${escHtml(x)}</option>`).join("")}</select>`:`<input type="number" value="${escHtml(v)}" ${onEv("change",["unitPropSet",`${n.id}`,`${p.key}`,onEv.value])}>`}</div>`}).join("");
  const ops=(can("runUnitAction")?n.operations||[]:[]).map(x=>`<button type="button" class="btn s" data-unit-op="${escHtml(x)}" ${off?`disabled data-tip="${i18n("Нет связи с устройством. Команду можно отправить, когда связь вернётся.")}"`:""} ${onEv("click",["unitRun",`${n.id}`,`${x}`])}>${escHtml(unitOpLabel(x))}</button>`).join("");
  return card(LB[n.type],`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${devFld(n,"Имя","name",n.name)}${devFld(n,"Адрес","path",n.path||"")}${pfw(n,"model",fldRo("Шаблон",o?.name||n.model||"—"))}</div>
    ${props?`<div class="g" style="margin-top:10px">${props}</div>`:""}
    ${ops?`<div${pfa(n,"operations")}><p class="sub">${i18n("Команды — для проверки настройки")}</p><div style="display:flex;gap:6px;flex-wrap:wrap">${ops}</div></div>`:""}`)+childListCard(n,{title:"Дочерние"});
}
function unitPropSet(id,k,v){const n=find(id)?.n;if(!n)return;n.properties={...(n.properties||{}),[k]:v===""||Number.isNaN(Number(v))?v:Number(v)};setD(true)}
function unitRun(id,op){
  const n=find(id)?.n;
  unitAction(id,op).then(()=>toast(`${unitOpLabel(op)}: ${i18n("выполнено")}`)).catch(e=>toast(problemText(e,n)));
}
function unitAddBtn(){return WIZ.acfa?`<button class="btn s btn-icon" aria-label="${i18n("Добавить единицу")}" data-tip="${i18n("Добавить единицу")}" ${onEv("click",["openW","unit"])}>${lu("plus")}</button>`:""}

// ── Метки серверов и тревожные виды ───────────────────────────────────────
const EVENT_RU={motion:"Движение",linecross:"Пересечение линии",abandoned:"Оставленный предмет",disappeared:"Исчезновение предмета",crowd:"Скопление людей",lpr:"Номер",silent:"Обрыв потока камеры","io.input":"Вход",text:"Текст источника",unit:"Единица СКУД"};
function chipsHtml(all,cur,fn,...args){
  const set=new Set(cur||[]);
  return`<div class="pf-chips">${[...new Set([...all,...(cur||[])])].map(x=>`<button type="button" class="pf-chip${set.has(x)?" on":""}" data-chip="${escHtml(x)}" ${onEv("click",[fn,...args,`${x}`])}>${escHtml(i18n(EVENT_RU[x]||x))}</button>`).join("")||`<span class="sub">${i18n("Не задано")}</span>`}</div>`;
}
function listToggled(list,x){const set=new Set(list||[]);set.has(x)?set.delete(x):set.add(x);return[...set]}
function listToggle(id,key,x){
  const n=find(id)?.n;if(!n)return;
  const next=listToggled(n[key],x);
  if(next.length)n[key]=next;else delete n[key];
  setD(true);paint();
}
function placeCardHtml(n){
  return card("Размещение и тревоги",`<label class="sub">${i18n("Метки серверов: где работает")}</label>${chipsHtml(refLabels,n.labels,"listToggle",`${n.id}`,"labels")}
    <label class="sub" style="display:block;margin-top:10px">${i18n("Что считать тревогой")}</label>${chipsHtml(refEvents,n.alarmKinds,"listToggle",`${n.id}`,"alarmKinds")}`);
}
function camArchRowLabel(id,i,x){
  const n=find(id)?.n,row=n?.archx?.[i-1];if(!row)return;
  const next=listToggled(row.labels,x);
  if(next.length)row.labels=next;else delete row.labels;
  setD(true);paint();
}
const REC_STATE_RU={running:"идёт",waiting:"ждёт",stopped:"остановлена",standby:"ждёт сбоя основной",pending:"не идёт",failed:"сбой"};
// Отставание replica от источника: период выбирает сервер, настройки нет
function lagText(s){return s<60?`${s} ${i18n("с")}`:s<3600?`${Math.round(s/60)} ${i18n("мин")}`:s<86400?`${Math.round(s/360)/10} ${i18n("ч")}`:`${Math.round(s/8640)/10} ${i18n("дн.")}`}
// Правило 2 версии профиля: состояние основной записи — поля камеры recordState, recordReason, replicaLagSec
function recStateOwn(n,x){
  const y=Object.assign({},x);
  if(nodeFieldOff(n,"recordState"))delete y.state;
  if(nodeFieldOff(n,"recordReason"))delete y.reason;
  if(nodeFieldOff(n,"replicaLagSec"))delete y.lag;
  return y;
}
function recStateHtml(x){
  if(!x.state&&!x.reason&&x.lag==null)return"";
  return`<div class="bk-hint" data-rec-state>${x.state?`${i18n("запись")}: ${escHtml(i18n(REC_STATE_RU[x.state]||x.state))}`:""}${x.lag!=null&&x.rec==="replica"?`<span data-rec-lag> · ${i18n("отставание")} ${escHtml(lagText(x.lag))}</span>`:""}${x.reason?` · ${escHtml(x.reason)}`:""}</div>`;
}
// Новый поток — в черновике карточки: «Применить» создаст его (camCallRun)
function streamAdd(id){
  const n=find(id)?.n;if(!n)return;
  const list=n.streams||(n.streams=[]);let k=list.length+1;while(list.some(x=>x.name===`${i18n("Поток")} ${k}`))k++;
  list.push({id:"new-"+Date.now().toString(36),name:`${i18n("Поток")} ${k}`,_new:true});
  setD(true);gear();
}
// Прототип 124: имя и к/с существующего потока — в черновик карточки камеры; «Применить» отправит строку плана streamSet
function streamSet(id,sid,k,v){
  const n=find(id)?.n;if(!n)return;
  const val=k==="fps"?Number(v):String(v).trim();
  if(k==="fps"&&!(val>0)||!val)return gear();
  draftFor(n);
  const s=(n.streams||[]).find(x=>x.id===sid);if(!s)return gear();
  s[k]=val;
  if(sel===id&&cardDraft?.id===id)dirty=true;
  gear();
}
function streamDel(id,sid){
  const n=find(id)?.n,s=camStreams(n).find(x=>x.id===sid);if(!s)return;
  // Новый поток ещё не создан на сервере: он просто уходит из черновика
  if(s._new){n.streams=n.streams.filter(x=>x.id!==sid);setD(true);gear();return}
  const key=`camstream:${id}/${sid}`;
  if(pendingDelHas(key)){toast("Консоль удалит поток после отсчёта. Чтобы отменить, нажать «Отменить» в уведомлении");return}
  // Удаление: подтверждение, затем отсчёт с «Отменить»; после отсчёта поток уходит из черновика карточки, и «Применить» удалит
  // его (camCallRun). До «Применить» поток вернут «Отменить» в блоке и «Сбросить»
  askConfirm("Удалить поток?",`<ul class="bk-del"><li>${i18n("Консоль удалит поток")} «${escHtml(s.name)}» ${i18n("после «Применить»")}</li><li>${i18n("Камера и основной поток останутся")}</li><li>${i18n("До «Применить» поток вернут «Отменить» в блоке и «Сбросить» внизу")}</li></ul>`,"",i18n("Удалить"),()=>scheduleDelete([key],{label:`${i18n("Поток")} «${s.name}»`,cancel:paint,commit:()=>{
    const n2=find(id)?.n;if(!n2||!(n2.streams||[]).some(x=>x.id===sid)){paint();return}
    if(!camCardOpenFor(id)){toast(`${i18n("Консоль не удалила поток")} «${s.name}». ${i18n("Карточка камеры закрыта. Чтобы удалить, открыть камеру и удалить снова")}`);paint();return}
    n2.streams=n2.streams.filter(x=>x.id!==sid);setD(true);paint();
    toast(`${i18n("Консоль удалит поток")} «${s.name}» ${i18n("после «Применить»")}. ${i18n("До «Применить» поток вернут «Отменить» в блоке и «Сбросить» внизу")}`);
  }}),{html:true,typeCount:1});
}
function lanTabOpen(n){
  if(!n)return false;
  if(handOf(n,"folder"))return tab==="lan";
  if(n.type==="archive")return tab==="cams"&&archSpec(n).recordModes.length>0;
  if(handOf(n,"domain"))return tab==="cams";
  return handOf(n,"server")&&!isUnallocated(n.id)&&(tab==="cams"||tab==="disk");
}
// Карточки устройства плюс «Правила автоматизации»: где оно используется, видно, не заходя в раздел правил.
function form(n){
  if(suiPage(n)&&tab==="gen")return suiCardHtml(n);
  {const h=cardForm(n,tab);if(h!=null)return h}
  if(tab==="lists"&&handOf(n,"domain"))return listsTabHtml(n);
  return tab==="topo"&&(handOf(n,"domain")||handOf(n,"server"))?g7Html(n):formBase(n)+ruleUsesFor(n)}
function storageSet(id,k,v){const n=find(id)?.n;if(!n)return;n[k]=k==="size"?gbStr(v):v;setD(true);if(k!=="size")gear()}
function formBase(n){
  if(!(lanSrvTab(n)&&(tab==="cams"||tab==="disk")))lan.away=true;
  if(isSchemaNode(n))return schemaFormHtml(n,tab);
  // Экраны ядра поверх сервера (cardCoreView): нераспределённый сервер, вкладки среза «Хранилища»
  if(cardCoreView(n)){
    if(isUnallocated(n.id)){
      const domId=unallocDomainOf(n.id),domName=domains.find(d=>d.id===domId)?.name||"—";
      return card("Нераспределённый сервер",`<div class="g">${fld("Имя",n.name)}${pfw(n,"ip",fld("IP",n.ip||""))}${pfw(n,"port",fld("Порт",n.port||20111,"number"))}</div>
        <p class="sub">Домен: <b>${domName}</b></p>
        <button type="button" class="btn pri" style="margin-top:12px;width:100%" ${onEv("click",["addToDomain",`${n.id}`,`${domId}`])}>${i18n("Добавить в домен")}</button>`);
    }
    if(tab==="stor")return archTableCard(n);
    if(tab==="edges")return eoHtml(n);
  }
  // Карточка экрана не загружена: значения узла — в unitProps, поэтому базовая форма, а не форма по схеме на n.props
  if(cardMissing(n))return baseFormHtml(n,tab);
  if(lanTabOpen(n)&&n.type!=="archive"&&!handOf(n,"domain")&&!(lanSrvTab(n)&&tab==="disk"))return lanSrvTab(n)?lanForTab(n,"cams"):lanCardHtml(n);
  if(n.type==="found")return foundCardHtml(n.domainId);
  if(n.type==="founddev")return foundDeviceCardHtml(n);
  if(n.type==="vol"){
    const a=archById(n.archId),k=archAddr(a),spec=archSpec(a);
    return card("Том хранилища",`${n.shrink!=null?`<div class="nt err" data-vol-shrink${pfa(n,"shrinkPendingBytes")}>${i18n("Объявлен меньший объём")}: ${escHtml(bytesText(n.shrink))}. ${i18n("Сервер сотрёт старые записи, поэтому нужно второе подтверждение.")} <button type="button" class="lk lk-act" ${onEv("click",["volShrinkConfirm",`${n.id}`])}>${i18n("Подтвердить…")}</button></div>`:""}${volRec(n)?`<div class="nt ok" data-vol-rec>${i18n("Том подключён с записями")}: ${protoRecText(volRec(n))}. ${i18n("Сервер не форматировал том. Форматирование удалит эти записи.")}</div>`:""}${n.state==="unfmt"&&!volRec(n)?`<div class="nt err">${i18n("Раздел не отформатирован, поэтому запись на него невозможна. Отформатировать раздел, когда вы будете готовы. Форматирование удалит все данные на диске.")}</div>`:""}<div class="nt ok">${i18n("Том хранилища")} <button type="button" class="lk" ${onEv("click",["pick",`${a.id}`])}><b>${escHtml(locName(a))}</b></button> · ${escHtml(archKindLabel(a))}</div>
      ${volFieldsHtml(a,n,["volSet",n.id])}
      ${swCol([`<div class="ln ln-sw" data-vol-enabled><div>${i18n("Том включён")}</div><div class="sw ${n.enabled===false?"":"on"}" ${onEv("click",["volEnabledToggle",onEv.el,n.id])}></div></div>`].concat(nodeFieldOff(n,"writeStopped")?[]:[`<div class="ln ln-sw" data-vol-write-stopped${pfa(n,"writeStopped")}><div>${i18n("Только чтение")}</div><div class="sw ${n.writeStopped?"on":""}" role="switch" aria-checked="${!!n.writeStopped}" ${onEv("click",["volWriteToggle",onEv.el,n.id])}></div></div>`]))}
      <div class="mx" style="margin-top:10px">
        <div class="mc"${pfa(n,"state")}><span>${i18n("Состояние")}</span><b style="font-size:14px">${escHtml(volStateText(n))}</b></div>
        <div class="mc"><span>${i18n("Томов в хранилище")}</span><b>${archVols(a).length}</b></div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
        ${k==="disk"&&n.mode==="part"&&!nodeFieldOff(n,"mode")&&volFormatCan(n)?`<button type="button" class="btn s" data-vol-format ${onEv("click",["formatVolume",`${n.id}`])} ${volFormatWhy(n)?`disabled data-tip="${escHtml(i18n(volFormatWhy(n)))}"`:""}>${i18n("Форматировать…")}</button>`:""}${spec.check&&can("runUnitAction")?`<button type="button" class="btn s" ${onEv("click",["volCheck",`${n.id}`])}>${i18n(k==="bucket"?"Проверить подключение":"Подключиться")}</button>`:""}
        <button type="button" class="btn s" data-needs="kind:volume/delete" ${onEv("click",["deleteVolume",`${n.id}`])} ${volDelWhy(n)?`disabled data-tip="${escHtml(i18n(volDelWhy(n)))}"`:""}>${i18n("Удалить том")}</button>
      </div>
      <p class="sub" style="margin-top:10px">${i18n("Глубину и шифрование задают у хранилища. У тома задают место и размер.")}</p>
      ${nodeFieldOff(n,"writeStopped")?"":`<p class="sub" data-vol-write-hint>${i18n(n.writeStopped?"Только чтение: сервер не пишет на том. Записи тома остаются в архиве и видны.":"Только чтение включают перед заменой диска: сервер больше не пишет на том, старые записи остаются видны.")}</p>`}`);
  }
  if(n.type==="gpu"){
    const sv=servers.find(x=>x.id===n.serverId),g=n.gpu||{};
    const list=gpuCameras(n.serverId);
    const dets=detectorsOnServer(n.serverId).length;
    return card("Видеоускоритель",`<div class="g">${fldRo("Модель",g.model||"—")}${fldRo("Память",g.mem||"—")}</div>
      <div class="mx" style="margin-top:10px">
        <div class="mc"><span>${i18n("Загрузка")}</span><b>${g.load??0}%</b></div>
        <div class="mc"><span>${i18n("Камер")}</span><b>${list.length}</b></div>
        <div class="mc"><span>${i18n("Детекторов")}</span><b>${dets}</b></div>
      </div>
      <p class="sub" style="margin-top:10px">${i18n("Сервер:")} <b>${escHtml(sv?locName(sv):"—")}</b>. ${i18n("Видеоускоритель выполняет детекторы камер этого сервера. Сервер детектора задают в карточке камеры на вкладке «Детекторы».")}</p>`)+
      listCard({
        key:"gpucam:"+n.id,
        title:"Камеры с детекторами на этом сервере",
        items:list,
        text:x=>[locName(x.cam),x.cam.ip,...x.dets.map(d=>locName(d))],
        row:x=>`<div class="it" ${onEv("click",["goApp","hw"],["pick",`${x.cam.id}`],["goTab","det"])}><span>${ic("camera")}</span><span>${escHtml(locName(x.cam))}<small>${x.dets.map(d=>escHtml(locName(d))).join(", ")}</small></span><span class="sub">${x.dets.length}</span></div>`,
        empty:"У этого сервера нет детекторов",
        ph:"Камера или детектор…",
        unit:"камера|камеры|камер"
      });
  }
  if(n.type==="nofolder")return folderCardHtml(flHolder(n.id));
  if(n.type==="norec"){
    const cams=unrecordedCameras(n.domainId);
    return listCard({
      key:"norec:"+n.id,
      title:"Камеры без записи",
      items:cams,
      text:c=>[locName(c),c.ip,deviceFolderNote(c.id)],
      row:c=>`<div class="it" ${onEv("click",["goApp","hw"],["pick",`${c.id}`])}><span>${ic("camera")}</span><span>${escHtml(locName(c))}<small>${escHtml(deviceFolderNote(c.id))}</small></span>${bdg(c)}</div>`,
      empty:treeUnread(n.id)?"Ищем дальше…":"Все камеры пишутся",
      ph:"Имя, IP или папка…",
      unit:"камера|камеры|камер"
    })+
      `<p class="sub">${i18n("Эти камеры работают, но у них нет архива, поэтому у них нет сервера. Архив назначают в карточке камеры на вкладке «Архив».")}</p>`;
  }
  if(handOf(n,"folder")){
    if(tab==="tbl"&&tview==="acfa"){
      const tn=tableNode();
      return card("ACFA-устройства",acfaTableHtml(tn),`<button class="btn s btn-icon" aria-label="${i18n("Добавить")}" data-tip="${i18n("Добавить")}" ${onEv("click",["openW"])}>${lu("plus")}</button>`);
    }
    return folderCardHtml(n);
  }
  if(n.type==="unalloc"){
    return card("Найденные серверы",unallocServersHtml(n.domainId),
      `<button type="button" class="ch-act" data-tip="Обновить список" ${onEv("click",["refreshUnalloc",`${n.domainId}`])}>${lu("refresh-cw")}Обновить</button>`);
  }
  if(handOf(n,"acfa")){
    const nested=!!find(n.id)?.p;
    // Виды подобъектов — из описания вида: контроллер, датчик, замок, шлейф, зона, группа зон. Вид без своей подписи в LB (зона,
    // группа зон) называет множественное число вида из /kinds
    if(tab==="kids"){const types=[...new Set(["acfa","acfa_sensor","acfa_lock","acfa_fence",...(KINDS.get(nodeKind(n))?.children||[]).filter(k=>k!=="relay").map(screenType)])];
      const kidsTitle=tp=>tp==="acfa"?"Контроллеры":HAND_SCREENS.has(tp)?LB[tp]:textOf(KINDS.get(tp)?.labelPlural||KINDS.get(tp)?.label||tp);
      return types.map(tp=>childListCard(n,{key:tp,title:kidsTitle(tp),filter:d=>d.type===tp,empty:"Подобъектов этого типа нет",head:tp==="acfa"?unitAddBtn():""})).join("")+
        `<p class="sub">ACFA-устройства (пожарная защита, СКУД): датчики, замки, шлейфы и другие подобъекты с собственной иерархией.</p>`}
    if(nested)return card("Контроллер",`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${fld("Имя",n.name)}${pfw(n,"path",fld("Адрес",n.path||""))}</div>
      <p class="sub">${i18n("Контроллер работает через родительское устройство. У контроллера нет своего подключения.")}</p>`);
    // Пробел A37: сервер корневого объекта СКУД — только чтение (x-immutable): его выбирают при добавлении
    const acfaSv=acfaServerOn()?(n.srvId?serverById(n.srvId):null):undefined;
    return card("Подключение",`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${fld("Имя",n.name)}${pfw(n,"vendor",fld("Производитель",n.vendor))}${pfw(n,"model",fld("Модель",n.model))}${pfw(n,"ip",fld("IP",n.ip))}${fldRo("MAC",n.mac||"—")}${acfaSv===undefined?"":pfw(n,"serverId",fldRo("Сервер",acfaSv?locName(acfaSv):"—").replace("<div>",`<div data-tip="${i18n("Сервер выбирают, когда добавляют объект. Потом сервер изменить нельзя.")}">`))}</div>${acfaSv===null?`<p class="sub" data-acfa-nosrv>${i18n("У объекта нет сервера. Сервер выбирают, когда добавляют объект. Потом сервер изменить нельзя.")}</p>`:""}`)+deviceFoldersCardHtml(n)}
  {const f=cardFn(n,"base");if(f)return f(n,tab)}
  if(handOf(n,"acfa_lock")||handOf(n,"acfa_sensor")||handOf(n,"acfa_fence")||(handOf(n,"relay")&&isUnitNode(n)))return unitCardHtml(n);
  if(handOf(n,"storage")&&tab==="rep")return edgeRepScreenHtml(n);
  if(handOf(n,"storage")){
    const owner=find(n.id)?.p;
    const sizeF=canWrite(n,"sizeBytes")?`<div data-card-size><label>${i18n("Объём")}</label><div class="gb-in"><input type="number" min="1" step="1" value="${gbOf(n.size)||""}" ${onEv("input",["storageSet",`${n.id}`,"size",onEv.value])}><span>${i18n("ГБ")}</span></div></div>`:fldRo("Объём",n.size||"—");
    const modeF=canWrite(n,"recordMode")?`<div data-card-mode${pfa(n,"recordMode")}><label>${i18n("Когда писать")}</label><select ${onEv("change",["storageSet",`${n.id}`,"rec",onEv.value])}>${["backup","always"].map(m=>`<option value="${m}" ${n.rec===m?"selected":""}>${i18n(ARCH_MODE_RU[m])}</option>`).join("")}</select></div>`:"";
    return card("Встроенное хранилище",`${bdg(n)}<div class="g" style="margin-top:10px">${devFld(n,"Имя","name",locName(n))}${sizeF}${modeF}</div>
      <p class="sub">${i18n(canWrite(n,"sizeBytes")?"Карта этой камеры. Консоль добавляет её сама, в списке архивов её нет. Чтобы брать записи с карты, выбрать режим «Репликация» и источник «Встроенное хранилище».":"Карта памяти или диск внутри устройства. Записи с него можно переносить в архив сервера. Для этого выбрать режим «Репликация» на вкладке «Архив» камеры.")}</p>`)+
      (owner&&handCam(owner)?card("Камера",`<div class="it" ${onEv("click",["pick",`${owner.id}`])}><span>${ic("camera")}</span><span>${escHtml(locName(owner))}<small>${i18n(recordModeLabel(owner.rec))}</small></span></div>`):"");
  }
  if(handOf(n,"kbd"))return kbHtml(n);
  if(handOf(n,"spk"))
    return card("Динамик",`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${devFld(n,"Имя","name",n.name)}${devFld(n,"Номер","channel",n.ch??"—")}${spkFields(n)}</div>${devParamsHtml(n)}${mvFieldHtml(n)}${spkTestHtml(n)}`)+spkFilesHtml(n);
  return card("Устройство",`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${devFld(n,"Имя","name",n.name)}${fldRo("Тип",i18n(LB[n.type]||n.type))}${devFld(n,"Номер","channel",n.ch??"—")}${handOf(n,"mic")?micTypeFieldHtml(n):""}</div>${devParamsHtml(n)}${mvFieldHtml(n)}${relayTestHtml(n)}`)}

// ── Порт сервера и лицензия домена: общее карточки сервера, домена и «Опций» ──
function srvPortOf(s){return Number(s.port??kindProps(nodeKind(s)).port?.default??20111)}
// Лицензия домена: карточка домена и карточка сервера берут тот же ключ, что и раздел «Опции» → «Лицензии»
// (licKeys, licData). Поэтому запас лицензий в трёх местах один и тот же.
function licOfDomain(d){if(!d)return null;const k=licKeys().find(x=>x.doms.includes(d));return k?licData(k):null}
function licCamFeat(L){return L&&L.feats.find(f=>f.code==="cameras")||null}
// Страницы «Лицензии» нет, если система не объявила listLicenses: тогда ссылок на неё тоже нет.
function licPageOn(){return sysOpts.some(o=>o.id==="lic")}
// Сколько ещё лицензий функции домен может взять: свободное в пуле, но не больше остатка своего лимита.
// «В ключе не хватает» значит то же, что «не хватает» в «Опциях»: пул ключа меньше, чем заняли все его домены.
// Домен, который занял больше своего лимита, получает «сверх лимита» — это другая беда, и слово другое.
function licDomRest(L,j,f){
  const free=f.total-f.used,lim=f.lim[j],by=f.by[j];
  // txt — для ячейки и плитки, say — для предложения в карточке сервера
  if(lim!=null&&by>lim){const t=`${i18n("сверх лимита")} ${by-lim}`;return{n:lim-by,short:true,txt:t,say:t}}
  if(free<0){const t=`${i18n("в ключе не хватает")} ${-free}`;
    return lim==null?{n:0,short:true,txt:t,say:t}:{n:0,short:true,txt:`0 · ${t}`,say:`${i18n("свободно")} 0, ${t}`}}
  const n=lim==null?free:Math.min(free,lim-by);
  return{n,short:false,txt:licTot(n),say:`${i18n("свободно")} ${licTot(n)}`};
}
function licShortState(L){
  if(L.state==="expiring")return`${i18n("Кончается через")} ${licDays(L.days)}`;
  return i18n({active:"Действует",expired:"Срок истёк",mismatch:"Ключ не подходит",
    missing:"Нет ключа",unassigned:"Не назначен доменам",offline:"Нет связи"}[L.state]||L.state);
}
// Раздел «Опции» → «Лицензии» со всеми доменами и ключами. Ключ назван — консоль прокручивает к нему и моргает им.
function licGoAll(domId,keyId){
  if(!licPageOn()){toast(i18n("Система не показывает ключи лицензий, поэтому раздела «Лицензии» нет."));return}
  navMark();goApp("sys");sys="lic";tab="gen";
  if(domId!==undefined)domainFilter=domId||"";
  renderDomainMenu();paint();
  if(keyId)licGoKey(keyId);
}
// Обратный переход: из общего раздела — на вкладку «Лицензии» самого домена
function licGoDomLic(id){
  navMark();goApp("hw");domainFilter=id;sel=id;tab="lic";open.add(id);
  renderDomainMenu();applyFiltersFromState();paint();hwFlashLanding();
}
