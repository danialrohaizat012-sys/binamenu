import {createClient} from "@/lib/supabase/server"
import {qaOrigin} from "@/lib/preview"
import {NextRequest,NextResponse} from 'next/server'
const reply=(status:number,body:unknown={})=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
async function handle(req:NextRequest){
 if(process.env.VERCEL_ENV==='preview'&&!qaOrigin())return reply(503)
 const db=await createClient()
 if(!(await db.auth.getUser()).data.user)return reply(401)
 if(req.method==='POST'){
 if(req.headers.get('origin')!==req.nextUrl.origin||!req.headers.get('content-type')?.startsWith('application/json'))return reply(403)
 const input=await req.json().catch(()=>null)
 if(!input||!Number.isInteger(input.version)||typeof input.action!=='string'||!input.payload)return reply(400)
 const {error}=await db.rpc("bm_hq_action",{a:input.action,p:input.payload,v:input.version})
 if(error)return reply(error.message==='stale'?409:error.message==='Access denied'?403:422)
 }
 const {data,error}=await db.rpc("bm_hq_read")
 return error?reply(error.code==='42501'?403:503):reply(200,data)
}
export const GET=handle
export const POST=handle
