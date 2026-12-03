"""Subscription writes taken from a Stripe Subscription object.

Webhook bodies are not a source of truth. Callers must pass the object returned
by Subscription.retrieve. A forged event can name any customer and status;
only the retrieved subscription is applied.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from entitlements import parse_iso_datetime


def _as_mapping(sub: Any) -> Optional[dict]:
    if isinstance(sub, dict):
        return sub
    if hasattr(sub, "to_dict_recursive"):
        converted = sub.to_dict_recursive()
        return converted if isinstance(converted, dict) else None
    if hasattr(sub, "to_dict"):
        converted = sub.to_dict()
        return converted if isinstance(converted, dict) else None
    return None


def _positive_unix(value: Any) -> Optional[int]:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if value <= 0:
        return None
    return int(value)


def _period_end_unix(data: dict) -> Optional[int]:
    """Stripe API 2025-03-31+ stores current_period_end on the subscription item.

    Older API versions still send it on the subscription. stripe-python 14
    requests 2026-01-28.clover, which only returns the item field. Without
    that timestamp an active subscription would not set pro_until.
    """
    top = _positive_unix(data.get("current_period_end"))
    if top is not None:
        return top
    items = data.get("items")
    rows = items.get("data") if isinstance(items, dict) else None
    if not isinstance(rows, list):
        return None
    ends = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        parsed = _positive_unix(row.get("current_period_end"))
        if parsed is not None:
            ends.append(parsed)
    return max(ends) if ends else None


def subscription_write_from_stripe(sub: Any) -> Optional[dict]:
    """Return ``{"customer_id", "set"}`` or None when nothing may be written.

    ``set`` is a Mongo ``$set`` document. Callers stamp ``subscription.updated_at``.
    """
    data = _as_mapping(sub)
    if not data:
        return None

    customer_id = data.get("customer")
    if isinstance(customer_id, dict):
        customer_id = customer_id.get("id")
    if not isinstance(customer_id, str) or not customer_id.startswith("cus_"):
        return None

    status = data.get("status")
    if not isinstance(status, str) or not status:
        return None

    sub_id = data.get("id")
    if not isinstance(sub_id, str) or not sub_id.startswith("sub_"):
        return None

    period_end = _period_end_unix(data)
    period_end_iso = None
    if period_end is not None:
        period_end_iso = datetime.fromtimestamp(period_end, tz=timezone.utc).isoformat()

    fields = {
        "subscription.status": "canceled" if status == "canceled" else status,
        "subscription.stripe_subscription_id": sub_id,
        "subscription.current_period_end": period_end_iso,
        "subscription.cancel_at_period_end": bool(data.get("cancel_at_period_end", False)),
    }
    if status == "active" and period_end_iso:
        fields["tier"] = "pro"
        fields["pro_until"] = period_end_iso
        fields["pro_source"] = "stripe_subscription"
    elif status == "canceled":
        fields["tier"] = "free"
    return {"customer_id": customer_id, "set": fields}


# Statuses that still represent the subscription the customer is paying for.
_LIVE_STATUSES = frozenset({"active", "trialing"})


def should_apply_subscription_write(
    user: dict,
    retrieved_id: Optional[str],
    retrieved_status: Optional[str],
    retrieved_period_end: Any,
) -> bool:
    """Ignore a webhook that would replace a different live subscription.

    A customer can have two Stripe subscriptions: a second checkout while the
    first is still active, or a new signup while the canceled subscription's
    webhook is still retrying. The handler loads whichever id the event names.
    Writing that object over the user drops Pro and points the next renewal at
    the subscription that already ended, while the other one keeps billing.
    """
    stored = (user or {}).get("subscription") or {}
    stored_id = stored.get("stripe_subscription_id")
    if (
        not isinstance(stored_id, str)
        or not stored_id.startswith("sub_")
        or not isinstance(retrieved_id, str)
        or stored_id == retrieved_id
    ):
        return True
    if stored.get("status") not in _LIVE_STATUSES:
        return True
    if retrieved_status not in _LIVE_STATUSES:
        return False
    incoming_end = parse_iso_datetime(retrieved_period_end)
    stored_end = parse_iso_datetime(stored.get("current_period_end"))
    if incoming_end is None:
        return False
    if stored_end is None:
        return True
    return incoming_end > stored_end
