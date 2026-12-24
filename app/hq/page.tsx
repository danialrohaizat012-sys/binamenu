import {notFound} from 'next/navigation'
import HQ from './HQ'
export const metadata={title:'BinaMenu HQ · Pratonton',robots:{index:false,follow:false}}
export default function Page(){
 if(process.env.VERCEL_ENV!=='preview'&&process.env.NODE_ENV!=='development')notFound()
 return <HQ/>
}
