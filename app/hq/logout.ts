"use server"
import {createClient} from "@/lib/supabase/server"
import {redirect} from "next/navigation"
export async function logout(){
 const db=await createClient()
 await db.auth.signOut({scope:'local'})
 redirect('/hq/login')
}
