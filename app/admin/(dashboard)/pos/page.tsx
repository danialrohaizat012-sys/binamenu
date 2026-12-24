import {simulatePreview} from "@/lib/preview";
import {requireOwner} from "@/lib/staff";
import {startOfTodayMyt} from "@/lib/time";
import Register from "./Register";
import {redirect} from "next/navigation";

async function collect(form:FormData){
 "use server";
 const {supabase,outlet}=await requireOwner();
 if(simulatePreview()) redirect("/admin/pos?status=demo");
 const {error}=await supabase.rpc("bm_collect",{p_outlet:outlet.id,p_order:form.get("id"),p_method:form.get("method"),p_amount:form.get("amount"),p_tender:form.get("tender")});
 redirect("/admin/pos?status="+(error?"check":"ok"));
}
export default async function POS({searchParams}:{searchParams:Promise<{status?:string}>}){
 const {supabase,outlet}=await requireOwner();
 if(outlet.plan==="lite")redirect("/admin");
 const {status}=await searchParams;
 const [q,r]=await Promise.all([
 supabase.from("orders").select("id,number,table_label,total,created_at,order_items(name,quantity,line_total),bm_receipts!left(order_id)").eq("outlet_id",outlet.id).eq("status","siap").gt("total",0).is("bm_receipts",null).order("created_at").limit(100),
 supabase.from("bm_receipts").select("order_id,method,tender,amount,paid_at,orders(number,table_label,order_items(name,quantity,line_total))").eq("outlet_id",outlet.id).gte("paid_at",startOfTodayMyt().toISOString()).order("paid_at",{ascending:false}).limit(501)]);
 if(q.error||r.error)return <p role="alert">Daftar kaunter belum tersedia. Jangan kutip semula sebelum semak rekod.</p>;
 return <Register name={outlet.name} bills={q.data} receipts={r.data.map(x=>({...x,orders:Array.isArray(x.orders)?x.orders[0]:x.orders}))} status={status} collect={collect}/>;
}
