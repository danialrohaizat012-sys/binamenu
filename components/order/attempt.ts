import type { PlaceOrderResult } from "@/lib/types";

const memory = new Map<string, string>();
const running = new Map<string, Promise<PlaceOrderResult>>();

// Only retain an opaque request ID. A failed connection must reuse it on retry.
export function sendOnce(
  scope: string,
  send: (key: string) => Promise<PlaceOrderResult>,
) {
  const slot = "bm-attempt-" + scope;
  const active = running.get(slot);
  if (active) return active;
  const task = (async () => {
    let key = memory.get(slot);
    try {
      key ||= sessionStorage.getItem(slot) || undefined;
    } catch {}
    key ||= crypto.randomUUID();
    memory.set(slot, key);
    try {
      sessionStorage.setItem(slot, key);
    } catch {}
    const result = await send(key);
    if (result.ok || !result.unknown) {
      memory.delete(slot);
      try {
        sessionStorage.removeItem(slot);
      } catch {}
    }
    return result;
  })().finally(() => running.delete(slot));
  running.set(slot, task);
  return task;
}
