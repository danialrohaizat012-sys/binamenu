"use client"
import {useState,useEffect} from 'react'
import {seed,change,tabs,roles} from './state'
import Commercial from './Commercial'
import Service from './Service'
import Analytics from './Analytics'
import './hq.css'
const icons=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M16 21v-3a7 5 0 0 0-14 0v3M9 3a4 4 0 1 0 .01 8A4 4 0 0 0 9 3M16 4q7 4 0 7M18 14q5 1 4 7','M3 6h18v15H3zM3 11h18M8 3v5M16 3v5','M2 5h20v14H2zM2 10h20M6 15h4','M3 7h18v12H3zM7 11v4M11 10q3 3 0 6M15 9q4 4 0 8','M3 20h18M5 16V9M12 16V4M19 16v-5','M3 4h18v13H9l-6 4zM8 10h8','M12 2l9 4v6q-1 7-9 10-8-3-9-10V6zM8 12l3 3 5-6']
const key='bm-hq-demo-v1'
export default function HQ(){
 const [d,set]=useState<any>(null),[tab,go]=useState('overview'),[actor,as]=useState('A1'),[message,msg]=useState(''),[drafts,view]=useState(false)
 useEffect(()=>{const today=new Date(Date.now()+28800000).toISOString().slice(0,10);let v=seed(today);try{const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved?.today===today)v=saved}catch{}set(v)},[])
 if(!d)return <main>Memuatkan BinaMenu HQ…</main>
 const user=d.team.find((x:any)=>x.id===actor),allowed=roles[user.role]
 const navigate=(t:string)=>{go(t);msg('');view(false);window.scrollTo(0,0)}
 const save=(v:any)=>{set(v);try{sessionStorage.setItem(key,JSON.stringify(v))}catch{msg('Storan pelayar tidak tersedia.')}}
 const act=(a:string,p:any)=>{try{const v=change(d,actor,a,p);msg('Disimpan · '+v.logs[0].text);save(v)}catch{msg('Tidak disimpan. Semak input dan akses.')}}
 const requests=d.requests.filter((x:any)=>user.role==='admin'||x.by===actor)
 return <div className="hq"><aside><div className="brand"><img src="/binamenu-icon.svg" alt="" width="32"/> BinaMenu <em>HQ</em></div>
 <nav aria-label="Modul HQ">{Object.keys(tabs).map((t,i)=>allowed.includes(t)&&<button key={t} aria-pressed={tab===t} onClick={()=>navigate(t)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={icons[i]}/></svg>{tabs[t]}</button>)}</nav></aside>
 <main><div className="row"><span className="tag">PRATONTON · DATA REKAAN</span><select aria-label="Simulasi akses" value={actor} onChange={e=>{as(e.target.value);navigate(roles[d.team.find((x:any)=>x.id===e.target.value).role][0])}}>{d.team.filter((x:any)=>x.active).map((x:any)=><option key={x.id} value={x.id}>{x.name} · {x.role}</option>)}</select></div>
 <header className="row"><h1>{tabs[tab]}</h1><button onClick={()=>view(!drafts)}>{drafts?'Tutup':'Draf'} · {requests.filter((x:any)=>x.status==='Draf').length}</button></header>
 {message&&<p className="notice" role="status">{message}</p>}
 {drafts&&<section className="panel stack"><h2>Semakan dalaman</h2><small>Semakan tidak mengubah bil atau menghantar mesej.</small>{!requests.length&&<p>Belum ada draf.</p>}{requests.map((x:any)=><div key={x.id} className="stack"><strong>{d.customers.find((c:any)=>c.id===x.customer)?.name} · {x.kind}</strong><p>{x.note}</p><div className="row">{x.status}{user.role==='admin'&&x.status==='Draf'&&['Disemak','Ditolak'].map(status=><button key={status} onClick={()=>act('review',{id:x.id,status})}>{status}</button>)}</div></div>)}</section>}
 <div key={actor+tab}>{tab==='analytics'?<Analytics data={d} act={act}/>:['team','nfc','support'].includes(tab)?<Service data={d} tab={tab} act={act}/>:<Commercial data={d} tab={tab} act={act}/>}</div>
 <footer className="row"><small>Simulasi disimpan dalam tab ini sahaja · {d.today} MYT</small><button onClick={()=>{if(confirm('Tetapkan semula semua data demo?')){as('A1');navigate('overview');save(seed(d.today))}}}>Set semula demo</button></footer></main></div>
}
