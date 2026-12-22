"use client";
import Link from "next/link";
import { useState, useActionState } from "react";

import { formatPrice } from "@/lib/format";
import type { Category, MenuItem } from "@/lib/types";
import { toggleAvailable } from "@/app/admin/actions";

function Availability({item}:{item:MenuItem}) {
  const [error,action,pending]=useActionState(toggleAvailable,"");
  return <form action={action} className="inventory-toggle">
    <input type="hidden" name="id" value={item.id}/>
    <input type="hidden" name="is_available" value={String(!item.is_available)}/>
    <button className="availability" disabled={pending} aria-pressed={item.is_available}
    aria-label={item.name+" tersedia"} title={item.is_available?"Tandakan habis":"Tandakan tersedia"}>
    {pending?"Simpan…":item.is_available?"Tersedia":"Habis"}<span aria-hidden="true"/>
  </button>{error&&<p role="alert">{error}</p>}</form>;
}
export default function Inventory({cats,all}:{cats:Category[];all:MenuItem[]}) {
 const [query,setQuery]=useState("");
 const [state,setState]=useState("Semua");
 const search=query.trim().toLowerCase();
 const names=new Map(cats.map(c=>[c.id,c.name]));
 const visible=all.filter(i=>(state==="Semua"||i.is_available===(state==="Tersedia"))&&
   (i.name+" "+names.get(i.category_id)).toLowerCase().includes(search));
 return <>
   <div className="ops-tools">
     <input type="search" placeholder="Cari item atau kategori" aria-label="Cari item atau kategori" className="input" value={query} onChange={e=>setQuery(e.target.value)}/>
     <div className="ops-tabs" role="group" aria-label="Tapis ketersediaan">
       {["Semua","Tersedia","Habis"].map(k=><button key={k} aria-pressed={k===state} onClick={()=>setState(k)}>{k}</button>)}
     </div>
   </div>
   <p className="ops-result" role="status">{visible.length} daripada {all.length} item
    {(search||state!=="Semua")&&<button onClick={()=>{setState("Semua");setQuery("")}}>Kosongkan penapis</button>}</p>
   {!visible.length&&<p className="ops-empty">Tiada item sepadan. Cuba nama lain atau ubah penapis.</p>}
      <div className="space-y-6">
        {cats.map((cat) => {
          const catItems = visible.filter((i) => i.category_id === cat.id);
          if (!catItems.length && (search || state!=="Semua" || !all.length)) return null;
          return (
            <section key={cat.id} className="inventory-section rounded-xl bg-white p-4 shadow-sm">
              <h2 className="mb-2 font-semibold">
                {cat.name} <span className="text-sm font-normal text-stone-600">({catItems.length})</span>
              </h2>
              {catItems.length === 0 && <p className="py-2 text-sm text-stone-600">Belum ada item dalam kategori ini.</p>}
              <ul className="divide-y divide-stone-100">
                {catItems.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-2.5">
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image_url} alt="" className="h-12 w-12 rounded-lg object-cover" />
                    ) : (
                      <div aria-hidden="true" className="inventory-initial">{item.name.slice(0,1)}</div>
                    )}
                    <Link href={`/admin/items/${item.id}`} className="min-w-0 flex-1 hover:text-orange-600">
                      <p className="font-semibold">
                        {item.name} {item.is_popular && "· Popular"}
                      </p>
                      <p className="text-sm text-stone-500">{formatPrice(item.price)}</p>
                    </Link>
                    <Availability item={item}/>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
 </>;
}
