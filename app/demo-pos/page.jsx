import Demo from "./Demo";
import {notFound} from "next/navigation";
export const metadata={robots:{index:false,follow:false}};
export default function Page(){
 if(process.env.VERCEL_ENV!=="preview"&&process.env.NODE_ENV!=="development")notFound();
 return <main className="mx-auto max-w-5xl p-4"><style>{".pos-demo aside{background:#ffedbe;padding:18px;border-radius:16px;margin-bottom:20px}.pos-demo aside button{background:white;padding:12px;margin:8px 6px 0 0;border-radius:10px}"}</style><div className="pos-demo"><Demo/></div></main>
}
