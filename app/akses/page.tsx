import {simulatePreview,qaOrigin} from "@/lib/preview";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";

async function submit(f: FormData) {
  "use server";
  if(simulatePreview()) redirect("https://websitebinamenu-git-p0-manual-subscription-bina-lab.vercel.app/pratonton.html");
  const db = await createClient(),
    mode = f.get("mode"),
    email = String(f.get("email") || "").trim(),
    password = String(f.get("password") || "");
  const url = (qaOrigin() ?? "https://app.binamenu.my") + "/akses/sahkan";
  if (mode === "lupa") {
    const { error } = await db.auth.resetPasswordForEmail(email, {
      redirectTo: url + "?reset=1",
    });
    if (error) redirect("/akses?mod=lupa&msg=gagal");
    redirect("/akses?mod=lupa&msg=emel");
  }
  if (password.length < 10 || password !== f.get("repeat"))
    redirect(
      "/akses?mod=" + (mode === "tukar" ? "tukar" : "daftar") + "&msg=padan",
    );
  if (mode === "tukar") {
    if (!(await db.auth.getUser()).data.user)
      redirect("/akses?mod=lupa&msg=tamat");
    const { error } = await db.auth.updateUser({ password });
    if (error) redirect("/akses?mod=tukar&msg=gagal");
    await db.auth.signOut();
    redirect("/admin/login");
  }
  if (mode !== "daftar") redirect("/akses");
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: url },
  });
  if (error) redirect("/akses?msg=gagal");
  redirect(data.session ? "/langgan?baru=1" : "/akses?msg=emel");
}
export default async function Access({
  searchParams,
}: {
  searchParams: Promise<{ mod?: string; msg?: string }>;
}) {
  const { mod, msg } = await searchParams,
    forgot = mod === "lupa",
    reset = mod === "tukar";
  const cart = (await cookies()).has("bm_cart");
  return (
    <main className="bm-entry">
      <form
        action={submit}
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow space-y-4"
      >
        <img src="/binamenu-icon.svg" width="42" height="42" alt="BinaMenu" />
        <h1>
          {forgot
            ? "Lupa kata laluan"
            : reset
              ? "Kata laluan baharu"
              : "Daftar akaun BinaMenu"}
        </h1>
        {msg && (
          <p role="status">
            {msg === "emel"
              ? "Jika layak, pautan dihantar ke e-mel anda. Buka dalam pelayar ini. Semak spam atau log masuk jika sudah berdaftar."
              : msg === "tamat"
                ? "Pautan tidak sah atau tamat. Minta pautan baharu."
                : msg === "padan"
                  ? "Masukkan dua kata laluan yang sama, sekurang-kurangnya 10 aksara."
                  : "Tidak berjaya. Semak butiran atau cuba lagi kemudian."}
          </p>
        )}
        <input
          type="hidden"
          name="mode"
          value={forgot ? "lupa" : reset ? "tukar" : "daftar"}
        />
        {!reset && (
          <label className="block">
            E-mel
            <input
              className="input"
              type="email"
              autoComplete="email"
              name="email"
              required
            />
          </label>
        )}
        {!forgot &&
          ["password", "repeat"].map((name, i) => (
            <label key={name} className="block">
              {i ? "Ulang kata laluan" : "Kata laluan · minimum 10 aksara"}
              <input
                name={name}
                type="password"
                className="input"
                autoComplete="new-password"
                minLength={10}
                required
              />
            </label>
          ))}
        <button className="btn-primary w-full">
          {forgot
            ? "Hantar pautan pemulihan"
            : reset
              ? "Simpan kata laluan"
              : "Daftar dan teruskan"}
        </button>
        <a
          className="block underline"
          href={cart ? "/admin/login?langgan=1" : "/admin/login"}
        >
          Sudah ada akaun? Log masuk
        </a>
      </form>
    </main>
  );
}
