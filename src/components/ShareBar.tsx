"use client";

import Link from "next/link";
import { useState } from "react";

const MINE_KEY = "chessblend:mine";

/** Remember results this browser created, so they read "You" for the creator and use names for everyone else. */
export function rememberMine(id: string) {
  try {
    const ids: string[] = JSON.parse(localStorage.getItem(MINE_KEY) ?? "[]");
    localStorage.setItem(MINE_KEY, JSON.stringify([id, ...ids.filter((x) => x !== id)].slice(0, 200)));
  } catch {
    /* storage blocked: results just read in the third person */
  }
}

export function isMine(id: string): boolean {
  try {
    return (JSON.parse(localStorage.getItem(MINE_KEY) ?? "[]") as string[]).includes(id);
  } catch {
    return false;
  }
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

interface Props {
  url: string; // path of this result, e.g. /b/abc12345
  imagePath: string; // path of the story-sized PNG
  shareText: string;
  fileName: string;
  secondary: { label: string; href?: string; copyPath?: string }[];
}

export default function ShareBar({ url, imagePath, shareText, fileName, secondary }: Props) {
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const flash = (t: string) => {
    setNote(t);
    setTimeout(() => setNote(null), 2200);
  };
  const abs = (p: string) => new URL(p, window.location.origin).toString();

  async function shareLink() {
    const link = abs(url);
    if (navigator.share) {
      try {
        await navigator.share({ title: "ChessBlend", text: shareText, url: link });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    flash((await copy(`${shareText} ${link}`)) ? "Link copied" : link);
  }

  async function saveImage() {
    setBusy(true);
    try {
      const blob = await (await fetch(imagePath)).blob();
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          // Share the picture on its own. Adding the link made WhatsApp attach a link preview too,
          // and the preview is nearly the same picture, so it arrived twice.
          await navigator.share({ files: [file] });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      flash("Couldn't make the image, try again");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        <button onClick={shareLink} className="rounded-[14px] bg-accent px-4 py-3.5 text-[0.95rem] font-bold text-white shadow-[0_4px_0_#5d8a3a] transition hover:bg-accent-hover active:translate-y-[2px] active:shadow-[0_2px_0_#5d8a3a]">
          Share link
        </button>
        <button onClick={saveImage} disabled={busy} className="rounded-[14px] border border-card-line bg-card px-4 py-3.5 text-[0.95rem] font-bold text-fg transition hover:border-accent disabled:opacity-50">
          {busy ? "Making image" : "Save image"}
        </button>
      </div>
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-semibold">
        {secondary.map((s) =>
          s.href ? (
            <Link key={s.label} href={s.href} className="text-hl underline-offset-4 hover:underline">{s.label}</Link>
          ) : (
            <button
              key={s.label}
              onClick={async () => flash((await copy(abs(s.copyPath!))) ? "Invite link copied" : abs(s.copyPath!))}
              className="text-hl underline-offset-4 hover:underline"
            >
              {s.label}
            </button>
          ),
        )}
      </div>
      <p className={`h-5 text-center text-sm text-fg-muted transition-opacity ${note ? "opacity-100" : "opacity-0"}`} aria-live="polite">{note}</p>
    </div>
  );
}
