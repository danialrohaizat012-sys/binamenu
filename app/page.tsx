export default function Home() {
  return <main className="bm-entry">
    <section>
      <img src="/binamenu-icon.svg" width="54" height="54" alt="" />
      <h1>BinaMenu</h1>
      <p>Untuk lihat menu, sentuh kad NFC atau imbas kod QR di meja anda.</p>
      <hr className="my-6 border-stone-200" />
      <h2 className="font-bold">Pemilik dan kru restoran</h2>
      <a href="/admin/login" className="btn-primary mt-3 w-full">Log masuk kedai</a>
      <a href="https://binamenu.my" className="mt-3 block py-3 text-center font-semibold text-emerald-800">Kenali BinaMenu ↗</a>
    </section>
  </main>
}
