"use client";
import "./order/usability.css";
import {sendOnce} from "@/components/order/attempt";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CartSheet from "@/components/order/CartSheet";
import ItemSheet from "@/components/order/ItemSheet";
import OrderSent from "@/components/order/OrderSent";
import type { OrderingProps } from "@/components/order/types";
import { useCart } from "@/components/order/useCart";
import { formatPrice } from "@/lib/format";
import { toOrderPayload } from "@/lib/options";
import { getTemplate } from "@/lib/templates";
import type { Category, MenuItem, Settings } from "@/lib/types";

type Props = {
  settings: Settings;
  categories: Category[];
  items: MenuItem[];
  // Dari pautan /t/{kod}: meja diketahui
  table?: { label: string; code: string };
  // Ada hanya untuk pelan Smart
  ordering?: OrderingProps;
};

// Struktur sama untuk semua template; rupa setiap template ditentukan
// oleh app/menu-templates.css melalui atribut data-template.
export default function MenuView({ settings, categories, items, table, ordering }: Props) {
  const [popular,setPopular]=useState(false);
  const [available,setAvailable]=useState(false);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [sent, setSent] = useState<{ id: string; number: number; total: number } | null>(null);
  const navRef = useRef<HTMLElement>(null);

  const canOrder = Boolean(ordering && table);
  const cart = useCart(table?.code, ordering?.mode === "pelanggan");

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories
      .map((category) => ({
        category,
        items: items.filter(
          (item) =>
            item.category_id === category.id && (!popular || item.is_popular) && (!available || item.is_available) &&
            (!q || q.split(/\s+/).every(word => [category.name,item.name,item.description].join(" ").toLowerCase().includes(word))),
        ),
      }))
      .filter((s) => s.items.length > 0);
  }, [categories, items, query, available, popular]);

  // Tandakan kategori yang sedang dilihat semasa scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) setActiveId(visible.target.id.replace("cat-", ""));
      },
      { rootMargin: "-130px 0px -60% 0px" },
    );
    sections.forEach((s) => {
      const el = document.getElementById(`cat-${s.category.id}`);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [sections]);

  // Pastikan chip kategori aktif kelihatan dalam nav
  useEffect(() => {
    if (!activeId) return;
    const nav = navRef.current;
    const chip = nav?.querySelector<HTMLElement>(`[data-cat="${activeId}"]`);
    if (!nav || !chip) return;
    const rect = chip.getBoundingClientRect(), bounds = nav.getBoundingClientRect();
    if (rect.left < bounds.left || rect.right > bounds.right) {
      nav.scrollBy({left: rect.left - bounds.left - (bounds.width - rect.width) / 2, behavior: "instant"});
    }
  }, [activeId]);

  const submit = useCallback(
    async (note: string) => {
      if (!ordering || !table) return "Pesanan tidak dibuka.";
      const res = await sendOnce(ordering.mode+table.code,key=>ordering.submit(table.code, toOrderPayload(cart.lines), note,key)).catch(() => ({
        ok: false as const,
        error: "Sambungan terputus. Semak dengan kru sebelum mencuba semula.",
      }));
      if (!res.ok) return res.error;
      cart.clear();
      setCartOpen(false);
      setSent({ id: res.id, number: res.number, total: res.total });
      return null;
    },
    [ordering, table, cart],
  );

  const checkStatus = useMemo(() => {
    if (!sent || !ordering?.status || !table) return undefined;
    const fn = ordering.status;
    return () => fn(sent.id, table.code);
  }, [sent, ordering, table]);

  const web = settings.plan === "pro" && (!table || ordering?.web);
  const featured = web && !query ? items.filter(i=>i.is_available && i.is_popular && i.image_url).slice(0,3) : [];
  const currentId = sections.find(s=>s.category.id===activeId)?.category.id ?? sections[0]?.category.id;
  const template = getTemplate(settings.template);
  const brand = settings.theme_color || template.defaultColor;

  return (
    <div className="m-root" data-template={template.id} data-ordering={canOrder || undefined} style={{ ["--brand" as string]: brand }}>
      {ordering?.mode === "pelayan" && table && (
        <div className="o-waiter-bar">
          <span>Mod pelayan · <b>Meja {table.label}</b></span>
          {ordering.doneHref && <a href={ordering.doneHref}>Tukar meja</a>}
        </div>
      )}
      {(settings.plan !== "pro" || (table && !ordering?.web)) && <header className="m-hero">
        {settings.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={settings.logo_url} alt={settings.name} className="m-logo" />
        ) : (
          <div className="m-logo m-logo-text" aria-hidden="true">{settings.name.trim().charAt(0)}</div>
        )}
        <h1 className="m-title">{settings.name}</h1>
        {settings.tagline && <p className="m-tagline">{settings.tagline}</p>}
        {settings.opening_hours && <p className="m-hours">{settings.opening_hours}</p>}
        {table && <span className="m-table">{!ordering?.web && "Meja "}{table.label}</span>}
      </header>}

      {featured.length>0 && <div className="pro-banners" aria-label="Pilihan popular">
        {featured.map(item=><button key={item.id} type="button" onClick={()=>setSelected(item)}>
          <img src={item.image_url!} alt=""/>
          <span>POPULAR</span><strong>{item.name}</strong><b>{formatPrice(item.price)} →</b>
        </button>)}
      </div>}
      {(items.length > 0 || query) && <div className="m-bar">
        <div className="menu-search-row"><input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          enterKeyHint="search"
          onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();navRef.current?.parentElement?.scrollIntoView({block:"start"})}}}
          placeholder="Cari hidangan…"
          aria-label="Cari menu"
          className="m-search"
        />
        {sections.length >= 5 && <label className="bm-category-picker" title="Pilih kategori">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 6h2m3 0h13M3 12h2m3 0h13M3 18h2m3 0h13"/></svg>
          <select aria-label="Terus ke kategori" value="" onChange={e=>document.getElementById("cat-"+e.target.value)?.scrollIntoView({block:"start"})}>
          <option value="" disabled>Pilih kategori</option>
          {sections.map(({category,items})=><option value={category.id} key={category.id}>{category.name} ({items.length})</option>)}
          </select></label>}
        {items.some(i=>!i.is_available)&&<button type="button" className="available-only" aria-pressed={available} onClick={()=>setAvailable(v=>!v)}>{available?"✓ ":""}Tersedia</button>}</div>
        <nav aria-label="Kategori menu" ref={navRef} className="m-chips no-scrollbar">
          {items.some(i=>i.is_popular) && <button className="menu-popular" aria-pressed={popular} onClick={()=>setPopular(v=>!v)}>★ Popular</button>}
          {sections.map(({ category }) => (
            <a key={category.id} href={`#cat-${category.id}`} data-cat={category.id} aria-current={currentId === category.id ? "location" : undefined} data-active={currentId === category.id || undefined} className="m-chip">
              {category.name}
            </a>
          ))}
        </nav>
      </div>}

      <main className="m-main">
        {(query||available||popular)&&sections.length>0&&<p role="status" className="menu-results">{sections.reduce((sum,s)=>sum+s.items.length,0)} hidangan <button onClick={()=>{setQuery("");setAvailable(false);setPopular(false)}}>Lihat semua</button></p>}
        {sections.length === 0 && <div className="m-empty" role="status">
          <h2 className="text-lg font-bold">{query || popular ? "Tiada padanan" : available ? "Tiada hidangan tersedia" : "Menu belum tersedia"}</h2>
          {query || available || popular ? <button type="button" className="mt-3 min-h-11 px-4 underline" onClick={() => {setQuery("");setAvailable(false);setPopular(false)}}>Lihat semua hidangan</button>
            : <p className="mt-2">{table ? "Sila tanya kru untuk melihat menu atau membuat pesanan." : "Sila semak semula nanti."}<br/><button className="menu-refresh" onClick={()=>window.location.reload()}>Muat semula menu</button></p>}
        </div>}
        {sections.map(({ category, items }) => (
          <section key={category.id} id={`cat-${category.id}`} className="m-section">
            <h2 className="m-cat">{category.name} <small>{items.length}</small></h2>
            <ul className="m-items">
              {items.map((item) => {
                const inCart = canOrder ? cart.qtyOf(item.id) : 0;
                return (
                  <li key={item.id}>
                    <button onClick={() => setSelected(item)} className="m-item" data-off={!item.is_available || undefined}>
                      {item.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image_url} alt="" loading="lazy" className="m-img" />
                      ) : (
                        <div className="m-img m-img-empty" aria-hidden="true">{item.name.charAt(0)}</div>
                      )}
                      {web && item.is_available && <span aria-hidden="true" className="pro-plus">{canOrder ? "+" : "↗"}</span>}
                      <div className="m-body">
                        <div className="m-top">
                          <h3 className="m-name">{item.name}</h3>
                          <span className="m-leader" aria-hidden="true" />
                          <span className="m-price">{formatPrice(item.price)}</span>
                        </div>
                        {(item.is_popular || !item.is_available || inCart > 0) && (
                          <div className="m-badges">
                            {inCart > 0 && <span className="m-badge o-incart">×{inCart} dalam troli</span>}
                            {item.is_popular && <span className="m-badge m-badge-pop">★ Popular</span>}
                            {!item.is_available && <span className="m-badge m-badge-off">Habis</span>}
                          </div>
                        )}
                        {item.description && <p className="m-desc">{item.description}</p>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>

      <footer className="m-foot">
        {settings.address && <p>{settings.address}</p>}
        {settings.phone && (
          <p>
            <a href={`tel:${settings.phone.replace(/\s/g, "")}`}>{settings.phone}</a>
          </p>
        )}
        <p className="m-foot-note">Harga tertakluk kepada perubahan.</p>
        {(settings.plan!=="pro" || (table && !ordering?.web)) && <span className="menu-credit">Dikuasakan oleh <img src="/binamenu-icon.svg" width="19" height="19" alt=""/><strong>BinaMenu</strong></span>}
      </footer>

      {canOrder && cart.count > 0 && !cartOpen && !selected && !sent && (
        <button type="button" className="o-cartbar" onClick={() => setCartOpen(true)}>
          <span className="o-count">{cart.count}</span>
          <span>{table && !web ? "Meja "+table.label+" · " : ""}Lihat pesanan</span>
          <b>{formatPrice(cart.total)}</b>
        </button>
      )}

      {selected && (
        <ItemSheet key={selected.id} item={selected} canOrder={canOrder} onAdd={cart.add} onClose={() => setSelected(null)} />
      )}

      {cartOpen && table && ordering && (
        <CartSheet
          lines={cart.lines}
          total={cart.total}
          web={ordering?.web}
          tableLabel={table.label}
          mode={ordering.mode}
          onQty={cart.setQty}
          onSubmit={submit}
          onClose={() => setCartOpen(false)}
        />
      )}

      {sent && table && (
        <OrderSent
          number={sent.number}
          web={ordering?.web}
          tableLabel={table.label}
          checkStatus={checkStatus}
          doneHref={ordering?.mode === "pelayan" ? ordering.doneHref : undefined}
          onClose={() => setSent(null)}
        />
      )}
    </div>
  );
}
