<a id="-album-slideshow-camera-for-home-assistant"></a>
# Album Slideshow Camera for Home Assistant

[![GitHub Release](https://img.shields.io/github/v/release/eyalgal/album_slideshow)](https://github.com/eyalgal/album_slideshow/releases)
[![GitHub Downloads](https://img.shields.io/github/downloads/eyalgal/album_slideshow/total.svg)](https://github.com/eyalgal/album_slideshow/releases)
[![Integration Usage](https://img.shields.io/badge/dynamic/json?color=41BDF5&logo=home-assistant&label=integration%20usage&suffix=%20installs&cacheSeconds=15600&url=https://analytics.home-assistant.io/custom_integrations.json&query=$.album_slideshow.total)](https://analytics.home-assistant.io/custom_integrations.json)
[![Community Forum](https://img.shields.io/badge/Community-Forum-5294E2.svg)](https://community.home-assistant.io/t/album-slideshow-google-photos-local/996986)
[![Buy Me A Coffee](https://img.shields.io/badge/buy_me_a-coffee-yellow)](https://www.buymeacoffee.com/eyalgal)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/eyalgal/album_slideshow/main/docs/hero-dark.webp">
  <img width="800" alt="A kitchen dashboard on a wall tablet: slideshow photos change with a slide, a fade and a wipe behind a big clock, the date and the weather, next to a pizza timer from an Echo, the temperature, lights and appliances" src="https://raw.githubusercontent.com/eyalgal/album_slideshow/main/docs/hero-light.webp">
</picture>

<sub>Also on this dashboard: an Echo timer in [Simple Timer Card](https://github.com/eyalgal/simple-timer-card).</sub>

Turn your photos into a slideshow for Home Assistant. Album Slideshow plays
albums from Google Photos, iCloud, Immich, a NAS and [other sources](#supported-sources)
as a camera, and its dashboard card adds smooth transitions, a clock, weather,
and captions with each photo's place and date. It suits a wall tablet, a bedside
screen or a card on any dashboard.

## Documentation

| Guide | What you will find |
|-------|--------------------|
| [Provider Setup](docs/provider-setup.md) | Connect your photo source, choose albums and quality, understand metadata and privacy, and troubleshoot |
| [Card Guide](docs/card-guide.md) | Add the card, use navigation and hide/restore controls, configure captions and transitions, and see full YAML options |
| [Reference](docs/reference.md) | Runtime settings, rendering options, entities, camera attributes, and automation actions |

<a id="-what-this-integration-does"></a><a id="-key-features"></a><a id="-slideshow-camera"></a>
## Features

**On your dashboard**

- Smooth transitions between photos, including fade, slide, wipe and zoom.
- Big clock layouts with today's date and the weather, sized to fit the card.
- Captions with the photo's date, place, description or camera details, when the source provides them.
- The card, its editor and the setup screens in 12 languages, following your Home
  Assistant profile.
- Optional controls to move between slides, pause, and hide photos.
- Immich videos and Live Photos, with optional sound.

**Choosing what plays**

- Random order, album order, or by the date photos were taken or added.
- Date filters, including **On this day**.
- Hide and restore photos per slideshow, without changing your library.

**Fitting the screen**

- Pairs of portrait or landscape photos on one slide, optionally from the same day in other years.
- Cover, contain, or a blurred background with adjustable brightness, in the aspect ratio you choose.

**Automation**

- Change settings live through Home Assistant entities, and use actions for slides, refresh and hidden photos.
- Pause manually, or automatically while no dashboard is showing the slideshow.

<a id="-image-sources"></a><a id="️-setup-guide"></a>
## Supported Sources

Choose a source below for its setup instructions. The
[provider comparison](docs/provider-setup.md#choose-a-provider) shows which
sources provide dates, locations, and descriptions.

| Source | Connection |
|--------|------------|
| <a id="google-photos"></a>[Google Photos](docs/provider-setup.md#google-photos) | One or more shared album links ([combined](docs/provider-setup.md#combining-several-albums)) |
| <a id="immich"></a><a id="choosing-what-to-show"></a><a id="image-quality"></a><a id="notes"></a>[Immich](docs/provider-setup.md#immich) | Server URL and API key; albums, people, favorites, or search |
| <a id="photoprism"></a><a id="choosing-what-to-show-1"></a><a id="image-quality-1"></a><a id="notes-1"></a>[PhotoPrism](docs/provider-setup.md#photoprism) | App password or account; albums, people, favorites, or search |
| <a id="icloud-shared-album"></a><a id="image-quality-2"></a><a id="notes-2"></a><a id="troubleshooting-slow-legacy-albums"></a>[iCloud](docs/provider-setup.md#icloud-shared-album) | Public Shared Album link |
| <a id="synology-photos"></a><a id="image-quality-3"></a><a id="notes-3"></a>[Synology Photos](docs/provider-setup.md#synology-photos) | DSM account; personal or shared library |
| <a id="nextcloud"></a><a id="authenticated-webdav-folder"></a><a id="public-album-link"></a><a id="image-quality-4"></a><a id="notes-4"></a>[Nextcloud](docs/provider-setup.md#nextcloud) | Authenticated WebDAV folder or public Photos album link |
| <a id="ente-photos"></a><a id="image-quality-5"></a><a id="self-hosted-ente"></a><a id="notes-5"></a>[Ente Photos](docs/provider-setup.md#ente-photos) | Public album link; decrypted inside Home Assistant |
| <a id="local-folder-or-nas"></a><a id="-exif-capture-date--location-local--nas-only"></a>[Local Folder / NAS](docs/provider-setup.md#local-folder-or-nas) | Folder accessible to Home Assistant |
| <a id="media-source-local-media-jellyfin-"></a><a id="how-to-find-the-media-source-id"></a><a id="️-metadata-limitation"></a>[Media Source](docs/provider-setup.md#media-source) | Home Assistant media browser, including local media and Jellyfin |
| <a id="ugreen-nas-ugos-photos"></a><a id="notes-6"></a>[UGREEN NAS (UGOS Photos)](docs/provider-setup.md#ugreen-nas-ugos-photos) | NAS account; experimental, undocumented API |

<a id="-installation"></a>
## Installation

<a id="hacs-recommended"></a>
### Marketplace or HACS (recommended)

1. Find **Album Slideshow** in **Settings > Marketplace** and install it. On
   Home Assistant 2026.10 or older, find it in HACS and download it.
2. Restart Home Assistant.
3. Go to **Settings > Devices & services > Add Integration**, choose
   **Album Slideshow**, and follow the setup guide for your source above.

[![Open Album Slideshow in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=eyalgal&repository=album_slideshow)

### Manual Installation

1. Download `album_slideshow.zip` from the [latest release](https://github.com/eyalgal/album_slideshow/releases/latest).
2. Extract its contents into `config/custom_components/album_slideshow/`.
   The ZIP has component files at its root: `manifest.json` must be directly
   inside that folder, not in another nested directory.
3. Restart Home Assistant and add the integration from **Devices & services**.

<a id="-album-slideshow-card"></a>
## Add a Dashboard Card

<img src="https://raw.githubusercontent.com/eyalgal/album_slideshow/main/docs/caption-sizes.jpg" alt="The big clock caption at Small, Medium and Large" width="800">

In the dashboard editor, add an **Album Slideshow** card and select your camera.
The card is registered automatically; no separate card download or manual
resource entry is needed. Hard-refresh the dashboard after an upgrade
if the new card script has not loaded.

### Minimal Example

```yaml
type: custom:album-slideshow-card
entity: camera.album_slideshow_living_room
```

Replace the example entity with your slideshow camera.

<a id="full-options"></a><a id="notes-6"></a><a id="-transitions"></a>
See the [Card Guide](docs/card-guide.md#full-options) for full YAML options,
transitions, and [caption styles](docs/card-guide.md#caption-styles) such as the
big clock above.

### Hide Photos From a Slideshow

In the card editor, choose **Interaction > Photo controls > On demand** or
**Always**. Displayed-card controls are **Off** by default.

Hide either photo in a pair or both, undo the last hide, and restore photos from
the hidden list. Exclusions persist per slideshow and never change the source
library. See the [hide/restore guide](docs/card-guide.md#hide-photos-from-a-slideshow)
for gestures, paired-photo choices, and storage safeguards.

## Use With View Assist

The slideshow camera can also be the background of a
[View Assist](https://github.com/dinki/View-Assist) display. View Assist's
[Album Slideshow & Gesture Controls](https://dinki.github.io/View-Assist/docs/community-contributions/cc-sentences/album-slideshow)
blueprints add swipe gestures and keep the background in sync with the camera.
Without the sync blueprint, the background can lag behind the camera, so
**Previous slide** and **Next slide** may seem to jump to a different photo.

## Settings and Automation

<a id="-runtime-configuration"></a><a id="-filter--order-by-date"></a>
- [Runtime settings](docs/reference.md#runtime-configuration): timing, ordering, date filters, resolution, and [image cache size](docs/reference.md#image-cache-size).

<a id="-smart-rendering-engine"></a><a id="orientation-mismatch-handling"></a><a id="fill-modes"></a><a id="layout-options"></a><a id="-transparent-divider"></a>
- [Rendering options](docs/reference.md#rendering-options): pairing, fill modes, aspect ratios, and transparent dividers.

<a id="-pause--resume"></a>
- [Pause and navigation](docs/reference.md#pause-and-navigation): manual navigation while paused, pausing when not viewed, and the rendered-frame buffer.

<a id="-entities-created"></a><a id="-camera"></a><a id="-buttons"></a><a id="-sensors"></a>
- [Entities](docs/reference.md#entities-created): camera, buttons, and diagnostic sensors.

<a id="-camera-attributes"></a>
- [Camera attributes](docs/reference.md#camera-attributes): photo metadata, exclusion state, and navigation status.

<a id="automation-actions"></a>
- [Automation actions](docs/reference.md#automation-actions): navigation, refresh, hide/undo/restore, and paginated hidden-photo lists.

<a id="️-limitations"></a><a id="general"></a>
## Limitations and Troubleshooting

- Videos play only from Immich, and only in the Album Slideshow card; other sources show still images.
- <a id="-exif--location-local--nas--immich--photoprism--synology--nextcloud--ente"></a>Metadata varies by source. See [provider capabilities](docs/provider-setup.md#choose-a-provider) and the [EXIF privacy settings](docs/provider-setup.md#exif-capture-date-and-location).
- HEIC/HEIF support depends on the codecs available in your Home Assistant installation.
- <a id="google-photos-1"></a>See [Google Photos limits](docs/provider-setup.md#google-photos-limits), including cached albums.
- <a id="immich-1"></a>See [Immich requirements](docs/provider-setup.md#immich-limits) and [legacy iCloud troubleshooting](docs/provider-setup.md#troubleshooting-slow-legacy-albums).
- Renaming a local file or reimporting an asset can change its identity. See [photo identity and exclusions](docs/card-guide.md#storage-and-photo-identity).

<a id="️-support"></a>
## Support

Ask questions in the [community forum](https://community.home-assistant.io/t/album-slideshow-google-photos-local/996986)
or report problems on [GitHub Issues](https://github.com/eyalgal/album_slideshow/issues).
Include your Home Assistant version, integration version, provider, and steps
to reproduce. See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

If you find the integration useful, you can support its development:

<a href="https://coff.ee/eyalgal" target="_blank">
  <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60">
</a>

## Photo Credits

The screenshots use these photos from Wikimedia Commons, cropped and with captions added:

- [Valley View](https://commons.wikimedia.org/wiki/File:Valley_View_Yosemite_August_2013_panorama.jpg) by King of Hearts, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- [California ground squirrel](https://commons.wikimedia.org/wiki/File:Kalifornischer_Ziesel_Yosemite_2013.jpg) by Tuxyso, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- [Grizzly Giant](https://commons.wikimedia.org/wiki/File:Yosemite_National_Park_%28CA,_USA%29,_Mariposa_Grove_of_Giant_Sequoias,_Grizzly_Giant_--_2022_--_2752.jpg) by Dietmar Rabich, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

The edited screenshots are shared under the same licenses as their photos.