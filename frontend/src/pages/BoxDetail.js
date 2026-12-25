import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Navbar from "../components/Navbar";
import usePageMeta from "../hooks/usePageMeta";
import { boxBySlug, computeLedger, formatObserved } from "../lib/boxMath";

const ratingColor = {
  DUB: "#39FF14",
  MID: "#FACC15",
  TRASH: "#FF3939",
  "No market data yet": "#E5E7EB",
};

function basisCopy(ledger) {
  if (ledger.basis === "catalog") {
    return "This pass uses the catalog. Checklist odds and chase ranges have no observation date. With no sealed comp the box is not rated. A rating compares sealed market demand with MSRP.";
  }
  if (ledger.packCostSource === "msrp_fallback") {
    return "The price service answered and still had no sealed comp, so market performance stays at 1.00×. Chase rows use a live value only when one came back.";
  }
  return "Sealed and chase rows use the latest comp the price service returned. Checklist odds stay on the catalog, which is why those dates stay empty.";
}

export default function BoxDetail() {
  const { slug } = useParams();
  const box = boxBySlug(slug);
  const [live, setLive] = useState(null);
  const [liveState, setLiveState] = useState(process.env.REACT_APP_BACKEND_URL ? "loading" : "off");

  usePageMeta({
    title: box ? `${box.name} — Rip N' Flip` : "Box not found — Rip N' Flip",
    description: box
      ? `Full score math for ${box.name}: every input, its source, its date, and the verdict.`
      : "That box is not on the index.",
    path: `/box/${slug || ""}`,
    image: box ? `/og/${box.slug}.png` : undefined,
  });

  useEffect(() => {
    if (!box || !process.env.REACT_APP_BACKEND_URL) return undefined;
    const controller = new AbortController();
    setLive(null);
    setLiveState("loading");
    fetch(`${process.env.REACT_APP_BACKEND_URL}/api/boxes/${box.slug}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((payload) => {
        setLive(payload.live || null);
        setLiveState(payload.live ? "live" : "catalog");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setLive(null);
        setLiveState("catalog");
      });
    return () => controller.abort();
  }, [box]);

  if (!box) {
    return (
      <div className="min-h-screen bg-[#050505] noise-bg">
        <Navbar />
        <main className="pt-24 pb-16 px-4">
          <div className="max-w-3xl mx-auto" data-testid="box-missing">
            <Link to="/boxes" className="inline-flex items-center gap-2 text-white/60 hover:text-white font-mono text-sm mb-6" data-testid="box-back-link">
              <ArrowLeft className="w-4 h-4" /> All boxes
            </Link>
            <h1 className="font-heading text-4xl text-white uppercase">That box is not on the index</h1>
            <p className="text-white/60 mt-3">The index has five boxes. This address is not one of them.</p>
          </div>
        </main>
      </div>
    );
  }

  const ledger = computeLedger(box, liveState === "live" ? live : null);
  const color = ratingColor[ledger.rating] || "#FFFFFF";

  return (
    <div className="min-h-screen bg-[#050505] noise-bg">
      <Navbar />
      <main className="pt-24 pb-16 px-4">
        <div className="max-w-5xl mx-auto">
          <Link
            to="/boxes"
            className="inline-flex items-center gap-2 text-white/60 hover:text-white font-mono text-sm mb-6"
            data-testid="box-back-link"
          >
            <ArrowLeft className="w-4 h-4" /> All boxes
          </Link>

          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-[10px] font-mono px-2 py-0.5 border border-white/20 text-white/70">{box.sport}</span>
            <span className="text-[10px] font-mono text-[#FF0099]">{box.badge}</span>
          </div>
          <h1 className="font-heading text-4xl sm:text-6xl font-black text-white uppercase tracking-tight leading-none">
            {box.name}
          </h1>
          <p className="text-white/55 italic mt-2">{box.tagline}</p>

          <section
            className="mt-8 border-2 p-5 sm:p-7"
            style={{ borderColor: color, background: `linear-gradient(135deg, ${color}18, #0a0a0a 55%)` }}
            data-testid="box-verdict"
          >
            <div className="text-[10px] font-mono tracking-[0.25em] text-white/50 mb-2">VERDICT</div>
            <p className="font-heading text-2xl sm:text-4xl font-black leading-tight" style={{ color }} data-testid="box-verdict-line">
              {ledger.verdictLine}
            </p>
            <p className="text-white/60 text-sm mt-3 max-w-3xl" data-testid="box-basis">
              {liveState === "loading" ? "Checking the price service. The table below is the catalog pass until that returns." : basisCopy(ledger)}
            </p>
          </section>

          <section className="mt-8" data-testid="box-math">
            <h2 className="font-heading text-xl text-white tracking-widest mb-3">THE MATH</h2>
            <div className="overflow-x-auto border border-[#27272a]">
              <table className="w-full text-left text-sm min-w-[760px]" data-testid="box-math-table">
                <caption className="sr-only">
                  Score math for {box.name}. The rating rule is the only row that sets the verdict.
                </caption>
                <thead className="bg-white/5 text-[10px] font-mono uppercase tracking-wider text-white/50">
                  <tr>
                    <th className="px-3 py-2 font-medium">Step</th>
                    <th className="px-3 py-2 font-medium">Formula</th>
                    <th className="px-3 py-2 font-medium">Substituted</th>
                    <th className="px-3 py-2 font-medium">Result</th>
                    <th className="px-3 py-2 font-medium">Sets the verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.math.map((row) => (
                    <tr key={row.step} className="border-t border-white/10 align-top" data-testid={`box-math-${row.step.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                      <th className="px-3 py-3 font-heading text-white text-left font-semibold">{row.step}</th>
                      <td className="px-3 py-3 text-white/70 font-mono text-xs">{row.formula}</td>
                      <td className="px-3 py-3 text-white/80 font-mono text-xs">{row.substitution}</td>
                      <td className="px-3 py-3 font-mono text-[#00F0FF] whitespace-nowrap">{row.result}</td>
                      <td className="px-3 py-3 font-mono text-xs" style={{ color: row.setsVerdict ? color : "rgba(255,255,255,0.4)" }}>
                        {row.setsVerdict ? "Yes" : "No"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8" data-testid="box-inputs">
            <h2 className="font-heading text-xl text-white tracking-widest mb-3">EVERY INPUT</h2>
            <div className="overflow-x-auto border border-[#27272a]">
              <table className="w-full text-left text-sm min-w-[720px]" data-testid="box-inputs-table">
                <caption className="sr-only">
                  Every input for {box.name}, with its source and the date it was observed.
                </caption>
                <thead className="bg-white/5 text-[10px] font-mono uppercase tracking-wider text-white/50">
                  <tr>
                    <th className="px-3 py-2 font-medium">Input</th>
                    <th className="px-3 py-2 font-medium">Value</th>
                    <th className="px-3 py-2 font-medium">Source</th>
                    <th className="px-3 py-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.inputs.map((input) => (
                    <tr key={input.name} className="border-t border-white/10 align-top" data-testid="box-input-row">
                      <th className="px-3 py-3 font-heading text-white text-left font-semibold">{input.name}</th>
                      <td className="px-3 py-3 font-mono text-[#00F0FF] whitespace-nowrap">{input.value}</td>
                      <td className="px-3 py-3 text-white/75 text-xs" data-testid="box-input-source">{input.source}</td>
                      <td className="px-3 py-3 font-mono text-xs text-white/70 whitespace-nowrap" data-testid="box-input-date">
                        {formatObserved(input.date)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <Link
            to="/boxes"
            className="inline-flex items-center gap-2 mt-8 text-[#39FF14] font-mono text-sm hover:underline"
            data-testid="box-back-link-footer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to the index
          </Link>
        </div>
      </main>
    </div>
  );
}
