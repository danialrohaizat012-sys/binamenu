"use client";

import { useState } from "react";

type Account = {
  id:string; name:string; plan:"lite"|"smart"|"pro"; outlets:number;
  status:"active"|"trial"|"expired"|"pending"; planBreakdown?:{plan:string;monthly:number;outlets:number}[]; monthly:number;
  expires:string; since:string; last:string; orders:number;
};
type Payment = {id:string;customer:string;amount:number;status:"paid"|"pending"|"overdue";date:string};
type Props = {tab:string;data:any;act:(action:string,payload:any)=>void};
const labels = {active:"Aktif",trial:"Percubaan",expired:"Tamat",paid:"Dibayar",pending:"Menunggu",overdue:"Tertunggak"};
const plans = {lite:"Lite",smart:"Smart",pro:"Pro"};
const money = (n:number) => "RM"+n.toLocaleString("en-MY",{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
const date = (d:string) => d ? new Date(d+"T00:00:00Z").toLocaleDateString("ms-MY",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}) : "—";
const sum = (rows:Payment[]) => rows.reduce((total,p)=>total+Math.round(p.amount*100),0)/100;
function Metrics({items}:{items:[string,string|number][]}) {
  return <div className="stats">{items.map(([label,value])=><div key={label} className="metric"><span className="muted">{label}</span><strong>{value}</strong></div>)}</div>;
}
function Request({id,options,act,reference=""}:{id:string;options:string[];act:Props["act"];reference?:string}) {
  const [sent,setSent]=useState("");
  return <form className="stack" onSubmit={e=>{
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const kind=String(f.get("kind"));
    const note=[reference||id,String(f.get("note")||"").trim()].filter(Boolean).join(" · ");
    act("request",{customer:id,kind,note});
    setSent(kind);
  }}>
    <label>Tindakan <select name="kind" onChange={()=>setSent("")}>{options.map(x=><option key={x}>{x}</option>)}</select></label>
    <textarea name="note" rows={2} aria-label="Catatan draf" placeholder="Catatan untuk pasukan" maxLength={300} onChange={()=>setSent("")}/>
    <div className="row"><button type="submit" disabled={!!sent} className="primary">Simpan draf</button>
    <small role="status" className="muted">{sent?sent+" · Draf untuk semakan":"Tiada mesej atau transaksi automatik."}</small></div>
  </form>;
}
export default function Commercial({tab,data,act}:Props) {
  const {customers, payments, today}:{customers:Account[]; payments:Payment[];today:string}=data;
  const [query,search]=useState(""), [status,filter]=useState(""), [plan,setPlan]=useState(""), [month,setMonth]=useState("");
  const days=(s:string)=>Math.round((Date.parse(s)-Date.parse(today))/86400000);
  const due=(c:Account)=>c.status!=="expired"&&days(c.expires)>=0&&days(c.expires)<=7;
  const active=customers.filter(c=>c.status==="active");
  const near=customers.filter(due).sort((a,b)=>a.expires.localeCompare(b.expires));
  const mrr=active.reduce((n,c)=>n+Math.round(c.monthly*100),0)/100;
  const accounts=new Map(customers.map(c=>[c.id,c]));
  const matches=(...fields:string[])=>fields.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const searchField=<input type="search" aria-label="Cari rekod" placeholder={tab==="finance"?"Cari nama atau ID bayaran":"Cari nama atau ID pelanggan"} value={query} onChange={e=>search(e.target.value)}/>;
  if(tab==="overview"){
    const latest=customers.filter(c=>days(c.since)>-30&&days(c.since)<=0).length;
    const previous=customers.filter(c=>days(c.since)>-60&&days(c.since)<=-30).length;
    return <div className="stack">
      <Metrics items={[["Pelanggan aktif",active.length],["Outlet aktif",active.reduce((n,c)=>n+c.outlets,0)],["MRR",money(mrr)],["ARR",money(12*mrr)]]}/>
      <div className="grid"><section className="panel stack"><h2>Langganan berbayar</h2>
        {Object.entries(plans).map(([p,label])=>{
          const group=active.flatMap(c=>c.planBreakdown?.length?c.planBreakdown:[{plan:c.plan,monthly:c.monthly,outlets:c.outlets}]).filter(c=>c.plan===p);
          return <div key={p}><div className="row"><strong>{label} · {group.reduce((n,c)=>n+c.outlets,0)} outlet</strong><span>{money(group.reduce((n,c)=>n+c.monthly,0))} / bulan</span></div>
          <progress aria-label={label+" aktif"} style={{width:"100%",height:10,accentColor:"#188267"}} value={group.reduce((n,c)=>n+c.outlets,0)} max={active.reduce((n,c)=>n+c.outlets,0)||1}/></div>
        })}
        <small className="muted">MRR mengira yuran bulanan akaun aktif. ARR ialah unjuran 12 bulan. Jualan kad dan percubaan dikecualikan.</small>
      </section><section className="panel stack"><h2>Pendaftaran 30 hari</h2>
        <strong style={{fontSize:30}}>{latest} akaun baharu</strong>
        <p>{previous?((latest-previous)/previous*100).toLocaleString("ms-MY",{maximumFractionDigits:1,signDisplay:"exceptZero"})+"% berbanding "+previous+" akaun dalam 30 hari sebelumnya.":"Tiada pendaftaran dalam 30 hari sebelumnya."}</p>
        <div className="row"><span>Percubaan</span><b>{customers.filter(c=>c.status==="trial").length}</b></div>
        <div className="row"><span>Bayaran tertunggak</span><b>{money(sum(payments.filter(p=>p.status==="overdue")))}</b></div>
      </section></div>
      <section className="panel stack"><h2>Tamat dalam 7 hari · {near.length}</h2>
      {!near.length&&<p>Tiada langganan hampir tamat.</p>}
      {near.map(c=><div key={c.id} className="row"><strong>{c.name}</strong><span>{plans[c.plan]} · {labels[c.status]}</span><span className="badge">{date(c.expires)}</span></div>)}</section>
    </div>
  }
  if(tab==="finance"){
    const rows=payments.filter(p=>(!month||p.date.startsWith(month))&&matches(p.id,p.customer,accounts.get(p.customer)?.name||"")).sort((a,b)=>b.date.localeCompare(a.date));
    const filtered=rows.filter(p=>!status||status===p.status);
    return <div className="stack"><div className="panel row">{searchField}
      <select aria-label="Bulan transaksi" value={month} onChange={e=>setMonth(e.target.value)}><option value="">Semua bulan</option>
        {Array.from(new Set(payments.map(p=>p.date.slice(0,7)))).sort().reverse().map(m=><option key={m}>{m}</option>)}
      </select></div>
      <Metrics items={[["Kutipan",money(sum(rows.filter(x=>x.status==="paid")))],["Menunggu",money(sum(rows.filter(x=>x.status==="pending")))],["Tertunggak",money(sum(rows.filter(x=>x.status==="overdue")))],["Jumlah rekod",rows.length]]}/>
      <section className="panel stack"><div className="row"><h2>Bayaran · {filtered.length}</h2>
        <select aria-label="Status bayaran" value={status} onChange={e=>filter(e.target.value)}><option value="">Semua status</option>{(["paid","pending","overdue"] as const).map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></div>
        {!filtered.length&&<p>Tiada bayaran sepadan.</p>}
        {filtered.map(p=><details key={p.id}><summary style={{cursor:"pointer"}}><b>{accounts.get(p.customer)?.name??p.customer}</b> · {money(p.amount)} <span className="badge">{labels[p.status]}</span></summary>
          <p>{p.id} · {date(p.date)}</p>
          {p.status!=="paid"&&<Request id={p.customer} options={["Susulan bayaran","Semak pindahan"]} act={act} reference={p.id}/>}
        </details>)}
      </section></div>
  }
  const sub=tab==="subscriptions";
  const rows=customers.filter(c=>matches(c.name,c.id)&&(!plan||plan===c.plan)&&(!status||(status==="soon"?due(c):status===c.status))).sort((a,b)=>sub?a.expires.localeCompare(b.expires):a.name.localeCompare(b.name));
  return <div className="stack">
    {sub&&<Metrics items={[["Aktif",active.length],["Percubaan",customers.filter(x=>x.status==="trial").length],["Tamat dalam 7 hari",near.length],["Sudah tamat",customers.filter(x=>x.status==="expired").length]]}/>}
    <section className="panel stack"><div className="row">{searchField}
      <select aria-label="Pelan" value={plan} onChange={e=>setPlan(e.target.value)}><option value="">Semua pelan</option>{Object.entries(plans).map(([p,n])=><option key={p} value={p}>{n}</option>)}</select>
      <select aria-label="Status pelanggan" value={status} onChange={e=>filter(e.target.value)}><option value="">Semua status</option>{(["active","trial","expired"] as const).map(s=><option key={s} value={s}>{labels[s]}</option>)}<option value="soon">Tamat dalam 7 hari</option></select>
    </div>
    <small className="muted">{rows.length} akaun · Pilih nama untuk butiran dan tindakan</small>
    {!rows.length&&<p>Tiada pelanggan sepadan.</p>}
    {rows.map(c=><details key={c.id}><summary style={{cursor:"pointer"}}><strong>{c.name}</strong> · {plans[c.plan]} <span className="badge">{labels[c.status]}</span> · {sub?date(c.expires):c.outlets+" outlet"}</summary>
      <div className="stack" style={{padding:"14px 0"}}><div className="row"><span>{c.id} · Daftar {date(c.since)}</span>{typeof c.monthly==="number"&&<b>{money(c.monthly)} / bulan</b>}</div>
        <div className="row">{typeof c.orders==="number"&&<span>{c.orders} pesanan · Aktiviti terakhir {date(c.last)}</span>}<span>Tamat {date(c.expires)}</span></div>
        <Request id={c.id} act={act} options={data.team?.find((x:any)=>x.id===data.actor)?.role==="support"?["Susulan pelanggan"]:c.status==="pending"?["Susulan pelanggan","Semak pindahan"]:[c.status==="trial"?"Tukar kepada berbayar":"Perbaharui langganan",...Object.entries(plans).filter(([p])=>p!==c.plan).map(([,n])=>"Tukar ke "+n),"Susulan pelanggan"]}/>
      </div></details>)}
    </section>
  </div>
}
