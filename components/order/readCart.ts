import type { CartLine } from "@/lib/types";

// Discard unusable entries without losing the customer's other selections.
export function readCart(saved: string | null): CartLine[] {
  if (!saved) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(saved); } catch { return []; }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((line): line is CartLine =>
    !!line && typeof line.key === "string" && typeof line.item_id === "string" &&
    typeof line.name === "string" && typeof line.note === "string" &&
    Number.isFinite(line.unit) && line.unit >= 0 &&
    Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 20 &&
    Array.isArray(line.options) && line.options.every((o: CartLine["options"][number]) =>
      !!o && typeof o.group === "string" && typeof o.choice === "string" && Number.isFinite(o.price)),
  );
}
