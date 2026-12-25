"use client";

import { focusSheet } from "./focusSheet";
import { useEffect, useState } from "react";

type Props = {
  number: number;
  web?: boolean;
  tableLabel: string;
  checkStatus?: () => Promise<string | null>;
  doneHref?: string;
  onClose: () => void;
};

const TEXT: Record<string, { title: string; sub: string }> = {
  baru: {
    title: "Pesanan dihantar",
    sub: "Pesanan anda sudah sampai ke skrin kru.",
  },
  siap: {
    title: "Kru dah uruskan pesanan anda",
    sub: "Bayar di kaunter seperti biasa.",
  },
  batal: {
    title: "Sila tanya kru",
    sub: "Pesanan ini tidak dapat diteruskan.",
  },
};

export default function OrderSent({
  web,
  number,
  tableLabel,
  checkStatus,
  doneHref,
  onClose,
}: Props) {
  const [stale, setStale] = useState(false);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState("baru");

  // Semak status setiap 8 saat sehingga siap atau batal (maksimum 45 minit)
  useEffect(() => {
    if (!checkStatus) return;
    let stop = false;
    const started = Date.now();
    const tick = async () => {
      if (stop) return;
      if (Date.now() - started > 45 * 60000) {
        setStale(true);
        return;
      }
      const s = await checkStatus().catch(() => null);
      if (stop) return;
      setStale(!s);
      if (s) setStatus(s);
      if (s !== "siap" && s !== "batal") timer = setTimeout(tick, 8000);
    };
    let timer = setTimeout(tick, retry ? 0 : 8000);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [checkStatus, retry]);

  const t = TEXT[status] ?? TEXT.baru;
  return (
    <div className="m-sheet-bg">
      <div
        className="m-sheet o-sent"
        role="dialog"
        tabIndex={-1}
        ref={focusSheet}
        aria-label="Status pesanan"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
        aria-live="polite"
      >
        <div className="m-sheet-body">
          {stale && (
            <p role="alert">
              Status mungkin sudah berubah. Jangan hantar semula pesanan.{" "}
              <button
                className="underline"
                onClick={() => setRetry((n) => n + 1)}
              >
                Semak semula
              </button>
            </p>
          )}
          <div className="o-sent-icon" data-status={status} aria-hidden="true">
            {status === "batal" ? "!" : "✓"}
          </div>
          <h3>{doneHref ? "Order dihantar ke kru" : t.title}</h3>
          <p className="m-sheet-desc">
            {doneHref
              ? `Meja ${tableLabel} · pesanan #${number}`
              : web && status === "siap"
                ? "Sila rujuk restoran untuk butiran lanjut."
                : t.sub}
          </p>
          <div className="o-sent-meta">
            <span>
              {!web && "Meja "}
              {tableLabel}
            </span>
            <span>#{number}</span>
          </div>
          {doneHref ? (
            <div className="o-sent-actions">
              <a className="o-primary" href={doneHref}>
                Order meja lain
              </a>
              <button type="button" className="o-secondary" onClick={onClose}>
                Tambah untuk meja ini
              </button>
            </div>
          ) : (
            <button type="button" className="m-sheet-close" onClick={onClose}>
              Tambah pesanan lain
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
