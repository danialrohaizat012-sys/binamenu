import UploadProof from "@/components/UploadProof";
import { proofImage } from "@/lib/proof";

async function upload(f: FormData) {
  "use server";
  if (simulatePreview())
    redirect(
      "https://websitebinamenu-git-p0-manual-subscription-bina-lab.vercel.app/pratonton.html",
    );
  const db = await createClient();
  if (!(await db.auth.getUser()).data.user) redirect("/admin/login");
  const file = f.get("proof");
  if (!(file instanceof File) || !file.size || file.size > 4194304)
    redirect("/langgan?resit=format");
  let jpeg: Buffer;
  try {
    jpeg = await proofImage(Buffer.from(await file.arrayBuffer()));
  } catch {
    redirect("/langgan?resit=format");
  }
  const { error } = await db.rpc("bm_upload_proof", {
    p_id: f.get("id"),
    p_jpeg: jpeg.toString("base64"),
  });
  redirect("/langgan?resit=" + (error ? "gagal" : "ok"));
}
import { simulatePreview } from "@/lib/preview";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OUTLET_COOKIE } from "@/lib/staff";

type Row = { name: string; plan: string; qty: number; tables?: number };
type Receipt = {
  renewal?: string;
  id: string;
  cart: Row[];
  shipping: number;
  amount: number;
  activated_at: string | null;
  outlet_ids: string[] | null;
};
async function basket() {
  const [ship, items] = ((await cookies()).get("bm_cart")?.value || "0|").split(
    "|",
  );
  const cart = (items || "")
    .split(",")
    .filter(Boolean)
    .map((i) => ({
      name: "",
      plan: i.split(":")[0],
      qty: Number(i.split(":")[1]),
    }));
  return { cart, shipping: Number(ship) };
}
async function book(f: FormData) {
  "use server";
  if (simulatePreview())
    redirect(
      "https://websitebinamenu-git-p0-manual-subscription-bina-lab.vercel.app/pratonton.html",
    );
  const { cart, shipping } = await basket();
  if (!cart.length) redirect("/langgan");
  cart.forEach((o, i) => {
    Object.assign(o, {
      tables: o.plan === "lite" ? 0 : Number(f.get("tables" + i)),
    });
    o.name = String(f.get("name" + i) || "").trim();
  });
  const db = await createClient();
  const { data, error } = await db.rpc("bm_request", {
    p_cart: cart,
    p_shipping: shipping,
  });
  if (error || !data) redirect("/langgan?baru=1&gagal=1");
  (await cookies()).delete("bm_cart");
  redirect("/langgan");
}
async function manage(f: FormData) {
  "use server";
  if (simulatePreview())
    redirect(
      "https://websitebinamenu-git-p0-manual-subscription-bina-lab.vercel.app/pratonton.html",
    );
  const db = await createClient();
  const cancel = f.has("cancel");
  if (cancel && !f.has("unpaid")) return;
  const { error } = await db.rpc(cancel ? "bm_cancel" : "bm_renew", {
    p_id: f.get("id"),
  });
  redirect("/langgan" + (error ? "?gagal=1" : ""));
}
async function start(f: FormData) {
  "use server";
  if (simulatePreview())
    redirect(
      "https://websitebinamenu-git-p0-manual-subscription-bina-lab.vercel.app/pratonton.html",
    );
  const db = await createClient(),
    id = String(f.get("id"));
  const { data } = await db.rpc("my_outlets");
  if (
    !data?.some(
      (o: { id: string; role: string }) => o.id === id && o.role === "owner",
    )
  )
    redirect("/langgan");
  (await cookies()).set(OUTLET_COOKIE, id, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    maxAge: 31536000,
  });
  redirect("/admin");
}
export default async function Subscribe({
  searchParams,
}: {
  searchParams: Promise<{ baru?: string; gagal?: string; resit?: string }>;
}) {
  const params = await searchParams;
  const db = await createClient(),
    user = (await db.auth.getUser()).data.user;
  const { cart, shipping } = await basket();
  const { data, error } = user
    ? await db.rpc("bm_request")
    : { data: null, error: null };
  const r = data as Receipt | null;
  const owned = user
    ? ((await db.rpc("my_outlets")).data ?? []).filter(
        (o: { role: string }) => o.role === "owner",
      )
    : [];
  const terms = owned.length
    ? (
        await db
          .from("outlets")
          .select("id,name,paid_until")
          .in(
            "id",
            owned.map((o: { id: string }) => o.id),
          )
      ).data
    : null;
  const pending = r && !r.activated_at;
  const proof =
    pending && r ? await db.rpc("bm_proofs", { p_ids: [r.id] }) : null;
  const form = cart.length > 0 && !pending && (!r || params.baru === "1");
  const total = cart.reduce(
    (a, b) =>
      a + b.qty * 20 + (b.plan === "lite" ? 29 : b.plan === "smart" ? 69 : 99),
    shipping,
  );
  const help = "https://wa.me/601116196474";
  return (
    <main className="bm-subscription mx-auto max-w-xl p-5 text-slate-900">
      <div className="flex items-center gap-2 py-5 font-bold text-xl">
        <img src="/binamenu-icon.svg" width="34" height="34" alt="" />
        BinaMenu
      </div>
      <section className="rounded-2xl bg-white p-6 shadow space-y-5">
        {(form||pending||r)&&!error&&<ol aria-label="Proses langganan" className="bm-steps">{["Tempahan","Bayaran","Disahkan"].map((label,i)=>{const step=form?0:pending?1:2;return <li key={label} aria-current={i===step?"step":undefined} data-done={i<step}>{i<step?"✓":i+1} {label}</li>})}</ol>}
        <h1 className="text-2xl font-bold">
          {pending
            ? "Menunggu pengesahan bayaran"
            : form
              ? "Semak tempahan"
              : r
                ? "Tempahan disahkan"
                : "Langganan kedai"}
        </h1>
        {r?.renewal && <p>Pembaharuan sebulan</p>}
        {user && <p className="break-all">{user.email}</p>}
        {(error || params.gagal) && (
          <p role="alert">
            Tempahan tidak dapat disahkan. Semak pengesahan e-mel dan cuba lagi
            sebelum membuat bayaran.
          </p>
        )}
        {form && !error ? (
          <form action={book} className="space-y-4">
            {cart.map((o, i) => (
              <fieldset key={i} className="block">
                Outlet {i + 1} · {o.plan.toUpperCase()} · {o.qty} kad
                {user && (
                  <input
                    className="input mt-2"
                    name={"name" + i}
                    required
                    maxLength={80}
                    aria-label="Nama restoran"
                    placeholder="Nama restoran dan cawangan"
                  />
                )}
                {user && o.plan !== "lite" && (
                  <label>
                    Bilangan meja termasuk meja QR tanpa kad
                    <input
                      name={"tables" + i}
                      className="input"
                      type="number"
                      min="1"
                      max="200"
                      required
                    />
                  </label>
                )}
              </fieldset>
            ))}
            <p>
              Pos RM{shipping} · <b>Jumlah RM{total}</b> · Kemudian RM
              {total - shipping - cart.reduce((s, x) => s + x.qty * 20, 0)}
              /bulan
            </p>
            <p>
              Bayar melalui pindahan bank selepas BinaLab mengesahkan butiran di
              WhatsApp. Tiada caj automatik. Nama kedai diisi selepas log masuk.
            </p>
            {user ? (
              <button className="btn-primary w-full">
                Dapatkan rujukan tempahan
              </button>
            ) : (
              <>
                <a className="btn-primary w-full" href="/akses">
                  Daftar akaun pemilik
                </a>
                <a className="block underline" href="/admin/login?langgan=1">
                  Log masuk untuk teruskan
                </a>
              </>
            )}
          </form>
        ) : r ? (
          <>
            {r.cart.map((o, i) => (
              <p key={i}>
                {o.name} · {o.plan.toUpperCase()} · {o.qty} kad{" "}
                {o.tables ? "· " + o.tables + " meja" : ""}
              </p>
            ))}
            <p>
              RM{r.amount} ·{" "}
              {r.shipping
                ? "Pos RM" + r.shipping
                : r.cart.some((c) => c.qty)
                  ? "Ambil sendiri"
                  : "Tanpa kad"}
            </p>
            <p className="break-all">Rujukan {r.id}</p>
            {pending ? (
              <>
                {cart.length > 0 && (
                  <p>
                    Anda masih ada tempahan terdahulu. Hubungi kami untuk ubah
                    butiran sebelum membayar.
                  </p>
                )}
                <p>
                  Sahkan akaun bank dan alamat penghantaran dengan BinaLab.
                  Selepas membayar, muat naik resit di bawah. Selepas semakan,
                  kembali ke halaman ini untuk membuka kedai.
                </p>
                <a
                  className="btn-primary"
                  href={
                    help +
                    "?text=" +
                    encodeURIComponent(
                      "Salam, sila sahkan tempahan BinaMenu " +
                        r.id +
                        " RM" +
                        r.amount +
                        " dan butiran pindahan bank.",
                    )
                  }
                >
                  Semak butiran bank di WhatsApp
                </a>
                <form
                  key={proof?.data?.[0]?.submitted_at ?? "new"}
                  action={upload}
                  className="border rounded-xl p-4 space-y-3"
                >
                  <input type="hidden" name="id" value={r.id} />
                  {proof?.error ? (
                    <p role="alert">
                      Status resit tidak tersedia. Muat semula sebelum mencuba
                      lagi.
                    </p>
                  ) : (
                    <>
                      {proof?.data?.length > 0 && (
                        <p role="status">
                          Resit diterima · Menunggu semakan bank. Jangan bayar
                          lagi.{" "}
                          <a
                            className="underline"
                            target="_blank"
                            rel="noopener noreferrer"
                            href={"/resit/" + r.id}
                          >
                            Lihat resit
                          </a>
                        </p>
                      )}
                      {params.resit === "format" && (
                        <p role="alert">
                          Imej tidak sah atau terlalu besar. Cuba tangkap layar
                          JPG atau PNG sehingga 4 MB.
                        </p>
                      )}
                      {params.resit === "gagal" && (
                        <p role="alert">
                          Resit gagal disimpan. Semak status tempahan dan cuba
                          lagi.
                        </p>
                      )}
                      <UploadProof replace={!!proof?.data?.length} />
                    </>
                  )}
                </form>
                <a href="/langgan" className="block underline">
                  Semak status bayaran
                </a>
                {!proof?.data?.length && !proof?.error && (
                  <details>
                    <summary>Batalkan tempahan belum dibayar</summary>
                    <form action={manage}>
                      <input type="hidden" name="id" value={r.id} />
                      <label>
                        <input type="checkbox" required name="unpaid" /> Saya
                        belum membuat pindahan bank.
                      </label>
                      <button className="block underline" name="cancel">
                        Batalkan tempahan
                      </button>
                    </form>
                  </details>
                )}
              </>
            ) : (
              r.outlet_ids?.map((id, i) => (
                <form key={id} action={start}>
                  <input name="id" type="hidden" value={id} />
                  <button className="btn-primary">Buka {r.cart[i].name}</button>
                </form>
              ))
            )}
          </>
        ) : (
          <p>
            Tiada tempahan baharu di sini. Untuk kedai sedia ada, semak
            dashboard atau hubungi BinaLab.
          </p>
        )}
        {terms
          ?.filter((t) => t.paid_until)
          .map((t) => (
            <form className="border-t pt-4" action={manage} key={t.id}>
              <b>{t.name}</b>
              <p>
                Akses sehingga{" "}
                {new Date(t.paid_until).toLocaleString("ms-MY", {
                  timeZone: "Asia/Kuala_Lumpur",
                })}{" "}
                MYT
              </p>
              <input type="hidden" name="id" value={t.id} />
              {!pending && (
                <button className="btn-primary">
                  Mohon pembaharuan sebulan
                </button>
              )}
            </form>
          ))}
        <a href="https://binamenu.my/#harga" className="block underline">
          Lihat pakej
        </a>
        <a href={help} className="block underline">
          Bantuan BinaLab
        </a>
        {!user && (
          <a className="block underline" href="/admin/login?langgan=1">
            Log masuk untuk semak tempahan
          </a>
        )}
        {user && (
          <a href="/admin" className="block underline">
            Dashboard
          </a>
        )}
      </section>
    </main>
  );
}
