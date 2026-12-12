"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Browse", icon: "🏠" },
  { href: "/post", label: "Post", icon: "✨" },
  { href: "/profile", label: "Me", icon: "👤" },
  { href: "/readiness", label: "Pi Ready", icon: "✅" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="pg-nav" aria-label="Primary">
      {items.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? "active" : undefined}
          >
            <span aria-hidden>{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
