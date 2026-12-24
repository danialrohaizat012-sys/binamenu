"use client";

import { useState } from "react";

type Account = {
  id: string;
  name: string;
  plan: "lite" | "smart" | "pro";
  last: string;
  orders: number;
  status: "active" | "trial" | "expired" | "pending";
};

const cohorts = ["Aktif", "Semak", "Tidak aktif", "Tiada rekod"] as const;
const states = {active: "Berbayar", trial: "Percubaan", expired: "Tamat", pending:"Menunggu"};
const plans = ["lite", "smart", "pro"] as const;
const num = (n: number) => n.toLocaleString("ms-MY");

function recency(today: string, last: string) {
  const days = (Date.parse(today) - Date.parse(last)) / 86400000;
  return !Number.isFinite(days) || days < 0 ? 3 : days < 7 ? 0 : days < 30 ? 1 : 2;
}

function draft(c: Account) {
  const text = c.status === "expired"
    ? "Adakah pihak kedai ingin menyemak pilihan pembaharuan BinaMenu?"
    : c.plan === "lite"
      ? "Perlukan bantuan untuk mengemas kini menu atau menyemak pautan QR kedai?"
      : c.orders === 0
        ? "Boleh kami bantu semak menu dan cuba aliran pesanan hingga ke skrin kru?"
        : "Bagaimana pengalaman kru mengurus pesanan di BinaMenu? Ada perkara yang kami boleh bantu?";
  return "Salam pasukan " + c.name + ". Kami dari BinaMenu. " + text;
}

export default function Analytics({data, act}:{data:any;act:(action:string,payload:any)=>void}) {
  const [plan, setPlan] = useState("");
  const [segment, setSegment] = useState("");
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState<{id:string;note:string}|null>(null);
  const accounts: Account[] = data.customers;
  const base = accounts.filter(c => !plan || c.plan === plan);
  const count = (i:number) => base.filter(c => recency(data.today,c.last) === i).length;
  const orders = base.reduce((sum,c) => sum + c.orders,0);
  const rows = base.filter(c => (!segment || segment === cohorts[recency(data.today,c.last)]) &&
    c.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b) => (a.last || "").localeCompare(b.last || "") || a.name.localeCompare(b.name));

  return <div className="stack">
    <section className="panel stack">
      <div className="row">
        <h2>Penggunaan pelanggan</h2>
        <select disabled={!!edit} aria-label="Pelan pelanggan" value={plan} onChange={e=>setPlan(e.target.value)}>
          <option value="">Semua pelan</option>
          {plans.map(p=><option key={p} value={p}>{p.toUpperCase()}</option>)}
        </select>
      </div>
      <p className="muted">Setakat {data.today}. Aktiviti terakhir dan status langganan diukur berasingan.</p>
      <div className="stats">
        <div className="metric"><span>Pesanan · 30 hari</span><strong>{num(orders)}</strong></div>
        <div className="metric"><span>Aktif · 7 hari</span><strong>{base.length ? Math.round(100*count(0)/base.length)+"%" : "—"}</strong></div>
        <div className="metric"><span>Tiada aktiviti ≥30 hari</span><strong>{num(count(2))}</strong></div>
      </div>
      <h3>Aktiviti terakhir · {num(base.length)} pelanggan</h3>
      {cohorts.map((name,i)=>{
        const n = count(i);
        return <div key={name}>
          <div className="row"><span>{name} {["· 0–6 hari","· 7–29 hari","· 30 hari ke atas",""][i]}</span><strong>{num(n)}</strong></div>
          <div style={{background:"#eef1f3",borderRadius:8,height:8,marginTop:6}}>
            <div style={{height:"100%",width:(100*n/(base.length || 1))+"%",borderRadius:8,background:["#137766","#ce8a29","#b7523a","#84919c"][i]}}/>
          </div>
        </div>;
      })}
      <p className="muted">Lite memaparkan menu sahaja. Semak aktiviti terakhir sebelum membuat susulan.</p>
    </section>
    <section className="panel stack">
      <h2>Senarai susulan · {num(rows.length)}</h2>
      <div className="row">
        <input disabled={!!edit} type="search" placeholder="Cari pelanggan" aria-label="Cari pelanggan" value={query} onChange={e=>setQuery(e.target.value)} />
        <select disabled={!!edit} aria-label="Segmen aktiviti" value={segment} onChange={e=>setSegment(e.target.value)}>
          <option value="">Semua segmen</option>
          {cohorts.map(name=><option key={name}>{name}</option>)}
        </select>
      </div>
      {!rows.length && <p>Tiada pelanggan sepadan.</p>}
      {rows.map(c=>{
        const i = recency(data.today,c.last);
        return <div key={c.id} className="stack" style={{borderTop:"1px solid #dde5e3",paddingTop:14}}>
          <div className="row">
            <div style={{overflowWrap:"anywhere"}}>
              <strong>{c.name}</strong> <span className="badge">{cohorts[i]}</span>
              <p className="muted">{c.plan.toUpperCase()} · {states[c.status]} · {num(c.orders)} pesanan dalam 30 hari</p>
              <p className="muted">{i===3 ? "Tarikh tidak tersedia" : "Aktiviti terakhir pada "+c.last}</p>
            </div>
            {edit?.id!==c.id && <button disabled={!!edit} onClick={()=>setEdit({id:c.id,note:draft(c)})}>Draf susulan</button>}
          </div>
          {edit?.id===c.id && <div className="stack">
            <textarea aria-label={"Draf untuk "+c.name} rows={4} maxLength={500} style={{width:"100%",border:"1px solid #bdcbc7",borderRadius:10,padding:12}} value={edit.note} onChange={e=>setEdit({id:c.id,note:e.target.value})}/>
            <p className="muted">Draf dalaman sahaja. Tiada mesej dihantar.</p>
            <div className="row">
              <button className="primary" disabled={!edit.note.trim()} onClick={()=>{
                act("request",{customer:c.id,kind:"Susulan penggunaan",note:edit.note.trim()});
                setEdit(null);
              }}>Simpan draf</button>
              <button onClick={()=>setEdit(null)}>Batal</button>
            </div>
          </div>}
        </div>;
      })}
    </section>
  </div>;
}
