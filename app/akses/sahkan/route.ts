import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
export async function GET(req:NextRequest){
 const code=req.nextUrl.searchParams.get('code');
 const db=await createClient();
 const ok=code && !(await db.auth.exchangeCodeForSession(code)).error;
 const target=ok?(req.nextUrl.searchParams.has('reset')?'/akses?mod=tukar':'/langgan?baru=1'):'/akses?mod=lupa&msg=tamat';
 return NextResponse.redirect(new URL(target,req.url));
}
