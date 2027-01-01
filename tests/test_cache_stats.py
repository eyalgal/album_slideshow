"""The Image cache usage sensor shows how well the cache fits the album (#78)."""
from __future__ import annotations

import types

from custom_components.album_slideshow import camera, sensor
from custom_components.album_slideshow.const import DOMAIN

_MB = 1024 * 1024


def _cam(photos: int, cache_mb: int = 10):
    cam = camera.AlbumSlideshowCamera.__new__(camera.AlbumSlideshowCamera)
    cam._download_cache = camera._DownloadCache(cache_mb * _MB)
    cam._effective_items = lambda: [object()] * photos
    return cam


def test_stats_estimate_the_whole_album_from_the_cached_photos():
    cam = _cam(photos=500)
    cam._download_cache.put("a", b"x" * _MB)
    cam._download_cache.put("b", b"x" * (2 * _MB))
    assert cam.cache_stats == {
        "cached_photos": 2,
        "total_photos": 500,
        "estimated_full_size_mb": 750,
        "hit_rate_percent": None,
    }


def test_hit_rate_counts_every_lookup():
    cam = _cam(photos=3)
    cache = cam._download_cache
    assert cache.get("a") is None
    cache.put("a", b"x")
    for _ in range(3):
        cache.get("a")
    assert cam.cache_stats["hit_rate_percent"] == 75


def test_stats_are_unknown_until_a_photo_is_cached():
    stats = _cam(photos=3).cache_stats
    assert stats["cached_photos"] == 0
    assert stats["estimated_full_size_mb"] is None
    assert stats["hit_rate_percent"] is None


def test_sensor_shows_the_stats_as_attributes():
    entity = sensor.CacheUsageSensor.__new__(sensor.CacheUsageSensor)
    entity.entry = types.SimpleNamespace(entry_id="e1")
    entity.hass = types.SimpleNamespace(data={DOMAIN: {"e1": {}}})
    assert entity.native_value is None
    assert entity.extra_state_attributes is None

    cam = _cam(photos=4)
    cam._download_cache.put("a", b"x" * _MB)
    entity.hass.data[DOMAIN]["e1"]["camera"] = cam
    assert entity.native_value == 1.0
    assert entity.extra_state_attributes == cam.cache_stats
