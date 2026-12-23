import PasswordField from "@/components/PasswordField";
import { signIn } from "../actions";
import Notice from "@/components/Notice";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; langgan?:string }> }) {
  const { error,langgan } = await searchParams;
  return (
    <main className="bm-entry">
      <form action={signIn} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow">
        <img src="/binamenu-icon.svg" width="44" height="44" alt="BinaMenu" /><h1>Log masuk kedai</h1>
        <p className="mb-5 text-sm text-stone-500">Akses untuk pemilik dan kru restoran.</p>
        <Notice error={error} />
        <label className="mb-3 block text-sm font-medium">
          E-mel
          <input name="email" type="email" required autoComplete="email" className="input mt-1" />
        </label>
        <PasswordField/><input type="hidden" name="langgan" value={langgan==="1"?"1":""}/><a className="block underline mb-4" href="/akses?mod=lupa">Lupa kata laluan?</a>
        <button className="btn-primary w-full">Log masuk</button>
      <a className="mt-3 block py-3 text-center text-sm font-semibold text-emerald-800" href="/akses">Daftar akaun</a><a className="block text-center" href="https://binamenu.my">Kembali ke BinaMenu</a></form>
    </main>
  );
}
