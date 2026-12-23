import CrewBoard from "@/components/kru/CrewBoard";
import { requireStaff } from "@/lib/staff";

import type { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CrewPage() {
  const { supabase, outlet } = await requireStaff();
  if (!outlet || !["smart", "pro"].includes(outlet.plan)) return null;
  const { data, error } = await supabase
    .from("orders")
    .select(
      "*, order_items(*), web_details(kind,customer,phone,address,scheduled,guests)",
    )
    .eq("outlet_id", outlet.id)
    .or(
      "status.eq.baru,done_at.gte." +
        new Date(Date.now() - 10800000).toISOString(),
    )
    .order("created_at");
  return (
    <CrewBoard
      key={outlet.id}
      outletId={outlet.id}
      initial={(data ?? []) as Order[]}
      loadError={error?.message ?? null}
    />
  );
}
