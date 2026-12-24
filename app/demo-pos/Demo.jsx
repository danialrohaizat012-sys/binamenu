"use client";
import { useState } from "react";
import Register from "../../app/admin/(dashboard)/pos/Register";
const now = () => new Date().toISOString();
export default function Demo() {
  const [shifts, set] = useState([]),
    [receipts, record] = useState([]),
    [bills, list] = useState([]),
    [selected, select] = useState(""),
    [pending, kitchen] = useState(null),
    [focus, show] = useState(""),
    [rev, update] = useState(0);
  function order() {
    const n = bills.length + receipts.length + 1;
    kitchen({
      id: "QA-" + n,
      number: n,
      table_label: String(7 + n),
      total: 26,
      order_items: [
        { name: "Latte Gula Melaka", quantity: 2, line_total: 20 },
        { name: "Roti Bakar Kaya", quantity: 1, line_total: 6 },
      ],
    });
  }
  async function collect(f) {
    const { action, id, tender, discount, method, note } =
      Object.fromEntries(f);
    let s = { ...shifts[0] },
      rs = receipts;
    if (action === "open")
      s = {
        id: "S" + (shifts.length + 1),
        opening: +tender,
        opened_at: now(),
        closed_at: null,
        counted: null,
      };
    if (action === "pay") {
      const o = bills.find((x) => x.id === id);
      rs = [
        {
          order_id: id,
          shift_id: s.id,
          paid_at: now(),
          method,
          discount: +discount,
          tender: +tender,
          amount: Math.round((o.total - discount) * 100) / 100,
          orders: o,
        },
        ...rs,
      ];
      list(bills.filter((x) => x.id !== id));
    }
    if (action === "void")
      rs = rs.map((x) =>
        x.order_id === id ? { ...x, void_at: now(), reason: note } : x,
      );
    if (action === "close")
      Object.assign(s, { closed_at: now(), counted: +tender, note });
    const all = rs.filter((x) => x.shift_id === s.id),
      valid = all.filter((x) => !x.void_at);
    const total = (a, k = "amount") =>
      a.reduce((v, x) => v + Math.round(x[k] * 100), 0) / 100;
    Object.assign(s, {
      cash: total(valid.filter((x) => x.method === "cash")),
      qr: total(valid.filter((x) => x.method === "qr")),
      sales: valid.length,
      discounts: total(valid, "discount"),
      voids: all.length - valid.length,
      reversed: total(all.filter((x) => x.void_at)),
    });
    set([s, ...shifts.filter((x) => x.id !== s.id)]);
    record(rs);
    select(s.id);
    show(id || "");
    update(rev + 1);
  }
  return (
    <>
      <aside>
        <div>
          <strong>SIMULASI · Tiada wang sebenar</strong>
          <p>
            Buka syif, hantar pesanan dan tandakan siap. Pilih bil untuk
            menerima bayaran.
          </p>
        </div>
        {pending ? (
          <button
            onClick={() => {
              list([...bills, pending]);
              kitchen(null);
            }}
          >
            Kru · Siapkan #{pending.number}
          </button>
        ) : (
          <button onClick={order}>Pelanggan · Pesan RM26</button>
        )}
        <button onClick={() => location.reload()}>Mula semula</button>
      </aside>
      <Register
        key={rev + selected}
        outlet="demo"
        name="Kopi Rimbun"
        shifts={shifts}
        selected={selected}
        onSelect={(id) => {
          select(id);
          show("");
        }}
        bills={bills}
        receipts={receipts.filter((x) => x.shift_id === selected)}
        today={receipts}
        focus={focus}
        collect={collect}
        status={rev ? "ok" : ""}
      />
    </>
  );
}
