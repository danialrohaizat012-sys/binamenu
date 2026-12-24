const fs=require('fs'),ts=require('typescript'),react=require('react'),{renderToStaticMarkup}=require('react-dom/server'),assert=require('assert')
function mod(f){
const file='app/hq/'+f
const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText
const ex={}
new Function('exports','require',js)(ex,require)
return ex
}
const {seed,tabs}=mod('state.ts'),data=seed('2026-12-24')
for(const tab in tabs){
const C=mod((tab==='analytics'?'Analytics':['nfc','support','team'].includes(tab)?'Service':'Commercial')+'.tsx').default
const html=renderToStaticMarkup(react.createElement(C,{tab,data,act:()=>{}}))
assert(html.length>150&&!/NaN|undefined|Invalid Date/.test(html),tab)
console.log(tab,html.length)
}
