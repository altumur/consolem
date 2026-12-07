// node proto-138/i18n/extract.js "$PWD" — русские строки кода и разметки index.html, которых нет в словарях. Пишет todo.json (не в git)
const fs=require("fs"),path=require("path");
const repo=process.argv[2],dir=__dirname;
global.window={I18N_EN:{}};require(path.join(repo,"assets/i18n-en.js"));
const src=fs.readFileSync(path.join(repo,"assets/i18n-en-138.js"),"utf8");
const known=Object.assign({},window.I18N_EN,JSON.parse(src.match(/const D=(\{[\s\S]*?\n\});/)[1]));
for(const f of ["code.json","code-extra.json"])Object.assign(known,JSON.parse(fs.readFileSync(path.join(dir,f))));
for(const k of JSON.parse(fs.readFileSync(path.join(dir,"code-drop.json"))))known[k]="";
const cyr=/[А-Яа-яЁё]/;
const files=[...fs.readdirSync(path.join(repo,"js")).map(f=>"js/"+f),...fs.readdirSync(path.join(repo,"cards")).map(f=>"cards/"+f),
 "api/server.js","api/profiles.js","api/rule-engine.js","api/units.js","api/kinds.js","api/contract.js","api/client.js"].filter(f=>f.endsWith(".js"));
// лексер: строки "…", '…', `…` с ${…} (вложенность), комментарии пропускаем
function lits(s){const out=[];let i=0;const n=s.length;
 function tpl(){let parts=[""],j=i+1;for(;j<n;j++){const c=s[j];if(c==="\\"){parts[parts.length-1]+=s[j]+s[j+1];j++;continue}
   if(c==="`")break;if(c==="$"&&s[j+1]==="{"){let d=1,k=j+2;for(;k<n&&d;k++){const ch=s[k];if(ch==="{")d++;else if(ch==="}")d--;else if(ch==="`"){i=k;out.push(tpl());k=i}else if(ch==='"'||ch==="'"){const q=ch;k++;while(k<n&&s[k]!==q){if(s[k]==="\\")k++;k++}}}
     parts.push("");j=k-1;parts[parts.length-1]="";parts.push("\u0000VAR\u0000");parts.push("");continue}
   parts[parts.length-1]+=c}
  i=j;return parts.join("")}
 for(;i<n;i++){const c=s[i];
  if(c==="/"&&s[i+1]==="/"){while(i<n&&s[i]!=="\n")i++;continue}
  if(c==="/"&&s[i+1]==="*"){i=s.indexOf("*/",i+2);if(i<0)break;i++;continue}
  if(c==='"'||c==="'"){let j=i+1,t="";while(j<n&&s[j]!==c&&s[j]!=="\n"){if(s[j]==="\\"){t+=s[j]+s[j+1];j+=2;continue}t+=s[j++]}i=j;out.push(t);continue}
  if(c==="`"){out.push(tpl());continue}}
 return out}
const segs=new Map();
const extra=src=>{const s2=src.replace(/^\s*\/\/.*$/gm,"");const r=[];for(const re of [/"((?:[^"\\\n]|\\.)*)"/g,/'((?:[^'\\\n]|\\.)*)'/g]){let x;while(x=re.exec(s2))r.push(x[1])}{let x;const re=/\b(?:i18n|toast|card|lbl|tip)\(\s*(["'])((?:(?!\1)[^\\\n]|\\.)*)\1/g;while(x=re.exec(s2))r.push(x[2])}
 {let x;const re=/`([^`]*)`/g;while(x=re.exec(s2))r.push(x[1].replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g,"\u0000VAR\u0000"))}return r};
for(const f of files){const src=fs.readFileSync(path.join(repo,f),"utf8");for(let t of [...lits(src),...extra(src)]){
  t=t.replace(/\\(.)/g,(m,c)=>c==="n"?"\n":c);
  const attrs=[];t.replace(/\s(?:title|placeholder|aria-label|data-tip|alt)=(?:\\?"([^"]*?)\\?"|'([^']*)')/g,(m,a,b)=>{attrs.push(a??b);return m});
  for(let seg of [...t.split(/<[^>]*>/),...attrs]){seg=seg.replace(/\u0000VAR\u0000/g,"{$}").trim();
   if(!cyr.test(seg)||known[seg]!==undefined)continue;
   if(/^[{$}\s\W\d]*$/.test(seg.replace(/[А-Яа-яЁё]/g,"")) && seg.length<2)continue;
   segs.set(seg,(segs.get(seg)||0)+1)}}}
{const h=fs.readFileSync(path.join(repo,"index.html"),"utf8").replace(/<script[\s\S]*?<\/script>/g,"");
 const add=t=>{t=t.replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').trim();if(cyr.test(t)&&known[t]===undefined)segs.set(t,1)};
 let x;const re1=/>([^<>]+)</g;while(x=re1.exec(h))add(x[1]);const re2=/\s(?:title|placeholder|aria-label|data-tip|data-i18n(?:-[a-z]+)?)="([^"]*)"/g;while(x=re2.exec(h))add(x[1]);}
const code=/function |=>|\)\{|;\n|const |let |\breturn\b|\}\)|\$\{|document\.|\.map\(|\.forEach\(|\b[a-zA-Z_]+\([^)]*\)[;,]/;
const list=[...segs.keys()].filter(s=>s.length<=600&&!code.test(s)); // остальное — куски кода, а не текст
fs.writeFileSync(path.join(dir,"todo.json"),JSON.stringify(list,null,1));
// демо-данные: строки api/fixtures/demo.json, которых нет в D
const Dk=JSON.parse(src.match(/const D=(\{[\s\S]*?\n\});/)[1]),SK=new Set(["key","$comment","examples"]),dd=new Set();
(function w(x,k){if(Array.isArray(x))x.forEach(v=>w(v,k));else if(x&&typeof x==="object")for(const[kk,v]of Object.entries(x)){if(!SK.has(kk))w(v,kk)}else if(typeof x==="string"&&cyr.test(x)&&Dk[x]===undefined)dd.add(x)})(JSON.parse(fs.readFileSync(path.join(repo,"api/fixtures/demo.json"),"utf8")),"");
fs.writeFileSync(path.join(dir,"todo-data.json"),JSON.stringify([...dd],null,1));console.log("data strings",dd.size);
console.log("segments",list.length,"chars",list.join("").length,"with vars",list.filter(s=>s.includes("{$}")).length);
