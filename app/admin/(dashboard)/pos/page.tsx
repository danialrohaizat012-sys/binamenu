import { simulatePreview } from "@/lib/preview";
import { requireOwner } from "@/lib/staff";
import { startOfTodayMyt } from "@/lib/time";
import Register from "./Register";
import { redirect } from "next/navigation";

async function collect(form: FormData) {
  "use server";
  const { supabase, outlet } = await requireOwner();
  if (simulatePreview()) redirect("/admin/pos?status=demo");
  if (form.get("outlet") !== outlet.id) redirect("/admin/pos?status=check");
  const { data, error } = await supabase.rpc("bm_register_action", {
    p_outlet: outlet.id,
    p_action: form.get("action"),
    p_data: Object.fromEntries(form),
  });
  redirect("/admin/pos?status=" + (error ? "check" : "ok&ref=" + data));
}
export default async function POS({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; ref?: string; shift?: string }>;
}) {
  const { supabase, outlet } = await requireOwner();
  if (outlet.plan === "lite") redirect("/admin");
  const { status, ref, shift } = await searchParams;
  const [q, history] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id,number,table_label,total,created_at,order_items(name,quantity,line_total),bm_receipts!left(order_id)",
      )
      .eq("outlet_id", outlet.id)
      .eq("status", "siap")
      .gt("total", 0)
      .is("bm_receipts", null)
      .order("created_at")
      .limit(100),
    supabase
      .from("bm_shift_report")
      .select("*")
      .eq("outlet_id", outlet.id)
      .order("opened_at", { ascending: false })
      .limit(30),
  ]);
  const unavailable = (
    <p role="alert">
      Daftar kaunter belum tersedia. Jangan kutip semula sebelum semak rekod.
    </p>
  );
  if (q.error || history.error) return unavailable;
  const active = history.data.find((s) => !s.closed_at);
  const selected =
    history.data.find((s) => s.id === shift) ?? active ?? history.data[0];
  const base = () =>
    supabase
      .from("bm_receipts")
      .select(
        "order_id,shift_id,method,tender,amount,paid_at,discount,void_at,reason,orders(number,table_label,order_items(name,quantity,line_total))",
      )
      .eq("outlet_id", outlet.id)
      .order("paid_at", { ascending: false })
      .limit(501);
  const [r, today] = await Promise.all([
    selected
      ? base().eq("shift_id", selected.id)
      : Promise.resolve({ data: [], error: null }),
    base().gte("paid_at", startOfTodayMyt().toISOString()),
  ]);
  if (r.error || today.error || !r.data || !today.data) return unavailable;
  const normalize = (rows: typeof today.data) =>
    rows!.map((x) => ({
      ...x,
      orders: Array.isArray(x.orders) ? x.orders[0] : x.orders,
    }));
  return (
    <Register
      key={outlet.id + JSON.stringify([selected, ref, status])}
      outlet={outlet.id}
      name={outlet.name}
      bills={q.data}
      shifts={history.data}
      selected={selected?.id}
      receipts={normalize(r.data)}
      today={normalize(today.data)}
      status={status}
      focus={ref}
      collect={collect}
    />
  );
}
