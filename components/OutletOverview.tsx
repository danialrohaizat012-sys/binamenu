import Link from "next/link";

type Props = {
  name:string; plan:string; slug:string; categories:number; items:number; available:number;
  tables:number|null; today:number|null; pending:number|null;
};

export default function OutletOverview({name,plan,slug,categories,items,available,tables,today,pending}:Props){
  const ordering=["smart","pro"].includes(plan);
  const setup=[
    {title:"Kategori",value:categories,href:"/admin/categories",action:"Tambah kategori",hint:"Susun menu mengikut jenis hidangan, seperti Nasi, Lauk dan Minuman."},
    {title:"Item tersedia",value:available,href:items?"#inventory":"/admin/items/new",action:items?"Semak ketersediaan":"Tambah item pertama",hint:items?"Semua item ditanda habis. Semak stok sebelum membuka pesanan.":"Masukkan nama, harga dan gambar hidangan pertama anda."},
    ...(ordering?[{title:"Meja aktif",value:tables,href:"/admin/nfc",action:"Urus meja",hint:"Padankan kod QR dan tag NFC dengan meja pelanggan."}]:[])
  ];
  const next=setup.find(s=>!s.value);
  const metrics=ordering?[
    ["Pesanan hari ini",today,"Sejak 12 pagi · MYT","/admin/laporan"],
    ["Belum selesai",pending,"Buka skrin kru","/kru"],
    ["Meja aktif",tables,"Urus meja & NFC","/admin/nfc"]
  ] as const:[
    ["Kategori",categories,"Susun kategori","/admin/categories"],
    ["Item tersedia",available,"Semak menu","#inventory"],
    ["Item habis",items-available,"Semak stok","#inventory"]
  ] as const;
  return <section className="overview" aria-label="Ringkasan kedai">
    <div className="overview-title">
      <div><p>Ringkasan kedai · {plan}</p><h1>{name}</h1></div>
      <div className="overview-links">
        <a href={"/m/"+slug} target="_blank" rel="noopener" className="btn-secondary">Paparan pelanggan ↗</a>
        <Link href="/admin/settings" className="btn-secondary">Tetapan</Link>
      </div>
    </div>
    <div className="overview-stats">
      {metrics.map(([label,value,caption,url],i)=><Link key={label} href={url}>
        <span>{label}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
          <path d={["M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6M9 12h4","M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2","M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z"][i]}/>
        </svg>
        <strong>{value??"—"}</strong><small>{value===null?"Data tidak tersedia":caption} ↗</small>
      </Link>)}
    </div>
    {next&&<div className="overview-guide">
      <div><p>Persediaan kedai · {setup.filter(s=>!!s.value).length} / {setup.length}</p>
      <h2>{next.value===null?"Semak status meja":next.action}</h2>
      <div>{next.value===null?"Bilangan meja belum dapat dimuatkan.":next.hint}</div>
      <Link href={next.href}>{next.action} →</Link></div>
      <ol>{setup.map((s,i)=><li key={s.title}><Link href={i===1&&!categories?"/admin/categories":s.href}>
        <span data-ready={!!s.value}>{s.value?"✓":i+1}</span>{s.title}<b>{s.value??"—"}</b>
      </Link></li>)}</ol>
    </div>}
    <div className="overview-links">
      <Link href="/admin/categories">Urus kategori</Link>
      <Link href="/admin/nfc">Meja &amp; kod QR</Link>
      <Link href="/admin/laporan">Laporan mingguan</Link>
      {ordering&&<Link href="/kru/pesan">Ambil pesanan →</Link>}
    </div>
  </section>;
}
