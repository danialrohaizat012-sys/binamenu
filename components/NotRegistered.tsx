export default function NotRegistered({email}:{email:string}){
 return <section className="rounded-2xl bg-white p-6 space-y-4">
 <h1 className="text-xl font-bold">Selamat datang ke BinaMenu</h1>
 <p>Belum ada kedai untuk {email}. Semak status tempahan atau minta pemilik kedai sahkan akses kru.</p>
 <a className="btn-primary" href="https://binamenu.my">BinaMenu</a>
 <a className="block underline" href="https://wa.me/601116196474">Bantuan BinaLab</a></section>
}
