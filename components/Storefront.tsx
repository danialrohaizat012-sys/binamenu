"use client";
import {sendOnce} from "@/components/order/attempt";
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
 const submit:OrderingProps["submit"]=async(_,lines,note,requestId)=>{
   if(!info.customer?.trim()||!/^\d{8,15}$/.test((info.phone||"").replace(/\D/g,"")))return {ok:false,error:"Isi nama dan telefon di atas menu."};
   if(booking && (!info.guests || !info.scheduled))return {ok:false,error:"Isi tarikh, masa dan bilangan tetamu di atas menu."};
   if(info.kind==="delivery" && (info.address?.trim().length??0)<5)return {ok:false,error:"Isi alamat di atas menu."};
   const {kind,customer,phone,scheduled}=info;
   return submitWeb(s.slug,lines,note,{kind,customer,phone,scheduled,...(booking?{guests:info.guests}:{}),...(kind==="delivery"?{address:info.address}:{})},requestId);
 };
 async function reserve(){
   setBusy(true);
   try{
     const result=await sendOnce("booking-"+s.slug,key=>submit("",[],"",key));
     setMessage(result.ok?"Permintaan #"+result.number+" diterima. Tunggu pengesahan restoran.":result.error);
     if(result.ok)setInfo({});
   }catch{setMessage("Semak dengan restoran sebelum menghantar semula.")}
   finally{setBusy(false)}
 }
 const color=/^#[0-9a-f]{6}$/i.test(s.theme_color)?s.theme_color:"#E30613";
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
 const ink=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?"#121212":"white";
 return <div className="pro-store" style={{"--pro":color,"--on-pro":ink} as React.CSSProperties}>
 <header className="pro-head">
   <div className="pro-row">
     {s.logo_url ? <img src={s.logo_url} alt=""/> : <span>{s.name.charAt(0)}</span>}
     <h1>{s.name}</h1>
     {s.phone&&<a aria-label="Telefon restoran" href={"tel:"+s.phone.replace(/[^+0-9]/g,"")}>
       <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-3 1Q4 19 3 6q0-3 1-3Z"/></svg>
     </a>}
   </div>
   <p>{s.tagline || "Selamat datang!"}</p>
 </header>
 <section className="pro-sheet">
   {choices.length>0&&<h2 className="pro-step">Cara pesanan</h2>}
   {choices.length>0&&<div className="pro-modes" role="group" aria-label="Cara pesanan">{choices.map(c=>
    <button key={c.kind} disabled={busy} aria-pressed={c===choice} onClick={()=>{setMessage("");setInfo(prev=>({...prev,kind:c===choice?"":c.kind}))}}>
     <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
       <path d={c.kind==="pickup"?"M4 7h16l1 14H3L4 7Zm4 3V6a4 4 0 1 1 8 0v4":c.kind==="delivery"?"M2 17V5h12v12H8m6-9h4l4 5v4h-2m-6 0h2M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0":"M3 5h18v16H3ZM3 10h18M7 2v6m10-6v6m-9 7 3 3 5-5"}/>
     </svg>{c.title}</button>)}</div>}
   {(s.address||s.opening_hours)&&<div className="pro-location">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 22S4 14 4 10a8 8 0 0 1 16 0c0 4-8 12-8 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>
    <div><strong>{s.address}</strong>{s.opening_hours&&<p>{s.opening_hours}</p>}</div>
   </div>}
   {choices.length>0&&!choice&&<p className="text-sm mt-4 text-center">Pilih cara pesanan di atas atau lihat menu dahulu.</p>}
   {choice&&<form className="mt-4 grid gap-3 rounded-xl bg-white p-4" key={choice.kind}
     onChange={e=>setInfo({...info,kind:choice.kind,...Object.fromEntries(new FormData(e.currentTarget))} as Record<string,string>)}
     onSubmit={e=>{e.preventDefault();if(booking&&!busy)reserve()}}>
     <h2 className="pro-step">Butiran pesanan · {choice.title}</h2>
     <label>Nama<input className="input" name="customer" defaultValue={info.customer||""} autoComplete="name" required maxLength={80}/></label>
     <label>Telefon<input className="input" name="phone" defaultValue={info.phone||""} autoComplete="tel" type="tel" required maxLength={22}/></label>
     {info.kind==="delivery"&&<label>Alamat penghantaran<textarea className="input" name="address" defaultValue={info.address||""} autoComplete="street-address" required minLength={5} maxLength={350}/></label>}
     {booking&&<label>Bilangan tetamu<input className="input" type="number" min={1} max={100} name="guests" defaultValue={info.guests||""} required/></label>}
     <label>Tarikh dan masa Malaysia {booking?"":"· kosongkan untuk segera"}<input className="input" type="datetime-local" name="scheduled" defaultValue={info.scheduled||""} required={booking}/></label>
     <p className="text-sm">Pilih makanan di bawah. Masa dan sebarang caj tertakluk pada pengesahan restoran. Bayar terus kepada restoran.</p>
     {food&&<a className="pro-jump" href="#food-list">Pilih hidangan ↓</a>}
     {booking&&<button className="btn-primary" disabled={busy}>Mohon meja tanpa makanan</button>}
   </form>}
   {message&&<p role="status" className="mt-3 rounded-xl bg-amber-50 p-4">{message}</p>}
 </section>
 {items.length===0 ? <div className="pro-empty">
  <svg width="126" height="92" viewBox="0 0 126 92" fill="none" aria-hidden="true"><ellipse cx="63" cy="77" rx="53" ry="6" fill="currentColor" opacity=".09"/><g stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M22 62a41 41 0 0 1 82 0ZM14 63h98l-8 9H22Z" fill="white"/><path d="M36 50q4-10 16-15M63 21v-6"/><circle cx="63" cy="12" r="4"/><path d="M14 30h12m-6-6v12m79-21h10m-5-5v10"/></g></svg>
  <h2>Menu belum tersedia</h2><p>Kami sedang menyediakan menu dalam talian.</p><button className="menu-refresh" onClick={()=>window.location.reload()}>Muat semula menu</button>
 </div> :
 <div id="food-list"><MenuView key={choice?.kind||"browse"} settings={{...s,template:"kafe"}} categories={categories} items={items}
  table={choice?{label:choice.title,code:s.slug+"-"+choice.kind}:undefined}
  ordering={choice?{web:true,mode:"pelanggan",submit,status:checkWeb}:undefined}/></div>
 }
 <footer className="pro-credit"><span className="menu-credit">Dikuasakan oleh <img src="/binamenu-icon.svg" width="19" height="19" alt=""/><strong>BinaMenu</strong></span></footer>
 </div>
}
