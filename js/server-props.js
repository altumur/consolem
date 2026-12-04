if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Карточка POS-устройства (источник событий, профиль vms.pos/1) ───────────────────────────────────────────────────
// Поля — свойства вида eventsrc: overlays (камеры титров и зона на каждой; cameraId устарел, сервер держит его равным первой
// камере), вид титров, разбор чека, words[] с флажками, приём и разбор данных. Умолчания — default схемы вида.
// Строки от кассы читает GET /units/{uid}/pos/raw (listUnitPosRaw), слова и зона настраиваются по ним
const POS_AREA0={x:.02,y:.04,w:.52,h:.74};
const POS_PRESETS=[["tl","Слева вверху",{x:.02,y:.04,w:.52,h:.74}],["tr","Справа вверху",{x:.46,y:.04,w:.52,h:.74}],
  ["bl","Слева внизу",{x:.02,y:.22,w:.52,h:.74}],["br","Справа внизу",{x:.46,y:.22,w:.52,h:.74}],["bottom","Полосой внизу",{x:.03,y:.72,w:.94,h:.25}]];
// Драйверы кассы — из вида eventsrc: kinds[eventsrc].schema.properties.vendor.examples
function posDrivers(){return kindProps("eventsrc").vendor?.examples||[]}
const POS_TERMINALS=["XML PROTOCOL","DOS TO WIN","RUSSIAN SIEMENS","SUPERMAG UKM","CRYSTAL UKM 323","KKM","ALOHA","MICROS XML","MICROS 9700","NCR USA","IBM LAN","EPSON","SHARP","CASIOHQT2100","WINCOR SPANISH","WINCOR BA63","POSITOUCH","VECTRON","DEBUG POS"];
const POS_RAW_LIMIT=50;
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
// Схема — вида узла: касса плагина с vms.pos/1 читает свои умолчания и перечни
// Чек делится только по словам начала (receiptSplit none). Поля нет в версии сервера (правило 2) — умолчание сервера: по
// словам начала и конца
function posByStart(n){return posVal(n,"receiptSplit")==="none"&&!nodeFieldOff(n,"receiptSplit")}
function posDef(n,k){return nodeProps(n)[k]?.default}
function posVal(n,k){return n[k]!==undefined?n[k]:posDef(n,k)}
// Камеры титров: список overlays; у системы без него — одна камера из cameraId (n.camera)
function posOverlays(n){return posMulti(n)&&Array.isArray(n.overlays)?n.overlays:n.camera?[{cameraId:n.camera,area:{...POS_AREA0}}]:[]}
const posCurMap=new Map();
function posCur(n){const l=posOverlays(n),c=posCurMap.get(n.id);return l.some(o=>o.cameraId===c)?c:l[0]?.cameraId||""}
// Система без overlays в схеме вида (неполный контракт): одна камера — cameraId, зоны, пресетов и списка нет
function posMulti(n){return!!nodeProps(n).overlays}
function posEdit(id,fn){
  const n=find(id)?.n;if(!n)return;
  n.overlays=fn(posOverlays(n).map(o=>({cameraId:o.cameraId,area:{x:o.area.x,y:o.area.y,w:o.area.w,h:o.area.h}})));
  setD(true);gear();
}
function overlaySetCam(id,v){
  const n=find(id)?.n;if(!n)return;
  // Система без overlays (неполный контракт): одна камера — cameraId, как раньше
  if(!posMulti(n)){if(v)n.camera=v;else delete n.camera;setD(true);gear();return}
  posEdit(id,l=>{const a=l[0]?.area||{...POS_AREA0};return v?[{cameraId:v,area:{...a}}].concat(l.slice(1).filter(o=>o.cameraId!==v)):[]});
}
function posCamAdd(id,v){
  const n=find(id)?.n;
  if(n&&!posMulti(n))return overlaySetCam(id,v);
  if(!n||!v||posOverlays(n).some(o=>o.cameraId===v))return;
  const a=posOverlays(n).find(o=>o.cameraId===posCur(n))?.area||{...POS_AREA0};
  posCurMap.set(id,v);posEdit(id,l=>l.concat({cameraId:v,area:{...a}}));
}
function posCamDel(id,c){if(!posMulti(find(id)?.n))return overlaySetCam(id,"");posEdit(id,l=>l.filter(o=>o.cameraId!==c))}
function posCamPick(id,c){posCurMap.set(id,c);gear()}
function posAreaSet(id,c,a){posEdit(id,l=>l.map(o=>o.cameraId===c?{cameraId:c,area:a}:o))}
function posPreset(id,k){const n=find(id)?.n,pr=POS_PRESETS.find(x=>x[0]===k);if(!n||!pr||!posCur(n))return;posAreaSet(id,posCur(n),{...pr[2]})}
function posAreaAll(id){
  const n=find(id)?.n;if(!n||!posCur(n))return;
  const a=posOverlays(n).find(o=>o.cameraId===posCur(n)).area;
  posEdit(id,l=>l.map(o=>({cameraId:o.cameraId,area:{...a}})));toast(i18n("Консоль задала эту зону для всех камер титров"));
}
function posAreaNum(id,k,v){
  const n=find(id)?.n,c=n&&posCur(n);if(!c)return;
  const a={...posOverlays(n).find(o=>o.cameraId===c).area},f=Math.min(100,Math.max(0,+v||0))/100;
  a[k]=f;if(k==="x")a.x=Math.min(a.x,1-a.w);if(k==="y")a.y=Math.min(a.y,1-a.h);
  if(k==="w"){a.w=Math.max(.08,Math.min(a.w,1-a.x));a.x=Math.min(a.x,1-a.w)}
  if(k==="h"){a.h=Math.max(.08,Math.min(a.h,1-a.y));a.y=Math.min(a.y,1-a.h)}
  posAreaSet(id,c,{x:+a.x.toFixed(4),y:+a.y.toFixed(4),w:+a.w.toFixed(4),h:+a.h.toFixed(4)});
}
// Зона: тянуть за рамку — сдвиг, за угол — размер. Доли кадра, как у зоны детектора; в карточку зона попадает, когда кнопку отпустили
function posAreaDown(el,e,id){
  const n=find(id)?.n,c=n&&posCur(n);if(!c||e.button!==0)return;
  e.preventDefault();
  const box=el.parentElement.getBoundingClientRect(),hd=e.target.dataset.h||"move",a0={...posOverlays(n).find(o=>o.cameraId===c).area},x0=e.clientX,y0=e.clientY;
  const MIN=.08,cl=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),r=v=>+v.toFixed(4);
  let last={...a0};
  el.classList.add("drag");
  const move=ev=>{
    const dx=(ev.clientX-x0)/box.width,dy=(ev.clientY-y0)/box.height;let{x,y,w,h}=a0;
    if(hd==="move"){x=cl(x+dx,0,1-w);y=cl(y+dy,0,1-h)}
    else{
      if(hd.includes("w")){const nx=cl(x+dx,0,x+w-MIN);w+=x-nx;x=nx}
      if(hd.includes("e"))w=cl(w+dx,MIN,1-x);
      if(hd.includes("n")){const ny=cl(y+dy,0,y+h-MIN);h+=y-ny;y=ny}
      if(hd.includes("s"))h=cl(h+dy,MIN,1-y);
    }
    last={x:r(x),y:r(y),w:r(w),h:r(h)};
    Object.assign(el.style,{left:x*100+"%",top:y*100+"%",width:w*100+"%",height:h*100+"%"});posFit();
  };
  const up=()=>{removeEventListener("mousemove",move);removeEventListener("mouseup",up);el.classList.remove("drag");posAreaSet(id,c,last)};
  addEventListener("mousemove",move);addEventListener("mouseup",up);
}
// Строки от кассы: читаются при открытии вкладки и по «Обновить»; кэш — на объект
const posRaw=new Map();
let posRawLast="";
function posRawLoad(id,force){
  let e=posRaw.get(id);
  if(e&&(e.load||!force&&(e.err||e.items)))return;
  if(!can("listUnitPosRaw"))return;
  if(!e)posRaw.set(id,e={items:null,err:false,load:false});
  e.load=true;
  API.get(`/units/${id}/pos/raw`,{limit:POS_RAW_LIMIT}).then(r=>{e.items=r.items||[];e.err=false}).catch(()=>{e.err=true}).finally(()=>{e.load=false;if(app==="hw"&&sel===id&&tab==="overlay")gear()});
}
function posRawLines(n){return(posRaw.get(n.id)?.items||[]).map(x=>x.text)}
// Чек в предпросмотре: строки от кассы → границы чека → подсветка. Совпадение — посимвольно, как на сервере
function posHas(line,w,cs){return cs?line.includes(w):line.toLowerCase().includes(w.toLowerCase())}
function posBounds(n,lines){
  const cs=posVal(n,"ignoreCase")===false,find1=(ws,from)=>lines.findIndex((t,i)=>i>=from&&ws.some(w=>w&&posHas(t,w,cs)));
  const start=n.receiptStartWords||[],end=n.receiptEndWords||[];
  const s=start.length?find1(start,0):-1,e=end.length&&!posByStart(n)?find1(end,Math.max(0,s)):-1;
  return{s,e};
}
function posLines(n,lines){
  const{s,e}=posBounds(n,lines);let out=lines.map((t,i)=>({t,i}));
  if(posVal(n,"billsOnly")&&s>=0)out=out.filter(l=>l.i>=s&&(e<0||l.i<=e));
  if(posVal(n,"eraseOnEnd")&&e>=0)out=out.filter(l=>l.i<=e);
  return out;
}
function posHi(n,t){
  const ws=(n.words||[]).filter(w=>w.msg),cs=w=>!!w.caseSensitive;
  const bgOf=w=>w.bgEnabled===false?"transparent":colorFull(w.bg);
  const whole=ws.find(w=>w.wholeLine&&posHas(t,w.msg,cs(w)));
  if(whole)return`<mark style="color:${colorFull(whole.color)};background:${bgOf(whole)}">${escHtml(t)}</mark>`;
  // Совпадения ищем в простом тексте, HTML собираем один раз: иначе следующее слово найдётся внутри разметки предыдущего.
  // При наложении побеждает слово выше в списке
  const own=new Array(t.length).fill(null);
  ws.forEach(w=>{
    const hay=cs(w)?t:t.toLowerCase(),nd=cs(w)?w.msg:w.msg.toLowerCase();
    for(let at=hay.indexOf(nd);at>=0;at=hay.indexOf(nd,at+nd.length))
      if(own.slice(at,at+nd.length).every(x=>!x))own.fill(w,at,at+nd.length);
  });
  let out="";
  for(let i=0;i<t.length;){let j=i;while(j<t.length&&own[j]===own[i])j++;const w=own[i],seg=escHtml(t.slice(i,j));
    out+=w?`<mark style="color:${colorFull(w.color)};background:${bgOf(w)}">${seg}</mark>`:seg;i=j}
  return out;
}
function posTxtStyle(n){
  const a=(100-(+posVal(n,"overlayBgTransparency")||0))/100,hex=colorFull(posVal(n,"overlayBg")),rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(",");
  const st=posVal(n,"overlayFontStyle")||[],dec=[st.includes("underline")?"underline":"",st.includes("strikeout")?"line-through":""].filter(Boolean).join(" ");
  return`font-family:'${String(posVal(n,"overlayFont")||"").replace(/['"\\<>;{}]/g,"")}',monospace;font-size:calc(${posFontHeight(n)} * 45cqw);font-weight:${st.includes("bold")?700:400};font-style:${st.includes("italic")?"italic":"normal"};text-decoration:${dec||"none"};color:${colorFull(posVal(n,"overlayColor"))};background:rgba(${rgb},${a})`;
}
function posFit(){
  const t=document.querySelector("#main [data-pos-txt]"),note=document.querySelector("#main [data-pos-fit]");if(!t||!note)return;
  const over=t.scrollHeight>t.clientHeight+1||t.scrollWidth>t.clientWidth+1;
  note.hidden=!over;t.parentElement.classList.toggle("over",over);
}
// Кадр с зоной: зона одна на камеру, на кадре — только зона выбранной камеры
function posFrameHtml(n){
  const cur=posCur(n),cam=cur?find(cur)?.n:null;
  if(!cur)return`<div class="vid pos-vid"><span class="sub">${i18n("Добавить камеру, на которой оператор увидит титры")}</span></div>`;
  if(!cam)return`<div class="vid pos-vid"><span class="sub">${i18n("Кадр этой камеры недоступен")}</span></div>`;
  const a=posOverlays(n).find(o=>o.cameraId===cur).area;
  const lines=posLines(n,posRawLines(n));
  const area=`<div class="pos-area" data-pos-area style="left:${a.x*100}%;top:${a.y*100}%;width:${a.w*100}%;height:${a.h*100}%${posMulti(n)?"":";cursor:default"}" ${posMulti(n)?onEv("mousedown",["posAreaDown",onEv.el,onEv.event,`${n.id}`]):""}>
    <div class="pos-txt" data-pos-txt style="${posTxtStyle(n)}">${lines.map(l=>`<div>${posHi(n,l.t)||"&nbsp;"}</div>`).join("")}</div>
    ${posMulti(n)?["nw","ne","sw","se"].map(h=>`<i class="pos-h pos-h-${h}" data-h="${h}"></i>`).join(""):""}</div>`;
  setTimeout(posFit,0);
  return liveFrameHtml(cam,`<div class="pos-layer">${area}<div class="pos-fit" data-pos-fit role="status" hidden>${i18n("Строки чека не помещаются в зону. Увеличить зону или уменьшить шрифт.")}</div></div>`).replace('class="vid live-frame"','class="vid live-frame pos-vid"');
}
function posCamsHtml(n){
  const list=posOverlays(n),cur=posCur(n),free=list.length<(posMulti(n)?16:1)?overlayCameras(n).filter(c=>!list.some(o=>o.cameraId===c.id)):[];
  return`<div class="pos-cams"${pfa(n,posMulti(n)?"overlays":"cameraId")}>${list.map(o=>{const c=o.cameraId,cn=find(c)?.n;return`<span class="pos-cam${c===cur?" on":""}"><button type="button" class="pos-cam-b" ${onEv("click",["posCamPick",`${n.id}`,c])}>${escHtml(cn?locName(cn):c)}</button><button type="button" class="pos-cam-x" aria-label="${i18n("Убрать камеру")}" data-tip="${i18n("Убрать камеру")}" ${onEv("click",["posCamDel",`${n.id}`,c])}>×</button></span>`}).join("")}
    ${free.length?`<select class="pos-cam-add" aria-label="${i18n("Добавить камеру")}" ${onEv("change",["posCamAdd",`${n.id}`,onEv.value])}><option value="">${i18n("+ Камера")}</option>${free.map(c=>`<option value="${escHtml(c.id)}">${escHtml(locName(c))}</option>`).join("")}</select>`:""}</div>`;
}
function posPreviewCard(n){
  const cur=posCur(n),a=cur&&posMulti(n)?posOverlays(n).find(o=>o.cameraId===cur).area:null,pc=v=>Math.round(v*100);
  const nums=a?`<div class="pos-nums">${[["x","Слева"],["y","Сверху"],["w","Ширина"],["h","Высота"]].map(([k,l])=>`<label>${i18n(l)}, %<input type="number" min="0" max="100" value="${pc(a[k])}" ${onEv("change",["posAreaNum",`${n.id}`,k,onEv.value])}></label>`).join("")}</div>`:"";
  return card("Титры на камере",`${posCamsHtml(n)}
    ${posFrameHtml(n)}
    ${a?`<p class="sub">${i18n("Перетащить зону на кадре. Чтобы изменить размер, тянуть за угол.")}</p>
    <div class="pos-presets">${POS_PRESETS.map(([k,l])=>`<button type="button" class="btn s" ${onEv("click",["posPreset",`${n.id}`,k])}>${i18n(l)}</button>`).join("")}${posOverlays(n).length>1?`<button type="button" class="btn s" ${onEv("click",["posAreaAll",`${n.id}`])}>${i18n("Эту зону — всем камерам")}</button>`:""}</div>${nums}`:""}
    <p class="sub">${i18n("В зоне показан пример. Консоль берёт последние строки от кассы и ваши настройки. Оператор видит титры поверх живого видео и архива. Консоль не добавляет текст в само видео.")}</p>`);
}
// Поле карточки: значение — свойство объекта, пустое снимает его (сервер вернёт умолчание). Число — по типу поля в схеме вида
function posSet(id,k,v){
  const n=find(id)?.n;if(!n)return;
  const t=nodeProps(n)[k]?.type;
  if(v===""||v==null||(t==="integer"||t==="number")&&Number.isNaN(Number(v)))delete n[k];
  else n[k]=t==="integer"||t==="number"?Number(v):v;
  if(k==="protocol")posProto(n);
  setD(true);gear();
}
// Поля RS-232 и UDP живут только у своего протокола: сервер без них отказал бы, с чужими
function posProto(n){
  const p=posVal(n,"protocol");
  if(p==="rs232"){if(n.comPort===undefined)n.comPort="COM1";if(n.baudRate===undefined)n.baudRate=posDef(n,"baudRate")||9600}
  else{delete n.comPort;delete n.baudRate;delete n.parity}
  if(p!=="udp")delete n.udpMaxPacket;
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
function posTog(id,k){const n=find(id)?.n;if(!n)return;n[k]=!posVal(n,k);setD(true);gear()}
// Поля кассы по ключу k: метка правила 2 версии профиля (pfa) — у всех полей posChk, posSel и posNum сразу
function posChk(id,n,k,label,hint=""){return`<label class="chk pos-chk"${pfa(n,k)}><input type="checkbox" ${posVal(n,k)?"checked":""} ${onEv("change",["posTog",`${id}`,k])}> ${i18n(label)}${hint?`<span class="sub">${i18n(hint)}</span>`:""}</label>`}
function posSel(id,k,label,opts,cur){
  return`<div${pfa(find(id)?.n,k)}><label>${i18n(label)}</label><select ${onEv("change",["posSet",`${id}`,k,onEv.value])}>${opts.map(o=>{const[v,t]=Array.isArray(o)?o:[o,o];return`<option value="${escHtml(v)}" ${String(v)===String(cur)?"selected":""}>${escHtml(i18n(t))}</option>`}).join("")}</select></div>`;
}
function posNum(id,n,k,label){
  const p=nodeProps(n)[k]||{},v=posVal(n,k);
  return`<div${pfa(n,k)}><label>${i18n(label)}</label><input type="number" value="${escHtml(v??"")}" ${p.minimum!=null?`min="${p.minimum}"`:""} ${p.maximum!=null?`max="${p.maximum}"`:""} ${onEv("change",["posSet",`${id}`,k,onEv.value])}></div>`;
}
// Высота текста титров — доля высоты кадра (overlayFontHeight, vms.pos/1 1.5); поле не задано — по размеру в пунктах (строка = 1,25 высоты шрифта)
function posFontHeight(n){const h=posVal(n,"overlayFontHeight");return h!=null&&h!==""?+h:+((+posVal(n,"overlayFontSize")||12)*1.667/360).toFixed(3)}
const POS_STYLES=[["bold","Ж","Жирный"],["italic","К","Курсив"],["underline","Ч","Подчёркнутый"],["strikeout","З","Зачёркнутый"]];
function posStyleHtml(n){
  const cur=posVal(n,"overlayFontStyle")||[],en=nodeProps(n).overlayFontStyle?.items?.enum||POS_STYLES.map(x=>x[0]);
  return`<div class="pos-sty-w"${pfa(n,"overlayFontStyle")}><label>${i18n("Начертание")}</label><div class="pos-sty" role="group" aria-label="${i18n("Начертание")}">${POS_STYLES.filter(x=>en.includes(x[0])).map(([v,l,t])=>`<button type="button" class="btn s pos-sty-${v}${cur.includes(v)?" on":""}" aria-pressed="${cur.includes(v)}" aria-label="${i18n(t)}" data-tip="${i18n(t)}" ${onEv("click",["posStyleTog",`${n.id}`,v])}>${i18n(l)}</button>`).join("")}</div></div>`;
}
function posStyleTog(id,v){
  const n=find(id)?.n;if(!n)return;
  const en=nodeProps(n).overlayFontStyle?.items?.enum||POS_STYLES.map(x=>x[0]),cur=posVal(n,"overlayFontStyle")||[],
    list=en.filter(x=>x===v?!cur.includes(v):cur.includes(x));
  // Пустой список — «обычное»: у объекта без свойства правка не оставляет пустой список
  if(!list.length&&cardDraft?.snap?.overlayFontStyle===undefined)delete n.overlayFontStyle;else n.overlayFontStyle=list;
  setD(true);gear();
}
function posHeightHtml(n){
  const p=nodeProps(n).overlayFontHeight||{},lo=Math.round((p.minimum??.02)*100),hi=Math.round((p.maximum??.5)*100);
  return`<div${pfa(n,"overlayFontHeight")}><label>${i18n("Высота текста, % кадра")}</label><input type="number" min="${lo}" max="${hi}" step="1" value="${Math.round(posFontHeight(n)*100)}" ${onEv("change",["posHeightSet",`${n.id}`,onEv.value])}></div>`;
}
function posHeightSet(id,v){
  const n=find(id)?.n;if(!n)return;
  const p=nodeProps(n).overlayFontHeight||{},x=Number(v)/100;
  if(v===""||Number.isNaN(x))delete n.overlayFontHeight;else n.overlayFontHeight=+Math.min(p.maximum??.5,Math.max(p.minimum??.02,x)).toFixed(3);
  setD(true);gear();
}
function posLookCard(n){
  const font=posVal(n,"overlayFont"),fonts=fontOpts(n,font),clear=posVal(n,"overlayBgTransparency"),byHeight=!!nodeProps(n).overlayFontHeight;
  return card("Вид титров",`<div class="g">${posSel(n.id,"overlayFont","Шрифт",fonts,font)}${byHeight?posHeightHtml(n):posNum(n.id,n,"overlayFontSize","Размер, пт")}${posStyleHtml(n)}
    <div${pfa(n,"overlayColor")}><label>${i18n("Цвет текста")}</label><input type="color" value="${escHtml(colorFull(posVal(n,"overlayColor")))}" ${onEv("change",["posSet",`${n.id}`,"overlayColor",onEv.value])}></div>
    <div${pfa(n,"overlayBg")}><label>${i18n("Цвет фона")}</label><input type="color" value="${escHtml(colorFull(posVal(n,"overlayBg")))}" ${onEv("change",["posSet",`${n.id}`,"overlayBg",onEv.value])}></div>
    <div class="pos-range"${pfa(n,"overlayBgTransparency")}><label>${i18n("Прозрачность фона")}: ${escHtml(clear)} %</label><input type="range" min="0" max="100" step="5" value="${escHtml(clear)}" ${onEv("input",["posClear",`${n.id}`,onEv.el])} ${onEv("change",["posSet",`${n.id}`,"overlayBgTransparency",onEv.value])}></div></div>`);
}
function posClear(id,el){
  const n=find(id)?.n;if(!n)return;
  const keep=n.overlayBgTransparency;n.overlayBgTransparency=Number(el.value);
  const t=document.querySelector("#main [data-pos-txt]");if(t)t.setAttribute("style",posTxtStyle(n));
  n.overlayBgTransparency=keep;
  const l=el.previousElementSibling;if(l)l.textContent=`${i18n("Прозрачность фона")}: ${el.value} %`;
}
function posListHtml(n,k,ph,off=false){
  return`<div class="pos-list${off?" is-off":""}" ${off?`aria-disabled="true"`:""}>${(n[k]||[]).map((w,i)=>`<span class="chip on">${escHtml(w)}${off?"":`<button type="button" class="pos-chip-x" aria-label="${i18n("Убрать")}" ${onEv("click",["posListDel",`${n.id}`,k,i])}>×</button>`}</span>`).join("")}
    <input class="pos-list-in" placeholder="${i18n(off?"Не нужны":ph)}" ${off?"disabled":""} ${onEv("keydown",["posListKey",onEv.event,`${n.id}`,k,onEv.el])} ${onEv("change",["posListAdd",`${n.id}`,k,onEv.value,false])}></div>`;
}
function posListKey(e,id,k,el){if(e.key!=="Enter")return;e.preventDefault();posListAdd(id,k,el.value)}
function posListAdd(id,k,v,focus=true){
  const n=find(id)?.n;v=String(v||"").trim();if(!n||!v)return;
  const l=n[k]||[];
  if(!l.includes(v)&&l.length>=32)toast(i18n("В списке уже 32 слова. Удалить слово из списка, чтобы добавить новое."));
  else if(!l.includes(v)){n[k]=l.concat(v);setD(true)}
  gear();if(focus)setTimeout(()=>document.querySelector(`#main [data-pos-list="${k}"] .pos-list-in`)?.focus(),0);
}
function posListDel(id,k,i){const n=find(id)?.n;if(!n)return;const l=(n[k]||[]).filter((w,j)=>j!==i);if(l.length)n[k]=l;else delete n[k];setD(true);gear()}
function posBillCard(n){
  const lines=posRawLines(n),{s,e}=posBounds(n,lines),start=n.receiptStartWords||[],end=n.receiptEndWords||[];
  const byStart=posByStart(n);
  const warn=byStart&&!start.length?`<div class="nt">${i18n("Нет слов начала чека. Без них сервер не делит строки на чеки, и поиск по чекам в архиве не работает.")}</div>`
    :!start.length||!end.length&&!byStart?`<div class="nt">${i18n("Нет слов начала или конца чека. Без них сервер не делит строки на чеки, и поиск по чекам в архиве не работает.")}</div>`
    :!lines.length?""
    :s<0?`<div class="nt">${i18n("В последних строках от кассы нет слова начала чека. Проверить написание: сервер сравнивает слова посимвольно.")}</div>`
    :e<0&&!byStart?`<div class="nt">${i18n("В последних строках от кассы нет слова конца чека. Проверить написание: сервер сравнивает слова посимвольно.")}</div>`
    :`<p class="sub pos-ok">${i18n("Пример: консоль взяла строки {from}–{to} из {total} как чек.").replace("{from}",s+1).replace("{to}",e<0?lines.length:e+1).replace("{total}",lines.length)}</p>`;
  return card("Чек",`<div class="pos-wide">${posSel(n.id,"receiptSplit","Как делить строки на чеки",[["skip","По словам начала и конца"],["none","Только по словам начала"]],posVal(n,"receiptSplit"))}</div>
    <div class="pos-two"><div data-pos-list="receiptStartWords"${pfa(n,"receiptStartWords")}><label class="sub">${i18n("Слова начала чека")}</label>${posListHtml(n,"receiptStartWords","Слово и Enter")}</div>
      <div data-pos-list="receiptEndWords"${pfa(n,"receiptEndWords")}><label class="sub">${i18n("Слова конца чека")}</label>${posListHtml(n,"receiptEndWords","Слово и Enter",byStart)}</div></div>
    ${byStart?`<p class="sub">${i18n("Новый чек начинается со слова начала. Слова конца сервер не проверяет.")}</p>`:""}
    ${warn}
    <div class="pos-chks">${posChk(n.id,n,"ignoreCase","Не учитывать регистр слов начала и конца")}
      ${posChk(n.id,n,"billsOnly","Показывать только строки чека","Строки между словами начала и конца")}
      ${posChk(n.id,n,"eraseOnEnd","Убирать строки после конца чека")}</div>`);
}
function posShowCard(n){
  return card("Показ чека",`<div class="g">${pfw(n,"overlayDelayMs",fld("Задержка, мс","","number"))}</div>${pfw(n,"overlayDurationSec",posDurHtml())}`);
}
function posWordsCard(n){
  const ws=n.words||[];
  return card("Подсветка слов",`<table class="ca-tbl pos-wtbl"><colgroup><col><col style="width:46px"><col style="width:74px"><col style="width:38px"></colgroup>
    <thead><tr><th>${i18n("Слово")}</th><th>${i18n("Цвет")}</th><th>${i18n("Фон")}</th><th></th></tr></thead><tbody>
    ${ws.map((w,i)=>{const bg=w.bgEnabled!==false;return`<tr data-word="${i}"><td><input value="${escHtml(w.msg)}" aria-label="${i18n("Слово")}" ${onEv("change",["wordSet",`${n.id}`,i,"msg",onEv.value])}>
        <div class="pos-wopt"><label class="chk" data-tip="${i18n("Различать заглавные и строчные буквы")}"><input type="checkbox" ${w.caseSensitive?"checked":""} ${onEv("change",["wordFlag",`${n.id}`,i,"caseSensitive"])}> ${i18n("С учётом регистра")}</label>
        <label class="chk" data-tip="${i18n("Выделить цветом всю строку чека, в которой есть слово")}"><input type="checkbox" ${w.wholeLine?"checked":""} ${onEv("change",["wordFlag",`${n.id}`,i,"wholeLine"])}> ${i18n("Вся строка")}</label></div></td>
      <td><input type="color" class="pos-sw" value="${escHtml(colorFull(w.color))}" aria-label="${i18n("Цвет текста")}" data-tip="${i18n("Выбрать цвет текста")}" ${onEv("change",["wordSet",`${n.id}`,i,"color",onEv.value])}></td>
      <td><div class="pos-bgw"><input type="checkbox" ${bg?"checked":""} aria-label="${i18n("Менять фон")}" data-tip="${i18n("Менять фон")}" ${onEv("change",["wordFlag",`${n.id}`,i,"bgEnabled"])}><input type="color" class="pos-sw" value="${escHtml(colorFull(w.bg))}" aria-label="${i18n("Цвет фона")}" data-tip="${i18n("Выбрать цвет фона")}" ${bg?"":"disabled"} ${onEv("change",["wordSet",`${n.id}`,i,"bg",onEv.value])}></div></td>
      <td class="ca-x"><button type="button" class="btn s pos-x" aria-label="${i18n("Убрать")}" data-tip="${i18n("Убрать")}" ${onEv("click",["wordDel",`${n.id}`,i])}>×</button></td></tr>`}).join("")}</tbody></table>
    <div class="ca-foot"><button class="btn s" ${onEv("click",["wordAdd",`${n.id}`])}>${lu("plus")}${i18n("Слово")}</button></div>
    <p class="sub">${i18n("Оператор видит слово в титрах этим цветом.")}<br>${i18n("«С учётом регистра»: слово «Отмена» не совпадает с «ОТМЕНА». Без флажка совпадает.")}<br>${i18n("«Вся строка»: консоль выделяет цветом всю строку чека, а не только слово.")}</p>`);
}
function wordFlag(id,i,k){wordsEdit(id,l=>{if(l[i])l[i][k]=k==="bgEnabled"?l[i][k]===false:!l[i][k];return l})}
// Строки от кассы: первая настройка — по живым данным. Выделить слово в строке и нажать кнопку; без выделения — вся строка
let posPick=null;
function posRawSel(el){const ln=el.closest("[data-raw]"),sel=getSelection(),t=String(sel||"").trim();posPick=ln&&t&&ln.contains(sel.anchorNode)?{i:+ln.dataset.raw,t}:null}
function posRawUse(id,i,k){
  const n=find(id)?.n;if(!n)return;
  const t=posPick&&posPick.i===i?posPick.t:posRawLines(n)[i]?.trim();posPick=null;
  if(!t)return;
  if(k!=="word"&&t.length>128){toast(i18n("Слово начала или конца чека длиннее 128 символов. Выделить в строке одно слово."));return}
  if(k==="word"){
    if((n.words||[]).some(w=>w.msg===t)){toast(`${i18n("Слово уже есть в списке")}: «${t}»`);return}
    wordsEdit(id,l=>l.concat({msg:t,color:"#ff4444",bg:"#000000"}));toast(`${i18n("Консоль добавила слово в подсветку")}: «${t}»`);return;
  }
  const key=k==="start"?"receiptStartWords":"receiptEndWords";
  if(k==="end"&&posByStart(n))return;
  if((n[key]||[]).includes(t)){toast(`${i18n("Слово уже есть в списке")}: «${t}»`);return}
  if((n[key]||[]).length>=32){toast(i18n("В списке уже 32 слова. Удалить слово из списка, чтобы добавить новое."));return}
  n[key]=(n[key]||[]).concat(t);setD(true);gear();toast(`${i18n(k==="start"?"Консоль добавила слово начала чека":"Консоль добавила слово конца чека")}: «${t}»`);
}
function posRawCard(n){
  if(!can("listUnitPosRaw"))return"";
  const e=posRaw.get(n.id)||{},items=e.items||[],lines=items.map(x=>x.text),{s,e:end}=posBounds(n,lines);
  const refresh=`<button type="button" class="btn s" ${e.load?"disabled":""} ${onEv("click",["posRawLoad",`${n.id}`,true])}>${i18n("Обновить")}</button>`;
  const head=e.err?i18n("Консоль не смогла прочитать строки от кассы.")
    :!e.items?i18n("Консоль читает строки от кассы…")
    :items.length?`${i18n("Последняя строка пришла в")} ${clockText(items[items.length-1].at,true)}.`
    :i18n("Строк от кассы пока нет. Проверить адрес, порт и протокол на вкладке «Подключение».");
  return card("Строки от кассы",`<p class="sub" data-pos-raw-head role="status">${head} ${refresh}</p>
    <div class="pos-raw">${items.map((x,i)=>`<div class="pos-raw-ln${i===s?" is-s":""}${i===end?" is-e":""}" data-raw="${i}"><time>${clockText(x.at,true)}</time><span class="pos-raw-t">${escHtml(x.text)}</span>
      <span class="pos-raw-acts">${[["start","Начало чека"],...(posByStart(n)?[]:[["end","Конец чека"]]),["word","Подсветить"]].map(([k,l])=>`<button type="button" class="btn s" ${onEv("mousedown",onEv.prevent,["posRawSel",onEv.el])} ${onEv("click",["posRawUse",`${n.id}`,i,k])}>${i18n(l)}</button>`).join("")}</span></div>`).join("")}</div>
    <p class="sub">${i18n("Выделить слово в строке и нажать кнопку. Без выделения кнопка берёт строку целиком. Так слово совпадёт с тем, что передаёт касса, вплоть до символа.")}</p>`);
}
// Левая колонка (кадр) прилипает к верху и не выше видимой области прокрутки: иначе её низ виден только в конце правой
// колонки. Высота области меняется со строкой плана и окном — её ловит ResizeObserver
let posColRO=null;
function posColFit(){
  const sc=document.querySelector("#main .sc");if(!sc||!sc.querySelector(".pos-l"))return;
  const set=()=>{const cs=getComputedStyle(sc);document.documentElement.style.setProperty("--pos-sc-h",sc.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)+"px")};set();
  posColRO?.disconnect();posColRO=new ResizeObserver(set);posColRO.observe(sc);
}
function posTitlesHtml(n){
  setTimeout(posColFit,0);
  // Другой источник, чем в прошлый раз: строки читаются заново, у того же — берутся из кэша, обновляет «Обновить»
  posRawLoad(n.id,posRawLast!==n.id);posRawLast=n.id;
  return`<div class="pos-grid"><div class="pos-l">${posPreviewCard(n)}</div><div class="pos-r">${posLookCard(n)}${posBillCard(n)}${posShowCard(n)}${pfw(n,"words",posWordsCard(n))}${posRawCard(n)}</div></div>`;
}
// Подключение: драйвер, приём данных, кодировка; разбор — в «Дополнительно». Поля POSLegacy — только у него
function posDriverSet(el){cardFld(el);gear()}
const posAdvOpen=new Set();
function posAdvTog(id,el){if(el.parentElement.open)posAdvOpen.delete(id);else posAdvOpen.add(id)}
function posConnHtml(n){
  const drv=cardFldVal("Производитель",cardFldOrig("Производитель",n.vendor))||"PosXml",legacy=drv==="POSLegacy",proto=posVal(n,"protocol")||"tcp";
  const drvSel=`<div><label>${i18n("Драйвер")}</label><select data-df="Производитель" data-orig="${escHtml(cardFldOrig("Производитель",n.vendor)||"")}" ${onEv("change",["posDriverSet",onEv.el])}>${(posDrivers().includes(drv)?posDrivers():[drv,...posDrivers()]).map(d=>`<option value="${escHtml(d)}" ${d===drv?"selected":""}>${escHtml(d)}${d==="PosXml"?` · ${i18n("рекомендуем")}`:""}</option>`).join("")}</select></div>`;
  const com=proto==="rs232"?`${posSel(n.id,"comPort","COM-порт",[...new Set([n.comPort||"COM1","COM1","COM2","COM3","COM4"])],n.comPort||"COM1")}${posSel(n.id,"baudRate","Скорость, бит/с",nodeProps(n).baudRate?.enum||[9600],posVal(n,"baudRate"))}${posSel(n.id,"parity","Чётность",["none","even","odd"].map(k=>[k,POS_ENUM_RU.parity[k]]),posVal(n,"parity"))}`:"";
  const udp=proto==="udp"?posNum(n.id,n,"udpMaxPacket","Наибольший пакет, байт"):"";
  const enc=posSel(n.id,"encoding","Кодировка",["auto","dos2win","utf8"].map(k=>[k,POS_ENUM_RU.encoding[k]]),posVal(n,"encoding"));
  const terms=n.terminalType&&!POS_TERMINALS.includes(n.terminalType)?[n.terminalType,...POS_TERMINALS]:POS_TERMINALS;
  return card("Подключение",`${bdg(n)}${enabledToggleHtml(n)}<div class="g pos-g" style="margin-top:10px">${fld("Имя",n.name)}${pfw(n,"vendor",drvSel)}${pfw(n,"model",fld("Модель",n.model))}
      ${proto==="rs232"?"":pfw(n,"ip",fld("Адрес кассы или сервера",n.ip))}${proto==="rs232"?"":pfw(n,"port",fld("Порт",n.port,"number"))}${pfw(n,"serverId",sourceServerHtml(n))}${fldRo("MAC",n.mac||"—")}</div>
      <p class="sub">${i18n("Получает события от внешних систем (POS, кассы). Источник работает на одном сервере. Если сервер не работает, источник не переходит на другой сервер. Адрес — адрес сервера или имя кассы, не 0.0.0.0.")}</p>
      ${drv==="PosXml"||nodeFieldOff(n,"vendor")?"":`<div class="nt">${i18n("Без PosXml источник не работает на сервере с Linux, а отчёты по чекам недоступны.")}</div>`}`)
    +card("Приём данных",`<div class="g pos-g">${posSel(n.id,"protocol","Протокол",["tcp","udp","rs232"].map(k=>[k,POS_ENUM_RU.protocol[k]]),proto)}${com}${udp}${enc}</div>
      <details class="pos-adv"${posAdvOpen.has(n.id)?" open":""}><summary ${onEv("click",["posAdvTog",`${n.id}`,onEv.el])}>${i18n("Дополнительно: разбор данных")}</summary>
        <div class="g pos-g" style="margin-top:8px">
          ${legacy?posSel(n.id,"terminalType","Тип терминала",[["","Нет"],...terms.map(t=>[t,t])],n.terminalType||""):""}
          <div${pfa(n,"parserFile")}><label>${i18n("Файл парсера")}</label><div class="gb-in"><input data-sp="pos:${escHtml(n.id)}:parserFile" value="${escHtml(n.parserFile||"")}" placeholder="pos_kassa.prl" ${onEv("change",["posSet",`${n.id}`,"parserFile",onEv.value])}>${spBtn({mode:"file",sid:String(srv(n.id)?.id||""),type:"parser",val:n.parserFile||""})}</div></div>
          ${posSel(n.id,"processing","Обработка строк",["line","event","json"].map(k=>[k,POS_ENUM_RU.processing[k]]),posVal(n,"processing"))}
          ${posNum(n.id,n,"timeoutMs","Таймаут, мс")}
          ${posNum(n.id,n,"timeOffsetMs","Сдвиг времени, мс")}
        </div>
        ${legacy?`<div class="pos-chks">${posChk(n.id,n,"retalix","Касса Retalix")}</div>`:""}
        <p class="sub">${i18n("Парсер нужен, когда касса передаёт данные в своём формате. Файл .txt — парсер XML, файл .prl — парсер POS. Сдвиг времени нужен, когда титры отстают от видео или опережают его.")}</p>
      </details>`)
    +deviceFoldersCardHtml(n);
}
// Длительность: 0 — отдельный вариант, а не число. Одно поле с data-df — число секунд; «Держать до следующей строки» пишет в него 0.
// Пустое значение — тоже «держать» (описание overlayDurationSec): клиент просмотра (liveTitle) без длительности не убирает титры
function posDurHtml(){
  const orig=cardFldOrig("Длительность, с",""),d=String(cardFldVal("Длительность, с",orig)??""),zero=d==="0"||d===""||d==="null",sec=zero?(+orig>0?String(orig):"10"):d;
  return`<div class="pos-dur"><label class="sub">${i18n("Когда убирать чек с экрана оператора")}</label>
    <label class="pos-opt"><input type="radio" name="posdur" ${zero?"":"checked"} ${onEv("change",["posDurMode",onEv.el,"sec"])}><span>${i18n("Через")}</span><input type="number" min="1" class="pos-dur-n" aria-label="${i18n("Длительность, с")}" value="${escHtml(sec)}" ${zero?"disabled":""} data-df="Длительность, с" data-orig="${escHtml(orig??"")}" ${onEv("input",["cardFld",onEv.el])} ${onEv("change",["posDurSet",onEv.el])}><span>${i18n("с после последней строки")}</span></label>
    <label class="pos-opt"><input type="radio" name="posdur" ${zero?"checked":""} ${onEv("change",["posDurMode",onEv.el,"hold"])}><span>${i18n("Держать до следующей строки")}</span></label>
    <p class="sub pos-opt-hint">${i18n("Чек остаётся на экране, пока касса не пришлёт новую строку. Если касса молчала больше 10 секунд, новая строка начинает экран заново.")}</p></div>`;
}
function posDurSet(el){cardFld(el);gear()}
function posDurMode(el,m){const f=el.closest(".pos-dur")?.querySelector(".pos-dur-n");if(!f)return;cardFld({dataset:f.dataset,value:m==="hold"?"0":(f.value||"10")});gear()}
function wordsEdit(id,fn){const n=find(id)?.n;if(!n)return;n.words=fn((n.words||[]).map(w=>({...w})));setD(true);gear()}
function wordSet(id,i,k,v){wordsEdit(id,l=>{if(l[i])l[i][k]=k==="msg"?String(v).trim():v;return l})}
function wordAdd(id){wordsEdit(id,l=>l.concat({msg:`${i18n("Слово")} ${l.length+1}`,color:"#ff4444",bg:"#000000"}))}
function wordDel(id,i){wordsEdit(id,l=>l.filter((w,j)=>j!==i))}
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
// ── Веб-сервер и RTSP-сервер сервера (профиль vms.webserver/1, контракт 0.11.0) ──
// Свойство webServer правится черновиком карточки: строка плана на поле, шаг операции — PATCH properties.webServer.
// Сертификат и ключ HTTPS — файлы из браузера. Консоль читает их в память страницы, сервер проверяет пару (webcert.set с
// check: true) и отдаёт сведения. «Применить» отправляет файлы отдельным запросом webcert.set до операции; webcert.remove
// убирает сертификат. Ключ консоль держит только до «Применить» или «Сбросить» и больше не показывает: сервер его не отдаёт.
// Образец полей — Axxon One 3.0 «Свойства веб-сервера».
const WEB_PROFILE="vms.webserver/1";
const WEB_DEF={on:true,http:80,https:443,prefix:"/",cors:false,recode:false,rtsp:554,rtspHttp:8554,onvif:8081};
const WEB_API={on:"enabled",http:"httpPort",https:"httpsPort",prefix:"urlPrefix",cors:"cors",recode:"recompress",rtsp:"rtspPort",rtspHttp:"rtspHttpPort",onvif:"onvifPort"};
const WEB_PORTS=[["http","Порт HTTP"],["https","Порт HTTPS"],["rtsp","Порт RTSP"],["rtspHttp","Порт RTSP через HTTP"],["onvif","Порт ONVIF-сервера"]];
const WEB_LBL={on:"Веб-сервер",http:"Порт HTTP",https:"Порт HTTPS",prefix:"Префикс адреса",cors:"Запросы с других сайтов (CORS)",recode:"Перекодирование видео",rtsp:"Порт RTSP",rtspHttp:"Порт RTSP через HTTP",onvif:"Порт ONVIF-сервера"};
// ONVIF-сервер (профиль vms.webserver/1 1.1): порт — webServer.onvifPort, правится как другие порты. Работает ли ONVIF-сервер,
// говорит webServer.onvifEnabled — только чтение: в Axxon One 3.0 его включают на компьютере сервера (переменная
// NGP_ONVIFSERVER_ENDPOINT), консоль не включает и не выключает. Образец — Axxon One 3.0 «Configuration of the ONVIF server»
const ONVIF_DP_MIN="3.74";   // Drivers Pack, с которого есть ONVIF-сервер
const WEB_FILE_MAX=65536;
// uid сервера → {vals, base: значения до плана или null, last: поле последней правки, cert и key: {name, text} — выбранные
// файлы (с компьютера человека: text; на сервере: path), src: pc | srv — откуда файлы, drop: убрать сертификат сервера,
// check: {info} или {err} — итог проверки пары, checking: номер идущей проверки}
const webStore=new Map();
function webHas(n){return handOf(n,"server")&&!isUnallocated(n.id)&&(KINDS.get(nodeKind(n))?.implements||[]).includes(WEB_PROFILE)}
function webFromNode(n){const w=n.web||{},v={};Object.entries(WEB_API).forEach(([k,a])=>{v[k]=a in w?w[a]:WEB_DEF[k]});return v}
// Работает ли ONVIF-сервер: true, false или undefined — сервер не сообщает (поля onvifEnabled нет)
function onvifState(n){const e=n.web?.onvifEnabled;return typeof e==="boolean"?e:undefined}
// Без правок значения идут от сервера: ответ и событие потока меняют их сразу
function webOf(n){
  let st=webStore.get(n.id);
  if(!st){st={vals:webFromNode(n),base:null,cert:null,key:null,src:"pc",drop:false,check:null,checking:0};webStore.set(n.id,st)}
  else if(!st.base)st.vals=webFromNode(n);
  return st;
}
function webSet(id,k,v){
  const n=find(id)?.n;if(!n)return;
  const st=webOf(n);
  if(!st.base)st.base={...st.vals};
  st.vals[k]=v;st.last=k;
  setD(true);
}
// Поле ввода: значение — без перерисовки, чтобы не терять курсор; адрес, ошибки и подвал — на месте
function webInput(id,k,el,shown){
  const v=WEB_PORTS.some(([p])=>p===k)||k==="prefix"?el.value.trim():el.value;
  webSet(id,k,v);webRefresh(id,shown?null:k);
}
function webCommit(id,k,el){webInput(id,k,el,true)}
function webToggle(id,k){const n=find(id)?.n;if(!n)return;webSet(id,k,!webOf(n).vals[k]);paint()}
// Файл сертификата или ключа: текст — в память страницы. Выбраны оба — сервер проверяет пару
function webFile(id,k,files){
  const f=files&&files[0],n=find(id)?.n;if(!f||!n)return;
  if(f.size>WEB_FILE_MAX){toast(i18n("Файл больше 64 КБ. Это не файл PEM"));return}
  const rd=new FileReader();
  rd.onload=()=>{
    const st=webOf(n);st[k]={name:f.name,text:String(rd.result||"")};st.drop=false;st.check=null;
    setD(true);webCheck(id);paint();
  };
  rd.onerror=()=>toast(i18n("Консоль не прочитала файл"));
  rd.readAsText(f);
}
function webCheck(id){
  const n=find(id)?.n;if(!n)return;
  const st=webOf(n);if(!st.cert||!st.key)return;
  const seq=++webCheckSeq;st.checking=seq;
  unitAction(id,"webcert.set",webPem(st,true))
    .then(info=>{if(st.checking===seq)st.check={info}})
    .catch(e=>{if(st.checking===seq)st.check={err:e?.problem||{code:e?.code||e}}})
    .finally(()=>{if(st.checking!==seq)return;st.checking=0;if(sel===id&&tab==="web")paint();else cardFootRefresh()});
}
let webCheckSeq=0;
// Параметры webcert.set: файлы с компьютера — текст PEM, файлы на сервере — пути (сервер читает их сам)
function webPem(st,check){
  const p=st.src==="srv"?{certificatePath:st.cert.path,privateKeyPath:st.key.path}:{certificate:st.cert.text,privateKey:st.key.text,certificateName:st.cert.name};
  return check?Object.assign(p,{check:true}):p;
}
// «Где файлы»: смена источника забывает выбранные файлы
function webPathIn(id,k,v){webPath(id,k,v);const e=document.querySelector(`[data-web-err="${k}"]`);if(e)e.textContent=""}
function webSrc(id,v){
  const n=find(id)?.n;if(!n)return;
  const st=webOf(n);if(st.src===v)return;
  st.src=v;st.cert=null;st.key=null;st.check=null;st.checking=0;
  paint();cardFootRefresh();
}
// Путь файла на сервере: набран руками или выбран в окне; оба пути указаны — сервер проверяет пару
function webPath(id,k,v){
  const n=find(id)?.n;if(!n)return;
  const st=webOf(n),t=String(v||"").trim();
  st[k]=t?{name:t.split(/[\\/]/).pop(),path:t}:null;st.drop=false;st.check=null;st.checking=0;
  setD(true);
  if(st.cert&&st.key)webCheck(id);else cardFootRefresh();
}
// «Убрать сертификат»: выбранные файлы забываются; сертификат сервера уйдёт после «Применить»
function webClearCert(id){
  const n=find(id)?.n;if(!n)return;
  const st=webOf(n);st.cert=null;st.key=null;st.check=null;st.checking=0;st.drop=!!n.webCert;
  setD(true);paint();
}
// HTTPS после «Применить»: новая пара файлов или сертификат сервера, который не убирают
function webHttpsOn(n,st=webOf(n)){return st.cert||st.key?!!(st.cert&&st.key):!st.drop&&!!n.webCert}
// Сведения для показа: новой пары — итог проверки сервером, иначе — сертификат сервера
function webCertNow(n,st=webOf(n)){return st.cert||st.key?st.check?.info||null:st.drop?null:n.webCert||null}
const WEB_CERT_ERR={
  CERTIFICATE_INVALID:{cert:"Файл не в формате PEM. Выбрать файл .pem, .crt или .cer с сертификатом",key:"Ключ не в формате PEM, или у ключа есть пароль. Выбрать ключ без пароля в формате PEM"},
  CERTIFICATE_EXPIRED:{cert:"Срок сертификата кончился или ещё не начался. Выбрать действующий сертификат"},
  KEY_MISMATCH:{key:"Ключ не подходит к сертификату. Выбрать ключ этого сертификата"},
};
// Ошибки полей: порт вне 1–65535, два одинаковых порта, порт из диапазона видео, нет пары к файлу, отказ проверки сервером
function webErrors(n){
  const st=webOf(n),v=st.vals,err={},by=new Map(),res=n.webRes;
  WEB_PORTS.forEach(([k,l])=>{
    const s=String(v[k]??"").trim(),p=Number(s);
    if(!/^\d+$/.test(s)||p<1||p>65535){err[k]=i18n("Ввести число от 1 до 65535");return}
    if(res&&p>=res.from&&p<=res.to){err[k]=`${i18n("Порты")} ${res.from}–${res.to} ${i18n("веб-сервер занимает под видео. Выбрать другой порт")}`;return}
    (by.get(p)||by.set(p,[]).get(p)).push([k,l]);
  });
  // Два одинаковых порта: ошибка — у поля, которое пользователь менял последним, иначе у второго поля
  by.forEach(g=>{if(g.length<2)return;
    const bad=g.some(([k])=>k===st.last)?g.filter(([k])=>k===st.last):g.slice(1);
    bad.forEach(([k])=>{const other=g.find(([x])=>x!==k);err[k]=`${i18n("Этот порт уже занимает поле")} «${i18n(other[1])}»`})});
  if(!String(v.prefix||"").startsWith("/"))err.prefix=i18n("Префикс начинается с «/», например /vms");
  else if(/\s/.test(v.prefix))err.prefix=i18n("Убрать пробелы из префикса");
  if(st.cert&&!st.key)err.key=i18n("Указать файл ключа. Без ключа HTTPS не работает");
  if(st.key&&!st.cert)err.cert=i18n("Указать файл сертификата. Без сертификата HTTPS не работает");
  const ce=st.check?.err;
  if(ce&&ce.code==="VALIDATION_FAILED"&&/^\/params\/(certificate|privateKey)Path$/.test(ce.field||"")){
    const f=ce.field==="/params/privateKeyPath"?"key":"cert",r=ce.params?.reason;
    err[f]=r==="notFound"?i18n("Сервер не нашёл файл. Проверить путь."):r==="denied"?i18n("У службы сервера нет права читать файл. Дать ей право на чтение."):r==="notFile"?i18n("Это папка, а не файл. Выбрать файл."):`${i18n("Сервер не проверил файлы")}: ${problemText({problem:ce},n)}`;
  }else if(ce){
    const f=ce.field==="/params/privateKey"?"key":"cert",t=WEB_CERT_ERR[ce.code]?.[f];
    err[f]=t?i18n(t):ce.code==="DEVICE_OFFLINE"?i18n("Сервер без связи. Консоль не проверила файлы"):`${i18n("Сервер не проверил файлы")}: ${problemText({problem:ce},n)}`;
  }
  return err;
}
function webPrefix(v){const p=String(v.prefix||"/").trim()||"/";return p.endsWith("/")?p:p+"/"}
function webUrls(n,v,https){
  if(!v.on)return[];
  const host=n.ip||"localhost",port=(p,d)=>Number(p)===d?"":`:${p}`,out=[`http://${host}${port(v.http,80)}${webPrefix(v)}`];
  if(https)out.unshift(`https://${host}${port(v.https,443)}${webPrefix(v)}`);
  return out;
}
function webStatusText(n){
  const st=webOf(n);
  return !st.vals.on?i18n("выключен"):webHttpsOn(n,st)?"HTTPS":"HTTP";
}
// Плитка на вкладке «Общие»: состояние веб-сервера и ONVIF-сервера, щелчок открывает вкладку «Веб, RTSP, ONVIF»
function webTileHtml(n){
  if(!webHas(n))return"";
  return`<button type="button" class="mc" data-web-tile${pfa(n,"webServer")} ${onEv("click",["goTab","web"])}><span>${i18n("Веб, RTSP, ONVIF")}</span><b>${escHtml(webStatusText(n))} · ONVIF ${escHtml(onvifState(n)===false?i18n("выключен"):String(webOf(n).vals.onvif))}</b></button>`;
}
function webPortFld(n,k,l,err,dis){
  const v=webOf(n).vals;
  return`<div class="web-f"><label for="web-${k}">${i18n(l)}</label><input id="web-${k}" type="text" inputmode="numeric" maxlength="5" value="${escHtml(v[k])}" ${dis} aria-invalid="${!!err[k]}" ${onEv("input",["webInput",`${n.id}`,`${k}`,onEv.el])} ${onEv("change",["webCommit",`${n.id}`,`${k}`,onEv.el])}><div class="fld-err" data-web-err="${k}">${escHtml(err[k]||"")}</div></div>`;
}
// Флажок, а не переключатель: значение вступает в силу только после «Применить» в плане
function webSwHtml(n,k,title,hint,dis=""){
  const on=!!webOf(n).vals[k];
  return`<label class="web-cb"><input type="checkbox" data-web-cb="${k}" ${on?"checked":""} ${dis} ${onEv("change",["webToggle",`${n.id}`,`${k}`])}><span>${i18n(title)}<small>${i18n(hint)}</small></span></label>`;
}
function webAddrHtml(n){
  // Правило 2 версии профиля: поля ip нет в версии сервера — адреса консоль не знает
  if(nodeFieldOff(n,"ip"))return"";
  const st=webOf(n),u=webUrls(n,st.vals,webHttpsOn(n,st));
  if(!u.length)return`<span class="sub">${i18n("Веб-сервер выключен. Браузер и мобильные клиенты не подключатся к серверу.")}</span>`;
  return`<span class="web-addr-l">${i18n("Адрес")}:</span> ${u.map(x=>copyChipHtml(x,"Адрес")).join(" ")}`;
}
function webDay(iso){const d=new Date(iso);return isNaN(d)?"—":`${String(d.getDate()).padStart(2,"0")}.${String(d.getMonth()+1).padStart(2,"0")}.${d.getFullYear()}`}
function webCertHtml(n,err,dis){
  const st=webOf(n),info=webCertNow(n,st),srvCert=!st.drop&&!st.cert&&!st.key&&!!n.webCert;
  const ro=can("runUnitAction")?dis:"disabled";
  const shown=k=>st[k]?`<span class="web-file-n">${lu("file-text")} ${escHtml(st[k].name)}</span>`
    :srvCert?`<span class="web-file-n">${lu(k==="key"?"lock":"file-text")} ${escHtml(k==="key"?i18n("сервер хранит ключ"):n.webCert.fileName||i18n("сертификат на сервере"))}</span>`
    :`<span class="sub">${i18n("Файл не выбран")}</span>`;
  const pick=(k,l)=>`<div class="web-f web-f-wide"><label>${i18n(l)}</label><div class="web-file" data-web-file="${k}">${shown(k)}
      <label class="btn s web-file-b">${i18n(st[k]||srvCert?"Другой файл":"Выбрать файл")}<input type="file" hidden accept=".pem,.crt,.cer,.key" ${ro} ${onEv("change",["webFile",`${n.id}`,`${k}`,onEv.files])}></label></div><div class="fld-err" data-web-err="${k}">${escHtml(err[k]||"")}</div></div>`;
  // Откуда файлы: с компьютера человека или с диска сервера (окно выбора файла на сервере). Нет команды files.list — только компьютер
  const canSrv=spHas(),srvSrc=canSrv&&st.src==="srv";
  const pickSrv=(k,l,ty)=>`<div class="web-f web-f-wide"><label>${i18n(l)}</label><div class="gb-in"><input data-sp="web:${escHtml(n.id)}:${k}" value="${escHtml(st[k]?.path||"")}" placeholder="${k==="cert"?"D:\\Certs\\fullchain.pem":"D:\\Certs\\privkey.pem"}" ${ro} ${onEv("change",["webPathIn",`${n.id}`,k,onEv.value])}>${ro?"":spBtn({mode:"file",sid:`${n.id}`,type:ty,val:st[k]?.path||""})}</div><div class="fld-err" data-web-err="${k}">${escHtml(err[k]||"")}</div></div>`;
  const srcSel=canSrv?`<div class="web-src" role="radiogroup" aria-label="${i18n("Где файлы")}" data-web-src><span class="sub">${i18n("Где файлы")}</span>${[["pc","На этом компьютере"],["srv","На сервере"]].map(([v,t])=>`<label><input type="radio" name="web-src" ${st.src===v?"checked":""} ${ro} ${onEv("change",["webSrc",`${n.id}`,v])}>${i18n(t)}</label>`).join("")}</div>`:"";
  const hint=srvSrc?i18n("Сервер прочитает файлы по этим путям после «Применить». Сервер проверит, что ключ подходит к сертификату."):`${i18n("Консоль отправит файлы на сервер")} «${escHtml(locName(n))}» ${i18n("после «Применить». Сервер проверит, что ключ подходит к сертификату, и сохранит ключ у себя. Консоль ключ больше не покажет. Формат PEM: .pem, .crt, .key. Файлы PFX не подходят. Ключ — без пароля.")}`;
  const days=info?Math.ceil((Date.parse(info.notAfter)-Date.now())/86400000):0;
  const sum=info?`<div class="web-cert" data-web-cert>
      <div><span>${i18n("Кому выдан")}</span><b>${escHtml(info.subject)}</b>${info.wildcard?` <span class="bd">${i18n("wildcard: все поддомены")}</span>`:""}</div>
      <div><span>${i18n("Кем выдан")}</span><b>${escHtml(info.issuer)}</b></div>
      <div><span>${i18n("Действует")}</span><b>${webDay(info.notBefore)} – ${webDay(info.notAfter)}</b> <span class="sub" data-web-days>${uiLang==="ru"?`ещё ${days} ${plural(days,"день|дня|дней")}`:`${days} ${days===1?"day":"days"} left`}</span></div>
      <div><span>${i18n("Проверка")}</span><b>${i18n(info.keyMatches?"ключ подходит к сертификату":"ключ не подходит к сертификату")}</b></div>
      <div><span>${i18n("Цепочка")}</span><b>${i18n(info.chain==="full"?"полная":info.chain==="self"?"нет: сертификат самоподписанный":"без промежуточного сертификата")}</b></div>
    </div>${info.chain==="partial"?`<div class="nt bk-warn">${lu("triangle-alert")} ${i18n("В файле нет промежуточного сертификата. Часть браузеров не доверит серверу. Указать файл с полной цепочкой (обычно fullchain.pem).")}</div>`:""}
    ${info.chain==="self"?`<div class="nt bk-warn">${lu("triangle-alert")} ${i18n("Браузеры покажут предупреждение «Подключение не защищено». Для доступа из интернета указать сертификат центра сертификации.")}</div>`:""}`
    :st.checking?`<p class="sub" data-web-checking>${i18n("Сервер проверяет файлы…")}</p>`:"";
  const none=!st.cert&&!st.key&&!srvCert?`<div class="nt">${i18n(st.drop?"Консоль уберёт сертификат после «Применить». Веб-сервер будет работать только по HTTP.":"Сертификата нет, поэтому веб-сервер работает только по HTTP. Чтобы включить HTTPS, указать файл сертификата и файл ключа.")}</div>`:"";
  return card("Сертификат HTTPS",`${none}${srcSel}<div class="web-row">${srvSrc?pickSrv("cert","Путь к сертификату","cert")+pickSrv("key","Путь к ключу","key"):pick("cert","Файл сертификата")+pick("key","Файл ключа")}</div>
    <p class="sub web-hint">${hint} ${i18n("Подходят сертификаты TLS 1.2 и 1.3, в том числе wildcard (*.example.ru) — один сертификат на все поддомены.")}</p>${sum}`,
    st.cert||st.key||srvCert?`<span class="tfoot-gap"></span><button type="button" class="btn s" data-web-clear ${ro} ${onEv("click",["webClearCert",`${n.id}`])}>${i18n("Убрать сертификат")}</button>`:"");
}
function webSrvHtml(n){
  const st=webOf(n),v=st.vals,err=webErrors(n),dis=v.on?"":"disabled",res=n.webRes;
  const main=card("Веб-сервер",`
    ${webSwHtml(n,"on","Веб-сервер включён","Через веб-сервер к серверу подключаются браузер, мобильные клиенты и внешние программы по HTTP API.")}
    <div class="web-body ${v.on?"":"web-dim"}">
      <div class="web-row">${webPortFld(n,"http","Порт HTTP",err,dis)}${webPortFld(n,"https","Порт HTTPS",err,dis)}
        <div class="web-f"><label for="web-prefix">${i18n("Префикс адреса")}</label><input id="web-prefix" type="text" spellcheck="false" maxlength="200" value="${escHtml(v.prefix)}" ${dis} aria-invalid="${!!err.prefix}" ${onEv("input",["webInput",`${n.id}`,"prefix",onEv.el])} ${onEv("change",["webCommit",`${n.id}`,"prefix",onEv.el])}><div class="fld-err" data-web-err="prefix">${escHtml(err.prefix||"")}</div></div></div>
      <div class="web-addr" data-web-addr>${webAddrHtml(n)}</div>
      ${res?`<p class="sub web-hint"${pfa(n,"webReservedPorts")}>${i18n("Для видео в браузере веб-сервер также занимает порты")} ${res.from}–${res.to} (${i18n("9001 и по одному на ядро процессора")}). ${i18n("Открыть эти порты в сетевом экране сервера.")}</p>`:""}
    </div>`,`<span class="tfoot-gap"></span><span class="bd ${v.on?"":"off"}" data-web-badge>${escHtml(webStatusText(n))}</span>`);
  const video=card("Видео и запросы из браузера",`
    ${webSwHtml(n,"recode","Перекодировать видео для браузера","Веб-сервер переводит видео, которое браузер не показывает (например, H.265), в формат для браузера. Это нагружает процессор сервера. Выключено: браузер получает видео как есть.",dis)}
    ${webSwHtml(n,"cors","Разрешить запросы с других сайтов (CORS)","Веб-приложения с других адресов смогут обращаться к веб-серверу из браузера. Включить, если ваше веб-приложение работает на другом адресе.",dis)}`);
  const rp=Number(v.rtsp);
  const rtsp=card("RTSP-сервер",`<div class="web-row">${webPortFld(n,"rtsp","Порт RTSP",err,"")}${webPortFld(n,"rtspHttp","Порт RTSP через HTTP",err,"")}</div>
    <p class="sub web-hint">${i18n("Плееры и другие системы забирают видео с сервера по RTSP. Они входят под именем и паролем пользователя консоли и получают видео только тех камер, которые этот пользователь может смотреть по своим правам.")}</p>
    <div class="web-rtsp-ex"><span class="web-addr-l">${i18n("Адрес потока камеры")}:</span> ${copyChipHtml(`rtsp://${i18n("имя")}:${i18n("пароль")}@${(nodeFieldOff(n,"ip")?"":n.ip)||"localhost"}${rp===554?"":":"+v.rtsp}/hosts/${i18n("ИМЯ-СЕРВЕРА")}/DeviceIpint.N/SourceEndpoint.video:0:0`,"Адрес")} <span class="sub web-rtsp-n">${i18n("N — номер камеры, имя сервера — заглавными буквами")}</span></div>
    <p class="sub web-hint">${i18n("Имя пользователя для RTSP начинается с латинской буквы и содержит только латинские буквы, цифры и символы / - _ . : +")}</p>
    <p class="sub web-hint" data-rtsp-advice>${i18n("Для программы (видеостены, регистратора) заведите служебного пользователя с ролью «только просмотр». Тогда программа не получит больше камер, чем нужно, и не зависит от пароля человека.")}${can("listAccessKeys")?` ${i18n("Выпустите этому пользователю ключ доступа. В адресе RTSPS стоят идентификатор и секрет ключа, а не имя и пароль пользователя. Ключ можно отозвать отдельно.")} <button type="button" class="lk" ${onEv("click",["setApp","acc"],["accGo","keys"])}>${i18n("Ключи доступа")}</button>`:""}</p>`);
  // Правило 2 версии профиля: настройки веб-, RTSP- и ONVIF-сервера — поле webServer, сертификат — webCertificate
  const ws=h=>pfw(n,"webServer",h);
  return`<div class="web-tab">${ws(main)}${pfw(n,"webCertificate",webCertHtml(n,err,dis))}${ws(video)}${ws(rtsp)}${ws(onvifCardHtml(n,err))}</div>`;
}
// Камеры сервера, у которых поток в MJPEG: ONVIF-сервер их не отдаёт. Список — запрос /units?serverId, все страницы;
// кодек — что отдаёт камера (properties.codec) или что задала консоль на вкладке «Видео» (заглушка cvCfg)
const ONVIF_MJ=new Map();   // uid сервера → {cams: [{uid, name, codec}] | null, err}
function onvifMjpegOf(n){
  let m=ONVIF_MJ.get(n.id);if(m)return m;
  m={cams:null,err:false};ONVIF_MJ.set(n.id,m);
  unitsAll({serverId:n.id,implements:"vms.camera/1"}).then(items=>{m.cams=items.map(u=>({uid:u.uid,name:u.name,codec:u.properties?.codec||""}))})
    // Отказ: сообщение остаётся до следующего открытия вкладки, тогда консоль спросит снова
    .catch(()=>{m.err=true;ONVIF_MJ.delete(n.id)})
    // Только блок камер, без перерисовки карточки: курсор в поле порта остаётся на месте
    .finally(()=>{const box=app==="hw"&&sel===n.id&&tab==="web"&&document.querySelector("[data-onvif-mj-box]");if(box)box.innerHTML=onvifMjHtml(n,m)});
  return m;
}
function onvifMjpegCams(n,m=onvifMjpegOf(n)){
  const is=x=>/mjpe?g/i.test(x||"");
  if(!m.cams)return null;
  return m.cams.filter(c=>{const cfg=cvCfg.get(c.uid)?.streams;return cfg?Object.values(cfg).some(x=>is(x.codec)):is(c.codec)});
}
function onvifGoCam(uid){openNode(uid,{app:"hw",tab:"vid"});hwFlashLanding()}
function onvifDpOk(v){return!!v&&verCmp(v,ONVIF_DP_MIN)>=0}
function onvifPortOk(v){const s=String(v??"").trim();return/^\d+$/.test(s)&&+s>=1&&+s<=65535}
function onvifAddr(n,v){return`${n.ip||"localhost"}:${String(v.onvif).trim()}`}
function onvifAddrHtml(n){
  const v=webOf(n).vals;
  if(onvifState(n)===false||!onvifPortOk(v.onvif)||nodeFieldOff(n,"ip"))return"";
  return`<span class="web-addr-l">${i18n("Адрес для другой VMS")}:</span> ${copyChipHtml(onvifAddr(n,v),"Адрес")}`;
}
// Метка в заголовке блока: состояние и порт («работает · порт 8081»); сервер не сообщает состояние — только порт
function onvifBadge(n){
  const v=webOf(n).vals,st=onvifState(n);
  if(!onvifPortOk(v.onvif))return i18n("нет порта");
  const port=String(v.onvif).trim();
  return st===undefined?`${i18n("порт")} ${port}`:bridgeT(st?"работает · порт {порт}":"выключен · порт {порт}",{порт:port});
}
function onvifMjHtml(n,m=onvifMjpegOf(n)){
  const mj=onvifMjpegCams(n,m);
  if(!mj)return`<p class="sub web-hint" data-onvif-mjpeg>${i18n(m.err?"Консоль не получила список камер сервера.":"Консоль проверяет кодеки камер…")}</p>`;
  if(!mj.length)return`<p class="sub web-hint onvif-ok" data-onvif-mjpeg>${lu("circle-check")} <span>${i18n("На сервере нет камер с кодеком MJPEG, поэтому ONVIF-сервер отдаёт все камеры.")}</span></p>`;
  const k=mj.length;
  return`<div class="nt bk-warn" data-onvif-mjpeg>${lu("triangle-alert")} ${uiLang==="ru"?`У ${k} ${plural(k,"камеры|камер|камер")} кодек MJPEG. ONVIF-сервер не отдаёт эти камеры. Чтобы другая VMS получила их видео, сменить кодек камеры на H.264 или H.265.`:`${k} ${k===1?"camera uses":"cameras use"} the MJPEG codec. The ONVIF server does not send these cameras. To give their video to another VMS, change the camera codec to H.264 or H.265.`}
      <div class="onvif-mj">${mj.slice(0,8).map(c=>`<button type="button" class="lk" ${onEv("click",["onvifGoCam",`${c.uid}`])}>${escHtml(c.name)}</button>`).join(", ")}${k>8?` ${i18n("и ещё")} ${k-8}`:""}</div></div>`;
}
function onvifCardHtml(n,err){
  const v=webOf(n).vals,st=onvifState(n),dp=srvProp(n,"driversPackVersion");
  const req=`<ul class="onvif-req">
      ${dp!==undefined?`<li class="${onvifDpOk(dp)?"ok":"bad"}">${lu(onvifDpOk(dp)?"circle-check":"circle-x")} <span>${i18n("ONVIF-серверу нужен Drivers Pack 3.74 или новее. На сервере версия")} <b>${escHtml(dp)}</b>.</span></li>`:""}
      <li>${lu("network")} <span>${i18n("Открыть порт ONVIF-сервера в сетевом экране сервера. Задать каждому узлу свой порт ONVIF-сервера.")}</span></li>
    </ul>`;
  // Состояние — только чтение: консоль ONVIF-сервер не включает (в Axxon One его включает переменная на компьютере сервера)
  const what=i18n("Другие VMS и программы ONVIF (например, ONVIF Device Manager) добавляют этот сервер как регистратор и получают видео его камер.");
  const state=st===true?`<p class="sub web-hint onvif-ok" data-onvif-state="on">${lu("circle-check")} <span><b>${i18n("ONVIF-сервер работает.")}</b> ${what}</span></p>`
    :st===false?`<div class="nt" role="status" data-onvif-state="off"><span class="st-dot st-off"></span> <b>${i18n("ONVIF-сервер выключен.")}</b> ${i18n("Консоль не включает ONVIF-сервер. Чтобы включить, на компьютере сервера задать системную переменную NGP_ONVIFSERVER_ENDPOINT с IP-адресом сервера и перезапустить сервер.")}</div>`
    :`<p class="sub web-hint" data-onvif-state="unknown">${what}</p>`;
  return card("ONVIF-сервер",`
    ${state}
    <div class="web-body">
      <div class="web-row">${webPortFld(n,"onvif","Порт ONVIF-сервера",err,"")}</div>
      ${st===false?`<p class="sub web-hint" data-onvif-off-hint>${i18n("Сервер начнёт принимать запросы ONVIF на этом порту, когда ONVIF-сервер включат.")}</p>`:""}
      <div class="web-addr" data-onvif-addr>${onvifAddrHtml(n)}</div>
      ${req}
      <div data-onvif-mj-box>${onvifMjHtml(n)}</div>
    </div>`,`<span class="tfoot-gap"></span><span class="bd ${st===false?"off":""}" data-onvif-badge>${escHtml(onvifBadge(n))}</span>`);
}
// После ввода: адрес и ошибки — без перерисовки карточки
// typing — поле, в котором пользователь ещё вводит: его новую ошибку консоль покажет после ухода из поля, исправленную — сразу
function webRefresh(id,typing){
  const n=find(id)?.n;if(!n)return;
  const err=webErrors(n);
  document.querySelectorAll("[data-web-err]").forEach(el=>{
    const k=el.dataset.webErr;if(k===typing&&err[k]&&!el.textContent)return;el.textContent=err[k]||"";
    el.parentElement?.querySelector("input:not([type=file])")?.setAttribute("aria-invalid",String(!!err[k]));
  });
  const a=document.querySelector("[data-web-addr]");if(a)a.innerHTML=webAddrHtml(n);
  const o=document.querySelector("[data-onvif-addr]");if(o)o.innerHTML=onvifAddrHtml(n);
  const ob=document.querySelector("[data-onvif-badge]");if(ob)ob.textContent=onvifBadge(n);
}
function webValText(k,v){
  if(k==="on")return i18n(v?"включён":"выключен");
  if(k==="cors"||k==="recode")return i18n(v?"включено":"выключено");
  return String(v??"")||"—";
}
function webApiVal(k,v){return WEB_PORTS.some(([p])=>p===k)?Number(v):k==="prefix"?String(v??"").trim():!!v}
// Строки плана: одна на изменённое поле (шаг операции), сертификат — отдельная строка с запросом до операции
function webPlanRows(n,out){
  if(!webHas(n))return;
  const st=webStore.get(n.id);if(!st)return;
  if(st.base)Object.keys(WEB_DEF).forEach(k=>{
    if(String(st.base[k])===String(st.vals[k]))return;
    out.push({node:n,webKey:k,from:st.base[k],to:st.vals[k],label:k==="onvif"?`${i18n("ONVIF-сервер")}: ${i18n("Порт")}`:`${i18n(k.startsWith("rtsp")?"RTSP-сервер":"Веб-сервер")}: ${i18n(WEB_LBL[k])}`,fromT:webValText(k,st.base[k]),toT:webValText(k,st.vals[k])});
  });
  const lb=`${i18n("Веб-сервер")}: ${i18n("Сертификат HTTPS")}`,was=n.webCert?n.webCert.subject:"—";
  if(st.cert&&st.key)out.push({node:n,webCert:"set",pem:webPem(st),label:lb,fromT:was,
    toT:st.check?.info?`${st.check.info.subject} (${st.cert.path||st.cert.name})`:st.cert.path||st.cert.name});
  else if(st.drop&&n.webCert)out.push({node:n,webCert:"remove",label:lb,fromT:was,toT:i18n("нет, только HTTP")});
}
function webPlanBlock(n){
  if(!webHas(n))return"";
  const st=webStore.get(n.id);if(!st)return"";
  if(Object.keys(webErrors(n)).length)return"Исправить ошибки на вкладке «Веб, RTSP, ONVIF»";
  if(st.checking)return"Подождать: сервер проверяет файлы сертификата";
  return"";
}
// Шаг операции: поле webServer — JSON Merge Patch, остальные поля сервер не трогает
function webItem(n,r){return{uid:n.id,patch:{properties:{webServer:{[WEB_API[r.webKey]]:webApiVal(r.webKey,r.to)}}}}}
// Отдельный запрос до операции: сертификат веб-сервера (webcert.set, webcert.remove) и команды сервера (setLogLevel)
function webCallOf(r){return!!r.webCert||!!r.srvCmd}
function webCallRun(n,r){
  const go=r.srvCmd?unitAction(n.id,r.srvCmd,{level:r.level}):r.webCert==="set"?unitAction(n.id,"webcert.set",r.pem):unitAction(n.id,"webcert.remove",{});
  // Сервер принял ключ — строка плана его забывает: отчёт очереди и тост «Отменить» держат строку дольше «Применить».
  // При отказе ключ остаётся для «Повторить неудачные» до закрытия отчёта
  return go.then(()=>{r.pem=null;return API.get(`/units/${n.id}`)}).then(u=>hwApplyUnit(u));
}
// «Применить» и «Сбросить»: черновик веб-сервера и выбранные файлы забываются, значения снова идут от сервера
function webPlanForget(id){webStore.delete(id);srvLogDraft.delete(id)}
// ONVIF-сервер в плане: новый порт перезапускает ONVIF-сервер; у выключенного ONVIF-сервера порт только сохраняется
function onvifPlanNote(n,d){
  const v=webOf(n).vals,who=`${i18n("Сервер")} «${escHtml(locName(n))}»`,addr=`<b>${escHtml(onvifAddr(n,v))}</b>`;
  const t=onvifState(n)===false?`${who} ${i18n("сохранит порт ONVIF-сервера. ONVIF-сервер выключен, поэтому другие VMS ничего не заметят.")}`
    :`${who} ${i18n("перезапустит ONVIF-сервер. Другие VMS потеряют видео этого сервера на время перезапуска.")} ${i18n("Новый адрес для другой VMS")}: ${addr}. ${i18n("Поменять адрес устройства в другой VMS.")}`;
  return`<div class="nt bk-warn" data-plan-onvif>${lu("triangle-alert")} ${t}</div>`;
}
// Предупреждение в плане: что перезапустится и где искать веб-сервер после применения
function webPlanNote(n,d){
  const rows=d.filter(r=>(r.webKey&&r.webKey!=="onvif")||r.webCert),ov=d.some(r=>r.webKey==="onvif");if(!rows.length&&!ov)return"";
  const ovNote=ov?onvifPlanNote(n,d):"";
  if(!rows.length)return ovNote;
  const st=webOf(n),was=webUrls(n,st.base||st.vals,!!n.webCert),now=webUrls(n,st.vals,webHttpsOn(n,st));
  const web=rows.some(r=>r.webCert||!r.webKey.startsWith("rtsp")),rt=rows.some(r=>r.webKey&&r.webKey.startsWith("rtsp"));
  const moved=JSON.stringify(was)!==JSON.stringify(now);
  return`<div class="nt bk-warn" data-plan-web>${lu("triangle-alert")} ${i18n("Сервер")} «${escHtml(locName(n))}» ${i18n("перезапустит")} ${web&&rt?i18n("веб-сервер и RTSP-сервер"):web?i18n("веб-сервер"):i18n("RTSP-сервер")}. ${i18n("Клиенты потеряют связь с сервером на время перезапуска.")}
    ${web&&moved?`<br>${now.length?`${i18n("Новый адрес")}: <b>${now.map(escHtml).join(" · ")}</b>. ${i18n("Если консоль открыта через этот веб-сервер, открыть её снова по новому адресу.")}`:i18n("После применения браузер и мобильные клиенты не подключатся к серверу. Если консоль открыта через этот веб-сервер, она потеряет связь с сервером.")}`:""}</div>
    ${ovNote}${rows.some(r=>r.webCert)?`<p class="sub" data-plan-webcert>${rows.some(r=>r.webCert==="set"&&r.pem&&r.pem.certificatePath)?i18n("Консоль отправит серверу пути к файлам отдельным запросом до операции. Сервер прочитает файлы сам. «Отменить» после применения пути не вернёт."):i18n("Сертификат консоль отправит на сервер отдельным запросом до операции. «Отменить» после применения его не вернёт.")}</p>`:""}`;
}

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
function serverLabelAdd(id,v){
  const n=find(id)?.n,x=String(v||"").trim();if(!n||!x)return;
  if(!(n.labels||[]).includes(x))n.labels=[...(n.labels||[]),x];
  setD(true);paint();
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
  if(n.type==="camera"&&!isSchemaNode(n))return`<div class="cs-cq">${csModeLine(n,tab)}${csTabWrap(n,formBase(n)+(tab==="gen"?"":drvSecsHtml(n,tab)+(tab==="vid"?pmSecHtml(n)+otSecHtml(n):tab==="ptz"&&ptzHas(n)?ttSecHtml(n):"")+ruleUsesFor(n)))}</div>`;
  if(handOf(n,"ipsrv")&&!isSchemaNode(n))return`<div class="cs-cq">${ipsModeLine(n,tab)}${csTabWrap(n,formBase(n)+(tab==="gen"?ruleUsesFor(n):""))}</div>`;
  if(tab==="lists"&&handOf(n,"domain"))return listsTabHtml(n);
  // Вкладка «Общие» сервера: три блока и больше — оглавление «На этой странице» (правило 3)
  if(tab==="gen"&&handOf(n,"server")&&!isSchemaNode(n)&&!isUnallocated(n.id))return`<div class="cs-cq">${csTabWrap(n,formBase(n)+ruleUsesFor(n),true)}</div>`;
  return tab==="topo"&&(handOf(n,"domain")||handOf(n,"server"))?g7Html(n):formBase(n)+ruleUsesFor(n)}
// Переключатель карточки: вид меняется сразу, значение уходит с «Применить»
function swToggle(el){el.classList.toggle("on");setD(true)}
function storageSet(id,k,v){const n=find(id)?.n;if(!n)return;n[k]=k==="size"?gbStr(v):v;setD(true);if(k!=="size")gear()}
function archEncToggle(el,id){archSet(id,"enc",!el.classList.contains("on"))}
function archAdmitsToggle(el,id){const a=archById(id);if(!a)return;if(el.classList.contains("on"))a.admits=false;else delete a.admits;setD(true);gear()}
function formBase(n){
  if(!(lanSrvTab(n)&&(tab==="cams"||tab==="disk")))lan.away=true;
  if(isSchemaNode(n))return schemaFormHtml(n,tab);
  if(lanTabOpen(n)&&n.type!=="archive"&&!handOf(n,"domain")&&!(lanSrvTab(n)&&tab==="disk"))return lanSrvTab(n)?lanForTab(n,"cams"):lanCardHtml(n);
  if(n.type==="found")return foundCardHtml(n.domainId);
  if(n.type==="founddev")return foundDeviceCardHtml(n);
  if(n.type==="archive"){
    const sv=archServer(n),cams=archCameras(n.id),net=archIsNetwork(n),vols=archVols(n),k=archAddr(n),spec=archSpec(n);
    if(tab==="cams"&&spec.recordModes.length)return lanCardHtml(n);
    if(tab==="edge")return edgeArchHtml(n);
    const canEnc=archCanEncrypt(n);
    const rules={disk:"На одном диске у хранилища один том. Том — это весь раздел или файл заданного размера. Весь раздел форматируют в SolidStore, и запись заполняет его до конца. Системный диск нельзя отдать целиком.",
      nas:"Том — файл заданного размера в папке NAS (SMB2/SMB3, NFS, CIFS, iSCSI). Пользователь — с префиксом домена или компьютера: домен\\имя. В Windows к одному NAS одновременно подключается один пользователь.",
      bucket:"Том — это бакет (у Azure — контейнер). Его создают заранее в консоли провайдера. Томов может быть несколько. Объём не ограничен, его можно изменить без перезапуска. Делать тома одного размера, иначе глубина архива будет меняться при записи по кругу."}[k];
    return archNoCamsHtml(n)+card("Параметры хранилища",`<div class="nt ${net?"":"ok"}">${archOwnerLine(n)}</div>
      <div class="g" style="margin-top:10px">${archFld(n.id,"Имя","name",locName(n))}${pfw(n,"retentionDays",archFld(n.id,"Глубина, дней","days",n.days,"number","0 — без ограничения"))}
        ${fldRo("Тип",archKindLabel(n))}
        <div${pfa(n,"storage")}>${fldRo("Тип хранения",k==="bucket"?i18n("Облачное"):i18n((ARCH_STORAGE.find(x=>x[0]===n.storage)||ARCH_STORAGE[0])[1])).replace(/^<div>|<\/div>$/g,"")}<div class="bk-hint">${i18n("задают при создании, потом его нельзя изменить. Сервер размечает тома под этот тип")}</div></div>
        ${spec.archiveModes.length?`<div data-arch-mode${pfa(n,"recordMode")}><label>${i18n("Когда писать")}</label><select ${onEv("change",["archSet",`${n.id}`,"recordMode",onEv.value])}>${archModeOpts(spec,n.recordMode||"")}</select>${n.recordMode?"":`<small class="sub" data-arch-auto>${i18n(ARCH_AUTO_HINT)}</small>`}</div>`:""}
      </div>
      ${spec.serverWide?`<div class="nt">${i18n("Один на сервер. Работает со всеми камерами сервера. Привязывать камеры не нужно. Выключить его для одной камеры нельзя.")}</div>`:""}
      ${swCol([(spec.serverWide||spec.admits&&archNoCams(n)?"":spec.admits?`<div class="ln ln-sw" data-arch-admits${pfa(n,"admits")}><div>${i18n("Принимает записи")}</div><div class="sw ${n.admits===false?"":"on"}" ${onEv("click",["archAdmitsToggle",onEv.el,n.id])}></div></div>`:archNoCamsHtml(n)?"":`<div class="nt" data-arch-noadmit>${i18n("Камеры не записывают сюда видео. Здесь только копии отмеченных записей.")}</div>`),(spec.encryption?`<div class="ln ln-sw" data-needs="feature:archiveEncryption"${pfa(n,"encrypted")}><div>${i18n("Шифрование томов")}</div><div class="sw ${n.enc&&canEnc?"on":""} ${canEnc?"":"dis"}" ${canEnc?`${onEv("click",["archEncToggle",onEv.el,n.id])}`:""}></div></div>`:"")])}
      ${(()=>{const h=[!spec.serverWide&&spec.admits&&!archNoCams(n)&&n.admits===false?i18n("Хранилище не принимает записи: консоль не привязывает сюда новые камеры."):"",spec.encryption?(canEnc?i18n("Сервер шифрует тома по AES-256-GCM."):i18n("Шифрование томов есть только у объектного хранилища.")):""].filter(Boolean);return h.length?`<p class="sub" data-arch-sw-hint>${h.join(" ")}</p>`:""})()}
      <div class="mx" style="margin-top:10px">
        <button type="button" class="mc" ${onEv("click",["goTab","cams"])}><span>${i18n("Камер пишется")}</span><b>${cams.length}</b></button>
        <div class="mc"><span>${i18n("Томов")}</span><b>${vols.filter(v=>!v._new).length}</b></div>
        <div class="mc"><span>${i18n("Объём")}</span><b>${archSize(n)}</b></div>
        ${archUsedOff(n)?"":`<div class="mc"${pfa("volume","usedPercent")}><span>${i18n("Занято")}</span><b>${archUsed(n)}</b></div>`}
      </div>
      <p class="sub" style="margin-top:10px">${net?i18n("Камеры сетевого хранилища не закреплены за сервером. Любой сервер домена может записывать их видео.")
        :`${i18n("Сервер:")} <b>${escHtml(sv?locName(sv):"—")}</b>.${spec.recordModes.some(m=>m!=="backup")?` ${i18n("Камера получает сервер только через хранилище.")}`:""}`}</p>`)+
      (archNoWrite(vols.filter(v=>!v._new))?`<div class="nt bk-warn" data-arch-no-write>${lu("triangle-alert")} ${i18n("Сервер не пишет ни на один включённый том хранилища. Камеры этого хранилища не записываются. Добавить том или выключить «Только чтение» у тома.")}</div>`:"")+
      listCard({
        key:"avol:"+n.id,
        title:"Тома",
        items:vols,
        text:v=>[volLabel(v),v.size,volDesc(v)],
        row:v=>`<div class="it${v._new?" vol-new":""}" ${v._new?"":onEv("click",["pick",`${v.id}`])}><span>${ic("vol")}</span><span>${escHtml(volLabel(v))}${v._new?` <span class="tag vol-new-tag">${i18n("в плане")}</span>`:""}<small>${escHtml(volDesc(v))}${v.writeStopped&&v.enabled!==false&&!nodeFieldOff(v,"writeStopped")?` · ${i18n("только чтение")}`:""}${v._new?(v.rec?` · ${i18n("с записями, без форматирования")}`:""):volStateText(v)?` · <span class="${v.state==="error"||v.state==="broken"?"bk-bad":""}">${escHtml(volStateText(v))}</span>`:""}</small></span></div>`,
        empty:"Томов нет — записывать некуда",
        ph:"Путь, диск или бакет…",
        unit:"том|тома|томов",
        head:`<button type="button" class="btn s" data-needs="kind:volume/create" ${onEv("click",["addVolume",`${n.id}`])}>${lu("plus")}${i18n("Том")}</button>`
      })+
      `<p class="sub">${i18n(rules)}</p>`;
  }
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
  if(handOf(n,"domain")){
    if(tab==="flds")return folderCardHtml(flHolder(n.id));
    if(tab==="cams")return lanCardHtml(n);
    // Ключ лицензии и его серийный номер — в карточке ключа (License.*): свойство домена license снято в 0.32.0
    if(tab==="lic")return domLicHtml(n)+(licOfDomain(n)&&!licOfDomain(n).none?"":card("Лицензии",`<p class="sub">Лицензии выдаются на домен (кластер) и расходуются устройствами независимо от того, на каком сервере ведётся запись.</p>`))+
      listCard({
        key:"lic:"+n.id,
        title:"Серверы домена",
        items:n.servers,
        text:s=>[locName(s),s.ip],
        row:s=>`<div class="it" ${onEv("click",["pick",`${s.id}`])}><span>${ic("server")}</span><span>${escHtml(locName(s))}<small>${escHtml(s.ip||"")} · ${i18n("Не ограничено")}</small></span></div>`,
        empty:"Нет серверов",
        ph:"Имя или IP сервера…",
        unit:"сервер|сервера|серверов"
      });
    if(tab==="stor")return archTableCard(n);
    if(tab==="edges")return eoHtml(n);
    if(tab==="srvs")return domainServersCard(n)+
      (canCreateKind("archive")?`<p class="sub" data-arch-where>${i18n(n.servers.length?"Хранилище на дисках тоже создают здесь. В окне выбрать вид и сервер.":"Хранилищу на дисках нужен сервер. Сначала добавить сервер.")}</p>`:"")+
      (!domainArchives(n.id).length&&!canDomainArch()?"":listCard({
        key:"darc:"+n.id,
        title:"Сетевые хранилища домена",
        items:domainArchives(n.id),
        text:a=>[locName(a),...archVols(a).map(v=>v.disk),archSize(a)],
        row:a=>`<div class="it" ${onEv("click",["pick",`${a.id}`])}><span>${archIcon(a)}</span><span>${escHtml(locName(a))}<small>${escHtml(archKindTag(a))} · ${escHtml(archDiskLabel(a))} · ${archSize(a)} · ${archCameras(a.id).length} ${i18n("камер")}</small></span></div>`,
        empty:"Сетевых хранилищ нет",
        ph:"Имя или путь…",
        unit:"хранилище|хранилища|хранилищ",
        head:archCreateBtn(n)
      }));
    const hw=n.servers.reduce((a,s)=>a+(s.devices||[]).filter(x=>!handOf(x,"det")).length,0);// службы серверов домена
    const unN=(n.unallocServers||[]).length,arcN=domainArchives(n.id).length;
    const fldN=domainFolderInfo(n.id),devN=domainDeviceCount(n);
    // Плитки и кнопки VMS — по тем же условиям, что вкладки области (DOMAIN_TAB_NEEDS): у оркестратора их нет
    const onSrv=needsMet(DOMAIN_TAB_NEEDS.srvs),onCam=needsMet(DOMAIN_TAB_NEEDS.cams),onLic=needsMet(DOMAIN_TAB_NEEDS.lic);
    // Заголовок блока — подпись вида области (у VMS «Домен», у оркестратора «Рабочее пространство»)
    const areaLabel=KINDS.get(nodeKind(n))?.label;
    return card(areaLabel?textOf(areaLabel):"Домен",`${bdg(n)}
      <div class="g" style="margin-top:10px">${fldEdit("Имя",n.id,"name",locName(n))}</div>
      <div class="mx" style="margin-top:10px">
        ${onSrv?`<button type="button" class="mc" ${onEv("click",["goTab","srvs"])}><span>${i18n("Серверов")}</span><b>${n.servers.length}</b></button>
        <button type="button" class="mc" ${onEv("click",["pick",`${unallocId(n.id)}`])}><span>${i18n("Нераспределённых")}</span><b>${unN}</b></button>
        <button type="button" class="mc" ${onEv("click",["goTab","srvs"])}><span>${i18n("Служб на серверах")}</span><b>${hw}</b></button>
        <button type="button" class="mc" ${onEv("click",["goTab","srvs"])}><span>${i18n("Сетевых хранилищ")}</span><b>${arcN}</b></button>`:""}
        <button type="button" class="mc" ${onEv("click",["setSlice","cam"],["setGroup","folder"],["pick",`${n.id}`])}${fldN.title?` data-tip="${escHtml(fldN.title)}"`:""}><span>${i18n("Папок")}</span><b>${fldN.text}</b></button>
        ${onCam?`<button type="button" class="mc" ${onEv("click",["setSlice","cam"],["setGroup","folder"],["pick",`${n.id}`])}><span>${i18n("Устройств")}</span><b>${devN}</b></button>`:""}
        ${onLic?domLicTiles(n):""}
      </div>`)+
      card("Действия",`<div class="dom-acts">
        ${onSrv?(why=>`<button type="button" class="btn s" ${why?`disabled data-tip="${escHtml(why)}"`:onEv("click",["openAddServers",`${n.id}`])}>${lu("plus")}${i18n("Серверы")}</button>`)(srvLicReason(n.id)):""}
        <button type="button" class="btn s" ${onEv("click",["goTab","flds"],["flNewFolder"])}>${lu("plus")}${i18n("Папка")}</button>
        ${needsMet(["implements:vms.archive/1"])?archCreateBtn(n):""}
        <span style="flex:1"></span>
        <button type="button" class="btn s" data-needs="kind:domain/create" ${onEv("click",["addDomain"])}>${lu("plus")}${i18n("Домен")}</button>
        <button type="button" class="btn s danger" data-needs="kind:domain/delete" ${onEv("click",["deleteDomain",`${n.id}`])} ${canDeleteDomain()?"":"disabled data-tip=\""+i18n("Последний домен удалить нельзя")+"\""}>${i18n("Удалить домен")}</button>
      </div>`);
  }
  if(handOf(n,"server")){
    if(isUnallocated(n.id)){
      const domId=unallocDomainOf(n.id),domName=domains.find(d=>d.id===domId)?.name||"—";
      return card("Нераспределённый сервер",`<div class="g">${fld("Имя",n.name)}${pfw(n,"ip",fld("IP",n.ip||""))}${pfw(n,"port",fld("Порт",n.port||20111,"number"))}</div>
        <p class="sub">Домен: <b>${domName}</b></p>
        <button type="button" class="btn pri" style="margin-top:12px;width:100%" ${onEv("click",["addToDomain",`${n.id}`,`${domId}`])}>${i18n("Добавить в домен")}</button>`);
    }
    if(tab==="stor")return archTableCard(n);
    if(tab==="edges")return eoHtml(n);
    if(tab==="disk"){
      const on=serverArchives(n.id);
      return listCard({
        key:"sarc:"+n.id,
        title:"Хранилища сервера",
        items:on,
        text:a=>[locName(a),...archVols(a).map(v=>v.disk),archSize(a)],
        row:a=>`<div class="it" ${onEv("click",["pick",`${a.id}`])}><span>${archIcon(a)}</span><span>${escHtml(locName(a))}<small>${escHtml(archKindTag(a))} · ${escHtml(archDiskLabel(a))} · ${archSize(a)}${archUsedOff(a)?"":` · ${i18n("занято")} ${archUsed(a)}`}${nodeFieldOff(a,"retentionDays")?"":` · ${a.days} ${i18n("дн.")}`} · ${archCameras(a.id).length} ${i18n("камер")}</small></span></div>`,
        empty:"Хранилищ нет. Камеры сервера не записывают видео",
        ph:"Имя или путь…",
        unit:"хранилище|хранилища|хранилищ",
        head:archCreateBtn(n)
      })+
      `<p class="sub">${i18n("Хранилище — это объект сервера: срок хранения, шифрование и тома. Камеры привязывают к хранилищу. Исключения по сроку задают в карточке камеры на вкладке «Архив».")}</p>`+
      // Вид «Запись» таблицы устройств: как камеры сервера пишут в хранилища (раньше — переключатель на вкладке «Устройства»)
      lanForTab(n,"rec");
    }
    if(tab==="web"&&webHas(n))return webSrvHtml(n);
    if(tab==="net")return srvNetHtml(n);
    if(tab==="svc"){
      srvSvcEnsure(n);
      return childListCard(n,{
        key:"svc",
        title:"Службы сервера",
        filter:d=>isSvc(d),
        empty:srvSvcRead.get(n.id)==="busy"?"Консоль читает службы сервера…":"Нет служб",
        ph:"Имя или тип службы…",
        unit:"служба|службы|служб",
        head:`<button class="btn s btn-icon" aria-label="${i18n("Добавить службу")}" data-tip="${i18n("Добавить службу")}" ${onEv("click",["openW","svc"])}>${lu("plus")}</button>`
      })+
      `<p class="sub">${i18n("Email, SMS, агент экспорта, динамик сервера и пульт. В дереве они стоят в группе «Службы».")}</p>`;
    }
    const svc=(n.devices||[]).filter(d=>isSvc(d)).length;
    const recCams=serverCameras(n.id).filter(isRecording);
    return csSumAt(card("Общие",`${bdg(n)}${n.online===false?` <span class="sub">${i18n("нет связи")}</span>`:` <span class="sub">${i18n("ведёт запись и службы")}</span>`}
      <div class="g" style="margin-top:10px">${fld("Имя",locName(n))}${pfw(n,"ip",fld("IP",n.ip))}${can("feature:serverRoles")?pfw(n,"role",sl("Роль",[n.role||"Узел","Резервный"])):""}</div>
      ${pfw(n,"telemetry",serverLoadHtml(n))}
      <div${pfa(n,"labels")}><label class="sub" style="display:block;margin-top:10px">${i18n("Метки сервера")}</label>${chipsHtml(refLabels,n.labels,"listToggle",`${n.id}`,"labels")}
      <div class="g" style="margin-top:6px"><div><input placeholder="${i18n("Новая метка")}" aria-label="${i18n("Новая метка")}" ${onEv("change",["serverLabelAdd",`${n.id}`,onEv.value])}></div></div></div>
      <div class="mx" style="margin-top:10px">
        <button type="button" class="mc" ${onEv("click",["goTab","svc"])}><span>${i18n("Службы сервера")}</span><b>${svc}</b></button>
        <button type="button" class="mc" ${onEv("click",["goTab","disk"])}><span>${i18n("Камер пишется")}</span><b>${recCams.length}</b></button>
        ${pfw(n,"gpu",serverGpu(n)?`<button type="button" class="mc" ${onEv("click",["pick",`${gpuId(n.id)}`])}><span>${i18n("Видеоускоритель")}</span><b>${escHtml(serverGpu(n).model)}</b></button>`:`<div class="mc"><span>${i18n("Видеоускоритель")}</span><b>${i18n("нет")}</b></div>`)}
        ${webTileHtml(n)}
        <div class="mc"><span>${i18n("Ошибки")}</span><b>0</b></div>
      </div>
      <p class="sub" style="margin-top:10px">${i18n("Домен:")} <b>${locName(domainOf(n.id)||{name:"—"})}</b></p>
      <p class="sub">${i18n("Устройства не привязаны к серверу. Они находятся в разделе")} <button class="lk" ${onEv("click",["goApp","hw"])}>${i18n("Устройства")}</button>. ${i18n("Камера получает сервер только через архив, на который идёт запись.")}</p>`),srvStateText(n))+srvVerHtml(n)+srvLogHtml(n)}
  if(handOf(n,"ipsrv")){
    if(tab==="rec")return nvrRecCardHtml(n);
    if(tab==="chan")return ipsChanHtml(n);
    if(tab==="iob")return ipsIoHtml(n);
    if(tab==="evs")return ipsEvsHtml(n);
    return ipsGenHtml(n)}
  if(handOf(n,"channel")){
    if(tab==="kids")return childListCard(n,{key:"io",title:"Датчики и реле",filter:d=>handOf(d,"sensor")||handOf(d,"relay"),empty:"Нет датчиков и реле"});
    if(!ioKidsReady(n)&&!ioKidsFail.has(n.id)&&!ioKidsBusy.has(n.id))ioKidsEnsure(n).then(()=>{if(sel===n.id)gear()});
    return card("Канал",`${bdg(n)}${ioChSwitchHtml(n)}<div class="g" style="margin-top:10px">${devFld(n,"Имя","name",n.name)}${fldRo("Номер канала",n.ch??"—")}</div>`)+childListCard(n)}
  if(handOf(n,"eventsrc")){
    if(tab==="overlay")return posTitlesHtml(n);
    return posConnHtml(n)}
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
  if(handOf(n,"export")){
    // Папки агента: «Обзор…» открывает окно выбора папки на сервере агента (serverId); у агента без сервера окно спрашивает сервер
    const kd=nodeKind(n),sp=(l,v,key,spec,hint)=>pfw(n,key,fldSp(l,v,{mode:"folder",allowNew:true,sid:String(n.srvId||""),net:{user:`exp:${n.id}:user`,pass:`exp:${n.id}:pass`},...spec},`exp:${n.id}:${key}`,hint));
    return card("Экспорт видео",`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${fld("Имя",n.name)}${sp("Папка для видео",n.path,"path",{})}${sp("Папка для кадров",n.framesPath,"framesPath",{},"Если поле пустое, агент кладёт кадры в папку для видео.")}${sl("Формат",["MP4","AVI"],n.format)}</div>
    ${pfw(n,"login",`<div class="g exp-net" style="margin-top:10px"><div class="g-full"><b>${i18n("Вход в сетевую папку")}</b><div class="bk-hint">${i18n("Нужен, если папка сетевая: \\\\сервер\\папка.")}</div></div>${fldSp("Пользователь сетевой папки",n.user,null,`exp:${n.id}:user`)}${fldSp("Пароль сетевой папки",n.pass,null,`exp:${n.id}:pass`,"",n.hasPassword)}</div>`)}
    <p class="sub">Используется в правилах автоматизации: при срабатывании экспортирует фрагмент в указанную папку на сервере.</p>`);
  }
  if(handOf(n,"email")){
    if(tab==="params")return card("Получатели",`<div class="g">${fld("От кого",cpVal(n,"from"))}${fld("Получатели",cpVal(n,"to"))}</div>
      <button class="btn s">Тест</button>`);
    return card("SMTP",`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${fld("Имя",n.name)}${sl("Режим",["Облачный AxxonNet","SMTP сервер"],n.mode)}${fld("SMTP сервер",n.smtp)}${fld("Порт",n.port,"number")}</div>
      <div class="ln"><div>SSL</div><div class="sw ${n.ssl?"on":""}" ${onEv("click",["swToggle",onEv.el])}></div></div>`)}
  if(handOf(n,"sms"))return card("SMS-шлюз",`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${fld("Имя",n.name)}${fld("Шлюз / API",n.gateway)}</div>
    <p class="sub">Системный объект сервера. Вызывается из правил автоматизации для SMS-оповещений.</p>`);
  if(n.type==="camera"){
    const a=arch.find(x=>x.id===n.arch)||null;
    if(tab==="view")return camViewHtml(n);
    if(tab==="vid")return camVideoHtml(n);
    if(tab==="ptz")return camPtzHtml(n);
    if(tab==="det")return camDetectorsHtml(n);
    if(tab==="io")return periphCardHtml(n);
    if(tab==="acc")return accCamAccessHtml(n);
    if(tab==="rec"){
      const noRec=!isRecording(n),edge=recEdge(n),list=camArchs(n);
      return recTargetCardHtml(n)+camArchsCardHtml(n,`${recMicHtml(n)?`<div class="g">${recMicHtml(n)}</div>`:""}
      ${edge?"":`<p class="sub">${i18n("Встроенного хранилища нет. Репликация берёт записи только из другого архива этой камеры.")}</p>`}
      ${list.some(x=>x.rec==="replica"&&!(x.main&&nodeFieldOff(n,"recordMode")))?`<div class="nt" data-replica-note>${!edgeStorage(n)&&edge&&list.some(x=>x.rec==="replica"&&!x.replicaFrom)?`${i18n("Записи этой камеры находятся на диске регистратора")} «${escHtml(locName(ipsrvOwnerNode(n)))}» — ${i18n("сервер берёт их оттуда.")} `:""}${i18n("Сервер берёт записи без постоянного потока: из встроенного хранилища или из другого архива этой камеры. Сервер сам выбирает период. Строка записи показывает отставание. Если источник стёр минуты записи раньше, чем сервер их взял, эти минуты пропадают. Строка и журнал сообщают об этом.")}</div>`:""}
      ${list.some(x=>x.rec==="backup"&&!(x.main&&nodeFieldOff(n,"recordMode")))?`<div class="nt" data-backup-note>${i18n("Резерв при сбое. Сервер записывает сюда живой поток, только когда основная запись должна идти, но не идёт из-за сбоя.")}</div>`:""}
      <p class="sub">${noRec?(cameraTreeServer(n.id)?i18n("Чтобы включить запись, привязать камеру к хранилищу. Без хранилища камера остаётся у своего сервера, но не записывает видео.")
          :i18n("Чтобы включить запись, привязать камеру к хранилищу. Камера ещё не подключена к серверу. Камера подключится к серверу выбранного хранилища."))
        :i18n("Основное хранилище задаёт сервер камеры. Дополнительные хранилища записывают тот же поток или второй поток. Пример: основной поток — в локальное хранилище, второй — в облако.")}</p>
      ${ipsrvOwnerNode(n)?`<p class="sub">${i18n("Камера входит в регистратор")} <button class="lk" ${onEv("click",["pick",`${ipsrvOwnerNode(n).id}`],["goTab","rec"])}>${escHtml(locName(ipsrvOwnerNode(n)))}</button> — ${i18n("там режим задают сразу для всех его камер.")}</p>`:""}`)
      +edgeStorageCardHtml(n)+camRecRulesHtml(n)+rwCardsHtml(n);
    }
    const ips=ipsrvOwnerNode(n);
    const underIpsrv=!!ips;
    const camIdFld=fldRo("ID",deviceIdentifierValue(n)||"—");
    const vchFld="";
    const parts={ident:card("Идентификация объекта",`${bdg(n)}${enabledToggleHtml(n)}<div class="g" style="margin-top:10px">${renameWhy(n,"name")?fldRo("Имя",n.name):fld("Имя",n.name)}${pfw(n,"short",renameWhy(n,"short")?fldRo("Короткое имя",n.short??""):fld("Короткое имя",n.short??""))}${camIdFld}${vchFld}</div>`)
      ,conn:(underIpsrv&&!n.ip?card("Подключение",`<div class="g">${fldRo("Регистратор",locName(ips))}${fldRo("IP регистратора",ips.ip||"—")}${fldRo("RTSP",cardFldOrig("RTSP","")||"—")}</div>
        <p class="sub">${i18n("У камеры регистратора нет своего IP. Сервер берёт её видео через регистратор по номеру канала. Адрес и учётные данные есть в карточке")} <button class="lk" ${onEv("click",["pick",`${ips.id}`])}>${escHtml(locName(ips))}</button>.</p>`)
        :card("Подключение",camConnHtml(n))),folders:deviceFoldersCardHtml(n),place:placeCardHtml(n),periph:periphSummaryHtml(n),rules:ruleUsesFor(n)};
    return camGenLayout(n,parts,ips)}
  if(handOf(n,"det")){
    const cam=find(n.id)?.p;
    return detWindowHtml(cam,n);
  }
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

// ── Версии сервера и состояние лицензии: поля vms.server/1 с сервера ──
// Версии, имя компьютера и состояние сервер отдаёт в properties (профиль vms.server/1 1.4+). Консоль берёт их из полного
// объекта (unitProps), а не считает сама. Нет поля — нет и строки (правило 5); нет значения state — состояние по связи.
function srvProp(n,k){const v=unitProps.get(n.id)?.[k];return v===null?undefined:v}
// Версии сравниваются по числам частей: «3.0.0.9» старше «3.0.0.42». Хвост после пробела («x64») не считается.
function verCmp(a,b){
  const p=v=>String(v||"").split(" ")[0].split(".").map(x=>parseInt(x,10)||0),x=p(a),y=p(b);
  for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}
  return 0;
}
const SRV_STATE={active:"Работает",starting:"Запускается",stopped:"Остановлен",noLink:"Нет связи"};
// Незнакомое значение state называет stateText сервера; без state — связь сервера, как в дереве
function srvStateText(n){
  const s=srvProp(n,"state");
  if(s!==undefined)return SRV_STATE[s]?i18n(SRV_STATE[s]):String(srvProp(n,"stateText")||s);
  return i18n(n.online===false?"Нет связи":"Работает");
}
// Лицензия живёт у домена: карточка сервера берёт тот же ключ, что и раздел «Опции» → «Лицензии».
// short и text приходят уже переведёнными: в них числа.
function srvVerLic(n){
  const d=domainOf(n.id);
  if(!d)return{state:"missing",short:i18n("Ключа нет"),text:i18n("Сервер не входит в домен, поэтому у него нет ключа.")};
  const L=licOfDomain(d);
  if(!L)return{state:"missing",short:i18n("Ключа нет"),domId:d.id,text:i18n("У домена нет ключа, поэтому его камеры не работают.")};
  const j=L.doms.indexOf(d),f=licCamFeat(L),r=f?licDomRest(L,j,f):null;
  const cam=f?` ${i18n("Камеры")}: ${f.by[j]} ${i18n("из")} ${f.lim[j]??licTot(f.total)}, ${r.say}.`:"";
  const text=L.none?i18n("У домена нет ключа, поэтому его камеры не работают.")
    :`${licKeyName(L)}${L.serial!=="—"?`, ${i18n("тип")} ${L.product}`:""}. ${licExpText(L)}${cam}`;
  return{state:L.state,short:licShortState(L),domId:d.id,keyId:L.none?"":L.id,text};
}
// Версия домена — старшая среди его серверов на связи: с ней консоль и сравнивает этот сервер.
// Сервер без полной записи (версия ещё не прочитана) в сравнении не участвует
function srvVerDomainBest(n){
  const d=domainOf(n.id);
  if(!d)return null;
  const all=(d.servers||[]).filter(s=>s.online!==false).map(s=>srvProp(s,"version")).filter(Boolean).sort(verCmp);
  return all.length?all[all.length-1]:null;
}
function srvVerWarn(n){
  const v=srvProp(n,"version"),cl=srvProp(n,"clientVersion"),best=srvVerDomainBest(n);
  if(v&&best&&verCmp(best,v)>0)return i18n("Этот сервер старше других серверов домена:")+" "+v+" "+i18n("против")+" "+best+". "+i18n("Обновить этот сервер до версии домена.");
  if(v&&cl&&verCmp(cl,v)<0)return i18n("Клиент на этом сервере старше самого сервера:")+" "+cl+" "+i18n("против")+" "+v+". "+i18n("Когда оператор подключится в следующий раз, сервер предложит обновить клиент.");
  return"";
}
// Метка для оглавления вкладки: краткий итог блока (csSumOf читает data-cs-sum)
function csSumAt(html,sum){return sum?String(html).replace(/^<div class="card"/,`<div class="card" data-cs-sum="${escHtml(sum)}"`):html}
function srvVerHtml(n){
  const lc=srvVerLic(n),warn=srvVerWarn(n),ver=srvProp(n,"version");
  const go=lc.domId?onEv("click",["pick",`${lc.domId}`],["goTab","lic"]):"";
  // Все значения — плитки одного вида, как «ЦПУ», «ОЗУ», «Сеть», «Диск»; предупреждение — рамка плитки и строка текста
  const tile=(k,l,v,bad)=>v===undefined||v===""?"":`<div class="mc${bad?" mc-warn":""}"${pfa(n,k)}><span>${i18n(l)}</span><b>${escHtml(String(v))}</b></div>`;
  const best=srvVerDomainBest(n),cl=srvProp(n,"clientVersion");
  const oldSrv=!!(ver&&best&&verCmp(best,ver)>0),oldCl=!oldSrv&&!!(ver&&cl&&verCmp(cl,ver)<0);
  const licTile=lc.domId?`<button type="button" class="mc" data-ver-lic ${go}><span>${i18n("Лицензия домена")}</span><b>${escHtml(lc.short)}</b></button>`:`<div class="mc" data-ver-lic><span>${i18n("Лицензия домена")}</span><b>${escHtml(lc.short)}</b></div>`;
  return csSumAt(card("Версии и лицензия",
    `<div class="mx">${tile("version","Версия сервера",ver,oldSrv)}${tile("clientVersion","Версия клиента",cl,oldCl)}${tile("driversPackVersion","Drivers Pack",srvProp(n,"driversPackVersion"))}${tile("detectorPackVersion","DetectorPack",srvProp(n,"detectorPackVersion"))}${tile("hostname","Имя компьютера",srvProp(n,"hostname"))}${tile("state","Состояние сервера",srvStateText(n))}${licTile}</div>
      ${warn?`<p class="sub mc-warn-t" role="status" data-ver-warn style="margin-top:10px">${lu("triangle-alert")} ${escHtml(warn)}</p>`:""}
      <p class="sub" style="margin-top:10px">${escHtml(lc.text)}${lc.domId?` <button class="lk" ${go}>${i18n("Лицензии домена")}</button>`:""}${lc.keyId&&licPageOn()?` <button class="lk" ${onEv("click",["licGoAll",`${lc.domId}`,`${lc.keyId}`])}>${i18n("Все ключи и домены")}</button>`:""}</p>
      <p class="sub">${i18n("Drivers Pack и DetectorPack обновляет установщик на самом сервере. Консоль их не обновляет.")}</p>`),ver||"");
}
// ── Журнал сервера: уровень до перезапуска и очистка (поля и команды vms.server/1 с сервера) ──
// Axxon One (Lexiro 568876): уровень журнала меняют на время — до перезапуска сервера; после перезапуска сервер берёт
// уровень из утилиты управления журналами (logLevelBase). Уровень правится черновиком карточки: строка плана — команда
// setLogLevel отдельным запросом до операции (как webcert.set). Очистка — окно с вводом числа файлов, отсчёт в тосте,
// команда clearLogs; итог {removed, freedBytes} — в тосте.
const SRV_LOG_WHAT={TRACE:"Сервер пишет все события.",DEBUG:"Сервер пишет отладку, сведения, предупреждения и ошибки.",INFO:"Сервер пишет сведения, предупреждения и ошибки.",WARN:"Сервер пишет предупреждения и ошибки.",ERROR:"Сервер пишет только ошибки."};
const srvLogDraft=new Map();   // uid сервера → уровень журнала, который ждёт «Применить»
const srvLogRun=new Set();     // uid сервера → команда очистки идёт
function srvAct(n,id){return(KINDS.get(nodeKind(n))?.actions||[]).find(a=>a.id===id&&!a.ruleOnly)||null}
// Уровни — из перечисления параметра команды; нет его — из схемы свойства logLevel
function srvLogLevels(n){
  const a=srvAct(n,"setLogLevel");
  return a?.params?.properties?.level?.enum||kindProps(nodeKind(n)).logLevel?.enum||[];
}
function srvLogSize(bytes){const en=uiLang==="en",gb=bytes/1073741824;return gb>=1?`${gb.toFixed(1).replace(".",en?".":",")} ${i18n("ГБ")}`:`${Math.max(1,Math.round(bytes/1048576))} ${i18n("МБ")}`}
function srvLogFiles(k){return uiLang==="ru"?`${k} ${plural(k,"файл|файла|файлов")} журнала`:`${k} log ${k===1?"file":"files"}`}
function srvLogAgo(iso){
  const t=Date.parse(iso);if(Number.isNaN(t))return"—";
  const d=Math.max(0,Math.floor((Date.now()-t)/864e5));
  return d?`${d} ${i18n(plural(d,"день|дня|дней"))} ${i18n("назад")}`:i18n("сегодня");
}
function srvLogHtml(n){
  const p=unitProps.get(n.id)||{},cur=srvProp(n,"logLevel"),base=srvProp(n,"logLevelBase")||cur,off=n.online===false;
  const setA=srvAct(n,"setLogLevel"),clrA=srvAct(n,"clearLogs"),levels=cur!==undefined&&setA?srvLogLevels(n):[];
  const hasFiles=p.logFiles!==undefined,hasBytes=p.logBytes!==undefined,hasOld="logOldestAt" in p;
  if(!levels.length&&!hasFiles&&!hasBytes&&!hasOld&&!clrA)return"";
  const dis=off?`disabled data-tip="${escHtml(i18n("Нет связи с сервером"))}"`:"";
  const lv=srvLogDraft.get(n.id)??cur,tmp=cur!==undefined&&base!==undefined&&cur!==base;
  const opts=(levels.includes(lv)?levels:[...levels,lv]).map(v=>`<option value="${v}" ${lv===v?"selected":""}>${v}${v===base?` · ${escHtml(i18n("после перезапуска"))}`:""}</option>`).join("");
  const what=SRV_LOG_WHAT[lv]||"";
  // Нет связи — своё примечание, но временный уровень не прячем: он всё ещё действует до перезапуска
  const offNote=off?`<div class="nt" data-log-off>${i18n("Нет связи с сервером. Изменить уровень журнала и очистить журналы можно, когда связь вернётся.")}</div>`:"";
  const tmpNote=tmp?`<div class="nt" role="status" data-log-note>${i18n("Сервер пишет журнал на уровне")} <b>${escHtml(cur)}</b> ${i18n("до перезапуска. После перезапуска сервер вернётся к уровню")} <b>${escHtml(base)}</b>.${cur==="TRACE"||cur==="DEBUG"?` ${i18n("На этом уровне журнал быстро растёт и занимает диск.")}`:""}${off||!setA||lv===base?"":` <button type="button" class="lk" ${onEv("click",["srvLogSet",`${n.id}`,base])}>${i18n("Вернуть уровень")} ${escHtml(base)}</button>`}</div>`:"";
  const files=Number(p.logFiles)||0,busy=srvLogRun.has(n.id)||SRV_LOG_CLR.has(n.id);
  const tip=off?"Нет связи с сервером":!files?"Журналов нет":"";
  const clearBtn=clrA?`<div class="ln" style="margin-top:10px"><button type="button" class="btn s" data-log-clear ${busy?`data-loading aria-busy="true" aria-disabled="true" data-tip="${escHtml(i18n("Консоль очищает журналы сервера"))}"`:tip?`disabled data-tip="${escHtml(i18n(tip))}"`:""} ${onEv("click",["srvLogClear",`${n.id}`])}>${i18n("Очистить журналы сервера…")}</button></div>`:"";
  const tiles=[hasBytes?`<div class="mc"${pfa(n,"logBytes")}><span>${i18n("Размер журналов")}</span><b>${p.logBytes?srvLogSize(p.logBytes):i18n("пусто")}</b></div>`:"",
    hasFiles?`<div class="mc"${pfa(n,"logFiles")}><span>${i18n("Файлов журнала")}</span><b>${files}</b></div>`:"",
    hasOld?`<div class="mc"${pfa(n,"logOldestAt")}><span>${i18n("Самая старая запись")}</span><b>${p.logOldestAt&&files?escHtml(srvLogAgo(p.logOldestAt)):"—"}</b></div>`:""].join("");
  return csSumAt(card("Журнал сервера",
    `${offNote}${tmpNote}
    ${levels.length?`<div class="g"><div data-log-level${pfa(n,"logLevel")}><label>${i18n("Уровень журнала")}</label><select ${dis} ${onEv("change",["srvLogSet",`${n.id}`,onEv.value])}>${opts}</select><div class="bk-hint" data-log-what>${i18n(what)}</div></div></div>`:""}
    ${tiles?`<div class="mx" style="margin-top:10px">${tiles}</div>`:""}
    ${clearBtn}
    ${levels.length?`<p class="sub" style="margin-top:10px">${i18n("Сервер меняет уровень после «Применить». Уровень действует до перезапуска сервера.")} ${i18n("Чтобы задать постоянный уровень, открыть утилиту управления журналами на самом сервере.")}</p>`:""}
    <p class="sub"${levels.length?"":` style="margin-top:10px"`}>${i18n("Старые журналы сервер удаляет сам по сроку хранения.")} <button type="button" class="lk" ${onEv("click",["srvLogGoKeep",`${n.id}`])}>${i18n("Срок хранения системного журнала")}</button></p>`),cur||"");
}
// Выбор уровня — правка черновика: значение сервера снимает строку плана
function srvLogSet(id,v){
  const f=find(id);if(!f)return;const n=f.n;
  const was=srvLogDraft.get(id)??srvProp(n,"logLevel");if(was===v)return;
  const hadFocus=document.activeElement?.closest?.("[data-log-level]");
  if(v===srvProp(n,"logLevel"))srvLogDraft.delete(id);else srvLogDraft.set(id,v);
  setD(true);paint();
  if(hadFocus)document.querySelector("#main [data-log-level] select")?.focus();   // стрелки клавиатуры идут дальше по списку
}
// Строка плана: команда setLogLevel — отдельный запрос до операции (webCallRun)
function srvPlanRows(n,out){
  const to=srvLogDraft.get(n.id),cur=srvProp(n,"logLevel");
  if(to===undefined||to===cur)return;
  out.push({node:n,srvCmd:"setLogLevel",level:to,label:i18n("Уровень журнала до перезапуска"),fromT:String(cur),toT:to});
}
function srvPlanNote(n,d){
  const r=d.find(x=>x.srvCmd==="setLogLevel");if(!r)return"";
  const base=srvProp(n,"logLevelBase")||r.fromT,back=r.level===base;
  const t=bridgeT(back?"Сервер начнёт писать журнал на уровне {уровень} сразу после «Применить». «Отменить» после применения уровень не вернёт: уровень меняет команда."
    :"Сервер начнёт писать журнал на уровне {уровень} сразу после «Применить». После перезапуска сервер вернётся к уровню {база}. «Отменить» после применения уровень не вернёт: уровень меняет команда.",{уровень:`<b>${escHtml(r.level)}</b>`,база:`<b>${escHtml(base)}</b>`});
  return`<div class="nt" data-plan-log>${t}</div>`;
}
function srvLogClear(id){
  const f=find(id);if(!f)return;const n=f.n,p=unitProps.get(id)||{},k=Number(p.logFiles)||0;
  if(!k||SRV_LOG_CLR.has(id)||srvLogRun.has(id))return;
  askConfirm("Очистить журналы сервера?",
    bridgeT("Сервер «{имя}» удалит {файлы}, {размер}. Сервер не тронет события и тревоги домена, записи архива и настройки сервера. Уровень журнала останется прежним.",{имя:locName(n),файлы:srvLogFiles(k),размер:srvLogSize(p.logBytes||0)}),
    "Вернуть журналы после отсчёта нельзя.","Очистить",()=>srvLogClearRun(id),
    {rawMsg:true,typeCount:k,countLabel:"Чтобы подтвердить, ввести число файлов журнала"});
}
// Отсчёт очистки: свой срок у каждого сервера (ключ srvlog:<id>), пауза при наведении на тост.
// Конец отсчёта считает срок, а не тост: тост на паузе или второй тост не теряют очистку.
const SRV_LOG_CLR=new Map();   // id → {left, t0, timer, tick}
function srvLogClearRun(id){
  const key="srvlog:"+id,ms=10000;
  if(SRV_LOG_CLR.has(id))return;
  const c={left:ms,t0:Date.now(),timer:null,tick:null};SRV_LOG_CLR.set(id,c);
  const stop=()=>{clearTimeout(c.timer);clearInterval(c.tick);c.timer=null;SRV_LOG_CLR.delete(id)};
  const show=()=>{const el=document.querySelector(`#ttu-${CSS.escape(key)} .ttu-left`);if(el)el.textContent=Math.max(0,Math.ceil((c.timer?c.left-(Date.now()-c.t0):c.left)/1000))};
  const repaint=()=>{if(sel===id&&app==="hw"&&tab==="gen"&&document.querySelector("#main [data-log-clear]"))paint()};
  // Конец отсчёта: команда clearLogs, затем объект читается заново (logFiles, logBytes, logOldestAt)
  const fire=()=>{stop();removeToastAction(key);const f=find(id);
    if(!f||f.n.online===false){repaint();toast("Нет связи с сервером. Консоль не очистила журналы сервера");return}
    srvLogRun.add(id);repaint();
    unitAction(id,"clearLogs").then(r=>API.get(`/units/${id}`).then(u=>{hwApplyUnit(u);return r}))
      .then(r=>toast(bridgeT("Сервер удалил {файлы}, {размер}.",{файлы:srvLogFiles(r?.removed??0),размер:srvLogSize(r?.freedBytes??0)})))
      .catch(e=>toast(e?.problem?.code==="DEVICE_OFFLINE"?"Нет связи с сервером. Консоль не очистила журналы сервера":problemText(e,find(id)?.n)))
      .finally(()=>{srvLogRun.delete(id);repaint()});};
  const run=()=>{if(c.timer||!SRV_LOG_CLR.has(id))return;c.t0=Date.now();c.timer=setTimeout(fire,c.left)};
  const pause=()=>{if(!c.timer)return;clearTimeout(c.timer);c.timer=null;c.left-=Date.now()-c.t0;show()};
  toastAction(key,i18n("Консоль очистит журналы сервера после отсчёта"),i18n("Отменить"),()=>{stop();repaint();toast("Консоль не очистила журналы сервера")},null,{pause,resume:run,danger:true,ms});
  run();c.tick=setInterval(show,250);show();repaint();
}
// ── Сеть сервера: интерфейс, диапазон портов, публичный IP (vms.server/1 1.4) ──
// Интерфейс — выбор из networkInterfaces (только чтение, с сервера), размер диапазона — число с пределами из схемы вида,
// публичный IP — текст; пустой интерфейс и пустой IP уходят как null. Правку этих полей сервер применяет перезапуском:
// какие поля — говорит описание свойства в схеме вида («Правка перезапускает сервер»), консоль не держит список сама.
// Поля идут черновиком карточки (cardDraft.fields), шаг операции — srvRowToApi.
const SRV_NET_KEYS=["networkInterface","portRangeSize","publicIp"];
function srvNetHas(n){const p=kindProps(nodeKind(n));return SRV_NET_KEYS.some(k=>k in p)}
function srvRestartKeys(n){const p=kindProps(nodeKind(n));return Object.keys(p).filter(k=>/перезапускает сервер/.test(String(p[k]?.description||"")))}
function srvRangeLim(n){const sc=kindProps(nodeKind(n)).portRangeSize||{};return{min:sc.minimum??1,max:sc.maximum,def:sc.default}}
function srvRangeNow(n){
  const l=SRV_FLD.portRangeSize,o=cardFldOrig(l,srvRangeLim(n).def??"");
  return String(cardFldVal(l,o)??"").trim();
}
function srvPortOf(s){return Number(s.port??kindProps(nodeKind(s)).port?.default??20111)}
function srvRangeErr(n){
  const{min,max}=srvRangeLim(n),v=srvRangeNow(n),k=Number(v);
  return v!==""&&Number.isInteger(k)&&k>=min&&(max===undefined||k<=max)?srvOverErr(n):bridgeT("Ввести число от {мин} до {макс}",{мин:min,макс:max??"∞"});
}
function srvRangeHint(n){
  const v=Number(srvRangeNow(n)),port=srvPortOf(n);
  return Number.isInteger(v)&&v>=1?bridgeT("Сервер занимает порты {от}–{до}.",{от:port,до:port+v-1}):"";
}
// Серверы за одним внешним адресом: консоль сравнивает диапазоны [порт, порт+размер−1] серверов одного домена с тем же
// publicIp (кэш servers; своя правка берётся из черновика). Размер, которого нет у сервера, — умолчание схемы вида.
function srvPubIpNow(n){const l=SRV_FLD.publicIp;return String(cardFldVal(l,cardFldOrig(l,""))??"").trim()}
function srvRangeOf(s,size){const p=srvPortOf(s);return Number.isInteger(size)&&size>=1?[p,p+size-1]:null}
function srvPeers(n){
  const ip=srvPubIpNow(n);if(!ip)return null;
  const dom=SERVER_DOMAIN[n.id],lim=s=>srvRangeLim(s),rl=SRV_FLD.portRangeSize,pl=SRV_FLD.publicIp;
  const own={s:n,range:srvRangeOf(n,Number(srvRangeNow(n))),own:true,over:false};
  const peers=dom?servers.filter(s=>s.id!==n.id&&SERVER_DOMAIN[s.id]===dom&&String(s._f?.[pl]??"").trim()===ip).map(s=>{
    const l=lim(s);return{s,range:srvRangeOf(s,Number(s._f?.[rl]??l.def??l.min)),own:false,over:false};
  }):[];
  const hit=(a,b)=>a&&b&&a[0]<=b[1]&&b[0]<=a[1];
  peers.forEach(r=>{if(hit(own.range,r.range)){r.over=true;own.over=true}});
  return{ip,own,peers};
}
function srvOverErr(n){
  const p=srvPeers(n),o=p?.peers.filter(r=>r.over)||[];if(!o.length)return"";
  const a=p.own.range;
  if(o.length>1)return bridgeT(plural(o.length,"Порты {от}–{до} пересекаются с {N} сервером за адресом {ip}.|Порты {от}–{до} пересекаются с {N} серверами за адресом {ip}.|Порты {от}–{до} пересекаются с {N} серверами за адресом {ip}."),{от:a[0],до:a[1],N:o.length,ip:p.ip});
  return bridgeT("Порты {от}–{до} пересекаются с сервером «{имя}» ({от2}–{до2}). Задать другой размер диапазона или другой порт сервера.",{от:a[0],до:a[1],имя:locName(o[0].s),от2:o[0].range[0],до2:o[0].range[1]});
}
function srvPeersHtml(n){
  const p=srvPeers(n);if(!p)return"";
  const rg=r=>r.range?`${r.range[0]}–${r.range[1]}`:"—",rows=[p.own,...p.peers];
  const tbl=p.peers.length?`<div class="lan-wrap"><table class="lan-tbl net-peers-tbl"><colgroup><col><col style="width:200px"><col style="width:240px"></colgroup>
    <thead><tr><th>${i18n("Сервер")}</th><th>${i18n("Внутренний адрес")}</th><th>${i18n("Порты")}</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.over?"net-over":""}">
      <td>${escHtml(r.own?bridgeT("{имя} (этот сервер)",{имя:locName(r.s)}):locName(r.s))}</td><td class="mono">${escHtml(r.s.ip||"")}</td>
      <td>${rg(r)}${r.over?` <span class="net-over-tag">${lu("triangle-alert")} ${i18n("пересечение")}</span>`:""}</td></tr>`).join("")}</tbody></table></div>`:"";
  const fwd=p.own.range?`<div class="bk-hint">${escHtml(bridgeT("На роутере {ip} перенаправить порты {от}–{до} на {внутренний}, те же порты.",{ip:p.ip,от:p.own.range[0],до:p.own.range[1],внутренний:n.ip||""}))}</div>`:"";
  return`<div class="sub net-peers-h">${escHtml(bridgeT("Серверы за адресом {ip}",{ip:p.ip}))}</div>${tbl}${fwd}`;
}
// Ошибка на вкладке «Сеть» закрывает план: сервер отказал бы в такой правке. Пересечение диапазонов (A25) закрывает план,
// только если его дала эта правка (размер диапазона или внешний IP в черновике): пересечение, которое уже есть на
// серверах, план другой правки этого сервера не закрывает — ошибку показывает вкладка «Сеть»
function srvNetEdited(n){
  const rl=SRV_FLD.portRangeSize,pl=SRV_FLD.publicIp,def=srvRangeLim(n).def??"";
  return String(cardFldOrig(rl,def)??"").trim()!==srvRangeNow(n)||String(cardFldOrig(pl,"")??"").trim()!==srvPubIpNow(n);
}
// Поле размера правили: значение не то, что пришло с сервера (стёртое поле — тоже правка)
function srvRangeEdited(n){const l=SRV_FLD.portRangeSize,o=cardFldOrig(l,srvRangeLim(n).def??"");return srvRangeNow(n)!==String(o??"").trim()}
// Пустое поле, которое правили, — тоже ошибка: шаг ушёл бы с числом 0 (F15). Пустое поле без правки (сервер не назвал
// размер) план не закрывает: шага по нему нет
function srvNetBlock(n){
  if(!(n&&handOf(n,"server")&&"portRangeSize" in kindProps(nodeKind(n))))return"";
  if(srvRangeNow(n)==="")return srvRangeEdited(n)&&srvRangeErr(n)?"Исправить ошибки на вкладке «Сеть»":"";
  const err=srvRangeErr(n);
  return err&&(err!==srvOverErr(n)||srvNetEdited(n))?"Исправить ошибки на вкладке «Сеть»":"";
}
function srvIfaceFld(n){
  if(!("networkInterface" in kindProps(nodeKind(n))))return"";
  const l=SRV_FLD.networkInterface,o=cardFldOrig(l,"")??"",cur=cardFldVal(l,o)??"",list=srvProp(n,"networkInterfaces")||[];
  const opts=[["",i18n("Все интерфейсы")],...list.map(i=>[i.name,i.ip?`${i.name} · ${i.ip}`:i.name])];
  if(cur!==""&&!list.some(i=>i.name===cur))opts.push([cur,`${cur} — ${i18n("нет на сервере")}`]);
  return pfw(n,"networkInterface",`<div><label>${i18n(l)}</label><select data-df="${escHtml(l)}" data-orig="${escHtml(o)}" ${onEv("change",["cardFld",onEv.el])}>${opts.map(([v,t])=>`<option value="${escHtml(v)}" ${v===cur?"selected":""}>${escHtml(t)}</option>`).join("")}</select><div class="bk-hint">${i18n("Через этот интерфейс сервер связывается с доменом.")}</div></div>`);
}
function srvRangeFld(n){
  if(!("portRangeSize" in kindProps(nodeKind(n))))return"";
  const l=SRV_FLD.portRangeSize,{min,max,def}=srvRangeLim(n),o=cardFldOrig(l,def??"")??"",cur=cardFldVal(l,o)??"",err=srvRangeErr(n);
  return pfw(n,"portRangeSize",`<div><label>${i18n(l)}</label><input type="number" min="${min}" ${max!==undefined?`max="${max}"`:""} step="1" value="${escHtml(cur)}" data-df="${escHtml(l)}" data-orig="${escHtml(o)}" aria-invalid="${!!err}" ${onEv("input",["srvNetInput",`${n.id}`,onEv.el])}><div class="bk-hint" data-net-range>${escHtml(err||srvRangeHint(n))}</div></div>`);
}
function srvPubIpFld(n){
  if(!("publicIp" in kindProps(nodeKind(n))))return"";
  const l=SRV_FLD.publicIp,o=cardFldOrig(l,"")??"",cur=cardFldVal(l,o)??"";
  return pfw(n,"publicIp",`<div><label>${i18n(l)}</label><input type="text" value="${escHtml(cur)}" data-df="${escHtml(l)}" data-orig="${escHtml(o)}" ${onEv("input",["srvNetInput",`${n.id}`,onEv.el])}><div class="bk-hint">${i18n("Внешний адрес сервера за NAT. Пустое поле — у сервера нет внешнего адреса.")}</div></div>`);
}
// Ввод в поле размера диапазона: черновик — как у обычного поля, подсказка и ошибка — на месте, без перерисовки
function srvNetInput(id,el){
  cardFld(el);
  const n=find(id)?.n,h=document.querySelector("#main [data-net-range]");if(!n||!h)return;
  const err=srvRangeErr(n),r=document.querySelector("#main input[data-df='"+SRV_FLD.portRangeSize+"']"),pe=document.querySelector("#main [data-net-peers]");
  h.textContent=err||srvRangeHint(n);r?.setAttribute("aria-invalid",String(!!err));
  if(pe)pe.innerHTML=srvPeersHtml(n);
}
function srvNetHtml(n){
  const net=card("Сеть",`<div class="g">${pfw(n,"ip",fld("IP",n.ip))}${pfw(n,"netmask",fld("Маска",""))}${pfw(n,"gateway",fld("Шлюз",""))}${pfw(n,"dns",fld("DNS",""))}</div>`);
  if(!srvNetHas(n))return net;
  return net+card("Подключение к домену",`<div class="g g-form">${srvIfaceFld(n)}${srvRangeFld(n)}${srvPubIpFld(n)}</div>
    <div class="net-peers" data-net-peers>${srvPeersHtml(n)}</div>
    <div class="nt bk-warn" data-net-restart>${lu("triangle-alert")} ${i18n("Сервер перезапустится после «Применить», если изменить эти поля.")}</div>`);
}
// Заметка плана: поля, которые контракт называет перезапуском сервера
function srvRestartNote(n,d){
  const keys=srvRestartKeys(n);
  if(!d.some(r=>r.fld&&keys.includes(SRV_FLD_API[r.fld])))return"";
  return`<div class="nt bk-warn" data-plan-restart>${lu("triangle-alert")} ${bridgeT("Сервер «{имя}» перезапустится. На время перезапуска сервер потеряет связь с камерами и не будет записывать архив. Клиенты потеряют связь с сервером.",{имя:escHtml(locName(n))})}</div>`;
}
function srvLogGoKeep(id){
  const d=domainOf(id);
  navMark();goApp("sys");sys="keep";tab="gen";
  if(d)domainFilter=d.id;
  renderDomainMenu();paint();
  accFlash(()=>[...document.querySelectorAll('#main .op-row[data-set="keep.sysLogDays"], #main .hd h1, #main h1, [data-go="opt:keep"]')].filter((e,i,a)=>a.indexOf(e)===i));
}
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
function licExpText(L){
  // Дата по-русски кончается на «г.» — вторую точку не ставим
  if(!L.exp)return i18n("Срок ключа не ограничен.");
  const t=`${i18n("Ключ действует до")} ${new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"long",year:"numeric"}).format(L.exp)}`;
  return t.endsWith(".")?t:t+".";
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
// Узкая карточка прячет заголовки таблицы: подписи столбцов 3–5 приходят из data-h (CSS «dom-lic-tb»)
function domLicFeatRow(L,j,f){
  const lim=f.lim[j],r=licDomRest(L,j,f),over=f.used>f.total||(lim!=null&&f.by[j]>lim);
  return`<tr class="${over?"lic-over":""}"><td data-tip="${escHtml(i18n(f.n))}">${escHtml(i18n(f.n))}<div class="lic-nbar">${licBar(L,f)}</div></td><td>${licBar(L,f)}</td>
    <td class="lic-num" data-h="${escHtml(i18n("Этот домен"))}" data-tip="${escHtml(`${f.by[j]}${lim!=null?` ${i18n("из лимита")} ${lim}`:""}`)}"><b>${f.by[j]}</b>${lim!=null?` ${i18n("из лимита")} ${lim}`:""}</td>
    <td class="lic-num" data-h="${escHtml(i18n("Весь ключ"))}">${f.used} ${i18n("из")} ${escHtml(licTot(f.total))}</td>
    <td class="lic-num" data-h="${escHtml(i18n("Домен может взять ещё"))}" data-tip="${escHtml(r.txt)}">${r.short?`<span class="lic-neg">${escHtml(r.txt)}</span>`:escHtml(r.txt)}</td></tr>`;
}
// Вкладка «Лицензии» домена: тот же ключ, что в «Опциях», но глазами одного домена
function domLicHtml(d){
  const L=licOfDomain(d);
  if(!L)return"";
  const j=L.doms.indexOf(d),shared=L.doms.length>1,page=licPageOn();
  const all=page?`<button type="button" class="btn s" ${onEv("click",["licGoAll",`${d.id}`,`${L.id}`])}>${i18n("Все ключи и домены…")}</button>`:"";
  const head=`<span class="lic-dn">${escHtml(licKeyName(L))}</span>${shared?`<span class="lic-st lic-st-mu">${i18n("Общий")} · ${L.doms.length} ${i18n(plural(L.doms.length,"домен|домена|доменов"))}</span>`:""}${licStateChip(L)}<span class="lic-acts">${all}</span>`;
  const meta=L.none?"":`<div class="lic-meta"><div><span>${i18n("Тип")}</span><b>${escHtml(L.product)}</b></div>
    <div><span>${i18n("Серийный номер")}</span><b>${escHtml(L.serial)}</b></div>
    <div><span>${i18n("Действует до")}</span><b class="${L.state==="expiring"?"lic-warn":""}">${escHtml(L.exp?new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"long",year:"numeric"}).format(L.exp):i18n("бессрочно"))}</b></div>
    <div><span>${i18n("Серверов домена")}</span><b>${(d.servers||[]).length}</b></div></div>`;
  const body=`${meta}
    ${L.none?`<div class="nt err" role="status">${i18n(page?"У домена нет ключа, поэтому его камеры и детекторы не работают. Чтобы добавить ключ, перейти в «Опции» → «Лицензии».":"У домена нет ключа, поэтому его камеры и детекторы не работают.")}</div>`:""}
    ${L.stateText?`<div class="nt err" role="status">${escHtml(i18n(L.stateText))}</div>`:""}
    ${shared?`<div class="nt" role="note">${i18n("Домен берёт лицензии из общего пула ключа. Свободную лицензию получает домен, который первым подключит устройство. Лимит домена — это наибольшее число лицензий, которое домен может взять.")} ${i18n("Другие домены ключа")}: ${L.doms.filter(x=>x!==d).map(x=>`<button type="button" class="lk" ${onEv("click",["licGoDomLic",`${x.id}`])}>${escHtml(locName(x))}</button>`).join(", ")}</div>`:""}
    ${L.feats.length?`<table class="lic-tb dom-lic-tb"><colgroup><col class="lic-c1"><col class="lic-c2"><col class="lic-c3"><col class="lic-c4"><col class="lic-c5"></colgroup>
      <tr><th>${i18n("Функция")}</th><th>${i18n(shared?"Занято по доменам":"Занято")}</th><th class="lic-num">${i18n("Этот домен")}</th><th class="lic-num">${i18n("Весь ключ")}</th><th class="lic-num">${i18n("Домен может взять ещё")}</th></tr>
      ${L.feats.map(f=>domLicFeatRow(L,j,f)).join("")}</table>`:`<p class="sub">${i18n("Ключ не даёт ни одной функции.")}</p>`}
    ${page?`<p class="sub" style="margin-top:10px">${i18n("Все ключи и их домены показывает раздел")} <button type="button" class="lk" ${onEv("click",["licGoAll",`${d.id}`,`${L.id}`])}>${i18n("«Опции» → «Лицензии»")}</button>. ${i18n("Чтобы добавить ключ, назначить домены или задать лимиты, перейти туда.")}</p>`:""}`;
  return`<div class="card lic-card lic-${L.state}" data-dom-lic="${d.id}"><div class="ch lic-hd">${head}</div><div class="cb">${body}</div></div>`;
}
// Плитки запаса лицензий на вкладке «Общие» домена
function domLicTiles(d){
  const L=licOfDomain(d);
  if(!L)return"";
  const j=L.doms.indexOf(d),f=licCamFeat(L),r=f?licDomRest(L,j,f):null;
  return`<button type="button" class="mc" data-dom-lic-tile ${onEv("click",["goTab","lic"])}><span>${i18n("Лицензии камер")}</span><b>${f?`${f.by[j]} ${i18n("из")} ${escHtml(f.lim[j]??licTot(f.total))}`:i18n("нет")}</b></button>
    <button type="button" class="mc" data-dom-lic-rest ${onEv("click",["goTab","lic"])}><span>${i18n("Лицензий камер свободно")}</span><b class="${r&&r.n<=0?"lic-warn":""}">${r?escHtml(r.txt):i18n("нет")}</b></button>
    <button type="button" class="mc" data-dom-lic-key ${onEv("click",["goTab","lic"])}><span>${i18n("Ключ домена")}</span><b>${escHtml(licShortState(L))}</b></button>`;
}
