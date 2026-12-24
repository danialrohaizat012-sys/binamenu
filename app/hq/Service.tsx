"use client";

import { useState } from "react";

const shipLabels = { pending: "Menunggu", sent: "Dalam perjalanan", delivered: "Diterima" };
const ticketLabels = { open: "Baharu", working: "Dalam tindakan", closed: "Selesai" };
const roles = { admin: "Pentadbir", finance: "Kewangan", support: "Sokongan" };
type Shipment = { id: string; customer: string; qty: number; tracking: string; status: keyof typeof shipLabels };
type Ticket = { id: string; customer: string; title: string; priority: "high" | "normal"; status: keyof typeof ticketLabels };
type Staff = { id: string; name: string; active: boolean; role: keyof typeof roles };
type Data = {
  customers: { id: string; name: string }[];
  shipments: Shipment[];
  stock: number;
  tickets: Ticket[];
  team: Staff[];
  logs: { id: string; text: string; date: string }[];
};
type Props = { tab: string; data: Data; act: (action: string, payload: any) => void };
const number = (n: number) => n.toLocaleString("ms-MY");

function StaffEditor({ person, act }: { person: Staff; act: Props["act"] }) {
  const [role, setRole] = useState(person.role);
  const [active, setActive] = useState(person.active);
  const dirty = role !== person.role || active !== person.active;
  return <form className="stack" onSubmit={e => {
    e.preventDefault();
    if (dirty) act("staff", { id: person.id, role, active });
  }}>
    <div className="row"><strong>{person.name}</strong><span className="badge">{person.active ? "Aktif" : "Digantung"}</span></div>
    <div className="row">
      <select aria-label={"Peranan " + person.name} value={role} onChange={e => setRole(e.target.value as Staff["role"])}>
        {Object.entries(roles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <select aria-label={"Akses " + person.name} value={String(active)} onChange={e => setActive(e.target.value === "true")}>
        <option value="true">Aktif</option><option value="false">Digantung</option>
      </select>
    </div>
    {dirty && <div className="row">
      <button type="button" onClick={() => { setRole(person.role); setActive(person.active); }}>Batal</button>
      <button className="primary">Simpan akses</button>
    </div>}
  </form>;
}

export default function Service({ tab, data, act }: Props) {
  const [query, setQuery] = useState("");
  const [shipping, setShipping] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState(false);
  const [audit, setAudit] = useState("");
  const customer = (id: string) => data.customers.find(c => c.id === id)?.name ?? id;
  const selector = <label>Pelanggan
    <select required name="customer" defaultValue="">
      <option value="" disabled>Pilih pelanggan</option>
      {data.customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  </label>;
  const matches = (value: string) => value.toLowerCase().includes(query.trim().toLowerCase());
  const search = <input aria-label="Cari rekod" type="search" value={query} onChange={e => setQuery(e.target.value)}
    placeholder={tab === "support" ? "Cari tiket atau pelanggan" : "Cari pelanggan atau nombor jejak"} />;
  const stats = (pairs: [string, number][]) => <div className="stats">
    {pairs.map(([label, count]) => <div className="metric" key={label}><span>{label}</span><strong>{number(count)}</strong></div>)}
  </div>;

  if (tab === "nfc") {
    const pending = data.shipments.filter(x => x.status === "pending");
    const visible = data.shipments.filter(x => (!shipping || x.status === shipping) && matches([customer(x.customer), x.id, x.tracking].join(" ")));
    return <div className="stack">
      {stats([["Kad tersedia", data.stock], ["Kad untuk dibungkus", pending.reduce((sum, x) => sum + x.qty, 0)], ["Dalam perjalanan", data.shipments.filter(x => x.status === "sent").length]])}
      <div className="grid">
        <form className="panel stack" onSubmit={e => {
          e.preventDefault();
          const qty = Number(new FormData(e.currentTarget).get("qty"));
          if (Number.isInteger(qty) && qty > 0 && qty <= 99999) {
            act("stock", { qty });
            e.currentTarget.reset();
          }
        }}>
          <h2>Terima stok</h2>
          <label>Bilangan kad masuk<input type="number" inputMode="numeric" required min={1} max={99999} name="qty" placeholder="100" /></label>
          <button>Tambah stok</button>
        </form>
        <form className="panel stack" onSubmit={e => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const qty = Number(f.get("qty"));
          if (Number.isInteger(qty) && qty > 0 && qty <= Math.min(99999, data.stock) && f.get("customer")) {
            act("shipNew", { customer: f.get("customer"), qty });
            e.currentTarget.reset();
          }
        }}>
          <h2>Tempahan NFC</h2>
          {selector}
          <label>Bilangan kad<input type="number" inputMode="numeric" required min={1} max={Math.min(99999, data.stock)} name="qty" placeholder="25" /></label>
          <small className="muted">{data.stock ? "Baki tersedia ditolak apabila tempahan dibuat." : "Tambah stok sebelum membuat tempahan."}</small>
          <button className="primary" disabled={!data.stock || !data.customers.length}>Buat tempahan</button>
        </form>
      </div>
      <section className="panel stack">
        <h2>Penghantaran</h2>
        <div className="row">{search}
          <select aria-label="Status penghantaran" value={shipping} onChange={e => setShipping(e.target.value)}>
            <option value="">Semua status</option>
            {Object.entries(shipLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {!visible.length && <p className="muted">Tiada penghantaran sepadan.</p>}
        {visible.map(x => <article key={x.id} className="stack">
          <div className="row"><strong>{customer(x.customer)} · {x.qty} kad</strong><span className="badge">{shipLabels[x.status]}</span></div>
          <small className="muted" style={{ overflowWrap: "anywhere" }}>{x.id}{x.tracking && " · " + x.tracking}</small>
          {x.status === "pending" && <form className="row" onSubmit={e => {
            e.preventDefault();
            const tracking = String(new FormData(e.currentTarget).get("tracking") ?? "").trim();
            if (tracking) act("ship", { id: x.id, tracking, status: "sent" });
          }}>
            <input name="tracking" aria-label={"Nombor jejak " + x.id} placeholder="Nombor jejak" required maxLength={64} pattern=".*\S.*" />
            <button>Tandakan dihantar</button>
          </form>}
          {x.status === "sent" && <button onClick={() => act("ship", { id: x.id, tracking: x.tracking, status: "delivered" })}>Sahkan penerimaan</button>}
        </article>)}
      </section>
    </div>;
  }

  if (tab === "support") {
    const active = data.tickets.filter(x => x.status !== "closed");
    const visible = data.tickets.filter(x => (!status || x.status === status) && (!priority || x.priority === "high") && matches([customer(x.customer), x.id, x.title].join(" ")))
      .sort((a,b) => Number(a.status === "closed") - Number(b.status === "closed") || Number(b.priority === "high") - Number(a.priority === "high"));
    return <div className="stack">
      {stats([["Belum selesai", active.length], ["Keutamaan tinggi", active.filter(x => x.priority === "high").length], ["Selesai", data.tickets.length - active.length]])}
      <form className="panel stack" onSubmit={e => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const title = String(f.get("title") ?? "").trim();
        if (title && f.get("customer")) {
          act("ticketNew", { customer: f.get("customer"), title, priority: f.get("priority") });
          e.currentTarget.reset(); setQuery(""); setStatus(""); setPriority(false);
        }
      }}>
        <h2>Tiket baharu</h2>
        <div className="row">{selector}
          <label>Keutamaan<select name="priority"><option value="normal">Biasa</option><option value="high">Tinggi</option></select></label>
        </div>
        <label>Ringkasan masalah<input name="title" required maxLength={160} pattern=".*\S.*" placeholder="Contohnya, menu meja 8 tidak dibuka" /></label>
        <button disabled={!data.customers.length} className="primary">Buka tiket</button>
      </form>
      <section className="panel stack">
        <h2>Senarai tiket</h2>
        <div className="row">{search}
          <select aria-label="Status tiket" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            {Object.entries(ticketLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button aria-pressed={priority} onClick={() => setPriority(!priority)}>{priority ? "✓ " : ""}Keutamaan tinggi sahaja</button>
        </div>
        {!visible.length && <p className="muted">Tiada tiket sepadan.</p>}
        {visible.map(x => <article className="stack" key={x.id}>
          <small className="muted">{x.id} · {customer(x.customer)} · {x.priority === "high" ? "Tinggi" : "Biasa"}</small>
          <strong style={{ overflowWrap: "anywhere" }}>{x.title}</strong>
          <div className="row"><span className="badge">{ticketLabels[x.status]}</span>
            <button onClick={() => act("ticket", { id: x.id, status: x.status === "open" ? "working" : x.status === "working" ? "closed" : "open" })}>
              {x.status === "open" ? "Mula tindakan" : x.status === "working" ? "Tandakan selesai" : "Buka semula"}
            </button>
          </div>
        </article>)}
      </section>
    </div>;
  }

  const owner = data.team.find(x => x.role === "admin");
  const logs = data.logs.filter(x => (x.date + " " + x.text).toLowerCase().includes(audit.trim().toLowerCase()));
  return <div className="stack">
    {stats([["Ahli pasukan", data.team.length], ["Akses aktif", data.team.filter(x => x.active).length], ["Digantung", data.team.filter(x => !x.active).length]])}
    <div className="grid">
      <section className="panel stack">
        <h2>Akses pasukan</h2>
        {data.team.map(x => x.id === owner?.id
          ? <div key={x.id} className="row"><strong>{x.name}</strong><span className="badge">Pentadbir utama · Dilindungi</span></div>
          : <StaffEditor key={[x.id, x.role, x.active].join("-")} person={x} act={act}/>)}
      </section>
      <section className="panel stack">
        <h2>Log aktiviti</h2>
        <input aria-label="Cari aktiviti" type="search" value={audit} onChange={e => setAudit(e.target.value)} placeholder="Cari tindakan atau tarikh" />
        {!logs.length && <p className="muted">Tiada aktiviti sepadan.</p>}
        {logs.map(x => <div key={x.id} style={{ overflowWrap: "anywhere" }}><small className="muted">{x.date}</small><div>{x.text}</div></div>)}
      </section>
    </div>
  </div>;
}
