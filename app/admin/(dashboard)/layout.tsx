import "./owner.css";
import Link from "@/components/StaffLink";
import { redirect } from "next/navigation";
import NotRegistered from "@/components/NotRegistered";
import OutletSwitcher from "@/components/OutletSwitcher";
import { requireStaff } from "@/lib/staff";
import { signOut, switchOutlet } from "../actions";

const links = [
  { href: "/admin", label: "Menu" },
  { href: "/admin/categories", label: "Kategori" },
  { href: "/admin/nfc", label: "Meja & NFC" },
  { href: "/admin/laporan", label: "Laporan" },
  { href: "/admin/settings", label: "Tetapan" },
  {href:"/langgan",label:"Langganan"},
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, outlets, outlet } = await requireStaff();
  // Kru hanya guna skrin kru dan mod pelayan
  if (outlet && outlet.role !== "owner") redirect("/kru");

  return (
    <div className="staff-shell owner-shell min-h-dvh">
      <a href="#owner-content" className="owner-skip">Terus ke kandungan</a>
      <header className="border-b border-stone-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
          <a href="/admin" className="bm-logo" aria-label="BinaMenu · Kembali ke ringkasan"><img width="32" height="32" src="/binamenu-icon.svg" alt=""/>BinaMenu</a><div className="bm-store">{outlet ? <OutletSwitcher outlets={outlets.filter((o) => o.role === "owner")} current={outlet.id} action={switchOutlet} /> : <span className="font-bold">Bina Menu</span>}{outlet && <small>{outlet.plan}</small>}</div>
          <nav aria-label="Pengurusan kedai" className="flex flex-wrap gap-4 text-sm">
            {links.map((l,i) => (
              <Link key={l.href} href={l.href} className="text-stone-600 hover:text-orange-600">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={["M5 3h14v18H5z M9 8h6M9 12h6M9 16h3","M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z","M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3z M14 14h3v3h4v4M14 20v1M21 14v.5","M4 19v-5m5 5V9m5 10V5m5 14V8","M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z","M2 5h20v14H2z M2 10h20 M6 15h4"][i]}/>
                </svg>{l.label}
              </Link>
            ))}
            {(outlet?.plan === "smart" || outlet?.plan === "pro") && (
              <Link href="/admin/pos" className="text-stone-600 hover:text-orange-600"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M4 4h16v11H4zM12 15v5m-5 0h10M8 8h8m-8 3h5"/></svg>Kaunter POS</Link>
            )}
            {(outlet?.plan === "smart" || outlet?.plan === "pro") && (
              <a href="/kru" target="_blank" className="text-stone-600 hover:text-orange-600">
                <span aria-hidden="true">↗</span> Skrin kru
              </a>
            )}
          </nav>
          <form action={signOut} className="ml-auto">
            <button className="text-sm text-stone-500 hover:text-stone-900">Log keluar</button>
          </form>
        </div>
      </header>
      <main id="owner-content" className="mx-auto max-w-4xl px-4 py-6 print:max-w-none print:p-0">
        {outlet ? children : <NotRegistered email={user.email ?? ""} />}
      </main>
    </div>
  );
}
