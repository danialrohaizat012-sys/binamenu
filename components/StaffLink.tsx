"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

export default function StaffLink(props: ComponentProps<typeof Link>) {
  const path = usePathname();
  const href = String(props.href);
  const active = path === href || (href === "/admin" && path.startsWith("/admin/items/")) ||
    (href !== "/admin" && href !== "/kru" && path.startsWith(href + "/"));
  return <Link {...props} aria-current={active ? "page" : undefined} />;
}
