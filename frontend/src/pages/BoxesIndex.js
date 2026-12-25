import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import usePageMeta from "../hooks/usePageMeta";
import { FEATURED_BOXES, formatMoney } from "../lib/boxMath";

const sportColors = {
  NBA: "border-red-500/40 bg-red-600/10 text-red-300",
  NFL: "border-blue-500/40 bg-blue-600/10 text-blue-300",
  MLB: "border-indigo-500/40 bg-indigo-600/10 text-indigo-300",
  NHL: "border-gray-500/40 bg-gray-600/10 text-gray-200",
  Soccer: "border-purple-500/40 bg-purple-600/10 text-purple-300",
};

export default function BoxesIndex() {
  usePageMeta({
    title: "Box math — Rip N' Flip",
    description: "Five flagship boxes. Open one for the full score math, every input, and where each number came from.",
    path: "/boxes",
  });

  return (
    <div className="min-h-screen bg-[#050505] noise-bg">
      <Navbar />
      <main className="pt-24 pb-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-[#39FF14]/10 border border-[#39FF14]/40 px-3 py-1 mb-3">
            <span className="text-[#39FF14] font-mono text-xs tracking-widest">FIVE BOXES</span>
          </div>
          <h1 className="font-heading text-5xl sm:text-7xl font-black text-white uppercase tracking-tight">
            BOX <span className="text-[#39FF14]">MATH</span>
          </h1>
          <p className="text-white/60 mt-3 max-w-2xl">
            One flagship box for each sport. Open a card for the score table, every input with its source and date, and the verdict line.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mt-10" data-testid="box-index">
            {FEATURED_BOXES.map((box) => {
              const sportClass = sportColors[box.sport] || "border-white/20 bg-white/5 text-white/80";
              return (
                <Link
                  key={box.slug}
                  to={`/box/${box.slug}`}
                  data-testid={`box-card-${box.slug}`}
                  className="group bg-[#0a0a0a] border border-[#27272a] hover:border-[#39FF14] p-5 transition-all flex flex-col"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <span className={`inline-flex text-[10px] font-mono px-2 py-0.5 border ${sportClass}`}>
                      {box.sport}
                    </span>
                    <span className="text-[10px] font-mono text-[#FF0099]">{box.badge}</span>
                  </div>
                  <h2 className="font-heading text-2xl text-white leading-tight tracking-tight">{box.name}</h2>
                  <p className="text-white/50 text-sm italic mt-1">{box.tagline}</p>
                  <p className="text-white/55 text-sm mt-3 flex-1">{box.whyHot}</p>
                  <div className="flex items-end justify-between mt-5 pt-3 border-t border-white/10">
                    <div>
                      <div className="text-[9px] font-mono uppercase text-white/40">Catalog MSRP</div>
                      <div className="font-mono text-[#00F0FF] text-xl">{formatMoney(box.retailPrice)}</div>
                    </div>
                    <span className="text-[11px] font-mono uppercase tracking-widest text-[#39FF14] group-hover:underline">
                      Full math →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
