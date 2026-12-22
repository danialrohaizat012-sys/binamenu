"use server";
import { createPublicClient } from "@/lib/supabase/public";
import type { OrderPayloadItem } from "@/components/order/types";
import type { PlaceOrderResult } from "@/lib/types";

export async function submitWeb(slug:string,items:OrderPayloadItem[],note:string,info:Record<string,string>):Promise<PlaceOrderResult>{
  const {data,error}=await createPublicClient().rpc("web_order",{p_slug:slug,p_items:items,p_note:note,p_info:info});
  if(error) return {ok:false,error:error.code==="P0001"?error.message:"Semak maklumat dan cuba lagi."};
  return {ok:true,id:data.id,number:data.number,total:Number(data.total)};
}
export async function checkWeb(token:string){
  const {data}=await createPublicClient().rpc("web_status",{p_token:token});
  return data as string|null;
}
