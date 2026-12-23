"use client";

import { useState } from "react";

export default function CopyButton({ text, label = "Salin teks" }: { text: string; label?: string }) {
  const [feedback,setFeedback]=useState("");
  return (
    <button
      type="button" aria-live="polite"
      className="btn-secondary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setFeedback("Disalin");
          setTimeout(() => setFeedback(""), 2000);
        } catch {
          setFeedback("Gagal menyalin. Cuba lagi");
        }
      }}
    >
      {feedback || label}
    </button>
  );
}
