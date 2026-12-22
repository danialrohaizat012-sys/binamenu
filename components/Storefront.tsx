"use client";
import {useState} from "react";
import type {Outlet,Category,MenuItem} from "@/lib/types";
import MenuView from "./MenuView";
import {submitWeb,checkWeb} from "@/app/m/actions";
import type {OrderingProps} from "@/components/order/types";

export default function Storefront({outlet:s,categories,items}:{outlet:Outlet;categories:Category[];items:MenuItem[]}){
 const [info,setInfo]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const expired=s.trial_start && s.trial_days && Date.parse(s.trial_start)+86400000*s.trial_days<=Date.now();
 const food=items.some(i=>i.is_available);
 const choices=[
   {kind:"pickup",title:"Ambil sendiri",enabled:s.pickup&&food},
   {kind:"delivery",title:"Penghantaran",enabled:s.delivery&&food},
   {kind:"reservation",title:"Tempah meja",enabled:s.reservations}
 ].filter(c=>c.enabled&&!expired);
 const choice=choices.find(c=>c.kind===info.kind);
 const booking=info.kind==="reservation";
 const submit:OrderingProps["submit"]=async(_,lines,note)=>{
   if(!info.customer?.trim()||!/^\d{8,15}$/.test((info.phone||"").replace(/\D/g,"")))return {ok:false,error:"Isi nama dan telefon di atas menu."};
   if(booking && (!info.guests || !info.scheduled))return {ok:false,error:"Isi tarikh, masa dan bilangan tetamu di atas menu."};
   if(info.kind==="delivery" && (info.address?.trim().length??0)<5)return {ok:false,error:"Isi alamat di atas menu."};
   return submitWeb(s.slug,lines,note,info);
 };
 async function reserve(){
   setBusy(true);
   try{
     const result=await submit("",[],"");
     setMessage(result.ok?"Permintaan #"+result.number+" diterima. Tunggu pengesahan restoran.":result.error);
     if(result.ok)setInfo({});
   }catch{setMessage("Semak dengan restoran sebelum menghantar semula.")}
   finally{setBusy(false)}
 }
 return <>
 <section className="mx-auto max-w-xl px-5 py-5 text-stone-800">
   <div className="flex items-center gap-4">
     {s.logo_url && <img src={s.logo_url} alt="" className="h-16 w-16 rounded-full object-cover"/>}
     <div><h1 className="text-xl font-bold">{s.name}</h1><p className="text-sm">{s.address}</p>
     <p className="text-sm">{s.opening_hours}</p>{s.phone&&<a className="underline" href={"tel:"+s.phone.replace(/[^+0-9]/g,"")}>{s.phone}</a>}</div>
   </div>
   <p className="mt-3 text-sm">{s.tagline}</p>
   <div className="mt-3 flex flex-wrap gap-2">{choices.map(c=>
    <button key={c.kind} disabled={busy} aria-pressed={c===choice} onClick={()=>{setMessage("");setInfo(c===choice?{}:{kind:c.kind})}}
     className="rounded-full border px-4 py-2 text-sm font-semibold" style={choice===c?{background:s.theme_color,color:"white"}:{}}>{c.title}</button>)}</div>
   {choice&&<form className="mt-4 grid gap-3 rounded-xl bg-stone-100 p-4" key={choice.kind}
     onChange={e=>setInfo({kind:choice.kind,...Object.fromEntries(new FormData(e.currentTarget))} as Record<string,string>)}
     onSubmit={e=>{e.preventDefault();if(booking&&!busy)reserve()}}>
     <label>Nama<input className="input" name="customer" required maxLength={80}/></label>
     <label>Telefon<input className="input" name="phone" type="tel" required maxLength={22}/></label>
     {info.kind==="delivery"&&<label>Alamat penghantaran<textarea className="input" name="address" required minLength={5} maxLength={350}/></label>}
     {booking&&<label>Bilangan tetamu<input className="input" type="number" min={1} max={100} name="guests" required/></label>}
     <label>Tarikh dan masa Malaysia {booking?"":"· kosongkan untuk segera"}<input className="input" type="datetime-local" name="scheduled" required={booking}/></label>
     <p className="text-sm">Pilih makanan di bawah. Masa dan sebarang caj tertakluk pada pengesahan restoran. Bayar terus kepada restoran.</p>
     {booking&&<button className="btn-primary" disabled={busy}>Mohon meja tanpa makanan</button>}
   </form>}
   {message&&<p role="status" className="mt-3 rounded-xl bg-amber-50 p-4">{message}</p>}
 </section>
 <MenuView key={choice?.kind||"browse"} settings={s} categories={categories} items={items}
  table={choice?{label:choice.title,code:s.slug+"-"+choice.kind}:undefined}
  ordering={choice?{web:true,mode:"pelanggan",submit,status:checkWeb}:undefined}/>
 </>
}
