"""The box-page overlay keeps a source and an observation time on every live input."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from box_math import (  # noqa: E402
    FEATURED_BOX_IDS,
    live_overlay_from_verdict,
    pack_cost_source_text,
)


class LiveOverlayTests(unittest.TestCase):
    def test_five_featured_boxes(self):
        self.assertEqual(len(FEATURED_BOX_IDS), 5)
        self.assertEqual(len(set(FEATURED_BOX_IDS)), 5)

    def test_every_chase_input_has_source_and_date_key(self):
        verdict = {
            "pack_cost": 1200,
            "pack_cost_source": "sold",
            "pack_cost_data_source": "ebay_active_proxy",
            "pack_cost_observed_at": "2026-06-05T15:00:00+00:00",
            "chase_market": [
                {
                    "name": "Wembanyama Prizm RC",
                    "value_used": 400,
                    "source_label": "eBay Browse API active listings, used in place of sold prices",
                    "observed_at": "2026-06-05T15:04:00+00:00",
                    "data_source": "ebay_sold",
                },
                {
                    "name": "Edwards Choice Prizm",
                    "value_used": 500,
                    "source_label": "Midpoint of the catalog value range $200-800",
                    "observed_at": None,
                    "data_source": "estimated",
                },
            ],
            "intelligence": {"actual_hit_rate": None, "training_pulls": 0},
        }
        live = live_overlay_from_verdict(
            verdict,
            {"total_pulls": 0, "last_updated": None},
        )
        self.assertEqual(
            live["pack_cost_source_text"],
            "eBay Browse API active listings, used in place of sold prices",
        )
        self.assertEqual(live["pack_cost_observed_at"], "2026-06-05T15:00:00+00:00")
        self.assertEqual(len(live["chase"]), 2)
        for card in live["chase"]:
            self.assertTrue(card["source_label"])
            self.assertIn("observed_at", card)
        self.assertIsNone(live["chase"][1]["observed_at"])
        self.assertIsNone(live["pulls_observed_at"])

    def test_msrp_fallback_source_says_the_score_stays_neutral(self):
        text = pack_cost_source_text("msrp_fallback", None)
        self.assertIn("1.00×", text)
        self.assertIn("No sealed comp", text)


if __name__ == "__main__":
    unittest.main()
