import OutletOverview from "@/components/OutletOverview";
import { startOfTodayMyt } from "@/lib/time";
import Link from "next/link";
import { requireStaff } from "@/lib/staff";
import Inventory from "@/components/Inventory";
import type { Category, MenuItem } from "@/lib/types";


export default async function AdminMenuPage() {
  const { supabase, outlet } = await requireStaff();
  // Layout displays onboarding or redirects crew before showing owner content.
  if (outlet?.role !== "owner") return null;
  const ordering=["smart","pro"].includes(outlet.plan);
  const [{ data: categories, error: categoryError }, { data: items, error: itemError },tables,today,pending,first,history] = await Promise.all([
    supabase.from("categories").select("*").eq("outlet_id", outlet.id).order("sort_order").order("name"),
    supabase.from("menu_items").select("*").eq("outlet_id", outlet.id).order("sort_order").order("name"),
    ordering ? supabase.from("dining_tables").select("id",{count:"exact",head:true}).eq("outlet_id",outlet.id).eq("is_active",true) : null,
    ordering ? supabase.from("orders").select("id",{count:"exact",head:true}).eq("outlet_id",outlet.id).gte("created_at",startOfTodayMyt().toISOString()) : null,
    ordering ? supabase.from("orders").select("id",{count:"exact",head:true}).eq("outlet_id",outlet.id).eq("status","baru") : null,
    ordering?supabase.from("dining_tables").select("code,label").eq("outlet_id",outlet.id).eq("is_active",true).order("sort_order").limit(1).maybeSingle():null,
    ordering?supabase.from("orders").select("id",{head:true,count:"exact"}).eq("outlet_id",outlet.id):null,
  ]);
  if (categoryError || itemError) return <p role="alert">Menu tidak dapat dimuatkan. <a className="underline" href="/admin">Cuba lagi</a></p>;
  const cats = (categories ?? []) as Category[];
  const all = (items ?? []) as MenuItem[];

  return (
    <div>
      <OutletOverview name={outlet.name} plan={outlet.plan} slug={outlet.slug} categories={cats.length}
        items={all.length} available={all.filter(i=>i.is_available).length} tables={tables?.count??null}
        today={today?.count??null} pending={pending?.count??null}/>
      <nav className="owner-shortcuts" aria-label="Tindakan pantas">
        {ordering && <Link href="/admin/pos"><strong>Kaunter POS →</strong><small>Bil siap, syif dan resit</small></Link>}
        {ordering && <a href="/kru" target="_blank" rel="noopener"><strong>Skrin kru ↗</strong><small>{pending?.count == null ? "Semak pesanan" : pending.count ? pending.count + " belum selesai" : "Tiada pesanan tertunda"}</small></a>}
        <a href="#inventory"><strong>Urus menu ↓</strong><small>{all.length ? all.filter(i=>!i.is_available).length+" item habis" : "Persediaan hidangan"}</small></a>
      </nav>
      {ordering&&history?.count===0&&first?.data&&all.some(i=>i.is_available)&&<section className="mb-5 rounded-2xl bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">Terima pesanan pertama</h2>
        <p>1. Buka skrin kru dan hidupkan loceng.</p>
        <a className="btn-primary" href="/kru" target="_blank" rel="noopener">Buka skrin kru ↗</a>
        <p>2. Semak menu Meja {first.data.label} atau cetak QR di Meja &amp; NFC. Pesanan yang dihantar akan masuk ke laporan sebenar.</p>
        <a className="block underline" href={"/t/"+first.data.code} target="_blank" rel="noopener">Lihat menu meja ↗</a>
        <p>3. Semak nombor meja pada skrin kru dan tandakan selesai selepas dihidang.</p>
      </section>}
      <div id="inventory" tabIndex={-1} className="bm-heading">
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
