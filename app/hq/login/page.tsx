import {createClient} from "@/lib/supabase/server"
import {qaOrigin} from "@/lib/preview"
import {redirect} from "next/navigation"
function enabled(){return process.env.VERCEL_ENV!=="preview"||!!qaOrigin()}
async function login(f:FormData){
 "use server"
 if(!enabled()) redirect("/hq")
 const db=await createClient()
 const {error}=await db.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))})
 if(error)redirect('/hq/login?failed=1')
 if((await db.rpc('bm_hq_read')).error){await db.auth.signOut({scope:'local'});redirect('/hq/login?failed=1')}
 redirect('/hq?live=1')
}
export default async function Login({searchParams}:{searchParams:Promise<{failed?:string}>}){
 return <main className="mx-auto max-w-sm p-6"><h1 className="text-2xl font-bold">BinaMenu HQ</h1>
 {!enabled()?<p>Pelayan QA tidak disambungkan. <a className="underline" href="/hq">Buka simulasi</a></p>:<form action={login} className="grid gap-4 mt-6">
 {(await searchParams).failed&&<p role="alert">Semak maklumat log masuk atau akses staf.</p>}
 <label>E-mel staf<input className="input" type="email" name="email" autoComplete="username" required/></label>
 <label>Kata laluan<input className="input" type="password" name="password" autoComplete="current-password" required/></label>
 <button className="btn-primary">Log masuk HQ</button></form>}</main>
}
