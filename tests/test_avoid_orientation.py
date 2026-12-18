"""Avoid mode: the slide's details describe the photo it shows (#76)."""
from __future__ import annotations

import asyncio
from collections import Counter
import io
import random
import types

import pytest
from PIL import Image

from custom_components.album_slideshow import camera
from custom_components.album_slideshow.const import (
    DOMAIN,
    FILL_COVER,
    ORDER_ALBUM,
    ORDER_RANDOM,
    ORIENTATION_MISMATCH_AVOID,
)
from custom_components.album_slideshow.coordinator import MediaItem
from custom_components.album_slideshow.store import SlideshowStore


def _jpeg(width: int, height: int) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (width, height), "gray").save(out, "JPEG")
    return out.getvalue()


_LANDSCAPE = _jpeg(32, 18)
_PORTRAIT = _jpeg(18, 32)


def _album(pattern: str, *, dims: bool = True) -> list[MediaItem]:
    """One photo per letter: L is landscape, P is portrait."""
    items = []
    for index, kind in enumerate(pattern):
        name = f"{kind}{index}"
        width, height = (18, 32) if kind == "P" else (32, 18)
        items.append(MediaItem(
            url=f"https://example.test/{name}.jpg",
            width=width if dims else None,
            height=height if dims else None,
            mime_type="image/jpeg",
            filename=name,
            photo_id=name,
        ))
    return items


class _Hass:
    def __init__(self):
        self.data = {DOMAIN: {}}

    async def async_add_executor_job(self, func, *args):
        return func(*args)


@pytest.fixture
def drawn(monkeypatch):
    """Names of the photos actually drawn, in order."""
    names: list[str] = []

    async def fetch(self, url):
        return _PORTRAIT if url.rsplit("/", 1)[-1].startswith("P") else _LANDSCAPE

    def render(img, fill_mode, width, height, hints, *rest):
        names.append(hints.name)
        return Image.new("RGB", (8, 8))

    monkeypatch.setattr(camera.AlbumSlideshowCamera, "_fetch_bytes", fetch)
    monkeypatch.setattr(camera.ip, "render_image", render)
    return names


def _cam(order_mode: str, seed: int = 3):
    cam = camera.AlbumSlideshowCamera.__new__(camera.AlbumSlideshowCamera)
    cam.hass = _Hass()
    cam.entry = types.SimpleNamespace(title="Test")
    cam.coordinator = None
    cam._download_cache = None
    cam.store = SlideshowStore(
        order_mode=order_mode,
        portrait_mode=ORIENTATION_MISMATCH_AVOID,
        fill_mode=FILL_COVER,
        aspect_ratio="16:9",
        max_resolution="480p",
    )
    cam._index = 0
    cam._random_order = []
    cam._random_pos = 0
    cam._recent_urls = []
    cam._rng = random.Random(seed)
    return cam


def _play(cam, items, slides: int) -> list[camera._RenderedFrame]:
    async def run():
        cursor = cam._capture_cursor()
        frames = []
        for _ in range(slides):
            frame = await cam._render_available_frame(cursor, items, advance=True)
            cursor = frame.cursor
            frames.append(frame)
        return frames

    return asyncio.run(run())


@pytest.mark.parametrize("order_mode", [ORDER_ALBUM, ORDER_RANDOM])
@pytest.mark.parametrize("dims", [True, False], ids=["metadata", "downloaded"])
def test_details_describe_the_photo_on_screen(drawn, order_mode, dims):
    items = _album("LPPLPLLPPPLPLPPL", dims=dims)
    frames = _play(_cam(order_mode), items, 12)

    for frame, name in zip(frames, drawn, strict=True):
        assert name.startswith("L")
        # Captions, current_url and Hide current photo all read this index.
        assert items[frame.cursor.index].filename == name
        assert frame.meta["photo_ids"] == [name]


def test_album_order_skips_only_the_photos_with_the_wrong_orientation(drawn):
    items = _album("LPLLPPL")
    _play(_cam(ORDER_ALBUM), items, 5)
    assert drawn == ["L2", "L3", "L6", "L0", "L2"]


@pytest.mark.parametrize("seed", range(5))
def test_random_order_shows_each_matching_photo_once_per_cycle(drawn, seed):
    items = _album("PPPLLPPPPLPLPPPPLPPL")
    landscape = [item.filename for item in items if item.filename.startswith("L")]

    _play(_cam(ORDER_RANDOM, seed), items, 2 * len(landscape))

    first, second = drawn[: len(landscape)], drawn[len(landscape):]
    assert sorted(first) == sorted(landscape)
    assert Counter(second) == Counter(landscape)


def test_random_order_remembers_the_photo_it_shows(drawn):
    items = _album("PPPLPPLPPPL")
    frames = _play(_cam(ORDER_RANDOM), items, 3)
    for frame in frames:
        assert frame.cursor.recent_urls[-1] == items[frame.cursor.index].url
