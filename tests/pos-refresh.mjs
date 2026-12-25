import ts from 'typescript'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const src=readFileSync('app/admin/(dashboard)/pos/Register.tsx','utf8')
const {outputText}=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}})
const win=new EventTarget(),doc=new EventTarget(),net={onLine:true}
let cleanup,tick,calls=0
doc.visibilityState='visible'
win.setInterval=(f,ms)=>{assert.equal(ms,8000);tick=f;return 1}
win.clearInterval=()=>{tick=null}
const mock={useRouter:()=>({refresh:()=>calls++}),useEffect:f=>{cleanup=f()},useState:x=>[x,()=>{}],useTransition:()=>[false,f=>f()],jsx:()=>null,jsxs:()=>null}
const mod={}
new Function('exports','require','window','document','navigator',outputText)(mod,()=>mock,win,doc,net)
mod.default({name:'QA',shifts:[],bills:[],receipts:[],today:[]})
tick();assert.equal(calls,1)
doc.visibilityState='hidden';tick();assert.equal(calls,1)
doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));assert.equal(calls,2)
net.onLine=false;tick();assert.equal(calls,2)
net.onLine=true;win.dispatchEvent(new Event('online'));assert.equal(calls,3)
cleanup();assert.equal(tick,null);win.dispatchEvent(new Event('online'));assert.equal(calls,3)
console.log('PASS POS refresh timer, hidden, offline, reconnect and cleanup')
