if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Камера: общее ядра рядом с карточкой камеры ──
// Карточка камеры (вкладки, черновик, PTZ, маска, надписи) — в cards/vms.camera.js. Здесь — то, что зовёт и ядро:
// группы драйвера, помощники шрифтов, цвета, пресетов правила, источника событий.
const PTZ_DRV_GROUP="group.camera.ptz",WASH_DRV_GROUP="group.camera.ptz.washWiper";
// Отложенное удаление потока или тура меняет черновик карточки камеры. Черновик есть только у открытой карточки
// (setD), поэтому после отсчёта удаление проходит, только если карточка этой камеры ещё открыта
function camCardOpenFor(id){return app==="hw"&&sel===id&&cardBase?.id===id&&!(bulkActive()&&!bulkPeek)}
function allNodes(){return[...hwIdxGet().core.values()].map(e=>e.n)}
// Шрифты — со своего сервера камеры (fonts, vms.server/1 1.6); шрифт надписи, которого в списке нет, остаётся пунктом списка
function serverFonts(n){const sid=unitProps.get(n.id)?.serverId||n.serverId,f=sid&&unitProps.get(sid)?.fonts;return Array.isArray(f)?f:[]}
function fontOpts(n,cur){const l=serverFonts(n);return cur&&!l.includes(cur)?[cur,...l]:l.slice()}
// Правило: номер пресета — из списка камеры; цель не одна камера или списка нет — вводится руками
function rulePresetOpts(a){
  const n=refNode(a.ref),list=n?.presets||[];
  if(n?.presetMax)return Array.from({length:n.presetMax},(_,i)=>{const p=list.find(x=>x.n===i+1);return[String(i+1),p?.name?`${i+1} · ${p.name}`:String(i+1)]});
  return list.length?list.map(p=>[String(p.n),p.name?`${p.n} · ${p.name}`:String(p.n)]):null;
}
// Источник событий: сервер, камера титров, слова
function sourceServerHtml(n){
  const list=allocatedServers(nodeDomainId(n));
  return`<div><label>${i18n("Сервер")}</label><select ${onEv("change",["sourceSetServer",`${n.id}`,onEv.value])}>${n.srvId?"":`<option value="" selected>${i18n("Выберет система")}</option>`}${list.map(s=>`<option value="${s.id}" ${s.id===n.srvId?"selected":""}>${escHtml(locName(s))}</option>`).join("")}</select></div>`;
}
function sourceSetServer(id,v){const n=find(id)?.n;if(!n||!v)return;n.srvId=v;setD(true);gear()}
function overlayCameras(n){const out=[],did=nodeDomainId(n);walkAll(x=>{if(handCam(x)&&nodeDomainId(x)===did)out.push(x)});return out}
function colorFull(c){return/^#[0-9a-f]{3}$/i.test(c||"")?"#"+[...c.slice(1)].map(x=>x+x).join(""):c||"#000000"}
