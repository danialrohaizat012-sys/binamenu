import HQ from './HQ'
export const metadata={title:'BinaMenu HQ',robots:{index:false,follow:false}}
export default async function Page({searchParams}:{searchParams:Promise<{live?:string}>}){
 const demoAllowed=process.env.VERCEL_ENV==='preview'||process.env.NODE_ENV==='development'
 const live=!demoAllowed||(await searchParams).live==='1'
 return <HQ key={live?'staff':'demo'} live={live}/>
}
