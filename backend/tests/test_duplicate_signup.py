"""Overlapping signups for one email must create one account.

Register and Google sign-in used to read "no user" and then insert. A second
request in that gap created another account, and the next login opened
whichever document Mongo returned first.
"""
import asyncio
import copy
import os
import sys
import uuid
from pathlib import Path

import pytest
from fastapi import HTTPException, Response

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))
sys.path.insert(0, str(BACKEND / "vendor"))
os.environ.setdefault("MONGO_URL", "mongodb://127.0.0.1:27017")
os.environ.setdefault("DB_NAME", "ripnflip_duplicate_signup_test")
os.environ.setdefault("JWT_SECRET", "duplicate-signup-test-secret")
os.environ.setdefault("DISABLE_SCHEDULER", "1")

import server  # noqa: E402
from pymongo import ReturnDocument  # noqa: E402
from pymongo.errors import DuplicateKeyError  # noqa: E402


def _matches(doc, query):
    for key, expected in query.items():
        if doc.get(key) != expected:
            return False
    return True


class _Users:
    def __init__(self):
        self.docs = []

    async def find_one(self, query, projection=None):
        # Yield so two check-then-insert signups can both observe an empty collection.
        await asyncio.sleep(0)
        for doc in self.docs:
            if _matches(doc, query):
                stored = copy.deepcopy(doc)
                stored.pop("_id", None)
                return stored
        return None

    async def find_one_and_update(self, query, update, upsert=False, return_document=None):
        await asyncio.sleep(0)
        for doc in self.docs:
            if not _matches(doc, query):
                continue
            before = copy.deepcopy(doc)
            if return_document == ReturnDocument.BEFORE:
                for key, value in (update.get("$set") or {}).items():
                    doc[key] = copy.deepcopy(value)
                before.pop("_id", None)
                return before
            for key, value in (update.get("$set") or {}).items():
                doc[key] = copy.deepcopy(value)
            stored = copy.deepcopy(doc)
            stored.pop("_id", None)
            return stored
        if not upsert:
            return None
        created = {}
        for key, value in (update.get("$setOnInsert") or {}).items():
            created[key] = copy.deepcopy(value)
        for key, value in (update.get("$set") or {}).items():
            created[key] = copy.deepcopy(value)
        created["_id"] = uuid.uuid4().hex
        self.docs.append(created)
        if return_document == ReturnDocument.BEFORE:
            return None
        stored = copy.deepcopy(created)
        stored.pop("_id", None)
        return stored

    async def create_index(self, key, unique=False, name=None):
        return name or key

    async def update_one(self, query, update, upsert=False):
        for doc in self.docs:
            if not _matches(doc, query):
                continue
            for key, value in (update.get("$set") or {}).items():
                doc[key] = copy.deepcopy(value)
            return None
        return None

    async def insert_one(self, doc):
        stored = copy.deepcopy(doc)
        stored["_id"] = uuid.uuid4().hex
        self.docs.append(stored)
        return stored


class _Sessions:
    def __init__(self):
        self.docs = []

    async def insert_one(self, doc):
        stored = copy.deepcopy(doc)
        stored["_id"] = uuid.uuid4().hex
        self.docs.append(stored)
        return stored


class _DB:
    def __init__(self):
        self.users = _Users()
        self.user_sessions = _Sessions()


class _OAuthResponse:
    def __init__(self, payload):
        self.status_code = 200
        self._payload = payload

    def json(self):
        return self._payload


class _OAuthClient:
    def __init__(self, payload):
        self._payload = payload

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def get(self, url, headers=None):
        await asyncio.sleep(0)
        return _OAuthResponse(self._payload)


@pytest.fixture
def db(monkeypatch):
    fake = _DB()
    monkeypatch.setattr(server, "db", fake)
    monkeypatch.setattr(server, "_user_email_index_ready", False)
    monkeypatch.setattr(server, "_user_email_index_warned", False)
    return fake


def test_parallel_register_creates_one_account(db):
    body = server.UserCreate(email="fan@example.com", password="secret12", name="Fan")

    async def run():
        return await asyncio.gather(
            server.register(body, Response()),
            server.register(body, Response()),
            return_exceptions=True,
        )

    results = asyncio.run(run())
    created = [result for result in results if not isinstance(result, Exception)]
    rejected = [result for result in results if isinstance(result, HTTPException)]

    assert len(db.users.docs) == 1
    assert len(created) == 1
    assert len(rejected) == 1
    assert rejected[0].status_code == 400
    assert created[0]["user_id"] == db.users.docs[0]["user_id"]
    assert created[0]["email"] == "fan@example.com"


def test_second_register_does_not_replace_the_password(db):
    body = server.UserCreate(email="fan@example.com", password="secret12", name="Fan")
    other = server.UserCreate(email="fan@example.com", password="different-password", name="Other")

    async def run():
        await server.register(body, Response())
        with pytest.raises(HTTPException) as raised:
            await server.register(other, Response())
        return raised.value

    error = asyncio.run(run())
    assert error.status_code == 400
    assert len(db.users.docs) == 1
    assert db.users.docs[0]["name"] == "Fan"
    assert server.verify_password("secret12", db.users.docs[0]["password_hash"])
    assert not server.verify_password("different-password", db.users.docs[0]["password_hash"])


def test_parallel_google_sign_in_creates_one_account(db, monkeypatch):
    payload = {
        "email": "fan@example.com",
        "name": "Fan",
        "picture": "https://example.com/fan.png",
        "session_token": "sess_shared",
    }
    monkeypatch.setattr(server.httpx, "AsyncClient", lambda: _OAuthClient(payload))

    async def run():
        return await asyncio.gather(
            server.process_session(_request("sess_a"), Response()),
            server.process_session(_request("sess_b"), Response()),
        )

    results = asyncio.run(run())
    assert len(db.users.docs) == 1
    assert results[0]["user_id"] == results[1]["user_id"] == db.users.docs[0]["user_id"]
    assert db.users.docs[0]["name"] == "Fan"
    assert db.users.docs[0]["picture"] == "https://example.com/fan.png"
    assert {doc["user_id"] for doc in db.user_sessions.docs} == {db.users.docs[0]["user_id"]}
    assert len(db.user_sessions.docs) == 2


def test_google_sign_in_keeps_the_existing_account(db, monkeypatch):
    db.users.docs.append({
        "_id": "existing",
        "user_id": "user_existing",
        "email": "fan@example.com",
        "name": "Original",
        "password_hash": server.hash_password("secret12"),
        "picture": None,
        "cash_app_tag": "$fan",
    })
    monkeypatch.setattr(
        server.httpx,
        "AsyncClient",
        lambda: _OAuthClient({
            "email": "fan@example.com",
            "name": "From Google",
            "picture": "https://example.com/new.png",
            "session_token": "sess_google",
        }),
    )

    result = asyncio.run(server.process_session(_request("sess_google"), Response()))

    assert result["user_id"] == "user_existing"
    assert len(db.users.docs) == 1
    assert db.users.docs[0]["name"] == "From Google"
    assert db.users.docs[0]["picture"] == "https://example.com/new.png"
    assert db.users.docs[0]["cash_app_tag"] == "$fan"
    assert server.verify_password("secret12", db.users.docs[0]["password_hash"])
    assert db.user_sessions.docs[0]["user_id"] == "user_existing"


def test_register_uses_the_account_that_won_the_insert(db, monkeypatch):
    """The unique index rejects the losing insert. That request must not create another user."""
    db.users.docs.append({
        "_id": "winner",
        "user_id": "user_winner",
        "email": "fan@example.com",
        "name": "Winner",
        "password_hash": server.hash_password("secret12"),
        "picture": None,
        "cash_app_tag": None,
    })

    async def lost_insert(query, update, upsert=False, return_document=None):
        raise DuplicateKeyError("E11000 duplicate key error collection: users index: users_email_unique")

    monkeypatch.setattr(db.users, "find_one_and_update", lost_insert)
    body = server.UserCreate(email="fan@example.com", password="other-password", name="Loser")

    async def run():
        with pytest.raises(HTTPException) as raised:
            await server.register(body, Response())
        return raised.value

    error = asyncio.run(run())
    assert error.status_code == 400
    assert len(db.users.docs) == 1
    assert db.users.docs[0]["user_id"] == "user_winner"
    assert server.verify_password("secret12", db.users.docs[0]["password_hash"])


def test_google_sign_in_without_an_email_creates_no_account(db, monkeypatch):
    monkeypatch.setattr(
        server.httpx,
        "AsyncClient",
        lambda: _OAuthClient({"name": "No Email", "session_token": "sess_none"}),
    )

    async def run():
        with pytest.raises(HTTPException) as raised:
            await server.process_session(_request("sess_none"), Response())
        return raised.value

    error = asyncio.run(run())
    assert error.status_code == 400
    assert db.users.docs == []
    assert db.user_sessions.docs == []


class _Request:
    def __init__(self, session_id):
        self._session_id = session_id

    async def json(self):
        return {"session_id": self._session_id}


def _request(session_id):
    return _Request(session_id)
