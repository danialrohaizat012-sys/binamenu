import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
const {seed,change,roles}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync('app/hq/state.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'))
let d=seed('2026-12-24')
const act=(a,p,user='A1')=>{d=change(d,user,a,p)}
assert.equal(d.customers.filter(c=>c.status==='active').reduce((n,c)=>n+c.monthly,0),819)
act('stock',{qty:2})
assert.throws(()=>act('shipNew',{customer:'C101',qty:171}))
act('shipNew',{customer:'C101',qty:30},'A3')
let id=d.shipments[0].id
assert.throws(()=>act('ship',{id,status:'delivered'}))
act('ship',{id,tracking:'HQ01',status:'sent'})
act('ship',{id,status:'delivered'})
assert.equal(d.stock,140)
act('ticketNew',{customer:'C102',priority:'high',title:'Semak kad'})
id=d.tickets[0].id
for(const status of ['working','closed','open'])act('ticket',{id,status})
act('request',{customer:'C101',kind:'Renew',note:'Uji'},'A2')
assert.throws(()=>act('review',{id:d.requests[0].id,status:'Disemak'},'A2'))
act('review',{id:d.requests[0].id,status:'Disemak'})
assert.throws(()=>act('staff',{id:'A1',role:'support',active:false}))
act('staff',{id:'A3',role:'support',active:false})
assert.throws(()=>act('stock',{qty:1},'A3'))
assert.throws(()=>act('stock',{qty:1},'A2'))
assert.equal(d.logs.length,12)
assert.equal(roles.admin.length,8)
console.log('PASS',d.logs.length-1,'actions')
