"use client";
import { useFormStatus } from "react-dom";
import { useState } from "react";
export default function UploadProof({ replace }: { replace: boolean }) {
  const { pending } = useFormStatus();
  const [valid, set] = useState(false);
  const [error, notify] = useState("");
  return (
    <div className="grid gap-3">
      <label className="font-semibold">
        {replace ? "Ganti resit" : "Muat naik resit pindahan"}
        <input
          name="proof"
          required
          type="file"
          accept="image/jpeg,image/png"
          className="block w-full text-sm py-3"
          onChange={(e) => {
            const f = e.target.files?.[0];
            const ok =
              !!f &&
              f.size > 0 &&
              f.size <= 4194304 &&
              ["image/jpeg", "image/png"].includes(f.type);
            set(ok);
            notify(f && !ok ? "Pilih JPG atau PNG sehingga 4 MB." : "");
          }}
        />
      </label>
      <small>
        JPG atau PNG sehingga 4 MB. Untuk PDF, ambil tangkap layar. Pastikan
        jumlah, tarikh dan rujukan jelas. Tutup baki akaun.
      </small>
      {error && <p role="alert">{error}</p>}
      <button
        className="btn-primary disabled:opacity-50"
        disabled={!valid || pending}
      >
        {pending
          ? "Sedang menghantar…"
          : replace
            ? "Ganti resit terdahulu"
            : "Hantar untuk semakan"}
      </button>
    </div>
  );
}
