"use client";
import { useEffect, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import "./pos.css";
export type Bill = {
  id: string;
  number: number;
  table_label: string;
  total: number;
  order_items: { name: string; quantity: number; line_total: number }[];
};
export type Receipt = {
  order_id: string;
  shift_id: string;
  method: string;
  tender: number;
  amount: number;
  discount: number;
  paid_at: string;
  void_at: string | null;
  reason: string | null;
  orders: Pick<Bill, "number" | "table_label" | "order_items">;
};
export type Shift = {
  id: string;
  opened_at: string;
  closed_at: string | null;
  opening: number;
  counted: number | null;
  cash: number;
  qr: number;
  discounts: number;
  sales: number;
  voids: number;
  reversed: number;
  note: string | null;
};
const sen = (v: number | string) => Math.round(Number(v) * 100);
const rm = (v: number) => "RM" + Number(v).toFixed(2);
const date = (v: string) =>
  new Date(v).toLocaleString("ms-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    dateStyle: "short",
    timeStyle: "short",
  });
const table = (v: string) => (/^\d+$/.test(v) ? "Meja " + v : v);
function Submit({
  label,
  disabled = false,
}: {
  label: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button className="primary" disabled={pending || disabled}>
      {pending ? "Merekod…" : label}
    </button>
  );
}
function Money({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <input
        required
        name="tender"
        type="number"
        inputMode="decimal"
        min="0"
        max="99999999"
        step="0.01"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder="0.00"
      />
    </label>
  );
}
export default function Register({
  outlet,
  name,
  bills,
  shifts,
  selected,
  receipts,
  today,
  focus,
  status,
  collect,
  onSelect,
}: {
  outlet: string;
  name: string;
  bills: Bill[];
  shifts: Shift[];
  selected?: string;
  receipts: Receipt[];
  today: Receipt[];
  focus?: string;
  status?: string;
  collect: (f: FormData) => Promise<void>;
  onSelect?: (id: string) => void;
}) {
  const router = useRouter(),
    active = shifts.find((x) => !x.closed_at),
    s = shifts.find((x) => x.id === selected);
  const [refreshing, startRefresh] = useTransition();
  useEffect(() => {
    if (onSelect || refreshing) return;
    const sync = () => {
      if (document.visibilityState === "visible" && navigator.onLine)
        startRefresh(() => router.refresh());
    };
    const timer = window.setInterval(sync, 8000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
    };
  }, [router, onSelect, refreshing]);
  const [id, pick] = useState(""),
    [query, find] = useState(""),
    [search, filter] = useState(""),
    [rid, show] = useState(focus ?? ""),
    [cash, type] = useState(""),
    [qr, toggle] = useState(false),
    [verified, verify] = useState(false),
    [discount, cut] = useState(""),
    [pct, percent] = useState(false),
    [count, counted] = useState(""),
    [closing, close] = useState(false),
    [voiding, cancel] = useState(false),
    [paper, width] = useState("80"),
    [daily, day] = useState(false);
  const list = bills.filter((x) =>
    (table(x.table_label) + " #" + x.number)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const b = list.find((x) => x.id === id),
    gross = sen(b?.total ?? 0),
    disc = pct ? Math.round((gross * sen(discount)) / 10000) : sen(discount),
    net = gross - disc,
    change = sen(cash) - net;
  const rows = daily ? today : receipts;
  const matched = rows.filter((x) =>
    [
      table(x.orders.table_label),
      "#" + x.orders.number,
      rm(x.amount),
      x.method === "cash" ? "Tunai" : "QR",
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const r = matched.find((x) => x.order_id === rid),
    expected = s ? sen(s.opening) + sen(s.cash) : 0;
  const reset = () => {
    type("");
    verify(false);
  };
  const choose = (v: string) => {
    pick(v);
    cut("");
    percent(false);
    toggle(false);
    reset();
    close(false);
  };
  const fields = (action: string) => (
    <>
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="outlet" value={outlet} />
      <input type="hidden" name="shift" value={active?.id ?? ""} />
    </>
  );
  const print = (
    <div className="tools">
      <select
        aria-label="Lebar kertas"
        value={paper}
        onChange={(e) => width(e.target.value)}
      >
        <option value="58">58 mm</option>
        <option value="80">80 mm</option>
      </select>
      <button type="button" onClick={() => window.print()}>
        Cetak {r ? "resit" : "ringkasan"}
      </button>
    </div>
  );
  const todayTotal = today.reduce(
    (a, x) => a + (x.void_at ? 0 : sen(x.amount)),
    0,
  );
  return (
    <section className="bmpos">
      <div className="register-title">
        <div>
          <small>BINAMENU / POS</small>
          <h1>{name}</h1>
        </div>
        <button onClick={() => router.refresh()}>Muat semula</button>
      </div>
      {status && (
        <p role="status">
          {status === "ok"
            ? "Rekod disimpan."
            : status === "demo"
              ? "Pratonton sahaja."
              : "Rekod tidak dapat disahkan. Muat semula dan semak sebelum cuba lagi."}
        </p>
      )}
      <div className="band">
        <div>
          <small>{active ? "Syif aktif" : "Kaunter ditutup"}</small>
          <strong>{active ? date(active.opened_at) : "Tiada syif"}</strong>
        </div>
        <div>
          <small>Jualan syif</small>
          <strong>
            {rm((sen(active?.cash ?? 0) + sen(active?.qr ?? 0)) / 100)}
          </strong>
        </div>
        <div>
          <small>Tunai dijangka</small>
          <strong>
            {rm((sen(active?.opening ?? 0) + sen(active?.cash ?? 0)) / 100)}
          </strong>
        </div>
        <div>
          <small>
            Hari ini · MYT {today.length > 500 ? "(501 terkini sahaja)" : ""}
          </small>
          <strong>{rm(todayTotal / 100)}</strong>
        </div>
      </div>
      {!active && (
        <form action={collect}>
          {fields("open")}
          <h2>Buka syif baharu</h2>
          <p className="pos-hint">Kira tunai dalam laci sebelum menerima bayaran. Masukkan 0 jika laci kosong.</p>
          <Money label="Tunai permulaan (RM)" value={count} set={counted} />
          <Submit label="Buka syif" />
        </form>
      )}
      {active && (
        <>
          <div className="tools">
            <button aria-pressed={!closing} onClick={() => close(false)}>
              Kaunter
            </button>
            <button
              aria-pressed={closing}
              onClick={() => {
                choose("");
                close(true);
                counted("");
              }}
            >
              Tutup syif
            </button>
          </div>
          {closing ? (
            <form action={collect}>
              {fields("close")}
              <h2>Semakan akhir syif</h2>
              <input type="hidden" name="sales" value={active.sales} />
              <input type="hidden" name="voids" value={active.voids} />
              <p>
                Tunai awal {rm(active.opening)} + kutipan {rm(active.cash)} · QR{" "}
                {rm(active.qr)}
              </p>
              {!!bills.length && (
                <p>Bil belum dibayar akan dibawa ke syif seterusnya.</p>
              )}
              <Money label="Tunai dikira (RM)" value={count} set={counted} />
              {count !== "" && (
                <output>
                  {sen(count) === sen(active.opening) + sen(active.cash)
                    ? "Seimbang"
                    : "Beza " +
                      rm(
                        (sen(count) - sen(active.opening) - sen(active.cash)) /
                          100,
                      )}
                </output>
              )}
              <label>
                Catatan (wajib jika berbeza)
                <input
                  name="note"
                  maxLength={200}
                  required={
                    sen(count) !== sen(active.opening) + sen(active.cash)
                  }
                />
              </label>
              <label>
                <input type="checkbox" required /> Saya sudah kira tunai dan
                semak transaksi. Syif yang ditutup tidak boleh diubah.
              </label>
              <Submit label="Sahkan tutup syif" />
            </form>
          ) : (
            <div className="cols">
              <article className="bill-picker">
                <h2>
                  Bil siap · {bills.length}
                  {bills.length === 100 ? "+" : ""}
                </h2>
                <input
                  aria-label="Cari bil"
                  type="search" placeholder="Meja atau nombor pesanan"
                  value={query}
                  onChange={(e) => {
                    find(e.target.value);
                    choose("");
                  }}
                />
                {list.map((x) => (
                  <button
                    key={x.id}
                    aria-pressed={id === x.id}
                    onClick={() => choose(x.id)}
                  >
                    #{x.number} · {table(x.table_label)} <b>{rm(x.total)}</b>
                  </button>
                ))}
                {!list.length && (
                  <p>
                    {query
                      ? "Tiada padanan."
                      : "Tiada bil siap. Muat semula selepas kru menandakan pesanan selesai."}
                  </p>
                )}
              </article>
              {b ? (
                <form key={b.id} className="payment-panel" action={collect}>
                  {fields("pay")}
                  <h2>
                    Bil #{b.number} · {table(b.table_label)}
                  </h2>
                  <input type="hidden" name="id" value={b.id} />
                  <input type="hidden" name="amount" value={b.total} />
                  {b.order_items.map((x, i) => (
                    <p key={i}>
                      {x.quantity} × {x.name}
                      <b>{rm(x.line_total)}</b>
                    </p>
                  ))}
                  <div className="tools">
                    <label>
                      Diskaun
                      <input
                        aria-label="Diskaun"
                        type="number"
                        min="0"
                        max={pct ? 99.99 : (gross - 1) / 100}
                        step="0.01"
                        placeholder="0"
                        value={discount}
                        onChange={(e) => {
                          cut(e.target.value);
                          reset();
                        }}
                      />
                    </label>
                    <select
                      aria-label="Jenis diskaun"
                      value={pct ? "%" : "RM"}
                      onChange={(e) => {
                        percent(e.target.value === "%");
                        cut("");
                        reset();
                      }}
                    >
                      <option>RM</option>
                      <option>%</option>
                    </select>
                  </div>
                  <input type="hidden" name="discount" value={disc / 100} />
                  <p>
                    Diskaun −{rm(disc / 100)}
                    <b>Jumlah {rm(net / 100)}</b>
                  </p>
                  <select
                    aria-label="Cara bayaran"
                    name="method"
                    onChange={(e) => {
                      toggle(e.target.value === "qr");
                      reset();
                    }}
                    value={qr ? "qr" : "cash"}
                  >
                    <option value="cash">Tunai</option>
                    <option value="qr">QR kedai · manual</option>
                  </select>
                  {qr ? (
                    <>
                      <input type="hidden" name="tender" value={net / 100} />
                      <label>
                        <input
                          required
                          type="checkbox"
                          name="verified"
                          checked={verified}
                          onChange={(e) => verify(e.target.checked)}
                        />{" "}
                        Saya sudah sahkan wang masuk.
                      </label>
                    </>
                  ) : (
                    <>
                      <Money
                        label="Tunai diterima (RM)"
                        value={cash}
                        set={type}
                      />
                      <div className="tools">
                        {[
                          net / 100,
                          ...[5, 10, 20, 50, 100].filter((v) => v > net / 100),
                        ].map((v, i) => (
                          <button
                            type="button"
                            key={v}
                            onClick={() => type(v.toFixed(2))}
                          >
                            {i ? "RM" + v : "Jumlah tepat"}
                          </button>
                        ))}
                      </div>
                      <output className={change < 0 ? "cash-short" : "cash-change"} aria-live="polite">
                        {change < 0 ? "Kurang " : "Baki "}
                        {rm(Math.abs(change) / 100)}
                      </output>
                    </>
                  )}
                  <Submit
                    label={"Rekod bayaran " + rm(net / 100)}
                    disabled={
                      net <= 0 ||
                      disc < 0 ||
                      (qr ? !verified : !cash || change < 0)
                    }
                  />
                </form>
              ) : (
                <article>
                  <h2>Bayaran</h2>
                  <p>Pilih bil untuk menyemak item, diskaun dan baki.</p>
                </article>
              )}
            </div>
          )}
        </>
      )}
      <article>
        <h2>Rekod kaunter</h2>
        <div className="tools">
          <button
            aria-pressed={daily}
            onClick={() => {
              day(!daily);
              show("");
              filter("");
              cancel(false);
            }}
          >
            {daily ? "Kembali ke syif" : "Resit hari ini"}
          </button>
          {!!shifts.length && !daily && (
            <select
              aria-label="Sejarah syif"
              value={selected}
              onChange={(e) =>
                onSelect
                  ? onSelect(e.target.value)
                  : router.push("/admin/pos?shift=" + e.target.value)
              }
            >
              {shifts.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.closed_at ? "Ditutup" : "Aktif"} · {date(x.opened_at)} ·{" "}
                  {x.id.slice(0, 6)}
                </option>
              ))}
            </select>
          )}
        </div>
        {rows.length > 500 && <p>Hanya 501 resit terkini dipaparkan.</p>}
        <input
          type="search"
          aria-label="Cari resit"
          placeholder="Cari resit mengikut meja, nombor, jumlah atau kaedah"
          value={search}
          onChange={(e) => {
            filter(e.target.value);
            show("");
            cancel(false);
          }}
        />
        <div className="tools">
          {matched.map((x) => (
            <button
              key={x.order_id}
              aria-pressed={rid === x.order_id}
              onClick={() => {
                show(x.order_id);
                cancel(false);
              }}
            >
              #{x.orders.number} · {rm(x.amount)} ·{" "}
              {table(x.orders.table_label)} {x.void_at ? "· BATAL" : ""}
            </button>
          ))}
        </div>
        {!matched.length && <p>Tiada resit untuk pilihan ini.</p>}
        {r && (
          <button
            onClick={() => {
              show("");
              cancel(false);
            }}
          >
            Tutup resit
          </button>
        )}
        {(r || (!daily && s)) && (
          <>
            <div id="slip" style={{ width: paper === "58" ? "48mm" : "72mm" }}>
              <strong>{name}</strong>
              {r ? (
                <>
                  <p>
                    #{r.orders.number} · {table(r.orders.table_label)}
                  </p>
                  <p>{date(r.paid_at)} MYT</p>
                  <p>Ref {r.order_id.slice(0, 8)}</p>
                  {r.void_at && (
                    <strong>
                      BATAL · {date(r.void_at)}
                      <br />
                      {r.reason}
                    </strong>
                  )}
                  <hr />
                  {r.orders.order_items.map((x, i) => (
                    <p key={i}>
                      {x.quantity} × {x.name} <b>{rm(x.line_total)}</b>
                    </p>
                  ))}
                  <hr />
                  <p>
                    Diskaun <b>−{rm(r.discount)}</b>
                  </p>
                  <p>
                    {r.method === "cash" ? "Tunai" : "QR manual"}{" "}
                    <b>{rm(r.amount)}</b>
                  </p>
                  <p>
                    Diterima <b>{rm(r.tender)}</b>
                  </p>
                  <p>
                    Baki <b>{rm((sen(r.tender) - sen(r.amount)) / 100)}</b>
                  </p>
                </>
              ) : (
                s && (
                  <>
                    <p>Syif {s.id.slice(0, 8)} · MYT</p>
                    <p>Mula {date(s.opened_at)}</p>
                    <p>
                      {s.closed_at
                        ? "Tutup " + date(s.closed_at)
                        : "Masih aktif"}
                    </p>
                    <hr />
                    <p>
                      {s.sales} jualan{" "}
                      <b>{rm((sen(s.cash) + sen(s.qr)) / 100)}</b>
                    </p>
                    <p>
                      Diskaun <b>{rm(s.discounts)}</b>
                    </p>
                    <p>
                      {s.voids} batal <b>{rm(s.reversed)}</b>
                    </p>
                    <p>
                      QR <b>{rm(s.qr)}</b>
                    </p>
                    <p>
                      Tunai <b>{rm(s.cash)}</b>
                    </p>
                    <p>
                      Awal <b>{rm(s.opening)}</b>
                    </p>
                    <p>
                      Dijangka <b>{rm(expected / 100)}</b>
                    </p>
                    {s.counted !== null && (
                      <>
                        <p>
                          Dikira <b>{rm(s.counted)}</b>
                        </p>
                        <p>
                          Beza <b>{rm((sen(s.counted) - expected) / 100)}</b>
                        </p>
                        <p>{s.note}</p>
                      </>
                    )}
                  </>
                )
              )}
            </div>
            {print}
          </>
        )}
        {r &&
          !r.void_at &&
          active &&
          r.shift_id === active.id &&
          (voiding ? (
            <form key={r.order_id} action={collect}>
              {fields("void")}
              <input type="hidden" name="id" value={r.order_id} />
              <h2>Batalkan transaksi #{r.orders.number}</h2>
              <p>
                Pesanan turut dibatalkan. Pulangkan {rm(r.amount)} secara
                manual. Sistem tidak memindahkan wang.
              </p>
              <label>
                Sebab pembatalan
                <input name="note" required maxLength={200} />
              </label>
              <label>
                <input type="checkbox" required name="verified" /> Saya sudah
                selesaikan pemulangan wang atau sahkan tiada wang diterima.
              </label>
              <Submit label="Sahkan pembatalan" />
              <button type="button" onClick={() => cancel(false)}>
                Kembali
              </button>
            </form>
          ) : (
            <button className="danger" onClick={() => cancel(true)}>
              Batalkan transaksi
            </button>
          ))}
      </article>
    </section>
  );
}
