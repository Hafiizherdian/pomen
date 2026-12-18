"use client";

import { useState, useTransition } from "react";
import { Drawer } from "@heroui/react";
import { SlidersHorizontal, X } from "lucide-react";

import { setPeriodeFilter, setProjectFilter } from "@/app/actions";

/** Desktop: filter berjajar di header. HP: satu tombol yang membuka panel dari bawah. */
export function HeaderFilters({
  activeCount,
  children,
}: {
  activeCount: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const reset = () =>
    startTransition(async () => {
      await Promise.all([
        setProjectFilter("pic", ""),
        setProjectFilter("jenis", ""),
        setPeriodeFilter(""),
      ]);
    });

  return (
    <>
      <div className="hidden flex-wrap items-center justify-end gap-2 md:flex">{children}</div>

      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-focus md:hidden"
      >
        <SlidersHorizontal className="size-4" />
        Filter
        {activeCount > 0 && (
          <span className="flex size-5 items-center justify-center rounded-full bg-accent text-xs text-accent-foreground">
            {activeCount}
          </span>
        )}
      </button>

      <Drawer>
        <Drawer.Backdrop isOpen={open} onOpenChange={setOpen}>
          <Drawer.Content placement="bottom">
            <Drawer.Dialog aria-label="Filter" className="w-full rounded-b-none rounded-t-2xl p-0">
              <div className="space-y-4 bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-foreground">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Filter</h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Tutup"
                    className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-default"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                {/* Komponen filter yang sama dengan desktop, diperbesar untuk sentuhan. */}
                <div className="flex flex-col gap-3 [&>div]:grid [&>div]:grid-cols-2 [&>div]:gap-3 [&_select]:h-11 [&_select]:w-full [&_select]:max-w-none [&_select]:text-base">
                  {children}
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={reset}
                    disabled={pending || activeCount === 0}
                    className="h-11 flex-1 rounded-lg border border-border text-sm font-medium disabled:opacity-50"
                  >
                    {pending ? "Mereset..." : "Reset"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="h-11 flex-1 rounded-lg bg-accent text-sm font-medium text-accent-foreground"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
    </>
  );
}