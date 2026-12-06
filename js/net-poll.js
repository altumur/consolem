if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Опрос сети: заглушка ─────────────────────────────────────────────────
// Настоящего запроса тут нет. Известные серверы определяются правильно, а часть
// новых адресов намеренно «не отвечает» — иначе экран выглядел бы так, будто в
// сети отзывается всё подряд. В рабочей версии заменить на реальный запрос.
function ipToInt(ip){
  const m=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip||"").trim());
  if(!m)return null;
  const o=m.slice(1).map(Number);
  if(o.some(x=>x>255))return null;
  return((o[0]<<24)>>>0)+(o[1]<<16)+(o[2]<<8)+o[3];
}
function intToIp(v){return[(v>>>24)&255,(v>>>16)&255,(v>>>8)&255,v&255].join(".")}
const IP_SCAN_LIMIT=1024;
// Разбираем то, что человек вставил из своей таблицы: список, диапазон по
// последнему октету или по полному адресу, подсеть, свой порт у адреса.
function parseIpTargets(text){
  const out=[],bad=[],seen=new Set();
  let over=false;
  String(text||"").split(/[\s,;]+/).map(t=>t.trim()).filter(Boolean).forEach(tok=>{
    if(over)return;
    const add=(ip,port)=>{
      if(over)return;
      const key=ip+":"+port;
      if(seen.has(key))return;
      if(out.length>=IP_SCAN_LIMIT){over=true;return}
      seen.add(key);out.push({ip,port,raw:tok});
    };
    let port=20111,body=tok;
    const pm=/^(.*):(\d{1,5})$/.exec(tok);
    if(pm&&ipToInt(pm[1].split("-")[0].split("/")[0])!=null){body=pm[1];port=+pm[2]||20111}
    const net=/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(body);
    if(net){
      const base=ipToInt(net[1]),bits=+net[2];
      if(base==null||bits<8||bits>32){bad.push(tok);return}
      const size=Math.pow(2,32-bits),start=(base>>>0)-((base>>>0)%size);
      const from=bits>=31?start:start+1,to=bits>=31?start+size-1:start+size-2;
      for(let v=from;v<=to&&!over;v++)add(intToIp(v),port);
      return;
    }
    const rng=/^(\d{1,3}(?:\.\d{1,3}){3})-(\d{1,3}(?:\.\d{1,3}){3}|\d{1,3})$/.exec(body);
    if(rng){
      const a=ipToInt(rng[1]);
      const b=rng[2].includes(".")?ipToInt(rng[2]):(a==null?null:((a>>>8)<<8)+ +rng[2]);
      if(a==null||b==null||b<a){bad.push(tok);return}
      for(let v=a;v<=b&&!over;v++)add(intToIp(v),port);
      return;
    }
    const one=ipToInt(body);
    if(one==null){bad.push(tok);return}
    add(intToIp(one),port);
  });
  return{targets:out,bad,over};
}
function ipHash(ip){let h=0;for(const ch of ip)h=(h*31+ch.charCodeAt(0))>>>0;return h}
function probeServer(ip,port){
  const s=servers.find(x=>handOf(x,"server")&&x.ip&&x.ip.toLowerCase()===ip.toLowerCase()&&((x.port||20111)===port));
  if(s){
    const dom=domainOf(s.id);
    if(dom)return{status:"in-domain",server:s,domain:dom};
    return{status:"found",server:s};
  }
  if(ipHash(ip+":"+port)%3===0)return{status:"dead"};
  return{status:"found",server:null};
}
function probeLabel(r){
  if(r.status==="in-domain")return i18n("Уже в домене")+" «"+locName(r.domain)+"»";
  if(r.status==="dead")return i18n("Не отвечает");
  if(r.status==="bad")return i18n("Не распознано");
  return i18n("Найден");
}
function domainSelectHtml(id,selId){
  return`<select id="${id}">${domains.map(d=>`<option value="${d.id}" ${d.id===(selId||domains[0].id)?"selected":""}>${d.name}</option>`).join("")}</select>`;
}
function allocatedServers(domainId){
  const d=domains.find(x=>x.id===domainId);
  return d?d.servers:domains.flatMap(x=>x.servers);
}
function addContext(){
  const f=find(sel),n=f?.n;
  let server=null,domain=null,parent=null;
  if(handOf(n,"domain"))domain=n;
  else if(n?.type==="unalloc")domain=domains.find(d=>d.id===n.domainId)||null;
  else if(handOf(n,"server")){
    if(!isUnallocated(n.id)){server=n;domain=domainOf(n.id)}
    else{server=n;const did=unallocDomainOf(n.id);if(did)domain=domains.find(d=>d.id===did)||null}
  }else if(n&&handOf(n,"folder")){
    parent=null;
  }else if(n&&n.type!=="unalloc"){
    server=srv(n.id);domain=server?domainOf(server.id):null;
    if(typeIn(n,["camera","channel"])||(handOf(n,"ipsrv")&&n.subtype!=="nvr")||typeIn(n,["acfa","acfa_lock"]))parent=n;
  }
  return{node:n,domain,server,parent,view:tview};
}
// Служба — Email, SMS, агент экспорта и объект сервера: динамик сервера и пульт (вид, чей родитель — сервер, SRV_SVC_TYPES).
// Динамик у камеры или IP-сервера — не служба: тип тот же, родитель другой
function isSrvSvc(n){return!!n&&SRV_SVC_TYPES.has(n.type)&&handOf(n,n.type)&&handOf(find(n.id)?.p,"server")}
function isSvc(n){return typeIn(n,SYS)||isSrvSvc(n)}
function treeKind(n){
  if(handOf(n,"det")||handOf(n,"domain")||n.type==="unalloc"||handOf(n,"folder"))return null;
  if(n.type==="archive"||n.type==="vol"||n.type==="norec"||n.type==="nofolder"||n.type==="gpu")return null;
  if(n.type==="found"||n.type==="founddev")return null;
  if(ACFA_NODE_IDS.has(n.id))return"acfa";
  if(isSvc(n))return"sys";
  return"cam";
}
function matchesType(n){
  if(!typeFilts.size)return true;
  return typeIn(n,typeFilts);
}
function isSignalOnly(n){
  return n&&(handOf(n,"server")||handOf(n,"domain"));
}
function canToggleEnabled(n){
  return n&&!typeIn(n,["domain","server","unalloc","det"]);
}
// В выборке детекторы включают и выключают вместе с остальными: своего переключателя у них в строке нет, а действие есть.
function bulkCanToggle(n){return canToggleEnabled(n)||handOf(n,"det")}
function hasNoSignal(n){
  if(!n||n.online!==false)return false;
  if(handOf(n,"server")&&isUnallocated(n.id))return false;
  return true;
}
function serverDeviceCount(s){return(s.devices||[]).filter(d=>!handOf(d,"det")&&!detSrvObj(d)).length}
function domainServerCount(d){return(d.servers||[]).length}
function infraNoSignalLabel(n){
  return handOf(n,"domain")?i18n("Нет связи с доменом"):i18n("Нет связи с сервером");
}
function ruleTmpTitle(){return i18n("Отключено по правилу (временно)");}
function treeIconHtml(n){
  // Сервер/домен без сигнала — та же иконка + красный крестик (сетка не плывёт)
  if((handOf(n,"server")||handOf(n,"domain"))&&hasNoSignal(n)){
    const tip=infraNoSignalLabel(n);
    return`<span class="ici ici-${n.type} ici-stmark ici-nosig" role="img" data-st="infra" data-st-id="${escHtml(n.id)}" aria-label="${tip}">${IC[n.type]||"•"}<span class="ici-overlay" aria-hidden="true">${IC_NOSIG_BADGE}</span></span>`;
  }
  if(handCam(n)&&n.ruleOff){
    const rt=ruleTmpTitle();
    return`<span class="ici ici-camera ici-stmark ici-ruletmp" role="img" data-st="ruletmp" data-st-id="${escHtml(n.id)}" aria-label="${rt}">${IC.camera||"•"}<span class="ici-overlay" aria-hidden="true">${IC_RULETMP_BADGE}</span></span>`;
  }
  return ic(n.type==="archive"&&archNoCams(n)?"asinc":n.type);
}
// В строке дерева — то же, простой знак маской (ict)
function treeRowIcon(n){
  if((handOf(n,"server")||handOf(n,"domain"))&&hasNoSignal(n)||handCam(n)&&n.ruleOff)return treeIconHtml(n);
  // Знак объекта сервера (динамик сервера, пульт) называет вид: подпись из /kinds
  if(isSrvSvc(n)){const t=escHtml(kindText(nodeKind(n)));return ict(n.type).replace('<span class="ici ',`<span role="img" data-tip="${t}" aria-label="${t}" class="ici `)}
  return ict(n.type==="archive"&&archNoCams(n)?"asinc":n.type);
}
function nodeStatus(n){
  const isCam=handCam(n);
  // Правило 2 версии профиля: поля состояния нет в версии сервера — оно не меняет состояние объекта на экране
  const ruleOff=isCam&&!!n.ruleOff&&!nodeFieldOff(n,"disabledByRuleId");
  const license=isCam&&!!n.licenseExceeded&&!nodeFieldOff(n,"licenseExceeded");
  // Поля enabled нет в версии сервера — объект считается включённым: так его показывает сервер без поля
  const on=(n.enabled!==false||nodeFieldOff(n,"enabled"))&&!ruleOff&&!license;
  const off=!on&&!license;
  const signal=n.online!==false;
  return{on,off,ruleOff,nosignal:on&&!signal,license};
}
function deviceStatusDotKind(n){
  if(!n||handOf(n,"server")||handOf(n,"domain"))return"";
  if(handOf(n,"ipsrv"))return hasNoSignal(n)?"bad":"";
  if(!canToggleEnabled(n))return"";
  const st=nodeStatus(n);
  if(st.license)return"warn";
  if(st.ruleOff)return"mute";
  if(st.nosignal)return"bad";
  return"";
}
// Причина «нет сигнала» — как в журнале сервера: устройство отказало во
// входе, не отвечает по сети или упал драйвер. Чинят каждую по-своему,
// поэтому в дереве она видна сразу, а не только в карточке.
const DEV_ERR={
  auth:{t:"Ошибка авторизации",s:"не авторизован",fix:"Проверить логин и пароль на вкладке «Подключение».",
    ic:`<rect x="3.5" y="7.2" width="9" height="6.3" rx="1.2"/><path d="M5.6 7.2V5.3a2.4 2.4 0 0 1 4.8 0v1.9"/>`},
  conn:{t:"Нет связи с устройством",s:"нет связи",fix:"Проверить сеть, IP-адрес и порт.",
    ic:`<path d="M6.6 9.4 5 11a2.1 2.1 0 0 1-3-3l1.6-1.6M9.4 6.6 11 5a2.1 2.1 0 0 1 3 3l-1.6 1.6M5.4 2.6l.7 1.5M2.6 5.4l1.5.7M10.6 13.4l-.7-1.5M13.4 10.6l-1.5-.7"/>`},
  drv:{t:"Внутренняя ошибка драйвера",s:"сбой драйвера",fix:"Перезапустить устройство. Если ошибка повторяется, обратиться в техническую поддержку.",
    ic:`<rect x="4.2" y="4.2" width="7.6" height="7.6" rx="1.2"/><path d="M6.6 6.6l2.8 2.8M9.4 6.6 6.6 9.4M6.2 2v2.2M9.8 2v2.2M6.2 11.8V14M9.8 11.8V14M2 6.2h2.2M2 9.8h2.2M11.8 6.2H14M11.8 9.8H14"/>`}
};
// Узел формы по схеме с кодом ручного экрана (camera, acfa) — не IP-устройство
function devIsIp(n){return handCam(n)||!isSchemaNode(n)&&(handOf(n,"ipsrv")||handOf(n,"acfa"))}
function devErr(n){
  if(deviceStatusDotKind(n)!=="bad")return null;
  return DEV_ERR[n.err]&&(devIsIp(n)||n.err==="conn")?n.err:"conn";
}
function devErrIc(code){return lu({auth:"lock",conn:"unplug",drv:"cpu"}[code]||"triangle-alert",12)}
function devErrText(n){const e=devErr(n);return e?i18n(DEV_ERR[e].t):""}
function deviceStatusDotHtml(n,tag="i",cls="d"){
  const kind=deviceStatusDotKind(n);
  if(!kind)return"";
  const titles={bad:i18n("Нет сигнала"),warn:i18n("Лицензия превышена"),mute:ruleTmpTitle()};
  const tip=titles[kind];
  const st=kind==="bad"?(devErr(n)||"conn"):{warn:"license",mute:"ruletmp"}[kind];
  return `<${tag} class="${cls} ${kind}" role="img" data-st="${st}" data-st-id="${escHtml(n.id)}" aria-label="${tip}"></${tag}>`;
}
// Прототип 39: всплывающее окно у значка статуса — что значит статус и что сделать. Окно появляется при наведении
// через 250 мс, остаётся, пока курсор на значке или на окне, закрывается по Esc и прокрутке (WCAG 1.4.13).
function stTipParts(kind,n){
  const err=k=>[`${i18n("Нет сигнала")}: ${i18n(DEV_ERR[k].t).toLowerCase()}`,i18n({auth:"Устройство не принимает логин или пароль консоли.",conn:"Устройство не отвечает по сети.",drv:"Драйвер устройства перестал работать."}[k]),i18n(DEV_ERR[k].fix)];
  if(DEV_ERR[kind])return err(kind);
  if(kind==="license")return[i18n("Лицензия превышена"),i18n("Камера недоступна, пока лицензия не освободится."),i18n("Освободить лицензию или добавить лицензии в разделе «Опции».")];
  if(kind==="ruletmp"){
    const rr=n&&typeof n.ruleOff==="string"?rules.find(x=>x.id===n.ruleOff):null;
    return[i18n("Выключена правилом"),rr?`${i18n("Правило")} «${rr.name}» ${i18n("временно выключило камеру.")}`:i18n("Правило временно выключило камеру."),i18n("Камеру включит правило. Правила настраивают в разделе «Автоматизация».")];
  }
  if(kind==="infra")return[infraNoSignalLabel(n),i18n(handOf(n,"domain")?"Консоль не получает данные от домена и показывает только свои данные.":"Консоль не получает данные от сервера."),""];
  return null;
}
let stTipT=null,stTipFor=null;
function stTipEl(){
  let el=document.getElementById("stTip");
  if(!el){el=document.createElement("div");el.id="stTip";el.className="st-tip";el.setAttribute("role","tooltip");document.body.appendChild(el)}
  return el;
}
function stTipShow(t){
  const parts=stTipParts(t.dataset.st,find(t.dataset.stId)?.n);if(!parts)return;
  const[head,what,fix]=parts,el=stTipEl();
  const mark=DEV_ERR[t.dataset.st]?`<span class="n-err e-${t.dataset.st}">${devErrIc(t.dataset.st)}</span>`:"";
  el.innerHTML=`<div class="st-tip-h">${mark}<b>${escHtml(head)}</b></div><div>${escHtml(what)}</div>${fix?`<div class="st-tip-fix">${escHtml(fix)}</div>`:""}`;
  el.classList.add("open");stTipFor=t;
  const r=t.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
  let left=Math.min(Math.max(8,r.left+r.width/2-w/2),window.innerWidth-w-8),top=r.bottom+6;
  if(top+h>window.innerHeight-8)top=r.top-h-6;
  el.style.left=Math.round(left)+"px";el.style.top=Math.round(top)+"px";
}
function stTipHide(){clearTimeout(stTipT);stTipT=null;stTipFor=null;document.getElementById("stTip")?.classList.remove("open")}
onListen(import.meta.url,document,"mouseover",e=>{
  const t=e.target.closest?.("[data-st]");
  if(t){clearTimeout(stTipT);if(t!==stTipFor)stTipT=setTimeout(()=>stTipShow(t),stTipFor?0:250);return}
  if(e.target.closest?.("#stTip")){clearTimeout(stTipT);return}
  if(stTipFor||stTipT){clearTimeout(stTipT);stTipT=setTimeout(stTipHide,200)}
});
onListen(import.meta.url,document,"keydown",e=>{if(e.key==="Escape"&&stTipFor)stTipHide()},true);
onListen(import.meta.url,document,"scroll",()=>{if(stTipFor)stTipHide()},true);
function statusMarkHtml(n){
  const e=devErr(n);
  if(e){const tip=`${i18n("Нет сигнала")}: ${i18n(DEV_ERR[e].t)}`;
    return`<span class="n-tail n-err e-${e}" role="img" data-st="${e}" data-st-id="${escHtml(n.id)}" aria-label="${tip}">${devErrIc(e)}</span>`}
  const dot=deviceStatusDotHtml(n);
  return dot?`<span class="n-tail">${dot}</span>`:"";
}
function enabledToggleHtml(n){
  if(!canToggleEnabled(n)||!canWrite(n,"enabled")||nodeFieldOff(n,"enabled"))return"";
  const on=n.enabled!==false;
  return`<div class="ln ln-sw"><div>${i18n("Включён")}</div><div class="sw ${on?"on":""}" role="switch" aria-checked="${on}" data-tip="${on?i18n("Выключить"):i18n("Включить")}" ${onEv("click",["toggleNodeEnabled",`${n.id}`,onEv.el])}></div></div>`;
}
function toggleNodeEnabled(id,el){
  const f=find(id);if(!f||!canToggleEnabled(f.n)||!canWrite(f.n,"enabled")||!el)return;
  if(typeIn(f.n,["channel"])&&!ioKidsReady(f.n))return;   // входы и выходы канала не прочитаны (F68)
  const on=el.classList.toggle("on");
  el.setAttribute("aria-checked",on?"true":"false");
  f.n.enabled=on;
  el.dataset.tip=on?i18n("Выключить"):i18n("Включить");
  setD(true);
  ioChannelCascade(f,on);
  applyFiltersFromState();
}
// Вход или выход под каналом ввода-вывода включается вместе с каналом, как в Axxon One.
// Черновик карточки входа помнит только канал и его прежнее enabled (cardDraft.ioCh), без дочерних объектов канала:
// план показывает строку «Канал: Включено» (ioChannelRows), «Сбросить» возвращает канал (cardRestore), одно «Применить»
// пишет оба объекта одной операцией. Каскад — только когда вход был выключен до черновика: вход, который уже включён
// под выключенным каналом, канал не включает. Выключение входа канал не трогает. Вход снова выключили до «Применить» —
// канал возвращается к прежнему значению.
function ioChannelCascade(f,on){
  const p=f.p;
  if(cardDraft&&cardDraft.id===f.n.id&&typeIn(f.n,["channel"])){
    // Дети канала не прочитаны — переключатель занят (ioChSwitchHtml), сюда правка не доходит
    if(ioKidsReady(f.n))ioKidsCascade(f.n,on);
    return}
  if(!cardDraft||cardDraft.id!==f.n.id||!typeIn(f.n,["sensor","relay"])||!typeIn(p,["channel"]))return;
  if(on&&cardDraft.ioCh?.id===p.id&&cardDraft.ioCh.was===true&&p.enabled===false){p.enabled=true;return}   // последний выключенный вернули — канал назад
  if(on){
    if(cardDraft.snap.enabled!==false||p.enabled!==false)return;
    if(!canToggleEnabled(p)||!canWrite(p,"enabled")||nodeFieldOff(p,"enabled"))return;
    if(!cardDraft.ioCh)cardDraft.ioCh={id:p.id,was:p.enabled};
    p.enabled=true;
    toast(`${i18n("Канал")} «${locName(p)}» ${i18n("выключен. Консоль включит канал вместе с этим объектом. Строка канала есть в плане.")}`);
  }else if(cardDraft.ioCh?.id===p.id&&p.enabled!==cardDraft.ioCh.was){
    p.enabled=cardDraft.ioCh.was;
  }else if(cardDraft.snap.enabled!==false&&p.enabled!==false&&ioKids(p).every(k=>k.enabled===false)&&canToggleEnabled(p)&&canWrite(p,"enabled")&&!nodeFieldOff(p,"enabled")){
    // Выключили последний включённый вход или выход — канал выключается вслед за ним (F68)
    cardDraft.ioCh={id:p.id,was:p.enabled!==false};
    p.enabled=false;
    toast(i18n("Канал «{имя}» останется без включённых входов и выходов. Консоль выключит канал вместе с этим объектом. Строка канала есть в плане.").replace("{имя}",locName(p)));
  }
}
// Вход перестал быть включённым не кнопкой (событие сервера перечитало ветку канала и стёрло правку входа):
// канал без входа не включаем — он возвращается к прежнему значению, строки нет
function ioChannelRows(out){
  const x=cardDraft?.ioCh,c=x&&find(x.id)?.n;if(!c)return;
  if(x.was===false&&find(cardDraft.id)?.n?.enabled===false){c.enabled=x.was;cardDraft.ioCh=null;treeMatchCache.clear();searchMatchCache.clear();renderTreeSoon();return}
  // Канал выключен вслед за последним входом, а событие вернуло вход включённым: канал назад, строки нет (F68)
  if(x.was===true&&find(cardDraft.id)?.n?.enabled!==false){c.enabled=true;cardDraft.ioCh=null;treeMatchCache.clear();searchMatchCache.clear();renderTreeSoon();return}
  if(c.enabled===x.was)return;
  out.push({node:c,key:"enabled",from:x.was,to:c.enabled,label:`«${locName(c)}»: ${i18n(CARD_PROP.enabled||"enabled")}`,
    fromT:cardFmt("enabled",x.was),toT:cardFmt("enabled",c.enabled),note:"Вслед за входом или выходом"});
}
// Сервер прислал канал заново (событие канала или его ветки): прежнее значение — от сервера, правка черновика — поверх,
// как у открытой карточки (hwFresh, cardBase.snap). Канал уже включён на сервере — строка не нужна
// Каскад живёт в черновике входа — открытом или отложенном. При полном перечитывании его возвращает draftKeepAfter (G6)
function ioChFresh(n,freshOn){
  if(hwReloading)return;
  [cardDraft,...[...TAB_DRAFT.values()].map(r=>r.draft)].forEach(d=>{
    const x=d?.ioCh;if(!x||x.id!==n.id)return;
    if(x.was===true){if(freshOn)n.enabled=false;else d.ioCh=null;return}   // канал выключен вслед за последним входом или выходом
    if(freshOn){d.ioCh=null;delete n.enabled;return}
    x.was=false;n.enabled=true;
  });
}
// Итог домена живёт кругом вида: на карточке домена — свежий, отставание пишется временем
function domainFresh(n){
  if(!can("getUnit")||Date.now()-hwReadAt<60000)return;
  hwReadAtSet(Date.now());
  API.get(`/units/${n.id}`).then(unitRec).then(r=>{const was=JSON.stringify(n.summary);n.summary=r.stateSummary||null;if(sel===n.id&&was!==JSON.stringify(n.summary)&&app==="hw")gear()}).catch(()=>{});
}
function domainLostHtml(n){return n.online===false?`<div class="nt bk-warn" id="domLost">${i18n("Нет связи с доменом. Консоль показывает только свои данные")}</div>`:""}
function domainSummaryHtml(n){
  const s=n.summary;if(!s)return"";
  const num=x=>Number(x).toLocaleString("ru-RU");
  return`<div class="nt" id="domSummary">${i18n("Всего")} ${num(s.total)} · ${i18n("без связи")} ${num(s.offline)} · ${i18n("без сигнала")} ${num(s.silent)} · ${i18n("на")} ${clockText(s.at,true)}${s.unread>0?` · <b>${i18n("данные неполные")}</b>`:""}</div>`;
}
function objectStatusNotesHtml(n){
  if(handOf(n,"domain"))return domainLostHtml(n)+domainSummaryHtml(n)+objectStatusNotesRest(n);
  return objectStatusNotesRest(n);
}
function objectStatusNotesRest(n){
  const said=n?.faultText?`<div class="nt" role="status" data-fault-text${pfa(n,"faultText")}>${escHtml(n.faultText)}</div>`:"";
  return said+objectStateNotesHtml(n);
}
function objectStateNotesHtml(n){
  const e=n&&devErr(n);
  const busyNote=n&&busyIds().has(n.id)?`<div class="nt" role="status">${i18n("Консоль выполняет групповую операцию над объектом. Изменить объект можно после конца или отмены операции")}</div>`:"";
  const errNote=e?`<div class="nt err dev-err-nt" role="status"><span class="n-err e-${e}">${devErrIc(e)}</span><span><b>${i18n("Нет сигнала")}: ${i18n(DEV_ERR[e].t)}.</b> ${i18n(DEV_ERR[e].fix)}${e==="auth"&&tab!=="gen"?` <button type="button" class="lk lk-act" ${onEv("click",["goTab","gen"])}>${i18n("К подключению")}</button>`:""}</span></div>`:"";
  if(!n||!handCam(n))return busyNote+errNote;
  const st=nodeStatus(n);let h=busyNote+errNote;
  if(st.license)h+=`<div class="nt err" role="status">${i18n("Лицензия превышена. Камера недоступна, пока лицензия не освободится.")} <button type="button" class="lk lk-act" ${onEv("click",["goApp","sys"])}>${i18n("К опциям / лицензиям")}</button></div>`;
  if(st.ruleOff){
    const rr=typeof n.ruleOff==="string"?rules.find(x=>x.id===n.ruleOff):null;
    h+=rr?`<div class="nt" role="status">${i18n("Выключена правилом")} «${escHtml(rr.name)}» ${i18n("на время")}. <button type="button" class="lk lk-act" ${onEv("click",["ruleGoRule",`${rr.id}`])}>${i18n("Открыть правило")}</button></div>`
      :`<div class="nt" role="status">${i18n("Правило временно выключило камеру. Правила настраивают в разделе")} <button type="button" class="lk" ${onEv("click",["goApp","rules"])}>${i18n("Автоматизация")}</button>.</div>`;
  }
  return h;
}
// У объекта ровно один статус. Прежнее «Включено» включало в себя и те, что
// без сигнала: один объект попадал сразу в два взаимоисключающих фильтра, и
// «Найдено» не сходилось с тем, что на экране.
function statusOf(n){
  if(isSignalOnly(n))return hasNoSignal(n)?"nosignal":"run";   // сервер и домен знают только про связь
  const st=nodeStatus(n);
  if(st.license)return"license";
  if(!st.on)return"off";                                        // выключен оператором или правилом
  return st.nosignal?"nosignal":"run";
}
// «nosignal:auth» — «нет сигнала» с этой причиной.
function statusIs(n,id){
  const[st,why]=String(id).split(":");
  return statusOf(n)===st&&(!why||devErr(n)===why);
}
function matchesStatus(n){
  if(!statusFilts.size)return true;
  return[...statusFilts].some(id=>statusIs(n,id));              // ИЛИ по выбранным
}
function treeCountVal(n,shownLen){
  if(hasSliceContext()&&typeIn(n,["server","domain","ipsrv"]))return sliceParentCount(n.id);
  if(handOf(n,"server"))return hasNoSignal(n)?0:(shownLen||serverDeviceCount(n));
  if(handOf(n,"domain"))return hasNoSignal(n)?0:(shownLen||domainServerCount(n));
  if(handOf(n,"ipsrv"))return shownLen||serverDeviceCount(n);
  return 0;
}
function treeCntSlot(n,shownLen,expanded){
  // Фиксированная колонка числа — выравнивает статусы у устройств
  const typed=!typeFilts.size||matchesType(n);
  const stated=!statusFilts.size||matchesStatus(n);
  let v=0;
  if(!expanded&&((!typeFilts.size&&!statusFilts.size)||(typed&&stated)))v=treeCountVal(n,shownLen)||0;
  return`<span class="n-cnt">${v||""}</span>`;
}
function treeStatusSlot(n){
  const empty=`<span class="n-tail"></span>`;
  const typed=!typeFilts.size||matchesType(n);
  const stated=!statusFilts.size||matchesStatus(n);
  if((typeFilts.size||statusFilts.size)&&!(typed&&stated))return empty;
  if(handOf(n,"server")||handOf(n,"domain"))return empty;
  if(handCam(n)&&n.ruleOff)return empty;
  if(handOf(n,"ipsrv")||canToggleEnabled(n))return statusMarkHtml(n)||empty;
  return empty;
}
// Причина «нет сигнала» словом — перед IP: значок стоит в колонке статуса,
// а IP и счётчики остаются ровной колонкой.
// Прототип 39: причину «нет сигнала» строка показывает только значком в колонке статуса (statusMarkHtml).
// Слово — в окне у значка (stTip), в подсказке строки (treeRowTip) и в карточке.
function treeRowMeta(n,q,shownLen,expanded,ctx,tagsX=""){
  // Справа: теги (IP…) → число → статус — как на макете
  const st=treeStatusSlot(n);
  return treeTail({tags:tagsX+treeAttrTags(n,q),cnt:treeCntSlot(n,shownLen,expanded),status:st,acts:n.id,ctx});
}
// В какой срез попадает объект. treeKind знает три рода — камеры, ACFA и
// службы; срез «Все» берёт их все, остальные по одному, а срез «Серверы»
// показывает не устройства, а состав сервера.
function inSlice(n){
  if(slice==="arch")return n.type==="archive"||n.type==="vol"||(handOf(n,"server")&&!isUnallocated(n.id));
  if(slice==="det")return handCam(n)||handOf(n,"det");
  const k=treeKind(n);
  if(!k)return false;
  if(slice==="cam")return k==="cam";
  if(slice==="acfa")return k==="acfa";
  // «Все» — всё, что живёт на сервере: камеры в его архивах и службы.
  // «Серверы» — опись самого сервера, камеры туда не разворачиваются.
  return slice==="all"?(k==="cam"||k==="sys"):k==="sys";
}
function selfInView(n){
  if(handOf(n,"domain")||n.type==="unalloc"||handOf(n,"folder"))return false;
  // «Детекторы» при статусе: статус у детектора, камера показана только ради своих детекторов
  if(slice==="det"&&handCam(n)&&statusFilts.size)return false;
  // Встроенное хранилище — дочерняя строка камеры или канала регистратора:
  // видно, у кого есть карта памяти или диск, без захода в карточку.
  return matchesDomain(n)&&inSlice(n)&&matchesType(n)&&matchesStatus(n);
}
function filtKey(){return[...typeFilts].sort().join(",")+"|"+[...searchFields].sort().join(",")+"|"+[...statusFilts].sort().join(",")+"|"+strictIdSearch+"|"+domainFilter}
function hasTreeIn(n){
  if(treeHidQ(n))return false;
  const key=slice+"|"+group()+"|"+filtKey()+"|"+n.id;if(treeMatchCache.has(key))return treeMatchCache.get(key);
  // Встроенный детектор работает на камере и стоит под ней; серверный — под GPU и в срезе «Детекторы»
  if(handOf(n,"det")&&slice!=="det")return!!n.builtin&&(slice==="all"||slice==="cam")&&matchesDomain(n)&&matchesStatus(n)&&matchesType(n);
  const hit=selfInView(n)||kids(n).some(hasTreeIn);
  treeMatchCache.set(key,hit);return hit;
}
// Прототип 65: регистратор в папке показывает только камеры этой папки; камера, чей регистратор лежит в той же папке,
// стоит под ним, а не второй строкой
function ipsTreeKids(n,ctx,k){
  if(!handOf(n,"ipsrv")||!ctx||!String(ctx).startsWith("f:"))return k;
  const f=folderById(String(ctx).slice(2));if(!f)return k;
  // Камера этой папки стоит здесь. Камера другой папки стоит там, поэтому здесь её нет.
  // Камера без своей папки других мест не имеет: она остаётся под регистратором, иначе пропадёт из дерева
  return k.filter(d=>!handCam(d)||f.items.includes(d.id)||!foldersOfDevice(d.id).length);
}
function ipsUnderOwnerIn(d,f){if(!handCam(d))return false;const o=ipsrvOwnerNode(d);return!!o&&f.items.includes(o.id)}
// Внешний распознаватель и мультикамерный трекер — объекты среза «Детекторы», в дереве оборудования их нет (F63)
function treeKids(n){return(n.devices||[]).filter(d=>(!handOf(d,"det")||d.builtin)&&!detSrvObj(d)&&hasTreeIn(d))}
function hasTreeKids(n){return treeKids(n).length>0}
// Число объектов среза под каждым родителем, независимо от раскрытия ветвей.
// Set не даёт считать объект дважды при нескольких вхождениях в папки.
const sliceBranchCounts=new Map();
function hasSliceContext(){return["cam","acfa","arch","det"].includes(slice)}
function sliceParentCount(id){return sliceBranchCounts.get(id)?.size||0}
function sliceParentClass(id){return hasSliceContext()&&!sliceParentCount(id)&&!sliceUnread(id)?" n-slice-empty":""}
function retainEmptySliceParents(){return hasSliceContext()&&!qval()&&!typeFilts.size&&!statusFilts.size}
function detSliceHit(n,p,q){return(handOf(n,"det")||detSrvObj(n))&&(matchesSearch(n,q)||(handCam(p)&&matchesSearch(p,q)))}
function prepareSliceBranches(){
  sliceBranchCounts.clear();
  if(!hasSliceContext())return;
  const q=qval();
  const add=(id,target)=>{if(!id)return;if(!sliceBranchCounts.has(id))sliceBranchCounts.set(id,new Set());sliceBranchCounts.get(id).add(target)};
  walkSliceObjects((n,p)=>{
    if(slice==="arch"){
      if(n.type!=="archive"||!matchesStatus(n)||!matchesSearch(n,q))return;
      add(archDomainId(n),n.id);add(n.server,n.id);return;
    }
    if(typeIn(n,["domain","server","unalloc","folder"]))return;
    if(slice==="det"?!matchesStatus(n)||!detSliceHit(n,p,q):!selfInView(n)||!matchesSearch(n,q))return;
    const ancestry=path(n.id),camera=ancestry.find(x=>handCam(x)),sv=cameraTreeServer(n.id);
    add(deviceDomain(n.id)||domainOf(sv?.id)?.id,n.id);add(sv?.id,n.id);
    ancestry.slice(0,-1).forEach(parent=>add(parent.id,n.id));
    const own=treeFoldersOf(n.id);
    own.forEach(f=>folderPath(f.id).forEach(parent=>add(parent.id,n.id)));
    if(!own.length)add(nofolderId(deviceDomain(n.id)),n.id);
    if(camera){if(isRecording(camera))add(camera.arch,n.id);else if(!camera._row||camera._nr)add(norecId(deviceDomain(camera.id)),n.id)}
  });
  if(slice==="cam")servers.forEach(s=>gpuCameras(s.id).forEach(({cam})=>{
    if(selfInView(cam)&&matchesSearch(cam,q))add(gpuId(s.id),cam.id);
  }));
}
function addCtx(){return srv(sel)}
function expandTo(id,ctx){
  if(isLaySlice()){layExpand(id);return}
  let f=find(id);if(!f)return;
  let p=f.p?find(f.p.id):null;
  // Серверный детектор виден под GPU, а не под камерой на сервере: её не раскрываем. Встроенный — под камерой
  if(handOf(f.n,"det")&&!f.n.builtin&&p)p=p.p?find(p.p.id):null;
  while(p){open.add(p.n.id);p=p.p?find(p.p.id):null}
  if(typeIn(f.n,SVC_TYPES)||isSrvSvc(f.n)){const dm=domainOf(f.p?.id);if(dm){open.add(dm.id);open.add(svcgroupId(dm.id))}}
  // Без сервера: стоит прямо под доменом
  if(!typeIn(f.n,["domain","server","unalloc","folder","archive","vol","gpu","norec","nofolder","found","founddev"])&&!cameraTreeServer(id)){
    const home=deviceDomain(id);
    if(home)open.add(home);
  }
  // Раскрываем только ту ветку, по которой кликнули
  if(ctx){
    const[kind,key]=[ctx.slice(0,ctx.indexOf(":")),ctx.slice(ctx.indexOf(":")+1)];
    if(kind==="gpu"){const sv=servers.find(x=>x.id===key);if(sv){const dm=domainOf(sv.id);if(dm)open.add(dm.id);open.add(sv.id);open.add(gpuId(sv.id))}return}
    if(kind==="srv"){const sv=servers.find(x=>x.id===key);if(sv){const dm=domainOf(sv.id);if(dm)open.add(dm.id);open.add(sv.id)}return}
    if(kind==="arch"){const a=archById(key),ow=archOwner(a);if(ow){const dm=handOf(ow,"domain")?ow:domainOf(ow.id);if(dm)open.add(dm.id);open.add(ow.id);open.add(key)}return}
    if(kind==="norec"){open.add(key);open.add(norecId(key));return}
    if(kind==="nf"){open.add(key);open.add(nofolderId(key));return}
    // folderDomain — id домена, а не узел
    if(kind==="f"){const fd=folderById(key);if(fd){const dm=folderDomain(key);if(dm)open.add(dm);folderPath(key).forEach(x=>open.add(x.id))}return}
  }
  const root=path(id)[0];if(!root)return;
  if(handOf(root,"folder")){const d=folderDomain(root.id);if(d)open.add(d);return}
  if(typeIn(root,["domain","server","unalloc","archive","norec","nofolder"]))return;
  // Устройство: раскрываем домен и путь по папкам либо ветку записи
  const did=deviceDomain(id);if(did)open.add(did);
  const own=treeFoldersOf(id);
  own.forEach(fd=>folderPath(fd.id).forEach(x=>open.add(x.id)));
  if(!own.length&&did)open.add(nofolderId(did));
  const sv=cameraTreeServer(id);
  if(sv){open.add(sv.id);const dom=domainOf(sv.id);if(dom)open.add(dom.id)}
  else if(did)open.add(norecId(did));
  let node=find(id)?.n;
  if(node&&handCam(node)&&node.arch&&!archServer(archById(node.arch)))open.add(node.arch);
  // Детектор виден в ветке GPU того сервера, где он считается
  if(node&&handOf(node,"det")&&!node.builtin){
    const cam=find(id)?.p,sid=cam?detServerId(cam,node):null;
    const gs=sid?servers.find(x=>x.id===sid):null;
    if(gs){open.add(gs.id);const dm=domainOf(gs.id);if(dm)open.add(dm.id);if(serverGpu(gs))open.add(gpuId(gs.id))}
    if(cam)openCamDets(cam,gs);
  }
}
// Раскрыть камеру с детекторами там, где детекторы видны: под GPU сервера и
// в срезе «Детекторы» — без контекста и в первой папке камеры, а не во всех
// разом. Камеру под самим сервером не трогаем: её копия раскрывается отдельно.
function openCamDets(cam,gs){
  if(gs&&serverGpu(gs))open.add("gpu:"+gs.id+"|"+cam.id);
  if(slice==="det"){open.add(cam.id);const fd=treeFoldersOf(cam.id)[0];if(fd)open.add("f:"+fd.id+"|"+cam.id)}
}
// Цель перехода — видимая строка дерева, прокрученная к ней. Нет строки в этом срезе и раскладке, а фильтры ни при
// чём — срез и раскладка меняются на те, где она есть: карточка без строки в дереве теряет место
function treeRowOf(id){return document.querySelector(`#tree .n.on[data-pick="${id}"]`)||document.querySelector(`#tree .n[data-pick="${id}"]`)}
function revealSel(done){
  revealAtSet(Date.now());
  if(app!=="hw"||!sel||detListOn())return;
  // Детектор без своей строки стоит на строке камеры, а в дереве видов камеры нет: срез и раскладка остаются
  const fs=find(sel);
  if(handCam(fs?.n)&&slice==="det"&&group()==="kind")return;
  if(handOf(fs?.n,"det")&&fs.p&&!treeRowOf(sel)){
    selCtxSet(camTreeCtx(fs.p.id));expandTo(fs.p.id,selCtx);detHostRowSet(fs.p.id);renderTree();
    if(treeRowOf(fs.p.id)){treeRowOf(fs.p.id).scrollIntoView({block:"nearest"});return}
    detHostRowSet(null);
  }
  // done — место уже нашёл revealPlan до перерисовки перехода
  if(!done){
    const r=revealSearch(id=>!!treeRowOf(id));
    if(r==="wait")return;
    if(r==="hit")aside();else if(r==="miss")renderTree();
  }
  treeRowOf(sel)?.scrollIntoView({block:"nearest"});
}
// Место цели: строки нет, а фильтры ни при чём — перебор срезов и раскладок. Каждый вариант проверяется разметкой
// дерева (treeHtmlNow), без вставки в DOM: на large перерисовка варианта — сотни миллисекунд, а вариантов до десятка.
// Рисует вызывающий, один раз, — разметка найденного варианта ждёт его (treeHtmlKeep). has(id) — есть ли строка сейчас.
// Итог: null — искать не нужно, "wait" — ждём полную запись (повтор — revealSel), "hit" — срез сменился (рисовать всю
// панель, aside), "miss" — строки нет нигде, срез прежний
function revealSearch(has){
  if(has(sel)||hasActiveFilters()||slice==="arch"&&archStaysInSlice(find(sel)?.n))return null;
  // Своя раскладка: место цели — в ней (layExpand). Срезы перебираются, только если в этой раскладке объекта нет (layMiss: раскладка|id)
  if(isLaySlice()&&layMiss!==treeLayout()+"|"+sel){layExpand(sel,true);treeHtmlKeep(treeHtmlNow());return"miss"}
  // Папки устройства называет только полная запись: пока её нет, «не в папке» ещё ничего не значит и «Папки» не трогаем
  const id=sel,node=find(id)?.n;
  if(group()==="folder"&&node?._row&&!node._nf&&!foldersOfDevice(id).length){hwFull(id).then(()=>{if(sel===id&&app==="hw")revealSel()}).catch(()=>{});return"wait"}
  // У тома строки нет ни в одном срезе (arow строк томов не рисует), кроме своих раскладок системы: перебирать нечего
  if(node?.type==="vol"&&!slicesFor(TREE_LAYOUTS).some(s=>isLaySlice(s)&&layNode(s.slice(4),id)))return null;
  const was=slice,pref=groupBy.all;
  treeOpenSave();
  let html="";
  // Поиск строки перебирает срезы: перебор в память раскрытия не пишем, раскрытие цели — поверх памяти своего среза
  const look=()=>{treeOpenAllShownSet(true);treeOpenFollow();treeOpenAllShownSet(false);treeMatchCache.clear();searchMatchCache.clear();expandTo(sel);archSliceOpen(find(sel)?.n);html=treeHtmlNow();return treeHtmlHas(html,sel)};
  // Сначала текущая раскладка: «Папки» меняются, только если иначе строки не найти
  // Своя раскладка, где узла цели нет, — не перебирается: её место знает только сервер (layExpand), ответ тут не ждут
  const hit=[slice,...slicesFor(TREE_LAYOUTS)].some(s=>!(isLaySlice(s)&&s!==was&&!layNode(s.slice(4),sel))&&[...sliceGroupsOf(s)].sort((a,b)=>(b===pref)-(a===pref)).some(g=>{
    const gw=groupBy[s];
    sliceSet(s);groupBy[s]=g;syncViews();
    if(look()){if(sliceGroupsOf(s).includes("folder"))setGroupAll(g);return true}
    groupBy[s]=gw;return false;
  }));
  if(!hit){sliceSet(was);syncViews();look()}
  treeHtmlKeep(html);
  return hit?"hit":"miss";
}
// Переход (pick, openNode) до своей перерисовки ищет место цели по разметке: дерево рисуется один раз, сразу там, где
// строка есть. true — место решено, revealSel после перерисовки только прокручивает
function revealPlan(){
  if(app!=="hw"||!sel||detListOn())return false;
  const fs=find(sel);
  if(handCam(fs?.n)&&slice==="det"&&group()==="kind"||handOf(fs?.n,"det")&&fs.p)return false;
  let html=null;
  const r=revealSearch(id=>{html=treeHtmlNow();return treeHtmlHas(html,id)});
  if(r===null&&html!==null)treeHtmlKeep(html);
  // Срез сменился — перерисовка перехода рисует всю панель (aside), как revealSel после смены среза
  if(r==="hit")_lastAppSet(null);
  return true;
}
function pushRecent(id){recentSet(recent.filter(x=>x!==id));recent.unshift(id);if(recent.length>8)recent.pop()}
function setFocus(id,keepSel){if(!keepSel){const s=servers.find(x=>x.id===id);selSet(s?.devices?.find(d=>treeKind(d)===tview)?.id||id)}expandTo(sel);paint()}
function clearGearFilters(keepSearch=false){
  typeFilts.clear();statusFilts.clear();
  if(!keepSearch){searchFields.clear();treeQSet("");strictIdSearchSet(false);domainFilterSet("");domainPopSet(false)}
}
// В быстром поиске показываем папку объекта (для доменов/серверов — сам узел)
function jumpScope(n){
  if(!n)return null;
  if(handOf(n,"domain")||n.type==="unalloc"||handOf(n,"server")||handOf(n,"folder"))return n;
  return foldersOfDevice(n.id)[0]||srv(n.id)||null;
}
function jumpTo(id){
  openNode(id,{app:"hw"});
  closeJump();
}
function openNode(id,opts={}){
  const f=find(id);
  if(!f){if(typeof id==="string"&&!id.includes(":"))hwEnsure([id]).then(()=>{if(find(id))openNode(id,opts)}).catch(()=>{});return}
  if(opts.app&&opts.app!==app&&!appVisible(opts.app))return;   // раздел не объявлен — к объекту не идём, о черновике не спрашиваем
  // Переход из поиска к устройству уводит из «Автоматизации»: черновик правила не теряем молча.
  if(app==="rules"&&(opts.app||app)!=="rules"&&ruleGuard(()=>openNode(id,opts)))return;
  selCtxSet(null);
  appSet(opts.app||app||"hw");
  tabSet(opts.tab||archSliceTab(f.n)||tabKeep(f.n));
  if(opts.view)tviewSet(opts.view);
  else if(!handOf(f.n,"server")&&!handOf(f.n,"domain")&&f.n.type!=="unalloc")tviewSet(treeKind(f.n)||tview);
  clearGearFilters();filtPopSet(false);treeKeepQ(id);expandTo(id);archSliceOpen(f.n);selSet(id);pushRecent(id);
  {const done=revealPlan();paint();revealSel(done)}
}
function goAddServer(domainId){
  const id=unallocId(domainId);
  if(!find(id))return;
  openNode(id,{app:"hw",view:"cam",tab:"gen"});
}
// Опрос по адресу (команда probe вида сервера) и создание сервера система может не объявлять: коробка приходит сама
function openFindServerByIp(domainId){
  if(!screenActionOn("server","probe")&&!canCreateKind("server")){toast("Серверы появляются сами. Открыть «Нераспределённые серверы» в дереве");return}
  openAddServers(domainId,true);
}
// Окно одно, откуда бы его ни открыли: пришёл за адресом — курсор сразу в поле адресов,
// пусто в сети — тоже: больше здесь делать нечего
function openAddServers(domainId,toAddress,draft){
  const did=domainId||addContext().domain?.id||domains[0]?.id;
  if(!did)return;
  // Черновик читаем до открытия: пустое окно перезаписало бы его
  let dr=draft||wzPeek("srv");
  if(dr&&!domainById(dr.domain)){wzDrop("srv");dr=null}
  if(!draft&&dr&&dr.domain!==did&&WZD.srv.work(dr)){wzStart("srv",()=>openAddServers(did,toAddress),()=>false);return}
  openW.inner=true;openW("server");openW.inner=false;
  wizd.domain=did;
  if(dr&&dr.domain===did){Object.assign(wizd,dr,{ipBusy:false,ipAdding:false});delete wzMem.srv}
  delete listQ[srvKey()];resetPage(srvKey());
  wizd.ipFocus=!!toAddress||!unallocDisplayList(did).length;
  srvLicLoad(did,true);lnkLoad();
  wd();
}
function nodeDeepLink(id){
  const f=find(id);if(!f)return location.href;
  const p=new URLSearchParams({node:id,slice,group:group(),tab:sel===id?tab:"gen"});
  return location.pathname+location.search+"#"+p.toString();
}
function ctxOpenNewTab(id){
  closeTreeCtx();
  window.open(nodeDeepLink(id),"_blank","noopener");
}
function applyDeepLink(){
  if(pjDeepLink())return true;
  const raw=location.hash.replace(/^#/,"");
  if(!raw)return false;
  const p=new URLSearchParams(raw),id=p.get("node");
  const op=p.get("opt");if(op&&sysOpts.some(o=>o.id===op)){if(goApp("sys")){sysSet(op);paint()}return true}
  if(!id)return false;
  if(!find(id)){hwEnsure([id]).then(()=>{if(find(id))applyDeepLink()}).catch(()=>{});return false}
  // Новые ссылки: #node=…&slice=…&group=…&tab=…; старые (app=dev|srvs&view=…)
  // читаются тем же кодом — адрес, разосланный коллегам, не должен протухать.
  const sl=normSlice(p.get("slice")||({dev:"cam",srvs:"srv"}[p.get("app")||""])||(p.get("view")==="sys"?"srv":p.get("view"))||null);
  if(sl&&SLICE_GROUPS[sl]&&sliceShown(sl)){sliceSet(sl);syncViews()}
  const g=p.get("group");
  if(g&&sliceGroups().includes(g)&&sliceGroups().includes("folder"))setGroupAll(g);
  {const fn=find(id)?.n;if(fn&&p.get("form"))formAllByKind.set(tabMemKey(fn),p.get("form")==="all")}
  openNode(id,{app:"hw",tab:p.get("tab")||"gen"});
  return true;
}
// Реестр обработчиков: функции файла, которые зовут по имени-строкой. Пишет python3 tools/onreg.py --write
onReg({ctxOpenNewTab,jumpTo,openAddServers,openFindServerByIp,openNode,toggleNodeEnabled});
// Связи модуля: что файл берёт у других файлов набора и что отдаёт. Пишет python3 tools/esm_imports.py --write
import {_lastAppSet,app,appSet,detSrvObj,domainFilter,domainFilterSet,domainPopSet,filtPopSet,group,groupBy,i18n,IC,
  ic,IC_NOSIG_BADGE,IC_RULETMP_BADGE,ict,isLaySlice,layExpand,layMiss,layNode,locName,lu,normSlice,onEv,onListen,
  onReg,open,recent,recentSet,searchFields,searchMatchCache,sel,selSet,setGroupAll,slice,SLICE_GROUPS,sliceGroups,
  sliceGroupsOf,sliceSet,slicesFor,sliceShown,SRV_SVC_TYPES,statusFilts,strictIdSearch,strictIdSearchSet,syncViews,
  SYS,sysOpts,sysSet,tab,tabSet,TREE_LAYOUTS,treeMatchCache,treeQSet,tview,tviewSet,typeFilts} from "./boot.js";
import {API,can,canCreateKind,canWrite,domains,handCam,handOf,isSchemaNode,kindText,nodeKind,screenActionOn,servers,
  SVC_TYPES,typeIn,unitRec} from "./data-kinds.js";
import {formAllByKind,hwEnsure,hwFull,hwReadAt,hwReadAtSet,nodeFieldOff,pfa,treeHidQ,
  treeKeepQ} from "./schema-forms.js";
import {appVisible,archById,archDomainId,archNoCams,archOwner,archServer,clockText,detServerId,deviceDomain,
  folderById,folderDomain,folderPath,foldersOfDevice,gpuCameras,gpuId,isRecording,lnkLoad,matchesDomain,nofolderId,
  rules,serverGpu,srvLicLoad,treeFoldersOf} from "./system-model.js";
import {ACFA_NODE_IDS,cam,cameraTreeServer,domainOf,find,ipsrvOwnerNode,isUnallocated,kids,norecId,path,srv,
  unallocDisplayList,unallocDomainOf,unallocId} from "./automation-server.js";
import {CARD_PROP,cardDraft,cardFmt,domainById,hwReloading,TAB_DRAFT} from "./drafts.js";
import {applyFiltersFromState,aside,closeJump,closeTreeCtx,detHostRowSet,escHtml,goApp,hasActiveFilters,matchesSearch,
  qval,selCtx,selCtxSet,setD,toast,treeAttrTags,walkSliceObjects} from "./nav-toasts.js";
import {fs,renderTree,renderTreeSoon,revealAtSet,sl,sliceUnread,treeHtmlHas,treeHtmlKeep,treeHtmlNow,treeLayout,
  treeOpenAllShownSet,treeOpenFollow,treeOpenSave,treeTail} from "./tree.js";
import {archSliceOpen,archSliceTab,archStaysInSlice,gear,resetPage,svcgroupId,tabKeep,
  tabMemKey} from "./tree-slices.js";
import {listQ} from "./tables.js";
import {camTreeCtx,detListOn} from "./detectors.js";
import {WZD,wzDrop,wzMem,wzPeek,wzStart} from "./detector-wizard.js";
import {ioKids,ioKidsCascade,ioKidsReady} from "./video.js";
import {ruleGuard} from "./rules.js";
import {pjDeepLink,wizd} from "./journal.js";
import {openW,paint,srvKey,wd} from "./device-add.js";
import {busyIds} from "./shell.js";
export {addContext,addCtx,allocatedServers,applyDeepLink,bulkCanToggle,canToggleEnabled,clearGearFilters,
  ctxOpenNewTab,detSliceHit,DEV_ERR,devErr,devErrIc,devErrText,deviceStatusDotHtml,deviceStatusDotKind,devIsIp,
  domainFresh,domainLostHtml,domainSelectHtml,domainServerCount,domainSummaryHtml,enabledToggleHtml,expandTo,filtKey,
  goAddServer,hasNoSignal,hasSliceContext,hasTreeIn,hasTreeKids,infraNoSignalLabel,inSlice,intToIp,ioChannelCascade,
  ioChannelRows,ioChFresh,IP_SCAN_LIMIT,ipHash,ipsTreeKids,ipsUnderOwnerIn,ipToInt,isSignalOnly,isSrvSvc,isSvc,
  jumpScope,jumpTo,matchesStatus,matchesType,nodeDeepLink,nodeStatus,objectStateNotesHtml,objectStatusNotesHtml,
  objectStatusNotesRest,openAddServers,openCamDets,openFindServerByIp,openNode,parseIpTargets,prepareSliceBranches,
  probeLabel,probeServer,pushRecent,retainEmptySliceParents,revealPlan,revealSearch,revealSel,ruleTmpTitle,selfInView,
  serverDeviceCount,setFocus,sliceBranchCounts,sliceParentClass,sliceParentCount,statusIs,statusMarkHtml,statusOf,
  stTipEl,stTipFor,stTipHide,stTipParts,stTipShow,stTipT,toggleNodeEnabled,treeCntSlot,treeCountVal,treeIconHtml,
  treeKids,treeKind,treeRowIcon,treeRowMeta,treeRowOf,treeStatusSlot};
