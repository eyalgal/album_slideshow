# Reference

[Overview](../README.md) | [Provider Setup](provider-setup.md) | [Card Guide](card-guide.md)

- [Runtime configuration](#runtime-configuration)
- [Custom lookback and age bias](#custom-lookback-and-age-bias)
- [Rendering options](#rendering-options)
- [Pause and navigation](#pause-and-navigation)
- [Entities created](#entities-created)
- [Camera attributes](#camera-attributes)
- [Automation actions](#automation-actions)

## Runtime Configuration

The following entities allow you to adjust slideshow behavior without restarting Home Assistant.

| Entity Type | Name | Default | Accepted Values | Description |
|-------------|------|---------|----------------|-------------|
| Number | Slide interval | 60 | 3-86400 (seconds) | Time between slides, up to a day |
| Number | Album refresh | 24 | Any positive integer (hours) | How often album contents refresh |
| Number | Pair divider size | 8 | 0-64 (px) | Width of divider between paired images |
| Number | Pair minimum gap | 0 (off) | 0-50 (% of album) | Above 0, shuffles pairing candidates outside a circular index gap, capped to keep candidates available. Helps avoid nearby photos but does not detect photo sessions. At 0, keeps the original nearest-candidate search |
| Number | Navigation buffer | 2 | 0-10 (slides) | Fully rendered slides cached before and after the current frame for immediate Previous/Next navigation. Pausing, interval changes and background metadata scans keep the cache; display and filter settings clear it |
| Number | Image cache size | 75 | 50-1000 (MB) | Memory budget for downloaded image data (per album) |
| Number | Custom lookback days | 365 | 1-36500 days | Rolling capture-date window, used only when Date filter is Custom days |
| Number | Max video length | 60 | 5-3600 (seconds) | Immich only. Longest time a [video slide](provider-setup.md#immich-videos) stays up; shorter clips play once |
| Number | Shuffle age bias | 0 | -100 to 100 | Negative favors older photos; positive favors newer photos; 0 preserves the original shuffle. Used only in Random order |
| Select | Fill mode | blur | blur, cover, contain | How images fill the canvas |
| Select | Video fill mode | same_as_photos | same_as_photos, blur, cover, contain | Immich only. How [video slides](provider-setup.md#immich-videos) fill the canvas; pick blur or contain to show whole videos while photos stay cropped |
| Number | Blur brightness | 100 | 0 to 100 | Brightness (%) of the blurred background in Blur fill mode; lower is darker. The photo itself is unchanged |
| Select | Orientation mismatch | pair | pair, single, avoid | Handling of portrait and landscape mismatch |
| Select | Pair partner | default | default, same_day_other_years | How a paired slide's second photo is chosen. same_day_other_years prefers one taken on the same calendar day in another year (in Home Assistant's time zone), widening up to 7 days either side, nearest day first; when there is none, the default search runs, including Pair minimum gap |
| Select | Order mode | random | random, album_order, newest_taken, oldest_taken, newest_added, oldest_added | Slide ordering behavior |
| Select | Aspect ratio | 16:9 | 16:9, 5:3, 16:10, 3:2, 4:3, 1:1, 3:4, 2:3, 10:16, 3:5, 9:16 | Canvas aspect ratio. Match your screen so the slideshow fills it |
| Select | Max resolution | 1080p | 480p, 720p, 1080p, 1440p, 4K (2160p), original | Cap output resolution by short edge; use original to render at native size |
| Select | Date filter | off | off, last_7_days, last_30_days, last_365_days, custom_days, this_month, this_year, on_this_day | Restrict the slideshow to a date window based on photo capture date. This month, This year and On this day follow Home Assistant's time zone and move on at local midnight |
| Text | Pair divider color | #FFFFFF | Hex, named colors, transparent | Divider color between paired images |
| Switch | Pause slideshow | off | on / off | Hold the current frame; advances pause until turned off |
| Switch | Pause when not viewed | off | on / off | Hold the slideshow while no dashboard card or camera view is showing it; see [Pause and navigation](#pause-and-navigation) |
| Switch | Crop debug overlay | off | on / off | Show detected face boxes, preferred padding, and the original photo center; see [crop diagnostics](provider-setup.md#crop-debug-overlay) |

## Custom Lookback and Age Bias

Set **Date filter** to **Custom days**, then set **Custom lookback days** to the
number of days to retain. For example, 1825 keeps approximately five years.
This is a rolling window, not a particular calendar year. Existing date presets
and the missing-capture-date policy retain their behavior. Hidden photos remain
excluded. Both new settings are also camera attributes; no metadata sensors are
added.

With **Order mode > Random**, **Shuffle age bias** controls the frequency of
newly selected primary photos:

- **0:** a once-through random shuffle: every photo is shown once per cycle,
	and a photo waits at least half the album before it comes back. Photos added
	or removed during a cycle don't restart it.
- **Positive:** favors newer photos; **negative:** favors older photos.
- **100 / -100:** relative weights range from 1 to 10 across the eligible
	playlist's oldest-to-newest capture dates. Intermediate values reduce the
	preference linearly. This is not a percentage of displayed slides.
- Photos without a usable date have weight 1. Upload dates are used as a
	fallback only when **Missing capture date** is set to use them. If there
	is no usable date range, the original shuffle is used.

Nonzero bias uses weighted draws, so favored photos can return before every
other photo has appeared. The current photo and a short recent-history window
are excluded when possible. Tiny albums limit the achievable bias: two photos
still alternate. Pairing keeps its existing orientation and minimum-gap rules;
the age bias selects the primary photo, not its pairing partner. **Previous**
and **Next** replay cached frames normally, without drawing a different random
photo when going back and forward.

These settings are shared by all cards using the same camera and survive
restarts. The visual editor shows the lookback control only for **Custom days**
and the bias control only for **Random**. Other ordering modes ignore the bias.

## Rendering Options

### Image Cache Size

The **Image cache usage** sensor has these attributes to help you choose a size:

| Attribute | Description |
|-----------|-------------|
| `cached_photos` | Photos in the cache now |
| `total_photos` | Photos in the slideshow, after date filters and hidden photos |
| `estimated_full_size_mb` | Estimated cache size that would hold every photo, based on the photos cached so far |
| `hit_rate_percent` | How often a photo was already in the cache, since Home Assistant started |

Either keep the default or set a size above `estimated_full_size_mb`. Sizes in
between help little: a slideshow usually shows every photo once before any
repeats, so a photo has often left the cache by the time it comes back. The
default is fine for most albums, since upcoming slides are prepared in advance.

### Orientation Mismatch Handling

| Mode | Behavior |
|------|----------|
| **Pair** | Display two mismatched images side by side. The second photo counts as shown, so it doesn't come back later in the same pass through the album. **Pair partner** can pick it from the same day in other years |
| **Single** | Render single image using selected fill mode |
| **Avoid** | Skip mismatched images. In random order, each matching photo is still shown once per pass through the album |

### Fill Modes

| Mode | Behavior |
|------|----------|
| **Blur** | Image over blurred background; **Blur brightness** darkens the background |
| **Cover** | Crop to fill canvas |
| **Contain** | Fit inside canvas with bars |

### Layout Options

- Configurable aspect ratio: 16:9, 5:3, 16:10, 3:2, 4:3, 1:1, and their portrait versions
- Shuffle or album order
- Pair divider size/color control

### Transparent Divider

To remove visible spacing between paired images:

1. Set **Pair divider color** to `transparent`
2. Keep divider size greater than `0`

Also accepted values:
- `none`
- `clear`
- `rgba(0,0,0,0)`
- `transperant` common misspelling

When transparency is used, the integration outputs PNG to preserve alpha.

## Pause and Navigation

- Pause switch holds the current slide indefinitely
- Manual "Previous slide" and "Next slide" buttons still work while paused
- Previous and Next swap pre-rendered frames for immediate navigation
- A configurable navigation buffer retains previous frames and pre-renders upcoming frames (even in random order)
- Pause state survives Home Assistant restarts
- After a restart, the slideshow picks up on the slide it was showing, with the time that slide had left. If that photo is gone, random order starts on a random photo
- For a new photo at a set time each day, turn on **Pause slideshow** and add an automation that presses **Next slide** (or calls `album_slideshow.next_slide`) at that time

### Pause When Not Viewed

The slideshow runs inside Home Assistant, not in the browser, so by default it
keeps advancing, downloading and preparing slides even when no dashboard is
open. Turn on **Pause when not viewed** to stop that:

- While a slideshow card is on screen, it checks in with the integration every
  20 seconds. Cards only check in while this setting is on. A live camera view (the more-info dialog, or a picture card in
  live mode) counts for as long as it stays open.
- After a minute with no check-ins, the slideshow holds its current slide.
  Once the upcoming-slide buffer is full, nothing more is downloaded or
  rendered until it resumes. Scheduled album refreshes still run.
- As soon as a card opens again, the slideshow resumes and the slide it shows
  gets a full interval.
- A card in a background browser tab, a closed app, or a device whose screen is
  locked doesn't count. A dimmed screen or a kiosk screensaver drawn over the
  page still counts, because the page is still visible to the browser.
- Plain camera snapshots don't count (for example, a picture card that isn't
  in live mode, or something casting the camera image). Leave the setting off
  if those are how you show the slideshow.
- It doesn't change the **Pause slideshow** switch. Previous and Next still
  work while it's held. The camera's `paused_unwatched` attribute shows when
  this setting is holding the slideshow.

For the on-card toolbar and its temporary display hold, see the
[Card Guide](card-guide.md#hide-photos-from-a-slideshow).

## Entities Created

Each slideshow you configure creates the following entities in Home Assistant,
along with the [runtime controls](#runtime-configuration) above.

### Camera

| Entity | Description |
|--------|------------|
| Slideshow camera | The live slideshow feed rendered according to your current settings |

### Buttons

| Entity | Description |
|--------|------------|
| Previous slide | Steps back to the previously shown image |
| Next slide | Immediately advances to the next image |
| Refresh album | Re-fetches album contents |
| Hide current photo | Excludes a single displayed photo from this slideshow; pairs require an explicit choice in the card or action |
| Undo hide | Restores the most recent hide action |

### Sensors

| Entity | Source | Description |
|--------|--------|-------------|
| Album title | All | Title of the source album; a Google slideshow that combines several albums shows its own name |
| Media count | All | Number of images currently available |
| Hidden photos | All | Number of persisted exclusions for this slideshow |
| Image cache usage *(diagnostic)* | All | Current download cache size in MB, with [cache statistics](#image-cache-size) as attributes |
| Enrichment progress *(diagnostic)* | Local folder / Immich / Nextcloud / Ente / UGREEN / opted-in Google enrichment | Percent of items whose enabled metadata work has been processed. Google reuses this diagnostic sensor for camera metadata and optional GPS scans; UGREEN uses it for per-photo GPS lookups. Attributes include `phase`, `exif_done`/`exif_total`, `geocode_done`/`geocode_total`. |

## Camera Attributes

The slideshow camera exposes per-frame metadata as attributes (use with `state_attr('camera.x', '<name>')` in templates):

| Attribute | Type | Description |
|-----------|------|-------------|
| `album_title` | string | Title of the source album |
| `media_count` | int | Photos in the active playlist (after date filter and exclusions) |
| `media_count_total` | int | Total photos available before filtering |
| `current_index` | int | Index of the current slide |
| `current_filename` | string \| null | Source filename when known |
| `current_path` | string \| list \| null | The file's path on the source server (Immich only). List of `[primary, partner]` when paired. Not saved in history |
| `current_url` | string \| null | URL of the current slide. For Ente this is an internal `ente://<id>` reference, since the image is decrypted locally rather than fetched from a URL |
| `current_is_portrait` | bool \| null | Orientation of the current slide |
| `captured_at` | string \| list \| null | ISO-8601 capture date. List of `[primary, partner]` when paired (top/left first). For local files this is read from EXIF (or the file's mtime as a fallback). |
| `captured_at_primary` | string \| null | Capture date of the primary image only |
| `uploaded_at` | string \| null | ISO-8601 date when added to the album (Google Photos only) |
| `byte_size` | int \| null | Original file size in bytes (Google Photos, and Immich once a photo's details have been read) |
| `latitude` | float \| null | GPS latitude when supplied by the provider; Google requires the separate original-GPS opt-in |
| `longitude` | float \| null | GPS longitude when supplied by the provider; Google requires the separate original-GPS opt-in |
| `location` | string \| null | Place name from the photo source, or the OpenStreetMap label (e.g. `"Lisbon, Portugal"`, or `"Lisbon"` when the album hides your home country). Empty when reverse-geocoding is disabled or has not yet completed for this file. |
| `description` | string \| null | Free-text photo caption when supplied by the source, including local EXIF/IPTC/XMP, direct Immich metadata, and optional experimental Google enrichment. |
| `camera_make` / `camera_model` | string \| null | Camera brand and model, when experimental Google metadata is enabled and available |
| `focal_length_mm` | number \| null | Focal length in millimeters from Google metadata |
| `aperture_f_number` | number \| null | Aperture f-number from Google metadata |
| `iso` | integer \| null | ISO sensitivity from Google metadata |
| `exposure_time_seconds` | number \| null | Exposure duration in seconds from Google metadata |
| `google_metadata_enabled` | bool | Whether optional Google photo metadata fetching is enabled for this slideshow |
| `google_location_enabled` | bool | Whether the separate original-photo GPS opt-in is enabled; defaults to false |
| `google_reverse_geocode_enabled` | bool | Whether both Google GPS reading and external place-name lookup are enabled; defaults to false |
| `caption_frames` | list | Structured per-image metadata: one entry for a normal slide, two (top/left first) for a pair. Each entry has `captured_at`, `location`, `latitude`, `longitude`, `description`, `filename`, the camera/exposure fields above, and for a video slide the `video_*` stream fields below. The card can display these in captions. |
| `media_kind` | string | `video` when the current slide is a video (the camera image is then its poster frame), `live_photo` for a Live Photo with motion, otherwise `image` |
| `video_url` | string \| null | Signed Home Assistant URL that streams the current video or Live Photo motion, for the card's player. `null` for photos. Not saved in history |
| `video_duration` | number \| null | Length of the current video in seconds, when known |
| `video_hold_seconds` | number \| null | How long the current video slide stays up |
| `video_version` | string \| null | `transcoded` when Immich serves its transcoded copy, `original` when it serves the original file, `null` when unknown or for photos |
| `video_bitrate_mbps` | number \| null | Average bitrate of the stream being served |
| `video_size_bytes` | int \| null | Size of the stream being served |
| `video_content_type` | string \| null | Content type of the stream, such as `video/mp4` |
| `pair_orientation` | string \| null | How a paired slide is split: `horizontal` (left/right) or `vertical` (top/bottom). `null` for single slides. |
| `paused` | bool | Whether the slideshow is paused |
| `pause_when_unwatched` | bool | Whether the **Pause when not viewed** switch is on; cards only check in while it is |
| `paused_unwatched` | bool | Whether **Pause when not viewed** is holding the slideshow because nothing is showing it |
| `date_filter` | string | Active date filter mode |
| `custom_lookback_days` | integer | Number of days used by the custom date filter |
| `shuffle_age_bias` | integer | Signed age preference in Random order; 0 means the original neutral shuffle |
| `frame_id` | int | Monotonic counter incremented on every committed slide. Used by the [card](card-guide.md) to detect new frames |
| `entry_id` | string | Config entry ID for slideshow actions |
| `displayed_photo_ids` | list | Opaque IDs for the rendered photo(s), first = left/top. An unavailable ID is `null`; an empty list means no ready photo |
| `hidden_photo_count` | int | Number of persisted exclusions, including photos no longer in the source album |
| `hidden_revision` | int | Persisted exclusion-list revision; changes when exclusions change, allowing cards to discard stale frames |
| `undo_hide_available` | bool | Whether the last hide action can be undone |
| `empty_reason` | string \| null | `all_hidden` or `no_matching_photos` when the playlist is empty |
| `navigation_buffer_size` | int | Configured number of fully rendered slides retained in each direction |
| `previous_frames_cached` | int | Previous rendered frames currently available for immediate navigation |
| `next_frames_preloaded` | int | Upcoming rendered frames currently available for immediate navigation |
| `navigation_preloading` | bool | Whether the background worker is currently filling the upcoming-frame buffer |
| `last_navigation_outcome` | string \| null | Result of the latest manual action: `pending`, `displayed`, `not_available`, or `error` |
| `last_navigation_error` | string \| null | Error from the latest manual navigation attempt, when present |

## Automation Actions

Every action below requires `entry_id` in its `data`, using the camera's
`entry_id` attribute. This is the configured slideshow's ID, not its camera
entity ID.

| Action | Additional fields |
|--------|-------------------|
| `album_slideshow.previous_slide` | Optional `frame_id` of the slide on screen; shows the cached frame before it (default: before the camera's current frame) |
| `album_slideshow.next_slide` | Optional `frame_id` of the slide on screen; advances from it (default: from the camera's current frame), including while paused |
| `album_slideshow.refresh_album` | None; re-fetches the source album |
| `album_slideshow.hide_photo` | Optional `photo_ids` list from `displayed_photo_ids`, or `position`: `first`, `second`, `both`. Optional `frame_id` rejects a stale current-frame action. |
| `album_slideshow.undo_hide` | None |
| `album_slideshow.restore_photos` | `photo_ids` list |
| `album_slideshow.restore_all_photos` | None; makes all excluded photos eligible again |
| `album_slideshow.list_hidden_photos` | Optional `offset` (default 0) and `limit` (default 50, range 1-100); returns `photos`, `total`, and `offset` as response data |

The **Hide current photo** button handles single-photo slides. For pairs, use
the [card controls](card-guide.md#hide-photos-from-a-slideshow) or specify a
position/IDs in the action. ID-based actions target the chosen photo even if the
slideshow advances before the request arrives.

`list_hidden_photos` requires a response: set `response_variable` when calling
it from a script or automation. Each entry in `photos` contains `photo_id`,
`name` (the source filename when available, otherwise an ID-based label), and
`in_album` (whether the photo is still in the cached source album). `total` is
the full exclusion count, not the page length. Increase `offset` to fetch the
next page; pass the returned `photo_id` values to `restore_photos`.

Pause/Resume uses the existing **Pause slideshow** switch with `switch.turn_on` /
`switch.turn_off`, not a separate slideshow action.