"use client";
import { Children, useState, type ReactNode } from "react";

export default function TableFinder({labels,children,className}:{labels:string[];children:ReactNode;className:string}){
  const [query,setQuery]=useState("");
  const q=query.trim().toLowerCase();
  const rows=Children.toArray(children);
  const matches=rows.filter((_,i)=>("meja "+labels[i]).toLowerCase().includes(q));
  if(!labels.length)return null;
  return <>
    <div className="ops-tools mb-4 print:hidden">
      <input className="input" type="search" placeholder="Cari meja" aria-label="Cari meja" value={query} onChange={e=>setQuery(e.target.value)}/>
      <span role="status">{matches.length} / {labels.length} meja</span>
      {q&&<button type="button" onClick={()=>setQuery("")}>Lihat semua</button>}
    </div>
    {!matches.length&&<p className="ops-empty">Meja tidak dijumpai. Semak nombor atau nama meja.</p>}
    <div className={className}>{matches}</div>
  </>;
}
