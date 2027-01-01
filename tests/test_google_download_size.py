"""The camera downloads Google photos at the size it shows them."""
from __future__ import annotations

import asyncio
import io
import random
import types

import pytest
from PIL import Image

from custom_components.album_slideshow import camera
from custom_components.album_slideshow import google_scraper as gs
from custom_components.album_slideshow.const import (
    DOMAIN,
    FILL_COVER,
    ORDER_ALBUM,
    ORIENTATION_MISMATCH_PAIR,
)
from custom_components.album_slideshow.coordinator import MediaItem
from custom_components.album_slideshow.store import SlideshowStore


def _jpeg() -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (8, 6), "gray").save(out, "JPEG")
    return out.getvalue()


class _Hass:
    def __init__(self):
        self.data = {DOMAIN: {}}

    async def async_add_executor_job(self, func, *args):
        return func(*args)


@pytest.mark.parametrize(
    ("max_resolution", "size", "requested"),
    [
        ("1080p", (4032, 3024), ["w1920-h1440"]),
        ("720p", (4032, 3024), ["w1280-h960"]),
        # Two portraits share a landscape frame; each still fills its width.
        ("1080p", (3024, 4032), ["w1920-h2560", "w1920-h2560"]),
    ],
)
def test_google_photos_are_downloaded_at_the_frame_size(monkeypatch, max_resolution, size, requested):
    urls: list[str] = []
    image = _jpeg()

    async def fetch(self, url):
        urls.append(url)
        return image

    monkeypatch.setattr(camera.AlbumSlideshowCamera, "_fetch_bytes", fetch)
    monkeypatch.setattr(camera.ip, "render_image", lambda *args: Image.new("RGB", (8, 8)))
    monkeypatch.setattr(camera.ip, "pair_images", lambda *args: Image.new("RGB", (8, 8)))

    items = [
        MediaItem(
            url=gs._normalise_size(f"https://lh3.googleusercontent.com/pw/p{i}", *size),
            width=size[0], height=size[1], mime_type=None, filename=f"p{i}", photo_id=f"p{i}",
        )
        for i in range(3)
    ]
    cam = camera.AlbumSlideshowCamera.__new__(camera.AlbumSlideshowCamera)
    cam.hass = _Hass()
    cam.entry = types.SimpleNamespace(title="Test")
    cam.coordinator = None
    cam._download_cache = None
    cam.store = SlideshowStore(
        order_mode=ORDER_ALBUM,
        portrait_mode=ORIENTATION_MISMATCH_PAIR,
        fill_mode=FILL_COVER,
        aspect_ratio="16:9",
        max_resolution=max_resolution,
    )
    cam._index = 0
    cam._random_order = []
    cam._random_pos = 0
    cam._recent_urls = []
    cam._rng = random.Random(1)

    asyncio.run(cam._render_available_frame(cam._capture_cursor(), items, advance=True))

    assert [url.rsplit("=", 1)[1] for url in urls] == requested
