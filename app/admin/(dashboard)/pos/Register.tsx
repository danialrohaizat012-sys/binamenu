"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
type Bill={id:string;number:number;table_label:string;total:number;order_items:{name:string;quantity:number;line_total:number}[]};
type Receipt={order_id:string;method:string;tender:number;amount:number;paid_at:string;orders:Pick<Bill,"number"|"table_label"|"order_items">};
const rm=(x:number)=>"RM"+Number(x).toFixed(2);
export default function Register({name,bills,receipts,collect,status}:{name:string;bills:Bill[];receipts:Receipt[];status?:string;collect:(f:FormData)=>Promise<void>}){
 const [id,set]=useState(""),[query,find]=useState(""),[cash,type]=useState(""),[qr,toggle]=useState(false),[receipt,show]=useState("");
 const router=useRouter();
 const list=bills.filter(b=>(b.table_label+" #"+b.number).toLowerCase().includes(query.trim().toLowerCase()));
 const b=list.find(x=>x.id===id),r=receipts.find(x=>x.order_id===receipt);
 const change=b?Math.round(+cash*100)-Math.round(b.total*100):0;
 const btn="rounded-xl border p-3 min-h-12 text-left";
 return <section className="space-y-5">
 <style>{'@media print{body *{visibility:hidden}#slip,#slip *{visibility:visible}#slip{position:absolute;inset:0;width:72mm}}'}</style>
 <div className="flex justify-between"><h1 className="font-bold text-2xl">Kaunter · {name}</h1><button className={btn} onClick={()=>router.refresh()}>Muat semula</button></div>
 {status&&<p role="status">{status==="ok"?"Bayaran direkod. Semak resit di bawah.":status==="demo"?"Pratonton sahaja. Tiada bayaran direkod.":"Semak resit sebelum cuba lagi. Bil mungkin sudah dibayar."}</p>}
 <div className="bg-emerald-950 rounded-2xl p-5 text-white">Hari ini · MYT {receipts.length>500?"· 501 resit terkini":""}<div className="flex flex-wrap gap-6">{["cash","qr"].map(m=><strong key={m}>{m==="cash"?"Tunai":"QR manual"} · {rm(receipts.reduce((s,x)=>s+(x.method===m?Number(x.amount):0),0))}</strong>)}</div></div>
 <div className="grid md:grid-cols-2 gap-5"><div className="grid content-start gap-2">
 <h2>Siap untuk dibayar · {bills.length}{bills.length===100?"+":""}</h2>
 <input aria-label="Cari bil" className={btn} placeholder="Meja atau nombor pesanan" value={query} onChange={e=>find(e.target.value)}/>
 {!list.length&&<p>{query?"Tiada padanan":"Tiada bil siap yang belum dibayar."}</p>}
 {list.map(x=><button key={x.id} aria-pressed={id===x.id} className={btn+(id===x.id?" bg-emerald-100":"")} onClick={()=>{set(x.id);type("");toggle(false)}}>#{x.number} · {x.table_label} <b className="float-right">{rm(x.total)}</b></button>)}</div>
 {b?<form key={b.id} action={collect} className="grid content-start gap-3 rounded-2xl p-5 bg-white border">
 <h2 className="font-bold">Bil #{b.number} · {b.table_label}</h2>
 {b.order_items.map((x,i)=><p key={i}>{x.quantity} × {x.name} <span className="float-right">{rm(x.line_total)}</span></p>)}
 <strong className="text-2xl">{rm(b.total)}</strong>
 <input type="hidden" name="id" value={b.id}/><input type="hidden" name="amount" value={b.total}/>
 <select className={btn} aria-label="Cara bayaran" name="method" onChange={e=>toggle(e.target.value==="qr")} value={qr?"qr":"cash"}><option value="cash">Tunai</option><option value="qr">QR kedai · manual</option></select>
 {qr?<><input type="hidden" name="tender" value={b.total}/><label><input required type="checkbox"/> Saya sudah sahkan wang masuk dalam akaun kedai.</label></>:<>
 <input name="tender" aria-label="Tunai diterima" type="number" required min={b.total} step="0.01" placeholder="Tunai diterima (RM)" className={btn} value={cash} onChange={e=>type(e.target.value)}/>
 <output>{change<0?"Kurang ":"Baki "}{rm(Math.abs(change)/100)}</output></>}
 <button disabled={!qr&&(!cash||change<0)} className="bg-emerald-900 text-white p-4 rounded-xl disabled:opacity-40">Rekod bayaran {rm(b.total)}</button></form>:<p>Pilih bil untuk semak item dan terima bayaran.</p>}</div>
 <h2 className="font-bold">Resit hari ini</h2>
 <div className="flex gap-2 overflow-auto">{receipts.map(x=><button className={btn+" shrink-0"} key={x.order_id} onClick={()=>show(x.order_id)}>#{x.orders.number} · {rm(x.amount)}</button>)}</div>
 {r&&<><article id="slip" className="bg-white p-4 font-mono"><b>{name} · #{r.orders.number}</b><p>{new Date(r.paid_at).toLocaleString("ms-MY",{timeZone:"Asia/Kuala_Lumpur"})}</p>{r.orders.order_items.map((x,i)=><p key={i}>{x.quantity} × {x.name} {rm(x.line_total)}</p>)}<p>Jumlah {rm(r.amount)} · {r.method==="cash"?"Tunai":"QR"}</p><p>Diterima {rm(r.tender)} · Baki {rm(r.tender-r.amount)}</p></article><button className={btn} onClick={()=>window.print()}>Cetak resit</button></>}
 </section>
}
