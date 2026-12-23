import OutletOverview from "@/components/OutletOverview";
import { startOfTodayMyt } from "@/lib/time";
import Link from "next/link";
import { requireOwner } from "@/lib/staff";
import Inventory from "@/components/Inventory";
import type { Category, MenuItem } from "@/lib/types";


export default async function AdminMenuPage() {
  const { supabase, outlet } = await requireOwner();
  const ordering=["smart","pro"].includes(outlet.plan);
  const [{ data: categories, error: categoryError }, { data: items, error: itemError },tables,today,pending] = await Promise.all([
    supabase.from("categories").select("*").eq("outlet_id", outlet.id).order("sort_order").order("name"),
    supabase.from("menu_items").select("*").eq("outlet_id", outlet.id).order("sort_order").order("name"),
    ordering ? supabase.from("dining_tables").select("id",{count:"exact",head:true}).eq("outlet_id",outlet.id).eq("is_active",true) : null,
    ordering ? supabase.from("orders").select("id",{count:"exact",head:true}).eq("outlet_id",outlet.id).gte("created_at",startOfTodayMyt().toISOString()) : null,
    ordering ? supabase.from("orders").select("id",{count:"exact",head:true}).eq("outlet_id",outlet.id).eq("status","baru") : null,
  ]);
  if (categoryError || itemError) return <p role="alert">Menu tidak dapat dimuatkan. <a className="underline" href="/admin">Cuba lagi</a></p>;
  const cats = (categories ?? []) as Category[];
  const all = (items ?? []) as MenuItem[];

  return (
    <div>
      <OutletOverview name={outlet.name} plan={outlet.plan} slug={outlet.slug} categories={cats.length}
        items={all.length} available={all.filter(i=>i.is_available).length} tables={tables?.count??null}
        today={today?.count??null} pending={pending?.count??null}/>
      <div id="inventory" className="bm-heading">
        <h2 className="mr-auto text-xl font-bold">Menu kedai</h2>
        {cats.length > 0 && <Link href="/admin/items/new" className="btn-primary">+ Tambah item</Link>}
      </div>
      {!all.length&&<p className="ops-empty">Belum ada hidangan. Item yang anda simpan akan muncul di sini.</p>}
      {all.length>0&&<>
      <dl className="bm-counts">
        <div><dt>Jumlah item</dt><dd>{all.length}</dd></div>
        <div><dt>Tersedia</dt><dd>{all.filter(item => item.is_available).length}</dd></div>
        <div><dt>Habis</dt><dd>{all.filter(item => !item.is_available).length}</dd></div>
      </dl>
      <Inventory key={outlet.id} all={all} cats={cats} />
      </>}
    </div>
  );
}
