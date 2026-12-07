Object.assign(window.I18N_EN,D);
// KEEP — значения, которые код ищет по русскому тексту (шаблоны правил: расписание «Ночь», роли, монитор): в данных
// остаются русскими, на экране их переводит наблюдатель. Ключи relays (кластеры по имени) переводятся вместе с именами серверов
const SKIP=new Set(["key","$comment","examples"]),seen=new WeakSet(),has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),
  tr=v=>has(D,v)&&!KEEP.has(v)?D[v]:v;
function walk(o){
  if(!o||typeof o!=="object"||seen.has(o))return;seen.add(o);
  if(Array.isArray(o)){for(let i=0;i<o.length;i++){const v=o[i];if(typeof v==="string")o[i]=tr(v);else walk(v)}return}
  for(const k of Object.keys(o)){const v=o[k];if(typeof v==="string"){if(!SKIP.has(k))o[k]=tr(v)}else if(!SKIP.has(k))walk(v)}
}
const fx=window.CONSOLEM_FIXTURES;if(fx)for(const n of Object.keys(fx)){const f=fx[n];walk(f);
  for(const dom of Object.values(f?.relays||{}))if(dom&&typeof dom==="object")for(const k of Object.keys(dom)){const t=tr(k);if(t!==k&&!has(dom,t)){dom[t]=dom[k];delete dom[k]}}}
// Строки кода, которые интерфейс не пропускает через i18n(): точные — в словарь; с {$} (значение во время работы) — образцы;
// формы числа «день|дня|дней» — по одной форме. На странице их переводит наблюдатель за текстом и подписями
const EX=window.I18N_EN,PAT=[],W={},cyr=/[А-Яа-яЁё]/,esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
for(const k of Object.keys(C)){const v=C[k];
  if(k.includes("{$}")){PAT.push([new RegExp("^"+k.split("{$}").map(esc).join("(.+?)")+"$","s"),v.split("{$}")]);continue}
  if(EX[k]===undefined)EX[k]=v;
  if(k.includes("|")){const a=k.split("|"),b=v.split("|");if(a.length===b.length)a.forEach((x,i)=>{x=x.trim();if(x&&cyr.test(x)){if(EX[x]===undefined)EX[x]=b[i].trim();if(!/\s/.test(x)&&!has(W,x))W[x]=b[i].trim()}})}}
EX["пт"]="Fri";W["пт"]="Fri";["пн:Mon","вт:Tue","ср:Wed","чт:Thu","сб:Sat","вс:Sun"].forEach(x=>{const[a,b]=x.split(":");W[a]=b});
PAT.sort((a,b)=>b[0].source.length-a[0].source.length);
const ru=x=>cyr.test(x.replace(/\{[^{}]*\}/g,"")),CACHE=new Map();
const SEPS=[/( · | → |: |; | — | – )/,/(, |\(|\)|«|»|“|”|")/];
function trS(s,depth){const t=s.trim();if(!t||!ru(t))return s;
  if(depth===0&&CACHE.has(s))return CACHE.get(s);const out=trS0(s,t,depth);if(depth===0){if(CACHE.size>20000)CACHE.clear();CACHE.set(s,out)}return out}
function trS0(s,t,depth){
  if(t.includes("\n")&&depth<3)return s.split("\n").map(x=>trS(x,depth+1)).join("\n");let r=has(EX,t)?EX[t]:undefined;
  if(r===undefined&&depth<3)for(const[re,parts]of PAT){const m=re.exec(t);if(m){let x=parts[0];for(let i=1;i<parts.length;i++)x+=trS(m[i],depth+1)+parts[i];if(!ru(x)){r=x;break}}}
  if(r===undefined&&depth<3){const m=/^([^0-9A-Za-zА-Яа-яЁё«"({]+)(.+)$/s.exec(t);if(m){const x=trS(m[2],depth+1);if(x!==m[2])r=m[1]+x}}
  if(r===undefined&&depth<3)for(const sep of SEPS){const parts=t.split(sep);if(parts.length<2)continue;
    const j=parts.map((p,i)=>i%2?p:trS(p,depth+1)).join("");if(!ru(j)){r=j;break}}
  if(r===undefined&&cyr.test(t)){const w=t.split(/(\{[^{}]*\})/).map((p,i)=>i%2?p:p.replace(/[А-Яа-яЁё]+/g,x=>has(W,x)?W[x]:x)).join("");if(!ru(w))r=w}
  if(r===undefined)return s;const i=s.indexOf(t);return s.slice(0,i)+r+s.slice(i+t.length)}
const ATTRS=["title","placeholder","aria-label","data-tip","alt"],SKIPT=new Set(["SCRIPT","STYLE","TEXTAREA"]);
function trText(n){const p=n.parentNode;if(!p||SKIPT.has(p.nodeName)||p.isContentEditable)return;const v=n.nodeValue;if(!ru(v))return;const r=trS(v,0);if(r!==v)n.nodeValue=r}
function trAttrs(el){for(const a of ATTRS){const v=el.getAttribute(a);if(v&&cyr.test(v)){const r=trS(v,0);if(r!==v)el.setAttribute(a,r)}}}
// Поле ввода: только значение по умолчанию из кода (имя правила из шаблона, тема письма) — несколько слов, поле не в фокусе;
// текст, который человек набирает (поиск, фильтр), не трогать
const TYPED=new Set();document.addEventListener("input",e=>{const v=e.target?.value;if(typeof v==="string"&&v){if(TYPED.size>500)TYPED.clear();TYPED.add(v.trim())}},true);
function trInput(el){const v=el.value;if(v&&!TYPED.has(v.trim())&&el.nodeName==="INPUT"&&(!el.type||el.type==="text")&&v&&/\s/.test(v.trim())&&ru(v)&&el!==document.activeElement&&!el.matches("[type=search],[role=searchbox],[autocomplete=off]")){const r=trS(v,0);if(r!==v&&!ru(r)){el.value=r;el.setAttribute("value",r)}}}
function trTree(root){if(root.nodeType===3)return trText(root);if(root.nodeType!==1||SKIPT.has(root.nodeName))return;trAttrs(root);
  const w=document.createTreeWalker(root,5);let n;while(n=w.nextNode()){if(n.nodeType===3)trText(n);else{trAttrs(n);trInput(n)}}if(root.nodeName==="INPUT")trInput(root)}
new MutationObserver(ms=>{for(const m of ms){if(m.type==="childList")m.addedNodes.forEach(trTree);else if(m.type==="characterData")trText(m.target);else trAttrs(m.target)}})
  .observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>trTree(document.documentElement));else trTree(document.documentElement);
