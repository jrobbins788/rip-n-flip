"""Live-input overlay for the five featured box pages.

The page computes the score itself from these inputs so the table the reader
sees is the table that produced the verdict. This module only names each
input's source and the time it was observed. It does not change the rating.
"""

from __future__ import annotations

FEATURED_BOX_IDS = (
    "prizm-bball-hobby",
    "prizm-fball-hobby",
    "topps-chrome-baseball",
    "upperdeck-hockey-s1",
    "topps-ucl-chrome",
)


def pack_cost_source_text(source: str | None, data_source: str | None) -> str:
    """Human description of where the sealed price came from."""
    if source == "msrp_fallback":
        return (
            "No sealed comp. Market performance is held at 1.00× "
            "so a missing price does not force a TRASH rating."
        )
    if data_source == "ebay_active_proxy":
        return "eBay Browse API active listings, used in place of sold prices"
    labels = {
        "sold": "eBay sold comps",
        "active": "eBay active listings",
        "cached_sold": "Cached eBay sold comps, 7 days old or newer",
        "cached_active": "Cached eBay active listings, 7 days old or newer",
        "last_known": "Last saved sealed average, older than the 7-day cache",
    }
    return labels.get(source or "", source or "Unknown source")


def live_overlay_from_verdict(verdict: dict, hit_rates: dict | None) -> dict:
    """Shape the verdict engine already computed into dated inputs."""
    rates = hit_rates or {}
    intel = verdict.get("intelligence") or {}
    chase = []
    for card in verdict.get("chase_market") or []:
        chase.append({
            "name": card.get("name"),
            "value_used": card.get("value_used"),
            "source_label": card.get("source_label"),
            "observed_at": card.get("observed_at"),
            "data_source": card.get("data_source"),
        })
    return {
        "pack_cost": verdict.get("pack_cost"),
        "pack_cost_source": verdict.get("pack_cost_source"),
        "pack_cost_data_source": verdict.get("pack_cost_data_source"),
        "pack_cost_observed_at": verdict.get("pack_cost_observed_at"),
        "pack_cost_source_text": pack_cost_source_text(
            verdict.get("pack_cost_source"),
            verdict.get("pack_cost_data_source"),
        ),
        "chase": chase,
        "total_pulls": int(rates.get("total_pulls") or intel.get("training_pulls") or 0),
        "actual_hit_rate": intel.get("actual_hit_rate"),
        "pulls_observed_at": rates.get("last_updated"),
    }
