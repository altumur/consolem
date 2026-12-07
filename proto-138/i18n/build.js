// node proto-138/i18n/build.js "$PWD" — собирает assets/i18n-en-138.js: D — данные (pre.json, data.json, out*.json, extra.json),
// C — строки кода (code.json, cout*.json, code-extra.json, минус code-drop.json) и runtime.js
const fs=require("fs"),path=require("path");
const repo=process.argv[2],dir=__dirname;
const rd=f=>JSON.parse(fs.readFileSync(path.join(dir,f)));
const ls=re=>fs.readdirSync(dir).filter(f=>re.test(f)).sort();
const cyr=/[А-Яа-яЁё]/,ru=v=>typeof v!=="string"||cyr.test(v.replace(/\{[^{}]*\}/g,""));
const D=Object.assign({},rd("pre.json"));Object.assign(D,rd("data.json"));for(const f of ls(/^out\d+\.json$/))Object.assign(D,rd(f));
if(fs.existsSync(path.join(dir,"extra.json")))Object.assign(D,rd("extra.json"));
const C=Object.assign({},rd("code.json"));for(const f of ls(/^cout\d+\.json$/))Object.assign(C,rd(f));
if(fs.existsSync(path.join(dir,"code-extra.json")))Object.assign(C,rd("code-extra.json"));
if(fs.existsSync(path.join(dir,"code-drop.json")))for(const k of rd("code-drop.json"))delete C[k];
for(const[k,v]of Object.entries(D))if(ru(v)){console.error("Cyrillic in data value:",k,v);process.exit(1)}
let dropped=0;
for(const[k,v]of Object.entries(C)){const n=s=>(s.match(/\{\$\}/g)||[]).length;
  if(ru(v)||n(k)!==n(v)){console.error("drop code entry:",JSON.stringify(k).slice(0,80),"→",JSON.stringify(v).slice(0,80));delete C[k];dropped++}}
const KEEP=fs.existsSync(path.join(dir,"keep.json"))?rd("keep.json"):[];
for(const k of Object.keys(C))if(/\n\s*\/\/|^\s*\}\s*\n/.test(k))delete C[k]; // куски кода, а не текст
const obj=o=>"{\n"+Object.keys(o).sort().map(k=>JSON.stringify(k)+":"+JSON.stringify(o[k])).join(",\n")+"\n}";
const out=`// Английский прототипа 138 (только английский). Подключён после api/fixture.js. Собран из словарей перевода:
// D — демо-данные: переводит строки наборов window.CONSOLEM_FIXTURES до пуска сервера (ключи свойств, key, $comment, examples
// не трогает) и пополняет window.I18N_EN; C — строки кода, которые интерфейс не пропускает через i18n(): их переводит
// наблюдатель за страницей. {…} в строках — переменные шаблона правил, {$} — значение во время работы.
(function(){
const D=${obj(D)};
const C=${obj(C)};
const KEEP=new Set(${JSON.stringify(KEEP)});
${fs.readFileSync(path.join(dir,"runtime.js"),"utf8")}})();
`;
fs.writeFileSync(path.join(repo,"assets/i18n-en-138.js"),out);
console.log("data",Object.keys(D).length,"code",Object.keys(C).length,"dropped",dropped);
