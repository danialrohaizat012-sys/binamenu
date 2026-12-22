import Link from "next/link";
import { requireOwner } from "@/lib/staff";
import { formatPrice } from "@/lib/format";
import type { Category, MenuItem } from "@/lib/types";
import { toggleAvailable } from "../actions";

export default async function AdminMenuPage() {
  const { supabase, outlet } = await requireOwner();
  const [{ data: categories, error: categoryError }, { data: items, error: itemError }] = await Promise.all([
    supabase.from("categories").select("*").eq("outlet_id", outlet.id).order("sort_order").order("name"),
    supabase.from("menu_items").select("*").eq("outlet_id", outlet.id).order("sort_order").order("name"),
  ]);
  if (categoryError || itemError) return <p role="alert">Menu tidak dapat dimuatkan. <a className="underline" href="/admin">Cuba lagi</a></p>;
  const cats = (categories ?? []) as Category[];
  const all = (items ?? []) as MenuItem[];

  return (
    <div>
      <div className="bm-heading">
        <h1>Menu</h1>
        <Link href={"/m/" + outlet.slug} className="btn-secondary" target="_blank">Lihat menu ↗</Link>
        {cats.length > 0 && <Link href="/admin/items/new" className="btn-primary">+ Tambah item</Link>}
      </div>
      <dl className="bm-counts">
        <div><dt>Jumlah item</dt><dd>{all.length}</dd></div>
        <div><dt>Tersedia</dt><dd>{all.filter(item => item.is_available).length}</dd></div>
        <div><dt>Habis</dt><dd>{all.filter(item => !item.is_available).length}</dd></div>
      </dl>
      {all.length === 0 && <section className="bm-start">
        <div>
          <small>LANGKAH {cats.length ? "2" : "1"} DARIPADA 2</small>
          <h2>{cats.length ? "Tambah hidangan pertama" : "Sediakan menu pertama"}</h2>
          <p>{cats.length ? "Masukkan nama, harga dan gambar hidangan. Semak paparan pelanggan selepas menyimpan." : "Mulakan dengan kategori seperti Nasi, Lauk atau Minuman. Kemudian masukkan hidangan dan harga."}</p>
          <Link className="btn-primary" href={cats.length ? "/admin/items/new" : "/admin/categories"}>{cats.length ? "Tambah item" : "Tambah kategori"} →</Link>
        </div>
        <svg aria-hidden="true" viewBox="0 0 230 174" width="230">
          <circle cx="117" cy="89" r="81" fill="#ffe2d3"/>
          <g transform="rotate(-8 110 80)"><rect x="54" y="24" width="115" height="140" rx="14" fill="#efad91"/><rect x="54" y="18" width="115" height="140" rx="14" fill="white" stroke="#fbcdb9"/>
          <path d="M71 38h51" stroke="#242e40" strokeWidth="7" strokeLinecap="round"/>
          {[54,86,118].map(y=><g key={y}><rect x="69" y={y} width="24" height="24" rx="7" fill="#ffe6d9"/><path d={`M103 ${y+7}h47m-47 9h25`} stroke="#b0b9c6" strokeWidth="5" strokeLinecap="round"/></g>)}</g>
          <circle cx="164" cy="126" r="26" fill="#e53b13"/><path d="M153 126h22m-11-11v22" stroke="white" strokeWidth="4" strokeLinecap="round"/>
        </svg>
      </section>}
      <div className="space-y-6">
        {cats.map((cat) => {
          const catItems = all.filter((i) => i.category_id === cat.id);
          return (
            <section key={cat.id} className="rounded-xl bg-white p-4 shadow-sm">
              <h2 className="mb-2 font-semibold">
                {cat.name} <span className="text-sm font-normal text-stone-400">({catItems.length})</span>
              </h2>
              {catItems.length === 0 && <p className="py-2 text-sm text-stone-400">Belum ada item dalam kategori ini.</p>}
              <ul className="divide-y divide-stone-100">
                {catItems.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-2.5">
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image_url} alt="" className="h-12 w-12 rounded-lg object-cover" />
                    ) : (
                      <div className="h-12 w-12 rounded-lg bg-stone-100" />
                    )}
                    <Link href={`/admin/items/${item.id}`} className="min-w-0 flex-1 hover:text-orange-600">
                      <p className="truncate font-medium">
                        {item.name} {item.is_popular && "⭐"}
                      </p>
                      <p className="text-sm text-stone-500">{formatPrice(item.price)}</p>
                    </Link>
                    <form action={toggleAvailable}>
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="is_available" value={String(!item.is_available)} />
                      <button
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          item.is_available ? "bg-green-100 text-green-800" : "bg-stone-200 text-stone-600"
                        }`}
                        title="Klik untuk tukar"
                      >
                        {item.is_available ? "Ada" : "Habis"}
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
