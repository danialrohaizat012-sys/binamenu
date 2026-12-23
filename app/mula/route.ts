import {NextRequest,NextResponse} from "next/server";
export function GET(req:NextRequest){
 const cart=req.nextUrl.searchParams.get("cart")||"";
 const shipping=req.nextUrl.searchParams.get("ship")||"0";
 if(!/^(lite|smart|pro):\d{1,3}(,(lite|smart|pro):\d{1,3}){0,9}$/.test(cart)||!['0','8','15'].includes(shipping)||cart.split(',').some(x=>Number(x.split(':')[1])>200))
   return NextResponse.redirect("https://binamenu.my/checkout.html");
 const res=NextResponse.redirect(new URL('/langgan?baru=1',req.url));
 res.cookies.set("bm_cart",shipping+"|"+cart,{httpOnly:true,secure:true,sameSite:"lax",maxAge:86400,path:"/"});
 return res;
}
