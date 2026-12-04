import type { Persona } from "@/lib/persona";
import { PieceIcon } from "./charts";

/** A full-slide chess personality: name, piece, tagline and the numbers behind it. */
export default function PersonaSlide({ p, intro, color }: { p: Persona; intro: string; color: "w" | "b" }) {
  return (
    <div className="flex flex-1 flex-col">
      <p className="eyebrow rise text-fg-muted">{intro}</p>
      <h2 className="display rise rise-1 mt-2.5 text-[2.55rem] font-normal leading-[1.04]">{p.name}</h2>
      <p className="rise rise-2 mt-2 max-w-[30ch] text-[1.05rem] leading-7 text-fg-muted">{p.tagline}</p>
      <div className="pop rise-2 my-auto flex justify-center py-3">
        <div className={`rounded-full p-4 ${color === "b" ? "bg-[var(--board-light)] shadow-[0_12px_30px_rgba(0,0,0,0.12)]" : "bg-black/15"}`}>
          <PieceIcon piece={p.piece} color={color} size={104} />
        </div>
      </div>
      <ul className="flex flex-col gap-2.5">
        {p.receipts.map((x, k) => (
          <li key={x.label} className={`rise rise-${k + 3} rounded-[18px] border border-card-line bg-card px-4 py-3`}>
            <div className="flex items-baseline gap-3">
              <span className="display shrink-0 text-[2rem] font-bold leading-none tabular-nums">{x.big}</span>
              <span className="min-w-0 text-[0.92rem] font-medium leading-5">{x.label}</span>
            </div>
            {x.note && <p className="mt-1 text-xs font-bold uppercase tracking-[0.08em] text-hl">{x.note}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
