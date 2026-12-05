if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");
// ── Окно детектора: что настраиваю и что получу (из прототипа 55) ───────────────
// Настройки и поддетекторы окно читает из объекта детектора и его дочерних объектов вида subdet (контракт 0.12.0) и
// пишет одной операцией через план «Применить». ЗАГЛУШКА — только кадр: сцену (объекты за последний час) и превью
// сработок, в том числе «Сработки до и после новых настроек», считает браузер, сервер их не отдаёт.
// Карточка: слева кадр с зонами и объектами, под ним превью сработок за час; справа настройки по типам.
// Кадр показывает рамки по черновику сразу. Вкладка «Сработки до и после новых настроек» сравнивает прежние настройки
// с новыми только после «Применить»: верхний ряд — эталон до «Применить», нижний заполняется после.
const DW_T=3600,DW_X=160,DW_Y=90,DW_T0=Date.now()-1800*1000;
const DW_KINDS=[["motion","Движение"],["linecross","Пересечение линии"],["tracker","Трекер объектов"],["neural","Нейросетевой трекер"],["lpr","Номер"],["crowd","Скопление людей"],["abandoned","Оставленный предмет"],["visitors","Счётчик посетителей"]];
const DW_CLS={person:"Человек",car:"Машина",bike:"Велосипед",bag:"Предмет",noise:"Помеха"};
const DW_SUBC=["#c084fc","#f59e0b","#22d3ee","#f472b6"];
// ── Поддетекторы, как в Axxon One: детектор находит объекты, поддетектор решает, когда сработать ──
// Поддетектор — объект вида subdet под детектором (профиль vms.subdetector/1): свой uid, версия, события и удаление
// Виды окна (dwKindOf), у которых тонкая настройка ведёт поддетекторы: кто их принимает, решает dwHasSubs
// Пункт F122: и лица (face), номера (lpr), серверные семейства (other: позы, СИЗ, штрихкод)
const DW_SUBP=new Set(["motion","tracker","neural","operatorControl","face","lpr","other"]);
// Родители поддетекторов по профилю vms.subdetector/1 1.2 — пока сервер не ответил GET /units/{uid}/creatable
// humanTracker — трекер людей (Human tracker VL в Axxon One), профиль vms.detector/1 1.7 и vms.subdetector/1 1.3
const DW_SUBH=new Set(["tracker","neural","operatorControl","pose","ppe","barcode","faceTV","faceVA","faceVL","humanTracker"]);
// Сервер с профилем ниже 1.2 — прежние родители: движение, трекер, нейросетевой трекер, контроль оператора
function dwSubHost(d){
  const code=DET_KIND_CODE[d.kind],v=profileVer(KIND_PROFILES.get("vms.subdetector/1"));
  if(code==="motion")return true;
  if(v&&profileVerCmp(v,"1.2")<0)return code==="other"&&["tracker","neural","operatorControl"].includes(d.analyticsKind);
  return code==="lpr"||(code==="other"&&DW_SUBH.has(d.analyticsKind));
}
// Без окна и сработок: вид окна other (семейство без своего окна), если у детектора нет поддетекторов
function dwNoFrame(d,k){return k==="other"&&!dwHasSubs(d)}
const DW_SUBK=[
  ["line","Пересечение линии","Объект пересёк линию в выбранном направлении."],
  ["enter","Вход в область","Объект вошёл в область."],
  ["exit","Выход из области","Объект вышел из области."],
  ["dwell","Пребывание в области","Объект находится в области дольше или меньше заданного времени."],
  ["stop","Остановка в области","Объект остановился в области и стоит дольше заданного времени."],
  ["move","Движение в области","Объект движется в области."],
  ["multi","Множество объектов","В области одновременно находится не меньше заданного числа объектов."],
  ["a2a","Переход из области в область","Объект перешёл из первой области во вторую."],
  ["abandoned","Оставленный предмет","Предмет лежит в области без движения дольше заданного времени. Есть только у трекера объектов."],
  ["mask","Маскирование треков","Детектор не ведёт объекты в области. Поддетектор не создаёт событий."]];
const DW_SUBN=Object.fromEntries(DW_SUBK.map(([k,n])=>[k,n]));
LU["list-tree"]='<path d="M21 12h-8"/><path d="M21 6H8"/><path d="M21 18h-8"/><path d="M3 6v4c0 1.1.9 2 2 2h3"/><path d="M3 10v6c0 1.1.9 2 2 2h3"/>';
// Виды поддетектора — из GET /units/{uid}/creatable (schema вида subdet, суженная под детектор, контракт 0.40.0).
// Ответа ещё нет или сервер схему не сузил — прежнее правило: «Оставленный предмет» только у трекера.
// Строка subdet с allowed: false (профиль vms.subdetector/1 1.2) — пустой перечень: детектор поддетекторов не принимает
// Ответ — по виду детектора в момент запроса: вид сменили — ответ устарел, его спрашивают снова (id → {key, en})
const DW_SUB_OK=new Map();
function dwSubOkKey(d){return`${d.kind}|${d.analyticsKind||""}`}
function dwSubOkOf(d){const e=d&&DW_SUB_OK.get(d.id);return e&&e.key===dwSubOkKey(d)?e.en:null}
// До ответа — виды по профилю: у лиц и контроля оператора только линия, вход и пребывание
const DW_SUB_ONLY={operatorControl:["line","enter","dwell"],face:["line","enter","dwell"]};
function dwSubKinds(k,id){const ok=dwSubOkOf(detNodeOf(id));return DW_SUBK.filter(([x])=>ok?ok.includes(x):DW_SUB_ONLY[k]?DW_SUB_ONLY[k].includes(x):x!=="abandoned"||k==="tracker")}
async function dwSubOkLoad(id){
  const d=id&&detNodeOf(id);if(!d||dwSubOkOf(d))return;
  const key=dwSubOkKey(d);
  try{
    const row=((await API.get(`/units/${id}/creatable`)).items||[]).find(x=>isSubdetKind(x.kind));
    const en=row&&row.allowed===false?[]:row?.schema?.properties?.subdetectorKind?.enum;
    if(!Array.isArray(en))return;
    const n=detNodeOf(id)||d,was=dwHasSubs(n);
    DW_SUB_OK.set(id,{key,en});
    if(sel===id&&(dw.subNew||was!==dwHasSubs(n)))gear();
  }catch(e){}
}
// Поддетекторы есть, если сервер знает вид с vms.subdetector/1 и его можно создавать, а детектор их принимает: по ответу
// creatable, а до ответа — по профилю (dwSubHost)
function dwSubsOk(){return profileKinds("vms.subdetector/1").some(k=>kindCan(k,"create"))}
// Вид поддетектора — по профилю; описаний нет — по коду subdet
function isSubdetKind(kind){return KINDS.size?profileKinds("vms.subdetector/1").includes(kind):kind==="subdet"}
function dwHasSubs(d){const ok=dwSubOkOf(d);return(ok?ok.length>0:dwSubHost(d))&&dwSubsOk()}
// Поддетекторы в кэше — дочерние узлы детектора вида с vms.subdetector/1 (узел по схеме вида: свойства в props)
function dwSubUnits(d){return(d.devices||[]).filter(x=>isSubdetKind(nodeKind(x)))}
function dwSubNew(kind,name,id){
  const r=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
  // «Оставленный предмет»: новый ищет любой предмет, как в Axxon One; своих исключений нет
  return{id,kind,name,on:true,classes:["person","car","bike"],lost:"any",ex:[],xin:[],
    area:{pts:kind==="mask"?r(.02,.3,.18,.62):kind==="stop"||kind==="abandoned"?r(.72,.66,.97,.88):kind==="multi"?r(.05,.6,.95,.98):r(.55,.6,.75,.8)},area2:kind==="a2a"?{pts:r(.78,.6,.96,.8)}:null,
    line:kind==="line"?[[.6,.6],[.6,.95]]:null,dir:"both",
    time:kind==="dwell"?30:kind==="stop"||kind==="abandoned"?10:0,mode:"gt",count:3,
    spd:[0,500],grp:false,gn:2,gh:2,off:[15,10],size:null};
}
function dwMasked(c,[x,y]){return c.subs.some(s=>s.on&&s.kind==="mask"&&dwIn(s.area.pts,x,y))}
const DW_PIX=new Set(["motion","tracker","abandoned"]);
const DW_SIZE=new Set(["motion","linecross","tracker","neural","abandoned"]);
// T — время живого видео (секунды сцены, растёт без конца),
// ap — когда применили настройки и какие были до этого
// Сцена: улица у входа в здание. Люди идут по тротуару, часть заходит в дверь или ждёт у неё; машины едут
// и паркуются; листва и тени дают помехи. Путь объекта — точки [время, x, y] нижней середины рамки в долях кадра
let dwSceneCache=null;
function dwScene(){
  if(dwSceneCache)return dwSceneCache;
  const r=dwRng(53),tr=[];let id=0;
  const add=o=>{o.id="o"+(++id);o.t0=o.p[0][0];o.t1=o.p[o.p.length-1][0];tr.push(o)};
  const PL="АВЕКМНОРСТУХ",plate=()=>`${PL[r()*12|0]} ${100+(r()*899|0)} ${PL[r()*12|0]}${PL[r()*12|0]} ${[77,99,177,197,750][r()*5|0]}`;
  for(let i=0;i<46;i++){
    const t0=r()*(DW_T-80),dir=r()<.5,y=.66+r()*.06,sp=18+r()*10,door=r()<.3,h=.11+r()*.05;
    const x0=dir?-.04:1.04,x1=dir?1.04:-.04,p=[[t0,x0,y]];
    if(door){const tD=t0+Math.abs(.3-x0)*sp;p.push([tD,.3,y],[tD+3,.31,.61]);p.push([tD+4+(r()<.4?15+r()*45:0),.32,.6])}
    else p.push([t0+sp,x1,y+(r()-.5)*.04]);
    add({cls:"person",p,w:h*.38,h,conf:.42+r()*.56,str:.45+r()*.5});
  }
  [700,2300,3150].forEach((tg,gi)=>{
    const n=4+gi+(r()*2|0);
    for(let k=0;k<n;k++){const x=.2+r()*.18,y=.62+r()*.08,h=.12+r()*.04,t0=tg+r()*15,st=40+r()*25;
      add({cls:"person",p:[[t0,x-.12,y],[t0+6,x,y],[t0+st,x+.01,y],[t0+st+10,x+.16,y+.02]],w:h*.38,h,conf:.6+r()*.38,str:.5+r()*.4})}
  });
  for(let i=0;i<30;i++){
    const t0=r()*(DW_T-60),dir=r()<.5,y=dir?.9:.83,sp=7+r()*5,h=.1+r()*.04,w=h*1.7,park=r()<.18;
    const x0=dir?-.14:1.14,x1=dir?1.14:-.14,st=120+r()*300;
    const p=park?[[t0,x0,y],[t0+sp*.6,.84,.76],[t0+sp*.6+st,.84,.76],[t0+sp*.6+st+8,1.14,.83]]:[[t0,x0,y],[t0+sp,x1,y]];
    add({cls:"car",p,w,h,conf:.55+r()*.44,str:.7+r()*.3,plate:plate(),pw:.018+r()*.04,hue:r()*360|0});
  }
  for(let i=0;i<8;i++){const t0=r()*(DW_T-30),dir=r()<.5,y=.78;add({cls:"bike",p:[[t0,dir?-.05:1.05,y],[t0+10+r()*6,dir?1.05:-.05,y]],w:.06,h:.09,conf:.4+r()*.5,str:.55+r()*.35})}
  for(let i=0;i<70;i++){const t0=r()*(DW_T-8),x=.05+r()*.1,y=.32+r()*.22,h=.04+r()*.08;add({cls:"noise",src:"leaf",p:[[t0,x,y],[t0+3+r()*5,x+(r()-.5)*.02,y]],w:h*.9,h,conf:.1+r()*.3,str:.12+r()*.42})}
  for(let i=0;i<12;i++){const t0=r()*(DW_T-20),x=.3+r()*.55,y=.72+r()*.2,h=.1+r()*.1;add({cls:"noise",src:"shadow",p:[[t0,x,y],[t0+8+r()*8,x+.05,y]],w:h*2,h,conf:.1,str:.25+r()*.25})}
  add({cls:"bag",p:[[1820,.62,.7],[2420,.62,.7]],w:.025,h:.035,conf:.7,str:.3});
  // Прототип 108: люди выходят из двери на тротуар — у счётчика посетителей есть и вход, и выход
  const rx=dwRng(108);for(let i=0;i<14;i++){const t0=rx()*(DW_T-60),dir=rx()<.5,y=.66+rx()*.06,h=.11+rx()*.05,sp=18+rx()*10;
    add({cls:"person",p:[[t0,.32,.6],[t0+1,.31,.61],[t0+4,.3,y],[t0+4+Math.abs((dir?1.04:-.04)-.3)*sp,dir?1.04:-.04,y]],w:h*.38,h,conf:.5+rx()*.45,str:.45+rx()*.5})}
  tr.sort((a,b)=>a.t0-b.t0);
  dwSceneCache=tr;return tr;
}
function dwAt(o,t){
  const p=o.p;if(t<o.t0||t>o.t1)return null;
  for(let i=1;i<p.length;i++)if(t<=p[i][0]){const a=p[i-1],b=p[i],k=b[0]===a[0]?0:(t-a[0])/(b[0]-a[0]);return[a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]}
  return null;
}
function dwIn(pts,x,y){let r=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)r=!r}return r}
function dwSide(l,x,y){const[[ax,ay],[bx,by]]=l;return Math.sign((bx-ax)*(y-ay)-(by-ay)*(x-ax))}
// Пересёк ли путь p→q отрезок l: +1 — со стороны A на сторону B, −1 — обратно, 0 — не пересёк
function dwCross(l,p,q){
  const s1=dwSide(l,p[0],p[1]),s2=dwSide(l,q[0],q[1]);if(!s1||!s2||s1===s2)return 0;
  const m=[p,q];if(dwSide(m,l[0][0],l[0][1])===dwSide(m,l[1][0],l[1][1]))return 0;
  return s1<0?1:-1;
}
// ── Настройки: черновик и сохранённые — из объекта детектора и его поддетекторов ──
// Окно хранит модель настроек (areas, min, max, subs…). Сохранённая модель строится из объекта; черновик — её копия, которую
// правит пользователь. Объект изменился (событие, «Применить») — сохранённая модель строится заново (dwSync), а правки
// пользователя в черновике остаются.
const DW_CODES=new Set(DW_KINDS.map(([k])=>k));
const DW_ALL=["person","car","bike"];
// Вид окна: трекер и нейросетевой трекер — detectorKind other с analyticsKind; незнакомый analyticsKind — как other
function dwKindOf(d){
  const code=DET_KIND_CODE[d.kind];
  if(code==="other"&&(d.analyticsKind==="tracker"||d.analyticsKind==="neural"))return d.analyticsKind;
  if(code==="other"&&d.analyticsKind==="meta")return"meta";
  if(code==="other"&&d.analyticsKind==="operatorControl")return"operatorControl";
  // Счётчик посетителей (профиль vms.detector/1 1.8): секторы zone и zoneTo, счёт людей в помещении
  if(code==="other"&&d.analyticsKind==="visitorsCounter")return"visitors";
  if(code==="other"&&DET_AK_CLASH[d.analyticsKind])return"face";
  return DW_CODES.has(code)?code:"other";
}
// Свойство есть в схеме вида детектора d (вид плагина — своя схема): раздела окна без него нет
// Правило 2 версии профиля: поля нет в версии сервера — окно детектора его не показывает, как поле вне схемы вида
const dwHas=(d,p)=>kindHasProp(nodeKind(d)||"det",p)&&!kindFieldOff(nodeKind(d)||"det",p);
const dwCls=a=>Array.isArray(a)?DW_ALL.filter(x=>a.includes(x)):DW_ALL.slice();
const dwCopy=pts=>pts.map(q=>[q[0],q[1]]);
function dwPolyOf(z){if(!z||!z.points?.length)return null;if(z.shape==="rect"){const[[x0,y0],[x1,y1]]=z.points;return[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]}return dwCopy(z.points)}
// Имя зоны на кадре и в списке: язык — на момент показа
function dwAreaName(a){return a.sec?`${i18n("Область")} ${a.sec}`:`${i18n(a.type==="ex"?"Исключение":"Зона")} ${a.n}`}
// Чувствительность, которую окно показывает, когда у объекта её нет: 50, у встроенного — в границах шаблона камеры
function dwSensDef(d){const o=d._opt||detOption(find(d.id)?.p,d);return Math.min(o?.sensitivityMax??100,Math.max(o?.sensitivityMin??1,50))}
// Объект детектора → модель окна. Нет поля — прежнее поведение: без ограничения размера, все классы, умолчания сервера
function dwFromUnit(d){
  const z=d.zone,line=z?.shape==="line"&&z.points?.length>1,lc=dwKindOf(d)==="linecross",vc=dwKindOf(d)==="visitors",poly=z&&!line&&!lc?dwPolyOf(z):null,areas=[];
  if(poly)areas.push(vc?{id:"z0",type:"in",n:1,sec:1,pts:poly}:{id:"z0",type:"in",n:1,pts:poly});
  // Счётчик посетителей: zone — область 1, zoneTo — область 2; зон сверх них у счётчика нет
  if(vc&&d.zoneTo?.points?.length)areas.push({id:"z2",type:"s2",n:1,sec:2,pts:dwCopy(d.zoneTo.points)});
  if(!vc)(d.extraZones||[]).forEach((x,i)=>{
    const n=areas.filter(a=>a.type===x.type).length+1;
    areas.push({id:"z"+(i+1),type:x.type,n,pts:dwCopy(x.points)});
  });
  const os=d.objectSize||{},pw=d.plateWidth||{},has=d.sens!=null&&d.sens!==""&&Number.isFinite(+d.sens),sd=dwSensDef(d);
  // Зона, которую окно этого вида не показывает (у линии — область, у остальных — линия), остаётся как есть (zother)
  return{areas,zraw:z?.shape==="rect"?JSON.parse(JSON.stringify(z)):null,zother:z&&(lc?!line:line)?JSON.parse(JSON.stringify(z)):null,line:line?dwCopy(z.points):null,dir:d.direction||"both",
    min:(os.min||[0,0]).slice(),max:(os.max||[1,1]).slice(),minAt:[.1,.97],maxAt:[.5,.97],
    sens:has?+d.sens:sd,sensNo:!has,sensDef:sd,delay:d.minDurationSec??0,classes:dwCls(d.classes),conf:d.confidence??60,
    count:d.crowdMin??4,hold:d.crowdHoldSec??10,stay:d.stillSec??60,pw:[pw.min??0,pw.max??1],arc:dwArcOf(d),
    subs:dwSubUnits(d).filter(s=>DW_SUBN[s.props?.subdetectorKind]).map(dwSubFromUnit),
    // Счёт людей в помещении: нет поля — выключен, порог 10000, начальное число 0
    vc:{on:d.indoorCount===true,max:d.indoorMax??10000,start:d.indoorStart??0},
    // Тонкая настройка: поля схемы как есть; нет поля — undefined
    fine:Object.fromEntries(["cameraPosition","detectUnattendedObjects","minTriggers","scanWindow","similarSearch","similarTrackSec","humanSize","speedCalibArea","analysisFps","alarmEndSec","frameWidth","abandonedSensitivity","objectSpeed","autoSensitivity","longTimeUnattended","longTimeIdleSec","checkLists","lists","externalRecognizer"].map(f=>[f,d[f]==null?undefined:JSON.parse(JSON.stringify(d[f]))]))};
}
// Поддетектор: объект → модель. Нет поля — без группы, направление в обе стороны, скорость 0–500, смещение 15 × 10 %
function dwSubFromUnit(n){
  const p=n.props||{},kind=p.subdetectorKind,z=p.zone,ln=kind==="line",def=dwSubNew(kind,n.name,n.id);
  return{id:n.id,kind,name:n.name||"",on:p.enabled!==false,classes:dwCls(p.classes),
    area:{pts:!ln&&z?dwPolyOf(z)||def.area.pts:def.area.pts},area2:kind==="a2a"?{pts:p.zoneTo?.points?dwCopy(p.zoneTo.points):def.area2.pts}:null,
    line:ln?(z?.shape==="line"&&z.points?.length>1?dwCopy(z.points):def.line):null,dir:p.direction||"both",
    time:p.timeSec??0,mode:p.timeMode||"gt",count:p.minObjects??3,
    spd:[p.speed?.min??0,p.speed?.max??500],grp:!!p.group,gn:p.group?.count??2,gh:p.group?.waitSec??2,off:[p.offset?.x??15,p.offset?.y??10],
    // Пробел F123: свой размер объекта (objectSize поддетектора); нет поля — размер детектора (size: null)
    size:p.objectSize?{min:(p.objectSize.min||[0,0]).slice(),max:(p.objectSize.max||[1,1]).slice()}:null,
    // Пробелы F119 и F120: что искать (нет поля — оставленный, как в контракте) и свои исключения; зоны in окно не правит и сохраняет
    // Другие виды поддетекторов extraZones не правят и не отправляют: ex и xin пусты
    lost:p.lostObjectType||"left",ex:kind!=="abandoned"?[]:(p.extraZones||[]).filter(x=>x.type==="ex").map((x,j)=>({id:"x"+(j+1),pts:dwCopy(x.points),raw:JSON.parse(JSON.stringify(x))})),
    xin:kind!=="abandoned"?[]:(p.extraZones||[]).filter(x=>x.type!=="ex").map(x=>JSON.parse(JSON.stringify(x)))};
}
// Модель → свойства объекта. Лишнего нет: свойство, которое у вида не нужно или равно умолчанию, не уходит
function dwDetProps(c,k,d){
  const o={};
  if(k==="other")return o;
  if(k==="visitors")return dwVcProps(c,d);
  const ins=c.areas.filter(a=>a.type==="in"),first=k==="linecross"?null:ins[0],rest=c.areas.filter(a=>a!==first);
  // Прямоугольник, который не трогали, остаётся прямоугольником
  const zone=k==="linecross"?(c.line?{shape:"line",points:dwCopy(c.line)}:c.zother?JSON.parse(JSON.stringify(c.zother)):null)
    :first?(c.zraw&&JSON.stringify(dwPolyOf(c.zraw))===JSON.stringify(first.pts)?JSON.parse(JSON.stringify(c.zraw)):{shape:"polygon",points:dwCopy(first.pts)}):c.zother?JSON.parse(JSON.stringify(c.zother)):null;
  o.zone=zone;
  if(dwHas(d,"extraZones"))o.extraZones=rest.length?rest.map(a=>({type:a.type,points:dwCopy(a.pts)})):null;
  if(k==="linecross"&&dwHas(d,"direction"))o.direction=c.dir;
  if(DW_SIZE.has(k)&&dwHas(d,"objectSize")){
    const s={};if(c.min[0]||c.min[1])s.min=c.min.slice();if(c.max[0]!==1||c.max[1]!==1)s.max=c.max.slice();
    o.objectSize=Object.keys(s).length?s:null;
  }
  // Чувствительности у объекта нет: она уходит, только когда пользователь сдвинул ползунок с показанного умолчания
  if((k==="motion"||k==="tracker")&&!(c.sensNo&&c.sens===c.sensDef))o.sensitivity=Math.round(c.sens);
  if(k==="motion"&&dwHas(d,"minDurationSec"))o.minDurationSec=c.delay;
  if((k==="linecross"||k==="neural")&&dwHas(d,"classes"))o.classes=c.classes.slice();
  if((k==="neural"||k==="lpr")&&dwHas(d,"confidence"))o.confidence=c.conf;
  if(k==="lpr"&&dwHas(d,"plateWidth")){const s={};if(c.pw[0]>0)s.min=c.pw[0];if(c.pw[1]<1)s.max=c.pw[1];o.plateWidth=Object.keys(s).length?s:null}
  if(k==="crowd"){if(dwHas(d,"crowdMin"))o.crowdMin=c.count;if(dwHas(d,"crowdHoldSec"))o.crowdHoldSec=c.hold}
  if(k==="abandoned"&&dwHas(d,"stillSec"))o.stillSec=c.stay;
  // «Архив и показ» (0.13.0): уходит только значение не по умолчанию; возврат к умолчанию снимает поле (null в правке)
  if(c.arc)DW_ARC_F.forEach(([f,,,def])=>{if(DW_ARC_K.has(k)&&dwHas(d,f)&&c.arc[f]!==def)o[f]=c.arc[f]});
  // Тонкая настройка: поле семейства уходит, когда задано; снятое — null
  if(c.fine)DW_FINE.forEach(x=>{if(x.t==="stream"||!x.fam.includes(k)||!dwHas(d,x.f))return;const v=c.fine[x.f];if(v!==undefined)o[x.f]=v;else if(d[x.f]!=null)o[x.f]=null});
  return o;
}
// Счётчик посетителей: модель → свойства. Область 1 — zone (прямоугольник, который не трогали, остаётся прямоугольником),
// область 2 — zoneTo; счёт людей — indoorCount, indoorMax, indoorStart
function dwVcProps(c,d){
  const o={},a=c.areas.find(x=>x.sec===1),b=c.areas.find(x=>x.sec===2);
  o.zone=a?(c.zraw&&JSON.stringify(dwPolyOf(c.zraw))===JSON.stringify(a.pts)?dwClone(c.zraw):{shape:"polygon",points:dwCopy(a.pts)}):c.zother?dwClone(c.zother):null;
  if(dwHas(d,"zoneTo"))o.zoneTo=b?{points:dwCopy(b.pts)}:null;
  if(dwHas(d,"indoorCount"))o.indoorCount=c.vc.on;
  if(dwHas(d,"indoorMax"))o.indoorMax=c.vc.max;
  if(dwHas(d,"indoorStart"))o.indoorStart=c.vc.start;
  return o;
}
// Сектор точки: 1 или 2; вне обоих — 0
function dwVcSec(c,[x,y]){for(const a of c.areas)if(a.sec&&dwIn(a.pts,x,y))return a.sec;return 0}
function dwSubProps(s,k){
  const o={enabled:s.on};
  o.zone=s.kind==="line"?{shape:"line",points:dwCopy(s.line)}:{shape:"polygon",points:dwCopy(s.area.pts)};
  if(s.kind==="a2a")o.zoneTo={points:dwCopy(s.area2.pts)};
  if(s.kind==="line")o.direction=s.dir;
  if(s.kind==="dwell"||s.kind==="a2a")o.timeMode=s.mode;
  if(["dwell","a2a","stop","abandoned"].includes(s.kind))o.timeSec=s.time;
  if(s.kind==="multi")o.minObjects=s.count;
  // Пробел F123: классы объектов — и у поддетектора детектора движения, как в Axxon One
  if(s.kind!=="mask")o.classes=s.classes.slice();
  if(s.kind==="abandoned"){
    o.lostObjectType=s.lost;
    const xz=[...(s.xin||[]),...(s.ex||[]).map(x=>({...(x.raw||{}),type:"ex",points:dwCopy(x.pts)}))];if(xz.length)o.extraZones=xz;
  }
  if(s.kind!=="mask"){
    if(s.spd[0]!==0||s.spd[1]!==500)o.speed={min:s.spd[0],max:s.spd[1]};
    if(s.off[0]!==15||s.off[1]!==10)o.offset={x:s.off[0],y:s.off[1]};
    if(s.grp)o.group={count:s.gn,waitSec:s.gh};
    if(s.size)o.objectSize={min:s.size.min.slice(),max:s.size.max.slice()};
  }
  return o;
}
// Что изменилось: свойство из новой модели, которое отличается от сохранённой, или null — убрать. Merge Patch
// Вложенный объект (objectSize, plateWidth, speed…) сливается по ключам: убранный ключ уходит как null, массив заменяется целиком.
// Тот же помощник считает правку своей страницы подсистемы (suiDiff)
function dwPropsPatch(now,was){
  const out={},ne=(a,b)=>JSON.stringify(a)!==JSON.stringify(b),obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x),own=(o,f)=>Object.prototype.hasOwnProperty.call(o,f);
  new Set([...Object.keys(now),...Object.keys(was)]).forEach(f=>{
    if(!ne(now[f],was[f]))return;
    if(!own(now,f)||now[f]===undefined){out[f]=null;return}
    if(obj(now[f])&&obj(was[f])){const d=dwPropsPatch(now[f],was[f]);if(Object.keys(d).length)out[f]=d;return}
    out[f]=now[f];
  });
  return out;
}
const dw={cfg:{},saved:{},sig:{},sent:{},T:1800,tsp:1,per:15,ap:{},now:null,shown:-1,sj:"",
  lay:{geo:true,obj:true,trk:true,why:true,size:false},freeze:false,sel:null,tool:null,drag:false,raf:0,last:0,id:null,memo:new Map(),soon:0};
const dwClone=x=>JSON.parse(JSON.stringify(x));
function dwRng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
// Подпись состояния объекта: меняется, когда пришла новая версия детектора или поддетектора, или записи дочитаны
function dwSig(d){return[hwVer.get(d.id),dwKindOf(d),d._row?1:0,dwSubUnits(d).map(s=>s.id+":"+hwVer.get(s.id)+(s._row?"r":"")).join(",")].join("|")}
// Что сервер знает о записи, а пользователь не правит: всегда из свежей модели. Что только у окна (рамки размеров) — из черновика
const DW_SRV=new Set(["zraw","zother","sensNo","sensDef"]),DW_UI=new Set(["minAt","maxAt"]);
// Черновик c поверх свежей модели, как hwFresh у карточки: поле, которое пользователь изменил (c ≠ base), остаётся из
// черновика, остальное берёт свежее значение. Поддетекторы — по id: новый на сервере добавляется; ушедший с сервера уходит,
// если пользователь его не трогал; удалённый пользователем остаётся удалённым; созданный в черновике остаётся.
// Черновик меняется на месте: на него ссылаются открытая правка на кадре и поля панели
function dwRebase(c,base,fresh){
  const ne=(a,b)=>JSON.stringify(a)!==JSON.stringify(b),cp=v=>v===undefined?undefined:dwClone(v);
  Object.keys(fresh).forEach(k=>{if(k!=="subs"&&!DW_UI.has(k)&&(DW_SRV.has(k)||!ne(c[k],base[k])))c[k]=cp(fresh[k])});
  const B=new Map(base.subs.map(x=>[x.id,x])),F=new Map(fresh.subs.map(x=>[x.id,x])),out=[];
  c.subs.forEach(x=>{
    const b=B.get(x.id),f=F.get(x.id);
    if(!b){out.push(x);return}
    const touched=ne(x,b);
    // Поле, которое пользователь изменил, — из черновика, остальные — с сервера
    if(f){if(!touched){out.push(dwClone(f));return}const y=dwClone(f);Object.keys(x).forEach(key=>{if(ne(x[key],b[key]))y[key]=cp(x[key])});out.push(y)}
    else if(touched)out.push(x);
  });
  fresh.subs.forEach(f=>{if(!B.has(f.id)&&!out.some(x=>x.id===f.id))out.push(dwClone(f))});
  c.subs=out;
}
function dwSync(d){
  const id=d.id,sig=dwSig(d),sent=dw.sent[id],old=dw.cfg[id];
  // Операция плана кончилась. Все шаги прошли — черновик берёт то, что на сервере (поддетектор, который создаёт шаг, кэш
  // может получить позже: тогда он придёт как новый). Не все — черновик с «Применить» возвращается поверх того, что теперь
  // на сервере: что операция успела записать, совпадает с сервером, а что не записала, снова в плане
  if(sent&&sent.q.finished&&old){
    delete dw.sent[id];
    const q=sent.q,bad=q.fail>0||q.steps.some(s=>s.ops.some(o=>o.state==="cancel")),fresh=dwFromUnit(d),prev=dw.saved[id];
    fresh.minAt=old.minAt;fresh.maxAt=old.maxAt;
    dw.sig[id]=sig;dw.saved[id]=fresh;
    if(!bad){dwRebase(old,dwClone(old),fresh);return}
    const ops=q.apiOps||[],draft=dwClone(sent.draft),ne=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
    // Шаг создал поддетектор: он придёт с uid сервера, его черновик под временным id больше не нужен
    draft.subs=draft.subs.filter(x=>!sent.made.some(([i,sid])=>sid===x.id&&ops[i]?.state==="ok"));
    // Черновик с «Применить» возвращается в поля, которые с тех пор не правили (в них сейчас то, что отдавал сервер)
    Object.keys(draft).forEach(k=>{if(!DW_UI.has(k)&&(!prev||!ne(old[k],prev[k])))old[k]=draft[k]});
    dwRebase(old,sent.base,fresh);
    return;
  }
  if(old&&dw.sig[id]===sig)return;
  const fresh=dwFromUnit(d),was=dw.saved[id];
  if(old){fresh.minAt=old.minAt;fresh.maxAt=old.maxAt}
  dw.sig[id]=sig;dw.saved[id]=fresh;
  if(!old||!was){dw.cfg[id]=dwClone(fresh);return}
  // Идёт операция плана: окно только для чтения, черновик берёт то, что отдал сервер (создаваемый поддетектор
  // получит uid сервера). Иначе правки
  // пользователя остаются поверх новой сохранённой модели, а чужие изменения других полей приходят в черновик
  dwRebase(old,dw.sent[id]?dwClone(old):was,fresh);
}
// Поддетекторы детектора читаются полными записями: в строке дерева — только краткие свойства. Одно чтение на детектор;
// дочитывание — и когда в кэше появились новые краткие записи
const dwLoaded=new Set(),dwBusy=new Set();
async function dwSubsEnsure(id){
  const d=detNodeOf(id);if(!d||!dwHasSubs(d)||dwBusy.has(id))return;
  if(dwLoaded.has(id)&&!dwSubUnits(d).some(s=>s._row))return;
  dwBusy.add(id);
  try{
    const list=await unitsAll({parentId:id,implements:"vms.subdetector/1"});
    list.forEach(u=>{const f=find(u.uid);if(f){hwApplySchema(u);delete f.n._row}else hwAddUnits([u])});
    if(!dwSubUnits(d).length)d._more=false;
  }catch(e){}
  dwLoaded.add(id);dwBusy.delete(id);
  treeMatchCache.clear();searchMatchCache.clear();renderTreeSoon();
  if(sel===id&&app==="hw")gear();
}
function dwC(d){if(d._dcv)return dcVirtModel(d);dwSync(d);return dw.cfg[d.id]}
function dwSaved(d){if(d._dcv)return dcVirtBase(d);dwSync(d);return dw.saved[d.id]}
function dwChanged(d){return dwDiffRows(d).length>0}
// ── Почему объект не считается: первая причина по порядку проверок ──
// Проверки детектора по порядку: на них строятся причина на рамке (вариант A) и воронка отсева (вариант B)
function dwChecks(c,k){
  const L=[],ins=c.areas.filter(a=>a.type==="in"),exs=c.areas.filter(a=>a.type==="ex");
  // Счётчик посетителей считает людей в двух секторах
  if(k==="visitors")return[{key:"zone",out:"вне областей",pass:"В области",fail:()=>"вне областей",f:(o,p)=>dwVcSec(c,p)>0},{key:"cls",out:"не человек",pass:"Человек",fail:()=>"не человек",f:o=>o.cls==="person"}];
  if(ins.length)L.push({key:"zone",out:"вне зоны",pass:"В зоне",fail:()=>"вне зоны",f:(o,[x,y])=>ins.some(a=>dwIn(a.pts,x,y))});
  if(exs.length)L.push({key:"ex",out:"в зоне исключения",pass:"Не в исключении",fail:()=>"в зоне исключения",f:(o,[x,y])=>!exs.some(a=>dwIn(a.pts,x,y))});
  if(k==="lpr")L.push({key:"size",out:"номер не той ширины",pass:"Номер нужной ширины",fail:o=>o.pw<c.pw[0]?"номер мельче минимума":"номер крупнее максимума",f:o=>o.pw>=c.pw[0]&&o.pw<=c.pw[1]});
  else if(DW_SIZE.has(k))L.push({key:"size",out:"не того размера",pass:"Нужного размера",fail:o=>o.w<c.min[0]||o.h<c.min[1]?"меньше мин. размера":"больше макс. размера",f:o=>!(o.w<c.min[0]||o.h<c.min[1]||o.w>c.max[0]||o.h>c.max[1])});
  if(k==="motion"||k==="tracker")L.push({key:"sens",out:"слабое движение",pass:"Движение сильнее порога",fail:()=>"слабое движение",f:o=>o.str>=1-c.sens/100});
  if(k==="linecross"||k==="neural")L.push({key:"cls",out:"класс не выбран",pass:"Нужный класс",fail:()=>"класс не выбран",f:o=>c.classes.includes(o.cls)});
  if(k==="crowd")L.push({key:"cls",out:"не человек",pass:"Человек",fail:()=>"не человек",f:o=>o.cls==="person"});
  if(k==="neural"||k==="lpr")L.push({key:"conf",out:"нейросеть не уверена",pass:"Нейросеть уверена",fail:o=>`уверенность ${Math.round(o.conf*100)}% < ${c.conf}%`,f:o=>o.conf*100>=c.conf});
  return L;
}
function dwHidden(k,o){return(!DW_PIX.has(k)&&o.cls==="noise")||(k==="lpr"&&o.cls!=="car")}
function dwFail(c,k,o,pos){if(dwHidden(k,o))return{key:"hide",text:"hide"};for(const ch of dwChecks(c,k))if(!ch.f(o,pos))return{key:ch.key,text:ch.fail(o)};return null}
function dwWhy(c,k,o,pos){return dwFail(c,k,o,pos)?.text||""}
function dwDirOk(dir,s){return dir&&(s==="both"||(s==="ab")===(dir>0))}
function dwObjFires(c,k,o){
  const out=[];let run=0,prev=null,fired=false,still=0;const ss={};
  for(let t=Math.ceil(o.t0);t<=o.t1;t++){
    const pos=dwAt(o,t);if(!pos)continue;
    const why=dwWhy(c,k,o,pos);
    if(k==="motion"){run=why?0:run+1;if(!fired&&run>=Math.max(1,c.delay)){fired=true;out.push({t})}}
    else if(k==="neural"||k==="lpr"){if(!why&&!fired){fired=true;out.push({t})}}
    else if(k==="linecross"){if(prev&&!why&&c.line&&dwDirOk(dwCross(c.line,prev,pos),c.dir))out.push({t})}
    // Переход из области 1 в область 2 — выход, из области 2 в область 1 — вход
    else if(k==="visitors"){if(!why){const s=dwVcSec(c,pos);if(s&&ss.vs&&s!==ss.vs)out.push({t,vc:s===2?"out":"in"});if(s)ss.vs=s}}
    else if(k==="abandoned"){const mv=prev?Math.hypot(pos[0]-prev[0],pos[1]-prev[1]):1;still=!why&&mv<.002?still+1:0;if(!fired&&still>=c.stay){fired=true;out.push({t})}}
    if(DW_SUBP.has(k)&&!why&&c.subs.length)dwSubStep(c,k,o,t,pos,prev,ss,out);
    prev=pos;
  }
  return out;
}
// Шаг поддетекторов за одну секунду: у каждого поддетектора своё состояние по объекту
function dwSubStep(c,k,o,t,pos,prev,ss,out){
  if(dwMasked(c,pos))return;
  const[x,y]=pos,v=prev?Math.hypot(x-prev[0],y-prev[1])*100:0;
  c.subs.forEach(s=>{
    if(!s.on||s.kind==="mask"||s.kind==="multi")return;
    if(s.kind==="abandoned"?DW_ALL.includes(o.cls)&&!s.classes.includes(o.cls)||c.fine?.detectUnattendedObjects===false||s.lost==="taken"||s.ex?.some(q=>dwIn(q.pts,x,y)):DW_ALL.includes(o.cls)&&!s.classes.includes(o.cls))return;
    if(prev&&(v<s.spd[0]||v>s.spd[1]))return;
    if(s.size&&(o.w<s.size.min[0]||o.h<s.size.min[1]||o.w>s.size.max[0]||o.h>s.size.max[1]))return;
    const st=ss[s.id]||(ss[s.id]={in:null,run:0,done:false,a1:null,in2:false});
    const fire=()=>out.push({t,sub:s.id});
    if(s.kind==="line"){if(prev&&dwDirOk(dwCross(s.line,prev,pos),s.dir))fire();return}
    const inA=dwIn(s.area.pts,x,y);
    if(s.kind==="a2a"){
      const in2=dwIn(s.area2.pts,x,y);if(inA)st.a1=t;
      if(in2&&!st.in2&&!inA&&st.a1!=null){const dt=t-st.a1;if(!s.time||(s.mode==="lt"?dt<s.time:dt>s.time))fire();st.a1=null}
      st.in2=in2;return;
    }
    if(s.kind==="enter"&&inA&&st.in===false)fire();
    if(s.kind==="exit"&&!inA&&st.in===true)fire();
    if(s.kind==="move"){if(inA&&v>.05&&!st.done){st.done=true;fire()}if(!inA)st.done=false}
    if(s.kind==="stop"||s.kind==="abandoned"){st.run=inA&&prev&&v<.2?st.run+1:0;if(st.run>=Math.max(1,s.time)&&!st.done){st.done=true;fire()}if(!st.run)st.done=false}
    if(s.kind==="dwell"){
      if(inA){st.run++;if(s.mode==="gt"&&st.run===Math.max(1,s.time))fire()}
      else if(st.in){if(s.mode==="lt"&&st.run<s.time)fire();if(s.mode==="eq"&&Math.abs(st.run-s.time)<=1)fire();st.run=0}
    }
    st.in=inA;
  });
}
// Сработки за час: память на 6 последних наборов настроек, чтобы ползунок не пересчитывал одно и то же
function dwEval(c,k){
  const key=k+JSON.stringify(c);if(dw.memo.has(key))return dw.memo.get(key);
  const sc=dwScene(),fires=[],byObj=new Map();
  if(k==="crowd"){
    let run=0,armed=true;
    for(let t=0;t<DW_T;t++){
      let n=0;for(const o of sc){if(o.t0>t)break;if(o.cls!=="person"||t>o.t1)continue;const pos=dwAt(o,t);if(pos&&!dwWhy(c,k,o,pos))n++}
      if(n>=c.count){run++;if(armed&&run>=c.hold){armed=false;fires.push({t,n})}}else{run=0;armed=true}
    }
  }else if(k!=="other"||c.subs.length)sc.forEach(o=>dwObjFires(c,k,o).forEach(f=>{f.o=o;fires.push(f);if(!byObj.has(o.id))byObj.set(o.id,[]);byObj.get(o.id).push(f)}));
  // «Множество объектов» считает объекты всей сцены, а не один объект
  if(DW_SUBP.has(k))c.subs.filter(s=>s.on&&s.kind==="multi").forEach(s=>{
    let armed=true;
    for(let t=0;t<DW_T;t++){
      let n=0;for(const o of sc){if(o.t0>t)break;if(t>o.t1||(k!=="motion"&&!s.classes.includes(o.cls)))continue;const pos=dwAt(o,t);if(pos&&dwIn(s.area.pts,pos[0],pos[1])&&!dwMasked(c,pos)&&!dwWhy(c,k,o,pos))n++}
      if(n>=s.count){if(armed){armed=false;fires.push({t,n,sub:s.id})}}else armed=true;
    }
  });
  fires.sort((a,b)=>a.t-b.t);
  // Счёт людей в помещении: от начального числа, вход +1, выход −1; число стало выше порога — событие indoor.over
  if(k==="visitors"&&c.vc.on){let n=c.vc.start;const over=[];fires.forEach(f=>{if(!f.vc)return;const was=n;n=Math.max(0,n+(f.vc==="in"?1:-1));if(n>c.vc.max&&was<=c.vc.max)over.push({t:f.t,n,over:true})});fires.push(...over);fires.sort((a,b)=>a.t-b.t)}
  const r={fires,byObj};
  dw.memo.set(key,r);if(dw.memo.size>6)dw.memo.delete(dw.memo.keys().next().value);
  return r;
}
function dwClock(t){return new Date(DW_T0+t*1000).toLocaleTimeString("ru-RU",{hour12:false})}
// ── Карточка ──
// Тело карточки детектора в formBase (ключ base регистрации): окно детектора его камеры
function detFormBase(n){return detWindowHtml(find(n.id)?.p,n)}
function detWindowHtml(cam,d){
  const k=dwKindOf(d),c=dwC(d);
  if(dw.id!==d.id+k){dw.id=d.id+k;dw.freeze=false;dw.sel=null;dw.tool=null;dw.subSel=null;dw.subNew=false;dw.pt=null;dw.poly=null}
  setTimeout(dwStart,0);setTimeout(dwLand,0);setTimeout(dwHoverBind,0);setTimeout(dwRwAria,0);setTimeout(()=>dwSubsEnsure(d.id),0);
  // Пока идёт операция плана, окно только для чтения: черновик не меняется и не расходится с тем, что ушло на сервер
  const ro=dw.sent[d.id]?" inert":"";
  return detBackHtml(cam)+`<div class="dw${ro?" dw-ro":""}" data-dw="${escHtml(d.id)}">
    ${dwStubHtml(d,k)}
    <div class="dw-grid" style="${dwRwCss()}">
      <div class="dw-left">
        ${dwFocusHtml(d,k,c)}<div class="dw-tools"${ro}>${dwToolsHtml(d,k)}<span class="dw-lay">${dwLayHtml(k)}${k==="other"||k==="meta"?"":dwFreezeHtml()}</span></div>
        <div class="dw-stage${dw.tool?" draw":""}${dw.lay.geo||dw.tool?"":" geo-off"}${dw.freeze?" frz":""}"${ro} ${onEv("mousedown",["dwDown",onEv.el,onEv.event])} ${onEv("contextmenu",["dwCtx",onEv.el,onEv.event])}>
          ${dwSceneSvg()}
          <span class="dw-tag" data-dw-tag>${dwTagHtml()}</span><span class="dw-now" data-dw-now></span>
          <svg class="dw-ov" viewBox="0 0 ${DW_X} ${DW_Y}" preserveAspectRatio="none">
            <defs><pattern id="dwHatch" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.2" height="3" fill="rgba(255,120,120,.55)"/></pattern></defs>
            <g data-dw-obj></g><g data-dw-geo>${dwGeoSvg(d)}</g></svg>
        </div>
        <p class="sub dw-hint" data-dw-hint>${i18n(dwHintText(k))}</p>
        <div class="dw-play" data-dw-bar>${dwBarHtml()}</div>
        <div class="dw-prev" data-dw-prev>${dwPrevHtml(d)}</div>
      </div>
      <div class="dw-grip" role="separator" aria-orientation="vertical" aria-controls="dwRight" tabindex="0" aria-valuemin="15" aria-valuemax="80" aria-label="${i18n("Ширина настроек")}" data-tip="${i18n("Ширина настроек: тянуть край мышью или нажать стрелки. Двойной щелчок возвращает ширину по умолчанию.")}" ${onEv("pointerdown",["dwGripDown",onEv.el,onEv.event])} ${onEv("keydown",["dwGripKey",onEv.el,onEv.event])} ${onEv("dblclick",["dwGripReset",onEv.el])}></div>
      <div class="dw-right" id="dwRight"${ro}>${dwPanelHtml(cam,d,k,c)}</div>
    </div>
  </div>`;
}
// Ширина столбца настроек: доля ширины карточки; своя у каждого зрителя (localStorage), по умолчанию 44 %
const DW_RW_KEY="consolem-dw-rw";
function dwRwCss(){
  if(dw.rw===undefined){dw.rw=null;try{const v=parseFloat(localStorage.getItem(DW_RW_KEY));if(v>=.15&&v<=.8)dw.rw=v}catch(e){}}
  return dw.rw?`--dw-rw:clamp(320px,${(dw.rw*100).toFixed(1)}%,calc(100% - 400px))`:"";
}
function dwRwNow(g){const grid=g.closest(".dw-grid"),r=g.nextElementSibling;return r.getBoundingClientRect().width/Math.max(1,grid.getBoundingClientRect().width)}
addEventListener("resize",()=>dwRwAria());
function dwRwAria(g){
  g=g||document.querySelector("#main .dw-grip");if(!g||!g.isConnected||!g.offsetParent)return;
  const r=g.nextElementSibling.getBoundingClientRect().width;
  g.setAttribute("aria-valuenow",String(Math.round(dwRwNow(g)*100)));g.setAttribute("aria-valuetext",`${Math.round(r)} px`);
}
function dwRwSet(g,frac,save){
  dw.rw=frac==null?null:Math.min(.8,Math.max(.15,frac));
  // Меняем только ширину: остальной inline-стиль сетки не трогаем
  const st=g.closest(".dw-grid").style,v=dwRwCss();
  if(v)st.setProperty("--dw-rw",v.slice(v.indexOf(":")+1));else st.removeProperty("--dw-rw");
  dwRwAria(g);
  if(save)try{dw.rw==null?localStorage.removeItem(DW_RW_KEY):localStorage.setItem(DW_RW_KEY,String(dw.rw))}catch(e){}
}
function dwGripDown(g,e){
  if(e.button!==0)return;e.preventDefault();g.focus();
  try{g.setPointerCapture(e.pointerId)}catch(x){}
  g.classList.add("on");document.body.classList.add("dw-resizing");
  // Смещение от точки захвата до левого края столбца: столбец не прыгает в начале перетаскивания
  const off=g.nextElementSibling.getBoundingClientRect().left-e.clientX;let moved=false;
  const mv=ev=>{if(!g.isConnected)return up();moved=true;const r=g.closest(".dw-grid").getBoundingClientRect();dwRwSet(g,(r.right-ev.clientX-off)/r.width,false)};
  const up=()=>{
    g.classList.remove("on");document.body.classList.remove("dw-resizing");
    ["pointermove","pointerup","pointercancel","lostpointercapture"].forEach((t,i)=>g.removeEventListener(t,i?up:mv));
    if(moved&&g.isConnected&&dw.rw!=null)dwRwSet(g,dwRwNow(g),true);
  };
  g.addEventListener("pointermove",mv);["pointerup","pointercancel","lostpointercapture"].forEach(t=>g.addEventListener(t,up));
}
function dwGripKey(g,e){
  const f={ArrowLeft:dwRwNow(g)+.02,ArrowRight:dwRwNow(g)-.02,Home:.15,End:.8}[e.key];if(f===undefined)return;
  e.preventDefault();e.stopPropagation();
  dwRwSet(g,f,true);
}
function dwGripReset(g){dwRwSet(g,null,true)}
// Плашки «Заглушка превью» и выбора времени превью (×1, ×10, ×60) нет — окно показывает живое видео,
// как будет с сервером. Время превью идёт ×1 (dw.tsp)
function dwStubHtml(d,k){return""}
// Фокус кадра — объект, открытый в панели: детектор, поддетектор или список поддетекторов («subs»)
function dwFocusKey(d,c){if(!dwHasSubs(d)||!c.subs.length)return"det";if(dw.subSel&&c.subs.some(s=>s.id===dw.subSel))return dw.subSel;return dwPtab()==="sub"?"subs":"det"}
// Чипы над кадром: чьи зоны на кадре яркие. Щелчок открывает объект в панели; щелчок в панели переключает чип
function dwFocusHtml(d,k,c){
  if(!dwHasSubs(d)||!c.subs.length)return"";
  const fo=dwFocusKey(d,c);
  const chip=(on,col,name,ev,off,tip)=>`<button type="button" role="radio" class="dw-fc${on?" on":""}${off?" off":""}" aria-checked="${on}" tabindex="${on||fo==="subs"&&ev[2]===c.subs[0]?.id?0:-1}" data-fo="${escHtml(ev[2]||"det")}" data-tip="${escHtml(tip)}" ${onEv("click",ev)} ${onEv("keydown",["dwFocusNav",d.id,onEv.event])} ${onEv("mouseenter",["dwFocusHov",ev[2]||"det"])} ${onEv("mouseleave",["dwFocusHov",""])}>${on?lu("check",12):`<i class="dw-tdot" style="background:${col}"></i>`}<span>${escHtml(name)}</span>${off?`<span class="sub">${i18n("выкл")}</span>`:""}</button>`;
  return`<div class="dw-focus" role="radiogroup" aria-label="${i18n("Чьи зоны на кадре")}"><span class="sub dw-tools-l">${i18n("Зоны на кадре")}:</span>`
    +chip(fo==="det","var(--dw-in)",detTitle(d),["dwFocus",d.id,""],false,i18n("Детектор: зона и исключения"))
    +c.subs.map((s,i)=>chip(fo===s.id,DW_SUBC[i%DW_SUBC.length],s.name,["dwFocus",d.id,s.id],!s.on,`${i18n("Поддетектор")} · ${i18n(DW_SUBN[s.kind]||s.kind)}`)).join("")+`</div>`;
}
// Наведение на чип подсвечивает бледные зоны этого объекта на кадре: видно, что он даёт, без смены фокуса
function dwFocusHov(k){dw.foHov=k||null;dwRoot()?.querySelectorAll(".dw-ov .dim.hov").forEach(e=>e.classList.remove("hov"));if(k)dwRoot()?.querySelectorAll(`.dw-ov .dim[data-fo="${CSS.escape(k)}"]`).forEach(e=>e.classList.add("hov"))}
// Клавиатура чипов — как у радиогруппы (WAI-ARIA APG): стрелки двигают фокус и выбирают объект
function dwFocusNav(id,e){
  const st={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!st&&e.key!=="Home"&&e.key!=="End")return;
  e.preventDefault();const bs=[...(dwRoot()?.querySelectorAll(".dw-fc")||[])],i=bs.indexOf(e.target.closest(".dw-fc"));if(i<0)return;
  const n=e.key==="Home"?0:e.key==="End"?bs.length-1:(i+st+bs.length)%bs.length,k=bs[n].dataset.fo;
  dwFocus(id,k==="det"?"":k);dwRoot()?.querySelector(`.dw-fc[data-fo="${CSS.escape(k)}"]`)?.focus();
}
function dwFocus(id,sid){
  if(dwRoRefuse(id))return;
  dw.sel=null;dw.pt=null;dw.tool=null;dw.poly=null;dw.foHov=null;
  if(!sid)dwPtabSet("det");
  else{dw.ptab="sub";dw.subSel=sid;dw.subNew=false;dw.subAdv=false;dwSubToolDrop();gear();renderTree();const r=document.getElementById("dwRight");if(r)r.scrollTop=0}
  // Панель плавно показывает выбранный объект; при prefers-reduced-motion — без движения
  const r=document.getElementById("dwRight");if(r){r.classList.remove("dw-swap");void r.offsetWidth;r.classList.add("dw-swap")}
}
function dwToolsHtml(d,k){
  // Рисовать начинают только из панели: кнопка стоит у списка, куда идёт новая зона. Над кадром — что рисуем и «Отменить»
  if(k==="other"||k==="meta")return"";
  const t=dw.poly?.type==="cal"?"cal":dw.tool;if(!t)return"";
  const sub=t==="subx"?dwSubOf(d.id,dw.toolSub):null;
  const what=k==="visitors"&&(t==="in"||t==="s2")?i18n(t==="in"?"область 1":"область 2"):t==="in"?i18n("зона детектора"):t==="ex"?i18n("исключение детектора"):t==="line"?i18n("линия A–B"):t==="cal"?i18n("область калибровки скорости")
    :t==="subx"?`${i18n("исключение поддетектора")} «${escHtml(sub?.name||"")}»`:"";
  if(!what)return"";
  const c=t==="s2"?"s2":t==="in"?"in":t==="line"?"ln":t==="cal"?"cal":"ex";
  return`<span class="dw-drawing" data-dw-drawing="${t}"><i class="dw-sw" style="background:var(--dw-${c})"></i><span>${i18n("Рисуем")}: ${what}</span></span><button type="button" class="btn s" data-dw-draw-off ${onEv("click",["dwDrawOff"])}>${i18n("Отменить")}</button>`;
}
function dwDrawOff(){dw.poly=null;dw.tool=null;gear()}
// Стоп-кадр (CX3): время превью стоит, кадр не меняется, пока рисуют зону
function dwFreezeHtml(){return`<button type="button" class="btn s dw-frz${dw.freeze?" on":""}" aria-pressed="${dw.freeze}" data-tip="${i18n(dw.freeze?"Продолжить видео":"Остановить кадр, чтобы удобно рисовать зону")}" ${onEv("click",["dwFreeze"])}>${lu(dw.freeze?"play":"pause",14)}${i18n(dw.freeze?"Продолжить":"Стоп-кадр")}</button>`}
function dwFreeze(){dw.freeze=!dw.freeze;gear()}
function dwLayHtml(k){
  if(k==="other"||k==="meta")return"";
  const b=(key,l,t)=>`<button type="button" class="btn s${dw.lay[key]?" on":""}" aria-pressed="${dw.lay[key]}" data-tip="${i18n(t)}" ${onEv("click",["dwLay",key])}>${i18n(l)}</button>`;
  return`<span class="sub dw-tools-l">${i18n("Показать")}:</span>`+b("geo","Зоны","Показать зоны и линии на кадре. Скрыть, чтобы видеть сцену под ними.")+b("obj","Трекинг","Показать рамки объектов, которые нашёл детектор.")+b("trk","Треки","Показать траектории объектов за последние секунды.");
}
function dwHintText(k){
  if(dw.poly?.type==="cal")return"Щёлкнуть по кадру четыре угла участка дороги по порядку. Потом углы и всю область можно перетащить. Правый щелчок убирает последнюю точку, Esc отменяет.";
  if(dw.poly)return"Чтобы добавить точку, щёлкнуть по кадру. Чтобы замкнуть зону, щёлкнуть первую точку, дважды щёлкнуть или нажать Enter. Правый щелчок убирает последнюю точку, Esc отменяет зону.";
  if(dw.tool==="s2"||dw.tool==="in"&&k==="visitors")return"Протянуть мышью по кадру, чтобы нарисовать прямоугольник. Чтобы нарисовать многоугольник, щёлкать по кадру точку за точкой. Новая область заменит прежнюю.";
  if(!dw.tool&&k==="visitors")return"Чтобы поменять области местами, щёлкнуть внутри области. Чтобы изменить область, тянуть её или её точки мышью. Чтобы добавить точку, щёлкнуть сторону правой кнопкой.";
  if(dw.tool==="in")return"Протянуть мышью по кадру, чтобы нарисовать прямоугольник. Чтобы нарисовать многоугольник, щёлкать по кадру точку за точкой. Детектор будет искать объекты внутри зоны.";
  if(dw.tool==="subx")return"Протянуть мышью по кадру, чтобы нарисовать прямоугольник исключения поддетектора. Чтобы нарисовать многоугольник, щёлкать по кадру. Чтобы замкнуть его, щёлкнуть по первой точке.";
  if(dw.tool==="ex")return"Протянуть мышью по кадру, чтобы нарисовать прямоугольник. Чтобы нарисовать многоугольник, щёлкать по кадру точку за точкой. Детектор не будет замечать объекты в этой зоне.";
  if(!dw.tool&&(dw.sel||dw.subSel)&&k!=="other")return"Чтобы добавить точку, тянуть «+» на стороне зоны или щёлкнуть сторону правой кнопкой. Чтобы удалить точку, щёлкнуть её правой кнопкой или выбрать её и нажать Delete.";
  if(dw.tool==="line")return"Протянуть мышью от точки A к точке B.";
  if(k==="other")return"Для этого вида превью нет.";
  if(k==="meta")return"Мета-детектор смотрит на весь кадр. Детектор сравнивает кадр с текстовыми запросами справа.";
  return"Перетащить точку или сдвинуть порог. Кадр сразу покажет рамками, какие объекты детектор находит с новыми настройками.";
}
// Кадр-заглушка: здание с дверью, дерево слева, тротуар, дорога и парковка справа
function dwSceneSvg(){return`<svg class="dw-scene" viewBox="0 0 ${DW_X} ${DW_Y}" preserveAspectRatio="none" aria-hidden="true">${dwSceneInner()}</svg>`}
function dwSceneInner(){
  return`
    <rect width="160" height="52" fill="#2b3647"/><rect x="0" y="0" width="160" height="14" fill="#3a475c"/>
    <rect x="30" y="12" width="70" height="42" fill="#4a586d"/><rect x="44" y="40" width="8" height="15" fill="#20262f"/>
    ${[36,58,70,82,92].map(x=>`<rect x="${x}" y="20" width="6" height="7" fill="#8ea3bc" opacity=".55"/><rect x="${x}" y="31" width="6" height="6" fill="#8ea3bc" opacity=".4"/>`).join("")}
    <rect x="108" y="22" width="40" height="32" fill="#53627a"/>
    <rect y="52" width="160" height="16" fill="#5a6370"/><rect y="68" width="160" height="22" fill="#363c45"/>
    <path d="M0 79 H160" stroke="#c8ced6" stroke-width=".6" stroke-dasharray="6 5"/>
    <rect x="124" y="64" width="36" height="12" fill="#3f4651"/>${[128,136,144,152].map(x=>`<path d="M${x} 64 v12" stroke="#c8ced6" stroke-width=".4"/>`).join("")}
    <rect x="95" y="59" width="12" height="2" fill="#7a5b3c"/><rect x="96" y="61" width="1" height="3" fill="#7a5b3c"/><rect x="105" y="61" width="1" height="3" fill="#7a5b3c"/>
    <rect x="13" y="38" width="3" height="18" fill="#5b4632"/><ellipse cx="14.5" cy="34" rx="12" ry="11" fill="#3f6b45"/><ellipse cx="9" cy="40" rx="7" ry="6" fill="#4c7d52"/><ellipse cx="20" cy="29" rx="7" ry="6" fill="#4c7d52"/>`;
}
const dwP=([x,y])=>`${(x*DW_X).toFixed(1)},${(y*DW_Y).toFixed(1)}`;
// dir "off" — направления нет в версии сервера (правило 2 версии профиля): только линия, без стрелки и сторон A и B
function dwLineSvg(l,dir,id,col,name){
  const[a,b]=l.map(([x,y])=>[x*DW_X,y*DW_Y]),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;
  const m=[(a[0]+b[0])/2,(a[1]+b[1])/2],s=7,p0=[m[0]-nx*s,m[1]-ny*s],p1=[m[0]+nx*s,m[1]+ny*s];
  const head=(p,q)=>{const ux=(q[0]-p[0])/s/2,uy=(q[1]-p[1])/s/2;return`<path d="M${q[0]-ux*3-uy*2} ${q[1]-uy*3+ux*2} L${q[0]} ${q[1]} L${q[0]-ux*3+uy*2} ${q[1]-uy*3-ux*2}" fill="none" stroke="${col}" stroke-width=".9"/>`};
  const arr=dir==="ba"?head(p1,p0):dir==="both"?head(p0,p1)+head(p1,p0):head(p0,p1);
  const lb=(p,t)=>`<text class="dw-tx" x="${(p[0]+(p===p0?-nx:nx)*3).toFixed(1)}" y="${(p[1]+(p===p0?-ny:ny)*3+1).toFixed(1)}" text-anchor="middle">${t}</text>`;
  return`<line class="dw-l" data-b="${id}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}"/>
    ${dir==="off"?"":`<line x1="${p0[0]}" y1="${p0[1]}" x2="${p1[0]}" y2="${p1[1]}" stroke="${col}" stroke-width=".9" stroke-dasharray="1.5 1"/>${arr}${lb(p0,"A")}${lb(p1,"B")}`}
    ${name?`<text class="dw-tx" x="${(b[0]+1.5).toFixed(1)}" y="${(b[1]-1).toFixed(1)}">${escHtml(name)}</text>`:""}
    ${dw.tool?"":[a,b].map((p,i)=>`<circle class="dw-hd" data-h="${id}:${i}" cx="${p[0]}" cy="${p[1]}" r="1.7" style="--c:${col}"/>`).join("")}`;
}
// Правка точек зоны (пробел C2 против Axxon One). Точек — от 3 до 64: столько принимает схема вида det (extraZones)
const DW_PMAX=64;
function dwHdSvg(b,i,p,col,r){
  const on=dw.pt&&dw.pt.b===b&&dw.pt.i===i;
  return`<circle class="dw-hd${on?" on":""}" data-h="${b}:${i}" cx="${(p[0]*DW_X).toFixed(1)}" cy="${(p[1]*DW_Y).toFixed(1)}" r="${on?r+.6:r}" style="--c:${col}"><title>${i18n("Точка")} ${i+1}. ${i18n("Правый щелчок удаляет точку.")}</title></circle>`;
}
// «+» в середине каждой стороны выбранной зоны: щелчок или протяжка добавляет точку
function dwMidSvg(pts,b,col){
  if(pts.length>=DW_PMAX)return"";
  return pts.map((p,i)=>{const q=pts[(i+1)%pts.length],x=(p[0]+q[0])/2*DW_X,y=(p[1]+q[1])/2*DW_Y;
    return`<g class="dw-mid" data-m="${b}:${i}" style="--c:${col}"><title>${i18n("Добавить точку: щёлкнуть или тянуть")}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.3"/><path d="M${(x-.75).toFixed(2)} ${y.toFixed(2)}h1.5M${x.toFixed(2)} ${(y-.75).toFixed(2)}v1.5"/></g>`}).join("");
}
// Многоугольник, который пользователь рисует щелчками: точки, стороны и сторона к курсору
function dwPolySvg(){
  const p=dw.poly,col=p.type==="ex"||p.type==="subx"?"var(--dw-ex)":p.type==="cal"?"var(--dw-cal)":p.type==="s2"?"var(--dw-s2)":"var(--dw-in)",all=p.q?[...p.pts,p.q]:p.pts,close=p.type!=="cal"&&p.pts.length>=3;
  return`<polyline class="dw-pl" points="${all.map(dwP).join(" ")}" style="--c:${col}"/>`+
    p.pts.map((q,i)=>`<circle class="dw-pd${i===0&&close?" first":""}" cx="${(q[0]*DW_X).toFixed(1)}" cy="${(q[1]*DW_Y).toFixed(1)}" r="${i===0&&close?2.2:1.3}" style="--c:${col}"/>`).join("");
}
function dwGeoSvg(d){
  const k=dwKindOf(d);if(dwNoFrame(d,k))return"";
  const c=dwC(d);let h="";
  // Фокус кадра: ярко и с ручками — объект, открытый в панели; остальные — бледно, без подписей, щелчок не ловят
  const fo=dwFocusKey(d,c),dd=fo!=="det";
  // Подсветку наведения на чип держит dw.foHov: перерисовка кадра её не теряет
  setTimeout(()=>{if(dw.foHov)dwFocusHov(dw.foHov)},0);
  // Правило 2 версии профиля: зону детектора, зону и направление поддетектора, которых нет в версии сервера, кадр не рисует
  const zOff=nodeFieldOff(d,"zone"),sOff=(x,f)=>{if(!profHideSet.size)return false;const u=dwSubUnits(d).find(y=>y.id===x.id);return kindFieldOff(u?nodeKind(u):"subdet",f)};
  if(!zOff)c.areas.forEach(a=>{
    const ex=a.type==="ex";
    h+=`<polygon class="dw-a${ex?" ex":""}${a.type==="s2"?" s2":""}${dw.sel===a.id?" sel":""}${dd?" dim":""}" data-fo="det" data-b="area:${a.id}" points="${a.pts.map(dwP).join(" ")}"/>`;
    if(dd)return;
    const top=a.pts.reduce((m,p)=>p[1]<m[1]||(p[1]===m[1]&&p[0]<m[0])?p:m,a.pts[0]);
    h+=`<text class="dw-tx" x="${(top[0]*DW_X+1.5).toFixed(1)}" y="${(top[1]*DW_Y+4).toFixed(1)}">${escHtml(dwAreaName(a))}</text>`;
    const col=ex?"var(--dw-ex)":a.type==="s2"?"var(--dw-s2)":"var(--dw-in)";
    if(!dw.tool){if(dw.sel===a.id)h+=dwMidSvg(a.pts,`area:${a.id}`,col);a.pts.forEach((p,i)=>h+=dwHdSvg(`area:${a.id}`,i,p,col,1.7))}
  });
  if(c.line&&!zOff)h+=dd?`<line class="dw-l dim" data-fo="det" x1="${c.line[0][0]*DW_X}" y1="${c.line[0][1]*DW_Y}" x2="${c.line[1][0]*DW_X}" y2="${c.line[1][1]*DW_Y}" stroke="var(--dw-ln)"/>`:dwLineSvg(c.line,c.dir,"line","var(--dw-ln)");
  // Область калибровки скорости (speedCalibArea): углы тянут по одному, область — целиком
  const cal=dwCalOn(d)&&c.fine?.speedCalibArea;
  if(cal){
    const top=cal.reduce((m,p)=>p[1]<m[1]?p:m,cal[0]);
    h+=`<polygon class="dw-cal" data-b="cal" points="${cal.map(dwP).join(" ")}"/><text class="dw-tx" x="${(top[0]*DW_X+1.5).toFixed(1)}" y="${(top[1]*DW_Y+4).toFixed(1)}" style="fill:var(--dw-cal)">${i18n("Калибровка скорости")}</text>`;
    if(!dw.tool)cal.forEach((p,i)=>h+=`<circle class="dw-hd" data-h="cal:${i}" cx="${(p[0]*DW_X).toFixed(1)}" cy="${(p[1]*DW_Y).toFixed(1)}" r="1.7" style="--c:var(--dw-cal)"><title>${i18n("Угол")} ${i+1}</title></circle>`);
  }
  if(dw.poly)h+=dwPolySvg();
  const subSel=c.subs.some(s=>s.id===dw.subSel)?dw.subSel:null;
  if(DW_SUBP.has(k))c.subs.forEach((s,i)=>{
    if(!s.on||sOff(s,"zone"))return;
    const col=DW_SUBC[i%DW_SUBC.length],on=subSel===s.id,lit=fo===s.id||fo==="subs",hd=!dw.tool&&lit;
    if(!lit){const cl=`dw-sa${s.kind==="mask"?" mask":""} dim`;
      if(s.kind==="line")h+=`<line class="dw-l dim" data-fo="${escHtml(s.id)}" x1="${s.line[0][0]*DW_X}" y1="${s.line[0][1]*DW_Y}" x2="${s.line[1][0]*DW_X}" y2="${s.line[1][1]*DW_Y}" stroke="${col}"/>`;
      else[s.area,...(s.kind==="a2a"?[s.area2]:[])].forEach(a=>h+=`<polygon class="${cl}" data-fo="${escHtml(s.id)}" points="${a.pts.map(dwP).join(" ")}" style="--c:${col}"/>`);
      (s.ex||[]).forEach(x=>h+=`<polygon class="dw-a ex dim" data-fo="${escHtml(s.id)}" points="${x.pts.map(dwP).join(" ")}"/>`);
      return}
    const cls=`dw-sa${s.kind==="mask"?" mask":""}${on?" sel":""}`;
    const poly=(pts,b,lb)=>{h+=`<polygon class="${cls}${dw.sel===`${b}:${s.id}`?" zf":""}" data-b="${b}:${s.id}" points="${pts.map(dwP).join(" ")}" style="--c:${col}"/><text class="dw-tx" x="${(pts[0][0]*DW_X+1).toFixed(1)}" y="${(pts[0][1]*DW_Y-1.2).toFixed(1)}" style="fill:${col}">${escHtml(lb)}</text>`;
      if(hd){if(dw.sel===`${b}:${s.id}`)h+=dwMidSvg(pts,`${b}:${s.id}`,col);pts.forEach((p,j)=>h+=dwHdSvg(`${b}:${s.id}`,j,p,col,1.5))}};
    if(s.kind==="line")h+=dwLineSvg(s.line,sOff(s,"direction")?"off":s.dir,`subl:${s.id}`,col,s.name);
    else{poly(s.area.pts,"sub",s.kind==="a2a"?`1 · ${s.name}`:s.name);if(s.kind==="a2a")poly(s.area2.pts,"sub2","2")}
    // Пробел F120: свои исключения поддетектора — штриховка, как у исключений детектора; яркие, когда поддетектор в фокусе; иначе бледные (ветка !lit)
    if(s.ex?.length)s.ex.forEach((x,j)=>{const zid=`${s.id}~${x.id}`,b=`subx:${zid}`;
      h+=`<polygon class="dw-a ex${dw.sel===b?" sel":""}" data-b="${b}" points="${x.pts.map(dwP).join(" ")}"/>${(()=>{const lx=Math.min(...x.pts.map(q=>q[0])),rx=Math.max(...x.pts.map(q=>q[0])),ly=Math.max(...x.pts.map(q=>q[1])),end=lx>.5;
        // Справа подпись выровнена по правому краю исключения: длинное имя поддетектора не уходит за кадр
        return`<text class="dw-tx" x="${(end?rx*DW_X:lx*DW_X+1).toFixed(1)}"${end?' text-anchor="end"':""} y="${(Math.min(ly*DW_Y+3.6,DW_Y-1)).toFixed(1)}" style="fill:var(--dw-ex)">${escHtml(i18n("Исключение")+" "+(j+1)+" · "+s.name)}</text>`})()}`;
      if(hd){if(dw.sel===b)h+=dwMidSvg(x.pts,b,"var(--dw-ex)");x.pts.forEach((q,k2)=>h+=dwHdSvg(b,k2,q,"var(--dw-ex)",1.5))}});
  });
  // Рамки размеров — свой слой «Показать»: видны при любом фокусе чипов
  if(dw.lay.size&&DW_SIZE.has(k))["min","max"].forEach(m=>{
    const[w,hh]=c[m],[x,y]=c[m+"At"],X=(x-w/2)*DW_X,Y=(y-hh)*DW_Y;
    h+=`<rect class="dw-sz" data-b="${m}" x="${X.toFixed(1)}" y="${Y.toFixed(1)}" width="${(w*DW_X).toFixed(1)}" height="${(hh*DW_Y).toFixed(1)}"/>
      <text class="dw-tx" x="${(X+1).toFixed(1)}" y="${(Y-1.2).toFixed(1)}">${i18n(m==="min"?"мин.":"макс.")}</text>
      <circle class="dw-hd" data-h="${m}" cx="${(X+w*DW_X).toFixed(1)}" cy="${Y.toFixed(1)}" r="1.7" style="--c:#fde047"/>`;
  });
  return h;
}
function dwSilSvg(o,pos){
  const x=pos[0]*DW_X,y=pos[1]*DW_Y,w=o.w*DW_X,h=o.h*DW_Y;
  if(o.cls==="person")return`<rect x="${(x-w*.32).toFixed(1)}" y="${(y-h*.78).toFixed(1)}" width="${(w*.64).toFixed(1)}" height="${(h*.78).toFixed(1)}" rx="1" fill="#b9a68a"/><circle cx="${x.toFixed(1)}" cy="${(y-h*.87).toFixed(1)}" r="${(h*.11).toFixed(2)}" fill="#e2c9a6"/>`;
  if(o.cls==="car")return`<rect x="${(x-w/2).toFixed(1)}" y="${(y-h*.7).toFixed(1)}" width="${w.toFixed(1)}" height="${(h*.55).toFixed(1)}" rx="1.5" fill="hsl(${o.hue} 35% 52%)"/><rect x="${(x-w*.3).toFixed(1)}" y="${(y-h).toFixed(1)}" width="${(w*.6).toFixed(1)}" height="${(h*.35).toFixed(1)}" rx="1.5" fill="hsl(${o.hue} 30% 42%)"/><circle cx="${(x-w*.3).toFixed(1)}" cy="${(y-h*.13).toFixed(1)}" r="${(h*.13).toFixed(2)}" fill="#111"/><circle cx="${(x+w*.3).toFixed(1)}" cy="${(y-h*.13).toFixed(1)}" r="${(h*.13).toFixed(2)}" fill="#111"/>`;
  if(o.cls==="bike")return`<circle cx="${(x-w*.3).toFixed(1)}" cy="${(y-h*.2).toFixed(1)}" r="${(h*.2).toFixed(2)}" fill="none" stroke="#ddd" stroke-width=".5"/><circle cx="${(x+w*.3).toFixed(1)}" cy="${(y-h*.2).toFixed(1)}" r="${(h*.2).toFixed(2)}" fill="none" stroke="#ddd" stroke-width=".5"/><rect x="${(x-w*.12).toFixed(1)}" y="${(y-h).toFixed(1)}" width="${(w*.24).toFixed(1)}" height="${(h*.6).toFixed(1)}" fill="#9fb7c9"/>`;
  if(o.cls==="bag")return`<rect x="${(x-w/2).toFixed(1)}" y="${(y-h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx=".5" fill="#2f2419"/>`;
  if(o.src==="leaf")return`<ellipse cx="${x.toFixed(1)}" cy="${(y-h/2).toFixed(1)}" rx="${(w*.6).toFixed(1)}" ry="${(h*.45).toFixed(1)}" fill="#5f9466" opacity=".55"/>`;
  return`<ellipse cx="${x.toFixed(1)}" cy="${(y-h/3).toFixed(1)}" rx="${(w*.5).toFixed(1)}" ry="${(h*.25).toFixed(1)}" fill="#000" opacity=".22"/>`;
}
// Сколько секунд подряд объект уже выполняет условие: для подписи «в зоне 8 с из 20»
function dwRun(o,t,test,max){let n=0;for(let s=Math.floor(t);s>=o.t0&&n<=max;s--){const p=dwAt(o,s);if(!p||!test(p,s))break;n++}return n}
function dwObjSvg(d,t){
  const k=dwKindOf(d);if(dwNoFrame(d,k))return"";
  const c=dwC(d),E=dwEval(c,k);let sil="",box="",inZone=0,nOk=0;
  for(const o of dwScene()){
    if(o.t0>t)break;if(t>o.t1)continue;
    const pos=dwAt(o,t);if(!pos)continue;
    sil+=dwSilSvg(o,pos);
    const fl=dwFail(c,k,o,pos),why=fl?.text||"";
    if(k==="crowd"&&!why)inZone++;
    // Детектор отдаёт только найденные объекты: отсеянные объекты на кадре не видны
    if(why)continue;
    if(DW_SUBP.has(k)&&c.subs.length&&dwMasked(c,pos))continue;
    nOk++;
    if(!dw.lay.obj)continue;
    const f=E.byObj.get(o.id)||[],hot=f.find(x=>t>=x.t&&t-x.t<3);
    const st=hot?"hot":"ok";
    const X=(pos[0]-o.w/2)*DW_X,Y=(pos[1]-o.h)*DW_Y,W=o.w*DW_X,H=o.h*DW_Y;
    if(dw.lay.trk&&o.cls!=="noise"){const pts=[];for(let s=Math.max(o.t0,t-8);s<=t;s+=1){const p=dwAt(o,s);if(p)pts.push(dwP(p))}pts.push(dwP(pos));box+=`<polyline class="dw-trk ${st}" points="${pts.join(" ")}"/>`}
    let lb="";
    if(hot){const sub=hot.sub?c.subs.find(s=>s.id===hot.sub):null;lb=hot.vc?i18n(hot.vc==="in"?"Вошёл":"Вышел"):sub?`${i18n("Сработка")}: ${sub.name}`:i18n("Сработка")}
    else if(k==="lpr")lb=o.plate;
    else if(k==="neural")lb=`${i18n(DW_CLS[o.cls])} ${Math.round(o.conf*100)}%`;
    else if(k==="abandoned"){const n=dwRun(o,t,(p,s)=>{const q=dwAt(o,s-1);return!dwWhy(c,k,o,p)&&q&&Math.hypot(p[0]-q[0],p[1]-q[1])<.002},c.stay);lb=`${i18n("лежит")} ${n} ${i18n("с из")} ${c.stay}`}
    else if(k==="motion"&&c.delay>1&&!f.some(x=>x.t<=t)){const n=dwRun(o,t,p=>!dwWhy(c,k,o,p),c.delay);lb=`${n} ${i18n("с из")} ${c.delay}`}
    if(!lb&&DW_SUBP.has(k)){const s=c.subs.find(s=>s.on&&(s.kind==="dwell"||s.kind==="stop")&&s.time&&(k==="motion"||s.classes.includes(o.cls))&&dwIn(s.area.pts,pos[0],pos[1]));
      if(s){const n=dwRun(o,t,p=>dwIn(s.area.pts,p[0],p[1]),s.time);lb=`${s.name}: ${n} ${i18n("с из")} ${s.time}`}}
    box+=`<rect class="dw-box ${st}" x="${X.toFixed(1)}" y="${Y.toFixed(1)}" width="${W.toFixed(1)}" height="${H.toFixed(1)}"/>`;
    // Время жизни трека («Архив и показ»): сколько секунд прошло с момента, когда детектор нашёл объект
    if(c.arc?.showTracks&&c.arc.showTrackLifespan&&DW_ARC_K.has(k)&&o.cls!=="noise"){const life=`${Math.max(0,Math.round(t-o.t0))} ${i18n("с")}`;lb=lb?`${lb} · ${life}`:life}
    if(lb){const end=X+W/2>DW_X*.7;box+=`<text class="dw-lb ${st}" x="${Math.min(DW_X-1,Math.max(1,end?X+W:X)).toFixed(1)}" y="${Math.max(3,Y-1).toFixed(1)}" text-anchor="${end?"end":"start"}">${escHtml(lb)}</text>`}
  }
  if(k==="crowd"&&c.areas[0]){const a=c.areas[0].pts,x=Math.max(...a.map(p=>p[0]))*DW_X,y=Math.min(...a.map(p=>p[1]))*DW_Y;
    box+=`<text class="dw-lb ${inZone>=c.count?"hot":"ok"}" x="${(x-1).toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="end">${i18n("Людей в зоне")}: ${inZone} ${i18n("из")} ${c.count}</text>`}
  // Счётчик посетителей: сколько вошли и вышли за час до этой секунды; при счёте людей — сколько сейчас в помещении
  if(k==="visitors"&&c.areas.length){const a=c.areas.flatMap(x=>x.pts),x=Math.max(...a.map(p=>p[0]))*DW_X,y=Math.max(...a.map(p=>p[1]))*DW_Y,F=E.fires.filter(f=>f.t<=t&&f.vc),ni=F.filter(f=>f.vc==="in").length,no=F.length-ni;
    let inner="";if(c.vc.on){let n=c.vc.start;F.forEach(f=>{n=Math.max(0,n+(f.vc==="in"?1:-1))});inner=` · ${i18n("В помещении")}: ${n}`}
    box+=`<text class="dw-lb ok" x="${Math.min(DW_X-1,x).toFixed(1)}" y="${Math.min(DW_Y-1,y+4).toFixed(1)}" text-anchor="end">${i18n("Вошли")}: ${ni} · ${i18n("Вышли")}: ${no}${inner}</text>`}
  dw.now=nOk;
  return sil+box;
}
// ── Превью сработок ──
function dwFireLabel(f,c,k){
  if(f.over)return`${i18n("Людей в помещении больше порога")}: ${f.n}`;
  if(f.vc)return i18n(f.vc==="in"?"Посетитель вошёл":"Посетитель вышел");
  const sub=f.sub?c.subs.find(s=>s.id===f.sub):null;
  if(f.n)return sub?`${sub.name} · ${f.n} ${i18n("объектов в области")}`:`${f.n} ${i18n("человек в зоне")}`;
  const o=f.o;
  const what=o.cls==="noise"?`${i18n("Помеха")}: ${i18n(o.src==="leaf"?"листва":"тень")}`:k==="lpr"?o.plate:i18n(DW_CLS[o.cls]);
  return sub?`${sub.name} · ${what}`:what;
}
function dwFireColor(f,c){if(!f.sub)return"var(--rd)";const i=c.subs.findIndex(s=>s.id===f.sub);return DW_SUBC[i%DW_SUBC.length]}
// Кадр сработки: кусок сцены вокруг объекта в момент сработки, рамка объекта — красная
function dwThumb(f,c,k){
  const o=f.o;let cx=80,cy=60,bx="";
  if(o){const p=dwAt(o,f.t)||[o.p[0][1],o.p[0][2]];cx=p[0]*DW_X;cy=(p[1]-o.h/2)*DW_Y;
    bx=`<rect x="${((p[0]-o.w/2)*DW_X).toFixed(1)}" y="${((p[1]-o.h)*DW_Y).toFixed(1)}" width="${(o.w*DW_X).toFixed(1)}" height="${(o.h*DW_Y).toFixed(1)}" fill="none" stroke="${dwFireColor(f,c)}" stroke-width="1"/>`}
  else{const a=(f.sub&&c.subs.find(s=>s.id===f.sub)?.area?.pts)||c.areas[0]?.pts;if(a)cx=a.reduce((s,p)=>s+p[0],0)/a.length*DW_X;if(a)cy=a.reduce((s,p)=>s+p[1],0)/a.length*DW_Y}
  const W=o?Math.max(36,o.w*DW_X*3):64,H=W*9/16,x=Math.min(DW_X-W,Math.max(0,cx-W/2)),y=Math.min(DW_Y-H,Math.max(0,cy-H/2));
  let sil="";for(const q of dwScene()){if(q.t0>f.t)break;if(f.t>q.t1)continue;const p=dwAt(q,f.t);if(p)sil+=dwSilSvg(q,p)}
  return`<svg viewBox="${x.toFixed(1)} ${y.toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${dwSceneInner()}${sil}${bx}</svg>`;
}
function dwStripHtml(fires,c,k,max){
  return`<div class="dw-strip">${fires.slice(0,max).map(f=>`<div class="dw-th">${dwThumb(f,c,k)}<span><b>${dwClock(f.at)}</b>${escHtml(dwFireLabel(f,c,k))}</span></div>`).join("")}
    ${fires.length>max?`<span class="sub dw-more">${i18n("и ещё")} ${fires.length-max}</span>`:""}</div>`;
}
// Сработки настроек c за отрезок [A,B) живого времени: сцена повторяется каждый час
function dwFiresIn(c,k,A,B){
  const E=dwEval(c,k),r=[];
  for(let h=Math.floor(A/DW_T);h<=Math.floor((B-1e-6)/DW_T);h++)for(const f of E.fires){const at=h*DW_T+f.t;if(at>=A&&at<B)r.push({...f,at})}
  return r.sort((a,b)=>a.at-b.at);
}
function dwPv(v){dw.pv=v;const p=dwRoot()?.querySelector("[data-dw-prev]"),d=dwD();if(p&&d)p.innerHTML=dwPrevHtml(d)}
function dwPrevHtml(d){
  const k=dwKindOf(d);
  if(dwNoFrame(d,k))return`<div class="dw-prev-h"><b>${i18n("Сработки")}</b></div><p class="sub">${i18n("Для этого вида превью пока нет.")}</p>`;
  const pv=dw.pv||"cmp";
  const tabs=`<span class="dw-seg dw-pv">${[["cmp","Сработки до и после новых настроек"],["live","Лента сработок"]].map(([v,l])=>`<button type="button" class="${pv===v?"on":""}" ${onEv("click",["dwPv",v])}>${i18n(l)}</button>`).join("")}</span>`;
  if(pv==="live"){
    const s=dwSaved(d),last=dwFiresIn(s,k,dw.T-DW_T,dw.T).reverse();
    return`<div class="dw-prev-h">${tabs}<span class="sub">${i18n("Сработки детектора с применёнными настройками за последний час. Новые сработки появляются слева.")}</span></div>
      <div data-dw-strip="${last.length}">${last.length?dwStripHtml(last,s,k,14):`<p class="sub">${i18n("За последний час детектор не сработал.")}</p>`}</div>
      ${dwChanged(d)?`<div class="nt dw-nt">${i18n("Лента показывает применённые настройки. Детектор начнёт работать с новыми настройками после «Применить».")}</div>`:""}`;
  }
  const C=dwCmpData(d);
  return`<div class="dw-prev-h">${tabs}<span class="dw-seg">${[5,10,15,30,60].map(v=>`<button type="button" class="${dw.per===v?"on":""}" ${onEv("click",["dwPer",v])}>${v} ${i18n("мин")}</button>`).join("")}</span></div>
    <div data-dw-cmp>${dwCmpHtml(d,C)}</div>
    <div data-dw-cstrip="${C.strip.length}">${dwCmpStripHtml(d,C)}</div>`;
}
// «Сработки до и после новых настроек». Верхний ряд — сработки прежних настроек за период до «Применить»: эталон, он не
// меняется. Нижний ряд заполняется сработками новых настроек с момента «Применить». Одна пара терминов во всей вкладке:
// «прежние» (до «Применить» — «текущие») и «новые» настройки. Прогноз: число сработок / прошедшее время × период
function dwCmpData(d){
  const k=dwKindOf(d),ap=dw.ap[d.id],s=dwSaved(d),P=dw.per*60,T=dw.T;
  const A0=(ap?ap.T:T)-P,before=dwFiresIn(ap?ap.prev:s,k,A0,A0+P);
  let after=[],el=0,fc=null;
  if(ap){el=Math.min(P,T-ap.T);after=dwFiresIn(s,k,ap.T,ap.T+el);
    if(el>=P)fc=after.length;else if(el>=30)fc=Math.round(after.length/el*P)}
  return{k,ap,s,P,A0,A1:ap?ap.T:null,before,after,el,fc,strip:(ap?after:before).slice().reverse()};
}
function dwCmpHtml(d,C){
  C=C||dwCmpData(d);const{ap,P,A0,A1,before,after,el,fc}=C,nb=before.length,per=dw.per;
  const x=(at,A)=>((at-A)/P*100).toFixed(2);
  const ticks=(fs,A,col)=>fs.map(f=>`<line x1="${x(f.at,A)}%" x2="${x(f.at,A)}%" y1="4" y2="28" stroke="${col}" stroke-width="2"/>`).join("");
  const sp=A=>`${dwClock(A).slice(0,5)}–${dwClock(A+P).slice(0,5)}`;
  const sw=n=>i18n(plural(n,"сработка|сработки|сработок"));
  const dl=fc==null?null:fc-nb;
  // Плитки: цвет полосы слева — тот же, что у ряда на шкале
  const tile=(cls,l,n,s,x="")=>`<div class="dw-k ${cls}"><span class="dw-k-l">${l}</span><span class="dw-k-v"><b>${n}</b>${x}</span><span class="dw-k-s">${s}</span></div>`;
  const kpi=`<div class="dw-kpi">
    ${tile("b0",i18n(ap?"Прежние настройки":"Текущие настройки"),nb,`${sw(nb)} ${i18n("за")} ${per} ${i18n("мин")}`)}
    ${ap?tile("b1",i18n("Новые настройки"),after.length,`${sw(after.length)} ${i18n("за")} ${dwDur(el)}`):tile("b1 off",i18n("Новые настройки"),"—",i18n("Применить настройки через план"))}
    ${!ap?tile("fc off",`${i18n("Прогноз на")} ${per} ${i18n("мин")}`,"—",i18n("Появится после «Применить»"))
      :fc==null?tile("fc off",`${i18n("Прогноз на")} ${per} ${i18n("мин")}`,"…",`${i18n("Появится через")} ${Math.ceil(30-el)} ${i18n("с")}`)
      :tile("fc",`${i18n(el<P?"Прогноз на":"Итог за")} ${per} ${i18n("мин")}`,(el<P?"≈":"")+fc,i18n(dl<0?"меньше, чем с прежними настройками":dl>0?"больше, чем с прежними настройками":"столько же, сколько с прежними настройками"),
        `<span class="dw-dl ${dl<0?"dn":dl>0?"up":""}">${dl>0?"+":dl<0?"−":"±"}${Math.abs(dl)}</span>`)}
  </div>`;
  const nowX=ap&&el<P?+(el/P*100).toFixed(2):null;
  const fcBand=nowX!=null?`<rect x="${nowX}%" width="${(100-nowX).toFixed(2)}%" y="0" height="32" fill="url(#dwFc)"/><line x1="${nowX}%" x2="${nowX}%" y1="0" y2="32" stroke="var(--tx)" stroke-width="2"/>`:"";
  const row=(cls,l,range,A,body,empty)=>`<div class="dw-rl ${cls}"><b>${l}</b><span>${range}</span></div>
    <div class="dw-rt${empty?" off":""}"><svg width="100%" height="32" preserveAspectRatio="none">
      <defs><pattern id="dwFc" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="var(--rd)" opacity=".28"/></pattern></defs>${body}</svg></div>`;
  return kpi+`<div class="dw-rows">
    ${row("b0",i18n(ap?"Прежние":"Текущие"),sp(A0),A0,ticks(before,A0,"var(--mu)"))}
    ${row("b1",i18n("Новые"),ap?sp(A1):"—",ap?A1:null,ap?ticks(after,A1,"var(--rd)")+fcBand:"",!ap)}
    <span></span><div class="dw-tl-x">${[0,.25,.5,.75,1].map(p=>`<span>${p?`+${Math.round(p*per)} ${i18n("мин")}`:"0"}</span>`).join("")}</div>
  </div>
  <div class="dw-lg"><span><i class="b0"></i>${i18n(ap?"сработка с прежними настройками":"сработка с текущими настройками")}</span><span><i class="b1"></i>${i18n("сработка с новыми настройками")}</span>${nowX!=null?`<span><i class="fc"></i>${i18n("прогноз до конца периода")}</span>`:""}${ap?"":`<span class="sub">${i18n("Нажать «Применить», чтобы сравнить сработки текущих и новых настроек.")}</span>`}</div>`;
}
function dwCmpStripHtml(d,C){
  const{k,ap,s,strip}=C;
  const h=`<h4 class="dw-cs-h">${ap?i18n("Сработки с новыми настройками"):`${i18n("Сработки за последние")} ${dw.per} ${i18n("мин")}`}<span class="sub">${i18n("новые слева")}</span></h4>`;
  return`<section class="dw-cs">${h}${strip.length?dwStripHtml(strip,s,k,20):`<p class="sub">${i18n(ap?"С новыми настройками детектор ещё не сработал.":"За этот период детектор не сработал.")}</p>`}</section>`;
}
function dwDur(sec){sec=Math.floor(sec);return sec<60?`${sec} ${i18n("с")}`:`${Math.floor(sec/60)} ${i18n("мин")}${sec%60?` ${sec%60} ${i18n("с")}`:""}`}
// ── Архив и показ: запись маски и треков, показ на кадре (контракт 0.13.0) ──
// Как в Axxon One: Record mask to archive, Record objects tracking, Motion mask, Object tracking, Track lifespan.
// Свойства det: recordMask, recordTracks, showMask, showTracks, showTrackLifespan. Поиск в архиве (VMDA) ищет только по записанным трекам; записанную маску клиент показывает на кадре архива
const DW_ARC_K=new Set(["motion","tracker","neural"]);
// [свойство, подпись, только у движения, умолчание — нет поля]
const DW_ARC_F=[["recordMask","Записывать маску движения",1,true],["recordTracks","Записывать треки объектов",0,true],["showMask","Показывать маску движения",1,true],["showTracks","Показывать треки объектов",0,false],["showTrackLifespan","Показывать время жизни трека в секундах",0,false]];
// Значения объекта; нет поля — умолчание Axxon One
function dwArcOf(d){return Object.fromEntries(DW_ARC_F.map(([f,,,def])=>[f,typeof d[f]==="boolean"?d[f]:def]))}
// Поле есть у вида детектора и в схеме системы (у системы без 0.13.0 блока нет)
function dwArcHas(d,f){const k=dwKindOf(d),x=DW_ARC_F.find(y=>y[0]===f);return DW_ARC_K.has(k)&&!!x&&dwHas(d,f)&&(x[2]?k==="motion":true)}
// Показ треков выключили — время жизни трека без треков не видно, оно тоже выключается
function dwArcSet(id,f){const c=dwC(detNodeOf(id));c.arc[f]=!c.arc[f];if(f==="showTracks"&&!c.arc.showTracks)c.arc.showTrackLifespan=false;gear()}
function dwArcSw(id,c,f,help,dis){
  const on=!!c.arc[f],l=DW_ARC_F.find(x=>x[0]===f)[1].replace(/^(Записывать|Показывать) /,"");
  if(!dwArcHas(detNodeOf(id),f))return"";
  return`<div class="dw-f dw-arc-f${dis?" dis":""}" data-dw-arc="${f}"${pfa(detNodeOf(id),f)}><label class="dw-swl"${dis?` data-tip="${i18n(dis)}"`:""}><span class="sw ${on?"on":""}${dis?" dis":""}" role="switch" aria-checked="${on}"${dis?` aria-disabled="true"`:` ${onEv("click",["dwArcSet",id,f])}`} aria-label="${i18n(DW_ARC_F.find(x=>x[0]===f)[1])}"></span>${i18n(l[0].toUpperCase()+l.slice(1))}</label>${help?dwHelp(help):""}</div>`;
}
// Срок хранения метаданных — у домена детектора, страница «Хранение» опций
// Домен детектора: по серверу, а без сервера — домен устройства (камеры) из записи
function dwArcDomain(id){
  const sv=srv(id);if(sv)return domainOf(sv.id);
  // Вверх по родителям: камера в пуле домена знает свой домен (DEVICE_DOMAIN); родитель-домен — он сам
  let n=find(id)?.n;
  for(let i=0;n&&i<8;i++){if(domains.includes(n))return n;const did=DEVICE_DOMAIN[n.id];if(did)return domains.find(y=>y.id===did)||null;n=find(n.id)?.p}
  return null;
}
function dwArcDays(d){const st=SETTINGS.find(x=>x.id==="keep.metaDays"),dm=dwArcDomain(d.id);let v;try{v=st&&dm?optVal(st,dm):undefined}catch(e){}return st?optText(st,v??st.def):""}
function dwArcGoKeep(id){
  const d=dwArcDomain(id);
  navMark();goApp("sys");sys="keep";tab="gen";
  if(d)domainFilter=d.id;
  renderDomainMenu();paint();
  accFlash(()=>[...document.querySelectorAll('#main .op-row[data-set="keep.metaDays"], #main .hd h1, #main h1, [data-go="opt:keep"]')].filter((e,i,a)=>a.indexOf(e)===i));
}
function dwArcHtml(d,k,c){
  if(!DW_ARC_K.has(k)||!dwArcHas(d,"recordTracks"))return"";
  const m=k==="motion"&&dwArcHas(d,"recordMask"),a=c.arc,noRec=!a.recordTracks;
  const rec=dwArcSw(d.id,c,"recordMask","Сервер записывает маску движения в архив. Оператор видит сетку маски при просмотре архива.")+dwArcSw(d.id,c,"recordTracks","Поиск в архиве по объектам ищет по этим трекам. Сервер разбирает видео, поэтому нагрузка на сервер растёт.");
  const warn=noRec?`<div class="nt dw-arc-nt" role="status">${i18n("Детектор не записывает треки. Поиск в архиве не найдёт объекты этой камеры.")}</div>`:"";
  // Мастер детекторов: детектора ещё нет, домена у него нет — срока хранения не показываем
  const keep=d._dcv?"":`<p class="sub dw-arc-keep">${i18n("Сервер хранит метаданные")}: <b>${escHtml(dwArcDays(d))}</b>. ${i18n("Срок задаёт домен.")} <button type="button" class="lk" ${onEv("click",["dwArcGoKeep",`${d.id}`])}>${i18n("Срок хранения метаданных")}</button></p>`;
  const show=dwArcSw(d.id,c,"showMask","Оператор видит сетку на кадре. Зелёная клетка показывает движение без сработки. Красная клетка показывает сработку.")
    +dwArcSw(d.id,c,"showTracks","Оператор видит рамку объекта и линию его пути. Эта линия называется трек.")
    +dwArcSw(d.id,c,"showTrackLifespan","Над рамкой объекта оператор видит число секунд с момента, когда детектор нашёл объект. Превью кадра показывает это число.",a.showTracks?"":"Сначала включить «Показывать треки объектов».");
  return dwSec("Архив и показ",`<h5 class="dw-arc-h">${i18n("Записывать в архив")}</h5>${rec}${warn}${keep}<h5 class="dw-arc-h">${i18n("Показывать на кадре")}</h5>${show}`,"",` data-dw-arc-sec`);
}
// ── Файл нейросети (ЗАГЛУШКА до ответа на запрос api/requests/2026-11-16-142354Z-mockup-neural-model-file-request.md: в контракте 0.13.0 полей нет, данные живут в памяти страницы) ──
// Нейросетевой трекер: стандартная нейросеть (сервер подбирает её по процессору) или свой файл *.ann на сервере детектора.
// Трекер объектов: нейрофильтр — свой файл обязателен, стандартного файла у нейрофильтра нет (как в Axxon One).
// Выбор файла: список файлов, которые сервер нашёл в папке моделей, и путь вручную с проверкой на сервере.
const NN_DIR="/opt/AxxonSoft/DetectorPack/NeuroSDK";
const NN_PROC=[["cpu","CPU"],["gpu","GPU NVIDIA"],["npu","NPU Intel"]];
// Стандартная нейросеть, как «Detection neural network» в Axxon One: что ищет; файл сервер подбирает по процессору
const NN_STDK=[["person","Человек","Человек","person"],["persontop","Человек (вид сверху)","Человек (вид сверху)","person_top"],["vehicle","Машина","Машина","vehicle"],["pv","Человек и машина","Человек, машина","person_vehicle"]];
const nnStdFile=(k,p)=>`${(NN_STDK.find(x=>x[0]===k)||NN_STDK[0])[3]}_${p}.ann`;
// Файлы в папке моделей сервера: slot net — нейросеть трекера, flt — нейрофильтр
const NN_FILES=[
  {name:"people_topview_v3.ann",slot:"net",size:46,date:"02.10.2026",cls:"Человек (вид сверху)",proc:["gpu"],inp:"640 × 640"},
  {name:"warehouse_forklift_v2.ann",slot:"net",size:52,date:"14.09.2026",cls:"Человек, погрузчик",proc:["gpu","npu"],inp:"640 × 640"},
  {name:"parking_cars_v1.ann",slot:"net",size:38,date:"21.07.2026",cls:"Машина",proc:["cpu","gpu"],inp:"512 × 512"},
  {name:"moving_filter_v2.ann",slot:"flt",size:12,date:"30.08.2026",cls:"Человек, машина",proc:["cpu","gpu","npu"],inp:"224 × 224"},
  {name:"moving_filter_night_v1.ann",slot:"flt",size:12,date:"11.06.2026",cls:"Человек, машина (ночь)",proc:["gpu"],inp:"224 × 224"}];
const nn={draft:{},saved:{},chk:{},scan:{}};
const nnSlotOf=k=>k==="neural"?"net":k==="tracker"?"flt":null;
const nnFile=name=>NN_FILES.find(f=>f.name===name);
const nnBase=p=>String(p||"").split(/[\\/]/).pop();
function nnInit(id){return{proc:"gpu",net:{src:"std",std:"person",file:"",path:""},flt:{on:false,file:"",path:""}}}
function nnD(id){if(!nn.saved[id])nn.saved[id]=nnInit(id);if(!nn.draft[id])nn.draft[id]=JSON.parse(JSON.stringify(nn.saved[id]));return nn.draft[id]}
function nnS(id){nnD(id);return nn.saved[id]}
function nnCommit(id){if(nn.draft[id])nn.saved[id]=JSON.parse(JSON.stringify(nn.draft[id]))}
function nnRevert(id){if(nn.saved[id])nn.draft[id]=JSON.parse(JSON.stringify(nn.saved[id]));delete nn.chk[id]}
function nnSrv(d){try{return serverNameOf(d)||"—"}catch(e){return"—"}}
const nnProcName=p=>(NN_PROC.find(x=>x[0]===p)||[,p])[1];
// Что выбрано, текстом для плана: «Стандартная нейросеть» или имя файла
function nnPickText(s,slot){
  if(slot==="net"&&s.net.src==="std")return`${i18n("Стандартная нейросеть")}: ${i18n((NN_STDK.find(x=>x[0]===s.net.std)||NN_STDK[0])[1])}`;
  const f=s[slot].file;return f?nnBase(f):"—";
}
function nnDiffRows(d,k,row){
  const slot=nnSlotOf(k);if(!slot)return;
  const c=nnD(d.id),s=nnS(d.id);
  if(c.proc!==s.proc)row(["nn"],"Процессор нейросети",nnProcName(s.proc),nnProcName(c.proc));
  if(slot==="flt"&&c.flt.on!==s.flt.on)row(["nn"],"Нейрофильтр",i18n(s.flt.on?"вкл":"выкл"),i18n(c.flt.on?"вкл":"выкл"));
  const a=nnPickText(s,slot),b=nnPickText(c,slot);
  if(a!==b)row(["nn"],slot==="net"?"Файл нейросети":"Файл нейрофильтра",a,b);
}
// Ошибка выбора: файла нет, файл не для этого процессора, у включённого нейрофильтра нет файла
function nnProblem(d,k){
  const slot=nnSlotOf(k);if(!slot)return null;
  const c=nnD(d.id),x=c[slot];
  if(slot==="flt"&&!x.on)return null;
  if(slot==="net"&&x.src==="std")return null;
  if(!x.file)return{t:x.src==="path"?"Ввести путь к файлу на сервере.":slot==="flt"?"Выбрать файл нейрофильтра. Без файла нейрофильтр не работает.":"Выбрать файл нейросети или стандартную нейросеть."};
  // Путь вручную: «Применить» — только после проверки этого пути на сервере
  if(x.src==="path"){const r=nn.chk[d.id];
    if(!r||r.file!==x.file)return{t:"Нажать «Проверить файл». Консоль применит путь только после проверки на сервере."};
    if(r.bad)return{t:r.bad,raw:true}}
  const f=nnFile(nnBase(x.file));
  if(f&&!f.proc.includes(c.proc)){const p=f.proc.map(nnProcName).join(", ");return{t:`${i18n("Файл")} ${f.name} ${i18n("работает только на")} ${p}. ${i18n("Выбрать другой процессор или другой файл.")}`,fix:f.proc[0]}}
  return null;
}
function nnSet(id,key,v){
  const c=nnD(id),ks=key.split(".");let o=c;ks.slice(0,-1).forEach(x=>o=o[x]);o[ks[ks.length-1]]=v;
  gear();
}
function nnProc(id,p){nnSet(id,"proc",p)}
// Выбор из списка. Значение: std — стандартная, @path — указать путь, иначе имя файла в папке моделей
function nnPickA(id,slot,v){
  const c=nnD(id),x=c[slot];
  if(v==="std"){x.src="std";x.file=""}
  else if(v==="@path"){x.src="path";x.file=(x.path||"").trim()}
  else if(!v){x.src="file";x.file=""}
  else{x.src="file";x.file=`${NN_DIR}/${v}`}
  delete nn.chk[id];gear();
}
// Файл из окна выбора на сервере: путь вручную, как если бы человек ввёл его сам
function nnCurFile(id,slot){return nnD(id)[slot].file||""}
function nnBrowsed(id,slot,file){nnPickA(id,slot,"@path");nnPath(id,slot,file);gear()}
function nnScan(id){nn.scan[id]=Date.now();toast("Сервер обновил список файлов в папке моделей. Заглушка: список не изменился.");gear()}
// Путь вручную: поле пути и «Проверить файл». Проверка — заглушка: файл есть, если он в NN_FILES
function nnPath(id,slot,v){
  const x=nnD(id)[slot];x.path=v;x.file=v.trim();delete nn.chk[id];
  // Без перерисовки: фокус остаётся в поле. Старый итог проверки и карточка файла больше не верны
  document.querySelectorAll("[data-nn-sec] .nn-card,[data-nn-sec] .nn-err").forEach(e=>e.remove());
  const st=document.querySelector("[data-dw-st]"),n=detNodeOf(id);if(st&&n)st.innerHTML=dwStateHtml(n);
}
function nnCheck(id,slot,d){
  const x=nnD(id)[slot],p=x.file,sid=detSrvOf(detNodeOf(id));
  const done=r=>{r.file=p;nn.chk[id]=r;gear()};
  const fmt=i18n("Файл должен быть в формате *.ann. Выбрать файл *.ann.");
  const none=`${i18n("Сервер")} «${nnSrv(detNodeOf(id))}» ${i18n("не нашёл файл. Проверить путь. Файл должен лежать на сервере детектора, а не на этом компьютере.")}`;
  if(!p)return done({bad:i18n("Ввести путь к файлу на сервере.")});
  if(!/\.ann$/i.test(p))return done({bad:fmt});
  // Файлы из списка NN_FILES (папка моделей страницы) известны сразу; остальные — в том числе выбранные в окне на сервере — проверяет сервер
  // командой neural.checkModel вида server; без неё — только по списку
  if(nnFile(nnBase(p)))return done({ok:true});
  if(sid&&can("runUnitAction")&&(KINDS.get("server")?.actions||[]).some(a=>a.id==="neural.checkModel")){
    unitAction(sid,"neural.checkModel",{path:p}).then(m=>done({ok:true,model:m})).catch(e=>{
      const rs=e?.problem?.params?.reason;
      done({bad:rs==="notFound"?none:rs==="badFormat"?fmt:problemText(e,detNodeOf(id))});
    });
    return;
  }
  done(nnFile(nnBase(p))?{ok:true}:{bad:none});
}
// Карточка выбранного файла: что распознаёт, на каком процессоре работает, размер входа, размер файла и дата
function nnCardHtml(d,slot,c){
  const x=c[slot];
  if(slot==="net"&&x.src==="std"){const k=NN_STDK.find(y=>y[0]===x.std)||NN_STDK[0];
    return`<div class="nn-card"><div class="nn-card-h">${lu("server",14)}<b>${i18n("Стандартная нейросеть")}</b></div>
    <div class="dw-f"><label>${i18n("Что ищет нейросеть")}</label><select ${onEv("change",["nnSet",`${d.id}`,"net.std",onEv.value])}>${NN_STDK.map(([v,l])=>`<option value="${v}"${v===k[0]?" selected":""}>${i18n(l)}</option>`).join("")}</select></div>
    <dl class="nn-dl"><dt>${i18n("Файл")}</dt><dd>${nnStdFile(k[0],c.proc)} <span class="sub">${i18n("сервер подбирает файл по процессору")}</span></dd><dt>${i18n("Объекты")}</dt><dd>${i18n(k[2])}</dd></dl></div>`}
  if(!x.file)return"";
  if(x.src==="path"){const r=nn.chk[d.id];if(!r?.ok||r.file!==x.file)return""}
  const f=nnFile(nnBase(x.file));
  if(!f)return"";
  const dir=x.file.slice(0,x.file.length-f.name.length).replace(/\/$/,"")||NN_DIR;
  return`<div class="nn-card"><div class="nn-card-h">${lu("file-text",14)}<b>${escHtml(f.name)}</b><span class="sub">${escHtml(dir)}</span></div>
    <dl class="nn-dl"><dt>${i18n("Объекты")}</dt><dd>${escHtml(i18n(f.cls))}</dd><dt>${i18n("Процессор")}</dt><dd>${f.proc.map(nnProcName).join(", ")}</dd><dt>${i18n("Вход нейросети")}</dt><dd>${f.inp}</dd><dt>${i18n("Файл")}</dt><dd>${f.size} ${i18n("МБ")} · ${f.date}</dd></dl></div>`;
}
function nnErrHtml(d,k){
  const p=nnProblem(d,k);if(!p)return"";
  return`<div class="nt err nn-err" role="alert">${escHtml(p.raw?p.t:i18n(p.t))}${p.fix?` <button type="button" class="lk" ${onEv("click",["nnProc",`${d.id}`,p.fix])}>${i18n("Выбрать")} ${nnProcName(p.fix)}</button>`:""}</div>`;
}
function nnProcHtml(id,c){
  return`<div class="dw-f"><label>${i18n("Процессор")}</label><span class="dw-seg">${NN_PROC.map(([v,l])=>`<button type="button" class="${c.proc===v?"on":""}" aria-pressed="${c.proc===v}" ${onEv("click",["nnProc",id,v])}>${l}</button>`).join("")}</span>
    ${dwHelp("Процессор выполняет нейросеть. На GPU NVIDIA детектор запускается несколько минут после «Применить».")}</div>`;
}
function nnPathHtml(id,slot,x,d){
  const r=nn.chk[id];
  return`<div class="nn-path"><input type="text" class="dw-txt nn-path-in" spellcheck="false" placeholder="${NN_DIR}/model.ann" value="${escHtml(x.path||x.file||"")}" aria-label="${i18n("Путь к файлу на сервере")}" ${onEv("input",["nnPath",id,slot,onEv.value])}>
    <button type="button" class="btn s" ${onEv("click",["nnCheck",id,slot])}>${i18n("Проверить файл")}</button></div>
    ${r?.ok&&r.file===x.file?`<div class="nt ok nn-err" role="status">${i18n("Сервер нашёл файл.")}</div>`:""}
    <p class="sub dw-help">${i18n("Путь к файлу *.ann на сервере")} «${escHtml(nnSrv(d))}». ${i18n("Обычно файлы лежат в папке")} ${NN_DIR}.</p>`;
}
// Список файлов в папке моделей сервера и путь вручную
function nnField(d,slot,c){
  const id=`${d.id}`,x=c[slot],L=NN_FILES.filter(f=>f.slot===slot);
  const cur=slot==="net"&&x.src==="std"?"std":x.src==="path"?"@path":nnBase(x.file)||"";
  const opts=(slot==="net"?`<option value="std"${cur==="std"?" selected":""}>${i18n("Стандартная нейросеть (подбирает сервер)")}</option>`:`<option value=""${cur?"":" selected"}>${i18n("Выбрать файл…")}</option>`)
    +`<optgroup label="${escHtml(`${i18n("Файлы в папке моделей сервера")} «${nnSrv(d)}»`)}">${L.map(f=>`<option value="${escHtml(f.name)}"${cur===f.name?" selected":""}>${escHtml(f.name)} — ${escHtml(i18n(f.cls))}</option>`).join("")}</optgroup>`
    +`<option value="@path"${cur==="@path"?" selected":""}>${i18n("Указать путь вручную…")}</option>`;
  return`<div class="dw-f"><label>${i18n(slot==="net"?"Файл нейросети":"Файл нейрофильтра")}</label><div class="sp-inl"><select class="nn-sel" ${onEv("change",["nnPickA",id,slot,onEv.value])}>${opts}</select>${spBtn({mode:"file",sid:String(detSrvOf(d)||""),type:"ann",key:`nn:${id}:${slot}`,onChoose:["nnBrowsed",id,slot],cur:["nnCurFile",id,slot]})}</div>
    ${x.src==="path"?nnPathHtml(id,slot,x,d):`<p class="sub dw-help nn-scan">${i18n("Сервер показывает файлы *.ann из папки")} ${NN_DIR}. ${i18n("Чтобы добавить свой файл, положить его в эту папку на сервере.")} ${i18n("Свой файл можно указать только у сервера на Linux.")} <button type="button" class="lk" ${onEv("click",["nnScan",id])}>${i18n("Обновить список")}</button></p>`}</div>`;
}
function nnSecHtml(d,k){
  const slot=nnSlotOf(k);if(!slot)return"";
  const id=`${d.id}`,c=nnD(d.id),x=c[slot];
  const field=nnField(d,slot,c);
  const stub=`<p class="sub" data-plan-stub>${i18n("Заглушка: в контракте 0.13.0 нет полей для файла нейросети. Консоль хранит выбор только в странице.")}</p>`;
  if(slot==="flt"){
    const sw=`<div class="dw-f nn-sw"><label class="dw-swl"><span class="sw ${x.on?"on":""}" role="switch" aria-checked="${x.on}" aria-label="${i18n("Нейрофильтр")}" ${onEv("click",["nnSet",id,"flt.on",!x.on])}></span>${i18n("Включить нейрофильтр")}</label>
      ${dwHelp("Нейрофильтр проверяет каждый трек нейросетью и отбрасывает ложные: тени, листву, блики. У нейрофильтра нет стандартного файла: нужен свой файл.")}</div>`;
    return dwSec("Нейрофильтр",sw+(x.on?field+nnErrHtml(d,k)+nnCardHtml(d,slot,c)+nnProcHtml(id,c):"")+stub,"",` data-nn-sec`);
  }
  return dwSec("Нейросеть",field+nnErrHtml(d,k)+nnCardHtml(d,slot,c)+nnProcHtml(id,c)+stub,"",` data-nn-sec`);
}
// ── Панель настроек ──
function dwSec(title,body,x="",attr=""){return`<section class="dw-sec"${attr}><h4>${i18n(title)}${x}</h4>${body}</section>`}
function dwHelp(t){return`<p class="sub dw-help">${i18n(t)}</p>`}
// Нет ограничения: размер объекта от 0 × 0 % и до 100 × 100 % кадра, ширина номера от 0 до 100 %
const dwNoMin=c=>c.min[0]===0&&c.min[1]===0,dwNoMax=c=>c.max[0]===1&&c.max[1]===1;
function dwPwText(c){return c.pw[0]===0&&c.pw[1]===1?i18n("без ограничения"):`${(c.pw[0]*100).toFixed(1)}–${(c.pw[1]*100).toFixed(1)}%`}
function dwRange(id,key,l,min,max,step,unit,help){
  const c=dwC(detNodeOf(id)),v=key.includes(".")?c[key.split(".")[0]][+key.split(".")[1]]:c[key];
  const shown=unit==="%f"?Math.round(v*100):v;
  return`<div class="dw-f"><label>${i18n(l)} <b data-dw-out="${key}">${shown}${unit==="%f"?"%":unit?" "+i18n(unit):""}</b></label>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${unit==="%f"?Math.round(v*1000)/10:v}" ${onEv("input",["dwSet",id,key,onEv.value,onEv.el])}>
    ${help?dwHelp(help):""}</div>`;
}
function dwNum(id,key,l,min,max,unit,help){
  const c=dwC(detNodeOf(id));
  return`<div class="dw-f dw-num"><label>${i18n(l)}</label><span class="dw-in"><input type="number" min="${min}" max="${max}" value="${c[key]}" ${onEv("input",["dwSet",id,key,onEv.value,onEv.el])}><span>${i18n(unit)}</span></span>${help?dwHelp(help):""}</div>`;
}
function dwChips(id,list,cur,fn,sid=""){
  return`<div class="dw-chips">${list.map(cl=>`<button type="button" class="dw-chip${cur.includes(cl)?" on":""}" aria-pressed="${cur.includes(cl)}" ${onEv("click",sid?[fn,id,sid,cl]:[fn,id,cl])}>${cur.includes(cl)?lu("check",12):""}${i18n(DW_CLS[cl])}</button>`).join("")}</div>`;
}
function dwSizeHtml(id){
  const c=dwC(detNodeOf(id)),p=v=>Math.round(v*1000)/10;
  const row=(m,l)=>`<div class="dw-sz-r"><span>${i18n(l)}</span><span class="dw-in"><input type="number" min="0" max="100" step="0.5" value="${p(c[m][0])}" data-dw-size="${m}.0" ${onEv("input",["dwSet",id,m+".0",onEv.value,onEv.el])}><span>×</span><input type="number" min="0" max="100" step="0.5" value="${p(c[m][1])}" data-dw-size="${m}.1" ${onEv("input",["dwSet",id,m+".1",onEv.value,onEv.el])}><span>% ${i18n("кадра")}</span></span><span class="sub dw-nolim" data-dw-nolim="${m}"${(m==="min"?dwNoMin(c):dwNoMax(c))?"":" hidden"}>${i18n("без ограничения")}</span></div>`;
  return`<div class="dw-f">${row("min","Не меньше")}${row("max","Не больше")}
    ${dwHelp(dw.lay.size&&!id.startsWith(DC_V)?"Кадр показывает рамки размеров. Чтобы изменить размер, тянуть угол рамки мышью.":"Детектор не замечает объекты меньше и больше этих размеров. Консоль считает ширину и высоту в процентах кадра.")}</div>`;
}
function dwSizeSec(id){
  return dwSec("Размер объекта",dwSizeHtml(id),` <button type="button" class="btn s dw-sec-b${dw.lay.size?" on":""}" aria-pressed="${dw.lay.size}" ${onEv("click",["dwLay","size"])}>${i18n(dw.lay.size?"Скрыть на кадре":"Показать на кадре")}</button>`,` data-dw-size-sec`);
}
function dwPtsHtml(id,kd,zid,pts){
  const b=`${kd}:${zid}`,pc=v=>Math.round(v*1000)/10,few=pts.length<=3;
  const row=(p,i)=>`<div class="dw-pt${dw.pt&&dw.pt.b===b&&dw.pt.i===i?" sel":""}"><button type="button" class="lk dw-pt-n" data-tip="${i18n("Выбрать точку на кадре")}" ${onEv("click",["dwPtPick",id,kd,zid,i])}>${i+1}</button>
    <label>X <input type="number" min="0" max="100" step="0.5" value="${pc(p[0])}" data-dw-pt="${b}:${i}:0" aria-label="${i18n("Точка")} ${i+1}: X" ${onEv("input",["dwPtSet",id,kd,zid,i,0,onEv.value])}></label>
    <label>Y <input type="number" min="0" max="100" step="0.5" value="${pc(p[1])}" data-dw-pt="${b}:${i}:1" aria-label="${i18n("Точка")} ${i+1}: Y" ${onEv("input",["dwPtSet",id,kd,zid,i,1,onEv.value])}></label><span class="sub">% ${i18n("кадра")}</span>
    <button type="button" class="btn s dw-del" aria-label="${i18n("Удалить точку")} ${i+1}" data-tip="${i18n(few?"В зоне должно быть не меньше трёх точек":"Удалить точку")}"${few?" disabled":""} ${onEv("click",["dwPtDelBtn",id,kd,zid,i])}>${lu("trash",14)}</button></div>`;
  return`<div class="dw-pts">${pts.map(row).join("")}<div class="dw-row"><button type="button" class="btn s"${pts.length>=DW_PMAX?" disabled":""} ${onEv("click",["dwPtAdd",id,kd,zid])}>${lu("plus",14)}${i18n("Точка")}</button></div></div>`;
}
// Строки областей поддетектора: как строки зон детектора — имя, число точек, список точек у области в фокусе
function dwSubZonesHtml(id,s,col){
  const z=[["sub",s.kind==="a2a"?"Область 1":"Область",s.area.pts]];if(s.kind==="a2a")z.push(["sub2","Область 2",s.area2.pts]);
  const pn=pts=>`${pts.length} ${i18n(plural(pts.length,"точка|точки|точек"))}`;
  const rows=z.map(([kd,l,pts])=>{const key=`${kd}:${s.id}`,on=dw.sel===key;
    return`<div class="dw-ar${on?" sel":""}" data-dw-zone="${escHtml(key)}">${dwArToggle(on,["dwSubZoneSel",kd,s.id],col,i18n(l),pn(pts))}</div>${on?dwPtsHtml(id,kd,s.id,pts):""}`}).join("");
  if(!dwSubExOk(s))return`<div class="dw-f"><label>${i18n(s.kind==="a2a"?"Области":"Область")}</label>${rows}</div>`;
  // Пробел F120: свои исключения поддетектора «Оставленный предмет» — вдобавок к исключениям детектора
  const ex=s.ex.map((x,j)=>{const zid=`${s.id}~${x.id}`,key=`subx:${zid}`,on=dw.sel===key;
    return`<div class="dw-ar${on?" sel":""}" data-dw-zone="${escHtml(key)}">${dwArToggle(on,["dwSubZoneSel","subx",zid],"var(--dw-ex)",`${i18n("Исключение")} ${j+1}`,`${i18n("поддетектор не смотрит")} · ${pn(x.pts)}`)}
      <button type="button" class="btn s dw-del" aria-label="${i18n("Удалить исключение")} ${j+1}" data-tip="${i18n("Удалить исключение")}" ${onEv("click",["dwSubExDel",id,s.id,x.id])}>${lu("trash",14)}</button></div>${on?dwPtsHtml(id,"subx",zid,x.pts):""}`}).join("");
  const drawing=dw.tool==="subx"&&dw.toolSub===s.id;
  return`<div class="dw-f"><label>${i18n("Области")}</label>${rows}${ex}
    <div class="dw-row"><button type="button" class="btn s${drawing?" on":""}" aria-pressed="${drawing}" data-dw-subx-add ${onEv("click",["dwSubExTool",id,s.id])}>${lu("plus",14)}${i18n("Исключение")}</button></div></div>`;
}
function dwSubZoneSel(kd,sid){const key=`${kd}:${sid}`;dw.sel=dw.sel===key?null:key;dw.pt=null;gear()}
// Свои исключения есть только у «Оставленного предмета» и только если схема вида поддетектора знает extraZones
function dwSubExOk(s){const u=dwSubUnits(dwD()||{}).find(x=>x.id===s.id);const kk=u?nodeKind(u):"subdet";return s.kind==="abandoned"&&kindHasProp(kk,"extraZones")&&!kindFieldOff(kk,"extraZones")}
// Исключение поддетектора на кадре: «subx:<id поддетектора>~<id исключения>»
function dwSubX(c,zid){const[sid,xid]=String(zid).split("~"),s=c.subs.find(y=>y.id===sid);return{s,x:s?.ex?.find(y=>y.id===xid)||null}}
// Заголовок зоны — кнопка раскрытия списка точек: стрелка, цвет, имя, число точек
function dwArToggle(on,ev,col,name,meta){
  return`<button type="button" class="dw-ar-t" aria-expanded="${on}" data-tip="${i18n(on?"Скрыть точки зоны":"Показать точки зоны")}" ${onEv("click",ev)}><span class="tw">${on?TW_OPEN:TW_SHUT}</span><i class="dw-sw" style="background:${col}"></i><span class="dw-ar-n">${name}</span><span class="sub">${meta}</span></button>`;
}
function dwAreasHtml(id,k,c){
  const rows=c.areas.map(a=>`<div class="dw-ar${dw.sel===a.id?" sel":""}" data-dw-zone="${escHtml(a.id)}">${dwArToggle(dw.sel===a.id,["dwSelect",a.id],`var(--dw-${a.type})`,escHtml(dwAreaName(a)),`${i18n(a.type==="ex"?"детектор не смотрит":"детектор смотрит")} · ${a.pts.length} ${i18n(plural(a.pts.length,"точка|точки|точек"))}`)}
      <button type="button" class="btn s dw-del" aria-label="${i18n("Удалить")}" ${onEv("click",["dwAreaDel",id,a.id])}>${lu("trash",14)}</button></div>${dw.sel===a.id?dwPtsHtml(id,"area",a.id,a.pts):""}`).join("");
  const line=c.line?`<div class="dw-ar"><span class="tw"></span><i class="dw-sw" style="background:var(--dw-ln)"></i><span>${i18n("Линия")} A–B</span><span class="sub">${i18n("детектор ждёт пересечения")}</span></div>`:"";
  const empty=!c.areas.some(a=>a.type==="in")&&k!=="linecross"?`<p class="sub">${i18n("Зоны нет: детектор смотрит на весь кадр.")}</p>`
    :k==="linecross"&&!c.line?`<p class="sub">${i18n("Линия не нарисована: детектор не сработает. Нажать «Нарисовать линию» и протянуть линию A–B по кадру.")}</p>`:"";
  return rows+line+empty+`<div class="dw-row">${k!=="linecross"?`<button type="button" class="btn s" ${onEv("click",["dwTool","in"])}>${lu("plus",14)}${i18n("Зона")}</button>`:""}${dwHas(detNodeOf(id),"extraZones")?`<button type="button" class="btn s" ${onEv("click",["dwTool","ex"])}>${lu("plus",14)}${i18n("Исключение")}</button>`:""}${k==="linecross"?`<button type="button" class="btn s" ${onEv("click",["dwTool","line"])}>${c.line?i18n("Нарисовать линию заново"):lu("plus",14)+i18n("Нарисовать линию")}</button>`:""}</div>`;
}
function dwDirHtml(id,cur,fn,sid=""){
  const o=[["ab","A → B"],["ba","B → A"],["both","В обе стороны"]];
  return`<span class="dw-seg">${o.map(([v,l])=>`<button type="button" class="${cur===v?"on":""}" ${onEv("click",sid?[fn,id,sid,v]:[fn,id,v])}>${i18n(l)}</button>`).join("")}</span>`;
}
// Вкладка карточки: «Поддетекторы», если поддетектор выбран или создаётся; иначе — что выбрал пользователь
function dwPtab(){return dw.subSel||dw.subNew?"sub":(dw.ptab||"det")}
function dwPtabSet(v){
  if(v!=="sub"||dwPtab()==="sub"){dw.subSel=null;dw.subNew=false}
  dw.ptab=v;dwSubToolDrop();gear();renderTree();
  const r=document.getElementById("dwRight");if(r)r.scrollTop=0;
}
// «Изменить размер у детектора»: вкладка «Детектор», прокрутка к разделу «Размер объекта» и вспышка на нём.
// Вспышка переживает перерисовку окна (flashKeepSet → flashReapply): по http запись детектора по событию потока
// приходит через доли секунды и заменяет раздел
function dwSizeGo(){
  dwPtabSet("det");
  const q="#dwRight [data-dw-size-sec]";
  accFlash(()=>{const el=document.querySelector(q);if(el){const r=el.closest(".dw-right");r.scrollTop=el.offsetTop-r.offsetTop-8}return el?[el]:[]},true);
  flashKeepSet([q]);
}
function dwSubsHtml(id,k,c){
  const E=dwEval(c,k);
  // Выбранный поддетектор занимает вкладку вместо списка, «Все поддетекторы» возвращает список
  const one=c.subs.some(s=>s.id===dw.subSel);
  const back=one?`<div class="dw-row dw-back"><button type="button" class="btn s" ${onEv("click",["dwSubSel",dw.subSel])}>${lu("chevron-left",14)}${i18n("Все поддетекторы")}</button></div>`:"";
  const rows=back+c.subs.map((s,i)=>{
    if(one&&s.id!==dw.subSel)return"";
    const col=DW_SUBC[i%DW_SUBC.length],n=E.fires.filter(f=>f.sub===s.id).length,op=dw.subSel===s.id;
    return`<div class="dw-sub${s.on?"":" off"}${op?" sel":""}" style="--c:${col}" data-dw-sub="${escHtml(s.id)}">
      <div class="dw-sub-h"><button type="button" class="dw-sub-t" aria-expanded="${op}" ${onEv("click",["dwSubSel",s.id])}><span class="tw">${op?TW_OPEN:TW_SHUT}</span><i class="dw-sw" style="background:${col}"></i><span class="dw-sub-tt"><b>${escHtml(s.name)}</b><span class="sub">${i18n(DW_SUBN[s.kind])}</span></span></button>
        <span class="dw-sub-n">${s.kind==="mask"?i18n("без событий"):`${n} ${i18n("сраб.")}`}</span>
        <div class="sw ${s.on?"on":""}" role="switch" aria-checked="${s.on}" aria-label="${i18n("Включён")}"${dwSubPf(id,s,"enabled")} ${onEv("click",["dwSubOn",id,s.id])}></div></div>
      ${op?`<div class="dw-sub-b">${dwSubBodyHtml(id,k,s)}</div>`:""}</div>`}).join("");
  const empty=c.subs.length?"":`<p class="sub">${i18n(k==="tracker"?"У трекера нет поддетекторов. Трекер сам не создаёт событий: чтобы получать события, создать поддетектор.":"Поддетекторов нет. Поддетектор добавляет к событиям детектора событие по своему условию: линия, область, время.")}</p>`;
  if(one)return rows;
  const add=dw.subNew?dwSubNewHtml(id,k):`<div class="dw-row"><button type="button" class="btn s" ${onEv("click",["dwSubNewOpen"])}>${lu("plus",14)}${i18n("Создать поддетектор")}</button></div>`;
  return rows+empty+add+dwHelp("Детектор находит объекты, а поддетектор решает, когда сработать. Зоны детектирования и размер объекта детектора действуют на все его поддетекторы. Свой размер поддетектора пропускает только часть объектов детектора.");
}
// Правило 2 версии профиля: метка поля поддетектора — по виду его объекта (subdet или вид плагина с vms.subdetector/1)
function dwSubPf(id,s,f){const u=dwSubUnits(detNodeOf(id)||{}).find(x=>x.id===s.id);return pfa(u?nodeKind(u):"subdet",f)}
// Пробел F123: свой размер объекта поддетектора — «как у детектора» (нет поля objectSize) или свой (поле objectSize).
// Поле есть у вида поддетектора, и сервер его не прячет
function dwSubSzOk(s){const u=dwSubUnits(dwD()||{}).find(x=>x.id===s.id);const kk=u?nodeKind(u):"subdet";return kindHasProp(kk,"objectSize")&&!kindFieldOff(kk,"objectSize")}
function dwSubSizeHtml(id,k,s){
  const c=dwC(detNodeOf(id)),own=!!s.size,pc=v=>Math.round(v*1000)/10,p=a=>`${pc(a[0])} × ${pc(a[1])} %`;
  const seg=`<span class="dw-seg" data-dw-subsz>${[[false,"Как у детектора"],[true,"Свой"]].map(([v,l])=>`<button type="button" class="${own===v?"on":""}" aria-pressed="${own===v}" ${onEv("click",["dwSubSzMode",id,s.id,v])}>${i18n(l)}</button>`).join("")}</span>`;
  const det=DW_SIZE.has(k)&&dwHas(detNodeOf(id),"objectSize");
  if(!own)return`<div class="dw-f"${dwSubPf(id,s,"objectSize")}><label>${i18n("Размер объекта")}</label>${seg}
    ${det?`<div class="dw-sz-r"><span>${i18n("Не меньше")}</span><b>${dwNoMin(c)?i18n("без ограничения"):p(c.min)}</b></div><div class="dw-sz-r"><span>${i18n("Не больше")}</span><b>${dwNoMax(c)?i18n("без ограничения"):p(c.max)}</b></div>`:`<p class="sub">${i18n("Детектор не ограничивает размер объекта.")}</p>`}
    ${dwHelp("Поддетектор получает объекты с размером детектора. Чтобы поддетектор пропускал только часть этих объектов, выбрать «Свой».")}
    ${det?`<div class="dw-row"><button type="button" class="btn s" ${onEv("click",["dwSizeGo"])}>${i18n("Изменить размер у детектора")}</button></div>`:""}</div>`;
  const row=(m,l)=>`<div class="dw-sz-r"><span>${i18n(l)}</span><span class="dw-in"><input type="number" min="0" max="100" step="0.5" value="${pc(s.size[m][0])}" data-dw-subsz="${m}.0" aria-label="${i18n(l)}: ${i18n("ширина")}" ${onEv("input",["dwSubSz",id,s.id,m,0,onEv.value])}><span>×</span><input type="number" min="0" max="100" step="0.5" value="${pc(s.size[m][1])}" data-dw-subsz="${m}.1" aria-label="${i18n(l)}: ${i18n("высота")}" ${onEv("input",["dwSubSz",id,s.id,m,1,onEv.value])}><span>% ${i18n("кадра")}</span></span></div>`;
  return`<div class="dw-f"${dwSubPf(id,s,"objectSize")}><label>${i18n("Размер объекта")}</label>${seg}${row("min","Не меньше")}${row("max","Не больше")}
    ${dwHelp(det?"Поддетектор получает только объекты, которые нашёл детектор. Из них поддетектор не замечает объекты меньше и больше этих размеров. Консоль считает ширину и высоту в процентах кадра.":"Поддетектор не замечает объекты меньше и больше этих размеров. Консоль считает ширину и высоту в процентах кадра.")}</div>`;
}
// «Свой» начинает с размера детектора; «Как у детектора» убирает поле objectSize
function dwSubSzMode(id,sid,own){
  const s=dwSubOf(id,sid);if(!s||dwRoRefuse(id))return;
  if(!own)s.size=null;else if(!s.size){const d=detNodeOf(id),c=dwC(d),det=DW_SIZE.has(dwKindOf(d))&&dwHas(d,"objectSize");s.size={min:det?c.min.slice():[0,0],max:det?c.max.slice():[1,1]}}
  gear();
}
// Ввод в процентах кадра (0–100, шаг 0,5). Меньшее не выше большего: второе значение идёт за первым
function dwSubSz(id,sid,m,i,v){
  const s=dwSubOf(id,sid);if(!s?.size||v===""||v==null||dwRoRefuse(id))return;v=+v;if(!Number.isFinite(v))return;
  v=Math.min(1,Math.max(0,Math.round(v*10)/1000));s.size[m][i]=v;
  const o=m==="min"?"max":"min";if(m==="min"?s.size.max[i]<v:s.size.min[i]>v){s.size[o][i]=v;const el=dwRoot()?.querySelector(`[data-dw-subsz="${o}.${i}"]`);if(el)el.value=Math.round(v*1000)/10}
  dwSoon();
}
function dwSubBodyHtml(id,k,s){
  const num=(key,l,min,max,unit,help)=>`<div class="dw-f dw-num"${key==="time"?dwSubPf(id,s,"timeSec"):""}><label>${i18n(l)}</label><span class="dw-in"><input type="number" min="${min}" max="${max}" value="${s[key]}" ${onEv("input",["dwSubSet",id,s.id,key,onEv.value,onEv.el])}>${unit?`<span>${i18n(unit)}</span>`:""}</span>${help?dwHelp(help):""}</div>`;
  const seg=o=>`<span class="dw-seg"${dwSubPf(id,s,"timeMode")}>${o.map(([v,l])=>`<button type="button" class="${s.mode===v?"on":""}" ${onEv("click",["dwSubMode",id,s.id,v])}>${i18n(l)}</button>`).join("")}</span>`;
  const f=[`<div class="dw-f"><label>${i18n("Имя")}</label><input type="text" class="dw-txt" value="${escHtml(s.name)}" aria-label="${i18n("Имя поддетектора")}" ${onEv("input",["dwSubName",id,s.id,onEv.value])}></div>`];
  // Пробел F118: трекер не ищет оставленные предметы — поддетектор не сработает; кнопка включает поиск в черновике трекера
  const dd=detNodeOf(id);
  if(s.kind==="abandoned"&&dd&&dwHas(dd,"detectUnattendedObjects")&&dwC(dd).fine?.detectUnattendedObjects===false)
    f.unshift(`<div class="dw-warn" role="status" data-dw-unatt>${lu("triangle-alert",14)}<div><b>${i18n("Трекер не ищет оставленные предметы")}</b><p class="sub">${i18n("У трекера выключен параметр «Искать оставленные предметы». Поддетектор не сработает, пока поиск выключен.")}</p>
      <div class="dw-row"><button type="button" class="btn s" ${onEv("click",["dwUnattOn",id])}>${i18n("Включить поиск у трекера")}</button></div></div></div>`);
  if(s.kind==="line")f.push(`<div class="dw-f"><label>${i18n("Направление")}</label>${dwDirHtml(id,s.dir,"dwSubDir",s.id)}${dwHelp("Линия поддетектора показана на кадре. Чтобы изменить линию, тянуть её концы мышью.")}</div>`);
  else{const c=dwC(detNodeOf(id)),col=DW_SUBC[c.subs.indexOf(s)%DW_SUBC.length];f.push(dwSubZonesHtml(id,s,col)+dwHelp(dwSubExOk(s)?"Область и исключения поддетектора показаны на кадре. Чтобы изменить их, тянуть их или их точки мышью. Исключения детектора тоже действуют на этот поддетектор.":s.kind==="a2a"?"Области 1 и 2 показаны на кадре. Чтобы изменить область, тянуть её или её точки мышью.":"Область поддетектора показана на кадре. Чтобы изменить область, тянуть её или её точки мышью."))}
  if(s.kind==="dwell")f.push(`<div class="dw-f"><label>${i18n("Сработать, если объект в области")}</label>${seg([["gt","дольше"],["lt","меньше"],["eq","ровно"]])}</div>`,
    num("time","Время",0,172800,"с",s.mode==="gt"?"Поддетектор сработает, когда объект пробудет в области это время.":"Поддетектор сработает, когда объект выйдет из области."));
  if(s.kind==="stop")f.push(num("time","Сработать, если объект стоит дольше",1,172800,"с"));
  if(s.kind==="abandoned"){
    const lost=[["left","Оставленный"],["taken","Унесённый"],["any","Любой"]];
    f.push(`<div class="dw-f"${dwSubPf(id,s,"lostObjectType")}><label>${i18n("Что искать")}</label><span class="dw-seg" data-dw-lost>${lost.map(([v,l])=>`<button type="button" class="${s.lost===v?"on":""}" aria-pressed="${s.lost===v}" ${onEv("click",["dwSubLost",id,s.id,v])}>${i18n(l)}</button>`).join("")}</span>${dwHelp(s.lost==="left"?"Поддетектор сработает, когда в области появится предмет и пролежит без движения это время.":s.lost==="taken"?"Поддетектор сработает, когда предмет пропадёт из области и не вернётся за это время. Превью на кадре не показывает унесённые предметы.":"Поддетектор сработает, когда предмет появится в области или пропадёт из неё.")}</div>`,
      num("time",s.lost==="taken"?"Сработать, если предмета нет дольше":"Сработать, если предмет лежит дольше",1,172800,"с"));
  }
  if(s.kind==="a2a")f.push(`<div class="dw-f"><label>${i18n("Время перехода из области 1 в область 2")}</label>${seg([["gt","дольше"],["lt","меньше"]])}</div>`,num("time","Время",0,172800,"с","Если время 0, поддетектор не проверяет время перехода."));
  if(s.kind==="multi")f.push(num("count","Объектов в области не меньше",1,100,"","Поддетектор сработает, когда в области одновременно находится столько объектов."));
  if(s.kind!=="mask")f.push(`<div class="dw-f"${dwSubPf(id,s,"classes")}><label>${i18n("Классы объектов")}</label>${dwChips(id,["person","car","bike"],s.classes,"dwSubClass",s.id)}</div>`);
  if(s.kind!=="mask"&&dwSubSzOk(s))f.push(dwSubSizeHtml(id,k,s));
  if(s.kind!=="mask"){
    const inp=(key,i,min,max,l)=>`<input type="number" min="${min}" max="${max}" value="${s[key][i]}" aria-label="${i18n(l)}" ${onEv("input",["dwSubSet",id,s.id,`${key}.${i}`,onEv.value,onEv.el])}>`;
    f.push(`<details class="dw-adv"${dw.subAdv?" open":""}><summary>${i18n("Дополнительно")}</summary><div class="dw-adv-b">
      <div class="dw-f dw-num"><label>${i18n("Скорость объекта")}</label><span class="dw-in"><span>${i18n("от")}</span>${inp("spd",0,0,500,"Скорость не меньше")}<span>${i18n("до")}</span>${inp("spd",1,0,500,"Скорость не больше")}</span>${dwHelp("Поддетектор пропускает объекты медленнее и быстрее этих значений. Значения — от 0 до 500.")}</div>
      <div class="dw-f dw-num"><label>${i18n("Смещение по X и Y")}</label><span class="dw-in">${inp("off",0,1,40,"Смещение по X")}<span>×</span>${inp("off",1,1,40,"Смещение по Y")}<span>% ${i18n("рамки")}</span></span>${dwHelp("Консоль считает смещение в процентах рамки объекта. Значение может быть от 1 до 40.")}</div>
      <div class="dw-f"${dwSubPf(id,s,"group")}><label class="dw-swl"><span class="sw ${s.grp?"on":""}" role="switch" aria-checked="${s.grp}" ${onEv("click",["dwSubGrp",id,s.id])}></span>${i18n("Сработать на группу объектов")}</label>
        ${s.grp?num("gn","Объектов в группе не меньше",1,100,"")+num("gh","Ждать следующие объекты группы",0,86400,"с","Поддетектор ждёт это время после первого объекта группы. Если за это время пришло нужное число объектов, поддетектор сработает."):""}</div>
      <p class="sub" data-plan-stub>${i18n("Заглушка: превью не учитывает смещение и группу объектов.")}</p></div></details>`);
  }
  f.push(`<div class="dw-row"><button type="button" class="btn s" ${onEv("click",["dwSubDel",id,s.id])}>${lu("trash",14)}${i18n("Удалить поддетектор")}…</button></div>`);
  return f.join("");
}
// Выбор типа: 10 типов — список с поиском, как у шаблонов правил
function dwSubNewHtml(id,k){
  const L=dwSubKinds(k,id);
  return`<div class="dw-new" data-dw-new>
    <div class="dw-new-h"><b>${i18n("Создать поддетектор")}</b><span class="sub">${i18n("Выбрать тип. Консоль добавит поддетектор в черновик. Детектор начнёт работать с ним после «Применить».")}</span></div>
    <input type="search" class="dw-new-q" placeholder="${i18n("Найти тип поддетектора…")}" aria-label="${i18n("Найти тип поддетектора")}" ${onEv("input",["dwSubFilter",onEv.value])} ${onEv("keydown",["dwSubKey",id,onEv.event])}>
    <div class="dw-new-l">${L.map(([v,n,t],i)=>`<button type="button" class="dw-new-c${i?"":" act"}" data-kind="${v}" data-nm="${escHtml(i18n(n))}" ${onEv("click",["dwSubAdd",id,v])}><b>${escHtml(i18n(n))}</b><span class="sub">${i18n(t)}</span></button>`).join("")}</div>
    <p class="sub dw-new-x" data-dw-new-x>${i18n("Показано")} ${L.length} ${i18n("из")} ${L.length}</p>
    <div class="dw-row"><button type="button" class="btn s" ${onEv("click",["dwSubNewOpen"])}>${i18n("Отменить")}</button></div></div>`;
}
function dwStateHtml(d){
  const n=dwDiffRows(d).length;
  if(!n)return`<span class="sub">${i18n("Детектор работает с этими настройками")}</span>`;
  return`<span class="dw-dirty">${i18n("Не применено")}: ${n} ${i18n(plural(n,"изменение|изменения|изменений"))}</span>`;
}
// ── План и «Применить»: как у карточки объекта (cardFootHtml → cardPlanOpen → очередь) ──
const DW_DIR_RU={ab:"A → B",ba:"B → A",both:"В обе стороны"};
function dwDiffRows(d){
  const c=dwC(d),s=dwSaved(d),out=[];
  const ne=(a,b)=>JSON.stringify(a)!==JSON.stringify(b),pc=v=>(v*100).toFixed(1).replace(/\.0$/,"");
  const row=(keys,label,fromT,toT)=>out.push({keys,label,fromT:String(fromT),toT:String(toT)});
  const zn=a=>`${a.filter(x=>x.type==="in").length} ${i18n("зон")}, ${a.filter(x=>x.type==="ex").length} ${i18n("исключ.")}`;
  if(dwKindOf(d)==="visitors"){
    // Счётчик посетителей: области 1 и 2; обмен точками — «области поменялись местами»
    const P=(a,n)=>JSON.stringify(a.find(x=>x.sec===n)?.pts||null),sw=P(c.areas,1)===P(s.areas,2)&&P(c.areas,2)===P(s.areas,1)&&P(c.areas,1)!=="null"&&P(c.areas,2)!=="null";
    const nm=a=>[1,2].filter(n=>a.some(x=>x.sec===n)).map(n=>`${i18n("Область")} ${n}`).join(", ")||"—";
    if(ne(c.areas,s.areas))row(["areas"],"Области",nm(s.areas),sw?i18n("области поменялись местами"):nm(c.areas)===nm(s.areas)?i18n("другие точки на кадре"):nm(c.areas));
    if(c.vc.on!==s.vc.on)row(["vc"],"Считать людей в помещении",i18n(s.vc.on?"вкл":"выкл"),i18n(c.vc.on?"вкл":"выкл"));
    if(c.vc.max!==s.vc.max)row(["vc"],"Порог людей в помещении",s.vc.max,c.vc.max);
    if(c.vc.start!==s.vc.start)row(["vc"],"Людей в помещении сейчас",s.vc.start,c.vc.start);
  }else if(ne(c.areas,s.areas)){const a=zn(s.areas),b=zn(c.areas);row(["areas"],"Зоны",a,a===b?i18n("другие точки на кадре"):b)}
  if(ne(c.line,s.line))row(["line"],"Линия A → B",s.line?i18n("есть"):"—",c.line?i18n("другие точки на кадре"):"—");
  if(c.dir!==s.dir)row(["dir"],"Направление",i18n(DW_DIR_RU[s.dir]),i18n(DW_DIR_RU[c.dir]));
  const sz=(a,none)=>a[0]===none&&a[1]===none?i18n("без ограничения"):`${pc(a[0])} × ${pc(a[1])} % ${i18n("кадра")}`;
  if(ne(c.min,s.min))row(["min","minAt"],"Размер объекта не меньше",sz(s.min,0),sz(c.min,0));
  if(ne(c.max,s.max))row(["max","maxAt"],"Размер объекта не больше",sz(s.max,1),sz(c.max,1));
  if(c.sens!==s.sens)row(["sens"],"Чувствительность",s.sens,c.sens);
  if(c.delay!==s.delay)row(["delay"],"Движение длится не меньше",`${s.delay} ${i18n("с")}`,`${c.delay} ${i18n("с")}`);
  if(ne(c.classes,s.classes)){const t=a=>a.map(x=>i18n(DW_CLS[x])).join(", ")||"—";row(["classes"],"Классы объектов",t(s.classes),t(c.classes))}
  if(c.conf!==s.conf)row(["conf"],"Уверенность нейросети не ниже",`${s.conf}%`,`${c.conf}%`);
  if(ne(c.pw,s.pw))row(["pw"],"Ширина номера",dwPwText(s),dwPwText(c));
  if(c.count!==s.count)row(["count"],"Людей в зоне не меньше",s.count,c.count);
  if(c.hold!==s.hold)row(["hold"],"Группа стоит дольше",`${s.hold} ${i18n("с")}`,`${c.hold} ${i18n("с")}`);
  if(c.stay!==s.stay)row(["stay"],"Предмет лежит дольше",`${s.stay} ${i18n("с")}`,`${c.stay} ${i18n("с")}`);
  nnDiffRows(d,dwKindOf(d),row);
  // Тонкая настройка: поле семейства — строка плана, когда значение изменилось
  if(c.fine&&s.fine)DW_FINE.forEach(x=>{if(x.t==="stream"||!x.fam.includes(dwKindOf(d)))return;if(ne(c.fine[x.f],s.fine[x.f])){const t=v=>{const o={...c.fine};c.fine[x.f]=v;const r=dwFineText(d,x);c.fine=o;return r};row(["fine"],x.l,t(s.fine[x.f]),dwFineText(d,x))}});
  if(dwKindOf(d)==="meta")metaDiffRows(d,row);
  if(c.arc&&s.arc)DW_ARC_F.forEach(([f,l])=>{if(dwArcHas(d,f)&&c.arc[f]!==s.arc[f])row(["arc"],l,i18n(s.arc[f]?"вкл":"выкл"),i18n(c.arc[f]?"вкл":"выкл"))});
  if(ne(c.subs,s.subs)){
    const was=new Map(s.subs.map(x=>[x.id,x]));
    c.subs.forEach(x=>{const o=was.get(x.id);if(!o)row(["subs"],`${i18n("Поддетектор")} «${x.name}»`,"—",i18n("консоль добавит"));
      else if(ne(o,x))row(["subs"],`${i18n("Поддетектор")} «${x.name}»`,i18n(o.on?"вкл":"выкл"),o.on!==x.on?i18n(x.on?"вкл":"выкл"):i18n("другие настройки"))});
    s.subs.forEach(o=>{if(!c.subs.some(x=>x.id===o.id))row(["subs"],`${i18n("Поддетектор")} «${o.name}»`,i18n(o.on?"вкл":"выкл"),i18n("консоль удалит"))});
  }
  return out;
}
// Нижняя полоса карточки: та же, что у карточки объекта — «Не применено: N · Сбросить · Показать план»
function dwFootHtml(){
  if(app!=="hw")return null;
  const n=find(sel)?.n;if(!n||!handOf(n,"det")||dwNoFrame(n,dwKindOf(n)))return null;
  // Правки полей контракта («Включён», «Дополнительно») идут прежним черновиком карточки (cardDiff) — их строки тоже здесь
  const d=[...dwDiffRows(n),...dwCardRows(n)];
  if(dw.sent[n.id])return`<div class="main-actions bk-foot card-foot" id="cardFoot"><span class="sub bk-foot-text">${i18n("Консоль применяет изменения. Править настройки можно после конца операции.")}</span></div>`;
  if(!d.length)return`<div id="cardFoot" hidden></div>`;
  const busy=bq&&!bq.finished;
  // Полоса появляется только с первой правкой — плавно, а не рывком
  const appear=document.getElementById("cardFoot")?.hidden?" dw-foot-in":"";
  return`<div class="main-actions bk-foot card-foot${appear}" id="cardFoot"><span class="sub bk-foot-text">${i18n("Не применено")}: <b>${d.length}</b> ${i18n(plural(d.length,"изменение|изменения|изменений"))} — ${escHtml(d.slice(0,2).map(r=>i18n(r.label)).join(", "))}${d.length>2?"…":""}</span><span class="tfoot-gap"></span>
    <button type="button" class="btn s" ${onEv("click",["dwRevert",`${n.id}`])}>${i18n("Сбросить")}</button>
    <button type="button" class="btn s pri" ${busy?`data-loading aria-busy="true" aria-disabled="true" data-tip="${i18n("Консоль выполняет групповую операцию. План можно применить после конца операции")}"`:""} ${onEv("click",["dwPlan",`${n.id}`])}>${i18n("Показать план")} (${d.length})</button></div>`;
}
function dwCardRows(n){return cardDraft&&cardDraft.id===n.id?cardDiff():[]}
function dwPlan(id){
  const n=detNodeOf(id),d=[...dwDiffRows(n),...dwCardRows(n)];if(!d.length){toast("Нечего применять");return}
  if(bq&&!bq.finished){toast("Групповая операция ещё не закончена. Подождать её конца");return}
  const rows=d.map((r,i)=>`<tr><td class="bk-num">${i+1}</td><td>${escHtml(i18n(r.label))}</td><td class="bk-note">${escHtml(r.fromT)}</td><td><b>${escHtml(r.toT)}</b></td></tr>`).join("");
  const k=dwKindOf(n),P=dw.per*60,nb=dwFiresIn(dwSaved(n),k,dw.T-P,dw.T).length;
  openBulkModal(`${i18n("План")}: «${escHtml(locName(n))}», ${d.length} ${i18n(plural(d.length,"изменение|изменения|изменений"))}`,
    `<table class="bk-table"><thead><tr><th>#</th><th>${i18n("Параметр")}</th><th>${i18n("Было")}</th><th>${i18n("Станет")}</th></tr></thead><tbody>${rows}</tbody></table>
     <p class="sub" style="margin:10px 0 0">${i18n("Детектор начнёт работать с новыми настройками после «Применить». Вкладка «Сработки до и после новых настроек» под кадром покажет сработки прежних и новых настроек.")} ${i18n("За последние")} ${dw.per} ${i18n("мин")}: ${nb} ${i18n(plural(nb,"сработка|сработки|сработок"))}.</p>
     <p class="sub">${i18n("Консоль отправит изменения детектора и его поддетекторов на сервер одной операцией. Итог будет в отчёте. Чтобы вернуть прежние настройки, нажать «Отменить» в уведомлении.")}</p>
     <p class="sub" data-plan-stub>${i18n("Заглушка: превью сработок консоль считает в браузере, сервер его не отдаёт.")}</p>`,
    `<button type="button" class="btn" ${onEv("click",["closeBulkModal"])}>${i18n("Назад")}</button><button type="button" class="btn pri" ${onEv("click",["closeBulkModal"],["dwApply",`${id}`])}>${i18n("Применить")} (${d.length})</button>`,"bbox-wide");
}
// «Применить»: ОДНА операция POST /operations. Шаги: patch детектора (настройки окна и поля карточки вместе), createUnit
// для новых поддетекторов, patch изменённых, delete убранных. «Отменить» в уведомлении откатывает операцию целиком
function dwSteps(n,cr){
  const id=n.id,k=dwKindOf(n),c=dwC(n),s=dwSaved(n);
  // Свойства детектора: что отличается от сохранённых. Зоны уходят вместе: zone — первая зона, extraZones — остальные
  const np=dwDetProps(c,k,n),pp=dwPropsPatch(np,dwDetProps(s,k,n));
  if("zone" in pp||"extraZones" in pp){pp.zone=np.zone;if("extraZones" in np)pp.extraZones=np.extraZones}
  if("zoneTo" in pp)pp.zoneTo=np.zoneTo;
  if(k==="meta")Object.assign(pp,metaPatch(n));
  const items=[],names=[],made=[];
  // Поля карточки (имя, «Включён», метки, вид…) идут тем же шагом patch
  const ci=cr.length?cardApiItems(n,cr):[];
  if(!ci)return null;
  const base=opItems(ci);
  let dp=base.find(x=>x.uid===id&&x.patch);
  if(Object.keys(pp).length){
    if(!dp){dp={uid:id,patch:{}};base.unshift(dp)}
    dp.patch.properties=Object.assign(dp.patch.properties||{},pp);
  }
  // Вид сменили на встроенный: analyticsKind действует только при other
  const dk=dp?.patch.properties?.detectorKind;
  if(dk&&dk!=="other"&&n.analyticsKind)dp.patch.properties.analyticsKind=null;
  base.forEach(x=>{items.push(x);names.push(x.uid===id&&x.patch?i18n("Настройки детектора"):x.folders?i18n("Папки"):i18n("Настройки детектора"))});
  const was=new Map(s.subs.map(x=>[x.id,x]));
  c.subs.forEach(x=>{
    const o=was.get(x.id);
    if(!o){made.push([items.length,x.id]);items.push({uid:id,createUnit:{kind:kindToCreate("subdet",nodeKind(n)),name:x.name,properties:{subdetectorKind:x.kind,...dwSubProps(x,k)}}});names.push(`${i18n("Поддетектор")} «${x.name}»: ${i18n("создать")}`);return}
    const patch={},xp=dwSubProps(x,k),sp=dwPropsPatch(xp,dwSubProps(o,k));
    // Зона уходит целиком, с shape: слияние по точкам оставило бы на сервере прежнюю форму (rect с четырьмя точками)
    ["zone","zoneTo"].forEach(f=>{if(f in sp)sp[f]=xp[f]??null});
    if(Object.keys(sp).length)patch.properties=sp;
    if(x.name!==o.name)patch.name=x.name;
    if(Object.keys(patch).length){items.push({uid:x.id,patch});names.push(`${i18n("Поддетектор")} «${x.name}»: ${i18n("изменить")}`)}
  });
  s.subs.forEach(o=>{if(!c.subs.some(x=>x.id===o.id)){items.push({uid:o.id,delete:true});names.push(`${i18n("Поддетектор")} «${o.name}»: ${i18n("удалить")}`)}});
  return{items,names,made};
}
function dwApply(id){
  const n=detNodeOf(id),d=dwDiffRows(n),cr=dwCardRows(n);if(!d.length&&!cr.length)return;
  // Файл нейросети — заглушка в странице. Ошибка выбора не пускает «Применить»; только эти правки — без операции
  const nnP=nnProblem(n,dwKindOf(n));if(nnP){toast(nnP.t);return}
  // Только правки нейросети (и, может быть, поля карточки): выбор нейросети сохраняется в странице, карточка — своей операцией
  if(d.length&&d.every(r=>r.keys[0]==="nn")){nnCommit(id);toast("Консоль сохранила выбор нейросети. Заглушка: сервер его не получил.");if(cr.length)cardApply();else gear();return}
  // Вместе с настройками детектора выбор нейросети сохраняется, только когда операция прошла (afterOk)
  const nnSnap=JSON.parse(JSON.stringify(nnD(id)));
  if(bq&&!bq.finished){toast("Групповая операция ещё не закончена. Подождать её конца");return}
  if(!d.length){cardApply();return}
  if(busyRefuse(id))return;
  // Детектора ещё нет на сервере (черновик «Новый детектор»): настройки окна уходят после его создания
  if(!hwVer.has(id)){
    if(!cr.length){toast("Детектора ещё нет на сервере. Сначала применить новый детектор");return}
    toast("Консоль применит новый детектор. Потом нажать «Применить» ещё раз, чтобы отправить настройки окна.");cardApply();return}
  const st=dwSteps(n,cr);
  if(!st||!st.items.length){toast("Консоль не может отправить эти изменения одной операцией. Применить изменения карточки отдельно или нажать «Сбросить».");return}
  const s=dwSaved(n),prev=dwClone(s),T0=dw.T,rows=[...d,...cr].filter(r=>r.keys?.[0]!=="nn"),own=rows.filter(r=>r.keys?.[0]!=="subs"),q0=bq;
  // Черновик и сохранённое на момент «Применить»: если операция пройдёт не целиком, черновик вернётся (dwSync)
  const draft=dwClone(dwC(n));
  dw.pv="cmp";
  if(cr.length){cardFns("plan.commit").forEach(f=>f(n.id));cardRestore()}
  const label=r=>`${i18n(r.label)}: ${r.toT}`;
  // Шаг очереди на шаг операции, по порядку: ход операции приходит по номеру шага
  const ops=st.items.map((it,i)=>({...mkOp(n,it.uid===id&&it.patch&&own.length?`${st.names[i]}: ${own.slice(0,2).map(label).join("; ")}${own.length>2?"…":""}`:st.names[i],"param"),state:"wait",msg:"",done:false}));
  // Новый поддетектор открыт под временным id: шаг create помнит его, и выбор переходит на uid сервера
  (st.made||[]).forEach(([i,sid])=>{if(ops[i])ops[i].dwTemp=sid});
  // «Отменить» удаления поддетектора из черновика после «Применить» уже не к месту: откат — «Отменить» операции
  removeToastAction("dwsub");
  const targets=[...new Set([id,...st.items.map(opTarget)])].filter(x=>hwVer.has(x));
  apiQueue([{label:`«${locName(n)}»: ${rows.length} ${plural(rows.length,"изменение|изменения|изменений")}`,ops}],`«${locName(n)}»`,{undo:true,afterOk:()=>{dw.ap[id]={T:T0,prev};nn.saved[id]=nnSnap;metaDrop(id)}},
    bump=>API.post("/operations",{idempotencyKey:opKey(),items:st.items,expectedVersions:{...Object.fromEntries(targets.map(x=>[x,hwVer.get(x)])),...bump}}),ops);
  if(bq&&bq!==q0)dw.sent[id]={q:bq,draft,base:prev,made:st.made};
  gear();
}
// ── Мета-детектор (C28) ──
// Поля meta… вида det (с 0.17.0). Правка идёт в черновик META_DRAFT; «Применить» окна детектора отправляет её
// тем же шагом patch, что и остальные настройки детектора (dwDiffRows, dwSteps). Нет поля — умолчание META_DEF
const META_DRAFT={};
const META_DEF={metaQueries:["","",""],metaThreshold:20,metaFrames:15,metaFps:1,metaSearch:false,metaSkipSimilar:true,metaDiff:25};
// Сохранённые значения: поля узла (devNode копирует свойства объекта), три строки запроса
function metaSaved(d){const m={};Object.keys(META_DEF).forEach(k=>m[k]=JSON.parse(JSON.stringify(d[k]!==undefined&&d[k]!==null?d[k]:META_DEF[k])));m.metaQueries=m.metaQueries.slice(0,3);while(m.metaQueries.length<3)m.metaQueries.push("");return m}
// META_BASE — сохранённые значения, от которых начат черновик. Чужая правка поля, которое здесь не трогали, приходит
// в черновик (как dwRebase у других детекторов): иначе «Применить» вернуло бы прежнее значение
const META_BASE={};
function metaRebase(d){
  const m=META_DRAFT[d.id],b=META_BASE[d.id],s=metaSaved(d);if(!m)return;
  Object.keys(META_DEF).forEach(k=>{if(b&&JSON.stringify(m[k])===JSON.stringify(b[k]))m[k]=JSON.parse(JSON.stringify(s[k]))});
  META_BASE[d.id]=s;
}
function metaDrop(id){delete META_DRAFT[id];delete META_BASE[id]}
function metaOf(d){if(!META_DRAFT[d.id])return metaSaved(d);metaRebase(d);return META_DRAFT[d.id]}
function metaEdit(d){if(!META_DRAFT[d.id]){META_DRAFT[d.id]=metaSaved(d);META_BASE[d.id]=metaSaved(d)}else metaRebase(d);return META_DRAFT[d.id]}
// Запросы на сервер — без пустых строк
const metaQs=m=>m.metaQueries.map(x=>x.trim()).filter(Boolean);
// Что отличается от сохранённого: {поле: значение для patch}
function metaPatch(d){
  if(!META_DRAFT[d.id])return{};
  metaRebase(d);
  const c=META_DRAFT[d.id],s=metaSaved(d),out={};
  Object.keys(META_DEF).forEach(k=>{
    if(k==="metaQueries"){const a=metaQs(c);if(JSON.stringify(a)!==JSON.stringify(metaQs(s)))out[k]=a;return}
    if(c[k]!==s[k])out[k]=c[k];
  });
  return out;
}
// Подписи — как в окне (metaPanelHtml)
const META_LBL={metaQueries:"Что искать",metaThreshold:"Совпадение с запросом не ниже",metaFrames:"Совпадение подряд не меньше",metaFps:"Детектор проверяет",metaSearch:"Сохранять описания кадров",metaSkipSimilar:"Пропускать похожие кадры",metaDiff:"Кадр отличается от предыдущего больше чем на"};
const META_UNIT={metaFrames:"кадров",metaFps:"кадров в секунду"};
function metaVal(k,v){return k==="metaQueries"?(v.length?v.map(x=>`«${x}»`).join(", "):"—"):typeof v==="boolean"?i18n(v?"вкл":"выкл"):k==="metaThreshold"||k==="metaDiff"?`${v}%`:META_UNIT[k]?`${v} ${i18n(META_UNIT[k])}`:String(v)}
function metaDiffRows(d,row){
  const p=metaPatch(d),s=metaSaved(d);
  Object.keys(p).forEach(k=>row(["meta"],META_LBL[k],metaVal(k,k==="metaQueries"?metaQs(s):s[k]),metaVal(k,p[k])));
}
function metaQ(id,i,v){const m=metaEdit(detNodeOf(id));m.metaQueries[+i]=v;metaQPaint(id);cardFootRefresh()}
// Ввод не перерисовывает окно: фокус остаётся в поле, меняются только счётчик и предупреждения
function metaQPaint(id){
  const m=metaOf(detNodeOf(id)),box=document.querySelector("[data-meta-q]");if(!box)return;
  const n=m.metaQueries.filter(x=>x.trim()).length;
  box.querySelector("[data-meta-n]").textContent=`${n} ${i18n("из")} 3`;
  box.querySelector("[data-meta-none]").hidden=n>0;
}
// Границы полей — как в Axxon One (документ lexiro 292352). Значение вне границ не принимается; при уходе из поля
// консоль ставит ближайшую границу
const META_LIM={metaThreshold:[0.05,100],metaFrames:[10,100],metaFps:[0.016,100],metaDiff:[0,100]};
function metaFix(id,key,el){const m=metaEdit(detNodeOf(id)),[a,b]=META_LIM[key];let v=+el.value;if(!Number.isFinite(v)||el.value==="")v=m[key];v=Math.min(b,Math.max(a,v));if(key==="metaFrames")v=Math.round(v);m[key]=v;el.value=v;cardFootRefresh()}
function metaSet(id,key,v){const m=metaEdit(detNodeOf(id));if(typeof META_DEF[key]==="boolean")m[key]=!m[key];else{v=+v;const L=META_LIM[key];if(Number.isFinite(v)&&(!L||v>=L[0]&&v<=L[1]))m[key]=key==="metaThreshold"?Math.round(v*100)/100:v}if(typeof META_DEF[key]==="boolean")gear();else{const o=document.querySelector(`[data-meta-out="${key}"]`);if(o)o.textContent=m[key]+(key==="metaThreshold"||key==="metaDiff"?"%":"");cardFootRefresh()}}
function metaSw(id,m,key,label,help,dis){
  const on=!!m[key];
  return`<div class="dw-f dw-arc-f${dis?" dis":""}"><label class="dw-swl"><span class="sw ${on?"on":""}${dis?" dis":""}" role="switch" aria-checked="${on}" aria-label="${i18n(label)}" ${dis?`aria-disabled="true"`:onEv("click",["metaSet",id,key,""])}></span>${i18n(label)}</label>${help?dwHelp(help):""}</div>`;
}
function metaRange(id,m,key,l,min,max,step,unit,help){
  return`<div class="dw-f"><label>${i18n(l)} <b data-meta-out="${key}">${m[key]}${unit}</b></label><input type="range" min="${min}" max="${max}" step="${step}" value="${m[key]}" ${onEv("input",["metaSet",id,key,onEv.value])}>${help?dwHelp(help):""}</div>`;
}
function metaNum(id,m,key,l,min,max,step,unit,help){
  return`<div class="dw-f dw-num"><label>${i18n(l)}</label><span class="dw-in"><input type="number" min="${min}" max="${max}" step="${step}" value="${m[key]}" ${onEv("input",["metaSet",id,key,onEv.value])} ${onEv("change",["metaFix",id,key,onEv.el])}><span>${i18n(unit)}</span></span>${help?dwHelp(help):""}</div>`;
}
function metaPanelHtml(d){
  const id=d.id,m=metaOf(d),n=m.metaQueries.filter(x=>x.trim()).length;
  const ex=["Упавший человек","Человек с собакой","Белая машина на пешеходном переходе, вид сверху"];
  const qs=m.metaQueries.map((v,i)=>`<div class="mq-row"><span class="mq-n">${i+1}</span><input type="text" spellcheck="true" maxlength="200" value="${escHtml(v)}" placeholder="${escHtml(i18n(ex[i]))}" aria-label="${i18n("Запрос")} ${i+1}" ${onEv("input",["metaQ",id,`${i}`,onEv.value])}></div>`).join("");
  const what=dwSec("Что искать",`<div data-meta-q>
    <p class="sub">${i18n("Детектор сравнивает кадр с текстом. Детектор сработает, когда кадр совпадёт с одним из запросов. Запрос можно написать на любом языке.")}</p>
    ${qs}
    <p class="sub mq-cnt">${i18n("Запросов")}: <b data-meta-n>${n} ${i18n("из")} 3</b></p>
    <div class="nt" data-meta-none ${n?"hidden":""}>${i18n("Без запроса детектор не создаст событий. Ввести хотя бы один запрос.")}</div>
    <details class="mq-tip"><summary>${i18n("Как написать запрос")}</summary><ol class="sub">
      <li>${i18n("Назвать объект: человек, машина, собака.")}</li><li>${i18n("Добавить главный признак: цвет, размер, позу.")}</li>
      <li>${i18n("Назвать окружение: дорога, комната, полка.")}</li><li>${i18n("Если нужно, указать ракурс: вид сверху.")}</li></ol>
      <p class="sub">${i18n("Пример")}: <i>${i18n("Женщина в чёрном платье")}</i></p></details></div>`);
  const when=dwSec("Условия срабатывания",
    metaRange(id,m,"metaThreshold","Совпадение с запросом не ниже",0.05,100,"any","%","Чем выше порог, тем точнее совпадение. Слабые совпадения детектор пропустит.")
    +metaNum(id,m,"metaFrames","Совпадение подряд не меньше",10,100,1,"кадров","Детектор сработает, когда столько кадров подряд совпадут с запросом.")
    +metaNum(id,m,"metaFps","Детектор проверяет",0.016,100,"any","кадров в секунду","Чем больше кадров, тем больше нагрузка на сервер."));
  const off=!m.metaSearch;
  const search=dwSec("Поиск по описаниям кадров",
    metaSw(id,m,"metaSearch","Сохранять описания кадров","Сервер сохранит текстовые описания кадров. Потом в архиве можно найти кадр по тексту, даже по запросу, которого здесь нет. Какие кадры пропускать, задают настройки ниже.")
    +`<div class="mq-sub${off?" off":""}">`+metaSw(id,m,"metaSkipSimilar","Пропускать похожие кадры","Сервер не сохранит описание кадра, если кадр похож на предыдущий.",off)
    +(off||!m.metaSkipSimilar?"":metaRange(id,m,"metaDiff","Кадр отличается от предыдущего больше чем на",0,100,1,"%","Чем больше значение, тем меньше описаний сохранит сервер."))+`</div>`);
  return what+when+search;
}
// ── Несовместимые семейства детекторов лиц (C29) ──
function faceClashHtml(d){
  const all=detAkClash(d.analyticsKind,d.id,true);if(!all.length)return"";
  const on=all.filter(x=>x.enabled!==false),me=d.enabled!==false;
  const links=all.map(x=>{const cam=find(x.id)?.p;return`<button type="button" class="lk" ${onEv("click",["pick",`${x.id}`])}>${escHtml(locName(x))}${cam?` · ${escHtml(locName(cam))}`:""}</button>${x.enabled===false?` <span class="sub">(${i18n("выключен")})</span>`:""}`}).join(", ");
  const other=i18n(DET_AK[all[0].analyticsKind]),mine=i18n(DET_AK[d.analyticsKind]);
  const head=me&&on.length?i18n("Детекторы не работают вместе"):!me&&on.length?i18n("Детектор нельзя включить"):i18n("Второй детектор нельзя включить");
  const body=`${i18n("На компьютер сервера можно установить только один пакет распознавания лиц. Поэтому на одном сервере детекторы")} «${mine}» ${i18n("и")} «${other}» ${i18n("не работают вместе.")}`;
  const fix=!me&&on.length?`${i18n("Чтобы включить этот детектор, сначала выключить или удалить детекторы")} «${other}».`:me&&on.length?`${i18n("Оставить одно семейство: выключить или удалить детекторы")} «${other}» ${i18n("или этот детектор.")}`:`${i18n("Детектор")} «${other}» ${i18n("сейчас не работает. Консоль не даст включить его, пока работает этот детектор.")}`;
  return`<div class="nt bk-warn fam-nt" role="status"><b>${head}</b><p>${body}</p><p>${fix}</p><p>${i18n("Детекторы")} «${other}»: ${links}</p></div>`;
}
// ── Списки лиц и номеров (пробел C17; контракт 0.41.0, записи — 0.42.0) ──
// Списки ведут в облаке (AxxonNet, AxxonData, Axxon Datacenter), облако синхронизирует их с доменом. Консоль их только
// показывает: виды facelist и platelist без create, rename, delete, все свойства — только для чтения. В дереве списков нет
// (раскладка by: none): их читает GET /units?kind=, один раз за загрузку страницы
const LST_KINDS=["facelist","platelist"];
const LST_T={facelist:{title:"Списки лиц",one:"Список лиц",ent:"лицо|лица|лиц",det:"Детектор лиц"},platelist:{title:"Списки номеров",one:"Список номеров",ent:"номер|номера|номеров",det:"Детектор номеров"}};
const LST_SRC={axxonnet:"AxxonNet",axxondata:"AxxonData",datacenter:"Axxon Datacenter"};
const lstStore={load:null,done:false,failed:false,items:{facelist:[],platelist:[]},sel:{},kind:"facelist"};

function lstKindSet(k){lstStore.kind=k;paint()}
function lstOn(){return LST_KINDS.some(k=>KINDS.has(k))}
function lstEnsure(){
  if(lstStore.load||!lstOn())return lstStore.load;
  lstStore.load=Promise.all(LST_KINDS.filter(k=>KINDS.has(k)).map(k=>unitsAll({kind:k}).then(r=>{lstStore.items[k]=r})))
    .then(()=>{lstStore.done=true;ruleIdxDrop();paint()}).catch(()=>{lstStore.failed=true;paint()});
  return lstStore.load;
}
const LST_PL="АВЕКМНОРСТУХ",LST_LAT="ABEKMHOPCTYX";
// ── Записи списка: путь GET /units/{uid}/entries (контракт 0.42.0) ──
// Записей у списка — десятки тысяч, поэтому страницу, поиск и итог считает сервер. Бэкенд без операции listUnitEntries
// (контракт 0.41.0) — записи из поля entries, страницы и поиск на стороне страницы, как раньше.
// lstEnt — ответы по ключу «uid|q|offset|limit»: {items,total} | "wait" | "fail"; lstEntLast — последняя страница
// списка: пока сервер читает новую, видна она, а не пустая карточка. lstEntNm — подписи записей по id (для правила)
const lstEnt={},lstEntLast={},lstEntNm={};
function lstEntPath(){return can("listUnitEntries")}
function lstEntGet(uid,q,offset,limit){
  const k=[uid,q,offset,limit].join("|");
  if(lstEnt[k])return lstEnt[k];
  lstEnt[k]="wait";
  const qs={offset,limit};if(q)qs.q=q;
  API.get(`/units/${encodeURIComponent(uid)}/entries`,qs)
    .then(r=>{lstEnt[k]=r;lstEntLast[uid]={...r,q};(r.items||[]).forEach(e=>{lstEntNm[uid+"|"+e.id]=e});paint()})
    .catch(()=>{lstEnt[k]="fail";paint()});
  return"wait";
}
// Запись по id — для подписи выбранной записи в правиле: одна запись, а не весь список
function lstEntOne(uid,id){
  const k=uid+"|"+id;
  if(k in lstEntNm)return lstEntNm[k];
  lstEntNm[k]=undefined;
  API.get(`/units/${encodeURIComponent(uid)}/entries`,{ids:id,limit:1})
    .then(r=>{lstEntNm[k]=(r.items||[])[0]||null;paint()}).catch(()=>{lstEntNm[k]="fail";paint()});
  return undefined;
}
function lstCount(u){const p=u.properties||{};return Number.isFinite(p.entryCount)?p.entryCount:(p.entries||[]).length}
function lstComboRows(u,ents){return(ents||[]).map(e=>u.kind==="platelist"?{v:e.id,l:e.plate||e.id,sub:e.name||"",k:lstPlateKeys(e.plate).join(" ")}:{v:e.id,l:e.name||e.id})}
// Поле записи в правиле: варианты — первые COMBO_MAX записей по введённому тексту, ищет сервер
// Пока сервер ищет, в списке — «Консоль читает записи…»; запрос уходит после паузы в наборе (LST_COMBO_MS).
// Пункт «любая» — только без текста поиска: иначе Enter взял бы его, а не первую найденную запись
const LST_COMBO_MS=250;
function lstComboFetch(c){
  const u=lstById(c.spec.ctx?.listId);if(!u)return;
  const q=String(c.q||"").trim();
  c.srv=true;c.wait=true;c.err=false;
  clearTimeout(c.tm);
  c.tm=setTimeout(()=>{
    const qs={limit:COMBO_MAX};if(q)qs.q=q;
    API.get(`/units/${encodeURIComponent(u.uid)}/entries`,qs).then(r=>{
      if(combo!==c||String(c.q||"").trim()!==q)return;
      (r.items||[]).forEach(e=>{lstEntNm[u.uid+"|"+e.id]=e});
      c.all=[...(q?[]:(c.spec.head||[]).map(([v,l])=>({v,l}))),...lstComboRows(u,r.items)];c.total=r.total;c.wait=false;
      if(c.idx>=0&&q)c.idx=c.all.length?0:-1;
      comboRender();
    }).catch(()=>{if(combo!==c)return;c.wait=false;c.err=true;c.all=[];comboRender()});
  },q?LST_COMBO_MS:0);
}
// Номер ищут без пробелов и без разницы, латиница или кириллица: «А123ВС», «a123bc» и «а 123 вс» — один номер
function lstPlateKeys(pl){
  const s=String(pl||"").toUpperCase().replace(/\s+/g,"");
  const lat=[...s].map(c=>{const i=LST_PL.indexOf(c);return i<0?c:LST_LAT[i]}).join(""),cyr=[...s].map(c=>{const i=LST_LAT.indexOf(c);return i<0?c:LST_PL[i]}).join("");
  return[s,lat,cyr];
}
function lstNum(n){return Number(n||0).toLocaleString("ru-RU")}
// dom — только списки этого домена: облако синхронизирует список с доменом
function lstOf(kind,dom){lstEnsure();const a=lstStore.items[kind]||[];return dom?a.filter(u=>u.domainId===dom):a}
function lstById(uid){for(const k of LST_KINDS){const u=(lstStore.items[k]||[]).find(x=>x.uid===uid);if(u)return u}return null}
function lstEntText(kind,e){return kind==="platelist"?`${e.plate||""}${e.name?` · ${e.name}`:""}`:e.name||e.id}
// Записи для выбора: одного списка или всех списков вида (подпись выбранного в тексте правила)
function lstEntryOpts(kind,listId){
  const ls=listId?[lstById(listId)].filter(Boolean):LST_KINDS.filter(k=>!kind||k===kind).flatMap(k=>lstOf(k));
  // С путём записей (0.42.0) — только прочитанные записи (lstEntNm): весь список не читаем
  if(lstEntPath())return ls.flatMap(u=>Object.keys(lstEntNm).filter(k=>k.startsWith(u.uid+"|")&&lstEntNm[k]&&typeof lstEntNm[k]==="object").map(k=>[lstEntNm[k].id,lstEntText(u.kind,lstEntNm[k])]));
  return ls.flatMap(u=>(u.properties?.entries||[]).map(e=>[e.id,lstEntText(u.kind,e)]));
}
// Вид списков детектора: лица — face (analyticsKind faceTV, faceVA, faceVL), номера — lpr
function lstKindOfDet(d){const k=dwKindOf(d);return k==="lpr"?"platelist":k==="face"?"facelist":null}
// Детекторы, которые сверяют со списком: выбран явно или «все списки своего вида» (checkLists без lists)
function lstUsers(u){
  const out=[];
  walkAll(n=>{if(!handOf(n,"det")||n.checkLists!==true||lstKindOfDet(n)!==u.kind)return;const ls=n.lists||[];if(!ls.length||ls.includes(u.uid))out.push(n)});
  return out;
}
function lstWhen(iso){const ms=Date.parse(iso||"");return Number.isFinite(ms)?expTimeText(ms):i18n("нет данных")}
function lstPick(uid){const u=lstById(uid);if(u)lstStore.sel[u.kind]=uid;paint()}
function lstRowHtml(u){
  const p=u.properties||{},n=lstCount(u),us=lstUsers(u).length,on=lstStore.sel[u.kind]===u.uid;
  return`<div class="it lst-row${on?" on":""}" data-lst="${escHtml(u.uid)}" ${onEv("click",["lstPick",u.uid])}><span>${lu("list",16)}</span><span>${escHtml(u.name||u.uid)}<small>${lstNum(n)} ${i18n(plural(n,LST_T[u.kind].ent))} · ${escHtml(LST_SRC[p.source]||p.source||"")} · ${i18n("детекторов")}: ${us}</small></span></div>`;
}
function lstEntRow(kind,e){return`<div class="it lst-ent"><span>${lu(kind==="platelist"?"car":"user",16)}</span><span class="lst-ent-m">${escHtml(kind==="platelist"?e.plate||e.id:e.name||e.id)}</span>${kind==="platelist"?`<span class="lst-ent-s">${escHtml(e.name||"—")}</span>`:""}</div>`}
// Записи через путь: та же разметка, что у listCard (поиск, строки .pg-rows, подвал .tfoot), но страницу и итог дал сервер
function lstEntriesSrv(u,title,mid,ph){
  const kind=u.kind,key="lstent:"+u.uid,q=String(listQ[key]||"").trim(),total0=lstCount(u);
  // Номер страницы не дальше последней: после смены размера страницы прежний номер мог уйти за конец списка
  const known=q?(lstEntLast[u.uid]?.q===q?lstEntLast[u.uid].total:null):total0;
  let page=Math.max(1,pageNo[key]||1);
  if(known!=null&&page>pageLast(known)){page=pageLast(known);pageNo[key]=page}
  let r=lstEntGet(u.uid,q,(page-1)*pageSize,pageSize);
  if(typeof r==="object"&&r.total>0&&r.offset>=r.total){pageNo[key]=pageLast(r.total);r=lstEntGet(u.uid,q,(pageNo[key]-1)*pageSize,pageSize)}
  const got=typeof r==="object"?r:null,show=got||(r==="wait"&&lstEntLast[u.uid])||null;
  const total=show?show.total:q?0:total0;
  let rows;
  if(r==="fail")rows=`<p class="sub">${i18n("Консоль не прочитала записи. Чтобы повторить, обновить страницу.")}</p>`;
  else if(!show)rows=`<p class="sub">${i18n("Консоль читает записи…")}</p>`;
  else rows=(show.items||[]).map(e=>lstEntRow(kind,e)).join("")||`<p class="sub">${i18n(q?"Ничего не найдено":"В списке нет записей")}</p>`;
  const body=listSearchHtml(key,ph,"list")+mid+`<div class="pg-rows${r==="wait"&&show?" lst-wait":""}">${rows}</div>`
    +(total||pgAvg[key]?`<div class="tfoot">${pagerHtml(key,total,"list",LST_T[kind].ent)}</div>`:"");
  return card(title,body);
}
function lstEntriesCard(u){
  const p=u.properties||{},ents=p.entries||[],kind=u.kind,link="";
  const us=lstUsers(u);
  const usT=us.length?us.map(d=>`<a href="#" ${onEv("click",["openNode",d.id,{app:"hw"}])}>${escHtml(locName(d))}</a>`).join(", "):i18n("ни один детектор не сверяет с этим списком");
  const cnt=lstCount(u),title=`«${escHtml(u.name||u.uid)}» · ${lstNum(cnt)} ${i18n(plural(cnt,LST_T[kind].ent))}`;
  const mid=`<p class="sub lst-use">${escHtml(LST_SRC[p.source]||p.source||"")} · ${i18n("синхронизирован")}: ${escHtml(lstWhen(p.syncedAt))}<br>${i18n("Сверяют")}: ${usT}</p>`;
  const ph=kind==="platelist"?"Номер или владелец: А123ВС, a123bc…":"Фамилия или имя…";
  if(lstEntPath())return lstEntriesSrv(u,title,mid,ph);
  return listCard({key:"lstent:"+u.uid,title,head:link,items:ents,
    text:e=>[e.name,...(kind==="platelist"?lstPlateKeys(e.plate):[]),e.id],
    row:e=>lstEntRow(kind,e),mid:()=>mid,empty:"В списке нет записей",ph,unit:LST_T[kind].ent});
}
// Вкладка домена «Списки»: переключатель вида «Списки лиц | Списки номеров» (уровень ниже вкладок карточки, не второй
// ряд вкладок), под ним — список и записи (list–detail): слева узкий перечень списков вида с поиском, справа записи
// выбранного списка. Виды не смешиваются. Выбор списка помнится по виду
function listsTabHtml(n){
  lstEnsure();
  const kinds=LST_KINDS.filter(k=>KINDS.has(k));if(!kinds.includes(lstStore.kind))lstStore.kind=kinds[0];
  const kind=lstStore.kind;
  const dom=handOf(n,"domain")?n:find(nodeDomainId(n))?.n,T=LST_T[kind];
  let lead=`<p class="sub lst-lead">${i18n(kind==="platelist"?"Списки номеров создают в облаке: AxxonNet, AxxonData или Axxon Datacenter. Облако синхронизирует их с доменом. Консоль показывает списки и не меняет их.":"Списки лиц создают в облаке: AxxonNet, AxxonData или Axxon Datacenter. Облако синхронизирует их с доменом. Консоль показывает списки и не меняет их.")}</p>`;
  if(!lstStore.done&&!lstStore.failed)return lead+`<p class="sub">${i18n("Консоль читает списки…")}</p>`;
  if(lstStore.failed)return lead+`<p class="sub">${i18n("Консоль не прочитала списки. Чтобы повторить, обновить страницу.")}</p>`;
  const did=dom?.id||nodeDomainId(n),ls=lstOf(kind,did);
  const seg=kinds.length>1?`<div class="rl-seg lst-seg" role="radiogroup" aria-label="${i18n("Вид списков")}">${kinds.map(k=>`<button type="button" role="radio" aria-checked="${k===kind}" class="${k===kind?"on":""}" ${onEv("click",["lstKindSet",k])}>${i18n(LST_T[k].title)} · ${lstOf(k,did).length}</button>`).join("")}</div>`:"";
  lead=seg+lead;
  if(!ls.length)return lead+card(T.title,`<p class="sub">${i18n("Списков пока нет. Чтобы добавить список, создать его в облаке и синхронизировать с доменом.")}</p>`);
  if(!ls.some(u=>u.uid===lstStore.sel[kind]))lstStore.sel[kind]=ls[0].uid;
  const left=listCard({key:"lst:"+kind,title:i18n(T.title),items:ls,text:u=>[u.name],row:lstRowHtml,ph:"Имя списка…",unit:"список|списка|списков"});
  const sel=lstById(lstStore.sel[kind]);
  // Высота столбцов — по содержимому: пустого места под строками нет, столбцы могут быть разной высоты (docs/design-rules.md, «Список и подробности»)
  return lead+`<div class="lst-wrap"><div class="lst-grid"><div class="lst-col">${left}</div><div class="lst-col">${sel?lstEntriesCard(sel):card(T.one,`<p class="sub">${i18n("Выбрать список слева.")}</p>`)}</div></div></div>`;
}
// Окно детектора: «Проверять по спискам» и какие списки (пусто — все списки своего вида)
function dwListsSecHtml(d){
  const lk=lstKindOfDet(d);if(!lk||!dwHas(d,"checkLists"))return"";
  const c=dwC(d),on=c.fine?.checkLists===true,sel=c.fine?.lists||[],ls=lstOf(lk,nodeDomainId(d)),id=d.id;
  const sw=`<div class="dw-f dw-lst-f" data-dw-fine="checkLists"><label class="dw-swl"><span class="sw ${on?"on":""}" role="switch" aria-checked="${on}" ${onEv("click",["dwListsSw",id])}></span>${i18n("Проверять по спискам")}</label>${dwHelp(lk==="platelist"?"Детектор сверяет каждый номер со списками номеров. Правило автоматизации реагирует на номер из списка или на номер не из списка.":"Детектор сверяет каждое лицо со списками лиц. Правило автоматизации реагирует на лицо из списка или на лицо не из списка.")}</div>`;
  if(!on)return dwSec("Проверка по спискам",sw);
  if(!lstStore.done)return dwSec("Проверка по спискам",sw+`<p class="sub">${i18n("Консоль читает списки…")}</p>`);
  if(!ls.length)return dwSec("Проверка по спискам",sw+`<p class="sub">${i18n("В домене нет списков этого вида. Списки создают в облаке, затем облако синхронизирует их с доменом.")}</p>`);
  const some=sel.length>0;
  const mode=`<div class="dw-f" data-dw-fine="lists"><label>${i18n("С какими списками сверять")}</label>
    <div class="dw-lst-mode"><label><input type="radio" name="dwlm-${escHtml(id)}" ${some?"":"checked"} ${onEv("change",["dwListsMode",id,"all"])}>${i18n(lk==="platelist"?"Со всеми списками номеров, и с новыми тоже":"Со всеми списками лиц, и с новыми тоже")} (${ls.length})</label>
    <label><input type="radio" name="dwlm-${escHtml(id)}" ${some?"checked":""} ${onEv("change",["dwListsMode",id,"some"])}>${i18n("Только с выбранными")}</label></div>
    ${some?dwListsPickHtml(id,lk,ls,sel):""}
    ${dwHelp(some?"Новый список из облака детектор не возьмёт, пока его не отметить здесь.":"Новый список из облака детектор возьмёт сам.")}</div>`;
  return dwSec("Проверка по спискам",sw+mode);
}
// Выбор из десятков списков: фильтр по имени, «Выбрано N из M», «Отметить найденные» и «Снять найденные».
// Фильтр прячет строки в окне сам, без перерисовки: курсор остаётся в поле
const dwLstQ={};
const dwLstHit=(u,q)=>!q||normText(u.name||u.uid).includes(normText(q).trim());
function dwListsPickHtml(id,lk,ls,sel){
  const q=dwLstQ[id]||"",hit=ls.filter(u=>dwLstHit(u,q)).length,many=ls.length>7;
  return`<div class="dw-lst-box" data-dwlst="${escHtml(id)}">
    ${many?`<div class="dw-lst-bar"><div class="sq lst-sq"><span class="sq-lead">${IC_FIND}</span><input type="text" value="${escHtml(q)}" placeholder="${i18n("Имя списка…")}" aria-label="${i18n("Найти список")}" autocomplete="off" ${onEv("input",["dwListsFilter",id,onEv.value])}></div>
      <button type="button" class="btn s" ${onEv("click",["dwListsMark",id,true])}>${i18n("Отметить найденные")}</button><button type="button" class="btn s" ${onEv("click",["dwListsMark",id,false])}>${i18n("Снять найденные")}</button></div>`:""}
    <div class="dw-lst-pick">${ls.map(u=>{const n=lstCount(u);return`<label data-lname="${escHtml(u.name||u.uid)}" ${dwLstHit(u,q)?"":"hidden"}><input type="checkbox" ${sel.includes(u.uid)?"checked":""} ${onEv("change",["dwListsPick",id,u.uid])}><span>${escHtml(u.name||u.uid)}<small>${lstNum(n)} ${i18n(plural(n,LST_T[lk].ent))}</small></span></label>`}).join("")}</div>
    <p class="sub dw-lst-cnt">${i18n("Выбрано")}: ${sel.length} ${i18n("из")} ${ls.length}<span data-dwlst-hit>${q?` · ${i18n("найдено")}: ${hit}`:""}</span></p>
  </div>`;
}
function dwListsFilter(id,v){
  dwLstQ[id]=v;const box=document.querySelector(`[data-dwlst="${CSS.escape(id)}"]`);if(!box)return;
  let n=0;box.querySelectorAll(".dw-lst-pick label").forEach(l=>{const ok=dwLstHit({name:l.dataset.lname},v);l.hidden=!ok;if(ok)n++});
  const h=box.querySelector("[data-dwlst-hit]");if(h)h.textContent=String(v||"").trim()?` · ${i18n("найдено")}: ${n}`:"";
}
function dwListsMark(id,on){
  const d=detNodeOf(id);if(!d||dwRoRefuse(id))return;const lk=lstKindOfDet(d),q=dwLstQ[id]||"";
  const hit=lstOf(lk,nodeDomainId(d)).filter(u=>dwLstHit(u,q)).map(u=>u.uid),cur=new Set(dwC(d).fine?.lists||[]);
  hit.forEach(u=>on?cur.add(u):cur.delete(u));
  dwFinePut(d,"lists",cur.size?[...cur]:null);gear();
}
function dwListsSw(id){const d=detNodeOf(id);if(!d||dwRoRefuse(id))return;const on=dwC(d).fine?.checkLists===true;dwFinePut(d,"checkLists",!on);if(on)dwFinePut(d,"lists",null);gear()}
// ── Внешний сервер распознавания в окне детектора лиц (F63) ──
// Внешний распознаватель стоит под сервером детектора. Список — из прочитанных объектов сервера (detLoad читает их с детекторами и
// держит в дереве по событиям создания и удаления), своего кэша нет; пока объекты не прочитаны, окно так и пишет
function recExtList(d){
  const sid=detServerId(find(d.id)?.p,d);if(!sid)return[];
  if(detLoadState<2){detLoad();return null}
  return(find(sid)?.n.devices||[]).filter(x=>handOf(x,"recognizer.ext")).map(x=>({id:x.id,name:locName(x)}));
}
function recExtName(d,uid){
  if(!uid)return i18n("встроенный распознаватель");
  const l=recExtList(d);return(Array.isArray(l)&&l.find(x=>x.id===uid)?.name)||find(uid)?.n.name||uid;
}
function dwExtRecSecHtml(d){
  if(!dwHas(d,"externalRecognizer"))return"";
  const l=recExtList(d),cur=dwC(d).fine?.externalRecognizer||"";
  const x=DW_FINE.find(y=>y.f==="externalRecognizer"),at=` data-dw-fine="externalRecognizer"`;
  if(!l)return dwSec("Распознавание лиц",`<p class="sub">${i18n("Консоль читает внешние серверы распознавания…")}</p>`);
  const opts=[["",i18n("Встроенный распознаватель")],...l.map(r=>[r.id,r.name])];
  if(cur&&!l.some(r=>r.id===cur))opts.push([cur,recExtName(d,cur)]);
  return dwSec("Распознавание лиц",`<div class="dw-f"${at}><label>${i18n(x.l)}</label><select ${onEv("change",["dwExtRecSet",`${d.id}`,onEv.value])}>${opts.map(([v,t])=>`<option value="${escHtml(v)}" ${v===cur?"selected":""}>${escHtml(t)}</option>`).join("")}</select>${dwHelp(l.length?"Лица сверяет сервер распознавания, а не детектор. «Внешний распознаватель» добавляют на сервере в срезе «Детекторы».":"На сервере нет внешнего распознавателя. Добавьте его на сервере в срезе «Детекторы», чтобы выбрать здесь.")}</div>`);
}
function dwExtRecSet(id,v){const d=detNodeOf(id);if(!d||dwRoRefuse(id))return;dwFinePut(d,"externalRecognizer",v||null);gear()}
function dwListsMode(id,m){const d=detNodeOf(id);if(!d)return;const lk=lstKindOfDet(d),first=lstOf(lk,nodeDomainId(d))[0]?.uid;dwFinePut(d,"lists",m==="all"?null:first?[first]:null);gear()}
function dwListsPick(id,uid){
  const d=detNodeOf(id);if(!d)return;const cur=(dwC(d).fine?.lists||[]).slice(),i=cur.indexOf(uid);
  if(i>=0)cur.splice(i,1);else cur.push(uid);
  // Сняли последний: остаются «все списки своего вида» — так же сервер понимает пустой lists
  dwFinePut(d,"lists",cur.length?cur:null);gear();
}
function dwListsText(d,x){
  const c=dwC(d);
  if(x.f==="checkLists")return i18n(c.fine?.checkLists===true?"вкл":"выкл");
  const ls=c.fine?.lists||[];return ls.length?ls.map(u=>lstById(u)?.name||u).join(", "):i18n("все списки своего вида");
}

// ── Тонкая настройка детектора и вход во «Все параметры» (пробел C1) ──
// Окно детектора показывает сразу частые поля семейства. Глубокие поля семейства — в группе «Тонкая настройка»:
// свёрнутая группа в окне с правкой на месте (как «Дополнительные настройки» в Axxon One), а не список с
// текущими значениями и переход во «Все параметры» к полю — пользователь выбрал A (раунд 2). Редкое для всех семейств (метки серверов, тревожные виды,
// строка настроек) — только во «Все параметры»; вход туда — видимая карточка внизу окна.
// Задержка конца тревоги, кадров в секунду, сжатие кадра, вторая чувствительность и скорость объекта — с профиля
// vms.detector/1 1.4 (alarmEndSec, analysisFps, frameWidth, abandonedSensitivity, objectSpeed); нет поля в схеме вида — поле не видно
const DW_FINE=[
  {f:"stream",l:"Поток",fam:["motion","tracker","neural","linecross","lpr","crowd","abandoned","operatorControl"],t:"stream",help:"Детектор разбирает этот поток камеры. Поток с меньшим разрешением снижает нагрузку на сервер."},
  {f:"analysisFps",l:"Кадров в секунду",fam:["neural"],basic:true,t:"num",min:0.1,max:100,step:0.1,def:6,unit:"кадр/с",help:"Нейросеть разбирает столько кадров в секунду. Для быстрых объектов, например машин, нужно 12 и больше."},
  {f:"analysisFps",l:"Кадров в секунду",fam:["motion","tracker"],t:"num",min:0.1,max:100,step:0.1,def:12,unit:"кадр/с",help:"Детектор разбирает столько кадров в секунду. Меньше кадров — меньше нагрузка на сервер."},
  {f:"alarmEndSec",l:"Задержка конца тревоги",fam:["motion","abandoned","crowd"],t:"num",min:0,max:600,def:10,unit:"с",help:"Тревога кончается через столько секунд после конца события. Короткая пауза не делит тревогу на две."},
  {f:"frameWidth",l:"Сжатие кадра",fam:["motion","tracker","neural"],t:"sel",def:1280,opts:[["0","Без сжатия"],["1920","До 1920 точек по ширине"],["1280","До 1280 точек по ширине"],["640","До 640 точек по ширине"]],help:"Сервер уменьшает кадр перед разбором. Меньше кадр — меньше нагрузка, но детектор хуже видит мелкие объекты."},
  {f:"cameraPosition",l:"Положение камеры",fam:["tracker","neural"],t:"sel",def:"wall",opts:[["wall","На стене"],["ceiling","На потолке"]],help:"От положения камеры зависит, как поддетекторы считают смещение объекта."},
  {f:"detectUnattendedObjects",l:"Искать оставленные предметы",fam:["tracker"],t:"sw",def:true,help:"Трекер ищет оставленные и унесённые предметы для поддетекторов «Оставленный предмет»."},
  {f:"autoSensitivity",l:"Авточувствительность",fam:["tracker"],t:"sw",def:false,help:"Трекер сам подбирает чувствительность к движению и к оставленным предметам. Ручная чувствительность тогда не действует."},
  {f:"abandonedSensitivity",l:"Чувствительность к оставленным предметам",fam:["tracker"],t:"num",min:1,max:100,def:9,unit:"",dep:"detectUnattendedObjects",off:"autoSensitivity",help:"Чем выше значение, тем меньший предмет трекер замечает."},
  {f:"longTimeUnattended",l:"Надолго оставленные предметы",fam:["tracker"],t:"sw",def:false,dep:"detectUnattendedObjects",help:"Трекер ищет и предметы, которые лежат без движения дольше максимального времени покоя. Так ложных срабатываний меньше."},
  {f:"longTimeIdleSec",l:"Максимальное время покоя",fam:["tracker"],t:"num",min:15,max:1800,def:60,unit:"с",dep:"longTimeUnattended",help:"Трекер считает предмет надолго оставленным, если предмет лежит без движения дольше этого времени. Значение — от 15 до 1800 с."},
  {f:"objectSpeed",l:"Скорость объекта",fam:["tracker","neural","linecross"],t:"rng",min:0,max:500,def:[0,500],unit:"усл. ед.",help:"Детектор пропускает объекты медленнее и быстрее. Скорость — в условных единицах. Подобрать её помогает поиск в архиве."},
  {f:"minTriggers",l:"Срабатываний до трека",fam:["neural"],t:"num",min:2,max:100,def:6,unit:"раз",help:"Сколько раз подряд нейросеть должна найти объект, чтобы трекер завёл трек. Больше значение — меньше ложных треков."},
  {f:"scanWindow",l:"Сканирующее окно",fam:["neural"],t:"wh",unit:"пикс.",help:"Сервер разбирает кадр окнами этого размера, чтобы найти мелкие и дальние объекты. Пустые поля выключают окно."},
  {f:"similarSearch",l:"Поиск похожих",fam:["neural"],t:"sw",def:false,help:"Трекер собирает признаки людей для поиска похожих. Нагрузка на сервер растёт."},
  {f:"similarTrackSec",l:"Время обработки похожих треков",fam:["neural"],t:"num",min:0,max:3600,def:0,unit:"с",dep:"similarSearch"},
  {f:"humanSize",l:"Размер человека",fam:["crowd"],t:"whf",unit:"% кадра",help:"Средний размер человека в кадре. По нему детектор считает людей в группе. Пустые поля выключают калибровку."},
  // Списки (пробел C17): свой раздел окна «Проверка по спискам», не «Тонкая настройка»
  {f:"checkLists",l:"Проверять по спискам",fam:["face","lpr"],t:"lst",own:true,def:false},
  {f:"lists",l:"Списки",fam:["face","lpr"],t:"lst",own:true},
  // Внешний сервер распознавания (F63): служба recognizer.ext этого сервера; пусто — встроенный распознаватель
  {f:"externalRecognizer",l:"Внешний сервер распознавания",fam:["face"],t:"rec",own:true},
  {f:"speedCalibArea",l:"Область калибровки скорости",fam:["lpr"],t:"quad",help:"Четырёхугольник на дороге. По нему сервер оценивает скорость машины. Без области скорость не оценивается."}
];
// Только во «Все параметры»: редкое для всех семейств
const DW_ALL_ONLY=[["labels","Метки серверов"],["alarmKinds","Что считать тревогой"],["params","Строка настроек детектора"]];
// Встроенный детектор считает на камере: серверной тонкой настройки у него нет
function dwFineList(d,k,basic){return d.builtin?[]:DW_FINE.filter(x=>!x.own&&!(d._dcv&&x.t==="quad")&&x.fam.includes(k)&&!!x.basic===!!basic&&(x.t==="stream"?dwHas(d,"stream")&&!!find(d.id)?.p:dwHas(d,x.f)))}
function dwFineGet(d,x){
  if(x.t==="stream")return d.stream||"";
  const c=dwC(d),v=c.fine?.[x.f];
  // objectSpeed в API — {min, max}, поле окна — пара [не меньше, не больше]; нет части — без ограничения
  return x.t==="rng"&&v?[v.min??x.def[0],v.max??x.def[1]]:v;
}
// Значение не по умолчанию: поле задано и отличается от умолчания
function dwFineChanged(d,x){
  const v=dwFineGet(d,x);
  if(x.t==="stream")return false;
  if(v===undefined||v===null)return false;
  return JSON.stringify(v)!==JSON.stringify(x.def);
}
function dwFineText(d,x){
  if(x.t==="lst")return dwListsText(d,x);
  if(x.t==="rec")return recExtName(d,dwC(d).fine?.[x.f]);
  const v=dwFineGet(d,x),pc=n=>Math.round(n*1000)/10;
  if(x.t==="stream")return v||i18n("основной");
  if(v===undefined||v===null){
    if(x.def===undefined)return i18n(x.t==="quad"?"не задана":"выключено");
    return x.t==="sel"?i18n(x.opts.find(o=>o[0]===String(x.def))?.[1]||""):x.t==="sw"?i18n(x.def?"вкл":"выкл"):x.t==="rng"?i18n("без ограничения"):`${x.def} ${i18n(x.unit||"")}`.trim();
  }
  if(x.t==="sel")return i18n(x.opts.find(o=>o[0]===String(v))?.[1]||String(v));
  if(x.t==="sw")return i18n(v?"вкл":"выкл");
  if(x.t==="rng")return v[0]===x.def[0]&&v[1]===x.def[1]?i18n("без ограничения"):`${v[0]}–${v[1]} ${i18n(x.unit)}`;
  if(x.t==="wh")return`${v.width} × ${v.height} ${i18n("пикс.")}`;
  if(x.t==="whf")return`${pc(v[0])} × ${pc(v[1])} % ${i18n("кадра")}`;
  // Углы в процентах кадра: план видит, что область сдвинули, а не только «задана»
  if(x.t==="quad")return v.map(p=>`${pc(p[0])}×${pc(p[1])}`).join(", ")+" %";
  return`${v} ${i18n(x.unit||"")}`.trim();
}
// Значение по умолчанию у поля, которого нет на сервере, черновик не держит: иначе план покажет пустую строку
function dwFinePut(d,f,v){
  const c=dwC(d),x=DW_FINE.find(y=>y.f===f&&y.fam.includes(dwKindOf(d)))||DW_FINE.find(y=>y.f===f);c.fine=c.fine||{};
  const none=v===null||v===undefined||x.def!==undefined&&JSON.stringify(v)===JSON.stringify(x.def);
  c.fine[f]=none&&dwSaved(d).fine?.[f]===undefined?undefined:v;
}
function dwFineSet(id,f,v){
  const d=detNodeOf(id);if(!d)return;
  if(f==="stream"){d.stream=v;setD(true)}
  else{const x=DW_FINE.find(y=>y.f===f);dwFinePut(d,f,x?.t==="sel"&&typeof x.def==="number"?Number(v):v)}// frameWidth в API — число
  gear();
}
function dwFineNum(id,f,v,el){
  // Поле с шагом (кадров в секунду) берёт дробь, остальные — целое
  if(v===""||v==null)return;let n=el?.step&&el.step!=="any"&&+el.step<1?Math.round(+v*10)/10:Math.round(+v);if(!Number.isFinite(n))return;
  if(el&&el.min!==""&&n<+el.min)n=+el.min;if(el&&el.max!==""&&n>+el.max)n=+el.max;
  const d=detNodeOf(id);if(!d)return;
  dwFinePut(d,f,n);
  dwSoon();dwFineCountPaint();
}
function dwFineSw(id,f){const d=detNodeOf(id),x=DW_FINE.find(y=>y.f===f);const v=dwFineGet(d,x);dwFineSet(id,f,!(v??x.def))}
// Пара «не меньше – не больше» уходит, только когда обе границы заданы и меньшая не выше большей: пока человек
// набирает число, черновик пару не берёт и другую границу не трогает. Граница, равная умолчанию, не уходит
function dwFineRng(id,f){
  const d=detNodeOf(id),x=DW_FINE.find(y=>y.f===f),ins=[...(dwRoot()?.querySelectorAll(`[data-dw-fine="${f}"] input`)||[])];
  if(!d||ins.length!==2||ins.some(el=>el.value===""))return;
  const a=ins.map(el=>Math.max(x.min,Math.min(x.max,Math.round(+el.value))));
  if(a.some(n=>!Number.isFinite(n))||a[0]>a[1])return;
  const o={...(a[0]!==x.def[0]?{min:a[0]}:{}),...(a[1]!==x.def[1]?{max:a[1]}:{})};
  dwFinePut(d,f,Object.keys(o).length?o:null);
  dwSoon();dwFineCountPaint();
}
// Пара (ширина и высота) уходит только целиком: половина пары остаётся в поле ввода, черновик её не берёт.
// Обе пустые — поле снято
function dwFineWh(id,f,key,v){
  const d=detNodeOf(id),root=dwRoot(),ins=[...(root?.querySelectorAll(`[data-dw-fine="${f}"] input`)||[])].map(i=>i.value===""?null:+i.value);
  if(ins.length!==2)return;
  const[a,b]=ins,ok=x=>x!=null&&x>0;
  if(a==null&&b==null)dwFinePut(d,f,null);
  else if(ok(a)&&ok(b))dwFinePut(d,f,f==="scanWindow"?{...(dwC(d).fine?.scanWindow||{}),width:Math.round(a),height:Math.round(b)}:[Math.min(1,a/100),Math.min(1,b/100)]);
  else return;
  dwSoon();dwFineCountPaint();
}
// «Убрать область» — снять speedCalibArea; нарисовать — dwCalDraw (четыре щелчка по кадру)
function dwFineQuad(id){
  const d=detNodeOf(id);if(!d||dwRoRefuse(id))return;
  dwFinePut(d,"speedCalibArea",null);gear();
}
// Поле тонкой настройки: правка в окне (вариант A)
function dwFineFieldHtml(d,x){
  const id=d.id,v=dwFineGet(d,x),lab=`<label>${i18n(x.l)}</label>`,help=x.help?dwHelp(x.help):"",at=` data-dw-fine="${x.f}"`;
  for(let y=x,n=0;y.dep&&n<4;n++){const dx=DW_FINE.find(z=>z.f===y.dep);if(!dx||!(dwFineGet(d,dx)??dx.def))return"";y=dx}
  if(x.off){const dx=DW_FINE.find(y=>y.f===x.off);if(dwHas(d,x.off)&&(dwFineGet(d,dx)??dx.def))return""}
  if(x.t==="stream"){const cam=find(d.id)?.p,ss=cam?camStreams(cam):[];
    return`<div class="dw-f"${at}${pfa(d,"stream")}>${lab}<select ${onEv("change",["dwFineSet",id,x.f,onEv.value])}>${ss.map(s=>`<option value="${escHtml(s.id)}" ${s.id===(d.stream||ss[0]?.id)?"selected":""}>${escHtml(s.name||s.id)}</option>`).join("")}</select>${help}</div>`}
  if(x.t==="sel")return`<div class="dw-f"${at}>${lab}<select ${onEv("change",["dwFineSet",id,x.f,onEv.value])}>${x.opts.map(([o,t])=>`<option value="${o}" ${o===String(v??x.def)?"selected":""}>${i18n(t)}</option>`).join("")}</select>${help}</div>`;
  if(x.t==="sw"){const on=!!(v??x.def);return`<div class="dw-f"${at}><label class="dw-swl"><span class="sw ${on?"on":""}" role="switch" aria-checked="${on}" ${onEv("click",["dwFineSw",id,x.f])}></span>${i18n(x.l)}</label>${help}</div>`}
  if(x.t==="num")return`<div class="dw-f dw-num"${at}>${lab}<span class="dw-in"><input type="number" min="${x.min}" max="${x.max}"${x.step?` step="${x.step}"`:""} value="${v??x.def}" ${onEv("input",["dwFineNum",id,x.f,onEv.value,onEv.el])}><span>${i18n(x.unit)}</span></span>${help}</div>`;
  if(x.t==="rng"){const a=v||x.def;return`<div class="dw-f dw-num"${at}>${lab}<span class="dw-in"><input type="number" min="${x.min}" max="${x.max}" value="${a[0]}" aria-label="${i18n("Не меньше")}" ${onEv("input",["dwFineRng",id,x.f])}><span>–</span><input type="number" min="${x.min}" max="${x.max}" value="${a[1]}" aria-label="${i18n("Не больше")}" ${onEv("input",["dwFineRng",id,x.f])}><span>${i18n(x.unit)}</span></span>${help}</div>`}
  if(x.t==="wh"){const o=v||{};return`<div class="dw-f dw-num"${at}>${lab}<span class="dw-in"><input type="number" min="1" max="10000" value="${o.width??""}" placeholder="—" aria-label="${i18n("Ширина")}" ${onEv("input",["dwFineWh",id,x.f,"width",onEv.value])}><span>×</span><input type="number" min="1" max="10000" value="${o.height??""}" placeholder="—" aria-label="${i18n("Высота")}" ${onEv("input",["dwFineWh",id,x.f,"height",onEv.value])}><span>${i18n(x.unit)}</span></span>${help}</div>`}
  if(x.t==="whf"){const a=v||[null,null],pc=n=>n==null?"":Math.round(n*1000)/10;return`<div class="dw-f dw-num"${at}>${lab}<span class="dw-in"><input type="number" min="0" max="100" step="0.5" value="${pc(a[0])}" placeholder="—" aria-label="${i18n("Ширина")}" ${onEv("input",["dwFineWh",id,x.f,0,onEv.value])}><span>×</span><input type="number" min="0" max="100" step="0.5" value="${pc(a[1])}" placeholder="—" aria-label="${i18n("Высота")}" ${onEv("input",["dwFineWh",id,x.f,1,onEv.value])}><span>${i18n(x.unit)}</span></span>${help}</div>`}
  if(x.t==="quad")return`<div class="dw-f"${at}>${lab}<div class="dw-row"><span class="sub">${escHtml(dwFineText(d,x))}</span><button type="button" class="btn s" data-dw-cal-draw ${onEv("click",["dwCalDraw",id])}>${lu("plus",14)}${i18n(v?"Нарисовать заново":"Нарисовать на кадре")}</button>${v?`<button type="button" class="btn s" data-dw-cal-off ${onEv("click",["dwFineQuad",id])}>${lu("trash",14)}${i18n("Убрать область")}</button>`:""}</div>${help}</div>`;
  return"";
}
// Сколько полей тонкой настройки не по умолчанию: число в заголовке группы видно и у свёрнутой группы
function dwFineCount(d,k){return dwFineList(d,k).filter(x=>dwFineChanged(d,x)).length}
function dwFineCountPaint(){const d=dwD();if(!d)return;const n=dwFineCount(d,dwKindOf(d));(dwRoot()||document).querySelectorAll("[data-dw-fine-n]").forEach(el=>{el.textContent=n?`${i18n("изменено")}: ${n}`:"";el.hidden=!n})}
const DW_FINE_KEY="cfg.dwFineOpen";
function dwFineOpenGet(){try{return localStorage.getItem(DW_FINE_KEY)==="1"}catch(e){return false}}
// Щелчок по заголовку: <details> ещё в прежнем состоянии, поэтому запоминается обратное (toggle onEv не слушает)
function dwFineToggle(el){const o=!el.closest("details")?.open;try{localStorage.setItem(DW_FINE_KEY,o?"1":"0")}catch(e){}}
function dwFineHtml(d,k){
  const L=dwFineList(d,k);if(!L.length)return"";
  const n=dwFineCount(d,k),kt=i18n(DW_KINDS.find(x=>x[0]===k)?.[1]||"");
  const badge=`<span class="dw-fine-n" data-dw-fine-n${n?"":" hidden"}>${n?`${i18n("изменено")}: ${n}`:""}</span>`;
  return`<details class="dw-sec dw-fine" data-dw-fine-sec${dwFineOpenGet()?" open":""}><summary ${onEv("click",["dwFineToggle",onEv.el])}><h4>${i18n("Тонкая настройка")}${kt?` · ${escHtml(kt)}`:""}${badge}</h4></summary>
    <p class="sub dw-fine-lead">${i18n("Обычно эти значения не меняют. Их меняют, если детектор пропускает объекты, даёт ложные сработки или сильно нагружает сервер.")}</p>${L.map(x=>dwFineFieldHtml(d,x)).join("")}</details>`;
}
// Карточка входа во «Все параметры»: видна всегда, в одном месте — в конце столбца настроек
function dwAllCardHtml(d){
  const has=DW_ALL_ONLY.filter(([f])=>f==="alarmKinds"||!d.builtin).map(([,l])=>i18n(l).toLowerCase());
  const what=`${i18n("Форма «Все параметры» показывает")} ${has.join(", ")} ${i18n(detUnitSchema(d)?"и свойства этого вида детектора по схеме.":"и все свойства вида по схеме.")}`;
  return`<section class="dw-sec dw-all" data-dw-all><div class="dw-all-t"><b>${i18n("Все параметры детектора")}</b><p class="sub">${escHtml(what)} ${i18n("Это режим для опытных.")}</p></div>
    <button type="button" class="btn s" data-dw-all-go ${onEv("click",["dwAllGo",d.id,""])}>${lu("list",14)}${i18n("Все параметры")}</button></section>`;
}
// Переход во «Все параметры»: форма открывается, поле моргает (правило «Моргание при переходе по ссылке»)
function dwAllGo(id,f){
  formAllSet(true);
  if(!f)return accFlash(()=>[document.querySelector("[data-base-head]")].filter(Boolean));
  accFlash(()=>{const el=document.querySelector(`[data-dw-fine="${f}"],[data-sf="${f}"],[data-sf-ro="${f}"]`);return el?[el.closest(".dw-f,div")]:[]});
}
// Условия срабатывания — общие для окна детектора и шага «Настройка» мастера (у вида в мастере камеры нет: границы чувствительности — из шаблона, d._opt)
function dwSensUi(cam,d,k){const opt=d._opt||detOption(cam,d);return(k==="motion"||k==="tracker")&&!(opt&&opt.sensitivityMin==null)&&!nodeFieldOff(d,"sensitivity")}
function dwWhenList(cam,d,k,c){
  const id=d.id,when=[],opt=d._opt||detOption(cam,d),sensUi=dwSensUi(cam,d,k);
  // Встроенный детектор: границы ползунка — из шаблона камеры, а без чувствительности в шаблоне ползунка нет
  // Чувствительности у объекта нет — ползунок показывает умолчание (dwSensDef), а поле в «Дополнительно» не нужно
  const auto=k==="tracker"&&dwHas(d,"autoSensitivity")&&c.fine?.autoSensitivity===true;
  if(sensUi&&auto)when.push(`<div class="dw-f" data-dw-auto-sens><label>${i18n("Чувствительность")}</label><p class="sub">${i18n("Трекер сам подбирает чувствительность: включена «Авточувствительность» в «Тонкой настройке». Чтобы задать чувствительность вручную, выключить авточувствительность.")}</p></div>`);
  else if(sensUi)when.push(dwRange(id,"sens","Чувствительность",opt?.sensitivityMin??1,opt?.sensitivityMax??100,1,"","Чем выше чувствительность, тем более слабое движение замечает детектор."));
  if((k==="neural"||k==="lpr")&&dwHas(d,"confidence"))when.push(dwRange(id,"conf","Уверенность нейросети не ниже",10,99,1,"%","Детектор сработает, только если нейросеть уверена в объекте не меньше этого значения.","conf"));
  if(k==="lpr"&&dwHas(d,"plateWidth"))when.push(`<div class="dw-f"><label>${i18n("Ширина номера")} <b data-dw-out="pw">${dwPwText(c)}</b></label>
      <div class="dw-2r"><input type="range" min="0" max="100" step="0.5" value="${c.pw[0]*100}" ${onEv("input",["dwSet",id,"pw.0",onEv.value,onEv.el])}><input type="range" min="0" max="100" step="0.5" value="${c.pw[1]*100}" ${onEv("input",["dwSet",id,"pw.1",onEv.value,onEv.el])}></div>
      ${dwHelp("Консоль показывает ширину номера в процентах от ширины кадра. Номера уже или шире детектор пропускает. Если ширина от 0 до 100 %, детектор не ограничивает номера по ширине.")}</div>`);
  if(k==="linecross"&&dwHas(d,"direction"))when.push(`<div class="dw-f"><label>${i18n("Направление")}</label>${dwDirHtml(id,c.dir,"dwDir")}${dwHelp("Детектор сработает, только когда объект пересечёт линию в этом направлении.")}</div>`);
  if(k==="motion"&&dwHas(d,"minDurationSec"))when.push(dwNum(id,"delay","Сработать, если движение длится не меньше",0,30,"с","Короткое движение, например блик или птица, детектор пропустит."));
  if(k==="crowd"&&dwHas(d,"crowdMin")&&dwHas(d,"crowdHoldSec"))when.push(dwNum(id,"count","Людей в зоне не меньше",2,50,"чел."),dwNum(id,"hold","Дольше",1,600,"с","Детектор сработает, когда в зоне долго стоит группа людей. Следующая сработка — после того, как группа разойдётся."));
  if(k==="abandoned"&&dwHas(d,"stillSec"))when.push(dwNum(id,"stay","Предмет лежит без движения дольше",5,1800,"с"));
  dwFineList(d,k,true).forEach(x=>when.push(dwFineFieldHtml(d,x)));
  return when;
}
function dwPanelHtml(cam,d,k,c){
  const id=d.id,on=d.enabled!==false;
  const head=`<section class="dw-sec dw-head"><div class="dw-name"><input type="text" value="${escHtml(locName(d))}" aria-label="${i18n("Имя")}" readonly><div class="sw ${on?"on":""}" role="switch" aria-checked="${on}" aria-label="${i18n("Включён")}"${pfa(d,"enabled")} ${onEv("click",["detEnable",`${id}`])}></div></div>
    <p class="sub">${escHtml(i18n(DW_KINDS.find(x=>x[0]===k)?.[1]||detKindText(d,cam)))} · ${i18n(d.builtin?"на камере":"на сервере")}${cam?` · ${escHtml(locName(cam))}`:""}</p>
    <div class="dw-state" data-dw-st>${dwStateHtml(d)}</div></section>`;
  // Вкладки столбца: «Детектор», «Поддетекторы» (у видов с поддетекторами), «Автоматизация» — правила с детектором (в «Оборудовании»)
  const hasR=app==="hw",hasS=dwHasSubs(d);
  let ptab=dwPtab();if(ptab==="sub"&&!hasS||ptab==="rules"&&!hasR)ptab="det";
  if(ptab==="sub")dw.ptab="sub";// поддетектор открыли из дерева или «+»: «Все поддетекторы» вернёт к списку, а не на другую вкладку
  const tl=[["det","Детектор",""]];
  if(hasS)tl.push(["sub","Поддетекторы",`<span class="dw-sec-n">${c.subs.length}</span>`]);
  if(hasR)tl.push(["rules","Автоматизация",`<span class="dw-sec-n">${ruleUsersOfId(d.id).length}</span>`]);
  const tabs=tl.length>1?`<div class="tabs dw-ptabs" role="tablist">${tl.map(([v,l,x])=>`<button type="button" role="tab" class="tab${ptab===v?" on":""}" aria-selected="${ptab===v}" data-dw-ptab="${v}" ${onEv("click",["dwPtabSet",v])}>${i18n(l)}${x}</button>`).join("")}</div>`:"";
  if(ptab==="rules")return head+tabs+`<section class="dw-sec dw-rules">${ruleUsesCardHtml(d)}</section>`;
  // Пункт F122: у лиц и серверных семейств (позы, СИЗ, штрихкод) своя вкладка «Детектор», а поддетекторы — как у трекера
  if(hasS&&ptab==="sub"&&(k==="face"||k==="other"))return head+(k==="face"?faceClashHtml(d):"")+tabs+`<section class="dw-sec dw-subs-tab">${dwSubsHtml(id,k,c)}</section>`;
  if(k==="other")return head+tabs+dwSec("Параметры",detFieldsHtml(cam,d,"Имя"));
  if(k==="meta")return head+tabs+metaPanelHtml(d)+`<details class="dw-adv"><summary>${i18n("Дополнительно")}</summary><div class="dw-adv-b">${detFieldsHtml(cam,d,"Имя",true)}${cam?detServerNoteHtml(cam,d):""}</div></details>`;
  if(k==="visitors")return head+tabs+dwSec("Области",dwVcAreasHtml(d,c))+dwSec("Счёт людей в помещении",dwVcCountHtml(d,c))+dwSec("Детектор",detFieldsHtml(cam,d,"Имя",false,true))+dwAllCardHtml(d);
  if(k==="face")return head+faceClashHtml(d)+tabs+dwSec("Зоны детектирования",dwAreasHtml(id,k,c))+dwListsSecHtml(d)+dwExtRecSecHtml(d)+`<details class="dw-adv"><summary>${i18n("Дополнительно")}</summary><div class="dw-adv-b">${detFieldsHtml(cam,d,"Имя",true)}${cam?detServerNoteHtml(cam,d):""}</div></details>`;
  const what=(k==="linecross"||k==="neural")&&dwHas(d,"classes")?dwSec("Классы объектов",dwChips(id,["person","car","bike"],c.classes,"dwClass")+dwHelp("Детектор сработает только на объекты выбранных классов.")):"";
  const when=dwWhenList(cam,d,k,c),sensUi=dwSensUi(cam,d,k);
  const where=dwSec("Зоны детектирования",dwAreasHtml(id,k,c))+(DW_SIZE.has(k)&&dwHas(d,"objectSize")?dwSizeSec(id):""),wh=when.length?dwSec("Условия срабатывания",when.join("")):"";
  const arcH=dwArcHtml(d,k,c);
  const nnH=nnSecHtml(d,k);
  // «Дополнительно» уступает «Тонкой настройке» семейства и карточке «Все параметры»
  // «Детектор»: имя, размещение, тип и чувствительность без ползунка — сразу, как было в «Дополнительно»
  const fine=dwSec("Детектор",detFieldsHtml(cam,d,"Имя",sensUi,true))+dwFineHtml(d,k)+dwAllCardHtml(d);
  const lstH=dwListsSecHtml(d);
  if(!hasS)return head+tabs+nnH+what+where+wh+lstH+arcH+fine;
  // Вкладки: настройки детектора отдельно от поддетекторов, столбец короче
  return head+tabs+(ptab==="det"?nnH+what+where+wh+lstH+arcH+fine:`<section class="dw-sec dw-subs-tab">${dwSubsHtml(id,k,c)}</section>`);
}
// ── Действия ──
function dwRoot(){return dc?._vAct&&dcVirtRoot()||document.querySelector("[data-dw]:not([data-dw^='dcv~'])")}
function dwD(){const r=dwRoot();return r?detNodeOf(r.dataset.dw):null}
function dwRefresh(){
  const root=dwRoot(),d=dwD();if(!root||!d)return;
  const c=dwC(d);
  root.querySelectorAll("[data-dw-out]").forEach(el=>{const k=el.dataset.dwOut;el.textContent=k==="pw"?dwPwText(c):k==="conf"?c.conf+"%":String(c[k])});
  root.querySelectorAll("[data-dw-nolim]").forEach(el=>{el.hidden=!(el.dataset.dwNolim==="min"?dwNoMin(c):dwNoMax(c))});
  root.querySelectorAll("[data-dw-size]").forEach(el=>{if(el===document.activeElement)return;const[a,i]=el.dataset.dwSize.split(".");el.value=Math.round(c[a][+i]*1000)/10});
  root.querySelectorAll("[data-dw-pt]").forEach(el=>{if(el===document.activeElement)return;const[kd,zid,i,ax]=el.dataset.dwPt.split(":"),p=dwPtsOf(c,kd,zid)?.[+i];if(p)el.value=Math.round(p[+ax]*1000)/10});
  const p=root.querySelector("[data-dw-prev]");if(p)p.innerHTML=dwPrevHtml(d);
  const s=root.querySelector("[data-dw-st]");if(s)s.innerHTML=dwStateHtml(d);
  root.querySelectorAll("[data-dw-sub]").forEach(el=>{const sb=c.subs.find(x=>x.id===el.dataset.dwSub),nn=el.querySelector(".dw-sub-n");if(sb&&nn&&sb.kind!=="mask")nn.textContent=`${dwEval(c,dwKindOf(d)).fires.filter(f=>f.sub===sb.id).length} ${i18n("сраб.")}`});
  dwPaintGeo();dwPaintObj();cardFootRefresh();
  const b=root.querySelector("[data-dw-bar]");if(b)b.innerHTML=dwBarHtml();
}
function dwSoon(){if(dc?._vAct){dcVirtSoon();return}if(dw.soon)return;dw.soon=setTimeout(()=>{dw.soon=0;dwRefresh()},30)}
function dwPaintGeo(){const g=dwRoot()?.querySelector("[data-dw-geo]"),d=dwD();if(g&&d)g.innerHTML=dwGeoSvg(d)}
function dwPaintObj(){
  const root=dwRoot(),d=dwD();if(!root||!d)return;
  const t=dw.T,g=root.querySelector("[data-dw-obj]");if(g)g.innerHTML=dwObjSvg(d,((t%DW_T)+DW_T)%DW_T);
  const ck=root.querySelector("[data-dw-clock]");if(ck)ck.textContent=dwClock(t);
  const nw=root.querySelector("[data-dw-now]");if(nw)nw.textContent=dw.now!=null&&dwKindOf(d)!=="other"&&dwKindOf(d)!=="meta"?`${i18n("Детектор видит в кадре")}: ${dw.now}`:"";
  // Раз в секунду живого времени: графики «до и после», лента, итог плана после очереди
  const sec=Math.floor(dw.T);if(sec!==dw.shown){dw.shown=sec;
    const sk=d.id,sj=JSON.stringify(dwSaved(d)),was=(dw.sjm||(dw.sjm={}))[sk];if(sj!==was){dw.sjm[sk]=sj;if(was!=null){gear();renderTree();return}}
    const cm=root.querySelector("[data-dw-cmp]");if(cm){const C=dwCmpData(d);cm.innerHTML=dwCmpHtml(d,C);
      const cs=root.querySelector("[data-dw-cstrip]");if(cs&&+cs.dataset.dwCstrip!==C.strip.length){cs.dataset.dwCstrip=C.strip.length;cs.innerHTML=dwCmpStripHtml(d,C)}}
    const st=root.querySelector("[data-dw-strip]");if(st){const n=dwFiresIn(dwSaved(d),dwKindOf(d),dw.T-DW_T,dw.T).length;if(+st.dataset.dwStrip!==n)dwPv("live")}}
}
function dwStart(){if(dw.raf)return;dw.last=performance.now();dw.raf=requestAnimationFrame(dwLoop)}
function dwLoop(ts){
  if(!dwRoot()){dw.raf=0;return}
  const dt=Math.min(.1,(ts-dw.last)/1000);dw.last=ts;
  if(!dw.freeze)dw.T+=dt*dw.tsp;
  dwPaintObj();dw.raf=requestAnimationFrame(dwLoop);
}
function dwBarHtml(){
  return`<span class="dw-live">${dw.freeze?`${lu("pause",12)}${i18n("Стоп-кадр")}`:`<i class="dw-rec"></i>${i18n("Живое видео")}`}</span><b data-dw-clock>${dwClock(dw.T)}</b>`;
}
function dwTagHtml(){return dw.freeze?`${lu("pause",12)}${i18n("Стоп-кадр")}`:`<i class="dw-rec"></i>${i18n("Живое видео")}`}
function dwPer(v){dw.per=+v;dw.shown=-1;dwPv("cmp")}
function dwTsp(v){dw.tsp=+v;gear()}
function dwTool(t){dw.tool=dw.tool===t?null:t;dw.poly=null;dw.pt=null;gear()}
function dwLay(key){dw.lay[key]=!dw.lay[key];gear()}
function dwSelect(aid){dw.sel=dw.sel===aid?null:aid;dw.pt=null;gear()}
function dwSet(id,key,v,el){
  const c=dwC(detNodeOf(id));if(v===""||v==null)return;v=+v;if(!Number.isFinite(v))return;
  // Целые — все значения, кроме долей кадра (размер объекта и ширина номера)
  if(!["pw","min","max"].includes(key.split(".")[0]))v=Math.round(v);
  if(el&&el.min!==""&&v<+el.min)v=+el.min;if(el&&el.max!==""&&v>+el.max)v=+el.max;
  if(key.includes(".")){const[a,i]=key.split(".");c[a][+i]=a==="pw"||a==="min"||a==="max"?v/100:v;if(a==="pw"&&c.pw[0]>c.pw[1])c.pw[+i?0:1]=c.pw[+i];
    if(a==="min"&&c.min[+i]>c.max[+i])c.max[+i]=c.min[+i];if(a==="max"&&c.max[+i]<c.min[+i])c.min[+i]=c.max[+i]}
  else c[key]=v;
  dwSoon();
}
function dwClass(id,cl){const c=dwC(detNodeOf(id)),i=c.classes.indexOf(cl);if(i<0)c.classes.push(cl);else c.classes.splice(i,1);gear()}
function dwDir(id,v){dwC(detNodeOf(id)).dir=v;gear()}
function dwAreaDel(id,aid){const c=dwC(detNodeOf(id));c.areas=c.areas.filter(a=>a.id!==aid);if(dw.pt?.b===`area:${aid}`)dw.pt=null;gear()}
function dwSubOf(id,sid){return dwC(detNodeOf(id)).subs.find(s=>s.id===sid)}
// Пока идёт операция плана, черновик окна не меняется и из дерева: строка дерева — вне окна только для чтения
function dwRoRefuse(id){if(!dw.sent[id])return false;toast("Консоль применяет изменения. Править настройки можно после конца операции.");return true}
function dwSubOn(id,sid){if(dwRoRefuse(id))return;const s=dwSubOf(id,sid);if(s)s.on=!s.on;gear()}
function dwSubSet(id,sid,key,v,el){
  const s=dwSubOf(id,sid);if(v===""||v==null)return;v=Math.round(+v);if(!s||!Number.isFinite(v)||v<0)return;
  if(el&&el.min!==""&&v<+el.min)v=+el.min;if(el&&el.max!==""&&v>+el.max)v=+el.max;
  if(key.includes(".")){const[a,i]=key.split(".");s[a][+i]=v;if(a==="spd"&&s.spd[0]>s.spd[1])s.spd[+i?0:1]=v}else s[key]=v;
  dwSoon();
}
function dwSubDir(id,sid,v){const s=dwSubOf(id,sid);if(s)s.dir=v;gear()}
function dwSubMode(id,sid,v){const s=dwSubOf(id,sid);if(s)s.mode=v;gear()}
function dwSubGrp(id,sid){const s=dwSubOf(id,sid);if(s)s.grp=!s.grp;dw.subAdv=true;gear()}
function dwSubName(id,sid,v){const s=dwSubOf(id,sid);if(!s)return;s.name=v;const b=dwRoot()?.querySelector(`[data-dw-sub="${CSS.escape(sid)}"] .dw-sub-t b`);if(b)b.textContent=v;dwSoon()}
// Пробелы F118–F120: что искать, свои исключения, поиск оставленных предметов у трекера
function dwSubLost(id,sid,v){const s=dwSubOf(id,sid);if(!s||dwRoRefuse(id))return;s.lost=v;gear()}
function dwSubXId(s){let n=1;while(s.ex.some(x=>x.id==="x"+n))n++;return"x"+n}
function dwSubExTool(id,sid){if(dwRoRefuse(id))return;if(dw.tool==="subx"&&dw.toolSub===sid){dw.tool=null;dw.poly=null;gear();return}dw.tool="subx";dw.toolSub=sid;dw.poly=null;dw.pt=null;dw.sel=null;gear()}
function dwSubExDel(id,sid,xid){const s=dwSubOf(id,sid);if(!s||dwRoRefuse(id))return;s.ex=s.ex.filter(x=>x.id!==xid);if(dw.sel===`subx:${sid}~${xid}`){dw.sel=null;dw.pt=null}gear()}
function dwUnattOn(id){const d=detNodeOf(id);if(!d||dwRoRefuse(id))return;dwFinePut(d,"detectUnattendedObjects",true);gear();toast("Консоль включила поиск оставленных предметов у трекера в черновике. Чтобы применить, нажать «Показать план», затем «Применить».")}
function dwSubClass(id,sid,cl){const s=dwSubOf(id,sid);if(!s)return;const i=s.classes.indexOf(cl);if(i<0)s.classes.push(cl);else s.classes.splice(i,1);gear()}
function dwSubSel(sid){dw.subSel=dw.subSel===sid?null:sid;dw.subAdv=false;if(/^sub[2x]?:/.test(dw.sel||"")){dw.sel=null;dw.pt=null}dwSubToolDrop();gear();renderTree()}
// Инструмент «Исключение» поддетектора живёт, пока открыт его поддетектор
function dwSubToolDrop(){if(dw.tool==="subx"&&dw.subSel!==dw.toolSub){dw.tool=null;dw.poly=null;dw.toolSub=null}}
function dwSubNewOpen(){dw.subNew=!dw.subNew;if(dw.subNew)dwSubOkLoad(sel);gear();if(dw.subNew)setTimeout(()=>dwRoot()?.querySelector(".dw-new-q")?.focus(),0)}
function dwSubAdd(id,kind){
  const c=dwC(detNodeOf(id)),n=c.subs.filter(s=>s.kind===kind).length+1,sid="s"+Date.now()%1e7;
  c.subs.push(dwSubNew(kind,`${i18n(DW_SUBN[kind])}${n>1?" "+n:""}`,sid));
  dw.subSel=sid;dw.subNew=false;dw.subAdv=false;gear();renderTree();
}
function dwSubFilter(v){
  const r=dwRoot()?.querySelector("[data-dw-new]");if(!r)return;
  const q=String(v||"").trim(),cs=[...r.querySelectorAll(".dw-new-c")];let n=0;
  cs.forEach(el=>{const on=matchesText(q,el.textContent);el.hidden=!on;if(on)n++;el.classList.remove("act");el.querySelector("b").innerHTML=hlText(el.dataset.nm,q)});
  cs.find(el=>!el.hidden)?.classList.add("act");
  r.querySelector("[data-dw-new-x]").textContent=n?`${i18n("Показано")} ${n} ${i18n("из")} ${cs.length}`:i18n("Ничего не найдено");
}
function dwSubKey(id,e){
  const r=dwRoot()?.querySelector("[data-dw-new]");if(!r)return;
  const els=[...r.querySelectorAll(".dw-new-c:not([hidden])")],i=els.findIndex(el=>el.classList.contains("act"));
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(!els.length)return;const j=Math.max(0,Math.min(els.length-1,i+(e.key==="ArrowDown"?1:-1)));els.forEach(el=>el.classList.remove("act"));els[j].classList.add("act");els[j].scrollIntoView({block:"nearest"})}
  else if(e.key==="Enter"){e.preventDefault();const el=els[i]||els[0];if(el)dwSubAdd(id,el.dataset.kind)}
  else if(e.key==="Escape"){e.preventDefault();dwSubNewOpen()}
}
function dwSubDel(id,sid){
  if(dwRoRefuse(id))return;
  const d=detNodeOf(id),c=dwC(d),s=c.subs.find(x=>x.id===sid);if(!s)return;
  const saved=dwSaved(d).subs.some(x=>x.id===sid);
  askConfirm(`${i18n("Удалить поддетектор")} «${s.name}»?`,`<ul class="bk-del">
      <li>${i18n(s.kind==="line"?"Пропадут линия и настройки поддетектора.":s.kind==="a2a"?"Пропадут две области и настройки поддетектора.":"Пропадут область и настройки поддетектора.")}</li>
      <li>${i18n(saved?"Детектор перестанет создавать события этого поддетектора после «Применить».":"Детектор ещё не работает с этим поддетектором: его нет в применённых настройках.")}</li>
      <li>${i18n("Останутся")}: ${i18n("детектор")} «${escHtml(locName(d))}», ${i18n("другие поддетекторы, события в архиве")}.</li></ul>`,"","Удалить",()=>{
    if(dwRoRefuse(id))return;
    const i=c.subs.indexOf(s);if(i<0)return;c.subs.splice(i,1);if(dw.subSel===sid)dw.subSel=null;gear();
    toastAction("dwsub",`${i18n("Консоль убрала поддетектор из черновика")}: «${s.name}»`,i18n("Отменить"),()=>{const cc=dwC(detNodeOf(id));if(!cc||dw.sent[id]||cc.subs.some(x=>x.id===sid))return;if(saved&&!dwSaved(detNodeOf(id)).subs.some(x=>x.id===sid))return;cc.subs.splice(Math.min(i,cc.subs.length),0,s);if(sel===id)dw.subSel=sid;gear();renderTree()},10000);
  },{html:true,rawTitle:true,typeCount:1});
}
// Из дерева и со вкладки камеры: открыть детектор, раскрыть поддетектор; переход по ссылке моргает карточкой поддетектора
function dwSubPick(did,sid,link){
  const d=detNodeOf(did);if(!d)return;
  dw.id=did+dwKindOf(d);dw.sel=null;dw.tool=null;dw.pt=null;dw.poly=null;dw.subNew=false;dw.subAdv=false;dw.subSel=sid;dw.subFlash=!!link;
  if(link)detFromCam(did);else if(sel===did){gear();renderTree()}else pick(did);
}
// Меню поддетектора — по «⋮» в строке дерева и по правой кнопке: те же действия, что в карточке
function dwSubCtx(did,sid,xy,el){
  const d=detNodeOf(did);if(!d)return;
  const s=dwC(d).subs.find(x=>x.id===sid);
  if(!s){const o=dwSaved(d).subs.find(x=>x.id===sid);if(!o)return;
    rcShow([tctxItem(i18n("Открыть детектор"),["rcRun","pick",did],null,false,"tctx-default"),tctxItem(i18n("Вернуть поддетектор"),["dwSubBack",did,sid])].join(tctxSep()),xy);rcMark(el);return}
  const open=sel===did&&dw.subSel===sid?[]:[tctxItem(i18n("Открыть"),["rcRun","dwSubPick",did,sid],null,false,"tctx-default")];
  const g=[open,[tctxItem(i18n(s.on?"Выключить":"Включить"),["dwSubTreeOn",did,sid])],[tctxDanger(i18n("Удалить поддетектор…"),["dwSubTreeDel",did,sid])]];
  rcShow(g.filter(x=>x.length).map(x=>x.join("")).join(tctxSep()),xy);rcMark(el);
}
function dwSubBack(did,sid){
  closeTreeCtx();if(dwRoRefuse(did))return;const d=detNodeOf(did),c=dwC(d),o=dwSaved(d).subs.find(x=>x.id===sid);
  if(!o||c.subs.some(x=>x.id===sid))return;c.subs.push(dwClone(o));dwSubPick(did,sid);renderTree();
}
function dwSubMenu(e,did,sid){
  e.preventDefault();e.stopPropagation();
  const b=e.currentTarget,r=b.getBoundingClientRect();
  dwSubCtx(did,sid,{x:r.left,y:r.bottom+4},b.closest(".n"));
}
function dwSubTreeOn(did,sid){closeTreeCtx();dwSubPick(did,sid);dwSubOn(did,sid);renderTree()}
function dwSubTreeDel(did,sid){closeTreeCtx();dwSubPick(did,sid);dwSubDel(did,sid)}
function dwSubCreate(did){
  const d=detNodeOf(did);if(!d||dw.sent[did])return;
  dw.id=did+dwKindOf(d);dw.sel=null;dw.tool=null;dw.pt=null;dw.poly=null;dw.subSel=null;dw.subNew=true;dwSubOkLoad(did);
  if(sel===did){gear();renderTree()}else pick(did);
}
function dwLand(){
  const r=dwRoot();if(!r)return;
  if(dw.zland){const key=dw.zland,el=r.querySelector(`[data-dw-zone="${CSS.escape(key)}"]`);dw.zland=null;
    if(el){const box=el.closest(".dw-right");
      // Двумя столбцами настройки прокручиваются сами; столбцы друг под другом — страницу не двигаем, чтобы кадр остался на месте
      if(box&&box.scrollHeight>box.clientHeight){const er=el.getBoundingClientRect(),br=box.getBoundingClientRect();if(er.top<br.top+8||er.bottom>br.bottom-8)box.scrollTop+=er.top-br.top-Math.max(8,(br.height-er.height)/3)}
      el.classList.remove("acc-flash");void el.offsetWidth;el.classList.add("acc-flash")}}
  if(dw.subNew){const q=r.querySelector(".dw-new-q");if(q&&document.activeElement!==q){q.scrollIntoView({block:"nearest"});q.focus()}}
  // Поддетектор по ссылке может прийти раньше своих свойств (dwSubsEnsure): вспышка ждёт, пока строка появится
  if(dw.subFlash&&dw.subSel){const el=r.querySelector(`[data-dw-sub="${CSS.escape(dw.subSel)}"]`);if(el||dwLoaded.has(sel))dw.subFlash=false;if(el){el.scrollIntoView({block:"nearest"});el.classList.remove("acc-flash");void el.offsetWidth;el.classList.add("acc-flash")}}
}
function dwRevert(id){if(dw.sent[id])return;nnRevert(id);metaDrop(id);const d=detNodeOf(id);dw.cfg[id]=dwClone(dwSaved(d));if(dwCardRows(d).length)cardRestore();gear();toast("Консоль сбросила изменения")}
// Рисование и правка на кадре: инструмент — протяжкой; без инструмента — точки и фигуры тянутся мышью
function dwXY(st,e){const r=st.getBoundingClientRect();if(!r.width||!r.height)return null;return[+Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)).toFixed(4),+Math.min(1,Math.max(0,(e.clientY-r.top)/r.height)).toFixed(4)]}
function dwDown(st,e){
  const d=dwD();if(!d||e.button)return;
  const c=dwC(d),p0=dwXY(st,e),h=e.target.dataset?.h,b=e.target.dataset?.b,mid=e.target.closest?.("[data-m]")?.dataset.m;if(!p0)return;
  let move=null,done=null,reSel=false;
  const subPick=(kd,id)=>{if(kd==="subx")id=String(id).split("~")[0];if(/^sub/.test(kd)&&dw.subSel!==id){dw.subSel=id;dw.subNew=false;reSel=true}};
  if(dw.tool){
    e.preventDefault();
    const tool=dw.tool;
    if(dw.poly){dwPolyClick(p0,e.detail);return}
    if(tool==="subx"){
      const s=c.subs.find(x=>x.id===dw.toolSub);if(!s){dw.tool=null;gear();return}
      const x={id:dwSubXId(s),pts:[p0,p0,p0,p0]};s.ex.push(x);dw.sel=`subx:${s.id}~${x.id}`;
      move=q=>{x.pts=[[p0[0],p0[1]],[q[0],p0[1]],[q[0],q[1]],[p0[0],q[1]]]};
      done=()=>{if(Math.abs(x.pts[2][0]-p0[0])<.02||Math.abs(x.pts[2][1]-p0[1])<.02){s.ex.splice(s.ex.indexOf(x),1);dw.sel=null;if(dw.tool===tool)dw.poly={type:"subx",sid:s.id,pts:[p0]}}};
    }
    else if(tool==="line"){c.line=[p0,p0];move=q=>{c.line=[p0,q]};done=()=>{if(Math.hypot(c.line[1][0]-p0[0],c.line[1][1]-p0[1])<.02)c.line=[[.47,.5],[.53,.98]]}}
    else{
      // Без extraZones у вида det зона одна (zone): новая заменяет прежнюю
      const prev=c.areas.slice();
      if(tool==="in"&&!dwHas(d,"extraZones"))c.areas=c.areas.filter(a=>a.type!=="in");
      const nIn=c.areas.filter(a=>a.type===tool).length+1,a={id:"a"+Date.now()%1e7,type:tool,n:nIn,pts:[p0,p0,p0,p0]};
      c.areas.push(a);dw.sel=a.id;dwVcNew(c,d,a);
      move=q=>{a.pts=[[p0[0],p0[1]],[q[0],p0[1]],[q[0],q[1]],[p0[0],q[1]]]};
      // Щелчок без протяжки начинает многоугольник: следующие щелчки ставят его точки (dwPolyClick)
      done=()=>{if(Math.abs(a.pts[2][0]-p0[0])<.02||Math.abs(a.pts[2][1]-p0[1])<.02){c.areas=prev;dw.sel=null;if(dw.tool===tool)dw.poly={type:tool,pts:[p0]}}};
    }
  }else if(mid){
    e.preventDefault();
    const[kd,id,i]=mid.split(":"),pts=dwPtsOf(c,kd,id);
    if(pts){const j=dwPtIns(pts,+i);if(j>=0){dwZoneFocus(kd,id);subPick(kd,id);dw.pt={b:`${kd}:${id}`,i:j};reSel=true;move=q=>{pts[j]=q}}}
  }else if(h){
    e.preventDefault();
    const[kd,id,i]=h.split(":");
    if(kd==="area"||kd==="sub"||kd==="sub2"||kd==="subx"){const was=dw.pt;if(dwZoneFocus(kd,id))reSel=true;dw.pt={b:`${kd}:${id}`,i:+i};if(!was||was.b!==dw.pt.b||was.i!==dw.pt.i)reSel=true}
    if(kd==="area"){const a=c.areas.find(x=>x.id===id);if(a)move=q=>{a.pts[+i]=q}}
    else if(kd==="line")move=q=>{c.line[+id]=q};
    else if(kd==="cal"&&c.fine?.speedCalibArea){const a=dwCalCopy(c);move=q=>{a[+id]=q}}
    else if(kd==="sub"){const s=c.subs.find(x=>x.id===id);if(s)move=q=>{s.area.pts[+i]=q}}
    else if(kd==="sub2"){const s=c.subs.find(x=>x.id===id);if(s)move=q=>{s.area2.pts[+i]=q}}
    else if(kd==="subl"){const s=c.subs.find(x=>x.id===id);if(s)move=q=>{s.line[+i]=q}}
    else if(kd==="subx"){const{x}=dwSubX(c,id);if(x)move=q=>{x.pts[+i]=q}}
    subPick(kd,id);
    // Угол рамки размера: значение — от 1 до 100 % кадра; минимум не выше максимума, как в полях (dwSet)
    if(kd==="min"||kd==="max"){const at=c[kd+"At"];move=q=>{
      const v=[Math.abs(q[0]-at[0])*2,at[1]-q[1]].map(x=>+Math.min(1,Math.max(.01,x)).toFixed(4));c[kd]=v;
      for(let i=0;i<2;i++){if(kd==="min"&&c.max[i]<v[i])c.max[i]=v[i];if(kd==="max"&&c.min[i]>v[i])c.min[i]=v[i]}}}
  }else if(b){
    e.preventDefault();
    const[kd,id]=b.split(":");
    subPick(kd,id);
    const pts=kd==="cal"?(c.fine?.speedCalibArea?dwCalCopy(c):null):kd==="area"?c.areas.find(x=>x.id===id)?.pts:kd==="sub"?c.subs.find(x=>x.id===id)?.area.pts:kd==="sub2"?c.subs.find(x=>x.id===id)?.area2?.pts:kd==="line"?c.line:kd==="subl"?c.subs.find(x=>x.id===id)?.line:kd==="subx"?dwSubX(c,id).x?.pts:kd==="min"||kd==="max"?[c[kd+"At"]]:null;
    if((kd==="area"||kd==="sub"||kd==="sub2"||kd==="subx")&&dwZoneFocus(kd,id))reSel=true;
    if(pts){const orig=pts.map(p=>p.slice());move=q=>{const dx=q[0]-p0[0],dy=q[1]-p0[1];orig.forEach((p,i)=>{pts[i][0]=+Math.min(1,Math.max(0,p[0]+dx)).toFixed(4);pts[i][1]=+Math.min(1,Math.max(0,p[1]+dy)).toFixed(4)})}}
    // Счётчик посетителей: щелчок внутри области без протяжки меняет области местами, как в Axxon One
    if(pts&&kd==="area"&&c.areas.find(x=>x.id===id)?.sec){const m0=move;let mv=false;move=q=>{if(Math.hypot((q[0]-p0[0])*DW_X,(q[1]-p0[1])*DW_Y)>1)mv=true;if(mv)m0(q)};done=()=>{if(!mv&&dwVcSwap(c)){dw.sel=null;dw.pt=null;reSel=true;toast("Консоль поменяла области местами")}}}
  }
  if(!dw.tool&&!mid&&!h&&!b&&(dw.sel||dw.pt)){dw.sel=null;dw.pt=null;reSel=true}
  if(!move){if(reSel){gear();renderTree()}return}
  dw.drag=true;
  const mm=ev=>{const q=st.isConnected&&dwD()===d?dwXY(st,ev):null;if(!q){up();return}move(q);dwPaintGeo();dwSoon()};
  const up=()=>{window.removeEventListener("mousemove",mm);window.removeEventListener("mouseup",up);dw.drag=false;done?.();if(dw.poly){dwPaintGeo();dwHintSet()}else if(dw.tool){dw.tool=null;gear()}else if(reSel){gear();renderTree()}else dwRefresh()};
  window.addEventListener("mousemove",mm);window.addEventListener("mouseup",up);
}
// Фокус зоны — dw.sel: id зоны детектора, «sub:<id>» или «sub2:<id>» — область поддетектора. Список точек видно только
// у зоны в фокусе. Щелчок по зоне на кадре ставит фокус и ведёт панель к хозяину зоны: детектору или поддетектору
function dwZKey(kd,id){return kd==="area"?id:kd==="sub"||kd==="sub2"||kd==="subx"?`${kd}:${id}`:null}
function dwZoneFocus(kd,id){
  const key=dwZKey(kd,id);let ch=false;
  if(kd==="area"&&dwPtab()!=="det"){dw.subSel=null;dw.subNew=false;dw.ptab="det";if(key)dw.zland=key;ch=true}
  if(dw.sel===key)return ch;
  dw.sel=key;dw.pt=null;if(key)dw.zland=key;
  return true;
}
// Точки зоны: area — зона детектора, sub и sub2 — области поддетектора (у линии точек зоны нет)
function dwPtsOf(c,kd,id){
  if(kd==="area")return c.areas.find(x=>x.id===id)?.pts||null;
  if(kd==="subx")return dwSubX(c,id).x?.pts||null;
  const s=c.subs.find(x=>x.id===id);if(!s||s.kind==="line")return null;
  return kd==="sub"?s.area.pts:kd==="sub2"?s.area2?.pts||null:null;
}
// Новая точка в середине стороны i; ответ — её номер или -1, если точек уже DW_PMAX
function dwPtIns(pts,i,at){
  if(pts.length>=DW_PMAX){toast("В зоне не может быть больше 64 точек");return-1}
  const p=pts[i],q=pts[(i+1)%pts.length],m=at||[(p[0]+q[0])/2,(p[1]+q[1])/2];
  pts.splice(i+1,0,[+m[0].toFixed(4),+m[1].toFixed(4)]);return i+1;
}
function dwPtDel(kd,id,i){
  const d=dwD();if(!d||dw.sent[d.id])return;
  const pts=dwPtsOf(dwC(d),kd,id);if(!pts||!pts[i])return;
  if(pts.length<=3){toast(dwKindOf(d)==="visitors"?"В области должно быть не меньше трёх точек":"В зоне должно быть не меньше трёх точек. Чтобы убрать зону, удалить её в разделе «Зоны»");return}
  pts.splice(i,1);dw.pt=null;gear();
}
// Правый щелчок: по точке — удалить её; по стороне зоны — добавить точку; при рисовании — убрать последнюю точку
function dwCtx(st,e){
  const d=dwD();if(!d)return;e.preventDefault();if(dw.sent[d.id])return;
  if(dw.poly){dwPolyUndo();return}
  if(dw.tool)return;
  const c=dwC(d),h=e.target.dataset?.h,mid=e.target.closest?.("[data-m]")?.dataset.m;
  if(h){const[kd,id,i]=h.split(":");if(dwPtsOf(c,kd,id))dwPtDel(kd,id,+i);return}
  if(mid){const[kd,id,i]=mid.split(":"),pts=dwPtsOf(c,kd,id);if(pts){const j=dwPtIns(pts,+i);if(j>=0){dwZoneFocus(kd,id);dw.pt={b:`${kd}:${id}`,i:j};gear()}}return}
  // Ближайшая сторона в пределах 2,5 единицы кадра (кадр — 160 × 90): сначала выбранная зона, потом остальные
  const q=dwXY(st,e);if(!q)return;
  const cand=[],fo=dwFocusKey(d,c);
  // Бледные зоны (не в фокусе чипов) правый щелчок не правит
  if(fo==="det")c.areas.forEach(a=>cand.push(["area",a.id,a.pts,dw.sel===a.id]));
  const zs=(kd,sid)=>dw.sel===`${kd}:${sid}`;
  if(DW_SUBP.has(dwKindOf(d)))c.subs.forEach(s=>{if(!s.on||s.kind==="line")return;if(fo!=="subs"&&fo!==s.id)return;
    cand.push(["sub",s.id,s.area.pts,zs("sub",s.id)]);if(s.kind==="a2a")cand.push(["sub2",s.id,s.area2.pts,zs("sub2",s.id)]);
    (s.ex||[]).forEach(x=>cand.push(["subx",`${s.id}~${x.id}`,x.pts,zs("subx",`${s.id}~${x.id}`)]))});
  cand.sort((a,b)=>b[3]-a[3]);
  let best=null;
  for(const[kd,id,pts]of cand){for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length],ax=a[0]*DW_X,ay=a[1]*DW_Y,bx=b[0]*DW_X,by=b[1]*DW_Y,px=q[0]*DW_X,py=q[1]*DW_Y;
    const L=(bx-ax)**2+(by-ay)**2||1,t=Math.max(0,Math.min(1,((px-ax)*(bx-ax)+(py-ay)*(by-ay))/L)),dx=ax+t*(bx-ax)-px,dy=ay+t*(by-ay)-py,dist=Math.hypot(dx,dy);
    if(dist<2.5&&(!best||dist<best.dist))best={kd,id,pts,i,dist,at:[(ax+t*(bx-ax))/DW_X,(ay+t*(by-ay))/DW_Y]};
  }if(best)break}
  if(!best)return;
  const j=dwPtIns(best.pts,best.i,best.at);if(j<0)return;
  dwZoneFocus(best.kd,best.id);const bsid=best.kd==="subx"?best.id.split("~")[0]:best.id;if(best.kd!=="area"&&dw.subSel!==bsid){dw.subSel=bsid;dw.subNew=false}
  dw.pt={b:`${best.kd}:${best.id}`,i:j};
  gear();
}
// Сторона к курсору при рисовании многоугольника: onEv не слушает mousemove, поэтому слушатель — прямо на кадре
function dwHoverBind(){const st=dwRoot()?.querySelector(".dw-stage");if(st&&!st._dwHover){st._dwHover=true;st.addEventListener("mousemove",e=>dwHover(st,e))}}
function dwHover(st,e){if(!dw.poly)return;const q=dwXY(st,e);if(q){dw.poly.q=q;dwPaintGeo()}}
function dwHintSet(){const el=dwRoot()?.querySelector("[data-dw-hint]"),d=dwD();if(el&&d)el.textContent=i18n(dwHintText(dwKindOf(d)))}
function dwPolyClick(p0,detail){
  const p=dw.poly;
  const near=(a,b)=>Math.hypot((a[0]-b[0])*DW_X,(a[1]-b[1])*DW_Y)<2.5;
  // Калибровка: ровно четыре разных угла; двойной щелчок области не замыкает
  if(p.type==="cal"){if(p.pts.some(q=>near(p0,q)))return;p.pts.push(p0);if(p.pts.length===4)dwCalClose();else{dwPaintGeo();dwHintSet()}return}
  if(detail>=2){dwPolyClose();return}
  if(p.pts.length>=3&&near(p0,p.pts[0])){dwPolyClose();return}
  if(near(p0,p.pts[p.pts.length-1]))return;
  if(p.pts.length>=DW_PMAX){toast("В зоне не может быть больше 64 точек");return}
  p.pts.push(p0);dwPaintGeo();dwHintSet();
}
// Счётчик посетителей: новая область 1 или 2 заменяет прежнюю
function dwVcNew(c,d,a){if(dwKindOf(d)!=="visitors")return;a.sec=a.type==="s2"?2:1;c.areas=c.areas.filter(x=>x===a||x.sec!==a.sec)}
// Поменять области 1 и 2 местами: точки области 1 уходят в область 2 и обратно. false — области 2 нет
function dwVcSwap(c){const a=c.areas.find(x=>x.sec===1),b=c.areas.find(x=>x.sec===2);if(!a||!b)return false;[a.pts,b.pts]=[b.pts,a.pts];return true}
function dwVcSwapBtn(id){if(dwRoRefuse(id))return;if(dwVcSwap(dwC(detNodeOf(id)))){gear();toast("Консоль поменяла области местами")}}
function dwVcOn(id){if(dwRoRefuse(id))return;const c=dwC(detNodeOf(id));c.vc.on=!c.vc.on;gear()}
function dwVcSet(id,key,v,el){
  const c=dwC(detNodeOf(id));if(v===""||v==null)return;v=Math.round(+v);if(!Number.isFinite(v))return;
  if(el&&v<+el.min)v=+el.min;if(el&&v>+el.max)v=+el.max;c.vc[key]=v;dwSoon();
}
// Раздел «Области» счётчика: области 1 и 2 со списком точек, смена мест, рисование заново
function dwVcAreasHtml(d,c){
  const id=d.id,has2=dwHas(d,"zoneTo");
  const row=(sec,meta)=>{const a=c.areas.find(x=>x.sec===sec),col=sec===2?"var(--dw-s2)":"var(--dw-in)";
    if(!a)return`<div class="dw-ar"><span class="tw"></span><i class="dw-sw" style="background:${col}"></i><span class="dw-ar-n">${i18n("Область")} ${sec}</span><span class="sub">${i18n("нет")}</span><button type="button" class="btn s" ${onEv("click",["dwTool",sec===2?"s2":"in"])}>${lu("plus",14)}${i18n("Нарисовать")}</button></div>`;
    return`<div class="dw-ar${dw.sel===a.id?" sel":""}" data-dw-zone="${escHtml(a.id)}">${dwArToggle(dw.sel===a.id,["dwSelect",a.id],col,escHtml(dwAreaName(a)),`${i18n(meta)} · ${a.pts.length} ${i18n(plural(a.pts.length,"точка|точки|точек"))}`)}</div>${dw.sel===a.id?dwPtsHtml(id,"area",a.id,a.pts):""}`};
  const both=c.areas.some(x=>x.sec===1)&&c.areas.some(x=>x.sec===2);
  return row(1,"из области 1 в область 2 — выход")+(has2?row(2,"из области 2 в область 1 — вход"):"")
    +(has2&&!both?`<div class="nt dw-vc-n">${i18n("Нужны обе области. Без них детектор не считает посетителей.")}</div>`:"")
    +`<div class="dw-row"><button type="button" class="btn s"${both?"":` disabled data-tip="${i18n("Нужны обе области")}"`} ${onEv("click",["dwVcSwapBtn",id])}>${i18n("Поменять области местами")}</button></div>`
    +dwHelp("Когда посетитель переходит из области 1 в область 2, детектор создаёт событие «Посетитель вышел». Когда посетитель переходит из области 2 в область 1, детектор создаёт событие «Посетитель вошёл». Щелчок внутри области на кадре тоже меняет области местами.");
}
// Раздел «Счёт людей в помещении»: вход прибавляет единицу, выход отнимает; число выше порога — событие
function dwVcCountHtml(d,c){
  const id=d.id;if(!dwHas(d,"indoorCount"))return"";
  const num=(key,l,help)=>dwHas(d,key==="max"?"indoorMax":"indoorStart")?`<div class="dw-f dw-num"${pfa(d,key==="max"?"indoorMax":"indoorStart")}><label>${i18n(l)}</label><span class="dw-in"><input type="number" min="0" max="100000" value="${c.vc[key]}" ${onEv("input",["dwVcSet",id,key,onEv.value,onEv.el])}><span>${i18n("чел.")}</span></span>${help?dwHelp(help):""}</div>`:"";
  return`<div class="dw-f dw-arc-f"${pfa(d,"indoorCount")}><label class="dw-swl"><span class="sw ${c.vc.on?"on":""}" role="switch" aria-checked="${c.vc.on}" aria-label="${i18n("Считать людей в помещении")}" ${onEv("click",["dwVcOn",id])}></span>${i18n("Считать людей в помещении")}</label>${dwHelp("Вход прибавляет единицу к числу людей в помещении, выход отнимает единицу.")}</div>`
    +(c.vc.on?num("max","Порог людей в помещении","Если людей в помещении больше этого числа, детектор создаёт событие.")+num("start","Людей в помещении сейчас","Детектор начинает счёт с этого числа. После каждого изменения настроек детектора счёт начинается снова с этого числа."):"");
}
function dwPolyUndo(){dw.poly.pts.pop();if(!dw.poly.pts.length){dw.poly=null;dw.tool=null;gear();return}dwPaintGeo();dwHintSet()}
// Область калибровки скорости — четыре щелчка по кадру; четвёртый щелчок кладёт область в черновик
function dwCalOn(d){return!!d&&!d.builtin&&dwKindOf(d)==="lpr"&&dwHas(d,"speedCalibArea")}
// Кнопка панели «Нарисовать» (bar) включает и выключает рисование, как другие кнопки панели; кнопка в «Тонкой настройке» начинает заново
function dwCalDraw(id,bar){const d=detNodeOf(id);if(!dwCalOn(d)||dwRoRefuse(id))return;if(bar&&dw.tool==="cal"){dw.tool=null;dw.poly=null;gear();return}dw.sel=null;dw.pt=null;dw.tool="cal";dw.poly={type:"cal",pts:[]};gear()}
function dwCalClose(){
  const d=dwD(),p=dw.poly;if(!d||!p)return;
  dwFinePut(d,"speedCalibArea",p.pts.map(q=>q.slice()));
  dw.poly=null;dw.tool=null;gear();
}
// Перед протяжкой — своя копия точек: черновик не делит массив с сохранённым значением
function dwCalCopy(c){c.fine.speedCalibArea=c.fine.speedCalibArea.map(q=>q.slice());return c.fine.speedCalibArea}
function dwPolyClose(){
  const p=dw.poly,d=dwD();if(!p||!d)return;
  if(p.type==="cal"){if(p.pts.length===4)dwCalClose();else toast("Поставить четыре угла области");return}
  if(p.pts.length<3){toast("Чтобы замкнуть зону, поставить не меньше трёх точек");return}
  const c=dwC(d);
  if(p.type==="subx"){const s=c.subs.find(x=>x.id===p.sid);if(s){const x={id:dwSubXId(s),pts:p.pts.map(q=>q.slice())};s.ex.push(x);dw.sel=`subx:${s.id}~${x.id}`}dw.poly=null;dw.tool=null;dw.pt=null;gear();return}
  if(p.type==="in"&&!dwHas(d,"extraZones"))c.areas=c.areas.filter(a=>a.type!=="in");
  const a={id:"a"+Date.now()%1e7,type:p.type,n:c.areas.filter(x=>x.type===p.type).length+1,pts:p.pts.map(q=>q.slice())};
  c.areas.push(a);dwVcNew(c,d,a);dw.sel=a.id;dw.poly=null;dw.tool=null;dw.pt=null;gear();
}
// Esc отменяет рисование — слой ESC_LAYERS после диалогов и всплывающих окон: открытый диалог закрывается первым
const DW_ESC={is:()=>!!dwRoot()&&!!(dw.poly||dw.tool),off(){dw.poly=null;dw.tool=null;gear()}};
{const i=ESC_LAYERS.findIndex(x=>String(x.is).includes("treeQ"));ESC_LAYERS.splice(i<0?ESC_LAYERS.length:i,0,DW_ESC)}
// Открыт слой выше окна детектора (диалог, меню, список): клавиши окна молчат
function dwLayerAbove(){const i=ESC_LAYERS.indexOf(DW_ESC);return ESC_LAYERS.slice(0,i).some(x=>{try{return x.is()}catch(err){return false}})}
// Клавиши окна детектора: Enter замыкает многоугольник, Backspace убирает его последнюю точку, Delete удаляет выбранную точку
addEventListener("keydown",e=>{
  const d=dwRoot()?dwD():null;if(!d||dw.sent[d.id]||!(dw.poly||dw.pt))return;
  const t=e.target,typing=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if(typing||dwLayerAbove())return;
  if(dw.poly){
    if(e.key==="Enter"){e.preventDefault();e.stopPropagation();dwPolyClose();return}
    if(e.key==="Backspace"){e.preventDefault();dwPolyUndo();return}
  }
  if(dw.pt&&(e.key==="Delete"||e.key==="Backspace")){e.preventDefault();const[kd,id]=dw.pt.b.split(":");dwPtDel(kd,id,dw.pt.i)}
},true);
// Список точек выбранной зоны в разделе «Зоны»: поля X и Y в процентах кадра
function dwPtSet(id,kd,zid,i,ax,v){
  if(dwRoRefuse(id))return;
  const pts=dwPtsOf(dwC(detNodeOf(id)),kd,zid);if(!pts||!pts[i]||v===""||v==null)return;
  v=+v;if(!Number.isFinite(v))return;
  pts[i][+ax]=+(Math.min(100,Math.max(0,v))/100).toFixed(4);dw.pt={b:`${kd}:${zid}`,i};dwPaintGeo();dwSoon();
}
function dwPtPick(id,kd,zid,i){const b=`${kd}:${zid}`;dw.pt=dw.pt&&dw.pt.b===b&&dw.pt.i===i?null:{b,i};gear()}
function dwPtDelBtn(id,kd,zid,i){dwPtDel(kd,zid,i)}
// «Добавить точку»: после выбранной точки этой зоны, иначе — на последней стороне
function dwPtAdd(id,kd,zid){
  if(dwRoRefuse(id))return;
  const pts=dwPtsOf(dwC(detNodeOf(id)),kd,zid);if(!pts)return;
  const b=`${kd}:${zid}`,i=dw.pt&&dw.pt.b===b?dw.pt.i:pts.length-1,j=dwPtIns(pts,i);if(j<0)return;
  dw.pt={b,i:j};gear();
}
// ── Срез «Детекторы»: главный объект — детектор ──────────────────────────────
// Строка перечня (DeviceRow) не называет вид, зону и модель камеры, поэтому список читает полные записи
// детекторов и их камер; на большом домене это много запросов (нужен запрос к API).
const dl={f:{},more:new Set(),sort:"",dir:1,kind:null};
// detAll — перечень детекторов дочитан до конца (не упёрся в selectMax): число на кнопке «Детекторы» полное
let detLoadState=0,detAll=false;
async function detLoad(){
  if(detLoadState)return;
  detLoadState=1;
  try{
    const rows=[];let cursor=null;
    // Детекторы — по профилю vms.detector/1, не по коду вида
    do{const r=await API.get("/units",{implements:"vms.detector/1",cursor,limit:LIM.pageMax});rows.push(...r.items);cursor=r.nextCursor||null}while(cursor&&rows.length<LIM.selectMax);
    await hwEnsure(rows.map(r=>r.parentId));
    rows.forEach(hwAddRow);
    await hwFullAll([...new Set(rows.map(r=>r.parentId).filter(Boolean)),...rows.map(r=>r.uid)]);
    // Объекты сервера в срезе: внешние распознаватели и мультикамерные трекеры — страницами по курсору
    const srvObjs=(await Promise.all(DET_SRV_KINDS.filter(k=>KINDS.has(k)).map(kind=>unitsAll({kind})))).flat();
    hwAddUnits(srvObjs);
    detAll=!cursor;detLoadState=2;
  }catch(e){detLoadState=0;toast(problemText(e));return}
  treeMatchCache.clear();searchMatchCache.clear();
  if(app==="hw"){aside();gear()}
}
// Строка дерева или список: домен, папка и группа дерева — места, детектор и камера — объекты
function detListOn(){return app==="hw"&&slice==="det"&&["domain","server","unalloc","folder","nofolder","norec"].includes(find(sel)?.n?.type)}
function detEnter(){
  dl.kind=null;
  if(handOf(find(sel)?.n,"det"))return;
  const d=scopedDomains()[0];if(d)sel=d.id;
}
function detRows(){
  const out=[],seen=new Set();
  // Внешний распознаватель и мультикамерный трекер (F63) стоят под сервером: у них вместо камеры — сервер
  walkSliceObjects((n,p)=>{if((handOf(n,"det")||detSrvObj(n))&&!seen.has(n.id)){seen.add(n.id);out.push(detSrvObj(n)?{d:n,cam:null,srv:p}:{d:n,cam:p})}});
  return out;
}
function detKindLabel(d,cam){return detSrvObj(d)?i18n(WIZ_KIND_TEXT[d.type][0]):detKindText(d,cam)}
function detPlaceText(d,cam){
  if(detSrvObj(d))return locName(srv(d.id)||{name:""})||i18n("Серверный");
  if(d.builtin)return i18n("Встроенный");
  const sid=detServerId(cam,d),sv=sid?servers.find(x=>x.id===sid):null;
  return sv?locName(sv):i18n("Серверный");
}
// Без зоны детектор смотрит всю картинку (контракт), а детектору линии без линии смотреть нечего
function detNeedsLine(d){return d.kind==="Пересечение линии"&&d.zone?.shape!=="line"}
function detZoneText(d){return detSrvObj(d)?"":detNeedsLine(d)?i18n("Нет линии"):d.zone?.shape==="line"?i18n("Линия"):d.zone?i18n("Область"):i18n("Вся картинка")}
// Фильтр как «Применить к» в карточке выборки: строка на измерение, чипы со счётчиком при остальных
// выбранных значениях, второй клик снимает чип. fn отдаёт значение или список значений
function facetHit(dims,x,f,skip){return dims.every(([k,,fn])=>k===skip||!f[k]||[].concat(fn(x)).includes(f[k]))}
// Блок «Показать все N или уточните:» — один на окно «Применить к…» и вкладку «Устройства»: чип «все», строки уточнений, итог.
// items — то, по чему считают чипы; shown из of — итог при отборе или поиске
function scopeBlockHtml(o){
  const f=o.f,on=Object.values(f).some(Boolean),facets=facetRowsHtml(o.dims,o.items,f,o.setFn,o.more,o.moreFn,o.max||4);
  const said=o.dims.filter(([d])=>f[d]).map(([d,,,lab])=>lab?lab(f[d]):f[d]).join(" · ");
  return`<div class="bk-sum bk-scope ${o.cls||""}" ${o.attr||""}><div class="bk-scope-h"><span class="bk-scope-l">${i18n("Показать")}</span><button type="button" data-fk="all" class="stchip ${on?"":"on"}" ${onEv("click",[o.clearFn])}><span class="stchip-lab">${i18n("все")}</span><span class="stchip-cnt">${o.total}</span></button>${facets?`<span class="sub bk-scope-or" data-fk="or">${i18n("или уточните")}:</span>`:""}</div>${facets}${on||o.q?`<div class="bk-scope-sum on" data-fk="sum">${i18n("Показано")} <b>${o.shown} ${i18n("из")} ${o.of}</b>${said?`: ${escHtml(said)}`:""}</div>`:""}</div>`;
}
function facetRowsHtml(dims,items,f,setFn,more,moreFn,max=6){
  return dims.map(([d,label,fn,lab])=>{
    const m=new Map();
    items.filter(x=>facetHit(dims,x,f,d)).forEach(x=>[].concat(fn(x)).forEach(v=>{if(v!=null&&v!=="")m.set(v,(m.get(v)||0)+1)}));
    const ent=[...m.entries()].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]),"ru",{numeric:true}));
    if(ent.length<2&&!f[d])return"";
    const shown=more.has(d)||ent.length<=max+1?ent:ent.filter(([k],i)=>i<max||f[d]===k);
    return`<div class="bk-sum-row bk-facet"><span class="bk-facet-l" data-fk="row:${d}">${i18n(label)}</span>${shown.map(([k,c])=>`<button type="button" data-fk="${d}:${escHtml(k)}" class="stchip bk-chip ${f[d]===k?"on":""}" ${onEv("click",[setFn,`${d}`,`${k}`])}><span class="stchip-lab">${escHtml(lab?lab(k):k)}</span><span class="stchip-cnt">${c}</span></button>`).join("")}${ent.length>shown.length?`<button type="button" class="lk dl-more" ${onEv("click",[moreFn,`${d}`])}>${i18n("ещё")} ${ent.length-shown.length}</button>`:""}</div>`;
  }).join("");
}
const DL_DIMS=[["kind","виды",x=>detKindLabel(x.d,x.cam)],["place","размещение",x=>x.d.builtin?"Встроенный":"Серверный",i18n],["srv","серверы",x=>x.cam||x.srv?serverNameOf(x.cam||x.srv):""],["model","модели",x=>modelOf(x.cam||{})],["state","состояние",x=>detStateWord(x.d)],["zone","зона",x=>detZoneText(x.d)]];
function detF(){return{...dl.f,kind:dl.kind||""}}
function detScope(){
  const n=find(sel)?.n,q=(listQ.dets||"").trim().toLowerCase();
  const inFolder=group()==="folder"&&handOf(n,"folder")?folderDeviceIds(n):null;
  return detRows().filter(x=>{
    if(!matchesStatus(x.d))return false;
    if(group()==="folder"&&handOf(n,"domain")&&nodeDomainId(x.d)!==n.id)return false;
    if(inFolder&&!inFolder.has(x.cam?.id))return false;
    if(!q)return true;
    return[locName(x.d),detKindLabel(x.d,x.cam),locName(x.cam||{name:""}),modelOf(x.cam||{})].join(" ").toLowerCase().includes(q);
  });
}
function detFound(scope){const f=detF();return scope.filter(x=>facetHit(DL_DIMS,x,f))}
function detFacetPaint(){const snap=bulkScopeSnap();aside();gear();bulkScopeFlip(snap)}
function detFacet(d,v){
  if(d==="kind")dl.kind=dl.kind===v?null:v;
  else if(dl.f[d]===v)delete dl.f[d];else dl.f[d]=v;
  detFacetPaint();
}
function detFacetClear(){dl.f={};dl.kind=null;detFacetPaint()}
function detFacetMore(d){dl.more.add(d);gear()}
// Вид выбран — колонка вида лишняя, а строки отличает камера: это список камер с таким детектором
function detCols(){return dl.kind?["cam","name","place","zone","state"]:["name","kind","cam","place","zone","state"]}
const DL_COL={name:["Имя","dl-c-nm"],kind:["Вид","dl-c-k"],cam:["Камера","dl-c-cam"],place:["Размещение","dl-c-pl"],zone:["Зона","dl-c-z"],state:["Состояние","dl-c-st"]};
const DL_SORT={name:x=>locName(x.d),kind:x=>detKindLabel(x.d,x.cam),cam:x=>locName(x.cam||{name:""}),place:x=>detPlaceText(x.d,x.cam),zone:x=>detZoneText(x.d),state:x=>detStateWord(x.d)};
function detSortKey(){return detCols().includes(dl.sort)?dl.sort:detCols()[0]}
function detSort(k){
  if(detSortKey()===k)dl.dir=-dl.dir;else dl.dir=1;
  dl.sort=k;gear();
}
function detSorted(rows){
  const fn=DL_SORT[detSortKey()],cmp=(a,b)=>a.localeCompare(b,"ru",{numeric:true});
  return rows.slice().sort((a,b)=>dl.dir*cmp(fn(a),fn(b))||cmp(locName(a.d),locName(b.d)));
}
// back — камера, с вкладки которой пришли: ссылка «назад» в карточке ведёт туда, а не в список
let detBackCam=null;
// «Добавить на сервер…» из меню строки: сначала выбираем сервер, чтобы мастер взял его
function detSrvAdd(id){if(sel!==id)pick(id);openW("detsrv")}
function detOpen(id,back){
  detBackCam=back||null;
  hwJumpFlash=true;pick(id);hwJumpFlash=false;
}
function detFromCam(id){detOpen(id,find(id)?.p?.id)}
// Камера в дереве стоит в каждой своей папке: строка без контекста не подсвечивается
function camTreeCtx(id){
  const own=treeFoldersOf(id),fd=own.find(x=>x.id===selFolder)||own[0];
  return group()==="folder"&&fd?"f:"+fd.id:null;
}
function detToCam(id){hwJumpFlash=true;pick(id,{tab:"det",ctx:camTreeCtx(id)});hwJumpFlash=false}
function detBackIsCam(cam){return slice!=="det"||detBackCam===cam?.id}
function detBack(){
  const cam=find(sel)?.p;
  if(cam&&detBackIsCam(cam))detToCam(cam.id);
  else{detBackCam=null;hwJumpFlash=true;detKindPick(dl.kind);hwJumpFlash=false}
}
function detBackHtml(cam){
  if(dz||!cam)return"";
  const text=detBackIsCam(cam)?`${i18n("Детекторы камеры")} «${escHtml(locName(cam))}»`:dl.kind?`${i18n("Детекторы")}: ${escHtml(dl.kind)}`:i18n("Все детекторы");
  return`<button type="button" class="lk dl-back" ${onEv("click",["detBack"])}>${lu("chevron-left",14)}${text}</button>`;
}
// В узкой колонке — одно состояние, самое важное
function detStateWord(d){
  const st=nodeStatus(d);
  return i18n(st.license?"Лицензия":st.off||d.enabled===false?"Выключен":st.nosignal?"Нет сигнала":"Работает");
}
function detStateHtml(d){return`<span class="bd ${detStateWord(d)===i18n("Работает")?"":"off"}">${detStateWord(d)}</span>`}
// Раскрытые детекторы списка: под строкой детектора — строки его поддетекторов
dl.subOpen=new Set();
function detSubToggle(id){
  // Строки проявляются только при раскрытии: список перерисовывается часто, и анимация не должна повторяться
  if(dl.subOpen.has(id))dl.subOpen.delete(id);else{dl.subOpen.add(id);dl.subJust=id;dwSubsEnsure(id).then(()=>{if(slice==="det"&&detListOn())gear()})}
  gear();setTimeout(()=>{if(dl.subJust===id)dl.subJust=null},400);
}
function detSubOpen(did,sid){hwJumpFlash=true;dwSubPick(did,sid);dw.subFlash=true;hwJumpFlash=false}
function detSubRowsHtml(d){
  const subs=dwSubUnits(d);
  if(!subs.length)return`<tr class="gtbl-r dl-r dl-sr"><td class="lan-chk"></td><td colspan="${detCols().length}"><span class="dl-sr-in sub">${i18n(d._more===false?"Поддетекторов нет":"Загрузка…")}</span></td></tr>`;
  return subs.map((n,i)=>{const s=dwSubLite(n),t=s.kind?i18n(DW_SUBN[s.kind]||s.kind):"";
    return`<tr class="gtbl-r dl-r dl-sr${dl.subJust===d.id?" dl-sr-new":""}${sel===d.id&&dw.subSel===s.id?" on":""}${s.on?"":" off"}" ${onEv("click",["detSubOpen",d.id,s.id])}>
    <td class="lan-chk"></td>
    ${detCols().map(c=>({
      name:`<td><span class="dl-nm dl-sr-in"><i class="dw-tdot" style="background:${DW_SUBC[i%DW_SUBC.length]}"></i><button type="button" class="lk dl-link" data-tip="${escHtml(s.name)}" ${onEv("click",onEv.stop,["detSubOpen",d.id,s.id])}>${escHtml(s.name)}</button></span></td>`,
      kind:`<td class="sub">${escHtml(t)}</td>`,
      state:`<td><span class="bd ${s.on?"":"off"}">${i18n(s.on?"Включён":"Выключен")}</span></td>`
    })[c]||`<td></td>`).join("")}</tr>`}).join("");
}
function detRowHtml(x){
  const{d,cam}=x,id=d.id,name=locName(d),on=tsOn(id),gone=pendingDelHas(id),noLine=detNeedsLine(d);
  const has=dwHasSubs(d),n=has?dwSubUnits(d).length:0,can=n>0||(has&&!!d._more),op=can&&dl.subOpen.has(id);
  const tw=can?`<button type="button" class="dl-tw" aria-expanded="${op}" aria-label="${i18n(op?"Скрыть поддетекторы":"Показать поддетекторы")}" data-tip="${i18n(op?"Скрыть поддетекторы":"Показать поддетекторы")}" ${onEv("click",onEv.stop,["detSubToggle",`${id}`])}>${op?TW_OPEN:TW_SHUT}</button>`:`<span class="dl-tw"></span>`;
  const badge=n?`<span class="dw-tsub" data-tip="${n} ${i18n(plural(n,"поддетектор|поддетектора|поддетекторов"))}">${lu("list-tree",12)}${n}</span>`:"";
  return`<tr class="gtbl-r dl-r ${on?"on ts-on":""} ${d.enabled===false?"off":""}" ${onEv("click",["detOpen",`${id}`])}>
    <td class="lan-chk">${tsChk(id,name)}</td>
    ${detCols().map(c=>({
      name:`<td><span class="dl-nm">${tw}${ic("det")}<button type="button" class="lk dl-link" data-tip="${escHtml(name)}" ${onEv("click",onEv.stop,["detOpen",`${id}`])}>${escHtml(name)}</button>${badge}</span></td>`,
      kind:`<td>${escHtml(detKindLabel(d,cam))}</td>`,
      cam:`<td>${x.srv?`<span class="dl-nm">${ic("server")}<span class="dl-link">${escHtml(locName(x.srv))}</span></span>`:cam?`<span class="dl-nm">${dl.kind?ic("camera"):""}<button type="button" class="lk dl-link" data-tip="${escHtml(locName(cam))}" ${onEv("click",onEv.stop,["detOpen",`${id}`])}>${escHtml(locName(cam))}</button></span>`:`<span class="fl-none">—</span>`}</td>`,
      place:`<td data-tip="${escHtml(d.builtin?modelOf(cam||{}):detPlaceText(d,cam))}"><span class="dl-nm">${ic(d.builtin?"camera":"server")}<span class="dl-link">${escHtml(detPlaceText(d,cam))}</span></span></td>`,
      zone:`<td>${noLine?`<span class="dl-warn">${lu("triangle-alert",12)} ${i18n("Нет линии")}</span>`:escHtml(detZoneText(d))}</td>`,
      state:`<td>${gone?`<span class="bd off">${i18n("удаляется")}</span>`:detStateHtml(d)}</td>`
    })[c]).join("")}
  </tr>${op?detSubRowsHtml(d):""}`;
}
function detListHtml(){
  // Внешний распознаватель и мультикамерный трекер заводят у сервера: отдельная кнопка рядом с детекторами (F63)
  const addSrv=WIZ.detsrv&&handOf(find(sel)?.n,"server")?`<button type="button" class="btn" ${onEv("click",["openW","detsrv"])}>${lu("plus")}${i18n("Добавить на сервер")}</button>`:"";
  const add=addSrv+`<button type="button" class="btn pri" ${onEv("click",["detCreateOpen"])}>${lu("plus")}${i18n(dc||dcPeek()?"Продолжить создание":"Добавить детекторы")}</button>`;
  const head=mainHd(bulkPeekCrumbHtml(),`${i18n("Детекторы")}${dl.kind?`<span class="dl-ti-k"> · ${escHtml(dl.kind)}</span>`:""}`,"","",add);
  if(detLoadState<2)return head+`<div class="sc sub">${i18n("Загрузка…")}</div>`;
  const scope=detScope(),found=detFound(scope),f=detF(),on=Object.values(f).some(Boolean);
  if(!detRows().length)return head+`<div class="sc"><div class="fl-empty"><div class="fl-empty-ic">${ic("det")}</div><p>${i18n("Детекторов пока нет. Добавить их сразу на нужные камеры.")}</p><div class="fl-empty-act">${add}</div></div></div>`;
  const facets=facetRowsHtml(DL_DIMS,scope,f,"detFacet",dl.more,"detFacetMore");
  const said=DL_DIMS.filter(([d])=>f[d]).map(([d,,,lab])=>lab?lab(f[d]):f[d]).join(" · ");
  const sorted=detSorted(found),body=sorted.map(detRowHtml).join(""),rowIds=sorted.map(x=>x.d.id),chkHead=tsHead("dets",rowIds,rowIds);
  requestAnimationFrame(()=>{
    const b=document.querySelector('.ph-choice[data-slice="det"]');if(b)sliceCntPaint(b);
  });
  return head+`<div class="sc"><div class="dl-tools">${listSearchHtml("dets","Имя, вид, камера или модель…","list")}</div>
    <div class="bk-sum bk-scope"><div class="bk-scope-h"><span class="bk-scope-l">${i18n("Показать")}</span><button type="button" data-fk="all" class="stchip ${on?"":"on"}" ${onEv("click",["detFacetClear"])}><span class="stchip-lab">${i18n("все")}</span><span class="stchip-cnt">${scope.length}</span></button>${facets?`<span class="sub bk-scope-or" data-fk="or">${i18n("или уточните")}:</span>`:""}</div>${facets}${on?`<div class="bk-scope-sum on" data-fk="sum">${i18n("Показано")} <b>${found.length} ${i18n("из")} ${scope.length}</b>: ${escHtml(said)}</div>`:""}</div>
    ${tsBanner("dets")}
    <div class="gtbl gtbl-cams-wrap"><table class="gtbl-cams dl-tbl"><thead><tr class="gtbl-h"><th class="dl-c-chk lan-chk">${chkHead}</th>${detCols().map(c=>{const on=detSortKey()===c,[l,cl]=DL_COL[c];return`<th class="lan-th ${cl||""} ${on?"on":""}" aria-sort="${on?(dl.dir>0?"ascending":"descending"):"none"}" ${onEv("click",["detSort",`${c}`])}><span class="gtbl-th-txt">${i18n(l)}${on?lu(dl.dir>0?"arrow-up":"arrow-down",12):""}</span></th>`}).join("")}</tr></thead>
    <tbody>${body||`<tr><td class="empty" colspan="${detCols().length+1}">${i18n("Ничего не найдено")}</td></tr>`}</tbody></table></div></div>`;
}
// Дерево среза: виды детекторов, под ними детекторы. Камера подписана рядом с именем
function detKindIds(k){
  const q=qval();
  return detRows().filter(x=>!x.srv&&matchesStatus(x.d)&&detSliceHit(x.d,x.cam,q)&&(!k||detKindLabel(x.d,x.cam)===k)&&!blockedId(x.d.id)).map(x=>x.d.id);
}
// Галочка вида — как галочка папки: отмечает всё, что под ней.
function detKindChk(k){
  const ids=detKindIds(k);if(!ids.length){toast("Здесь нечего отметить");return}
  if(!selMode){treeSel.clear();treeAnchor=null}
  selMode=true;
  const all=ids.every(id=>treeSel.has(id));
  ids.forEach(id=>{if(all)treeSel.delete(id);else treeSel.add(id,null)});
  if(k&&!all)open.add("detk:"+k);
  treeAnchor=ids[0];
  afterSelChange(all?null:ids[0]);
}
function detKindPick(k){
  dl.kind=k;bulkPeek=bulkActive();
  const d=scopedDomains()[0];
  if(d&&!handOf(find(sel)?.n,"domain"))pick(d.id);else paint();
}
function treeDetKinds(){
  // Детекторы, которые принёс поиск, без отбора не показываем: виды строятся по кэшу, а не обходом дерева (treeHidQUp)
  const q=qval(),rows=detRows().filter(x=>matchesStatus(x.d)&&detSliceHit(x.d,x.cam,q)&&!treeHidQUp(x.d));
  if(!rows.length&&hasActiveFilters())return"";
  const by=new Map();
  rows.forEach(x=>{const k=detKindLabel(x.d,x.cam);if(!by.has(k))by.set(k,[]);by.get(k).push(x)});
  const onAll=detListOn()&&!dl.kind;
  const all=`<div class="n srv ${onAll?"on":""}" style="--l:0" data-detk="*"><span class="tw"></span>${ic("det")}<span class="nm">${i18n("Все детекторы")}</span>${treeTail({cnt:treeCntHtml(rows.length),rowAct:" "})}</div>`;
  return all+[...by.entries()].sort((a,b)=>a[0].localeCompare(b[0],"ru")).map(([k,list])=>{
    const key="detk:"+k,hasSel=list.some(x=>x.d.id===sel),op=open.has(key)||hasSel||!!q;
    // Камера — главное в строке. Имя детектора нужно, только когда камера повторяется под этим видом
    const camN=new Map();list.forEach(x=>camN.set(x.cam?.id,(camN.get(x.cam?.id)||0)+1));
    const cmp=(a,b)=>a.localeCompare(b,"ru",{numeric:true});
    // Поддетекторы — под детектором: метка числа, раскрытие и «+», как в дереве «Оборудование» (dwTreeDet)
    const kids=op?list.sort((a,b)=>cmp(locName(a.cam||{name:""}),locName(b.cam||{name:""}))||cmp(locName(a.d),locName(b.d))).map(({d,cam,srv:sv})=>{
      // Объект сервера: сервер вместо камеры, поддетекторов нет
      if(sv)return`<div class="n ${rowOn(d.id)}" style="--l:1"${treeRowPick(d.id)} data-tip="${escHtml(locName(sv))} · ${escHtml(locName(d))}"><span class="tw"></span>${ic("server")}<span class="nm">${hlText(locName(d),q)}<span class="dl-nm-cam"> · ${hlText(locName(sv),q)}</span></span>${treeTail({status:treeStatusSlot(d),rowAct:" "})}</div>`;
      const t=dwTreeDet(d);
      return`<div class="n ${rowOn(d.id)}" style="--l:1"${treeRowPick(d.id)}${treeExpandMeta(t.ok,"node",t.sp)} data-tip="${escHtml(locName(cam||{name:""}))} · ${escHtml(locName(d))}">${treeChevron(t.ok,"node",t.sp,t.op)}${ic("camera")}<span class="nm">${cam?hlText(locName(cam),q):hlText(locName(d),q)}${cam&&camN.get(cam.id)>1?`<span class="dl-nm-cam"> · ${hlText(locName(d),q)}</span>`:""}</span>${t.badge}${treeTail({tags:t.plus,status:treeStatusSlot(d),rowAct:" "})}</div>${t.op?t.kids(2):""}`}).join(""):"";
    return`<div class="n srv ${detListOn()&&dl.kind===k?"on":""}" style="--l:0" data-detk="${escHtml(k)}" data-tid="${escHtml(key)}">${treeChevron(key,"node",true,op)}<span class="nm">${hlText(k,q)}</span>${treeTail({cnt:treeCntHtml(list.length),rowAct:" "})}</div>${kids}`;
  }).join("");
}
