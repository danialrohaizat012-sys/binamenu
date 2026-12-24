import { simulatePreview } from "@/lib/preview";
import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
async function approve(f: FormData) {
  "use server";
  if (simulatePreview())
    redirect(
      "https://websitebinamenu-git-p0-manual-subscription-bina-lab.vercel.app/pratonton.html",
    );
  if (!f.has("checked")) return;
  const db = await createClient();
  const { error } = await db.rpc("bm_ops", {
    p_id: f.get("id"),
    p_amount: Number(f.get("amount")),
    p_ref: String(f.get("ref")).trim(),
  });
  redirect("/operasi?hasil=" + (error ? "gagal" : "ok"));
}
type Pending = {
  id: string;
  amount: number;
  shipping: number;
  renewal: string | null;
  cart: { name: string; plan: string; qty: number; tables?: number }[];
};
export default async function Ops({
  searchParams,
}: {
  searchParams: Promise<{ hasil?: string }>;
}) {
  const db = await createClient();
  if (!(await db.auth.getUser()).data.user) redirect("/admin/login");
  const { data, error } = await db.rpc("bm_ops");
  if (error) notFound();
  const proofs = await db.rpc("bm_proofs", {
    p_ids: data.map((x: Pending) => x.id),
  });
  const { hasil } = await searchParams;
  return (
    <main className="mx-auto max-w-3xl p-5 space-y-5">
      <div className="flex items-center gap-3 font-bold">
        <img width="32" height="32" src="/binamenu-icon.svg" alt="" />
        BinaMenu · Operasi
      </div>
      <h1 className="text-2xl font-bold">Pengesahan pindahan bank</h1>
      <p>
        Semak kredit dalam penyata bank. Jangan luluskan berdasarkan gambar
        resit sahaja. Semak alamat dan kawasan pos dengan pembeli.
      </p>
      {hasil && (
        <p role="status">
          {hasil === "ok"
            ? "Pindahan direkod dan akses dikemas kini."
            : "Gagal. Semak jumlah, rujukan unik dan hak akses."}
        </p>
      )}
      {!data.length && <p>Tiada pindahan menunggu semakan.</p>}
      {(data as Pending[]).map((r) => (
        <form
          action={approve}
          key={r.id}
          className="bg-white rounded-2xl p-6 shadow space-y-4"
        >
          <h2 className="font-bold">
            {r.renewal ? "Pembaharuan" : "Tempahan baharu"} · RM{r.amount}
          </h2>
          <p className="break-all">{r.id}</p>
          {proofs.error ? (
            <p role="alert">Gagal menyemak resit</p>
          ) : proofs.data?.some(
              (x: { request_id: string }) => x.request_id === r.id,
            ) ? (
            <a
              className="block underline font-semibold"
              href={"/resit/" + r.id}
              target="_blank"
              rel="noopener noreferrer"
            >
              Lihat resit pindahan ↗
            </a>
          ) : (
            <p>Belum ada resit dalam aplikasi</p>
          )}
          {r.cart.map((x, i) => (
            <p key={i}>
              {x.name} · {x.plan.toUpperCase()} · {x.qty} kad ·{" "}
              {x.tables ?? "—"} meja
            </p>
          ))}
          <p>Pos RM{r.shipping}</p>
          <input type="hidden" name="id" value={r.id} />
          <label className="block">
            Jumlah diterima (RM)
            <input
              required
              className="input"
              type="number"
              name="amount"
              step=".01"
              min="1"
            />
          </label>
          <label className="block">
            Rujukan transaksi bank
            <input
              className="input"
              required
              name="ref"
              minLength={4}
              maxLength={100}
            />
          </label>
          <label className="block">
            <input name="checked" type="checkbox" required /> Saya sudah
            padankan wang masuk dengan tempahan ini.
          </label>
          <button className="btn-primary">Sahkan dan aktifkan sebulan</button>
        </form>
      ))}
    </main>
  );
}
