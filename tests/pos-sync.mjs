// Run only on an isolated QA branch seeded from shared_backend_smoke.sql.
// Two public clients, one crew session and two independent cashier sessions.
import assert from 'node:assert/strict'
import {createClient} from '@supabase/supabase-js'
const {ref,key,password}=JSON.parse(await new Promise(resolve=>{
 let input=''; process.stdin.on('data',b=>input+=b).on('end',()=>resolve(input))
}))
assert.match(ref,/^[a-z0-9]{20}$/)
assert.notEqual(ref,'uqwmmlsjhuhgdqbyrkux')
const outlet='30000000-0000-4000-8000-000000000001'
const client=()=>createClient('https://'+ref+'.supabase.co',key,{auth:{persistSession:false,autoRefreshToken:false}})
const ok=({data,error})=>{if(error)throw Error(error.code+' '+error.message);return data}
async function staff(role){
 const c=client()
 ok(await c.auth.signInWithPassword({email:role+'@example.invalid',password}))
 return c
}
const [crew,a,b]=await Promise.all(['crew','cashier','cashier'].map(staff))
const x=client(),y=client()
const action=(c,p_action,p_data)=>c.rpc('bm_register_action',{p_outlet:outlet,p_action,p_data})
const bill=c=>c.from('orders').select('id,total,bm_receipts!left(order_id)').eq('outlet_id',outlet).eq('status','siap').is('bm_receipts',null)
const race=async tasks=>{
 const results=await Promise.all(tasks)
 assert.equal(results.filter(r=>!r.error).length,1,JSON.stringify(results.map(r=>r.error?.code)))
 return ok(results.find(r=>!r.error))
}
let events=new Set()
const channel=crew.channel('qa-orders').on('postgres_changes',{event:'INSERT',schema:'public',table:'orders',filter:'outlet_id=eq.'+outlet},e=>events.add(e.new.id))
try{
 await new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('Realtime timeout')),15000)
 channel.subscribe(s=>{if(s==='SUBSCRIBED'){clearTimeout(timer);resolve()}})
 })
 assert.ok((await action(crew,'open',{tender:100})).error)
 const shift=await race([a,b].map(c=>action(c,'open',{tender:100})))
 const submit=(c,p_key)=>c.rpc('bm_submit',{p_code:'QA123',p_source:'pelanggan',p_note:null,p_key,p_items:[{item_id:'50000000-0000-4000-8000-000000000001',quantity:2,options:[]}]})
 const idempotency=crypto.randomUUID()
 const [first,retry,second]=(await Promise.all([submit(x,idempotency),submit(x,idempotency),submit(y,crypto.randomUUID())])).map(ok)
 assert.equal(first.id,retry.id);assert.notEqual(first.id,second.id)
 for(let i=0;i<40&&events.size<2;i++)await new Promise(r=>setTimeout(r,200))
 assert.ok(events.has(first.id)&&events.has(second.id),'Realtime delivery')
 console.log('PASS crew Realtime, two orders, duplicate retry, role and shift conflict')
 for(const {id,total} of [first,second]){
 assert.equal(total,20)
 const done=()=>crew.from('orders').update({status:'siap',done_at:new Date().toISOString()}).eq('id',id).eq('status','baru').select('id').single()
 await race([done(),done()])
 assert.equal(ok(await x.rpc('order_status',{p_order:id,p_code:'QA123'})),'siap')
 for(const pos of [a,b])assert.ok(ok(await bill(pos)).some(row=>row.id===id))
 const cash=id===first.id
 await race([a,b].map(c=>action(c,'pay',{shift,id,method:cash?'cash':'qr',tender:cash?50:18,amount:20,discount:2,verified:'on'})))
 for(const pos of [a,b])assert.ok(!ok(await bill(pos)).some(row=>row.id===id))
 }
 console.log('PASS customer status, crew conflict, both POS, single payment per bill')
 ok(await action(b,'void',{shift,id:second.id,verified:'on',note:'QA'}))
 assert.ok((await action(a,'close',{shift,sales:2,voids:0,tender:118})).error)
 ok(await action(a,'close',{shift,sales:1,voids:1,tender:118}))
 const row=ok(await b.from('bm_shift_report').select('*').eq('id',shift).single())
 assert.deepEqual([row.cash,row.qr,row.sales,row.voids,row.counted],[18,0,1,1,118])
 assert.ok(row.closed_at)
 console.log('PASS QR void, stale close blocked, cash 118, shift closed')
}finally{await crew.removeChannel(channel);for(const c of [crew,a,b])await c.auth.signOut({scope:'local'})}
