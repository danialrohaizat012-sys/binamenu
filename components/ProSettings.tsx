import { requireOwner } from "@/lib/staff";
import type { Outlet } from "@/lib/types";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

async function save(form: FormData) {
  "use server";
  const { supabase, outlet } = await requireOwner();
  if (outlet.plan !== "pro" || outlet.id !== form.get("id")) throw Error("Semak outlet.");
  const { data, error } = await supabase.from("outlets").update({
    pickup:form.has("pickup"), delivery:form.has("delivery"), reservations:form.has("reservations")
  }).eq("id",outlet.id).eq("plan","pro").select("id").single();
  if (error || !data) redirect("/admin/settings?error=Gagal+simpan+perkhidmatan");
  revalidatePath("/m/"+outlet.slug);
  redirect("/admin/settings?saved=1");
}

export default function ProSettings({settings:s}:{settings:Outlet}) {
  return <form action={save} className="mb-5 space-y-3 rounded-xl bg-white p-5 shadow-sm">
    <input type="hidden" name="id" value={s.id}/>
    <h2 className="font-bold">Laman restoran · Pro</h2>
    <a className="text-sm underline" href={"/m/"+s.slug}>Lihat laman pelanggan ↗</a>
    <p className="text-sm">Laman Pro menggunakan nama, logo, slogan dan warna tema kedai di bawah. Tandakan makanan bergambar sebagai Popular untuk memaparkannya pada sepanduk.</p>
    <p className="text-sm">Kru perlu mengesahkan masa, kapasiti dan caj terus dengan pelanggan. Bayaran dibuat kepada restoran.</p>
    {([["pickup","Ambil sendiri"],["delivery","Penghantaran oleh restoran"],["reservations","Tempahan meja dan pra-pesanan"]] as const).map(([key,label])=>
      <label key={key} className="block"><input type="checkbox" name={key} defaultChecked={s[key]}/> {label}</label>)}
    <button className="btn-primary">Simpan perkhidmatan</button>
  </form>
}
