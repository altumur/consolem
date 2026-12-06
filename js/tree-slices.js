if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Дерево «Устройства»: папки физического расположения ────────────────────
// Папки вкладываются на любую глубину; один объект может лежать в нескольких.
function folderDeviceIds(f,acc){
  acc=acc||new Set();
  (f.items||[]).forEach(id=>acc.add(id));
  (f.folders||[]).forEach(x=>folderDeviceIds(x,acc));
  return acc;
}
// Состав и вложенные папки, которые знает только поиск (_qi, _q), без отбора в счёт не идут: их строк нет
function folderCount(f){
  let n=0;const seen=new Set();
  const walk=x=>{
    if(x!==f&&treeHidQ(x))return;
    (x.items||[]).forEach(id=>{if(seen.has(id)||treeHidQIn(x,id))return;seen.add(id);const d=find(id)?.n;if(d&&hasTreeIn(d))n++});
    (x.folders||[]).forEach(walk);
  };
  walk(f);return n;
}
function folderHasTreeIn(f){
  if(!(f.items||[]).length&&!(f.folders||[]).length)return true;// пустая папка видна всегда
  if(treeUnread(f.id)&&!qval()&&!typeFilts.size&&!statusFilts.size)return true;// не читали — может быть что угодно
  if(treeFolderNodes(f).some(hasTreeIn))return true;
  return(f.folders||[]).some(folderHasTreeIn);
}
function frow(f,l){
  if(treeHidQ(f))return"";
  const q=qval();
  const selfHit=matchesText(q,locName(f));
  // Без дополнительных фильтров сохраняем и пустые для среза папки.
  if(!retainEmptySliceParents()&&!folderHasTreeIn(f)&&!(q&&selfHit))return"";
  // Свёрнутая папка: строки подпапок не строятся — только проверка, есть ли хоть одна непустая
  const want=open.has(f.id)||autoExpand();
  const subs=want?(f.folders||[]).map(x=>frow(x,l+1)).filter(Boolean).join(""):"";
  const anySub=want?!!subs:(f.folders||[]).some(x=>frow(x,l+1)!=="");
  const devs=treeFolderNodes(f).filter(d=>hasTreeIn(d)&&(!q||vis(d,q))&&!ipsUnderOwnerIn(d,f));
  if(statusFilts.size&&!anySub&&!devs.length)return"";
  if(!selfHit&&!anySub&&!devs.length)return"";
  const hasKids=anySub||!!devs.length||sliceUnread(f.id);
  const op=hasKids&&(open.has(f.id)||(autoExpand()&&(anySub||!!devs.length)));
  let h=`<div class="n srv fld ${sel===f.id?"on":""}${sliceParentClass(f.id)}${treeRenameId===f.id?" renaming":""}" style="--l:${l}"${treeRowPick(f.id)}${treeCtxAttr(f.id)}${treeExpandMeta(f.id,"dom",hasKids)}>
    ${treeChevron(f.id,"dom",hasKids,op)}
    ${ict(op?"folderOpen":"folder")}<span class="nm">${treeNameCell(f,q)}</span>${treeTail({cnt:treeCntHtml(hasSliceContext()?sliceParentCount(f.id):(treeCount(f.id)??folderCount(f))),acts:f.id})}</div>`;
  if(op){
    h+=subs;
    h+=devs.map(d=>nrow(d,l+1,"f:"+f.id)).join("")+treeMoreRow(f.id,l+1);
  }
  return h;
}
// Устройства без папки — свои у каждого домена
function nfrow(d,l){
  const q=qval(),node=nofolderNode(d.id);
  const devs=unfolderedDevices(d.id,true).filter(x=>hasTreeIn(x)&&(!q||vis(x,q)));
  const all=unfolderedDevices(d.id,true).filter(hasTreeIn);
  // Пустая «Без папки» — не структура, а шум: узел появляется, только когда
  // объект действительно остался без папки.
  if(!all.length&&!sliceUnread(node.id)&&!(retainEmptySliceParents()&&unfolderedDevices(d.id,true).length))return"";
  const selfHit=matchesText(q,locName(node));
  if(!devs.length&&!selfHit)return"";
  const hasKids=!!all.length||sliceUnread(node.id);
  const op=hasKids&&(open.has(node.id)||(autoExpand()&&!!devs.length));
  let h=`<div class="n srv fld ${sel===node.id?"on":""}${sliceParentClass(node.id)}" style="--l:${l}"${treeRowPick(node.id)}${treeExpandMeta(node.id,"dom",hasKids)}>
    ${treeChevron(node.id,"dom",hasKids,op)}
    ${ict("nofolder")}<span class="nm">${locName(node)}</span>${treeTail({cnt:groupCntHtml(node.id,all.length)})}</div>`;
  if(op)h+=devs.map(x=>nrow(x,l+1,"nf:"+d.id)).join("")+treeMoreRow(node.id,l+1);
  return h;
}
// Службы в папках не лежат: у домена своя группа, иначе в раскладке по папкам их не найти.
// Строка только раскрывается: своей карточки у группы нет.
function svcgroupId(did){return"svcs:"+did}
function svcsrow(d,l){
  if(slice!=="all")return"";
  const q=qval(),id=svcgroupId(d.id);
  const all=(d.servers||[]).flatMap(s=>s.devices||[]).filter(x=>isSvc(x)&&selfInView(x));
  const devs=all.filter(x=>matchesSearch(x,q));
  // Не прочиталось — группа остаётся и говорит об этом: treeMoreRow
  if(!devs.length&&!treeBr.get(treeLayout()+"|"+id)?.failed&&(autoExpand()||!treeUnread(id)))return"";
  const op=open.has(id)||(autoExpand()&&!!devs.length);
  let h=`<div class="n srv fld" style="--l:${l}"${treeExpandMeta(id,"dom",true)} ${onEv("click",["toggleDom",id,onEv.event])}>
    ${treeChevron(id,"dom",true,op)}
    ${ict("svcs")}<span class="nm">${i18n("Службы")}</span>${treeTail({cnt:groupCntHtml(id,all.length)})}</div>`;
  if(op)h+=devs.map(x=>svcrow(x,l+1)).join("")+treeMoreRow(id,l+1);
  return h;
}
// ── «Найденные» ───────────────────────────────────────────────────────────
// Устройства, которые поиск увидел в сети и которые ещё не добавлены. Это не
// папка расположения: объект здесь ещё не существует в системе, у него нет ни
// идентификатора, ни места. Поэтому узел свой у каждого домена (искали в его
// сети) и живёт рядом с папками, а не внутри них.
const found={};
function foundId(did){return"found:"+did}
function foundNode(did){return{id:foundId(did),type:"found",name:"Найденные устройства",domainId:did,online:true}}
function foundAll(did){return found[did]||[]}
function foundPending(did){return foundAll(did).filter(r=>!r.added)}
function foundRowById(did,rid){return foundAll(did).find(r=>r.id===rid)||null}
// Итог последнего поиска в сети по доменам — с сервера (GET /units/{uid}/discovery)
// Что человек ввёл в строке «Найденных» (имя, логин, пароль…), при перечитывании остаётся
const FOUND_KEEP=["added","addedId","user","pass","name","short","identifier","arch","group","record","lat","lon","azimuth"];
let foundSeeded=false;
function foundSeededSet(v){return foundSeeded=v}
function seedFound(disc){
  disc.filter(d=>d.candidates.length).forEach(d=>{
    const was=new Map((found[d.domainId]||[]).map(x=>[x.id,x]));
    found[d.domainId]=d.candidates.map(c=>({id:c.id,name:c.name,ip:c.ip,port:c.port,mac:c.mac,vendor:c.vendor,model:c.model,
      status:c.support,user:c.login||"",pass:c.password||"",type:c.type})).map(x=>Object.assign({
      ...x,added:false,addedId:null,user:"",pass:"",name:"",short:"",identifier:"",
      arch:arch.find(a=>archDomainId(a)===d.domainId)?.id||"",group:"",record:"motion",lat:"",lon:"",azimuth:"",discoveredName:x.name},
      was.has(x.id)?Object.fromEntries(FOUND_KEEP.map(k=>[k,was.get(x.id)[k]])):{}));
  });
  // Найденное раскрыто сразу: это то, с чего начинают в пустой системе, и
  // прятать его за лишний клик незачем. При перечитывании — как оставил человек.
  if(!foundSeeded)domains.forEach(d=>open.add(foundId(d.id)));
  foundSeeded=true;
}
// Кандидат поиска (API) → строка, как её показывают мастер и вкладка «Сеть»
function candRow(c){return{id:c.id,name:c.name,ip:c.ip,port:c.port,mac:c.mac,vendor:c.vendor,model:c.model,status:c.support,user:c.login||"",pass:c.password||"",type:c.type,seenBy:c.serverId||null}}
// Поиск в сети домена идёт на сервере (POST /units/{uid}/discovery), находки
// приходят событиями: их слушают мастер и вкладка «Сеть» своего домена
// Где и что искать — тело DiscoveryStart (контракт 0.36.0): serverId — сервер области, category — ip, acfa, textEvent.
// Пустое тело — прежний поиск: все серверы области, IP-устройства
function discStart(did,where){
  // Система без поиска в сети: пустой готовый поиск, без запроса (запрос 072855Z)
  if(!can("startDiscovery"))return Promise.resolve({state:"done",progress:100,candidates:[]});
  const b={};
  if(where?.serverId)b.serverId=where.serverId;
  if(where?.category&&where.category!=="ip")b.category=where.category;
  return API.post(`/units/${did}/discovery`,Object.keys(b).length?b:undefined).catch(e=>{
    // Уже идёт (запустил другой администратор или вкладка) — подхватываем его
    if(e?.problem?.code==="BUSY"&&can("getDiscovery"))return API.get(`/units/${did}/discovery`);
    throw e;
  });
}
function discOnEvent(m){
  const did=m.entityId,c=m.payload.candidate,fin=m.type==="discovery.finished";
  // События остановленного поиска (сервер или категория изменились) в новый список не попадают
  if(wizd&&wizd.devStopping&&wizd.devStopping.did===did){if(fin)wizd.devStopping.done();return}
  if(wizd&&wizd.devState==="searching"&&wizd.searchDomain===did&&devEventMine(m)){
    if(c&&!wizd.devResults.some(r=>r.id===c.id))wizd.devResults.push(wizFoundRow(c));
    wizd.devSearchProgress=m.payload.progress;
    // Конец — по ответу сервера: событие конца могло прийти от прежнего или чужого поиска
    if(fin)devSearchCheckEnd(did);
    renderDeviceWizard();
  }
  const owner=lan.owner?find(lan.owner)?.n:null;
  if(owner&&lan.state==="searching"&&(lanDomainOf(owner)||domains[0]?.id)===did){
    if(c&&!lan.net.some(r=>r.id===c.id))lan.net.push(candRow(c));
    lan.progress=m.payload.progress;
    if(fin)lan.state="done";
    if(app==="hw"&&sel===lan.owner&&lanTabOpen(owner))lanRepaint();
  }
}
function foundDeviceMatches(r,q){
  return matchesText(q,r.discoveredName,r.name,r.ip,r.vendor,r.model,r.mac);
}
// Кандидат ещё не объект, но тип у него уже виден: камеру незачем показывать
// в виде ACFA, где её всё равно не добавить как ACFA-устройство.
function foundInView(r){return(handOf(r,"acfa")?"acfa":"cam")===tview}
function fndrow(d,l){
  if(statusFilts.size)return""; // У ещё не добавленных устройств нет рабочего статуса.
  const q=qval(),node=foundNode(d.id);
  const all=foundPending(d.id).filter(foundInView);
  const vis=all.filter(r=>foundDeviceMatches(r,q));
  const selfHit=matchesText(q,locName(node));
  if(q&&!selfHit&&!vis.length)return"";
  const hasKids=!!all.length;
  const op=hasKids&&(open.has(node.id)||(autoExpand()&&!!vis.length));
  let h=`<div class="n srv fld n-connect ${sel===node.id?"on":""}" style="--l:${l}"${treeRowPick(node.id)}${treeExpandMeta(node.id,"dom",hasKids)}>
    ${treeChevron(node.id,"dom",hasKids,op)}
    ${ic("connect")}<span class="nm">${locName(node)}</span>${treeTail({cnt:treeCntHtml(all.length)})}</div>`;
  if(op)h+=(q?vis:all).map(r=>fdevrow(d.id,r,l+1)).join("");
  return h;
}
// В дереве у найденного устройства ещё нет имени — его дадут при добавлении.
// Поэтому строка говорит то, что о нём действительно известно: адрес, а справа
// производитель и модель, по которым и решают, то ли это устройство.
function foundTag(text,title,cls){
  const v=String(text||"").trim();
  if(!v)return"";
  const trunc=v.length>18;
  return`<span class="tag ${cls||""}" data-tip="${escHtml(title?title+": "+v:v)}">${escHtml(trunc?v.slice(0,16):v)}${trunc?"…":""}</span>`;
}
function fdevrow(did,r,l){
  const q=qval(),id="fdev:"+did+":"+r.id;
  const on=sel===id;
  const title=DEVICE_STATUS_LABELS[r.status]||"";
  const known=r.vendor||r.model
    ?foundTag(r.vendor,"Производитель")+foundTag(r.model,"Модель")
    :`<span class="tag" data-tip="Консоль не определила производителя и модель">не определено</span>`;
  return`<div class="n ${on?"on":""}" style="--l:${l}"${treeRowPick(id)}>
    <span class="tw"></span>${ic("camera")}<span class="nm nm-ip">${hlText(r.ip,q)}${r.port&&r.port!==80?`<span class="sub">:${r.port}</span>`:""}</span>
    ${treeTail({tags:`<span class="n-tags">${known}</span>`,status:`<span class="n-tail"><span class="dev-dot ${escHtml(r.status)}" data-tip="${escHtml(title)}"></span></span>`})}</div>`;
}
function domainTreeDeviceCount(did){
  let n=0;
  devicePool.forEach(d=>{if(DEVICE_DOMAIN[d.id]===did&&hasTreeIn(d))n++});
  return n;
}
function dfrow(d){
  const q=qval();
  const selfHit=!statusFilts.size&&matchesSearch(d,q);
  const kidsHtml=domainFolders(d.id).map(f=>frow(f,1)).filter(Boolean).join("")+nfrow(d,1)+svcsrow(d,1);
  if(!selfHit&&!kidsHtml)return"";
  // У домена есть «Без папки» и строка создания папки. На вкладке с прочитанными объектами стрелка — только если есть что показать
  const hasKids=!!kidsHtml||!hasSliceContext()||sliceUnread(d.id);
  const op=hasKids&&(open.has(d.id)||autoExpand());
  let h=`<div class="n srv ${sel===d.id?"on":""}${sliceParentClass(d.id)}${treeRenameId===d.id?" renaming":""}"${treeRowPick(d.id)}${treeCtxAttr(d.id)}${treeExpandMeta(d.id,"dom",hasKids)}>
    ${treeChevron(d.id,"dom",hasKids,op)}
    ${treeRowIcon(d)}<span class="nm">${treeNameCell(d,q)}</span>${treeTail({cnt:treeCntHtml(hasSliceContext()?sliceParentCount(d.id):domainTreeDeviceCount(d.id)),acts:d.id})}</div>`;
  if(op){
    if(d.online===false)h+=`<div class="n n-more" style="--l:1"><span class="tw"></span><span class="nm sub">${i18n("Нет связи с доменом. Консоль показывает только свои данные")}</span></div>`;
    h+=kidsHtml+treeMoreRow(d.id,1);
  }
  return h;
}
function addFolderRow(level,domainId){
  return `<div class="n n-add" style="--l:${level}" ${onEv("click",onEv.stop,["addSubfolder",null,`${domainId}`])} data-tip="${i18n("Добавить папку")}">
    <span class="tw"></span><span class="nm">${lu("plus")}${i18n("Папка")}</span></div>`;
}
function treeDev(){return scopedDomains().map(d=>dfrow(d)).join("")}
// Одно дерево на весь раздел: срез решает, что показать, группировка — как
// разложить. Домены — верхний уровень в обеих раскладках.
function treeHw(){
  if(fs&&fs.flat)return treeFlat();
  prepareSliceBranches();
  const h=isLaySlice()?treeLay():slice==="arch"?treeArchives():slice==="det"?treeDetectors():group()==="server"?treeServers():treeDev();
  // Своя раскладка ищет сама (layFind): пока ищет — «Ищем дальше…», а не «Ничего не найдено»
  if(isLaySlice()&&layFs&&!layFs.done)return h+`<div class="n n-more" style="--l:0"><span class="tw"></span><span class="nm sub">${i18n("Ищем дальше…")}</span></div>`;
  return h||(hasActiveFilters()&&(!fs||fs.done)?`<div class="sc sub">${i18n("Ничего не найдено")}</div>`:"");
}
// ── Дерево своей раскладки системы: узлы GET /tree/children ─────────────────
// Срез lay:<id>: область → узлы раскладки в порядке сервера. Узел объекта — строка объекта кэша (карточка, меню), узел
// группы — строка, которая только раскрывается. Поиск сужает прочитанные строки: строка видна, если совпала она или
// прочитанный потомок
// Отбор сверяется до сборки строк: снятый поиск не рисуется по прежним находкам
function treeLay(){layFindSync();const lay=treeLayout();return scopedDomains().map(d=>layDomRow(d,lay)).join("")}
// С поиском или статусом строка видна, если она — найденный объект (layFs.hits) или над ним в прочитанных ветках
function layHit(lay,x,seen=new Set()){
  if(!layFs)return true;
  if(layFs.hits.has(x.id))return true;
  if(seen.has(x.id))return false;seen.add(x.id);
  return(treeBr.get(lay+"|"+x.id)?.items||[]).some(y=>layHit(lay,y,seen));
}
function layDomRow(d,lay){
  const q=qval(),kids=layKidsHtml(d.id,lay,1,q);
  if(layFs&&!kids&&!(q&&!statusFilts.size&&matchesSearch(d,q)))return"";
  const op=open.has(d.id)||autoExpand();
  let h=`<div class="n srv ${sel===d.id?"on":""}${treeRenameId===d.id?" renaming":""}"${treeRowPick(d.id)}${treeCtxAttr(d.id)}${treeExpandMeta(d.id,"dom",true)}>
    ${treeChevron(d.id,"dom",true,op)}
    ${treeRowIcon(d)}<span class="nm">${treeNameCell(d,q)}</span>${treeTail({cnt:treeCntHtml(treeCount(d.id)),acts:d.id})}</div>`;
  if(op)h+=kids+treeMoreRow(d.id,1);
  return h;
}
function layKidsHtml(pid,lay,l,q){return(treeBr.get(lay+"|"+pid)?.items||[]).map(x=>layRowHtml(x,lay,l,q)).join("")}
function layRowHtml(x,lay,l,q){
  if(!layHit(lay,x))return"";
  const has=!!x.hasChildren,op=has&&(open.has(x.id)||!!layFs),kids=op?layKidsHtml(x.id,lay,l+1,q)+treeMoreRow(x.id,l+1):"";
  const n=x.group?null:find(x.id)?.n;
  let h;
  if(!n)h=`<div class="n srv fld" style="--l:${l}"${treeExpandMeta(x.id,"dom",has)} ${onEv("click",["toggleDom",x.id,onEv.event])}>
    ${treeChevron(x.id,"dom",has,op)}${ict(!x.group&&/^[\w.-]+$/.test(x.icon||x.kind||"")?x.icon||x.kind:"folder")}<span class="nm">${hlText(x.name||"",q)}</span>${treeTail({})}</div>`;
  else h=`<div class="n ${sel===n.id?"on":""}${treeRenameId===n.id?" renaming":""}" style="--l:${l}"${treeRowPick(n.id)}${treeCtxAttr(n.id)}${treeExpandMeta(n.id,"node",has)}>
    ${treeChevron(n.id,"node",has,op)}${treeRowIcon(n)}<span class="nm">${treeNameCell(n,q)}</span>${treeTail({acts:n.id})}</div>`;
  return h+kids;
}
// Поиск и статус в своей раскладке: сервер ищет объекты видов раскладки (GET /units: q, status, kind), их места —
// GET /tree/paths, ветки цепочек дочитываются (layReach). Строки — найденное и путь к нему, а не только прочитанное раньше.
// Статус с причиной («nosignal:auth») сервер не различает: найденное проверяет ещё matchesStatus. Найдено больше LAY_FIND_MAX —
// «Найдено не всё»
let layFs=null;
const LAY_FIND_MAX=500;
// Виды, которые раскладка раскладывает; null — любой вид (правило без what)
function layKinds(l){
  const out=new Set();
  for(const r of l?.place||[]){
    if(r.by==="none")continue;
    const w=r.what;
    if(!w||!(w.kinds||[]).length&&!(w.implements||[]).length)return null;
    (w.kinds||[]).forEach(k=>out.add(k));
    (w.implements||[]).forEach(pr=>KINDS.forEach((k,code)=>{if((k.implements||[]).includes(pr))out.add(code)}));
  }
  return[...out];
}
function layFsKey(){
  if(app!=="hw"||!isLaySlice()||!qval()&&!statusFilts.size)return"";
  return JSON.stringify([treeQ.trim().toLowerCase(),[...statusFilts].sort(),domainFilter,slice]);
}
function layFindSync(){
  const key=layFsKey();
  if(key===(layFs?.key||""))return;
  layFs=key?{key,lay:treeLayout(),hits:new Set(),done:false,cut:false,failed:false}:null;
  if(layFs)layFind(layFs);
}
async function layFind(run){
  const live=()=>layFs===run,paint=()=>{if(live()&&app==="hw"){renderTreeSoon();const h=document.getElementById("filtHint");if(h)filtHintPaint(h)}};
  try{
    const kinds=layKinds(sliceLayoutOf());
    if(kinds&&!kinds.length){run.done=true;paint();return}
    const qp={limit:LIM.pageMax};
    if(qval())qp.q=treeQ.trim();
    if(kinds)qp.kind=kinds.join(",");
    if(statusFilts.size)qp.status=[...new Set([...statusFilts].map(x=>{const st=x.split(":")[0];return st==="on"?"run":st}))].join(",");
    if(domainFilter)qp.domainId=domainFilter;
    let cursor=null;const found=[];
    do{
      const r=await API.get("/units",Object.assign({},qp,{cursor}));
      if(!live())return;
      r.items.forEach(u=>{if(!INFRA_SCREENS.has(handScreen(u.kind))||!handScreen(u.kind))found.push(u)});
      cursor=r.nextCursor||null;
    }while(cursor&&found.length<LAY_FIND_MAX);
    run.cut=!!cursor;
    for(let i=0;i<found.length;i+=LIM.idsMax){
      const part=found.slice(i,i+LIM.idsMax);
      const res=await API.get("/tree/paths",{layout:run.lay,ids:part.map(u=>u.uid).join(",")});
      if(!live())return;
      for(const x of res.items||[]){
        const c=x.chains?.[0];if(!c||c.length<2)continue;
        for(const st of c.slice(0,-1)){await layBranch(run.lay,st.id);if(!live())return}
        await layReach(run.lay,c[c.length-2].id,x.id);
        if(!live())return;
        const n=find(x.id)?.n;
        if(layNode(run.lay,x.id)&&(!n||matchesStatus(n)))run.hits.add(x.id);
      }
      paint();
    }
  }catch(e){run.failed=true}
  run.done=true;paint();
}
// ── Дерево «Сервера» ──────────────────────────────────────────────────────
// Режим «Камеры»: домен → сервер → NVR / камеры, которые на него пишутся.
// Режим «Службы»: домен → сервер → службы сервера.
// Камера под сервером раскрывается так же, как в папках: реле, датчики,
// микрофоны и динамики — её дочерние строки, а не только в раскладке по папкам.
function scamrow(n,l,ctx){
  const q=qval();
  if(q?!vis(n,q):!hasTreeIn(n))return"";
  const shown=treeKids(n).filter(d=>!q||vis(d,q)),hasKids=shown.length>0||!!n._more;
  const op=hasKids&&(open.has(n.id)||autoExpand());
  const childOff=canToggleEnabled(n)&&nodeStatus(n).off;
  let h=`<div class="n ${rowOn(n.id,ctx)} ${childOff?"off":""}${treeRenameId===n.id?" renaming":""}" style="--l:${l}"${treeRowPick(n.id,ctx)}${treeCtxAttr(n.id)}${treeExpandMeta(n.id,"node",hasKids)}>
    ${treeChevron(n.id,"node",hasKids,op)}${treeRowIcon(n)}<span class="nm">${treeNameCell(n,q)}</span>${treeRowMeta(n,q,shown.length,op,ctx)}</div>`;
  if(op)h+=shown.map(x=>nrow(x,l+1)).join("")+treeMoreRow(n.id,l+1);
  return h;
}
// Камеры регистратора показываем под ним: репликация встроенного архива
// настраивается на NVR сразу для всех его камер
function groupCamsByIpsrv(cams){
  const groups=[],byId=new Map(),loose=[];
  cams.forEach(c=>{
    const owner=ipsrvOwnerNode(c);
    if(!owner){loose.push(c);return}
    if(!byId.has(owner.id)){const g={owner,cams:[]};byId.set(owner.id,g);groups.push(g)}
    byId.get(owner.id).cams.push(c);
  });
  return{groups,loose};
}
function recordedCameraRows(cams,l,ctx){
  const{groups,loose}=groupCamsByIpsrv(cams);
  return groups.map(g=>nvrrow(g.owner,g.cams,l,ctx)).join("")+loose.map(c=>scamrow(c,l,ctx)).join("");
}
// Есть ли хоть одна строка из recordedCameraRows — без сборки остальных
function recordedCameraAny(cams,l,ctx){
  const{groups,loose}=groupCamsByIpsrv(cams);
  return groups.some(g=>nvrrow(g.owner,g.cams,l,ctx)!=="")||loose.some(c=>scamrow(c,l,ctx)!=="");
}
// Устройства сервера без камер (блок входов, SIP, источник событий, регистратор) — в порядке devicePool. В отрисовке
// (withFind) раскладка по серверам считается один раз, а не проходом всего кэша у каждого сервера
function serverOtherDevices(sid){
  const of=x=>!handCam(x)&&!isSvc(x)?cameraTreeServer(x.id)?.id||null:null;
  if(!findMemo)return devicePool.filter(x=>of(x)===sid);
  if(!findMemo.srvOther){
    const m=findMemo.srvOther=new Map();
    devicePool.forEach(x=>{const k=of(x);if(k)(m.get(k)||m.set(k,[]).get(k)).push(x)});
  }
  return findMemo.srvOther.get(sid)||[];
}
function nvrrow(owner,cams,l,ctx){
  const q=qval();
  cams=cams.filter(hasTreeIn);
  const camsHit=cams.filter(c=>!q||vis(c,q));
  // Кроме камер у регистратора каналы с датчиками и реле — как в папках.
  const rest=treeKids(owner).filter(d=>!handCam(d)&&(!q||vis(d,q)));
  const selfHit=selfInView(owner)&&matchesSearch(owner,q);
  if(!selfHit&&!camsHit.length&&!rest.length)return"";
  const hasKids=!!(camsHit.length||rest.length),op=hasKids&&(open.has(owner.id)||autoExpand());
  const edge=edgeStorage(owner);
  let h=`<div class="n srv ${rowOn(owner.id,ctx)}${sliceParentClass(owner.id)}" style="--l:${l}"${treeRowPick(owner.id,ctx)}${treeCtxAttr(owner.id)}${treeExpandMeta(owner.id,"srv",hasKids)}>
    ${treeChevron(owner.id,"srv",hasKids,op)}
    ${treeRowIcon(owner)}<span class="nm">${displayNameHtml(owner,q)}</span>${treeTail({tags:edge?`<span class="n-tail"><span class="cnt" data-tip="${i18n("Встроенное хранилище")}">${ic("storage")}</span></span>`:"",cnt:treeCntHtml(hasSliceContext()?sliceParentCount(owner.id):cams.length),acts:owner.id,ctx})}</div>`;
  if(op)h+=(q?camsHit:cams).map(c=>scamrow(c,l+1,ctx)).join("")+rest.map(d=>nrow(d,l+1)).join("");
  return h;
}
function gdetrow(d,l,ctx,parentHit=false){
  const q=qval();
  const hit=matchesStatus(d)&&(parentHit||matchesSearch(d,q));
  if(!hit)return"";
  // Поддетекторы — под детектором, с меткой числа. Создать поддетектор — «+» при наведении на строку, кнопка в карточке
  // детектора (раздел «Поддетекторы») и пункт меню строки («⋮», правая кнопка, «Ещё» в карточке): постоянной строки
  // «Создать…» в дереве нет
  const{sp,ok,op,badge,plus,kids}=dwTreeDet(d,ctx);
  let h=`<div class="n ${rowOn(d.id,ctx)}" style="--l:${l}"${treeRowPick(d.id,ctx)}${treeExpandMeta(ok,"node",sp)}>
    ${treeChevron(ok,"node",sp,op)}${ic("det")}<span class="nm" data-tip="${escHtml(locName(d))} · ${escHtml(i18n(d.kind||DET_TYPES[0]))}">${hlText(locName(d),q)}</span>${badge}${treeTail({tags:plus,status:treeStatusSlot(d),acts:d.id,ctx})}</div>`;
  if(op)h+=kids(l+1);
  return h;
}
// Строка детектора в любом дереве: метка числа поддетекторов, «+» и строки поддетекторов
function dwTreeDet(d,ctx){
  const has=dwHasSubs(d),subs=has?dwSubUnits(d):[],sp=subs.length>0||(has&&!!d._more),ok=(ctx?ctx+"|":"")+d.id,op=sp&&open.has(ok);
  // Раскрыли детектор: записи поддетекторов, что пришли строкой дерева, дочитываются (имя и вид — в полной записи)
  if(op&&(subs.some(s=>s._row)||!dwLoaded.has(d.id)))setTimeout(()=>dwSubsEnsure(d.id),0);
  const badge=subs.length?`<span class="dw-tsub" data-tip="${subs.length} ${i18n(plural(subs.length,"поддетектор|поддетектора|поддетекторов"))}">${lu("list-tree",12)}${subs.length}</span>`:"";
  // «+» при наведении на строку, как в Notion и Confluence: быстрый путь мышью. С клавиатуры и с сенсорного экрана —
  // кнопка в карточке и пункт меню «⋮»
  const plus=dwHasSubs(d)?`<button type="button" class="dw-tplus" tabindex="-1" aria-label="${i18n("Создать поддетектор")}" data-tip="${i18n("Создать поддетектор")}" ${onEv("click",onEv.stop,["dwSubCreate",d.id])}>${lu("plus",14)}</button>`:"";
  return{sp,ok,op,badge,plus,kids:l=>subs.map((s,i)=>dwTreeSubRow(d,dwSubLite(s),i,l)).join("")};
}
// Строка поддетектора для дерева и списка камеры: имя, вид и «включён» — из узла
function dwSubLite(n){return{id:n.id,name:n.name||"",kind:n.props?.subdetectorKind,on:n.props?.enabled!==false}}
function dwTreeSubRow(d,s,i,l){
  const on=sel===d.id&&dw.subSel===s.id,t=s.kind?i18n(DW_SUBN[s.kind]||s.kind):"",c=dw.cfg[d.id],sv=dw.saved[d.id];
  // «удалить» — только у поддетектора, который применён (есть в сохранённых) и убран из черновика
  const gone=!!c&&!!sv&&sv.subs.some(x=>x.id===s.id)&&!c.subs.some(x=>x.id===s.id);
  return`<div class="n dw-tsr${on?" on":""}" style="--l:${l}" data-dwsub="${d.id}|${escHtml(s.id)}" ${onEv("click",["dwSubPick",d.id,s.id])}><span class="tw"></span><i class="dw-tdot" style="background:${DW_SUBC[i%DW_SUBC.length]}"></i><span class="nm" data-tip="${escHtml(s.name)} · ${escHtml(t)}">${escHtml(s.name)}</span><span class="dw-tty">${escHtml(t)}</span>${gone?`<span class="bd off" data-tip="${i18n("Консоль удалит поддетектор после «Применить»")}">${i18n("удалить")}</span>`:s.on?"":`<span class="bd off">${i18n("выкл")}</span>`}<span class="n-meta"><span class="n-fav" aria-hidden="true"></span><button type="button" class="n-menu" tabindex="-1" aria-label="${i18n("Действия")}" data-tip="${i18n("Действия")}" aria-haspopup="menu" ${onEv("click",["dwSubMenu",onEv.event,d.id,s.id])}>${lu("ellipsis-vertical",16)}</button></span></div>`;
}
function gcamrow(cam,dets,l,ctx){
  if(treeHidQ(cam))return"";// камера под GPU сервера: строится не обходом дерева, метку смотрим здесь
  const q=qval();
  if(dets.some(d=>d._q))dets=dets.filter(d=>!treeHidQ(d));
  const available=slice==="cam"?[]:dets.filter(matchesStatus);
  const vis=available.filter(d=>matchesSearch(d,q));
  const parentHit=matchesSearch(cam,q);
  const selfHit=(slice==="cam"?selfInView(cam):slice==="det"&&statusFilts.size?false:matchesStatus(cam))&&parentHit;
  const shown=parentHit?available:vis;
  if(!selfHit&&!shown.length)return"";
  const hasKids=!!shown.length||!!cam._more;
  // Камера стоит и под сервером, и под его GPU (и в нескольких папках среза
  // «Детекторы»): раскрытие помним по месту, иначе вторая копия раскрывается сама.
  const ok=ctx?ctx+"|"+cam.id:cam.id;
  const op=hasKids&&(open.has(ok)||autoExpand());
  let h=`<div class="n ${rowOn(cam.id,ctx)}${slice==="det"?sliceParentClass(cam.id):""}" style="--l:${l}"${treeRowPick(cam.id,ctx)}${treeCtxAttr(cam.id)}${treeExpandMeta(ok,"node",hasKids)}>
    ${treeChevron(ok,"node",hasKids,op)}
    ${treeRowIcon(cam)}<span class="nm">${displayNameHtml(cam,q)}</span>${treeTail({cnt:treeCntHtml(slice==="det"?sliceParentCount(cam.id):available.length),acts:cam.id,ctx})}</div>`;
  if(op)h+=shown.map(d=>gdetrow(d,l+1,ctx,parentHit)).join("")+treeMoreRow(cam.id,l+1,ok);
  return h;
}
// Узкие срезы сохраняют домены и выбранную группировку, исключая остальные
// устройства, службы, GPU и промежуточные IP-серверы.
function sliceBranchRow(n,l,children,count,ctx){
  const hasKids=!!children||sliceUnread(n.id),op=hasKids&&(open.has(n.id)||autoExpand());
  return`<div class="n srv ${rowOn(n.id,ctx)}${sliceParentClass(n.id)}" style="--l:${l}"${treeRowPick(n.id,ctx)}${treeCtxAttr(n.id)}${treeExpandMeta(n.id,"dom",hasKids)}>
    ${treeChevron(n.id,"dom",hasKids,op)}${treeRowIcon(n)}<span class="nm">${treeNameCell(n,qval())}</span>${treeTail({cnt:treeCntHtml(count),acts:n.id,ctx})}</div>${op?children+treeMoreRow(n.id,l+1):""}`;
}
// Дерево среза выбирает место, а хранилища показывает таблица справа: серверы
// свёрнуты, сетевые хранилища собраны в одну строку сверху, серверы без хранилищ —
// в одну строку снизу. Своё состояние раскрытия: в других срезах серверы раскрыты иначе.
function archTreeRow(n,l,children,count,key,cls){
  const hasKids=!!children,op=hasKids&&(open.has(key)||autoExpand());
  const on=sel===n.id&&!(handOf(n,"domain")&&archTbl.kind==="net")?"on":"";
  return`<div class="n srv ${on}${cls||""}" style="--l:${l}"${treeRowPick(n.id)}${treeCtxAttr(n.id)}${treeExpandMeta(key,"dom",hasKids)}>
    ${treeChevron(key,"dom",hasKids,op)}${treeRowIcon(n)}<span class="nm" data-tip="${escHtml(locName(n))}">${treeNameCell(n,qval())}</span>${treeTail({cnt:treeCntHtml(count),acts:n.id})}</div>${op?children:""}`;
}
function archGroupRow(key,label,icon,count,children,click,on){
  const hasKids=!!children,op=hasKids&&(open.has(key)||autoExpand());
  return`<div class="n srv ${on?"on":""}" style="--l:1" ${onEv("click",...click)}${treeExpandMeta(key,"dom",hasKids)}>
    ${treeChevron(key,"dom",hasKids,op)}${ic(icon)}<span class="nm" data-tip="${escHtml(i18n(label))}">${i18n(label)}</span>${treeTail({cnt:treeCntHtml(count)})}</div>${op?children:""}`;
}
const archDomRead=new Set(),archDomDoneSet=new Set();
function archDomDone(did){return hwDone.archives||archDomDoneSet.has(did)}
async function archDomLoad(did){
  if(hwDone.archives||archDomRead.has(did))return;
  archDomRead.add(did);
  try{
    let cursor=null;
    do{
      // Хранилища домена — его и его серверов: профиль vms.archive/1 с отбором по домену
      const r=await API.get("/units",{implements:"vms.archive/1",domainId:did,limit:LIM.pageMax,cursor});
      r.items.forEach(u=>archAdd(unitRec(u)));
      cursor=r.nextCursor||null;
    }while(cursor);
  }catch(e){toast(problemText(e))}
  archDomDoneSet.add(did);
  if(slice==="arch"&&app==="hw"){renderTreeSoon();if(tab==="stor")gear()}
}
function treeArchives(){
  const q=qval();
  return scopedDomains().map(d=>{
    if(!archDomDone(d.id)){
      archDomLoad(d.id);
      return archTreeRow(d,0,`<div class="n n-more" style="--l:1"><span class="tw"></span><span class="nm sub">${i18n("Загрузка…")}</span></div>`,"",d.id);
    }
    const netList=domainArchives(d.id).filter(a=>matchesStatus(a)&&matchesSearch(a,q));
    const net=netList.length?archGroupRow("as:net:"+d.id,"Сетевые хранилища","asnet",netList.length,netList.map(a=>arow(a,2)).join(""),[["archGroupPick",`${d.id}`]],sel===d.id&&archTbl.kind==="net"):"";
    const withArch=[],bare=[];
    d.servers.forEach(s=>{
      const all=serverArchives(s.id),list=all.filter(a=>matchesStatus(a)&&matchesSearch(a,q));
      if(list.length)withArch.push(archTreeRow(s,1,list.map(a=>arow(a,2)).join(""),list.length,"as:"+s.id));
      else if(!statusFilts.size&&!all.length&&matchesSearch(s,q))bare.push(archTreeRow(s,2,"",0,"as:"+s.id));
      else if(!statusFilts.size&&all.length&&matchesSearch(s,q))withArch.push(archTreeRow(s,1,"",0,"as:"+s.id));
    });
    const empty=bare.length?archGroupRow("as:bare:"+d.id,"Серверы без хранилищ","unalloc",bare.length,bare.join(""),[["archGroupOpen",`${"as:bare:"+d.id}`]],false):"";
    const children=net+withArch.join("")+empty;
    return children||retainEmptySliceParents()||(!statusFilts.size&&matchesSearch(d,q))?archTreeRow(d,0,children,sliceParentCount(d.id),d.id):"";
  }).join("")+(statusFilts.size?"":archUnlinkedRow());
}
// Камеры без привязки к хранилищу: всегда внизу, при входе в срез свёрнуты
const AS_NOREC="as:norec";
function archNoLink(n){return handCam(n)&&(n._row?!!n._nr:!n.arch)}
function archUnlinked(did){return unrecordedCameras(did).filter(archNoLink)}
const archUnlinkedAsked=new Set();
// Отбор идёт волнами, и волна может принести мало камер: читаем, пока не наберём страницу.
// На малом наборе этого хватает на весь список, на большом — дальше по кнопке.
async function archUnlinkedRead(did){
  const start=archUnlinked(did).length;
  for(let i=0;i<10;i++){
    await treeLoad("servers",norecId(did));
    const b=treeBr.get("servers|"+norecId(did));
    if(!b||b.done||b.busy||archUnlinked(did).length-start>=LIM.pageMax)break;
  }
}
function archUnlinkedMore(did){
  const p=archUnlinkedRead(did).then(()=>{if(slice==="arch")renderTreeSoon()});
  renderTree();
  return p;
}
function archUnlinkedMoreRow(did){
  const b=treeBr.get("servers|"+norecId(did));
  if(!b||b.done)return"";
  return b.busy?`<div class="n n-more" style="--l:1"><span class="tw"></span><span class="nm sub">${i18n("Ищем дальше…")}</span></div>`
    :`<div class="n n-more n-more-go" style="--l:1" ${onEv("click",onEv.stop,["archUnlinkedMore",did])}><span class="tw"></span><span class="nm sub">${i18n("Искать дальше")}</span></div>`;
}
function archUnlinkedRow(){
  scopedDomains().forEach(d=>{
    if(archUnlinkedAsked.has(d.id))return;
    archUnlinkedAsked.add(d.id);
    // Первое чтение — из самой сборки дерева: строка ниже уже «Ищем дальше…» (чтение помечено сразу), отдельная
    // перерисовка посреди сборки не нужна; дочитанное — в кадр. В кадр — и вне «Хранилищ»: та же ветка «Без записи»
    // стоит под доменом во всех срезах «по серверам», и сборка для поиска места (revealSearch) читает её из чужого среза
    archUnlinkedRead(d.id).then(()=>{if(app==="hw")renderTreeSoon()}).catch(()=>{});
  });
  const q=qval(),doms=scopedDomains().map(d=>[d,archUnlinked(d.id).filter(c=>matchesStatus(c)&&matchesSearch(c,q))]).filter(([,l])=>l.length);
  if(!doms.length)return"";
  const op=open.has(AS_NOREC)||autoExpand();
  const cam=c=>`<div class="n ${rowOn(c.id)}" style="--l:1"${treeRowPick(c.id)}${treeCtxAttr(c.id)}><span class="tw"></span>${treeRowIcon(c)}<span class="nm" data-tip="${escHtml(locName(c))}">${treeNameCell(c,q)}</span>${treeTail({acts:c.id})}</div>`;
  const rows=doms.map(([d,l])=>(doms.length>1?`<div class="as-cap" style="--l:1">${escHtml(locName(d))}</div>`:"")+l.map(cam).join("")+archUnlinkedMoreRow(d.id)).join("");
  return`<div class="n srv as-norec-top" style="--l:0" ${onEv("click",["archGroupOpen",AS_NOREC])}${treeExpandMeta(AS_NOREC,"dom",true)}>
    ${treeChevron(AS_NOREC,"dom",true,op)}${ic("camera")}<span class="nm" data-tip="${escHtml(i18n("Камеры без архива"))}">${i18n("Камеры без архива")}</span>${treeTail({cnt:treeCntHtml(doms.reduce((x,[,l])=>x+l.length,0)+(doms.some(([d])=>archUnlinkedMoreRow(d.id))?"+":""))})}</div>${op?rows:""}`;
}
function archGroupOpen(key){open.add(key);renderTree()}
function archGroupPick(did){resetPage("astor:"+did);pick(did,{archKind:"net"})}
// Раскрыть в дереве ветку выбранного хранилища
function archSliceOpen(n){
  if(!n||slice!=="arch")return;
  if(!n||slice!=="arch")return;
  if(n.type==="archive")open.add(n.server?"as:"+n.server:"as:net:"+archDomainId(n));
  if(handOf(n,"server")&&!isUnallocated(n.id)&&!serverArchives(n.id).length)open.add("as:bare:"+domainOf(n.id)?.id);
  if(archNoLink(n))open.add(AS_NOREC);
  archTbl.kind="all";
}
// ── Срез «Хранилища»: таблица хранилищ места, выбранного в дереве ─────────
let archTbl={kind:"all",sort:"owner",desc:false};
function archScope(n){return slice==="arch"&&!!n&&(handOf(n,"domain")||(handOf(n,"server")&&!isUnallocated(n.id)))}
// Вкладка, которую пользователь выбрал в срезе у хранилища или у камеры без привязки:
// переход к другому объекту той же группы её сохраняет
const archSliceMem={};
function archSliceGroup(n){return!n||slice!=="arch"||archScope(n)?null:n.type==="archive"?"arch":archNoLink(n)?"rec":null}
function archSliceTab(n){if(!n||slice!=="arch")return null;if(archScope(n))return"stor";const g=archSliceGroup(n);return g?(tabMemPick(n,archSliceMem[g]&&{id:archSliceMem[g]})||g):null}
// Эти объекты остаются в срезе, даже когда их строки сейчас нет в дереве
function archStaysInSlice(n){return!!n&&(typeIn(n,["domain","archive","vol"])||(handOf(n,"server")&&!isUnallocated(n.id))||archNoLink(n))}
// Вошли с камеры или папки: показываем сервер этого объекта, иначе домен.
function archKeepSel(f){
  if(f&&(archScope(f.n)||f.n.type==="archive"||f.n.type==="vol"))return;
  const sv=f?srv(sel):null;
  selSet((sv&&!isUnallocated(sv.id)?sv.id:scopedDomains()[0]?.id)||domains[0]?.id||sel);
}
function archCreateBtn(n){return canCreateKind("archive")?`<button type="button" class="btn s" ${onEv("click",["addArchive",`${n.id}`])}>${lu("plus")}${i18n("Создать хранилище…")}</button>`:""}
function archTblItems(n){
  const list=handOf(n,"domain")?arch.filter(a=>archDomainId(a)===n.id):[...serverArchives(n.id),...domainArchives(domainOf(n.id)?.id)];
  return list.filter(matchesStatus);
}
// Неудачное чтение не повторяем на каждой перерисовке: она сама идёт после чтения
const archTblTried=new Set();
function archTblEnsure(n,list){
  const need=list.filter(a=>!archTblTried.has(a.id)&&((!hwDone.volumes&&!volsDone.has(a.id))||!archCamIds.has(a.id)));
  if(!need.length)return;
  need.forEach(a=>archTblTried.add(a.id));
  Promise.all(need.flatMap(a=>[volsEnsure(a).catch(()=>{}),archCamsLoad(a.id).catch(()=>{})])).then(()=>{
    need.forEach(a=>{if(archCamIds.has(a.id))archTblTried.delete(a.id)});
    if(app==="hw"&&slice==="arch"&&tab==="stor"&&sel===n.id){renderTreeSoon();gear()}
  });
}
function archUsedPct(a){return parseInt(archUsed(a),10)||0}
// Доля занятого у хранилища не известна: у всех томов нет usedPercent (правило 2 или absent без значения)
function archUsedOff(a){const v=archVols(a);return kindFieldOff("volume","usedPercent")||v.length>0&&v.every(x=>unitFieldAbsentOff("volume",x.id,"usedPercent"))}
function archTrouble(a){return archVols(a).some(v=>v.state==="error"||v.online===false)}
function archStateHtml(a){
  if(archTrouble(a))return`<span class="pf-st bad">${i18n("Ошибка тома")}</span>`;
  if(archVols(a).some(v=>v.state==="maint"))return`<span class="pf-st off">${i18n("Обслуживание")}</span>`;
  if(a.admits===false&&!nodeFieldOff(a,"admits"))return`<span class="pf-st off" data-tip="${i18n("Консоль не привязывает сюда новые камеры")}">${i18n("Не принимает")}</span>`;
  return`<span class="pf-st ok">${i18n("Работает")}</span>`;
}
function archOwnerCell(a,n){
  const ow=archOwner(a);if(!ow)return`<span class="as-sub">${i18n("Владелец не задан")}</span>`;
  const name=escHtml(locName(ow));
  return ow.id===n.id?name:`<button type="button" class="as-link" data-tip="${i18n("Открыть")}" ${onEv("click",onEv.stop,["pick",`${ow.id}`])}>${name}</button>`;
}
const ARCH_SORT={
  name:a=>locName(a),
  owner:a=>(a.server?"0":"1")+locName(archOwner(a)||{name:""}),
  used:a=>archUsedPct(a),
  days:a=>a.days??0,
  cams:a=>archCameras(a.id).length,
  state:a=>archTrouble(a)?0:a.admits===false?1:2
};
function archSort(k){if(archTbl.sort===k)archTbl.desc=!archTbl.desc;else{archTbl.sort=k;archTbl.desc=k==="used"}gear()}
function archTblKind(k,did){archTbl.kind=k;resetPage("astor:"+did);renderTree();gear()}
function archRowKey(id,e){
  if(e.key!=="Enter"||e.target.closest("button,a"))return;
  e.preventDefault();
  hwJumpFlashSet(true);pick(id);hwJumpFlashSet(false);
}
function archThHtml(k,label,num){
  const on=archTbl.sort===k;
  return`<th class="${num?"as-num":""}" aria-sort="${on?(archTbl.desc?"descending":"ascending"):"none"}"><button type="button" class="as-th ${on?"on":""} ${num?"as-num":""}" ${onEv("click",["archSort",k])}>${i18n(label)}${on?(archTbl.desc?" ↓":" ↑"):""}</button></th>`;
}
function archTableCard(n){
  const isDom=handOf(n,"domain"),title=isDom?"Хранилища домена":"Хранилища сервера",did=isDom?n.id:domainOf(n.id)?.id;
  if(did&&!archDomDone(did)){archDomLoad(did);return card(title,`<p class="sub">${i18n("Загрузка…")}</p>`)}
  const all=archTblItems(n);
  const own=all.filter(a=>!!a.server),netN=all.length-own.length,bad=all.filter(archTrouble);
  const pool=archTbl.kind==="srv"?own:archTbl.kind==="net"?all.filter(a=>!a.server):archTbl.kind==="bad"?bad:all;
  const sign=archTbl.desc?-1:1,val=ARCH_SORT[archTbl.sort];
  const items=[...pool].sort((x,y)=>{const a=val(x),b=val(y);return sign*(typeof a==="number"?a-b:String(a).localeCompare(String(b),"ru"))});
  const chip=(k,label,cnt,cls)=>`<button type="button" class="as-chip ${archTbl.kind===k?"on":""} ${cls||""}" aria-pressed="${archTbl.kind===k}" ${onEv("click",["archTblKind",k,`${n.id}`])}>${i18n(label)}<b>${cnt}</b></button>`;
  const chips=`<div class="as-chips">${chip("all","Все",all.length)}${chip("srv",isDom?"На серверах":"Этого сервера",own.length)}${chip("net",isDom?"Сетевые":"Сетевые домена",netN)}${bad.length?chip("bad","С ошибками",bad.length,"warn"):""}</div>`;
  // Отбор ничего не дал: кнопки отбора остаются, иначе из пустого отбора не выйти.
  if(!items.length){
    const why=all.length?"Нет хранилищ, которые подходят под отбор":statusFilts.size?"Нет хранилищ с выбранным статусом":isDom?"В домене нет хранилищ":"Хранилищ нет. Камеры сервера не записывают видео";
    return card(title,`${all.length||statusFilts.size?chips:""}<p class="sub">${i18n(why)}</p>`);
  }
  const shown=[];
  const tsKey="astor:"+n.id;
  const head=()=>`<thead><tr><th class="ts-td">${tsHead(tsKey,shown.map(a=>a.id),items.map(a=>a.id))}</th>${archThHtml("name","Хранилище")}${archThHtml("owner","Владелец")}${archThHtml("used","Занято")}${archThHtml("days","Срок",1)}${archThHtml("cams","Камер",1)}${archThHtml("state","Состояние")}</tr></thead>`;
  const html=listCard({
    key:"astor:"+n.id,
    title,
    items,
    text:a=>[locName(a),locName(archOwner(a)||{name:""}),archKindTag(a),...archVols(a).map(v=>v.disk)],
    mid:()=>chips,
    wrap:rows=>{const th=head();return`${tsBanner(tsKey)}<table class="as-tbl">${th}<tbody>${rows}</tbody></table>`},
    row:a=>{
      shown.push(a);
      const u=archUsedPct(a);
      return`<tr tabindex="0" class="${tsOn(a.id)?"ts-on":""}" ${onEv("click",["pick",`${a.id}`])} ${onEv("keydown",["archRowKey",`${a.id}`,onEv.event])}>
        <td class="ts-td">${tsChk(a.id,locName(a))}</td>
        <td class="as-nm"><span class="as-name" data-tip="${escHtml(locName(a))} · ${escHtml(archKindLabel(a))}">${archIcon(a)}<span>${escHtml(locName(a))}</span></span></td>
        <td data-tip="${escHtml(locName(archOwner(a)||{name:""}))}">${archOwnerCell(a,n)}</td>
        <td>${archUsedOff(a)?`<span class="as-num">${archSize(a)}</span>`:`<span class="as-use"><span class="as-bar ${u>=90?"bad":u>=75?"warn":""}"><i style="width:${u}%"></i></span><span class="as-num">${u}% ${i18n("из")} ${archSize(a)}</span></span>`}</td>
        <td class="as-num">${a.days!=null&&!nodeFieldOff(a,"retentionDays")?`${a.days} ${i18n("дн.")}`:"—"}</td>
        <td class="as-num">${archCameras(a.id).length}</td>
        <td>${archStateHtml(a)}</td>
      </tr>`;
    },
    ph:"Имя, сервер или диск…",
    unit:"хранилище|хранилища|хранилищ"
  });
  archTblEnsure(n,hwDone.archives?all:shown);
  return html;
}
function treeDetectors(){
  if(group()==="kind")return treeDetKinds();
  const cameras=[];walkAll(n=>{if(handCam(n)&&!treeHidQ(n))cameras.push(n)});
  const rows=(list,l,ctx)=>list.map(c=>gcamrow(c,camDetectors(c),l,ctx)).join("");
  const branch=(n,l,children)=>children||retainEmptySliceParents()||(treeUnread(n.id)&&!statusFilts.size&&!filtDoneAll())||(!statusFilts.size&&qval()&&matchesSearch(n,qval()))?sliceBranchRow(n,l,children,sliceParentCount(n.id)):"";
  function folderRow(f,l){
    if(treeHidQ(f))return"";
    const direct=[];walk(n=>{if(handCam(n))direct.push(n)},treeFolderNodes(f));
    const children=(f.folders||[]).map(x=>folderRow(x,l+1)).join("")+rows(direct,l+1,"f:"+f.id);
    return branch(f,l,children);
  }
  return scopedDomains().map(d=>{
    let children="";
    // Строки кэша без полей: детекторы видны по родителю и по раскрытию
    if(group()==="folder"){
      children=domainFolders(d.id).map(f=>folderRow(f,1)).join("");
      // Папка, которую знает только поиск (treeHidQ), без отбора не в счёт: камера стоит под доменом, как до поиска
      children+=rows(cameras.filter(c=>deviceDomain(c.id)===d.id&&!treeFoldersOf(c.id).some(f=>!treeHidQ(f)&&!treeHidQIn(f,c.id))),1);
    }else{
      children=d.servers.map(s=>{
        const list=cameras.filter(c=>srv(c.id)?.id===s.id),body=rows(list,2);
        return branch(s,1,body);
      }).join("");
      children+=rows(cameras.filter(c=>!srv(c.id)&&deviceDomain(c.id)===d.id),1);
    }
    return branch(d,0,children);
  }).join("");
}
function gpurow(sv,l){
  const q=qval(),node=gpuNode(sv),ctx="gpu:"+sv.id;
  const list=gpuCameras(sv.id);
  // В срезе «Серверы» GPU показан строкой состава, без камер и детекторов.
  const children=slice==="srv"?"":list.map(x=>gcamrow(x.cam,x.dets,l+1,ctx)).join("");
  const selfHit=(slice==="srv"||!statusFilts.size)&&matchesStatus(node)&&matchesText(q,locName(node),"gpu");
  if(!selfHit&&!children)return"";
  const hasKids=!!children;
  const op=hasKids&&(open.has(node.id)||autoExpand());
  let h=`<div class="n srv gpu ${sel===node.id?"on":""}${sliceParentClass(node.id)}" style="--l:${l}"${treeRowPick(node.id)}${treeExpandMeta(node.id,"srv",hasKids)}>
    ${treeChevron(node.id,"srv",hasKids,op)}
    ${ic("gpu")}<span class="nm">${hlText(locName(node),selfHit?q:"")}</span>${treeTail({cnt:treeCntHtml(hasSliceContext()?sliceParentCount(node.id):list.length)})}</div>`;
  if(op)h+=children;
  return h;
}
// Хранилище в дереве — строка без детей: камеры стоят под сервером, а что
// пишется в хранилище, видно по счётчику и во вкладке «Устройства». Тома —
// в карточке хранилища.
function arow(a,l){
  if(slice==="acfa"||slice==="det")return"";
  const q=qval(),inventory=slice==="srv"||slice==="arch";
  const allCams=archCameras(a.id),cams=allCams.filter(selfInView);
  // Статус отбирает объекты среза: хранилище — объект только в описи
  const selfHit=(inventory||!statusFilts.size)&&matchesStatus(a)&&matchesSearch(a,q);
  const children="";
  if(!selfHit&&!children)return"";
  const hasKids=!!children;
  const op=hasKids&&(open.has(a.id)||autoExpand());
  // В описи камеры не «в срезе», но сколько их пишется в хранилище — видно.
  const cnt=slice==="arch"&&!hwDone.archives&&!archCamIds.has(a.id)?"":inventory?allCams.length:hasSliceContext()?sliceParentCount(a.id):cams.length;
  let h=`<div class="n srv stor ${sel===a.id?"on":""}${inventory?"":sliceParentClass(a.id)}${treeRenameId===a.id?" renaming":""}" style="--l:${l}"${treeRowPick(a.id)}${treeCtxAttr(a.id)}${treeExpandMeta(a.id,"srv",hasKids)}>
    ${hasKids?treeChevron(a.id,"srv",hasKids,op):'<span class="tw"></span>'}
    ${ict(archIconKey(a))}${treeRenameId===a.id?treeNameCell(a,q):`<span class="nm" data-tip="${escHtml(locName(a))} · ${escHtml(archKindLabel(a))}">${hlText(locName(a),selfHit?q:"")}</span>`}${treeTail({cnt:treeCntHtml(cnt),acts:a.id})}</div>`;
  if(op)h+=children;
  return h;
}
// Камеры, для которых запись не настроена: сводный список по домену (под своим
// сервером они тоже стоят)
function norow(d,l){
  const q=qval(),cams=norecList(d.id).filter(selfInView),vis=cams.filter(c=>matchesSearch(c,q));
  const n=norecNode(d.id);
  if(statusFilts.size&&!cams.length&&!sliceUnread(n.id))return"";
  const selfHit=matchesText(q,locName(n));
  if(!selfHit&&!vis.length)return"";
  const hasKids=!!cams.length||(statusFilts.size?sliceUnread(n.id):treeUnread(n.id));
  const op=hasKids&&(open.has(n.id)||(autoExpand()&&!!vis.length));
  let h=`<div class="n srv norec ${sel===n.id?"on":""}${sliceParentClass(n.id)}" style="--l:${l}"${treeRowPick(n.id)}${treeExpandMeta(n.id,"dom",hasKids)}>
    ${treeChevron(n.id,"dom",hasKids,op)}
    ${ic("norec")}<span class="nm">${locName(n)}</span>${treeTail({cnt:groupCntHtml(n.id,cams.length)})}</div>`;
  if(op)h+=vis.map(c=>scamrow(c,l+1,"norec:"+d.id)).join("")+treeMoreRow(n.id,l+1);
  return h;
}
function treeServers(){return scopedDomains().map(d=>drow(d)).join("")}
// Пункт «Опций» и раздел журнала в дереве
function optGo(id){sysSet(id);tabSet("gen");paint()}
// logGo — в разделе «Журнал: экран, панель слева и поле в шапке»
let optLastQ="";
function treeOpts(){const q=qval();if(q!==optLastQ){optLastQ=q;if(app==="sys")queueMicrotask(sysUI)}
  // Группы как у Axxon One: «Рабочее место», «Домен», затем «Лицензии». Поиск ищет и в опциях страницы: число — сколько опций нашлось
  return OPT_GROUPS.map(g=>{const rows=sysOpts.filter(o=>o.g===g.id).map(o=>{const hits=optPageHits(o,q).length,own=matchesText(q,o.n,o.kw||"");
      if(q&&!own&&!hits)return"";
      return`<div class="n ${sys===o.id?"on":""}" data-go="opt:${o.id}" ${onEv("click",["optGo",o.id])}><span class="tw"></span><span class="ici">${lu(o.i)}</span><span class="nm">${hlText(o.n,q)}</span>${q&&!own&&hits?`<span class="op-tcnt" data-tip="${escHtml(i18n("Найдено опций"))}">${hits}</span>`:""}</div>`}).join("");
    return rows?`${g.id==="lic"?"":`<div class="op-tg">${i18n(g.n)}</div>`}${rows}`:""}).join("")||`<div class="n n-more"><span class="tw"></span><span class="nm sub">${i18n("Ничего не найдено")}</span></div>`}
// ── Обучение: темы и главы демо ─────────────────────────────────────────────
// Раздел открывает сам человек: без автозапуска. Содержание — assets/tour-demos.js, движок — assets/tour.js.
// Показ идёт в учебном режиме (?demo): перезагрузка на встроенном сервере, настоящая система не участвует.
// В сборке для консоли сервер показа грузится только при ?demo; с --without-learn движка и раздела нет.
// Адрес в разделе — ID (Tour.ID): «home», тема «rules», глава «rules.simple». Номер в массиве — не адрес.
let learnSel="home";
function learnSelSet(v){return learnSel=v}
const learnOpen=new Set();
function learnTopics(){return window.Tour?.topics||[]}
function learnShown(){return!!window.Tour&&(window.Tour.lazy||typeof ConsolemServer!=="undefined")}
// {k, tp, c, ch}: k и c — номера на этой странице (соседние главы), tp и ch — тема и глава по ID; нет такой — null
function learnParse(id){
  const s=String(id),dot=s.indexOf("."),hit=window.Tour?.find?.(dot<0?s:s.slice(0,dot),dot<0?null:s)||null;
  return{k:hit?hit.k:null,tp:hit?.topic||null,c:hit?.c??null,ch:hit?.chapter||null};
}
function learnTitle(id){const{tp,ch}=learnParse(id);return ch?i18n(ch.title):tp?i18n(tp.title):""}
function learnCount(n,forms){return`${n} ${i18n(plural(n,forms))}`}
function learnMins(s){return`${i18n("около")} ${Math.max(1,Math.round(s/60))} ${i18n("мин")}`}
function learnSelect(id){learnSel=id;const{tp}=learnParse(id);if(tp)learnOpen.add(tp.id);paint()}
function learnTree(id){
  const{tp,ch}=learnParse(id);
  if(tp&&!ch&&learnSel===id){if(learnOpen.has(tp.id))learnOpen.delete(tp.id);else learnOpen.add(tp.id);paint();return}
  learnSelect(id);
}
function learnToggle(tid){if(learnOpen.has(tid))learnOpen.delete(tid);else learnOpen.add(tid);renderTree()}
// Переход по ссылке моргает на месте прихода: заголовок и строка дерева
function learnLink(id){
  navMark();
  if(app!=="learn"&&!setApp("learn"))return;
  learnSelect(id);
  accFlash(()=>[document.querySelector(".hd h1"),document.querySelector("#tree .n.on")].filter(Boolean));
}
// #learn=rules или #learn=rules.simple: сюда возвращает выход из показа. Главы нет — её тема, темы нет — первый экран
// раздела; ближайшую по номеру консоль не берёт. Прежний адрес по номерам (#learn=2.1) — тоже первый экран: номер не ID
function learnFromHash(){
  if(window.Tour?.demo)return;
  const m=/^#learn=([\w.-]+)$/.exec(location.hash);if(!m||!learnShown())return;
  const u=new URL(location.href),lang=u.searchParams.get("lang");
  u.searchParams.delete("lang");
  history.replaceState(history.state,"",u.pathname+u.search);
  if(lang==="en")setUiLang("en");
  const want=m[1],{tp,ch}=want==="home"?{}:learnParse(want);
  learnSel=ch?ch.id:tp?tp.id:"home";if(tp)learnOpen.add(tp.id);setApp("learn");
  accFlash(()=>[document.querySelector(".hd h1"),document.querySelector("#tree .n.on")].filter(Boolean),true);
  if(want!=="home"&&learnSel!==want)toast(i18n(tp?"Такой главы нет в этой теме. Консоль открыла тему":"Такой темы нет в учебном каталоге. Консоль открыла раздел «Обучение»"));
}
// Показ — в этой же вкладке, только по кнопке человека и после предупреждения: на время показа рабочих тревог здесь нет,
// данные учебные. Полоса «Учебные данные» видна весь показ, выход возвращает рабочий адрес (assets/tour.js, Tour.play)
function learnPlay(tid,cid){
  if(!window.Tour?.url(tid,cid)){toast(i18n("Такой главы нет в учебном каталоге этой консоли"));return}
  if(window.Tour.demo){window.Tour.play(tid,cid);return}
  askConfirm("Запустить учебный показ?",i18n("Показ работает на учебных данных и не меняет настоящую систему. Полоса «Учебные данные» видна весь показ. Чтобы вернуться к работе, нажать «Выйти из учебных данных»."),
    i18n("На время показа эта вкладка не получает рабочие тревоги и события."),i18n("Запустить показ"),()=>window.Tour.play(tid,cid),{rawMsg:true});
}
function treeLearn(){
  const q=qval();
  let h=matchesText(q,i18n("С чего начать"))?`<div class="n ${learnSel==="home"?"on":""}" data-go="learn:home" ${onEv("click",["learnTree","home"])}><span class="tw"></span><span class="ici">${lu("graduation-cap")}</span><span class="nm">${hlText(i18n("С чего начать"),q)}</span></div>`:"";
  learnTopics().forEach(tp=>{
    const chs=tp.chapters.filter(c=>matchesText(q,i18n(c.title),i18n(tp.title)));
    if(!chs.length)return;
    const op=learnOpen.has(tp.id)||!!q;
    h+=`<div class="n ${learnSel===tp.id?"on":""}" data-go="learn:${escHtml(tp.id)}" ${onEv("click",["learnTree",tp.id])}><span class="tw" ${onEv("click",onEv.stop,["learnToggle",tp.id])}>${op?TW_OPEN:TW_SHUT}</span><span class="ici">${lu("book-open")}</span><span class="nm">${hlText(i18n(tp.title),q)}</span>${treeCntHtml(tp.chapters.length)}</div>`;
    if(op)h+=chs.map(c=>`<div class="n ${learnSel===c.id?"on":""}" style="--l:1" data-go="learn:${escHtml(c.id)}" ${onEv("click",["learnTree",c.id])}><span class="tw"></span><span class="ici">${lu("play")}</span><span class="nm">${hlText(i18n(c.title),q)}</span></div>`).join("");
  });
  return h||`<div class="sub rl-none">${i18n("Ничего не найдено")}</div>`;
}
function learnCrumbs(parts){return parts.map(([id,t],i)=>i===parts.length-1?`<span class="cr-it cr-last"><span class="cr-cur">${escHtml(t)}</span></span>`:`<button type="button" class="as-link" ${onEv("click",["learnLink",id])}>${escHtml(t)}</button><span class="sub lrn-sep" aria-hidden="true">›</span>`).join("")}
function learnPlayBtn(tid,cid,label,pri=true){return`<button type="button" class="btn ${pri?"pri":""} s" ${onEv("click",["learnPlay",tid,cid])}>${lu("play")}${i18n(label)}</button>`}
function learnUI(){
  const{tp,c,ch}=learnParse(learnSel);
  if(ch){
    const steps=tp.steps.slice(ch.from,ch.to+1),prev=tp.chapters[c-1],next=tp.chapters[c+1];
    paintMain(mainHd(learnCrumbs([["home",i18n("Обучение")],[tp.id,i18n(tp.title)],[learnSel,i18n(ch.title)]]),i18n(ch.title),"",null,learnPlayBtn(tp.id,ch.id,"Смотреть"))+
      `<div class="sc lrn"><p class="lrn-why">${escHtml(i18n(ch.why))}</p>
      <p class="sub lrn-meta">${learnCount(steps.length,"шаг|шага|шагов")} · ${learnMins(ch.secs)} · ${i18n("на учебных данных")}${uiLang==="ru"?"":` · ${i18n("показ на русском языке")}`}</p>
      <div class="card"><div class="ch">${i18n("Что покажем")}</div><ol class="lrn-steps">${steps.map(s=>`<li>${escHtml(i18n(s.say))}</li>`).join("")}</ol></div>
      <div class="lrn-nav">${prev?`<button type="button" class="as-link" ${onEv("click",["learnLink",prev.id])}>‹ ${escHtml(i18n(prev.title))}</button>`:"<span></span>"}${next?`<button type="button" class="as-link" ${onEv("click",["learnLink",next.id])}>${escHtml(i18n(next.title))} ›</button>`:""}</div></div>`);
    return;
  }
  if(tp){
    paintMain(mainHd(learnCrumbs([["home",i18n("Обучение")],[tp.id,i18n(tp.title)]]),i18n(tp.title),"",null,learnPlayBtn(tp.id,null,"Смотреть всю тему"))+
      `<div class="sc lrn"><p class="lrn-why">${escHtml(i18n(tp.why))}</p>
      <p class="sub lrn-meta">${learnCount(tp.chapters.length,"глава|главы|глав")} · ${learnMins(tp.secs)} · ${i18n("на учебных данных")}${uiLang==="ru"?"":` · ${i18n("показ на русском языке")}`}</p>
      <div class="card"><table class="lrn-tbl"><colgroup><col class="lrn-c1"><col><col class="lrn-c3"><col class="lrn-c4"></colgroup>
      <tr><th>${i18n("Глава")}</th><th>${i18n("Зачем это нужно")}</th><th>${i18n("Время")}</th><th></th></tr>
      ${tp.chapters.map(x=>`<tr><td><button type="button" class="as-link" ${onEv("click",["learnLink",x.id])}>${escHtml(i18n(x.title))}</button></td><td class="sub">${escHtml(i18n(x.why))}</td><td class="sub">${learnMins(x.secs)}</td><td>${learnPlayBtn(tp.id,x.id,"Смотреть",false)}</td></tr>`).join("")}</table></div></div>`);
    return;
  }
  paintMain(mainHd("",`<span class="hd-ic">${lu("graduation-cap")}</span>${i18n("Обучение")}`,"")+
    `<div class="sc lrn"><p class="lrn-why">${i18n("Посмотреть, как работает консоль. Курсор сам выполняет задачу в настоящем интерфейсе. Подпись объясняет, что происходит и для чего.")}</p>
    <div class="lrn-facts">
      <div><b>${i18n("Ничего не сломается")}</b><span class="sub">${i18n("Показ использует учебные данные. Показ не изменяет настоящую систему, ваши настройки и черновики.")}</span></div>
      <div><b>${i18n("Показом управляете вы")}</b><span class="sub">${i18n("Пауза, шаг назад и вперёд, скорость. Клавиша Esc закрывает показ.")}</span></div>
      <div><b>${i18n("Можно попробовать самому")}</b><span class="sub">${i18n("После главы страница остаётся на учебных данных. Можно нажимать что угодно.")}</span></div>
    </div>
    <div class="lrn-grid">${learnTopics().map(t=>`<div class="card lrn-topic"><button type="button" class="as-link lrn-t" ${onEv("click",["learnLink",t.id])}>${escHtml(i18n(t.title))}</button><p class="sub">${escHtml(i18n(t.why))}</p><div class="lrn-foot"><span class="sub">${learnCount(t.chapters.length,"глава|главы|глав")} · ${learnMins(t.secs)}</span>${learnPlayBtn(t.id,null,"Смотреть")}</div></div>`).join("")}</div></div>`);
}
// treeLog — в разделе «Журнал: экран, панель слева и поле в шапке»

function tabsFor(n){
  // Своя страница подсистемы заменяет вкладки вида, вкладки механизма остаются (у объекта по схеме их нет)
  if(suiPage(n))return[["gen","Настройка"]].concat(isSchemaNode(n)?[]:tabsForHand(n).filter(([id])=>SUI_MECH_TABS.has(id)));
  if(isSchemaNode(n))return schemaTabs(n);
  // Базовая форма — вкладки по x-ui-tab схемы вида, как у незнакомого вида; без карточки экрана (cardMissing) — она же,
  // кроме экранов ядра поверх узла (cardCoreView): их вкладки — в tabsForHand
  if(cardMissing(n)&&!cardCoreView(n)||cardFormAll(n))return baseTabs(n);
  return tabsForHand(n);
}
function tabsForHand(n){
  if(archScope(n))return edgeOn()?[["stor","Хранилища"],["edges","Встроенные хранилища"],["gen","Общие"]]:[["stor","Хранилища"],["gen","Общие"]];
  if(n.type==="unalloc")return[];
  if(handOf(n,"server")&&isUnallocated(n.id))return[["gen","Общие"],["topo","Топология"]];
  // Хранилище открывают ради камер, что в него пишут: «Устройства» — первая
  // вкладка и открывается по умолчанию, параметры и тома — во второй.
  // Вид, на который камеры не привязываются (карта сервера, инциденты), — только параметры и тома.
  // «Встроенные хранилища» — карты и диски устройств сервера, откуда сервер забирает записи сюда
  if(n.type==="norec"||n.type==="nofolder"||n.type==="gpu"||handOf(n,"det"))return[];
  if(n.type==="found"||n.type==="founddev")return[];

  {const t=cardTabs(n);if(t)return t}
  // Регистратор (прототип 65): вкладки как у камеры. «Каналы» — таблица его камер и каналов вместо списка «Дочерние»
  return[["gen","Основные"]];
}
// Вкладка карточки. Консоль запоминает вкладку, которую пользователь выбрал щелчком,
// отдельно для каждого типа объекта, и последнюю выбранную вкладку вообще.
// Следующий объект открывается:
//   1) на вкладке, выбранной у его типа;
//   2) иначе — на последней выбранной вкладке, если у объекта есть вкладка с тем же ключом
//      («Архив» камеры и IP-сервера — "rec");
//   3) иначе — на первой вкладке.
// Вкладки формы по схеме ("sf1"…) пронумерованы по порядку, поэтому их сравниваем по подписи.
// Память живёт до перезагрузки страницы.
const tabMemByType=new Map();
let tabMemLast=null;
function tabMemKey(n){return n?nodeKind(n)||n.type:null}
// Вкладки базовой формы помнятся отдельно: выбор в ней не стирает вкладку настройки (из прототипа 77)
function tabMemKeyF(n){return n?(cardFormAll(n)?"all:":"")+tabMemKey(n):null}
function tabGo(id){
  tabSet(id);
  const n=find(sel)?.n,t=n&&tabsFor(n).find(([k])=>k===id);
  const m={id,label:t?t[1]:null};
  tabMemLast=m;
  if(n&&t)tabMemByType.set(tabMemKeyF(n),m);
  {const g=t&&archSliceGroup(n);if(g)archSliceMem[g]=id}
  gear();
}
// Первая вкладка без смены запомненной (пункт «Изменить выбранные» в меню дерева)
function tabFirst(){tabSet("gen");gear()}
function tabMemPick(n,m){
  if(!n||!m)return null;
  const sf=/^sf\d+$/.test(m.id);
  // Строка перечня ещё без полной записи: вкладки известны после загрузки, gear() поправит
  if(n._row)return sf?null:m.id;
  const t=tabsFor(n).find(sf?([,l])=>l===m.label:([k])=>k===m.id);
  return t?t[0]:null;
}
// Вкладка, выбранная у типа объекта (без последней выбранной вообще)
function tabTypeKeep(n){return tabMemPick(n,tabMemByType.get(tabMemKeyF(n)))}
function tabKeep(n){
  if(!n)return"gen";
  return tabTypeKeep(n)||tabMemPick(n,tabMemLast)||"gen";
}
// Вкладка объекта, который открывают вместо текущего: вкладка среза важнее памяти (как в pick).
// Вызывать до смены sel: flDomainTab смотрит, откуда пришли.
function tabOpen(n){return archSliceTab(n)||(n?flDomainTab(n):null)||(slice==="det"&&handCam(n)?"det":tabKeep(n))}
let gear=function(){
  if(dc?._vAct){dc._vAct=0;renderDetCreate();return}
  ruleIdxDrop();
  if(bulkActive()&&!bulkPeek){paintMain(bulkCardHtml());return}
  if(detListOn()){paintMain(detListHtml());return}
  const f=find(sel);if(!f){paintMain(`<div class='sc'>${i18n("Выбрать объект в дереве")}</div>`);return}
  const n=f.n,tabs=tabsFor(n);
  // Строка перечня: полная запись читается по клику, коротко показываем загрузку
  if(n._row){
    paintMain(mainHd(crumbsHtml(sel),objectTitle(n),"","","",true)+`<div class="sc sub">${i18n("Загрузка…")}</div>`);
    hwFull(sel).then(()=>{if(sel===n.id)gear()}).catch(e=>toast(problemText(e)));
    return;
  }
  if(n.type==="archive")archCamsLoad(n.id);
  if(n.type==="archive")volsEnsure(n).then(()=>{}).catch(()=>{});
  if(handOf(n,"domain"))domainFresh(n);
  if(handOf(n,"server"))serverArchives(n.id).forEach(a=>volsEnsure(a).catch(()=>{}));
  if(handOf(n,"eventsrc")&&tab==="words")tabSet("overlay"); // прежняя вкладка «Подсветка» теперь внутри «Титров»
  if(tabs.length&&!tabs.some(([id])=>id===tab))tabSet(tabs[0][0]);
  const csOpen=(n.type==="camera"||handOf(n,"ipsrv"))&&!isSchemaNode(n)?csOpenTabs(n):new Set();
  const tabsH=tabs.map(([id,x])=>`<button class="tab ${tab===id?"on":""}" data-tab="${id}" ${onEv("click",["tabGo",id])}>${i18n(x)}${csOpen.has(id)?`<span class="tab-dot" role="img" data-tip="${i18n("На этой вкладке вы не закончили правку блока")}" aria-label="${i18n("На этой вкладке вы не закончили правку блока")}"></span>`:""}</button>`).join("");
  // Слева направо — вход добавления устройств (он один, остальное — стрелкой рядом);
  // дальше собственные действия объекта, а звезда последней и без подписи.
  const addBtn=(handOf(n,"folder")?folderAddBtn():slice==="arch"?archCreateBtn(n)+(n.type==="archive"||n.type==="vol"?inspectorAddBtn(n):""):(lanHost(n)||n.type==="found")?addSplitBtn(n):inspectorAddBtn(n))+schemaRootBtn(n)+bulkCopyBtn(n)+detDeleteBtn(n)+cardMoreBtn(n)+favCardBtn(n)+fullCardBtn();
  const scClass=n.type==="unalloc"?"sc sc-unalloc":"sc";
  xpropsEnsure(n);
  cardEnsureBase(n);
  const all=cardFormAll(n);
  paintMain(mainHd(flUpBtn(n)+bulkPeekCrumbHtml()+crumbsHtml(sel),objectTitle(n),"",tabsH,addBtn,true)+pendDelNoteHtml(n)+`<div class="${scClass}${pendingDelHas(n.id)?" pend-ro":""}"${pendingDelHas(n.id)?" inert":""}>${hiddenByFilterNoteHtml()}${cardOpFailHtml(n)}${tab==="stor"?"":objectStatusNotesHtml(n)}${!all&&suiFailed(n)&&tab===tabs[0]?.[0]?suiFailHtml(n):""}${all?baseFormHtml(n,tab):form(n)}</div>`+cardFootHtml());
  if(n.type==="found")renderDeviceWizard();  // панель живёт в разметке, которую только что вставили
  if(!all&&tab==="topo"&&(handOf(n,"domain")||handOf(n,"server")))g7Start(n);else if(G7.raf)g7Stop();
};
function gearSet(f){return gear=f}
// Таблица строится по папке (раздел «Устройства») либо по серверу (службы)
function tableNode(){
  const f=find(sel);if(!f)return null;
  if(handOf(f.n,"folder")){
    // Таблица — плоский список: объекты папки и всех вложенных
    const devs=[...folderDeviceIds(f.n)].map(id=>find(id)?.n).filter(Boolean);
    return{id:f.n.id,name:f.n.name,type:"folder",devices:devs};
  }
  if(handOf(f.n,"server"))return f.n;
  return null;
}
// ── Постраничный показ ─────────────────────────────────────────────────────
// Список на сотни строк одинаково тяжёл и для глаза, и для отрисовки. Размер
// страницы общий на всё окно — его подбирают один раз под свой экран. Номер
// страницы свой у каждого списка и помнится по объекту: вернувшись к серверу,
// попадаешь туда же, откуда ушёл.
const PAGE_SIZES=[10,25,50,100,200];
let pageSize=(()=>{try{const v=parseInt(localStorage.getItem("cfg.pageSize"),10);return PAGE_SIZES.includes(v)?v:10}catch(e){return 10}})();
const pageNo={};
function pageLast(total){return Math.max(1,Math.ceil(total/pageSize))}
function pageCur(key,total){return Math.min(Math.max(1,pageNo[key]||1),pageLast(total))}
function pageSlice(key,list){
  const from=(pageCur(key,list.length)-1)*pageSize;
  return list.slice(from,from+pageSize);
}
function resetPage(key){delete pageNo[key]}
function pageRepaint(how){
  if(how==="disc"){gear();discSync(sel);return}
  if(how==="acfa"){repaintTbl(how);return}
  if(how==="acc"){accUI();return}
  if(how==="accimp"){accImpRender();return}
  // Нераспределённые живут и в карточке, и в мастере — перерисовывать нужно то
  // из двух, что сейчас на экране, поэтому домен едет прямо в признаке.
  if(how&&how.startsWith("unalloc:")){redrawUnalloc(how.slice(8));return}
  gear();
}
function setPage(key,p,how){pageNo[key]=p;pageRepaint(how)}
function setPageSize(v,how){
  pageSize=PAGE_SIZES.includes(+v)?+v:PAGE_SIZES[1];
  try{localStorage.setItem("cfg.pageSize",String(pageSize))}catch(e){}
  pageRepaint(how);
}
// Страницу режем по строкам верхнего уровня вместе с их поддеревом: обход
// прямой, поэтому группа — это отрезок до следующей строки нулевого уровня.
// Оторвать дочерние камеры регистратора от него самого нельзя.
function pageGroups(key,rows){
  const groups=[];
  rows.forEach(r=>{if(!r.depth||!groups.length)groups.push([r]);else groups[groups.length-1].push(r)});
  return{rows:pageSlice(key,groups).flat(),total:groups.length};
}
// Страницы вокруг текущей плюс края; null — разрыв нумерации.
function pageNums(cur,last){
  if(last<=7)return Array.from({length:last},(_,i)=>i+1);
  const want=new Set([1,last,cur,cur-1,cur+1]);
  if(cur<=4)[2,3,4,5].forEach(p=>want.add(p));
  if(cur>=last-3)[last-1,last-2,last-3,last-4].forEach(p=>want.add(p));
  const list=[...want].filter(p=>p>=1&&p<=last).sort((a,b)=>a-b);
  const out=[];
  list.forEach((p,i)=>{if(i&&p-list[i-1]>1)out.push(null);out.push(p)});
  return out;
}
// Постоянная высота страницы. Листалка помечает себя data-pg="число строк на странице|ключ"; область строк — предыдущий
// брат подвала (.tfoot) или .pg-rows — тянется до pageSize строк по средней высоте строки (min-height), поэтому
// последняя неполная страница и «Ничего не найдено» не схлопывают карточку и листалка не прыгает. Список на одну
// страницу без «Показать ещё» не помечается. Строки на странице считаются в тех единицах, в каких режет pageSlice
// (у таблиц с группами — группы). Делает MutationObserver (микрозадача — до кадра), чтобы не править каждый список.
const pgAvg={},pgU={},pgS={},pgHold={};
function pgMark(key,total,last,more){
  // Высота держится, пока человек в этом списке: поиск или фильтр, сузившие список до одной страницы, её не снимают
  // (pgHold стоит с первой полной страницы и снимается при выходе из списка, pgFix, и при смене размера страницы)
  const full=total&&(last>1||more);
  if(full)pgHold[key]=true;
  if(!full&&!(pgHold[key]&&pgS[key]===pageSize)&&!(!total&&pgAvg[key]))return"";
  const cur=pageCur(key,total),n=total?Math.min(total,cur*pageSize)-(cur-1)*pageSize:0;
  return`" data-pg="${n}" data-pgk="${escHtml(key)}`;
}
function pgFix(){
  const seen=new Set();
  document.querySelectorAll("[data-pg]").forEach(el=>{
    seen.add(el.dataset.pgk);
    const foot=el.closest(".tfoot"),box=foot&&(foot.parentNode.querySelector(":scope>.pg-rows")||foot.previousElementSibling);
    if(!box)return;
    const n=el.dataset.pg,key=el.dataset.pgk,rows=box.querySelector("tbody")||box,units=+n;
    const sig=pageSize+":"+n+":"+box.childElementCount+":"+rows.childElementCount;
    if(el._pgSig===sig&&box.style.minHeight===el._pgMin)return;
    box.style.minHeight="";
    // Область, высоту которой задаёт контейнер (flex-область или прокрутка внутри неё), не растягиваем: inline min-height
    // перебил бы min-height:0 и вытолкнул подвал. Таблица камер с overflow:auto сюда не попадает — её растягиваем.
    const cs=getComputedStyle(box);
    if(cs.maxHeight!=="none"||parseFloat(cs.flexGrow)>0||box.scrollHeight>box.clientHeight+1){el._pgSig=sig;el._pgMin="";return}
    const hdr=[...box.querySelectorAll(".gtbl-h,.gtbl-f")].reduce((t,x)=>t+(x.parentNode===box||x.closest("table")?0:x.offsetHeight),0);
    const rowsH=rows===box?box.offsetHeight-hdr:rows.offsetHeight,chrome=box.offsetHeight-rowsH;
    // Средняя высота — по самой полной из виденных страниц: одна строка последней страницы даёт грубую оценку
    if(units&&(units>=(pgU[key]||0)||pgS[key]!==pageSize)){pgAvg[key]=rowsH/units;pgU[key]=units;pgS[key]=pageSize}
    const avg=pgAvg[key],want=avg?Math.ceil(Math.max(box.offsetHeight,chrome+avg*pageSize)):0;
    box.style.minHeight=want?want+"px":"";
    el._pgSig=sig;el._pgMin=box.style.minHeight;
  });
  Object.keys(pgHold).forEach(k=>{if(!seen.has(k))delete pgHold[k]});
}
if(window.MutationObserver)new MutationObserver(pgFix).observe(document.body,{childList:true,subtree:true});
// 1 устройство, 2 устройства, 5 устройств — формы задаются через «|».
function plural(n,forms){
  const f=String(forms).split("|"),a=Math.abs(n)%100,b=a%10;
  if(a>10&&a<20)return f[2];
  if(b>1&&b<5)return f[1];
  return b===1?f[0]:f[2];
}
// Единицу счёта называем словом: в заголовке карточки счётчик камер, а здесь —
// строк верхнего уровня, и без подписи разница в числах выглядит ошибкой.
// more — список прочитан не весь: к числу «+», за итогом — кнопка «Показать ещё» (разметка вызывающего).
// Кнопка — слева, за итогом: листалка справа не сдвигается, когда меняется ширина итога
function pagerHtml(key,total,how,unit,more){
  const last=pageLast(total),cur=pageCur(key,total);
  const from=total?(cur-1)*pageSize+1:0,to=Math.min(total,cur*pageSize);
  const word=unit?" "+i18n(plural(total,unit)):"";
  const info=(total
    ?`${i18n("Показано:")} ${from}–${to} ${i18n("из")} ${total}${more?"+":""}${word}`
    :i18n(more?"В прочитанной части записей нет":"Нет записей"))+"</span>"+(more||"");
  const sizeSel=`<label class="pg-size">${i18n("На странице")}
    <select ${onEv("change",["setPageSize",onEv.value,`${how}`])}>${PAGE_SIZES.map(v=>`<option value="${v}" ${v===pageSize?"selected":""}>${v}</option>`).join("")}</select></label>`;
  const infoCls=(more?"sub pg-info":"sub")+pgMark(key,total,last,more);
  if(last<2)return`<span class="${infoCls}">${info}<span class="tfoot-gap"></span>${total>PAGE_SIZES[0]||pageSize!==PAGE_SIZES[0]||infoCls.includes("data-pg")?`<div class="pg">${sizeSel}</div>`:""}`;
  const step=(p,lbl,dis,title)=>`<button type="button" class="pg-b" ${dis?"disabled":""} data-tip="${title}" aria-label="${title}" ${onEv("click",["setPage",`${key}`,p,`${how}`])}>${lbl}</button>`;
  const nums=pageNums(cur,last).map(p=>p===null
    ?`<span class="pg-gap">…</span>`
    :`<button type="button" class="pg-b ${p===cur?"on":""}" ${p===cur?'aria-current="page"':""} ${onEv("click",["setPage",`${key}`,p,`${how}`])}>${p}</button>`).join("");
  return`<span class="${infoCls}">${info}<span class="tfoot-gap"></span>
    <div class="pg">
      <div class="pg-nav">${step(cur-1,lu("chevron-left"),cur<=1,i18n("Предыдущая страница"))}${nums}${step(cur+1,lu("chevron-right"),cur>=last,i18n("Следующая страница"))}</div>
      ${sizeSel}
    </div>`;
}
// ── Что видно в срезе ─────────────────────────────────────────────────────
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
function vis(n,q){
  if(handOf(n,"det")&&slice!=="det")return false;
  const key=slice+"|"+group()+"|"+filtKey()+"|"+q+"|"+n.id;if(searchMatchCache.has(key))return searchMatchCache.get(key);
  const hit=selfInView(n)&&matchesSearch(n,q)||kids(n).some(k=>vis(k,q));
  searchMatchCache.set(key,hit);return hit;
}
// Реестр обработчиков: функции файла, которые зовут по имени-строкой. Пишет python3 tools/onreg.py --write
onReg({archGroupOpen,archGroupPick,archRowKey,archSort,archTblKind,archUnlinkedMore,learnLink,learnPlay,learnToggle,
  learnTree,optGo,setPage,setPageSize,tabFirst,tabGo,vis});
// Связи модуля: что файл берёт у других файлов набора и что отдаёт. Пишет python3 tools/esm_imports.py --write
import {app,detSrvObj,DEVICE_STATUS_LABELS,domainFilter,group,i18n,ic,ict,isLaySlice,layBranch,layNode,layReach,
  locName,lu,onEv,onReg,open,OPT_GROUPS,searchFields,searchMatchCache,sel,selSet,setUiLang,slice,sliceLayoutOf,
  statusFilts,strictIdSearch,sys,sysOpts,sysSet,tab,tabSet,treeMatchCache,treeQ,treeRenameId,tview,TW_OPEN,TW_SHUT,
  typeFilts,uiLang} from "./boot.js";
import {API,can,canCreateKind,cardCoreView,cardMissing,cardTabs,domains,handCam,handOf,handScreen,INFRA_SCREENS,
  isSchemaNode,KINDS,LIM,nodeKind,schemaTabs,servers,typeIn,unitRec} from "./data-kinds.js";
import {archAdd,baseFormHtml,baseTabs,cardFormAll,discSync,hwDone,hwFull,kindFieldOff,nodeFieldOff,problemText,
  schemaRootBtn,treeHidQ,unitFieldAbsentOff,xpropsEnsure} from "./schema-forms.js";
import {SUI_MECH_TABS,suiFailed,suiFailHtml,suiPage} from "./subsystem-pages.js";
import {arch,archCameras,archCamIds,archCamsLoad,archDomainId,archIcon,archIconKey,archKindLabel,archKindTag,
  archOwner,archSize,archUsed,archVols,DEVICE_DOMAIN,deviceDomain,devicePool,domainArchives,domainFolders,folderById,
  folderPath,foldersOfDevice,gpuCameras,gpuId,gpuNode,isRecording,matchesDomain,nofolderId,nofolderNode,scopedDomains,
  serverArchives,treeFolderNodes,treeFoldersOf,treeHidQIn,unfolderedDevices,
  unrecordedCameras} from "./system-model.js";
import {cam,cameraTreeServer,DET_TYPES,domainOf,find,findMemo,ipsrvOwnerNode,isUnallocated,kids,norecId,norecList,
  norecNode,path,srv,walk,walkAll} from "./automation-server.js";
import {cardEnsureBase,cardFootHtml,cardOpFailHtml} from "./drafts.js";
import {canToggleEnabled,domainFresh,isSvc,matchesStatus,matchesType,nodeStatus,objectStatusNotesHtml,
  treeKind} from "./net-poll.js";
import {askConfirm,autoExpand,crumbsHtml,displayNameHtml,escHtml,hasActiveFilters,hiddenByFilterNoteHtml,hlText,
  mainHd,matchesSearch,matchesText,objectTitle,qval,setApp,toast,walkSliceObjects} from "./nav-toasts.js";
import {filtDoneAll,filtHintPaint,fs,G7,g7Start,g7Stop,groupCntHtml,hwJumpFlashSet,paintMain,pick,renderTree,
  renderTreeSoon,sliceUnread,treeBr,treeCount,treeFlat,treeLayout,treeLoad,treeMoreRow,treeTail,treeUnread,volsDone,
  volsEnsure} from "./tree.js";
import {drow,nrow,rowOn,svcrow,treeChevron,treeCntHtml,treeExpandMeta,treeNameCell,treeRowIcon,treeRowMeta,
  treeRowPick,treeStatusSlot} from "./tree-rows.js";
import {treeCtxAttr} from "./tree-menu.js";
import {card,cardMoreBtn,detDeleteBtn,favCardBtn,fullCardBtn,inspectorAddBtn,lanHost} from "./export-template.js";
import {lan,lanDomainOf,lanRepaint,listCard,repaintTbl} from "./tables.js";
import {csOpenTabs,redrawUnalloc} from "./devices.js";
import {camDetectors,flDomainTab,flUpBtn} from "./folders.js";
import {detListHtml,detListOn,dw,DW_SUBC,DW_SUBN,dwHasSubs,dwLoaded,dwSubsEnsure,dwSubUnits,
  treeDetKinds} from "./detectors.js";
import {dc,renderDetCreate} from "./detector-wizard.js";
import {form,lanTabOpen} from "./server-props.js";
import {ruleIdxDrop} from "./rules.js";
import {accFlash,accUI} from "./access-roles.js";
import {accImpRender} from "./access-groups.js";
import {optPageHits,sysUI} from "./system-pages.js";
import {wizd} from "./journal.js";
import {devEventMine,devSearchCheckEnd,wizFoundRow} from "./found-filter.js";
import {edgeOn,edgeStorage} from "./storage.js";
import {addSplitBtn,folderAddBtn,paint,renderDeviceWizard} from "./device-add.js";
import {bulkActive,bulkPeek,bulkPeekCrumbHtml,navMark,tsBanner,tsChk,tsHead,tsOn} from "./shell.js";
import {bulkCardHtml} from "./bulk-ops.js";
import {bulkCopyBtn,pendDelNoteHtml,pendingDelHas} from "./queue.js";
export {addFolderRow,ARCH_SORT,archCreateBtn,archDomDone,archDomDoneSet,archDomLoad,archDomRead,archGroupOpen,
  archGroupPick,archGroupRow,archKeepSel,archNoLink,archOwnerCell,archRowKey,archScope,archSliceGroup,archSliceMem,
  archSliceOpen,archSliceTab,archSort,archStateHtml,archStaysInSlice,archTableCard,archTbl,archTblEnsure,archTblItems,
  archTblKind,archTblTried,archThHtml,archTreeRow,archTrouble,archUnlinked,archUnlinkedAsked,archUnlinkedMore,
  archUnlinkedMoreRow,archUnlinkedRead,archUnlinkedRow,archUsedOff,archUsedPct,arow,AS_NOREC,candRow,detSliceHit,
  dfrow,discOnEvent,discStart,domainTreeDeviceCount,dwSubLite,dwTreeDet,dwTreeSubRow,fdevrow,filtKey,fndrow,
  folderCount,folderDeviceIds,folderHasTreeIn,found,FOUND_KEEP,foundAll,foundDeviceMatches,foundId,foundInView,
  foundNode,foundPending,foundRowById,foundSeeded,foundSeededSet,foundTag,frow,gcamrow,gdetrow,gear,gearSet,gpurow,
  groupCamsByIpsrv,hasSliceContext,hasTreeIn,hasTreeKids,inSlice,ipsTreeKids,ipsUnderOwnerIn,LAY_FIND_MAX,layDomRow,
  layFind,layFindSync,layFs,layFsKey,layHit,layKidsHtml,layKinds,layRowHtml,learnCount,learnCrumbs,learnFromHash,
  learnLink,learnMins,learnOpen,learnParse,learnPlay,learnPlayBtn,learnSel,learnSelect,learnSelSet,learnShown,
  learnTitle,learnToggle,learnTopics,learnTree,learnUI,nfrow,norow,nvrrow,optGo,optLastQ,PAGE_SIZES,pageCur,
  pageGroups,pageLast,pageNo,pageNums,pageRepaint,pagerHtml,pageSize,pageSlice,pgAvg,pgFix,pgHold,pgMark,pgS,pgU,
  plural,prepareSliceBranches,recordedCameraAny,recordedCameraRows,resetPage,retainEmptySliceParents,scamrow,
  seedFound,selfInView,serverOtherDevices,setPage,setPageSize,sliceBranchCounts,sliceBranchRow,sliceParentClass,
  sliceParentCount,svcgroupId,svcsrow,tabFirst,tabGo,tabKeep,tableNode,tabMemByType,tabMemKey,tabMemKeyF,tabMemLast,
  tabMemPick,tabOpen,tabsFor,tabsForHand,tabTypeKeep,treeArchives,treeDetectors,treeDev,treeHw,treeKids,treeLay,
  treeLearn,treeOpts,treeServers,vis};
