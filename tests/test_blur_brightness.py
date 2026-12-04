"""Blur brightness darkens the blurred background, not the photo (#72)."""
from __future__ import annotations

import asyncio
from io import BytesIO
from types import SimpleNamespace

from PIL import Image

from custom_components.album_slideshow import image_processing as ip
from custom_components.album_slideshow import number
from custom_components.album_slideshow.store import SlideshowStore
from tests.test_photo_exclusions import _camera, _item


def test_blur_brightness_darkens_only_the_background():
    with Image.new("RGB", (100, 50), (200, 200, 200)) as photo:
        with ip.render_image(photo, "blur", 100, 100) as normal:
            assert normal.getpixel((50, 5))[0] > 190
        with ip.render_image(photo, "blur", 100, 100, None, 0.5) as dimmed:
            assert dimmed.getpixel((50, 5))[0] < 110
            assert dimmed.getpixel((50, 50))[0] > 190


def test_blur_brightness_applies_to_both_photos_of_a_pair():
    with (
        Image.new("RGB", (100, 50), (200, 200, 200)) as first,
        Image.new("RGB", (100, 50), (200, 200, 200)) as second,
        ip.pair_images(
            first, second, 200, 100, "blur", False, 0, (0, 0, 0), False, None, None, 0.5,
        ) as paired,
    ):
        assert paired.getpixel((50, 5))[0] < 110
        assert paired.getpixel((150, 5))[0] < 110
        assert paired.getpixel((50, 50))[0] > 190


def test_blur_brightness_number_stays_within_0_and_100():
    store = SlideshowStore()
    entity = number.BlurBrightnessNumber(SimpleNamespace(entry_id="entry", title="Album"), store)
    assert entity.native_value == 100

    asyncio.run(entity.async_set_native_value(35))
    assert store.blur_brightness == 35
    asyncio.run(entity.async_set_native_value(150))
    assert entity.native_value == 100


def test_camera_renders_the_blurred_background_at_the_set_brightness(monkeypatch):
    async def run():
        cam = await _camera([_item("a", "https://example.test/a")], monkeypatch)
        cam.store.blur_brightness = 40
        await cam._rebuild_current_frame()

        with Image.open(BytesIO(cam._framebuffer)) as frame:
            rgb = frame.convert("RGB")
            edge, center = rgb.getpixel((2, 20)), rgb.getpixel((40, 20))
        assert sum(edge) < 0.6 * sum(center)
        assert cam.extra_state_attributes["blur_brightness"] == 40

    asyncio.run(run())
