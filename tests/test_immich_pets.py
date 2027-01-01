"""Noodle Gallery pets in the Immich picker."""
from __future__ import annotations

import asyncio
import json
from types import SimpleNamespace

import pytest

from custom_components.album_slideshow import config_flow as cf
from custom_components.album_slideshow import immich
from custom_components.album_slideshow.const import (
    CONF_ALBUM_NAME,
    CONF_IMMICH_API_KEY,
    CONF_IMMICH_SELECTION_ID,
    CONF_IMMICH_SELECTION_TYPE,
    CONF_IMMICH_URL,
)

ANNA = {"id": "p1", "name": "Anna"}
REX = {"id": "d1", "name": "Rex", "type": "pet", "species": "dog"}
TOM = {"id": "c1", "name": "Tom", "type": "pet", "species": "cat"}
UNNAMED = {"id": "c2", "name": "", "type": "pet", "species": "cat"}


def _serve(monkeypatch, people, pets):
    """Answer the real client's requests; an exception is raised instead."""

    async def get(_self, path):
        if path == "/api/albums":
            return []
        if not path.startswith("/api/people"):
            return {}
        reply = pets if "type=pet" in path else people
        if isinstance(reply, Exception):
            raise reply
        return {"people": reply}

    monkeypatch.setattr(immich.ImmichClient, "_get", get)


def _choices(monkeypatch, people, pets):
    _serve(monkeypatch, people, pets)
    client = immich.ImmichClient(None, "http://immich.test", "key")
    return asyncio.run(cf._fetch_immich_choices(client))


def _options_flow(saved_people):
    updates = []
    flow = cf.ImmichOptionsFlow()
    flow.hass = SimpleNamespace(
        config_entries=SimpleNamespace(
            async_update_entry=lambda _entry, **kw: updates.append(kw)
        )
    )
    flow.config_entry = SimpleNamespace(
        entry_id="e1",
        title="Old",
        options={},
        data={
            CONF_IMMICH_URL: "http://immich.test",
            CONF_IMMICH_API_KEY: "key",
            CONF_ALBUM_NAME: "Old",
            CONF_IMMICH_SELECTION_TYPE: "composite",
            CONF_IMMICH_SELECTION_ID: json.dumps(
                {"albums": [], "people": saved_people, "favorites": False}
            ),
        },
    )
    flow.async_show_form = lambda **kw: kw
    flow.async_create_entry = lambda **kw: kw
    return flow, updates


def _defaults(form):
    return {
        str(marker): marker.default()
        for marker in form["data_schema"].schema
        if str(marker) in ("album_name", "people", "pets")
    }


def _saved_people(updates):
    return json.loads(updates[0]["data"][CONF_IMMICH_SELECTION_ID])["people"]


def test_gallery_pets_are_listed_apart_from_people(monkeypatch):
    _, people, pets = _choices(monkeypatch, [ANNA], [REX, TOM, UNNAMED])
    assert people == {"p1": "Anna"}
    assert pets == {"d1": "Rex", "c1": "Tom"}


def test_immich_ignoring_the_type_filter_shows_no_pets(monkeypatch):
    _, people, pets = _choices(monkeypatch, [ANNA], [ANNA])
    assert people == {"p1": "Anna"}
    assert pets == {}
    schema = cf._immich_select_schema({}, people, pets).schema
    assert "pets" not in {str(marker) for marker in schema}


def test_older_gallery_listing_pets_among_people(monkeypatch):
    _, people, pets = _choices(monkeypatch, [ANNA, REX], [ANNA, REX])
    assert people == {"p1": "Anna"}
    assert pets == {"d1": "Rex"}


def test_failed_pet_listing_keeps_people(monkeypatch, caplog):
    _, people, pets = _choices(monkeypatch, [ANNA], ConnectionError("down"))
    assert people == {"p1": "Anna"}
    assert pets == {}
    assert not caplog.records

    _choices(monkeypatch, ConnectionError("down"), [])
    assert [record.levelname for record in caplog.records] == ["WARNING"]


@pytest.mark.parametrize(
    ("picked", "saved"),
    [
        ({"people": ["p1"], "pets": ["d1"]}, ["p1", "d1"]),
        ({"pets": [cf._ALL_PETS]}, ["d1", "c1"]),
        ({"people": [cf._ALL_PEOPLE]}, ["p1"]),
    ],
)
def test_picked_pets_are_searched_and_cropped_like_people(picked, saved):
    fields, errors = cf._parse_immich_select(
        {CONF_ALBUM_NAME: "Mix", **picked}, {}, {"p1": "Anna"}, {"d1": "Rex", "c1": "Tom"}
    )
    selection = fields[CONF_IMMICH_SELECTION_ID]
    assert errors == {}
    assert json.loads(selection)["people"] == saved
    assert immich.build_composite_bodies(selection) == [
        {"type": "IMAGE", "personIds": [pid]} for pid in saved
    ]
    assert immich.selected_person_ids("composite", selection) == set(saved)


def test_saved_pets_are_prefilled_and_kept(monkeypatch):
    _serve(monkeypatch, [ANNA], [REX, TOM])
    flow, updates = _options_flow(["p1", "d1"])
    values = _defaults(asyncio.run(flow.async_step_init()))
    assert values["people"] == ["p1"]
    assert values["pets"] == ["d1"]

    asyncio.run(flow.async_step_immich_select(values))
    assert _saved_people(updates) == ["p1", "d1"]


def test_saved_pet_survives_a_failed_pet_listing(monkeypatch):
    _serve(monkeypatch, [ANNA], ConnectionError("down"))
    flow, updates = _options_flow(["p1", "d1"])
    values = _defaults(asyncio.run(flow.async_step_init()))

    asyncio.run(flow.async_step_immich_select(values))
    assert _saved_people(updates) == ["p1", "d1"]
