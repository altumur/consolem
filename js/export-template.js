if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Шаблон экспорта PDF: образец страницы и черновик (из прототипа 130, пробелы B20 и F87) ──
// Свойство домена export (профиль vms.domain.export/1): ориентация, шрифт, начертание, размер, цвет, места блоков
// (комментарий, кадр, дата и время), фон и водяной знак файлами (POST /files → id), непрозрачность и область знака.
// Правки — черновиком страницы: «Применить» загружает новые файлы и шлёт один PATCH /units/{домен}, «Сбросить» их забывает.
// Образец рисует консоль; PDF собирает сервер при выгрузке.
// Места блоков по умолчанию — blocks.default схемы вида (профиль vms.domain.export/1 с 1.1). Сервер с профилем 1.0 умолчания
// не даёт: тогда образец ставит блоки так, как ставит их профиль 1.1
const XP_BLOCKS_10={comment:{left:6,top:5,right:94,bottom:14},frame:{left:6,top:17,right:94,bottom:82},time:{left:6,top:85,right:60,bottom:92}};
const XP_BLOCK_IDS=["comment","frame","time"];
function xpBlocksDef(){const b=xpSchema()?.properties?.blocks?.default;return b&&typeof b==="object"?{...XP_BLOCKS_10,...b}:XP_BLOCKS_10}
const XP_BOX_N={comment:"Комментарий",frame:"Кадр",time:"Дата и время",wm:"Область знака"};
// Шрифты, которые сервер домена может поставить в PDF, — status.observed.exportFonts (профиль 1.1). Нет поля — имя шрифта
// вводят текстом: font — строка до 100 знаков
function xpFonts(d){const f=unitAbsentMeta.get(d.id)?.obs?.exportFonts??d.exportFonts;return Array.isArray(f)&&f.length?f:null}
const XP_STYLE_N={regular:"Обычный",bold:"Жирный",italic:"Курсив",boldItalic:"Жирный курсив"};
const XP_FILE={backgroundFileId:{n:"Фон страницы",types:["image/png"],ext:"PNG"},watermarkFileId:{n:"Водяной знак",types:["image/png","image/jpeg","image/bmp"],ext:"PNG, JPEG, BMP"}};
const XP_FILE_MAX=1024*1024;
const xpDrafts=new Map();   // id домена → {v: правки полей, f: новые файлы {поле: {file, url}}}
let xpDomId=null,xpSel="frame",xpBusy=false,xpErr="",xpZoom=false;
let xpPre="xp";   // приставка id полей: форма есть и на странице, и в окне «Разметка страницы»
// Где сейчас двигают блоки: в окне увеличения, если оно открыто, иначе на странице
function xpRoot(){return(xpZoom&&document.getElementById("xpZoom"))||document.getElementById("main")||document}
// Адреса картинок: id файла → адрес в браузере. Свой новый файл — адрес в браузере; файл, который уже на сервере, — ссылка
// GET /files/{fileId}/link (контракт 0.63.0). Нет операции или отказ — на образце подпись вместо картинки
// Ссылка сервера живёт до expiresAt: за 30 с до срока консоль берёт новую. Картинка по ссылке не загрузилась — консоль
// просит ссылку ещё раз, второй сбой — подпись вместо картинки
const xpFileUrl=new Map(),xpLinkAsk=new Set(),xpLinkExp=new Map(),xpLinkBad=new Map();
function xpUrl(id){
  if(!id)return null;
  const exp=xpLinkExp.get(id);
  if(exp&&exp-Date.now()<30000){xpFileUrl.delete(id);xpLinkExp.delete(id);xpLinkAsk.delete(id)}
  return xpFileUrl.get(id)||null;
}
function xpLink(id){
  if(!id||String(id).startsWith("new:")||xpUrl(id)||xpLinkAsk.has(id)||(xpLinkBad.get(id)||0)>1||!can("getFileLink"))return;
  xpLinkAsk.add(id);
  API.get(`/files/${encodeURIComponent(id)}/link`).then(r=>{
    if(!r||!r.url)return;
    xpFileUrl.set(id,r.url);const t=Date.parse(r.expiresAt);if(t)xpLinkExp.set(id,t);
    if(app==="sys"&&sys==="export")xpUI();
  }).catch(()=>{});
}
function xpImgErr(id){
  if(!id||!xpLinkExp.has(id))return;
  xpLinkBad.set(id,(xpLinkBad.get(id)||0)+1);xpFileUrl.delete(id);xpLinkExp.delete(id);xpLinkAsk.delete(id);
  if(app==="sys"&&sys==="export")xpUI();
}
function xpImgWatch(root){root?.querySelectorAll("img[data-xp-file]").forEach(i=>{if(!i.complete||i.naturalWidth)i.addEventListener("error",()=>xpImgErr(i.dataset.xpFile),{once:true});else xpImgErr(i.dataset.xpFile)})}
// Текст отказа сервера по шаблону: поле, причина, срок файла
function xpProblem(e){
  const p=e?.problem||e||{},code=p.code||e,f=String(p.field||p.params?.field||""),why=p.params?.reason;   // строка шага операции: поле — в params.field
  const what=/blocks\/(\w+)/.test(f)?`${i18n("Место блока")} «${i18n(XP_BOX_N[f.match(/blocks\/(\w+)/)[1]]||"")}»`:/watermarkArea/.test(f)?i18n("Область водяного знака"):/backgroundFileId/.test(f)?i18n("Фон страницы"):/watermarkFileId/.test(f)?i18n("Водяной знак"):"";
  if(code==="FILE_EXPIRED")return i18n("Срок загруженного файла вышел. Выбрать файл снова.");
  if(code==="FILE_TOO_LARGE"||why==="fileSize")return`${what?what+": ":""}${i18n("файл больше 1 МБ. Выбрать файл меньше.")}`;
  if(code==="FILE_TYPE_NOT_ALLOWED"||why==="fileType")return`${what?what+": ":""}${i18n("сервер не принял тип файла.")}`;
  if(why==="area")return`${what?what+": ":""}${i18n("левая граница должна быть меньше правой, а верхняя — меньше нижней.")}`;
  if(code==="VALIDATION_FAILED"&&what)return`${what}: ${i18n("сервер не принял значение.")}`;
  return problemText(e);
}
function xpSchema(){return KINDS.get("domain")?.schema?.properties?.export||null}
function xpDomain(){
  const doms=optShownDomains();
  let d=doms.find(x=>x.id===xpDomId);
  if(!d)d=doms.find(x=>x.online!==false)||doms[0];
  xpDomId=d?.id||null;return d;
}
function xpDraft(d){if(!xpDrafts.has(d.id))xpDrafts.set(d.id,{v:{},f:{}});return xpDrafts.get(d.id)}
// Значение сервера с умолчаниями схемы
function xpSrv(d){
  const sc=xpSchema()?.properties||{},x=unitProps.get(d.id)?.export||{},o={};
  Object.keys(sc).forEach(k=>{o[k]=x[k]!==undefined?x[k]:sc[k].default!==undefined?sc[k].default:null});
  if(!o.font)o.font="";
  o.blocks={...xpBlocksDef(),...(x.blocks||{})};
  return o;
}
function xpCur(d){const s=xpSrv(d),dr=xpDraft(d).v;return{...s,...dr,blocks:{...s.blocks,...(dr.blocks||{})}}}
// Изменённые поля: [поле, подпись]
function xpDiff(d){
  const s=xpSrv(d),c=xpCur(d),out=[];
  const lab={orientation:"Ориентация",font:"Шрифт",fontStyle:"Начертание",fontSize:"Размер шрифта",color:"Цвет текста",backgroundFileId:"Фон страницы",watermarkFileId:"Водяной знак",watermarkOpacity:"Непрозрачность знака",watermarkArea:"Область водяного знака"};
  Object.keys(lab).forEach(k=>{if(!optSame(k==="color"?String(s[k]||"").toLowerCase():s[k],k==="color"?String(c[k]||"").toLowerCase():c[k]))out.push([k,i18n(lab[k])])});
  XP_BLOCK_IDS.forEach(b=>{if(!optSame(s.blocks[b],c.blocks[b]))out.push(["blocks."+b,`${i18n("Место блока")} «${i18n(XP_BOX_N[b])}»`])});
  return out;
}
function xpSet(k,v){
  const d=xpDomain();if(!d||xpBusy||d.online===false)return;
  const dr=xpDraft(d),s=xpSrv(d);
  if(k==="fontSize"||k==="watermarkOpacity"){
    const p=xpSchema()?.properties?.[k]||{},n=Number(v);
    if(!Number.isInteger(n)||n<p.minimum||n>p.maximum){toast(bridgeT("Ввести число от {мин} до {макс}",{мин:p.minimum,макс:p.maximum}));xpUI();return}
    v=n;
  }
  if(optSame(s[k],v))delete dr.v[k];else dr.v[k]=v;
  xpErr="";xpUI();
}
function xpColorText(v){v=String(v||"").trim();if(/^[0-9a-f]{6}$/i.test(v))v="#"+v;if(/^#[0-9a-f]{6}$/i.test(v))xpSet("color",v.toLowerCase());else{toast(i18n("Ввести цвет в виде #RRGGBB, например #1A2B3C."));xpUI()}}
// Прямоугольник блока или области знака: {left, top, right, bottom} в %; у области знака — доля кадра
function xpBox(c,w){return w==="wm"?c.watermarkArea:c.blocks[w]}
function xpBoxSet(w,b){
  const d=xpDomain();if(!d||d.online===false)return;
  const dr=xpDraft(d),s=xpSrv(d);
  if(w==="wm"){if(optSame(s.watermarkArea,b))delete dr.v.watermarkArea;else dr.v.watermarkArea=b}
  else{const bl={...(dr.v.blocks||{})};if(optSame(s.blocks[w],b))delete bl[w];else bl[w]=b;if(Object.keys(bl).length)dr.v.blocks=bl;else delete dr.v.blocks}
}
function xpBoxNum(w,side,v){
  const d=xpDomain();if(!d||xpBusy||d.online===false)return;
  const b={...xpBox(xpCur(d),w)},n=Number(v);
  if(!Number.isInteger(n)||n<0||n>100){toast(bridgeT("Ввести число от {мин} до {макс}",{мин:0,макс:100}));xpUI();return}
  b[side]=n;
  if(b.left>=b.right||b.top>=b.bottom){toast(i18n("Левая граница должна быть меньше правой, а верхняя — меньше нижней."));xpUI();return}
  xpBoxSet(w,b);xpSel=w;xpErr="";xpUI();
}
function xpPick(w){xpSel=w;xpUI();requestAnimationFrame(()=>xpRoot().querySelector(`[data-xp-b="${w}"]`)?.focus({preventScroll:true}))}
function xpBlocksDefault(){
  const d=xpDomain();if(!d||xpBusy)return;
  Object.entries(xpBlocksDef()).forEach(([w,b])=>xpBoxSet(w,{...b}));xpUI();
}
// Мышь: тянуть блок — перенос, тянуть уголок — размер. Шаг — 1 %; блок не выходит за лист, область знака — за кадр
function xpDown(e){
  if(e.button!==0||xpBusy)return;
  const el=e.target.closest("[data-xp-b]");if(!el)return;
  const d=xpDomain();if(!d||d.online===false)return;
  const w=el.dataset.xpB,host=el.parentElement.getBoundingClientRect(),rs=e.target.closest("[data-xp-h]")?.dataset.xpH||"";
  const b0={...xpBox(xpCur(d),w)},x0=e.clientX,y0=e.clientY;
  e.preventDefault();e.stopPropagation();xpSel=w;
  el.classList.add("xp-drag");xpRoot().querySelectorAll(".xp-box.on").forEach(x=>x!==el&&x.classList.remove("on"));el.classList.add("on");
  const mv=ev=>{
    const dx=Math.round((ev.clientX-x0)/host.width*100),dy=Math.round((ev.clientY-y0)/host.height*100),b={...b0};
    if(rs){
      if(rs.includes("e"))b.right=Math.min(100,Math.max(b0.left+2,b0.right+dx));
      if(rs.includes("w"))b.left=Math.max(0,Math.min(b0.right-2,b0.left+dx));
      if(rs.includes("s"))b.bottom=Math.min(100,Math.max(b0.top+2,b0.bottom+dy));
      if(rs.includes("n"))b.top=Math.max(0,Math.min(b0.bottom-2,b0.top+dy));
    }else{
      const ox=Math.max(-b0.left,Math.min(100-b0.right,dx)),oy=Math.max(-b0.top,Math.min(100-b0.bottom,dy));
      b.left=b0.left+ox;b.right=b0.right+ox;b.top=b0.top+oy;b.bottom=b0.bottom+oy;
    }
    el.style.left=b.left+"%";el.style.top=b.top+"%";el.style.width=(b.right-b.left)+"%";el.style.height=(b.bottom-b.top)+"%";
    el._xp=b;const t=xpRoot().querySelector("[data-xp-pos]");if(t)t.textContent=xpPosText(w,b);
  };
  const up=()=>{window.removeEventListener("pointermove",mv);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);
    if(el._xp){xpBoxSet(w,el._xp);xpErr=""}xpUI()};
  window.addEventListener("pointermove",mv);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up);
}
// Клавиатура на выбранном блоке: стрелки двигают на 1 %, с Shift — на 5 %; Alt + стрелки меняют размер
function xpKey(e){
  const el=e.target.closest("[data-xp-b]");if(!el||xpBusy)return;
  const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!k)return;
  const d=xpDomain();if(!d||d.online===false)return;
  e.preventDefault();
  const w=el.dataset.xpB,s=e.shiftKey?5:1,b={...xpBox(xpCur(d),w)},dx=k[0]*s,dy=k[1]*s;
  if(e.altKey){b.right=Math.min(100,Math.max(b.left+2,b.right+dx));b.bottom=Math.min(100,Math.max(b.top+2,b.bottom+dy))}
  else{const ox=Math.max(-b.left,Math.min(100-b.right,dx)),oy=Math.max(-b.top,Math.min(100-b.bottom,dy));b.left+=ox;b.right+=ox;b.top+=oy;b.bottom+=oy}
  xpBoxSet(w,b);xpSel=w;xpUI();
  requestAnimationFrame(()=>xpRoot().querySelector(`[data-xp-b="${w}"]`)?.focus({preventScroll:true}));
}
function xpPosText(w,b){return`${i18n(XP_BOX_N[w])}: ${i18n("слева")} ${b.left} %, ${i18n("сверху")} ${b.top} %, ${i18n("справа")} ${b.right} %, ${i18n("снизу")} ${b.bottom} %`}
// Файлы: тип и размер консоль проверяет до загрузки; загрузка — при «Применить»
function xpFile(k,el){
  const d=xpDomain(),f=el?.files?.[0];if(!d||!f||d.online===false)return;
  const spec=XP_FILE[k],dr=xpDraft(d);
  const drop=()=>{if(dr.f[k]?.url)URL.revokeObjectURL(dr.f[k].url);if(String(dr.v[k]||"").startsWith("new:"))delete dr.v[k]};
  if(!spec.types.includes(f.type)){drop();dr.f[k]={err:bridgeT("Файл «{имя}» не подходит. Выбрать файл {типы}.",{имя:f.name,типы:spec.ext})};xpUI();return}
  if(f.size>XP_FILE_MAX){drop();dr.f[k]={err:bridgeT("Файл «{имя}» больше 1 МБ. Выбрать файл меньше.",{имя:f.name})};xpUI();return}
  if(dr.f[k]?.url)URL.revokeObjectURL(dr.f[k].url);
  dr.f[k]={file:f,url:URL.createObjectURL(f)};dr.v[k]="new:"+f.name;xpErr="";xpUI();
}
function xpFileOff(k){
  const d=xpDomain();if(!d||xpBusy)return;
  const dr=xpDraft(d);if(dr.f[k]?.url)URL.revokeObjectURL(dr.f[k].url);delete dr.f[k];
  if(xpSrv(d)[k]==null)delete dr.v[k];else dr.v[k]=null;
  xpUI();
}
function xpFileUndo(k){const d=xpDomain();if(!d||xpBusy)return;const dr=xpDraft(d);if(dr.f[k]?.url)URL.revokeObjectURL(dr.f[k].url);delete dr.f[k];delete dr.v[k];xpUI()}
function xpFileHtml(d,c,k,off){
  const spec=XP_FILE[k],dr=xpDraft(d),nf=dr.f[k],v=c[k],s=xpSrv(d)[k],dis=off||xpBusy?"disabled":"";
  let st;
  if(nf?.file)st=`<span class="xp-fn" data-tip="${escHtml(nf.file.name)}">${escHtml(nf.file.name)}</span><small class="sub">${asstFileSize(nf.file.size)} · ${i18n("загрузится при «Применить»")}</small>`;
  else if(v&&!String(v).startsWith("new:"))st=`<span class="xp-fn">${i18n("Файл на сервере")}</span>`;
  else st=`<span class="xp-fn sub">${i18n(s&&v===null?"Файл уберётся при «Применить»":"Нет файла")}</span>`;
  const err=nf?.err?`<p class="xp-ferr" role="alert">${lu("triangle-alert",14)} ${escHtml(nf.err)}</p>`:"";
  const id=`${xpPre}f-${k}`;
  return`<div class="xp-file"><label for="${id}">${i18n(spec.n)}</label>
    <div class="xp-frow">${st}<span class="tfoot-gap"></span>
      <input type="file" id="${id}" class="xp-fin" accept="${spec.types.join(",")}" ${dis} ${onEv("change",["xpFile",k,onEv.el])}>
      <label for="${id}" class="btn s${dis?" xp-off":""}" ${dis?'aria-disabled="true"':""}>${i18n(v?"Заменить…":"Выбрать файл…")}</label>
      ${nf?.file||(s&&v===null)?`<button type="button" class="btn s" ${dis} ${onEv("click",["xpFileUndo",k])}>${i18n("Вернуть")}</button>`:v?`<button type="button" class="btn s" ${dis} ${onEv("click",["xpFileOff",k])}>${i18n("Убрать")}</button>`:""}</div>
    ${err||`<div class="bk-hint">${i18n(k==="backgroundFileId"?"PNG до 1 МБ. Без файла фон страницы белый.":"PNG, JPEG или BMP до 1 МБ. Знак действует на все выгрузки домена.")}</div>`}</div>`;
}
function xpSel1(k,label,opts,cur,dis){
  if(!opts.some(o=>o[0]===cur))opts=[[cur,cur],...opts];
  return`<div><label for="${xpPre}-${k}">${i18n(label)}</label><select id="${xpPre}-${k}" ${dis} ${onEv("change",["xpSet",k,onEv.value])}>${opts.map(([v,t])=>`<option value="${escHtml(v)}" ${v===cur?"selected":""}>${escHtml(t)}</option>`).join("")}</select><div class="bk-hint"></div></div>`;
}
function xpFontText(cur,dis){
  const p=xpSchema()?.properties?.font||{};
  return`<div><label for="${xpPre}-font">${i18n("Шрифт")}</label><input type="text" id="${xpPre}-font" value="${escHtml(cur)}" maxlength="${p.maxLength||100}" spellcheck="false" ${dis} ${onEv("change",["xpSet","font",onEv.value])}><div class="bk-hint">${i18n("Имя шрифта на сервере домена")}</div></div>`;
}
function xpNum(k,label,unit,cur,dis){
  const p=xpSchema()?.properties?.[k]||{};
  return`<div><label for="${xpPre}-${k}">${i18n(label)}</label><div class="xp-unit"><input type="number" id="${xpPre}-${k}" min="${p.minimum}" max="${p.maximum}" step="1" value="${escHtml(cur)}" ${dis} ${onEv("change",["xpSet",k,onEv.value])}><span>${i18n(unit)}</span></div><div class="bk-hint">${bridgeT("От {мин} до {макс}",{мин:p.minimum,макс:p.maximum})}</div></div>`;
}
function xpFormHtml(d,c,off){
  const dis=off||xpBusy?"disabled":"";
  const page=card("Страница PDF",`<div class="g g-form">
      ${xpSel1("orientation","Ориентация",[["portrait",i18n("Книжная")],["landscape",i18n("Альбомная")]],c.orientation,dis)}
      <div class="xp-sp"></div></div>${xpFileHtml(d,c,"backgroundFileId",off)}`);
  const txt=card("Текст",`<div class="g g-form">
      ${xpFonts(d)?xpSel1("font","Шрифт",[...(c.font?[]:[["",i18n("Не задан")]]),...xpFonts(d).map(f=>[f,f])],c.font,dis):xpFontText(c.font,dis)}
      ${xpSel1("fontStyle","Начертание",Object.entries(XP_STYLE_N).map(([k,t])=>[k,i18n(t)]),c.fontStyle,dis)}
      ${xpNum("fontSize","Размер","пт",c.fontSize,dis)}
      <div><label for="${xpPre}-color">${i18n("Цвет")}</label><div class="xp-color"><input type="color" value="${escHtml(c.color)}" aria-label="${i18n("Цвет текста")}" ${dis} ${onEv("change",["xpSet","color",onEv.value])}><input type="text" id="${xpPre}-color" class="xp-hex" value="${escHtml(String(c.color).toUpperCase())}" maxlength="7" spellcheck="false" ${dis} ${onEv("change",["xpColorText",onEv.value])}></div><div class="bk-hint">${i18n("Цвет текста комментария, даты и времени")}</div></div>
    </div>`);
  const wm=card("Водяной знак",`${xpFileHtml(d,c,"watermarkFileId",off)}<div class="g g-form">
      ${xpNum("watermarkOpacity","Непрозрачность","%",c.watermarkOpacity,dis)}<div class="xp-sp"></div></div>
      <p class="sub">${i18n("0 % — знака не видно, 100 % — знак закрывает кадр. Сервер ставит знак в центр области. Область задают на образце страницы: рамка с пунктиром внутри кадра.")}</p>`);
  return page+txt+wm;
}
function xpSheetHtml(d,c,off){
  xpLink(c.backgroundFileId);xpLink(c.watermarkFileId);
  const dr=xpDraft(d),bgNew=dr.f.backgroundFileId?.url||xpUrl(c.backgroundFileId),wmNew=dr.f.watermarkFileId?.url||xpUrl(c.watermarkFileId);
  const srvAttr=(k,u)=>dr.f[k]?.url===u?"":` data-xp-file="${escHtml(c[k])}"`;
  // Имя шрифта — данные сервера или ввод: в стиль идут только буквы, цифры, пробел, точка, дефис и подчёркивание
  const fam=String(c.font||"").replace(/[^\p{L}\p{N} ._-]/gu,"");
  const st=c.fontStyle||"regular",fw=/bold/i.test(st)?700:400,fs=/italic/i.test(st)?"italic":"normal";
  const pos=b=>`left:${b.left}%;top:${b.top}%;width:${b.right-b.left}%;height:${b.bottom-b.top}%`;
  const can=!off&&!xpBusy;
  const hs=can?["nw","ne","sw","se"].map(h=>`<i class="xp-h xp-h-${h}" data-xp-h="${h}" aria-hidden="true"></i>`).join(""):"";
  const box=(w,inner)=>{const b=w==="wm"?c.watermarkArea:c.blocks[w],ch=w==="wm"?!optSame(xpSrv(d).watermarkArea,b):!optSame(xpSrv(d).blocks[w],b);
    return`<div class="xp-box xp-${w}${xpSel===w?" on":""}${ch?" xp-ch":""}" data-xp-b="${w}" style="${pos(b)}" tabindex="${can?0:-1}" role="group" aria-label="${escHtml(xpPosText(w,b))}" ${can?`${onEv("pointerdown",["xpDown",onEv.event])} ${onEv("keydown",["xpKey",onEv.event])} ${onEv("focus",["xpFocus",w])}`:""}>
      <span class="xp-tag">${i18n(XP_BOX_N[w])}</span>${inner}${hs}</div>`};
  const wmImg=wmNew?`<img src="${escHtml(wmNew)}"${srvAttr("watermarkFileId",wmNew)} alt="" style="opacity:${c.watermarkOpacity/100}">`:c.watermarkFileId?`<span class="xp-wm-srv" style="opacity:${Math.max(.15,c.watermarkOpacity/100)}">${i18n("Знак с сервера")}</span>`:"";
  const frame=`<div class="xp-cam" aria-hidden="true"></div>${box("wm",`<div class="xp-wm-img">${wmImg}</div>`)}`;
  const now=new Date(2026,11,4,14,32,5);
  const bg=bgNew?`<img class="xp-bg" src="${escHtml(bgNew)}"${srvAttr("backgroundFileId",bgNew)} alt="">`:c.backgroundFileId?`<div class="xp-bg xp-bg-srv"><span>${i18n("Фон с сервера")}</span></div>`:"";
  return`<div class="xp-sheet xp-${c.orientation}" style="--xp-pt:${c.fontSize};--xp-fc:${escHtml(c.color)};--xp-ff:${fam?`'${fam}',`:""}sans-serif;--xp-fw:${fw};--xp-fs:${fs}" data-xp-sheet>
    ${bg}
    ${box("comment",`<p class="xp-t">${i18n("Комментарий оператора к выгрузке. Пример текста.")}</p>`)}
    ${box("frame",frame)}
    ${box("time",`<p class="xp-t">${escHtml(now.toLocaleString(uiLang==="en"?"en-GB":"ru-RU"))}</p>`)}
  </div>`;
}
function xpFocus(w){if(xpSel===w)return;xpSel=w;xpRoot().querySelectorAll(".xp-box").forEach(x=>x.classList.toggle("on",x.dataset.xpB===w));const t=xpRoot().querySelector("[data-xp-pos]");const d=xpDomain();if(t&&d)t.textContent=xpPosText(w,xpBox(xpCur(d),w))}
function xpPosHtml(d,c,off){
  const w=xpSel,b=xpBox(c,w),dis=off||xpBusy?"disabled":"";
  const pick=`<label class="xp-pn"><span>${i18n("Что двигать")}</span><select ${xpBusy?"disabled":""} ${onEv("change",["xpPick",onEv.value])}>${Object.keys(XP_BOX_N).map(k=>`<option value="${k}" ${k===w?"selected":""}>${i18n(XP_BOX_N[k])}</option>`).join("")}</select></label>`;
  const n=(side,l)=>`<label class="xp-pn"><span>${i18n(l)}, %</span><input type="number" min="0" max="100" step="1" value="${b[side]}" ${dis} ${onEv("change",["xpBoxNum",w,side,onEv.value])}></label>`;
  return`<div class="xp-pos"><div class="xp-nums">${pick}${n("left","Слева")}${n("top","Сверху")}${n("right","Справа")}${n("bottom","Снизу")}</div>
    <button type="button" class="lk lk-act xp-def" ${dis} ${onEv("click",["xpBlocksDefault"])}>${i18n("Места блоков по умолчанию")}</button>
    <p class="xp-sr" data-xp-pos aria-live="polite">${escHtml(xpPosText(w,b))}</p>
    <p class="sub xp-howto">${i18n(w==="wm"?"Числа — доля кадра от его левого верхнего угла.":"Числа — доля страницы от её левого верхнего угла.")} ${i18n("Тянуть блок — перенос, тянуть уголок — размер. Стрелки двигают выбранный блок на 1 %, Shift + стрелки — на 5 %, Alt + стрелки меняют размер.")}</p></div>`;
}
function xpFootHtml(d,off){
  const diff=xpDiff(d),k=diff.length;
  if(off||(!k&&!xpErr))return"";
  const busy=xpBusy?`data-loading aria-busy="true" aria-disabled="true" data-tip="${i18n("Консоль сохраняет шаблон экспорта")}"`:"";
  return`<div class="main-actions bk-foot card-foot xp-foot" id="xpFoot">${xpErr?`<span class="xp-ferr" role="alert">${lu("triangle-alert",14)} ${escHtml(xpErr)}</span>`:`<span class="sub bk-foot-text">${i18n("Не применено")}: <b>${k}</b> ${i18n(plural(k,"изменение|изменения|изменений"))} — ${escHtml(diff.slice(0,3).map(r=>r[1]).join(", "))}${k>3?"…":""}</span>`}<span class="tfoot-gap"></span>
    <button type="button" class="btn s" ${xpBusy?"disabled":""} ${onEv("click",["xpReset"])}>${i18n("Сбросить")}</button>
    <button type="button" class="btn s pri" ${busy} ${!k?`disabled data-tip="${i18n("Нет изменений")}"`:""} ${onEv("click",["xpApply"])}>${i18n("Применить")}</button></div>`;
}
function xpReset(){
  const d=xpDomain();if(!d||xpBusy)return;
  const dr=xpDraft(d);Object.values(dr.f).forEach(f=>f.url&&URL.revokeObjectURL(f.url));xpDrafts.delete(d.id);xpErr="";xpUI();
}
async function xpApply(){
  const d=xpDomain();if(!d||xpBusy)return;
  const dr=xpDraft(d),diff=xpDiff(d);if(!diff.length)return;
  xpBusy=true;xpErr="";xpUI();
  try{
    const c=xpCur(d),patch={};
    for(const [k] of diff){
      if(k.startsWith("blocks.")){(patch.blocks=patch.blocks||{})[k.slice(7)]=c.blocks[k.slice(7)];continue}
      if(XP_FILE[k]&&dr.f[k]?.file){const f=dr.f[k].file;const up=await API.post(`/files?name=${encodeURIComponent(f.name)}`,f,{"content-type":f.type});xpFileUrl.set(up.id,dr.f[k].url);dr.f[k].kept=true;patch[k]=up.id;continue}
      if(XP_FILE[k]&&String(c[k]||"").startsWith("new:"))continue;   // черновой файл без самого файла на сервер не идёт
      patch[k]=c[k];
    }
    const res=await unitsStepsNow([{uid:d.id,patch:{properties:{export:patch}}}]);
    if(res.failed.length){xpErr=xpProblem(res.failed[0]);return}
    res.done.forEach(hwApplyUnit);
    Object.values(dr.f).forEach(f=>f.url&&!f.kept&&URL.revokeObjectURL(f.url));xpDrafts.delete(d.id);
    toast(`${i18n("Шаблон экспорта применён")} — «${locName(d)}»`);
  }catch(e){xpErr=xpProblem(e)}
  finally{xpBusy=false;if(app==="sys"&&sys==="export")xpUI()}
}
// Окно «Шаблон экспорта»: тот же лист крупно, по высоте окна, и все поля шаблона справа. Правки идут в тот же черновик,
// что и на странице; «Применить» и «Сбросить» — в подвале окна и страницы. Esc, × и клик мимо окна закрывают окно,
// черновик остаётся
function xpZoomOpen(){xpZoom=true;xpUI();requestAnimationFrame(()=>document.querySelector("#xpZoom .xp-zw")?.focus({preventScroll:true}))}
function xpZoomClose(){if(!xpZoom)return;xpZoom=false;document.getElementById("xpZoom")?.remove();if(app!=="sys"||sys!=="export")return;xpUI();requestAnimationFrame(()=>document.querySelector("#main .xp-zoom-btn")?.focus({preventScroll:true}))}
function xpZoomKey(e){if(e.key==="Escape"&&!e.target.closest("select")){e.preventDefault();xpZoomClose()}}
// Окно ловит Esc и Tab на всём документе: фокус мог уйти из окна, а Tab не выходит за окно (aria-modal)
onListen(import.meta.url,document,"keydown",e=>{
  const w=xpZoom&&document.querySelector("#xpZoom .xp-zw");if(!w)return;
  if(e.key==="Escape"&&!w.contains(e.target)){e.preventDefault();xpZoomClose();return}
  if(e.key!=="Tab")return;
  const f=[...w.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]')].filter(x=>x.offsetParent);
  if(!f.length)return;
  const a=f[0],z=f[f.length-1];
  if(!w.contains(document.activeElement)){e.preventDefault();a.focus();return}
  if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}
});
function xpZoomMask(e){if(e.target===e.currentTarget)xpZoomClose()}
function xpZoomPaint(d,c,off){
  let host=document.getElementById("xpZoom");
  if(!xpZoom){host?.remove();return}
  if(!host){host=document.createElement("div");host.id="xpZoom";document.body.appendChild(host)}
  const k=xpDiff(d).length,f=host.querySelector(".xp-zw"),had=f&&f.contains(document.activeElement);
  const sideTop=host.querySelector(".xp-zside")?.scrollTop||0,focusId=had?document.activeElement.id:"";
  xpPre="xz";const form=xpFormHtml(d,c,off);xpPre="xp";
  host.innerHTML=`<div class="xp-zmask" ${onEv("click",["xpZoomMask",onEv.event])}><div class="xp-zw" role="dialog" aria-modal="true" aria-label="${i18n("Шаблон экспорта")}" tabindex="-1" ${onEv("keydown",["xpZoomKey",onEv.event])}>
    <div class="xp-zh"><b>${i18n("Шаблон экспорта")}</b><span class="sub">${escHtml(locName(d))} · ${i18n(c.orientation==="landscape"?"Альбомная":"Книжная")}</span><span class="tfoot-gap"></span>
      <button type="button" class="btn-icon" data-tip="${i18n("Закрыть")}" aria-label="${i18n("Закрыть")}" ${onEv("click",["xpZoomClose"])}>${lu("x",16)}</button></div>
    <div class="xp-zb"><div class="xp-stage xp-zstage">${xpSheetHtml(d,c,off)}</div><div class="xp-zside">${off?"":card("Расположение",xpPosHtml(d,c,off))}${form}</div></div>
    ${xpFootHtml(d,off).replace('id="xpFoot"','')||`<div class="main-actions bk-foot xp-zf"><span class="sub">${i18n(off?"Нет связи с доменом. Изменить шаблон можно, когда связь вернётся.":"Изменений нет.")}</span><span class="tfoot-gap"></span><button type="button" class="btn s" ${onEv("click",["xpZoomClose"])}>${i18n("Закрыть")}</button></div>`}</div></div>`;
  const side=host.querySelector(".xp-zside");if(side)side.scrollTop=sideTop;
  if(had)requestAnimationFrame(()=>{const el=(focusId&&document.getElementById(focusId))||host.querySelector(`[data-xp-b="${xpSel}"]`)||host.querySelector(".xp-zw");el?.focus({preventScroll:true})});
}
function xpDomSet(id){if(xpBusy)return;xpDomId=id;xpErr="";xpUI()}
function xpUI(o){
  o=o||sysOpts.find(x=>x.id==="export");
  const d=xpDomain();
  if(!d){optPaint(o,`<p class="sub">${i18n("Нет доменов.")}</p>`);return}
  optDpLoad([d]);
  if(!unitProps.has(d.id)||!xpSchema()){optPaint(o,`${optScopeLine(o)}<p class="sub">${i18n("Консоль читает шаблон домена…")}</p>`);return}
  const off=d.online===false,c=xpCur(d),doms=optShownDomains();
  const pick=doms.length>1?`<label class="xp-dom"><span>${i18n("Шаблон домена")}</span><select ${xpBusy?"disabled":""} ${onEv("change",["xpDomSet",onEv.value])}>${doms.map(x=>`<option value="${escHtml(x.id)}" ${x.id===d.id?"selected":""}>${escHtml(locName(x))}${x.online===false?` — ${i18n("нет связи")}`:""}${xpDrafts.get(x.id)&&xpDiff(x).length?` — ${i18n("есть правки")}`:""}</option>`).join("")}</select></label>`:"";
  const where=off?`<div class="op-where op-where-off">${lu("unplug")}<span>${i18n("Нет связи с доменом")} «${escHtml(locName(d))}». ${i18n("Консоль показывает последние известные значения на")} ${OPT_OBSERVED}. ${i18n("Изменить их можно, когда связь вернётся.")}</span></div>`
    :`<div class="op-where">${lu("server")}<span>${i18n("Шаблон действует на все выгрузки PDF домена")} «${escHtml(locName(d))}». ${i18n("Каждый домен хранит свой шаблон.")}</span></div>`;
  const prev=`<div class="card xp-prev"><div class="ch">${i18n("Образец страницы")}<span class="xp-tipic" tabindex="0" data-tip="${i18n("Тянуть блок — перенос, тянуть уголок — размер. Стрелки двигают выбранный блок на 1 %, Shift + стрелки — на 5 %, Alt + стрелки меняют размер.")}" aria-label="${i18n("Как двигать блоки")}">${lu("info",14)}</span><button type="button" class="btn s xp-zoom-btn" ${onEv("click",["xpZoomOpen"])}>${lu("maximize-2",14)}${i18n("Увеличить")}</button></div><div class="cb">
      <div class="xp-stage">${xpSheetHtml(d,c,off)}</div>${off?"":xpPosHtml(d,c,off)}</div></div>`;
  const body=`<div class="xp-top">${pick}</div>${where}<div class="xp-wrap"><div class="xp-form">${xpFormHtml(d,c,off)}</div>${prev}</div>`;
  const grp=OPT_GROUPS.find(g=>g.id===o.g);
  // Перерисовка заменяет поля: фокус остаётся на том же поле (id с приставкой xp- или xz-) и на том же блоке образца
  const ae=document.activeElement,fid=ae&&/^x[pz]-/.test(ae.id||"")?ae.id:null,fb=ae?.dataset?.xpB?[!!ae.closest("#xpZoom"),ae.dataset.xpB]:null;
  const sc=document.querySelector("#main .op-page"),top=sc?.scrollTop||0;
  paintMain(mainHd("Опции",`<span class="hd-ic">${lu(o.i)}</span>${o.n}`,`${i18n(grp.n)} · ${i18n(grp.sub)}`)+`<div class="sc op-page xp-page">${body}</div>`+xpFootHtml(d,off));
  const sc2=document.querySelector("#main .op-page");if(sc2&&top)sc2.scrollTop=top;
  xpZoomPaint(d,c,off);
  xpImgWatch(document.getElementById("main"));xpImgWatch(document.getElementById("xpZoom"));
  const back=fid?document.getElementById(fid):fb?(fb[0]?document.getElementById("xpZoom"):document.getElementById("main"))?.querySelector(`[data-xp-b="${fb[1]}"]`):null;
  if(back&&back!==document.activeElement&&!back.disabled)back.focus({preventScroll:true});
  flashSetting();
}

function card(title,b,x=""){return `<div class="card"><div class="ch">${i18n(title)}${x}</div><div class="cb">${b}</div></div>`}
function bdg(n){
  // Домен / сервер — только сигнал
  if(isSignalOnly(n)){
    const ok=n.online!==false;
    return `<span class="bd ${ok?"":"off"}">${ok?i18n("Есть сигнал"):infraNoSignalLabel(n)}</span>`;
  }
  // Правило 2 версии профиля: поля enabled нет в версии сервера — бейдж без «Включён» и «Выключен», только сигнал
  const enOff=nodeFieldOff(n,"enabled"),st=nodeStatus(enOff?Object.assign({},n,{enabled:true}):n),bits=[];
  if(st.ruleOff)bits.push(i18n("Отключено по правилу"));
  else if(!enOff)bits.push(st.on?i18n("Включён"):i18n("Выключен"));
  if(st.nosignal)bits.push(i18n("нет сигнала")+(devErr(n)?": "+i18n(DEV_ERR[devErr(n)].s):""));
  else if(st.on)bits.push(i18n("есть сигнал"));
  if(st.license)bits.push(i18n("лицензия превышена"));
  if(enOff&&bits[0])bits[0]=bits[0].charAt(0).toUpperCase()+bits[0].slice(1);
  const bad=st.off||st.nosignal||st.license;
  return `<span class="bd ${bad?"off":""}">${bits.join(" · ")}</span>`;
}
function togglePropsIpsOpen(id,e){
  e.stopPropagation();
  if(propsIpsOpen.has(id))propsIpsOpen.delete(id);else propsIpsOpen.add(id);
  gear();
}
function ipsrvObjTreeHtml(root){
  function row(node,depth,isRoot){
    const ch=(node.devices||[]).filter(d=>!handOf(d,"det")&&!handOf(d,"storage"));
    const hasKids=ch.length>0;
    const expanded=depth===0||propsIpsOpen.has(node.id);
    const pad=8+depth*14;
    const chev=hasKids?`<span class="tw" ${onEv("click",["togglePropsIpsOpen",`${node.id}`,onEv.event])}>${expanded?TW_OPEN:TW_SHUT}</span>`:`<span class="tw"></span>`;
    const idCell=(isRoot||handCam(node))?escHtml(deviceIdentifierValue(node)||"—"):"";
    let h=`<div class="ipsrv-or ${sel===node.id?"on":""}" style="padding-left:${pad}px" ${onEv("click",["pick",`${node.id}`])}>${chev}${ic(node.type)}<span class="ipsrv-or-nm">${displayNameHtml(node,"")}</span><span class="ipsrv-or-id">${idCell}</span></div>`;
    if(hasKids&&expanded)h+=ch.map(c=>row(c,depth+1,false)).join("");
    return h;
  }
  if(!root)return"<p class='sub'>Нет объектов</p>";
  return`<div class="ipsrv-otree"><div class="ipsrv-otree-h"><span>Объект</span><span>ID</span></div>${row(root,0,true)}</div>`;
}

function vis(n,q){
  if(handOf(n,"det")&&slice!=="det")return false;
  const key=slice+"|"+group()+"|"+filtKey()+"|"+q+"|"+n.id;if(searchMatchCache.has(key))return searchMatchCache.get(key);
  const hit=selfInView(n)&&matchesSearch(n,q)||kids(n).some(k=>vis(k,q));
  searchMatchCache.set(key,hit);return hit;
}
function toggleDom(id,e){e.stopPropagation();if(open.has(id))open.delete(id);else open.add(id);renderTree()}
function toggleNode(id,e){e.stopPropagation();if(open.has(id))open.delete(id);else open.add(id);renderTree()}
function toggleSrv(id,e){e.stopPropagation();if(open.has(id))open.delete(id);else open.add(id);renderTree()}
function treeToggleId(id){
  if(open.has(id))open.delete(id);else open.add(id);
  if(id===FAV_NODE)renderFavs();else renderTree();
}
function treeChevron(id,kind,hasKids,op){
  if(!hasKids)return`<span class="tw"></span>`;
  const fn={dom:"toggleDom",srv:"toggleSrv",node:"toggleNode"}[kind]||"toggleNode";
  return`<span class="tw" ${onEv("click",[fn,id,onEv.event])}>${op?TW_OPEN:TW_SHUT}</span>`;
}
// Ходить по дереву с клавиатуры: ↓↑ — соседняя строка, → — раскрыть или войти
// внутрь, ← — свернуть или выйти к родителю. Строки берём из разметки, а не из
// модели: в дереве есть псевдоузлы (найденные, GPU, «без записи»), и порядок на
// экране знает только она.
function treeRowsEls(){return[...document.querySelectorAll("#tree .n[data-pick]")].filter(el=>!el.classList.contains("n-add"))}
function rowLevel(el){return parseFloat(el?.style.getPropertyValue("--l"))||0}
function treeRowIndex(rows){
  let i=rows.findIndex(el=>el.dataset.pick===String(sel)&&sameCtx(el.dataset.ctx));
  return i<0?rows.findIndex(el=>el.dataset.pick===String(sel)):i;
}
function treePickEl(el){if(el)pick(el.dataset.pick,{ctx:el.dataset.ctx})}
function treeKeyNav(key){
  const rows=treeRowsEls();if(!rows.length)return;
  const i=treeRowIndex(rows);
  if(key==="ArrowDown"||key==="ArrowUp"){
    if(i<0){treePickEl(rows[0]);return}
    const j=i+(key==="ArrowDown"?1:-1);
    if(j>=0&&j<rows.length)treePickEl(rows[j]);
    return;
  }
  const row=rows[i];if(!row)return;
  const tid=row.dataset.tid;
  if(key==="ArrowRight"){
    if(tid&&!open.has(tid)){treeToggleId(tid);return}
    treePickEl(rows[i+1]);
    return;
  }
  if(tid&&open.has(tid)){treeToggleId(tid);return}
  // ← у свёрнутой строки — к родителю: им считаем ближайшую строку выше с
  // меньшим уровнем, по тем же причинам, по которым порядок берём с экрана.
  const lv=rowLevel(row);
  for(let j=i-1;j>=0;j--){
    if(rowLevel(rows[j])<lv){treePickEl(rows[j]);return}
  }
}
function treeExpandMeta(id,kind,hasKids){return hasKids?` data-tid="${id}" data-tkind="${kind}"`:""}
function treeDblToggle(id,kind,e){
  e.stopPropagation();
  ({dom:toggleDom,srv:toggleSrv,node:toggleNode}[kind]||toggleNode)(id,e);
}
function bindTreeDbl(){
  const treeEl=document.getElementById("tree");
  if(!treeEl||treeEl._dblBound)return;
  treeEl._dblBound=true;
  treeActsBind(treeEl);
  let treePickTimer=null;
  treeEl.addEventListener("mousedown",e=>{
    if(e.button!==0)return;   // правая кнопка не меняет выбор: только показывает меню
    if(!(e.shiftKey||e.ctrlKey||e.metaKey))return;
    if(e.target.closest(".tw"))return;
    if(e.target.closest(".n-add"))return;
    if(e.target.closest(".nm-inp"))return;
    const row=e.target.closest(".n[data-pick]");
    if(!row)return;
    const id=row.dataset.pick,f=find(id);
    if(!f||!selRowPick(f.n))return;
    e.preventDefault();
    clearTimeout(treePickTimer);treePickTimer=null;
    pick(id,{range:e.shiftKey,additive:!e.shiftKey&&(e.ctrlKey||e.metaKey),ctx:row.dataset.ctx});
  });
  treeEl.addEventListener("click",e=>{
    if(e.target.closest(".tw"))return;
    if(e.target.closest(".n-add"))return;
    if(e.target.closest(".nm-inp"))return;
    if(e.shiftKey||e.ctrlKey||e.metaKey)return;
    // Строка вида детекторов: сама объектом не является, её галочка отмечает детекторы вида.
    const kr=e.target.closest(".n[data-detk]");
    if(kr){const k=kr.dataset.detk==="*"?null:kr.dataset.detk;if(selMode||e.target.closest(".n-chk"))detKindChk(k);else detKindPick(k);return}
    const row=e.target.closest(".n[data-pick]");
    if(!row)return;
    const id=row.dataset.pick,ctx=row.dataset.ctx;
    clearTimeout(treePickTimer);treePickTimer=null;
    // Галочка — всегда выбор; в режиме выбора и вся строка работает как галочка,
    // раскрытие остаётся на стрелке.
    // Очередь зон: несохранённую зону молча не теряем, галочка сначала спросит, а строка идёт через pick
    if(e.target.closest(".n-chk")){e.stopPropagation();if(dz)dzAsk(()=>{dzSet(null);zoneDrawSet(null);selChkClick(id,ctx)});else selChkClick(id,ctx);return}
    if(selMode&&app==="hw"&&!dz){
      const f=find(id);
      if(f&&(canMultiPick(f.n)||selDescendants(f.n).length)){selChkClick(id,ctx);return}
    }
    // Выбор — сразу: ожидание второго клика делало отклик вязким на ровном
    // месте. Повторный клик по уже выбранной строке раскрывает её.
    // В срезе «Хранилища» сворачивает только стрелка, а повторный клик не сбрасывает вкладку и правки.
    if(slice==="arch"&&sel===id&&sameCtx(ctx)&&archTbl.kind!=="net")return;
    if(slice!=="arch"&&sel===id&&sameCtx(ctx)&&row.dataset.tid)treeToggleId(row.dataset.tid);
    else pick(id,{ctx});
  });
  treeEl.addEventListener("dblclick",e=>{
    if(e.target.closest(".tw"))return;
    if(e.target.closest(".n-add"))return;
    if(e.target.closest(".nm-inp"))return;
    const row=e.target.closest(".n[data-pick]");
    if(!row||row.classList.contains("n-add"))return;
    // Второй клик уже раскрыл строку (обработчик click выше); здесь остаётся
    // только погасить выделение текста, которое делает двойной клик.
    e.preventDefault();
  });
}
function addTreeLabel(n){
  if(!n||handOf(n,"domain")||n.type==="unalloc")return i18n("Добавить серверы");
  if(handOf(n,"server"))return i18n("Добавить службу");
  if(handOf(n,"folder"))return slice==="acfa"?i18n("Добавить ACFA"):i18n("Добавить устройства");
  if(slice==="acfa"||handOf(n,"acfa")||ACFA_NODE_IDS.has(n.id))return i18n("Добавить ACFA");
  if(isSvc(n))return i18n("Добавить службу");
  return i18n("Добавить устройства");
}
function canInspectorAdd(n){
  if(!n||n.type==="unalloc"||handOf(n,"det"))return false;
  if(handOf(n,"domain"))return needsMet(DOMAIN_TAB_NEEDS.srvs);
  if(handOf(n,"server"))return !isUnallocated(n.id);
  // У папки, архива и панели найденных заведение разложено на отдельные
  // кнопки рядом — общий «Добавить устройство» там больше не нужен.
  if(handOf(n,"folder")||n.type==="archive"||n.type==="vol"||n.type==="found"||n.type==="founddev")return false;
  return app==="hw";
}
// Завести устройство — такое же действие объекта, как «＋ Службу», и место ему
// там же: в шапке, а не в подвале таблицы. Кнопки стоят на всех закладках
// объекта, а не только на списке устройств: закладка выбрана для чтения, а
// добавить может понадобиться с любой из них.
function lanHost(n){
  if(!n)return false;
  if(handOf(n,"folder")||n.type==="archive"||handOf(n,"domain"))return true;
  return handOf(n,"server")&&!isUnallocated(n.id);
}
function detDeleteBtn(n){
  const cam=handOf(n,"det")?find(n.id)?.p:null;
  return cam?`<button type="button" class="btn s danger" ${onEv("click",["deleteDetector",`${cam.id}`,`${n.id}`])}>${i18n("Удалить")}…</button>`:"";
}
// «Ещё ▾» в шапке карточки — то же меню, что по правой кнопке на строке
// дерева: видимый вход для тех, кто про правую кнопку не знает.
function cardMoreBtn(n){
  if(app!=="hw"||!canTreeCtx(n))return"";
  return`<button type="button" class="btn s" aria-haspopup="menu" ${onEv("click",["cardMore",onEv.event,`${n.id}`])}>${i18n("Ещё")}${CHEV_BTN}</button>`;
}
function cardMore(e,id){
  e.stopPropagation();
  const f=find(id),btn=e.currentTarget;if(!f)return;
  openTreeCtx(f.n,{x:0,y:0});
  const menu=document.getElementById("tctx");if(!menu)return;
  const r=btn.getBoundingClientRect(),mw=menu.offsetWidth,mh=menu.offsetHeight;
  menu.style.left=Math.max(8,Math.min(Math.round(r.right-mw),innerWidth-mw-8))+"px";
  menu.style.top=Math.round(r.bottom+4+mh>innerHeight-8?Math.max(8,r.top-mh-4):r.bottom+4)+"px";
}
function favCardBtn(n){
  if(!canFav(n))return"";
  const on=isFav(n.id);
  const lb=on?i18n("В избранном"):i18n("В избранное");
  return`<button type="button" class="btn s fav-btn fav-only${on?" on":""}" data-tip="${lb}" aria-label="${lb}" aria-pressed="${on}" ${onEv("click",["toggleFav",n.id,selCtx?String(selCtx):null])}>${on?STAR_ON:STAR_OFF}</button>`;
}
// Во весь экран — чтобы длинная форма или таблица не жались в остаток окна.
// Та же кнопка возвращает обратно, и Escape тоже.
let mainFull=false;
function fullCardBtn(){
  const lb=mainFull?i18n("Свернуть панель"):i18n("Развернуть панель на весь экран");
  return`<button type="button" class="btn s full-btn${mainFull?" on":""}" data-tip="${lb} (Esc)" aria-label="${lb}" aria-pressed="${mainFull}" ${onEv("click",["toggleMainFull"])}>${lu(mainFull?"minimize-2":"maximize-2",13)}</button>`;
}
function setMainFull(v){
  v=!!v;if(mainFull===v)return;
  if(v)closeDomainPop();
  mainFull=v;
  document.getElementById("ws")?.classList.toggle("full",mainFull);
  paint();
}
function toggleMainFull(){setMainFull(!mainFull)}
function inspectorAddBtn(n){
  if(isSchemaNode(n))return schemaAddBtn(n);
  if(!canInspectorAdd(n))return"";
  const lb=handOf(n,"server")?i18n("Службу"):addTreeLabel(n);
  const act=handOf(n,"domain")?"openW('server')":((handOf(n,"server")||isSvc(n))?"openW('svc')":"openW()");
  return`<button class="btn s" ${onEv("click",act)}>${lu("plus")}${lb}</button>`;
}
function canWizardAdd(n){return n&&(handOf(n,"domain")||handOf(n,"server"))}
function canTreeCtx(n){
  if(!n)return false;
  if(handOf(n,"det"))return true;
  if(handOf(n,"domain")||handOf(n,"server")||n.type==="unalloc"||handOf(n,"folder")||n.type==="archive"||n.type==="vol")return true;
  return inTreeView(n);
}
// Объект вида дерева: вид tview или служба (email, SMS, агент экспорта) в срезе, который её показывает («Все», «Серверы»).
// Щелчок в дереве tview не меняет (меняет только openNode), поэтому служба в срезе сверяется по срезу
function inTreeView(n){const k=treeKind(n);return k===tview||(k==="sys"&&inSlice(n))}
function canTreeCtxAdd(n){
  if(handOf(n,"domain"))return true;
  if(handOf(n,"folder"))return true;
  if(handOf(n,"server"))return !isUnallocated(n.id);
  return false;
}
function canTreeCtxDelete(n){
  if(!n)return false;
  if(n.type==="archive"||n.type==="vol")return false;   // у хранилища и тома своё удаление
  if(!canDeleteNode(n))return false;
  if(isSchemaNode(n))return true;
  if(handOf(n,"ipsrv")||handCam(n)||handOf(n,"acfa")||isUnitNode(n))return true;
  return isSvc(n);
}
// Папка хранит ссылки: очистка папки не удаляет сами объекты
function clearFolder(folderId){
  closeTreeCtx();
  const f=folderById(folderId);if(!f)return;
  const count=(f.items||[]).length;
  if(!count){toast(i18n("Папка пуста"));return}
  if(busyRefuse(folderId))return;
  askConfirm("Убрать все объекты из папки?",`${i18n("Консоль уберёт из папки объекты:")} ${count}.`,i18n("Устройства останутся в системе."),i18n("Убрать"),()=>{
    folderClear(f).then(r=>{
      hwApplyFolder(r);
      treeMatchCache.clear();searchMatchCache.clear();
      selSet(folderId);tabSet("gen");setD(false);
      toast(i18n("Папка очищена"));paint();
    }).catch(e=>toast(problemText(e)));
  },{typeCount:count});
}
// Новая папка — объект вида folder (POST /units): вложенная — под родительской папкой, верхняя — в домене. Итог — запись, как
// ответ POST /folders базы ({id, name, domainId, parentId, version})
function folderCreate(name,parent,did){
  return unitsCreate([Object.assign({kind:kindToCreate("folder",parent?nodeKind(parent):null),name,properties:{}},parent?{parentId:parent.id}:{domainId:did})]).then(([u])=>unitRec(u));
}
function folderAdded(r,parent,did){
  hwVer.set(r.id,r.version);
  const f=folderById(r.id)||folderNode(r);
  if(!folderById(r.id)){if(parent)parent.folders.push(f);else folders.push(f);hwIdxDrop()}
  open.add(parent?parent.id:did);
  treeMatchCache.clear();searchMatchCache.clear();
  return f;
}
function addSubfolder(parentId,domainId){
  closeTreeCtx();
  const parent=parentId?folderById(parentId):null;
  const did=parent?folderDomain(parent.id):(domainId||domains[0].id);
  folderCreate(i18n("Новая папка"),parent,did).then(r=>{
    const f=folderAdded(r,parent,did);
    selSet(f.id);selFolderSet(f.id);tabSet("gen");setD(false);expandTo(f.id);
    treeRenameIdSet(f.id);treeRenameFieldSet("name");treeRenameDraftSet(null);
    paint();
  }).catch(e=>toast(problemText(e)));
}
function deleteFolder(id){
  closeTreeCtx();
  const f=folderById(id);if(!f)return;
  if(pendingDelHas(id)){toast("Консоль удалит папку после отсчёта. Чтобы отменить, нажать «Отменить» в уведомлении");return}
  if(busyRefuse(id))return;
  const cnt=folderDeviceIds(f).size;
  askConfirm("Удалить папку?",`${i18n("Будет удалена папка")} «${escHtml(f.name)}».`,
    (cnt?`${i18n("Устройства останутся в системе")} (${cnt}). `:"")+draftDelSentence([id])+i18n("После подтверждения консоль покажет отсчёт и кнопку «Отменить»."),i18n("Удалить"),()=>scheduleDelete([id],{label:`${i18n("Папка")} «${f.name}»`,commit:()=>{
    // Родитель — до запроса: событие об удалении может прийти раньше ответа и убрать папку из кэша
    const parent=folderParent(id);
    API.del(`/units/${id}`,hwVer.get(id)).then(()=>{
    hwRemoveFolder(id);
    selSet((parent||folders[0])?.id||sel);tabSet("gen");setD(false);
    toast(i18n("Папка удалена"));paint();
    }).catch(e=>toast(problemText(e)));
  }}),{typeCount:1});
}
// Одиночное удаление идёт той же дорогой, что и групповое: подтверждение с
// последствиями, потом отсчёт в тосте с «Отменить».
function deleteTreeNode(id){
  closeTreeCtx();
  const f=find(id);if(!f||!canTreeCtxDelete(f.n))return;
  if(pendingDelHas(id)){toast("Консоль удалит объект после отсчёта. Чтобы отменить, нажать «Отменить» в уведомлении");return}
  if(busyRefuse(id))return;
  if(bulkBusyGuard())return;
  const back=f.p?f.p.id:(foldersOfDevice(id)[0]?.id||selFolder||folders[0]?.id);
  confirmDeleteNodes([id],back);
}
// deleteSelected — см. блок «Групповые операции» ниже.
function refreshUnalloc(domainId){
  closeTreeCtx();
  // «Обновить» — перечитать серверы: кто появился в сети домена, кто пропал
  unitsAll({implements:"vms.server/1"}).then(list=>{
    list.map(unitRec).forEach(hwApplyServer);
    resetUnallocDisplay(domainId);
    const ua=unallocId(domainId);
    selSet(ua);tabSet("gen");setD(false);
    treeMatchCache.clear();searchMatchCache.clear();
    toast("Список серверов обновлён");paint();
  }).catch(e=>toast(problemText(e)));
}
function tctxSep(){return`<div class="tctx-sep" role="separator"></div>`}
function tctxStarIcon(){return`<span class="tctx-ic tctx-star" aria-hidden="true">${STAR_ON}</span>`}
function tctxPlusIcon(){return`<span class="tctx-ic tctx-plus" aria-hidden="true">${lu("plus")}</span>`}
function tctxFolderIcon(){return`<span class="tctx-ic" aria-hidden="true">${lu("folder",14)}</span>`}
function tctxSearchIcon(){return`<span class="tctx-ic tctx-search" aria-hidden="true">${lu("search")}</span>`}
function tctxNewTabIcon(){return`<span class="tctx-ic tctx-newtab" aria-hidden="true">${lu("square-arrow-out-up-right")}</span>`}
function tctxItem(label,action,icon,disabled,cls,tip){
  const ic=icon||`<span class="tctx-ic"></span>`,c=cls?` class="${cls}"`:"";
  if(disabled)return `<button type="button" role="menuitem"${c} disabled${tip?` data-tip="${escHtml(tip)}"`:""}>${ic}<span class="tctx-lbl">${label}</span></button>`;
  return `<button type="button" role="menuitem"${c} ${onEv("click",action)}>${ic}<span class="tctx-lbl">${label}</span></button>`;
}
// Опасное действие: красное, всегда последней группой меню.
function tctxDanger(label,action,disabled){return tctxItem(label,action,null,disabled,"tctx-danger")}
function ctxRename(id,field){
  closeTreeCtx();
  if(delRefuse(id))return;
  resetTreeSel(id);
  treeRenameIdSet(id);treeRenameFieldSet(field==="short"?"short":"name");treeRenameDraftSet(null);if(sel!==id)tabSet(tabOpen(find(id)?.n));selSet(id);setD(false);expandTo(id);renderTree();gear();
}
// Почему объект нельзя переименовать (запрос 111532Z, п. 1): Unit.writable объекта — есть ли там name (для короткого
// имени — short); без writable — возможность вида rename и операция patchUnit (запрос 195811Z). "" — можно
function renameWhy(n,field){
  if(!n)return"";
  if(!can("patchUnit"))return"Сервер не принимает изменения объектов";
  const f=field==="short"?"short":"name",w=n.writableFields||unitAbsentMeta.get(n.id)?.writable;
  if(Array.isArray(w))return w.includes(f)?"":f==="short"?"Сервер не меняет короткое имя этого объекта":"Сервер не меняет имя этого объекта";
  const k=nodeKind(n);
  return KINDS.has(k)&&!kindCan(k,"rename")?"Сервер не меняет имена объектов этого вида":"";
}
function canRenameShort(n){
  return n&&!handOf(n,"domain")&&!handOf(n,"server")&&n.type!=="unalloc"&&!handOf(n,"det")&&!handOf(n,"folder")&&inTreeView(n);
}
// Правая кнопка по строке: метка data-rc, обработчик один — у #tree (data-on-contextmenu → treeRowCtx), а не onEv в каждой
// строке. Порядок тот же: перехват onEv на документе доходит до #tree сразу за строкой, раньше rcOnContext
function treeCtxAttr(id){return" data-rc"}
function treeRowCtx(e){
  const row=e.target?.closest?.("#tree>.n[data-rc]");
  if(row)treeCtx(e,row.dataset.pick,row);
}
function openTreeCtx(n,xy){
  const menu=document.getElementById("tctx");if(!menu)return;
  const multi=treeSel.size>1&&treeSel.has(n.id);
  const groups=[];
  const sliceItems=!multi&&rcSliceItems(n);
  if(sliceItems)groups.push(...sliceItems);
  else if(multi){
    const k=bulkSelNodes().length;
    groups.push([
      tctxItem(`${i18n("Изменить выбранные")} (${k})`,`closeTreeCtx();tabFirst()`,`<span class="tctx-ic">${SEL_IC}</span>`),
      tctxItem(`${i18n("Включить")} (${k})`,`closeTreeCtx();bulkQuick('on')`),
      tctxItem(`${i18n("Выключить")} (${k})`,`closeTreeCtx();bulkQuick('off')`)]);
    // Папка сразу у всех отмеченных строк
    const fids=bulkSelNodes().filter(canFolderPick).map(x=>x.id);
    const fgrp=fids.length&&tfFolders(fids).length?[
      tctxItem(`${i18n("Переместить в папку…")} (${fids.length})`,["tfOpen",onEv.el,fids,"move"],tctxFolderIcon()),
      tctxItem(`${i18n("Добавить в папку…")} (${fids.length})`,["tfOpen",onEv.el,fids,"add"],tctxFolderIcon())]:[];
    groups.push([
      ...fgrp,
      tctxItem(`${i18n("В избранное")} (${k})`,`favSelected()`,tctxStarIcon()),
      tctxItem(i18n("Экспорт выборки в CSV"),`closeTreeCtx();bulkExportCsv()`),
      tctxItem(i18n("Снять выделение"),`closeTreeCtx();clearTreeSel()`)]);
    if(can("deleteObjects"))groups.push([tctxDanger(`${i18n("Удалить")}… (${k})`,`deleteSelected()`)]);
  }else{
    // Правый клик не переходит к объекту: карточка на экране остаётся. Действия, которым нужен
    // объект на экране, сначала открывают его — act().
    const id=n.id,act=(fn,...args)=>["ctxThen",id,fn,...args];
    groups.push(rcGoItems(id));

    // Строка дерева раскрывается по своему ключу: его знает строка, а не объект
    const treeId=document.querySelector(`#tree .n[data-pick="${id}"][data-tid]`)?.dataset.tid;
    if(treeId)groups.push([tctxItem(i18n("Свернуть всё внутри"),["treeCollapseBelow",treeId])]);

    const add=[];
    if(n.type==="unalloc"){
      const k=unallocAddable(n.domainId).length;
      if(k){const why=srvLicWhy(n.domainId,unallocAddable(n.domainId));add.push(tctxItem(`${i18n("Добавить все в домен")} (${k})`,act("addAllUnalloc",n.domainId),tctxPlusIcon(),!!why,"",why))}
      add.push(srvAddItem(n.domainId,act("openAddServers",n.domainId)));
    }else if(n.type==="archive"){
      add.push(tctxItem(i18n("Добавить устройства…"),act("planOpen"),tctxPlusIcon()));
      if(canCreateKind("volume"))add.push(tctxItem(i18n("Добавить том"),act("addVolume",id),tctxPlusIcon()));
      if(canCreateKind("archive"))add.push(tctxItem(i18n("Создать хранилище…"),act("addArchive",id),tctxPlusIcon()));
    }else if(handOf(n,"domain")){
      if(needsMet(DOMAIN_TAB_NEEDS.cams))add.push(tctxItem(i18n("Добавить устройства…"),act("planOpen"),tctxPlusIcon()));
      if(needsMet(DOMAIN_TAB_NEEDS.srvs))add.push(srvAddItem(id,act("openAddServers",id)));
      if(canCreateKind("folder"))add.push(tctxItem(i18n("Создать папку"),act("addSubfolder",null,id),tctxPlusIcon()));
      if(canCreateKind("archive"))add.push(tctxItem(i18n("Создать хранилище…"),act("addArchive",id),tctxPlusIcon()));
    }else if(handOf(n,"server")&&!isUnallocated(id)){
      add.push(tctxItem(i18n("Добавить устройства…"),act("planOpen"),tctxPlusIcon()));
      if(WIZ.svc)add.push(tctxItem(addTreeLabel(n),act("openW","svc"),tctxPlusIcon()));
      if(canCreateKind("archive"))add.push(tctxItem(i18n("Создать хранилище…"),act("addArchive",id),tctxPlusIcon()));
    }else if(handOf(n,"folder")){
      if(needsMet(DOMAIN_TAB_NEEDS.cams))add.push(tctxItem(i18n("Добавить устройства…"),act("planOpen"),tctxPlusIcon()));
      if(canCreateKind("folder"))add.push(tctxItem(i18n("Создать подпапку"),act("addSubfolder",id),tctxPlusIcon()));
      // Папку с подпапками — в другую папку или в корень домена
      if(canFolderMove(n))add.push(tctxItem(i18n("Переместить папку…"),["tfFoldOpen",onEv.el,`${id}`],tctxFolderIcon()));
    }else if(canTreeCtxAdd(n))add.push(tctxItem(addTreeLabel(n),act("openW"),tctxPlusIcon()));
    if(WIZ.acfa&&typeIn(n,["acfa","acfa_lock","camera","ipsrv"]))add.push(tctxItem(i18n("Добавить единицу СКУД"),act("openW","unit"),tctxPlusIcon()));
    // Пункты экрана камеры — только у узла ручного экрана: камера без vms.camera/1 — форма по схеме
    if(n.type==="camera"&&!isSchemaNode(n))add.push(tctxItem(i18n("Добавить детекторы…"),["rcRun","detCreateOpen",id],tctxPlusIcon()));
    groups.push(add);

    const edit=[];
    // Вырезать и вставить — тот же перенос, что пункты «Переместить…», клавишами Ctrl+X и Ctrl+V
    if(canFolderPick(n)||canFolderMove(n))edit.push(tctxItem(`${i18n("Вырезать")}<span class="tctx-key">Ctrl+X</span>`,["ctxCut",`${id}`],`<span class="tctx-ic">${lu("scissors",14)}</span>`));
    {const pw=cutBuf?pasteWhy(id):null;if(cutBuf)edit.push(tctxItem(tctxWhy(`${i18n("Вставить сюда")}<span class="tctx-key">Ctrl+V</span>`,pw),["ctxPaste",`${id}`],`<span class="tctx-ic">${lu("clipboard-list",14)}</span>`,!!pw))}
    // Папка объекта — из меню строки, а не только из карточки
    if(canFolderPick(n)){
      edit.push(tctxItem(i18n("Переместить в папку…"),["tfOpen",onEv.el,`${id}`,"move"],tctxFolderIcon()));
      edit.push(tctxItem(i18n("Добавить в папку…"),["tfOpen",onEv.el,`${id}`,"add"],tctxFolderIcon()));
    }
    if(mvCan(n))edit.push(tctxItem(i18n("Перенести к камере…"),["mvOpen",onEv.el,`${id}`],`<span class="tctx-ic">${lu("move",14)}</span>`));
    if(handOf(n,"server")&&isUnallocated(id)){
      const did=unallocDomainOf(id);
      if(did)edit.push(tctxItem(i18n("Добавить в домен"),act("addToDomain",id,did)));
    }else if(n.type!=="unalloc"){
      const canRename=handOf(n,"domain")||handOf(n,"server")||handOf(n,"folder")||n.type==="archive"||(!handOf(n,"det")&&inTreeView(n));
      // Недоступный пункт называет причину: writable объекта, возможность вида rename, операция patchUnit (запрос 111532Z, п. 1)
      if(canRename){const why=renameWhy(n,"name");edit.push(tctxItem(tctxWhy(i18n("Переименовать"),why),act("ctxRename",id),"",!!why))}
      if(canRenameShort(n)){const why=renameWhy(n,"short");edit.push(tctxItem(tctxWhy(i18n("Изменить короткое имя"),why),act("ctxRename",id,"short"),"",!!why))}
    }
    if(n.type==="camera"&&!isSchemaNode(n))edit.push(tctxItem(i18n("Применить настройки к другим…"),act("openCopyDialog",id),`<span class="tctx-ic">${SEL_IC}</span>`));
    {const fa=formAllCtxItem(n,act);if(fa)edit.push(fa)}
    // Сброс к умолчаниям модели и загрузка настроек с устройства (Axxon One: Reset). Недоступный пункт называет причину
    cardFn(n,"acts.ctx")?.(n,act,edit);
    if(rulePresetFor(n))edit.push(tctxItem(i18n(handOf(n,"relay")?"Создать правило с этим реле…":"Создать правило по событию…"),act("ruleFromDevice",id)));
    if(canFav(n))edit.push(tctxItem(isFav(id)?i18n("Убрать из избранного"):i18n("В избранное"),["toggleFav",id,sel===id&&selCtx?selCtx:null],tctxStarIcon()));
    if(n.type==="unalloc")edit.push(tctxItem(i18n("Обновить"),act("refreshUnalloc",n.domainId)));
    groups.push(edit);

    const del=[];
    if(handOf(n,"server")&&!isUnallocated(id)&&domainOf(id))del.push(tctxDanger(i18n("Исключить из домена"),act("excludeFromDomain",id)));
    if(handOf(n,"folder")){
      del.push(tctxDanger(i18n("Убрать все объекты"),act("clearFolder",id)));
      if(canDeleteKind("folder"))del.push(tctxDanger(i18n("Удалить папку"),act("deleteFolder",id)));
    }
    if(n.type==="archive"&&canDeleteKind("archive"))del.push(tctxDanger(i18n("Удалить хранилище"),act("deleteArchive",id)));
    if(n.type==="vol"&&canDeleteKind("volume")){
      const vw=volDelWhy(volById(id));
      del.push(tctxDanger(tctxWhy(i18n("Удалить том"),vw),act("deleteVolume",id),!!vw));
    }
    if(handOf(n,"domain")&&canDeleteKind("domain"))del.push(tctxDanger(i18n("Удалить домен"),act("deleteDomain",id),!canDeleteDomain()));
    if(canTreeCtxDelete(n))del.push(tctxDanger(i18n("Удалить"),act("deleteTreeNode",id)));
    groups.push(del);
  }
  rcShow(groups.filter(g=>g.length).map(g=>g.join("")).join(tctxSep()),xy);
}
function rcGoItems(id){
  return[...(sel===id?[]:[tctxItem(i18n("Открыть"),["rcOpenNode",id],null,false,"tctx-default")]),
    tctxItem(i18n("Открыть в новой вкладке"),`ctxOpenNewTab('${id}')`,tctxNewTabIcon())];
}
// В срезе показаны только его объекты: контейнер в «Детекторах» и «Хранилищах» предлагает только их.
function rcSliceItems(n){
  const id=n.id;
  // «Все параметры» — общая форма вида, как в меню openTreeCtx: в каждом коротком меню среза, где у объекта она есть
  const fa=formAllCtxItem(n,(fn,...args)=>["ctxThen",id,fn,...args]),faG=fa?[fa]:[];
  if(handOf(n,"det")){
    const cam=find(id)?.p;
    // Создать поддетектор — первым пунктом после «Открыть»: в дереве нет постоянной строки «Создать…»
    return[rcGoItems(id),
      [...(dwHasSubs(n)?[tctxItem(i18n("Создать поддетектор…"),["rcRun","dwSubCreate",id],tctxPlusIcon())]:[]),
       ...(rulePresetFor(n)?[tctxItem(i18n("Создать правило по событию…"),["rcRun","ruleFromDevice",id])]:[]),
       ...faG],
      canFav(n)?[tctxItem(isFav(id)?i18n("Убрать из избранного"):i18n("В избранное"),["toggleFav",id,sel===id&&selCtx?selCtx:null],tctxStarIcon())]:[],
      cam?[tctxDanger(`${i18n("Удалить")}…`,["rcRun","deleteDetector",cam.id,id])]:[]];
  }
  if(slice==="det"&&handCam(n))return[rcGoItems(id),[tctxItem(i18n("Добавить детекторы…"),["rcRun","detCreateOpen",id],tctxPlusIcon())],faG];
  if(slice==="det"&&typeIn(n,["domain","server","folder","nofolder","unalloc"]))
    return[rcGoItems(id),[tctxItem(i18n("Добавить детекторы…"),["rcRun","detCreateOpen"],tctxPlusIcon())].concat(WIZ.detsrv&&handOf(n,"server")?[tctxItem(i18n("Добавить на сервер…"),["rcRun","detSrvAdd",id],tctxPlusIcon())]:[]),faG];
  if(slice==="arch"&&(handOf(n,"domain")||handOf(n,"server"))){
    const own=handOf(n,"server")?serverArchives(id):[];
    // Кнопки «Исключить из домена» внизу карточки нет: пункт есть в «Ещё» на всех срезах с карточкой сервера, и в этом тоже
    const excl=handOf(n,"server")&&!isUnallocated(id)&&domainOf(id)?[tctxDanger(i18n("Исключить из домена"),["rcRun","excludeFromDomain",id])]:[];
    return[rcGoItems(id),
      canCreateKind("archive")?[tctxItem(i18n("Создать хранилище…"),["rcRun","addArchive",id],tctxPlusIcon())]:[],
      faG,
      [...(own.length===1?[tctxDanger(`${i18n("Удалить хранилище")} «${escHtml(locName(own[0]))}»…`,["rcRun","deleteArchive",own[0].id])]:[]),...excl]];
  }
  return null;
}
function rcDetKind(k,xy,el){
  const here=detListOn()&&dl.kind===k;
  rcShow([...(here?[]:[tctxItem(i18n("Открыть"),["rcRun","detKindPick",k],null,false,"tctx-default"),tctxSep()]),
    tctxItem(i18n("Добавить детекторы…"),["rcDetAdd",k],tctxPlusIcon())].join(""),xy);
  rcMark(el);
}
function rcDetAdd(k){closeTreeCtx();if(dl.kind!==k){dl.kind=k;if(detListOn())paint()}detCreateOpen()}
function rcRun(fn,...args){closeTreeCtx();onFn(fn)(...args)}
function treeCtx(e,id,row){
  if(rcNative(e))return;
  e.preventDefault();e.stopPropagation();
  if(app!=="hw")return;
  const f=find(id);if(!f||!canTreeCtx(f.n))return;
  openTreeCtx(f.n,rcPoint(e));
  rcMark(row||e.currentTarget?.closest?.(".n")||e.currentTarget);
  if(rcByKey(e))rcFocusFirst();
}
function nrow(n,l,ctx){
  if(treeHidQ(n))return"";
  const q=qval();
  const det=handOf(n,"det");
  if(det?!n.builtin:treeKind(n)!==tview)return"";
  if(q&&!vis(n,q))return"";
  if(!det&&!selfInView(n)&&!kids(n).some(hasTreeIn))return"";
  // Детектор раскрывается до поддетекторов — как в срезе «Детекторы» (gdetrow)
  const dt=det?dwTreeDet(n,ctx):null,ek=dt?dt.ok:n.id;
  const k=dt?[]:ipsTreeKids(n,ctx,treeKids(n)),hasKids=dt?dt.sp:k.length>0||!!n._more,op=dt?dt.op:open.has(n.id)||(autoExpand()&&hasKids);
  const shown=k.filter(d=>hasTreeIn(d)&&(!q||vis(d,q)));
  const st=nodeStatus(n);
  const childOff=canToggleEnabled(n)&&st.off;
  let h=`<div class="n ${treeRowHi(n.id,ctx)} ${childOff?"off":""}${handOf(n,"ipsrv")?sliceParentClass(n.id):""}${treeRenameId===n.id?" renaming":""}" style="--l:${l}"${treeRowPick(n.id,ctx)}${treeCtxAttr(n.id)}${treeExpandMeta(ek,"node",hasKids)}>
    ${treeChevron(ek,"node",hasKids,op)}
    ${treeRowIcon(n)}<span class="nm">${treeNameCell(n,q)}</span>${dt?dt.badge:""}${treeRowMeta(n,q,shown.length,op,ctx,dt?dt.plus:"")}</div>`;
  if(op)h+=dt?dt.kids(l+1):shown.map(x=>nrow(x,l+1,ctx)).join("")+treeMoreRow(n.id,l+1);
  return h}
function svcrow(n,l){
  const q=qval();
  if(!selfInView(n))return"";
  // Объект плагина несёт найденные устройства (F82): дочерние объекты — под ним, строка раскрывается. Не прочитанные
  // дети (_more) — стрелка и «Загрузка…», как у nrow; найденный поиском ребёнок оставляет и родителя
  const kids=(n.devices||[]).filter(d=>!treeHidQ(d)&&selfInView(d)&&(!q||vis(d,q)));
  if(!matchesSearch(n,q)&&!kids.length)return"";
  const has=kids.length>0||!!n._more,op=has&&(open.has(n.id)||autoExpand());
  return `<div class="n ${sel===n.id?"on":""}${treeRenameId===n.id?" renaming":""}" style="--l:${l}"${treeRowPick(n.id)}${treeCtxAttr(n.id)}${has?treeExpandMeta(n.id,"node",true):""}>
    ${has?treeChevron(n.id,"node",true,op):`<span class="tw"></span>`}${treeRowIcon(n)}<span class="nm">${treeNameCell(n,q)}</span>${treeTail({tags:treeAttrTags(n,q),status:treeStatusSlot(n),acts:n.id})}</div>`+(op?kids.map(d=>svcrow(d,l+1)).join("")+treeMoreRow(n.id,l+1):"");
}
function srow(s,l=1,bare=false){
  const q=qval();
  if(bare){
    if((statusFilts.size&&slice!=="srv")||!matchesStatus(s)||!matchesSearch(s,q))return"";
    // Нераспределённые ещё не подключены к домену — всегда серым
    let h=`<div class="n srv ${sel===s.id?"on":""} off${sliceParentClass(s.id)}${treeRenameId===s.id?" renaming":""}" style="--l:${l}"${treeRowPick(s.id)}${treeCtxAttr(s.id)}>
      <span class="tw"></span>
      ${treeRowIcon(s)}<span class="nm">${treeNameCell(s,q)}</span>${treeTail({tags:treeAttrTags(s,q),acts:s.id})}</div>`;
    return h;
  }
  const offline=hasNoSignal(s);
  const srvSlice=slice==="srv";        // опись сервера: архивы, GPU, службы
  // Статус отбирает объекты среза: сервер без найденного показан только в «Серверах»
  const srvHit=(srvSlice||!statusFilts.size)&&matchesStatus(s)&&matchesSearch(s,q);
  // Нет сигнала — дочерние в дереве не показываем
  const archs=offline?[]:serverArchives(s.id);
  const devs=offline?[]:(s.devices||[]).filter(d=>!handOf(d,"det")&&!detSrvObj(d));
  const gpu=offline||slice==="acfa"?null:serverGpu(s);
  const svcs=devs.filter(d=>!q||matchesSearch(d,q)||vis(d,q));
  // Камеры стоят под сервером (и без записи, и на сетевом хранилище);
  // под хранилищем их в дереве нет — только счётчик.
  const cams=offline?[]:serverCameras(s.id);
  // Устройства сервера без камер: блок входов, SIP, источник событий. Регистратор с камерами стоит через них
  const others=offline||srvSlice?[]:serverOtherDevices(s.id).filter(x=>!(handOf(x,"ipsrv")&&cams.some(c=>ipsrvOwnerNode(c)===x)));
  // Свёрнутый сервер: строки внутри не строятся — нужно только знать, есть ли хоть одна (стрелка, серый сервер).
  // Части те же и в том же порядке, проверка — до первой непустой строки
  const want=open.has(s.id)||autoExpand(),ctxS="srv:"+s.id;
  const kidsHtml=want?(srvSlice?"":recordedCameraRows(cams,l+1,ctxS))
    +others.map(x=>nrow(x,l+1,ctxS)).join("")
    +archs.map(a=>arow(a,l+1)).join("")
    +(gpu?gpurow(s,l+1):"")+svcs.map(d=>svcrow(d,l+1)).join(""):"";
  const anyKid=want?!!kidsHtml:(!srvSlice&&recordedCameraAny(cams,l+1,ctxS))||others.some(x=>nrow(x,l+1,ctxS)!=="")
    ||archs.some(a=>arow(a,l+1)!=="")||(!!gpu&&gpurow(s,l+1)!=="")||svcs.some(d=>svcrow(d,l+1)!=="");
  const unread=!offline&&!srvSlice&&sliceUnread(s.id);
  // Непрочитанный сервер «может содержать что угодно» и стоит в дереве — но не после прохода по тексту: проход искал по
  // всему срезу, найденное уже пришло. Иначе при одном найденном стоят все непрочитанные серверы, раскрытые отбором.
  // Стрелка у найденного по имени сервера остаётся (hasKids): его можно раскрыть и прочитать
  if(!srvHit&&!anyKid&&!(unread&&!(qval()&&filtDoneAll())))return"";
  const cnt=srvSlice?devs.length:(treeCount(s.id)??cams.length);
  const hasKids=anyKid||unread;
  const op=hasKids&&want;
  let h=`<div class="n srv ${sel===s.id?"on":""}${sliceParentClass(s.id)}${treeRenameId===s.id?" renaming":""}" style="--l:${l}"${treeRowPick(s.id)}${treeCtxAttr(s.id)}${treeExpandMeta(s.id,"srv",hasKids)}>
    ${treeChevron(s.id,"srv",hasKids,op)}
    ${treeRowIcon(s)}<span class="nm">${treeNameCell(s,q)}</span>${treeRowMeta(s,q,cnt,op)}</div>`;
  if(op)h+=kidsHtml+treeMoreRow(s.id,l+1);
  return h}
function drow(d){
  const q=qval();
  // Без связи с доменом ответы несут только своё: показываем, что есть, чужое не считаем удалённым
  const offline=false;
  const selfHit=(slice==="srv"||!statusFilts.size)&&matchesStatus(d)&&matchesSearch(d,q);
  // Свёрнутый домен: строки серверов и групп не строятся — только проверка, есть ли хоть одна (по порядку, до первой)
  const want=open.has(d.id)||autoExpand(),nets=offline?[]:domainArchives(d.id);
  // Устройство без сервера стоит прямо под доменом, после серверов и их групп
  const loose=slice!=="srv"&&!offline?serverlessDevices(d.id).filter(n=>hasTreeIn(n)&&(!q||vis(n,q))):[];
  const childHtml=want?(offline?"":d.servers.map(s=>srow(s,1)).filter(Boolean).join(""))+nets.map(a=>arow(a,1)).join(""):"";
  const uaHtml=!want||offline?"":(slice==="srv"?urow(1,d):urow(1,d)+norow(d,1)+loose.map(n=>nrow(n,1)).join(""));
  const anyKid=want?!!(childHtml||uaHtml):!offline&&(d.servers.some(s=>srow(s,1)!=="")||nets.some(a=>arow(a,1)!=="")
    ||urow(1,d)!==""||slice!=="srv"&&(norow(d,1)!==""||loose.some(n=>nrow(n,1)!=="")));
  if(!selfHit&&!anyKid)return"";
  const hasKids=anyKid||(!offline&&sliceUnread(d.id));
  const op=hasKids&&want;
  let h=`<div class="n srv ${sel===d.id?"on":""}${sliceParentClass(d.id)}${treeRenameId===d.id?" renaming":""}"${treeRowPick(d.id)}${treeCtxAttr(d.id)}${treeExpandMeta(d.id,"dom",hasKids)}>
    ${treeChevron(d.id,"dom",hasKids,op)}
    ${treeRowIcon(d)}<span class="nm">${treeNameCell(d,q)}</span>${treeRowMeta(d,q,domainServerCount(d),op)}</div>`;
  if(op){
    if(d.online===false)h+=`<div class="n n-more" style="--l:1"><span class="tw"></span><span class="nm sub">${i18n("Нет связи с доменом. Консоль показывает только свои данные")}</span></div>`;
    if(childHtml)h+=childHtml;
    h+=uaHtml+treeMoreRow(d.id,1);
  }
  return h}
function urow(l,domain){
  const q=qval(),ua=unallocNode(domain),list=domain.unallocServers;
  const selfHit=!q||matchesSearch(ua,q);
  const childHtml=list.map(s=>srow(s,l+1,true)).filter(Boolean).join("");
  if(statusFilts.size&&!childHtml)return"";
  if(!selfHit&&!childHtml&&q)return"";
  const op=open.has(ua.id)||autoExpand();
  let h=`<div class="n srv ${sel===ua.id?"on":""}${sliceParentClass(ua.id)}" style="--l:${l}" data-pick="${ua.id}"${treeCtxAttr(ua.id)}${treeExpandMeta(ua.id,"dom",true)}>
    ${treeChevron(ua.id,"dom",true,op)}
    ${ict("unalloc")}<span class="nm">${displayNameHtml(ua,q)}</span>${treeTail({cnt:treeCntHtml(hasSliceContext()?sliceParentCount(ua.id):list.length)})}</div>`;
  if(op)h+=childHtml;
  return h}
// Реестр обработчиков: функции файла, которые зовут по имени-строкой. Пишет python3 tools/onreg.py --write
onReg({addSubfolder,card,cardMore,clearFolder,ctxRename,deleteFolder,deleteTreeNode,rcDetAdd,rcRun,refreshUnalloc,
  toggleDom,toggleMainFull,toggleNode,togglePropsIpsOpen,toggleSrv,treeCtx,treeRowCtx,treeToggleId,vis,xpApply,
  xpBlocksDefault,xpBoxNum,xpColorText,xpDomSet,xpDown,xpFile,xpFileOff,xpFileUndo,xpFocus,xpKey,xpPick,xpReset,xpSet,
  xpZoomClose,xpZoomKey,xpZoomMask,xpZoomOpen});
// Связи модуля: что файл берёт у других файлов набора и что отдаёт. Пишет python3 tools/esm_imports.py --write
import {app,CHEV_BTN,detSrvObj,group,i18n,ic,ict,locName,lu,onEv,onFn,onListen,onReg,open,OPT_GROUPS,propsIpsOpen,
  searchMatchCache,sel,selFolder,selFolderSet,selSet,slice,STAR_OFF,STAR_ON,statusFilts,sys,sysOpts,tabSet,
  treeMatchCache,treeRenameFieldSet,treeRenameId,treeRenameIdSet,treeSel,tview,TW_OPEN,TW_SHUT,uiLang,
  WIZ} from "./boot.js";
import {API,can,canCreateKind,canDeleteKind,canDeleteNode,cardFn,domains,folderNode,handCam,handOf,hwApplyUnit,hwVer,
  isSchemaNode,isUnitNode,kindCan,KINDS,kindToCreate,nodeKind,typeIn,unitRec,unitsAll,unitsCreate,
  unitsStepsNow} from "./data-kinds.js";
import {folderClear,formAllCtxItem,hwApplyFolder,hwApplyServer,hwRemoveFolder,nodeFieldOff,problemText,schemaAddBtn,
  treeHidQ,unitAbsentMeta,unitProps} from "./schema-forms.js";
import {bridgeT} from "./subsystem-pages.js";
import {DOMAIN_TAB_NEEDS,domainArchives,folderById,folderDomain,folderParent,folders,foldersOfDevice,needsMet,
  serverArchives,serverCameras,serverGpu,srvAddItem,srvLicWhy,volById} from "./system-model.js";
import {ACFA_NODE_IDS,cam,domainOf,find,hwIdxDrop,ipsrvOwnerNode,isUnallocated,kids,resetUnallocDisplay,
  serverlessDevices,unallocDomainOf,unallocId,unallocNode} from "./automation-server.js";
import {canDeleteDomain,draftDelSentence} from "./drafts.js";
import {canToggleEnabled,DEV_ERR,devErr,domainServerCount,expandTo,filtKey,hasNoSignal,hasSliceContext,hasTreeIn,
  infraNoSignalLabel,inSlice,ipsTreeKids,isSignalOnly,isSvc,matchesStatus,nodeStatus,selfInView,sliceParentClass,
  sliceParentCount,treeKids,treeKind,treeRowIcon,treeRowMeta,treeStatusSlot} from "./net-poll.js";
import {askConfirm,autoExpand,canMultiPick,closeDomainPop,closeTreeCtx,displayNameHtml,escHtml,mainHd,matchesSearch,
  qval,resetTreeSel,sameCtx,selCtx,selRowPick,setD,toast,treeAttrTags,treeCntHtml,treeNameCell,treeRenameDraftSet,
  treeRowHi,treeRowPick} from "./nav-toasts.js";
import {canFav,FAV_NODE,filtDoneAll,fs,isFav,paintMain,pick,renderFavs,renderTree,sliceUnread,treeActsBind,treeCount,
  treeMoreRow,treeTail} from "./tree.js";
import {archTbl,arow,dwTreeDet,folderDeviceIds,gear,gpurow,norow,plural,recordedCameraAny,recordedCameraRows,
  serverOtherDevices,tabOpen} from "./tree-slices.js";
import {tctxWhy,unallocAddable} from "./devices.js";
import {canFolderMove,canFolderPick,cutBuf,pasteWhy,tfFolders,zoneDrawSet} from "./folders.js";
import {detKindChk,detKindPick,detListOn,dl,dwHasSubs} from "./detectors.js";
import {detCreateOpen,dz,dzAsk,dzSet} from "./detector-wizard.js";
import {lv,mvCan} from "./video.js";
import {form} from "./server-props.js";
import {rulePresetFor} from "./schedules-modes.js";
import {OPT_OBSERVED,optSame,optShownDomains} from "./access-groups.js";
import {flashSetting,optDpLoad,optPaint,optScopeLine} from "./system-pages.js";
import {volDelWhy} from "./storage.js";
import {deviceIdentifierValue,paint} from "./device-add.js";
import {bulkSelNodes,busyRefuse,rcByKey,rcFocusFirst,rcMark,rcNative,rcPoint,rcShow,SEL_IC,selChkClick,selDescendants,
  selMode} from "./shell.js";
import {asstFileSize,bulkBusyGuard} from "./assistant.js";
import {confirmDeleteNodes,delRefuse,pendingDelHas,scheduleDelete} from "./queue.js";
export {addSubfolder,addTreeLabel,bdg,bindTreeDbl,canInspectorAdd,canRenameShort,canTreeCtx,canTreeCtxAdd,
  canTreeCtxDelete,canWizardAdd,card,cardMore,cardMoreBtn,clearFolder,ctxRename,deleteFolder,deleteTreeNode,
  detDeleteBtn,drow,favCardBtn,folderAdded,folderCreate,fullCardBtn,inspectorAddBtn,inTreeView,ipsrvObjTreeHtml,
  lanHost,mainFull,nrow,openTreeCtx,rcDetAdd,rcDetKind,rcGoItems,rcRun,rcSliceItems,refreshUnalloc,renameWhy,rowLevel,
  setMainFull,srow,svcrow,tctxDanger,tctxFolderIcon,tctxItem,tctxNewTabIcon,tctxPlusIcon,tctxSearchIcon,tctxSep,
  tctxStarIcon,toggleDom,toggleMainFull,toggleNode,togglePropsIpsOpen,toggleSrv,treeChevron,treeCtx,treeCtxAttr,
  treeDblToggle,treeExpandMeta,treeKeyNav,treePickEl,treeRowCtx,treeRowIndex,treeRowsEls,treeToggleId,urow,vis,
  XP_BLOCK_IDS,XP_BLOCKS_10,XP_BOX_N,XP_FILE,XP_FILE_MAX,XP_STYLE_N,xpApply,xpBlocksDef,xpBlocksDefault,xpBox,
  xpBoxNum,xpBoxSet,xpBusy,xpColorText,xpCur,xpDiff,xpDomain,xpDomId,xpDomSet,xpDown,xpDraft,xpDrafts,xpErr,xpFile,
  xpFileHtml,xpFileOff,xpFileUndo,xpFileUrl,xpFocus,xpFonts,xpFontText,xpFootHtml,xpFormHtml,xpImgErr,xpImgWatch,
  xpKey,xpLink,xpLinkAsk,xpLinkBad,xpLinkExp,xpNum,xpPick,xpPosHtml,xpPosText,xpPre,xpProblem,xpReset,xpRoot,xpSchema,
  xpSel,xpSel1,xpSet,xpSheetHtml,xpSrv,xpUI,xpUrl,xpZoom,xpZoomClose,xpZoomKey,xpZoomMask,xpZoomOpen,xpZoomPaint};
