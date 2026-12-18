"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutList, Layers, Menu } from "lucide-react";

import { useSidebar } from "@/app/components/ui/sidebar";
import { cn } from "@/lib/utils";

const items = [
  { title: "Dashboard", href: "/", icon: Home },
  { title: "Pilar", href: "/pilar", icon: Layers },
  { title: "Project", href: "/projects", icon: LayoutList },
];

const itemClass =
  "flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

/** `pathname` null = belum diketahui (tidak ada item yang aktif). */
function Bar({ pathname }: { pathname: string | null }) {
  const { openMobile, setOpenMobile } = useSidebar();

  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {items.map(({ title, href, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : !!pathname?.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(itemClass, active ? "text-accent" : "text-muted")}
          >
            <Icon className="size-5" />
            {title}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => setOpenMobile(true)}
        aria-haspopup="dialog"
        aria-expanded={openMobile}
        className={cn(itemClass, openMobile ? "text-accent" : "text-muted")}
      >
        <Menu className="size-5" />
        Menu
      </button>
    </nav>
  );
}

function ActiveBar() {
  return <Bar pathname={usePathname()} />;
}

export function MobileNav() {
  return (
    <Suspense fallback={<Bar pathname={null} />}>
      <ActiveBar />
    </Suspense>
  );
}