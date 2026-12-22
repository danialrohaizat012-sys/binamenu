import "./storefront.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Storefront from "@/components/Storefront";
import MenuView from "@/components/MenuView";
import { getOutletMenu } from "@/lib/menu";
import { createPublicClient } from "@/lib/supabase/public";

// Menu umum outlet tanpa meja (cth. QR di pintu, media sosial). Tiada pesanan kerana meja tidak diketahui.
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const menu = await getOutletMenu(createPublicClient(), slug).catch(() => null);
  if (menu?.outlet.plan === "pro") {
    const {name,tagline,logo_url} = menu.outlet;
    return {title:name,description:tagline || "Menu dan pesanan " + name,
      icons:logo_url ? {icon:logo_url,apple:logo_url} : undefined};
  }
  return { title: menu ? `Menu · ${menu.outlet.name}` : "Menu" };
}

export default async function OutletMenuPage({ params }: Params) {
  const { slug } = await params;
  const menu = await getOutletMenu(createPublicClient(), slug).catch(() => null);
  if (!menu) notFound();
  if(menu.outlet.plan === "pro") return <Storefront {...menu} />;
  return <MenuView settings={menu.outlet} categories={menu.categories} items={menu.items} />;
}
