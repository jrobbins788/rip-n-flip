"""One voter gets one row on a pull.

The weekly Pro reward counts pull_thumbs rows. Two requests that both read
"no vote yet" used to both insert, so one person counted twice.
"""
from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from pymongo.errors import DuplicateKeyError

os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("DB_NAME", "test_thumb_vote_once")

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import routes.social as social  # noqa: E402
from routes.social import PullThumbVote  # noqa: E402


def _match_value(actual, expected) -> bool:
    if isinstance(expected, dict):
        if "$gt" in expected:
            return isinstance(actual, (int, float)) and actual > expected["$gt"]
        if "$in" in expected:
            return actual in expected["$in"]
        raise AssertionError(f"unsupported operator {expected}")
    return actual == expected


def _match(doc: dict, query: dict) -> bool:
    for key, expected in query.items():
        if not _match_value(doc.get(key), expected):
            return False
    return True


class Thumbs:
    def __init__(self, docs=None, *, stale_empty_reads: int = 0):
        self.docs = [dict(doc) for doc in (docs or [])]
        self.stale_empty_reads = stale_empty_reads
        self.reads = 0
        self._next_id = 1

    async def find_one(self, query, projection=None):
        self.reads += 1
        if self.reads <= self.stale_empty_reads:
            return None
        for doc in self.docs:
            if _match(doc, query):
                return dict(doc)
        return None

    async def insert_one(self, doc):
        for existing in self.docs:
            if existing.get("pull_id") == doc.get("pull_id") and existing.get("user_id") == doc.get("user_id"):
                raise DuplicateKeyError("E11000 duplicate key")
        stored = dict(doc)
        stored["_id"] = f"id_{self._next_id}"
        self._next_id += 1
        self.docs.append(stored)
        return SimpleNamespace(inserted_id=stored["_id"])

    async def delete_one(self, query):
        for index, doc in enumerate(self.docs):
            if _match(doc, query):
                self.docs.pop(index)
                return SimpleNamespace(deleted_count=1)
        return SimpleNamespace(deleted_count=0)

    async def delete_many(self, query):
        ids = set()
        if "$in" in (query.get("_id") or {}):
            ids = set(query["_id"]["$in"])
        kept = []
        removed = 0
        for doc in self.docs:
            if doc.get("_id") in ids:
                removed += 1
            else:
                kept.append(doc)
        self.docs = kept
        return SimpleNamespace(deleted_count=removed)

    async def update_one(self, query, update):
        for doc in self.docs:
            if _match(doc, query):
                before = dict(doc)
                doc.update(update.get("$set") or {})
                modified = 0 if doc == before else 1
                return SimpleNamespace(modified_count=modified, matched_count=1)
        return SimpleNamespace(modified_count=0, matched_count=0)

    def aggregate(self, pipeline):
        docs = sorted(
            self.docs,
            key=lambda doc: (doc.get("updated_at") or "", doc.get("created_at") or ""),
            reverse=True,
        )
        groups: dict = {}
        order = []
        for doc in docs:
            key = (doc.get("pull_id"), doc.get("user_id"))
            if key not in groups:
                groups[key] = []
                order.append(key)
            groups[key].append(doc["_id"])
        rows = []
        for key in order:
            ids = groups[key]
            if len(ids) < 2:
                continue
            rows.append({
                "_id": {"pull_id": key[0], "user_id": key[1]},
                "ids": ids,
                "n": len(ids),
            })
        return SimpleNamespace(to_list=lambda limit: _ready(rows[:limit]))

    async def count_documents(self, query):
        return sum(1 for doc in self.docs if _match(doc, query))


class Pulls:
    def __init__(self, doc):
        self.doc = dict(doc)

    async def find_one(self, query, projection=None):
        if _match(self.doc, query):
            return dict(self.doc)
        return None

    async def update_one(self, query, update):
        if not _match(self.doc, query):
            return SimpleNamespace(modified_count=0, matched_count=0)
        if "$set" in update:
            self.doc.update(update["$set"])
        for key, delta in (update.get("$inc") or {}).items():
            self.doc[key] = self.doc.get(key, 0) + delta
        return SimpleNamespace(modified_count=1, matched_count=1)


class Packs:
    def __init__(self, doc):
        self.doc = dict(doc)

    async def find_one(self, query, projection=None):
        if _match(self.doc, query):
            return dict(self.doc)
        return None


def _ready(value):
    async def _return():
        return value
    return _return()


def _db(*, stale_empty_reads: int = 0, thumbs=None, count: int = 0):
    database = SimpleNamespace(
        pull_thumbs=Thumbs(thumbs, stale_empty_reads=stale_empty_reads),
        case_pulls=Pulls({
            "pull_id": "pull_1",
            "user_id": "owner",
            "case_pack_id": "binder_1",
            "thumbs_up_count": count,
        }),
        case_packs=Packs({"case_pack_id": "binder_1", "is_public": True}),
    )
    social.db = database
    return database


async def _noop_index():
    return None


async def _noop_dethrone():
    return None


def _install(monkeypatch):
    monkeypatch.setattr(social, "_ensure_one_vote_per_user", _noop_index)

    async def _auth(request):
        return {"user_id": "voter"}

    monkeypatch.setattr(social, "require_auth", _auth)
    monkeypatch.setattr(social, "check_for_dethrone", _noop_dethrone)


def _vote(direction: str):
    return social.case_thumb_pull("pull_1", PullThumbVote(vote=direction), SimpleNamespace())


def test_second_request_that_also_saw_no_vote_does_not_count_twice(monkeypatch):
    _install(monkeypatch)
    database = _db(stale_empty_reads=2)

    async def scenario():
        first = await _vote("up")
        second = await _vote("up")
        return first, second

    first, second = asyncio.run(scenario())

    assert len(database.pull_thumbs.docs) == 1
    assert database.pull_thumbs.docs[0]["vote"] == "up"
    assert database.case_pulls.doc["thumbs_up_count"] == 1
    assert first["your_vote"] == "up"
    assert second["your_vote"] == "up"
    assert second["thumbs_up_count"] == 1


def test_voting_the_same_way_again_removes_the_vote(monkeypatch):
    _install(monkeypatch)
    database = _db()

    async def scenario():
        await _vote("up")
        return await _vote("up")

    removed = asyncio.run(scenario())

    assert database.pull_thumbs.docs == []
    assert database.case_pulls.doc["thumbs_up_count"] == 0
    assert removed["your_vote"] is None


def test_switching_an_up_vote_to_down_drops_one_from_the_count(monkeypatch):
    _install(monkeypatch)
    database = _db()

    async def scenario():
        await _vote("up")
        return await _vote("down")

    switched = asyncio.run(scenario())

    assert len(database.pull_thumbs.docs) == 1
    assert database.pull_thumbs.docs[0]["vote"] == "down"
    assert database.case_pulls.doc["thumbs_up_count"] == 0
    assert switched["your_vote"] == "down"


def test_duplicate_rows_collapse_to_one_and_the_count_matches(monkeypatch):
    _install(monkeypatch)
    database = _db(
        count=3,
        thumbs=[
            {"_id": "a", "pull_id": "pull_1", "user_id": "voter", "vote": "up", "updated_at": "2026-12-01T00:00:00+00:00"},
            {"_id": "b", "pull_id": "pull_1", "user_id": "voter", "vote": "up", "updated_at": "2026-12-03T00:00:00+00:00"},
            {"_id": "c", "pull_id": "pull_1", "user_id": "voter", "vote": "up", "updated_at": "2026-12-02T00:00:00+00:00"},
            {"_id": "d", "pull_id": "pull_1", "user_id": "other", "vote": "up", "updated_at": "2026-12-02T00:00:00+00:00"},
        ],
    )

    removed = asyncio.run(social._collapse_duplicate_votes())

    kept = {(doc["user_id"], doc["vote"]) for doc in database.pull_thumbs.docs}
    assert removed == 2
    assert kept == {("voter", "up"), ("other", "up")}
    assert database.pull_thumbs.docs[0]["_id"] == "b" or any(
        doc["_id"] == "b" for doc in database.pull_thumbs.docs
    )
    assert database.case_pulls.doc["thumbs_up_count"] == 2


def test_owner_and_private_binder_cannot_vote(monkeypatch):
    _install(monkeypatch)
    database = _db()

    async def owner():
        social.require_auth = _owner_auth
        with pytest.raises(social.HTTPException) as raised:
            await _vote("up")
        return raised.value.status_code

    async def _owner_auth(request):
        return {"user_id": "owner"}

    assert asyncio.run(owner()) == 400
    assert database.pull_thumbs.docs == []

    database.case_packs.doc["is_public"] = False

    async def _voter_auth(request):
        return {"user_id": "voter"}

    async def private():
        social.require_auth = _voter_auth
        with pytest.raises(social.HTTPException) as raised:
            await _vote("up")
        return raised.value.status_code

    assert asyncio.run(private()) == 403
