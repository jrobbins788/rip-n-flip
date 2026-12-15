"""A non-finite price must not be stored, and must not take the marketplace down.

Pydantic accepts the JSON strings "NaN" and "Infinity" as floats. The listing
was inserted before the response was encoded, and Starlette then refuses to
emit NaN or Infinity. The next GET /listings serializes every active row, so
one bad price returns 500 for every shopper.
"""
from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("DB_NAME", "ripnflip_listing_price_test")
os.environ.setdefault("JWT_SECRET", "listing-price-test-secret")

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "vendor"))

import server  # noqa: E402


def _listing(**overrides):
    doc = {
        "listing_id": "listing_good",
        "user_id": "seller_1",
        "seller_name": "Seller",
        "title": "Prizm RC",
        "description": "Near mint",
        "sport": "NFL",
        "card_type": "Rookie",
        "player_name": "CJ Stroud",
        "team": "Texans",
        "year": "2024",
        "brand": "Panini",
        "condition": "Near Mint",
        "price": 25.0,
        "is_tradeable": False,
        "images": [],
        "status": "active",
        "created_at": "2026-10-01T00:00:00+00:00",
    }
    doc.update(overrides)
    return doc


class _Cursor:
    def __init__(self, rows):
        self.rows = rows

    def sort(self, *args, **kwargs):
        return self

    def skip(self, *args, **kwargs):
        return self

    def limit(self, *args, **kwargs):
        return self

    async def to_list(self, limit):
        return list(self.rows)[:limit]


class _Listings:
    def __init__(self, rows):
        self.rows = rows
        self.inserted = []
        self.updates = []

    def find(self, query, projection=None):
        return _Cursor(self.rows)

    async def find_one(self, query, projection=None):
        for row in self.rows:
            if row.get("listing_id") == query.get("listing_id"):
                return dict(row)
        return None

    async def insert_one(self, doc):
        self.inserted.append(doc)
        return doc

    async def update_one(self, query, update):
        self.updates.append((query, update))
        return SimpleNamespace(matched_count=1, modified_count=1)


def _auth(monkeypatch, listings):
    monkeypatch.setattr(server, "db", SimpleNamespace(listings=listings))

    async def user(_request):
        return {"user_id": "seller_1", "name": "Seller"}

    async def pro(_user_id):
        return "pro"

    async def noop():
        return None

    monkeypatch.setattr(server, "require_auth", user)
    monkeypatch.setattr(server, "_user_tier", pro)
    monkeypatch.setattr(server, "_reconcile_checkout_holds", noop)


def _body(price):
    return {
        "title": "Prizm RC",
        "description": "Near mint",
        "sport": "NFL",
        "card_type": "Rookie",
        "player_name": "CJ Stroud",
        "condition": "Near Mint",
        "price": price,
        "images": [],
    }


@pytest.mark.parametrize("price", ["NaN", "Infinity", "-Infinity", "inf"])
def test_create_listing_rejects_nonfinite_price_before_insert(monkeypatch, price):
    listings = _Listings([])
    _auth(monkeypatch, listings)
    client = TestClient(server.app, raise_server_exceptions=False)

    response = client.post("/api/listings", json=_body(price))

    assert response.status_code == 400
    assert listings.inserted == []


def test_update_listing_rejects_nonfinite_price_before_write(monkeypatch):
    listings = _Listings([_listing()])
    _auth(monkeypatch, listings)
    client = TestClient(server.app, raise_server_exceptions=False)

    response = client.put("/api/listings/listing_good", json=_body("NaN"))

    assert response.status_code == 400
    assert listings.updates == []


def test_marketplace_list_skips_a_stored_nonfinite_price(monkeypatch):
    listings = _Listings([
        _listing(),
        _listing(listing_id="listing_nan", price=float("nan")),
        _listing(listing_id="listing_inf", price=float("inf")),
    ])
    _auth(monkeypatch, listings)
    client = TestClient(server.app, raise_server_exceptions=False)

    response = client.get("/api/listings")

    assert response.status_code == 200
    body = response.json()
    assert [row["listing_id"] for row in body] == ["listing_good"]


def test_listing_detail_does_not_serialize_a_nonfinite_price(monkeypatch):
    listings = _Listings([_listing(price=float("nan"))])
    _auth(monkeypatch, listings)
    client = TestClient(server.app, raise_server_exceptions=False)

    response = client.get("/api/listings/listing_good")

    assert response.status_code == 404


def test_cash_app_trade_does_not_claim_a_nonfinite_listing(monkeypatch):
    listings = _Listings([_listing(price=float("nan"), user_id="seller_1")])
    users_called = []

    class _Users:
        async def find_one(self, query, projection=None):
            users_called.append(query)
            return {"user_id": "seller_1", "cash_app_tag": "seller"}

    _auth(monkeypatch, listings)
    server.db.users = _Users()

    async def buyer(_request):
        return {"user_id": "buyer_1", "name": "Buyer"}

    monkeypatch.setattr(server, "require_auth", buyer)

    with pytest.raises(HTTPException) as raised:
        asyncio.run(server.trade_initiate(server.TradeInitiate(listing_id="listing_good"), None))

    assert raised.value.status_code == 400
    assert listings.updates == []
    assert users_called == []
