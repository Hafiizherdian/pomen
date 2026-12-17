"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ExternalLink, Play, X } from "lucide-react";

import { updateProjectField } from "@/app/actions";
import { parseInstagramUrl } from "@/lib/instagram";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    instgrm?: { Embeds: { process: () => void } };
  }
}

/** Embed resmi Instagram: embed.js mengubah blockquote menjadi iframe. */
function InstagramEmbed({ url }: { url: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;

    // Diisi manual karena embed.js mengganti elemennya, di luar kendali React.
    // Aman: url sudah dibersihkan parseInstagramUrl.
    box.innerHTML = `<blockquote class="instagram-media" data-instgrm-permalink="${url}" data-instgrm-version="14" style="margin:0;width:100%;min-width:0"><a href="${url}" target="_blank" rel="noopener noreferrer">Memuat konten Instagram...</a></blockquote>`;

    if (window.instgrm) {
      window.instgrm.Embeds.process();
    } else if (!document.getElementById("instagram-embed-js")) {
      const script = document.createElement("script");
      script.id = "instagram-embed-js";
      script.src = "https://www.instagram.com/embed.js";
      script.async = true;
      script.onload = () => window.instgrm?.Embeds.process();
      // Kalau gagal dimuat (diblokir/offline), hapus supaya bisa dicoba lagi.
      script.onerror = () => script.remove();
      document.body.appendChild(script);
    }

    return () => {
      box.innerHTML = "";
    };
  }, [url]);

  return <div ref={ref} className="min-h-40 w-full overflow-hidden rounded-lg text-sm" />;
}

function PreviewBody({ id, value }: { id: string; value: string }) {
  const [link, setLink] = useState(value);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const saved = parseInstagramUrl(value);

  const save = (next: string) =>
    startTransition(async () => {
      await updateProjectField(id, "preview_url", next);
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInstagramUrl(link);
    if (link.trim() && !parsed) {
      setError("Link tidak valid. Pakai link reel atau post Instagram.");
      return;
    }
    setError("");
    setLink(parsed?.url ?? "");
    save(parsed?.url ?? "");
  };

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="flex gap-2">
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://www.instagram.com/reel/..."
          aria-label="Link Instagram"
          className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-focus"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-accent px-3 text-sm font-medium text-accent-foreground disabled:opacity-60"
        >
          {pending ? "Menyimpan..." : "Simpan"}
        </button>
      </form>

      {error && <p className="text-xs text-danger">{error}</p>}

      {saved ? (
        <>
          <InstagramEmbed url={saved.url} />
          <a
            href={saved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground"
          >
            Buka di Instagram <ExternalLink className="size-3" />
          </a>
        </>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
          Belum ada preview. Tempel link reel atau post Instagram.
        </p>
      )}
    </div>
  );
}

/** Card di halaman detail project. */
export function ContentPreviewCard({ id, value }: { id: string; value: string }) {
  return (
    <section className="w-full max-w-sm space-y-3 rounded-xl border border-border bg-surface p-4">
      <h2 className="text-sm font-semibold">Preview Konten</h2>
      <PreviewBody key={value} id={id} value={value} />
    </section>
  );
}

/** Tombol di tabel: buka card preview dalam dialog. */
export function ContentPreviewButton({
  id,
  name,
  value,
}: {
  id: string;
  name: string;
  value: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
        aria-label="Preview konten"
        title={value ? "Lihat preview" : "Tambah preview"}
        className={cn(
          "cursor-pointer rounded-md p-1 transition-colors hover:bg-default hover:text-foreground",
          value ? "text-accent" : "text-muted",
        )}
      >
        <Play className={cn("size-4", value && "fill-current")} />
      </button>

      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        aria-label={`Preview ${name}`}
        className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-sm overflow-auto rounded-xl border border-border bg-surface p-0 text-foreground backdrop:bg-black/60"
      >
        {/* Dirender hanya saat terbuka, supaya video berhenti begitu ditutup. */}
        {open && (
          <div className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-sm font-semibold">{name}</h2>
              <button
                type="button"
                onClick={() => ref.current?.close()}
                aria-label="Tutup"
                className="cursor-pointer rounded-md p-1 text-muted hover:bg-default hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <PreviewBody key={value} id={id} value={value} />
          </div>
        )}
      </dialog>
    </>
  );
}