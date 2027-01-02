# Provider Setup

[Overview](../README.md) | [Card Guide](card-guide.md) | [Reference](reference.md)

Pick the provider that matches where your photos live. All providers show still
images; only Immich can also [play videos](#immich-videos). Install the
integration first using the
[installation instructions](../README.md#installation).

## Choose a Provider

| Provider | Best for | Date filter / ordering | Location | Description caption | Videos |
|----------|----------|:---:|:---:|:---:|:---:|
| [Google Photos](#google-photos) | One or more shared album links | Yes | Separate opt-in | Optional enrichment | No |
| [Immich](#immich) | An Immich server (album, person, favorites, all, search) | Yes | Yes | Yes | [Optional](#immich-videos) |
| [PhotoPrism](#photoprism) | A PhotoPrism server (album, person, favorites, all, search) | Yes | Yes | Yes | No |
| [iCloud](#icloud-shared-album) | An iCloud Shared Album public link | Yes | No | Yes | No |
| [Synology](#synology-photos) | A Synology Photos library (favorites, albums, people, places, tags, subjects) | Yes | Yes | Yes | No |
| [UGREEN](#ugreen-nas-ugos-photos) | A UGREEN NAS running UGOS Photos (experimental) | Yes | Yes | No | No |
| [Nextcloud (folder)](#authenticated-webdav-folder) | Any folder in your Nextcloud files (WebDAV, app password) | Yes | Yes | Yes | No |
| [Nextcloud (public link)](#public-album-link) | A public Nextcloud Photos album share link (no login) | Yes | Yes | Yes | No |
| [Ente Photos](#ente-photos) | A public Ente album link (no login, end-to-end encrypted) | Yes | Yes | Yes | No |
| [Local Folder](#local-folder-or-nas) | Files on the HA host / NAS | Yes | Yes | Yes | No |
| [Media Source](#media-source) | Any HA media source with no API (local media, Jellyfin, ...) | No | No | No | No |

> Media Source and Google's resized display images do not provide EXIF for
> this integration to read. Google descriptions and camera fields can be
> fetched separately through experimental enrichment; original-photo GPS
> requires the separate [location opt-in](#google-location-and-privacy). For full metadata
> (dates, location, description), use **Local
> Folder** for local/NAS files or the **Immich** / **PhotoPrism** provider for
> a self-hosted photo server. The Media Source route also works with those but
> without metadata, so prefer the direct provider when you have one.

## Google Photos

1. Open a shared Google Photos album.
2. Copy the shared link such as `https://photos.app.goo.gl/...`. The longer
   `https://photos.google.com/share/...` link from your browser's address bar
   works too.
3. Add the integration.
4. Paste the link.

### Combining Several Albums

One slideshow can show photos from several shared albums. When adding the
integration, paste the first shared album link, then use **Add Shared album
link** for each extra album. To change the albums of an existing slideshow, open
**Configure > Shared albums** and add or remove links. The slideshow keeps its
entities, settings and hidden photos.

Photos from all albums are combined into one pool before ordering, date
filters and portrait pairing are applied. A photo that is in more than one of
the albums is shown once; it's recognized by when it was taken and its size,
since Google gives each album's copy its own ID. With **Album order**, photos
follow the order of the links, album by album. Photo metadata is requested
from the album each photo came from.

If one album cannot be loaded during a refresh, its photos from the last
successful refresh are kept and the other albums update normally; the
slideshow only falls back to its saved copy when none of the albums load. With
several albums, the album title sensor shows the slideshow's name.

### Experimental Photo Metadata

Google Photos metadata enrichment is on by default, including existing entries
without a saved preference. A previously saved off setting stays off. Use
**Configure > Photo metadata and privacy > Fetch photo metadata (experimental)** to turn it on or off per slideshow.
The slideshow loads as usual while a separate worker reads photo descriptions,
camera make/model, focal length, aperture, ISO, and exposure time from the
public album. Descriptions use the existing caption option on the card.

Results are cached per photo and survive restarts. Requests are sequential,
limited to one per second, and stop after repeated failures or a permission or
rate-limit response. Failed photos can retry at the next album refresh.
Metadata failures do not block the slideshow or change the source library.
No Google account login or cookies are used. The endpoint is undocumented and
may change. Later edits to descriptions on already-cached photos are not
automatically reread in this experimental build.

The fields are camera attributes, with each paired photo's values also in
`caption_frames`. See the [attribute reference](reference.md#camera-attributes).
Disabling the option stops camera/description enrichment; the separate GPS
option is independent. A reinstall or update from the Marketplace or HACS
can replace a locally installed test build.

### Google Location and Privacy

In **Settings > Devices & services > Album Slideshow**, choose the Google
album's **Configure** button, then **Photo metadata and privacy**. Location has two independent consent controls:

| Setting | Default | Effect |
|---------|---------|--------|
| **Read original photo GPS (opt-in)** | Off | Fetches up to 256 KB of each original photo to extract embedded GPS into the existing `latitude` / `longitude` camera attributes |
| **Look up GPS place names via OpenStreetMap (opt-in)** | Off | When GPS reading is also enabled, sends coordinates to the public Nominatim service and fills the existing `location` attribute and caption field |
| **Hide the country for places in your home country** | Off | Leaves the country out of place names for photos taken in the country set in Home Assistant's general settings |

**Google only includes GPS in shared originals when location sharing is
turned on for the album.** Turn it on in the album's options in Google Photos;
anyone with the album link can then see photo locations. Only enable original
GPS reading if you intend to expose that location in Home Assistant. No Google
login is used, and this does not change the source photos or their Google
sharing settings.

Coordinates and place labels are cached in Home Assistant and included in
`caption_frames` for each displayed photo. They may also enter recorder history
and backups. Turning GPS off stops original-header downloads and place-name
requests, and hides cached coordinates and labels from the current camera.
Turning only place names off retains GPS attributes but hides the label and
stops Nominatim requests. Opting out is not an erasure of older caches, recorded
history, or backups.

The original header is read separately from the resized slideshow image, in
the background. Successful scans, including photos with no GPS, are cached by
photo identity, so turning on location sharing later does not rescan them on
its own: turn **Read original photo GPS** off, save, then turn it back on.
Failed or truncated reads retry on a later album refresh; the integration does
not download the full original to work around the header cap. GPS stored beyond
the cap may therefore be missed.
This reads embedded camera GPS, not locations added, edited, or estimated in
Google Photos. No additional per-photo sensors are created.

### Google Photos Limits

- Public shared albums only (link sharing must be enabled)
- Up to 20,000 photos per album
- Videos are skipped
- Photos are downloaded at the size the slideshow shows them, set by **Max resolution** (up to 4K)
- Internet connection required
- Home Assistant reads the album straight from Google. The shared link is not sent to any other service
- Relies on Google's public web endpoints; if Google changes them, album refreshes fail until the integration is updated, and the slideshow keeps showing the cached list
- The last successful album fetch is cached to disk; if a refresh fails or returns no photos, the slideshow keeps running with the cached list
- At startup the slideshow begins with the cached list and loads the albums in the background, so large albums don't hold up Home Assistant's startup

## Immich

The **Immich** provider connects straight to your [Immich](https://immich.app/)
server for **full photo metadata**: capture date, GPS/location, and description
all work, and you can slideshow far more than just an album. If you have an
Immich server, prefer this over the Media Source route.

1. In Immich, create an API key: **Account Settings > API Keys > New API Key**.
   Read scopes are enough: `server.about`, `asset.read`, `asset.view`,
   `asset.download`, `album.read`, `person.read`. `server.about` is what the
   setup step uses to check the URL and key, so setup fails without it.
2. Add the integration and choose **Immich (direct API, full metadata)**.
3. Enter your Immich URL (e.g. `http://192.168.1.10:2283`) and the API key.
4. Give it a name, tick what you want to show, and choose the image quality.
   Turn on **Include videos** to [play videos](#immich-videos) too.

### Choosing What to Show

Tick any mix of these and they are combined into one slideshow:

| Option | What it adds |
|--------|--------------|
| **Albums** | Photos from the albums you pick (searchable, with **Select all**) |
| **People** | Photos of the people you pick (searchable, with **Select all**) |
| **Pets** | Photos of the named pets you pick. Only shown for [Noodle Gallery](https://github.com/open-noodle/gallery) servers with recognized pets |
| **Include favorites** | Everything you have favorited in Immich |

Immich has no "OR" search, so the integration queries each album and each
person separately and merges the results, deduplicated. That means **People**
gives you every photo that includes any of them (not only the group shots where
they all appear together), and you can freely mix albums, people and favorites -
for example "the Family album OR these 5 people OR my favorites". **Leave
everything empty to show your whole library (all photos).**

**Advanced:** you can also add an Immich search filter (JSON) to fold its results
into the same slideshow. It is passed to
Immich's [`search/metadata`](https://api.immich.app/endpoints/search/searchAssets)
endpoint (with `type` forced to images, unless videos are included; then a
`"type": "VIDEO"` or `"type": "IMAGE"` in your filter is respected). Examples:

```json
{ "city": "Paris", "isFavorite": true }
```
```json
{ "country": "Japan", "takenAfter": "2023-01-01T00:00:00Z" }
```

### Changing an Existing Source

Open **Settings > Devices & services > Album Slideshow** and use the Immich
entry's **Configure** button to change its albums, people, favorites, search
filter, name, or image quality. The reverse-geocoding privacy toggle and the
home-country option remain available. Saving reloads that slideshow without
changing its entry ID, entities, runtime settings, or hidden-photo list.

**Use OpenStreetMap place names instead of Immich's** (off by default) shows
OpenStreetMap's place name for every photo with GPS. Immich names a place
after the nearest town in its own list, which near a town line can be the
neighbouring town; OpenStreetMap follows town boundaries. It needs the
reverse-geocoding toggle on, and the first pass looks up about one place a
second (photos taken close together share a lookup). A photo OpenStreetMap
can't name keeps Immich's name. Turning it off again re-reads your photos'
details from Immich so its names come back.

Saved albums and people that cannot currently be listed remain selected and
are marked **unavailable**. They are not silently removed. Deselecting all
sources and clearing the filter deliberately selects the entire library.
If the stored connection fails, the flow first asks for a working URL and key.

### Image Quality

- **Preview** (default) - a downscaled preview; smoothest slideshow.
- **Full size** - the large rendered version.
- **Original** - the untouched original file (largest, slowest).

<a id="immich-videos"></a>
### Videos

Videos are off by default. Turn on **Include videos** when adding the source
or later under **Configure**.

- The [Album Slideshow card](card-guide.md) plays each video over a still
  poster frame. Anything else that shows the camera (the more-info
  dialog, picture cards, casting) shows only the poster.
- A video slide stays up for the length of the clip. Clips shorter than 5
  seconds loop until 5 seconds have passed. Longer clips are cut off at the
  **Max video length** setting (default 60 seconds), which is created only
  for Immich slideshows.
- Videos are never paired with another photo.
- Videos use the **Fill mode** setting unless **Video fill mode** (also
  created only for Immich slideshows) says otherwise. Set it to **blur** or
  **contain** to show whole videos while photos stay cropped with **cover**.
- Home Assistant streams the video from Immich's playback endpoint, so the
  API key stays on the server. Immich serves its transcoded version when its
  video transcoding settings require one, which is what lets iPhone HEVC
  clips play in most browsers.
  Each screen streams through Home Assistant, so expect more network traffic
  than photos.
- If a clip can't load, or the browser blocks autoplay, the poster stays up
  and the slideshow carries on.
- Videos play muted unless the card's `video_audio` option turns sound on;
  see the [Card Guide](card-guide.md#full-options).

**Live Photos.** Turn on **Play Live Photo motion** (also off by default) to
play an iPhone Live Photo's motion clip over its still. A Live Photo stays a
photo: it uses the normal slide interval and can be paired. On its own, its
motion plays once and then fades back to the still; when paired, only the
stills show. Live Photo motion clips are never shown as separate videos.

### Notes

- The API key is sent **only as a server-side request header**, so it never
  appears in the camera's `current_url` attribute or reaches the browser. Home
  Assistant fetches and re-serves the images (and streams videos); your Immich
  server is never exposed to the dashboard client.
- Capture dates come from the asset list up front, so date filters and date
  ordering work immediately. Location, description and faces are fetched for
  each photo just before it is shown, and a background pass fills in the
  rest of the library over time.

### Face-aware Cropping

In **Cover** fill mode, the integration uses Immich's existing face coordinates
for albums, people, favorites, all-photo selections, and custom searches.
Each half of a paired slide gets its own crop. No new face recognition runs
inside Home Assistant.

The crop favors whole faces and adds room around them where space allows.
Explicitly selected people take priority over bystanders regardless of their
relative sizes. Within each priority group, face area determines which group
to retain when everyone cannot fit. Padding is a preference, not a reason to
discard a face that fits. If a face is too large for the crop, the crop retains
visible face area instead of choosing empty background.

- Add the optional `face.read` permission to the Immich API key. For photos
  cropped, rotated, or mirrored inside Immich, also grant `asset.edit.get`
  so the face coordinates can be mapped back to the downloaded image.
- Image quality and download behavior are unchanged, including **Original**.
  Immich's edits are used to interpret face positions, not applied to the
  displayed image or written back to your library.
- Focus arrives through background enrichment. Initial slides may use a
  centered crop until their metadata has been read.
- Missing permissions, unavailable metadata, or no detected faces fall back
  to the usual centered crop. Failed lookups retry on the next album refresh;
  after granting permissions, press **Refresh album** rather than recreating
  the integration. Existing EXIF metadata and offline playlist caches are kept.
- **Contain** and **Blur** keep their existing behavior. Generic Media Source
  cannot provide the required Immich face metadata.
- A fixed-aspect Cover crop cannot guarantee that every face fits when a
  group spans too much of the photo. Use **Contain** or **Blur** when retaining
  the entire photo is more important than filling the frame.

### Crop Debug Overlay

The per-slideshow **Crop debug overlay** switch is off by default. It draws
green boxes for kept faces, red for cut faces, and grey for excluded faces
where their outlines are visible. Thin outlines show preferred padding.
A yellow crosshair marks the original photo's center; an edge arrow points
back to it when it is outside the crop. A label summarizes the detected faces
or shows **no face data** while metadata is unavailable.

The overlay is rendered into the camera image, so all cards using that camera
see it. Turn it off when finished. Its setting survives restarts. Debug logging
also includes per-photo crop summaries. Other providers can show the center
marker but do not gain face recognition.

### Immich Limits

- Requires an Immich server reachable from Home Assistant and an API key
- Up to 50,000 photos per selection; if there are more, the rest are left out and a warning is logged
- Videos are skipped unless **Include videos** is on, and they play only in the Album Slideshow card
- Home Assistant fetches and re-serves images, so the Immich server does not need to be reachable from the dashboard client (and the API key never leaves the server)
- Location, description and faces are read per photo: just before it is shown, and for the rest of the library by a background pass

## PhotoPrism

The **PhotoPrism** provider connects straight to your
[PhotoPrism](https://www.photoprism.app/) server for **full photo metadata**:
capture date, GPS/location, and description all work, and you can combine
albums, people and favorites into one slideshow. If you have a PhotoPrism
server, prefer this over the Media Source route.

1. Add the integration and choose **PhotoPrism (direct API, full metadata)**.
2. Enter your PhotoPrism URL (e.g. `http://192.168.1.10:2342`).
3. Choose how to authenticate:
   - **App password** (recommended) - in PhotoPrism go to
     **Settings > Account > Apps and Devices** and create one, then paste it here.
   - **Username + password** - your normal PhotoPrism login. The password is
     stored so the integration can refresh its session automatically; it is
     kept on the server side and never reaches the browser.
4. Give it a name, tick what you want to show, and choose the image quality.

### Choosing What to Show

Works exactly like the Immich picker - tick any mix and they are combined into
one slideshow:

| Option | What it adds |
|--------|--------------|
| **Albums** | Photos from the albums you pick (searchable, with **Select all**) |
| **People** | Photos of the people you pick (searchable, with **Select all**) |
| **Include favorites** | Everything you have favorited in PhotoPrism |

PhotoPrism has no "OR" across filters, so the integration queries each album and
each person separately and merges the results, deduplicated - so **People**
gives you every photo that includes any of them, and you can freely mix albums,
people and favorites. **Leave everything empty to show your whole library.**

**Advanced:** you can also add a PhotoPrism
[search query](https://docs.photoprism.app/user-guide/search/filters/) to fold
its results into the same slideshow, for example:

```text
color:red
```
```text
country:jp year:2023
```

### Image Quality

- **Preview** (default, 1280px) - smoothest slideshow.
- **Full size** (1920px) - more detail.
- **High detail** (2560px) - largest, slowest.

### Notes

- PhotoPrism serves thumbnails with a rotatable preview token in the URL (its
  own cookie-free scheme), so no login token is ever placed in the image URL.
  The integration reads the preview token from case-insensitive search response
  headers or, with username/password authentication, from the login response.
- All photo metadata (date, location, description) comes back inline with the
  photo list, so date filters, location and captions work from the first load
  with no background pass.

## iCloud Shared Album

The **iCloud** provider slideshows a **public iCloud Shared Album**. No Apple ID
or password is needed - the album's share link is the only credential, the same
way anyone with the link can view it on the web.

1. In the **Photos** app (iPhone/iPad/Mac), open the shared album, tap the
   people/share icon, and enable **Public Website** (then copy that link). The
   link looks like `https://www.icloud.com/sharedalbum/#B2Xabc...`.
2. Add the integration, choose **iCloud Shared Album**, paste the link, give it
   a name, and pick an image quality.

### Image Quality

- **Full size** (default) - the largest version Apple generated (usually around
  2048px); best for a slideshow.
- **Preview** - a small thumbnail; fastest / least bandwidth.

### Notes

- **Capture date and captions work** (both come inline with the album data), so
  date filters, date ordering, and the caption overlay all apply.
- **No location.** Apple strips GPS from shared-album web data, so the
  `latitude`/`longitude`/`location` attributes stay empty (same as Google
  Photos).
- Contributors can keep adding photos to the album; new ones show up on the next
  refresh.
- The image links Apple hands out are signed and expire: after about 15 minutes
  for newer `photos.icloud.com/shared/album/...` albums, and a few hours for
  `www.icloud.com/sharedalbum/...` albums. When a link expires, the integration
  gets new links for the album right away, and photos it has already downloaded
  are reused instead of downloaded again.
- Image downloads marked `application/octet-stream` are accepted only from
  `icloud-content.com` and its subdomains, checked after redirects. Download
  limits and image decoding checks still apply. HEIC/HEIF decoding depends on
  the codecs available in your Home Assistant installation.

### Troubleshooting Slow Legacy Albums

For legacy Shared Albums that fail during setup or the first refresh, v1.10.0
includes request-stage diagnostics and retries. It does not change the CloudKit
backend or the image decoder.

- Each listing or image-URL request has a 15-second connection limit, a
  60-second idle-read limit and a 90-second total limit. These are per-request
  limits, not a deadline for loading the whole album.
- A timeout, connection/payload failure or selected transient HTTP error gets
  one retry after one second. Successful URL batches are not repeated. TLS
  errors, invalid links, rate limits and other non-transient failures are not
  retried within the request.
- Failures identify link validation, photo listing, or the image-URL batch
  number, with the host, endpoint, attempt, elapsed time and error type/status.
  These request diagnostics omit the share token and raw response contents.
- Apple's HTTP 330 partition redirects are accepted from either the JSON body
  or response headers, limited to one redirect to an Apple shared-streams host.

To test, update to v1.10.0 or newer if you haven't already,
then restart Home Assistant and retry the entry. If it still fails, share the
new `Error querying iCloud album` or `iCloud validation failed` message after
checking it for personal information. No album share link is needed for this
diagnostic test.

## Synology Photos

The **Synology** provider connects straight to the **Photos** package on your
Synology NAS for **full photo metadata** (capture date, GPS location and
captions). Like the Immich and PhotoPrism providers, you can combine any mix of
**favorites, albums (including albums shared with you), people, places, tags and
subjects** from your **Personal** library ("My Photos") into one slideshow, or
show everything in the **Shared Space**.

1. Add the integration and choose **Synology Photos (direct API, full
   metadata)**.
2. Enter your DSM address on your network (e.g. `http://192.168.1.10:5000` or
   `https://192.168.1.10:5001`) and an account username and password.
   QuickConnect addresses aren't supported: they find your NAS for a web
   browser, not for apps like this integration.
3. Choose the **Personal** library (your photos, plus albums other users shared
   with you) or the **Shared Space** (all of its photos; it can't be narrowed
   down to albums, people or tags).
4. If the account has **two-factor authentication**, also enter a current
   6-digit code. This is only needed once - a trusted-device token is stored so
   later refreshes never prompt for a code again.
5. For the Personal library, tick what you want to show (favorites, albums,
   people, places, tags, subjects), or leave everything unticked for **all
   photos**. Then name it and choose an image quality. For the Shared Space,
   just name it and choose an image quality.

> **Combining sources.** Synology has no "OR" across categories, so the
> integration queries each ticked album/person/place/tag/subject separately and
> merges the results (duplicates removed).

### Image Quality

Synology serves pre-generated thumbnails:

- **Large** (default) - the biggest thumbnail; best for a slideshow.
- **Medium** - a good balance of detail and bandwidth.
- **Small** - a small thumbnail; fastest / least bandwidth.

### Notes

- **Date, location and captions all work** - Synology returns capture date, GPS
  coordinates and a reverse-geocoded place name inline, so date filters, date
  ordering, the location attribute, and the caption overlay all apply.
- Place names follow Home Assistant's system language (*Settings > System >
  General*) where Synology has them in that language.
- The password is stored so the integration can re-authenticate when its session
  expires. The session id is sent only server-side (it never appears in the
  camera's image URL or the browser).
- New photos added to the album or library show up on the next refresh.
- Albums that another user shared with your account appear under **Albums**
  tagged "(shared)"; they are fetched by their share passphrase.

> **Use a dedicated account.** Create a normal (non-admin) DSM user, give it
> access only to the Photos content you want to show, and use that here rather
> than your admin login.

## Nextcloud

The **Nextcloud** provider has two connection modes, both with **full photo
metadata** (capture date, GPS location and captions): an authenticated
**WebDAV folder**, or a public **Nextcloud Photos album link** that needs no
login. Add the integration, choose **Nextcloud**, then pick a connection type.

### Authenticated WebDAV Folder

Slideshows **any folder in your Nextcloud files** over WebDAV. Works on any
Nextcloud server - no Photos or Memories app is required.

1. In Nextcloud, create an **app password**: **Settings -> Security ->
   Devices & sessions -> Create new app password**. Copy the generated
   password (it is shown only once).
2. Choose **Authenticated WebDAV folder**.
3. Enter your server URL (e.g. `https://cloud.example.com`), your username, and
   the app password.
4. Point it at a **folder path** (e.g. `Photos/Family`), or leave it blank for
   your whole files root. Tick **Include subfolders** to recurse.
5. Name it and pick an image quality.

### Public Album Link

Slideshows a **public Nextcloud Photos album share**, with no Nextcloud
login stored or required.

1. In the Nextcloud **Photos** app, open the album you want to share and
   create a **public link share** (or use an existing one).
2. Choose **Public album link**.
3. Paste the share link (e.g.
   `https://cloud.example.com/apps/photos/public/AbC123`).
4. Name it and pick an image quality.

### Image Quality

- **Preview** (default) - a resized thumbnail; smoothest slideshow.
- **Original** - the untouched original file (largest, slowest).

### Notes

- **Date, location and captions all work in both modes.** Nextcloud has no
  metadata-only API, so the integration reads EXIF the same way the **Local
  Folder** provider does: it downloads each original photo once in the
  background and reads its EXIF/IPTC/XMP. Progress is tracked by the
  **Enrichment progress** diagnostic sensor, and the same reverse-geocoding
  opt-out and home-country option apply in the integration's **Configure** dialog.
- **Folder mode:** the app password is stored so the integration can re-list
  the folder on each refresh. It is sent to Nextcloud server-side only (HTTP
  Basic auth) and never appears in the camera's image URL or the browser.
- **Public link mode:** no credentials are stored - the share token embedded
  in the link is the only thing the server checks. Anyone with the link (or
  the camera's image URL) can view the photos, same as opening the share
  page directly.
- New photos dropped into the folder or added to the shared album show up on
  the next refresh.
- Videos and non-image files are skipped.

## Ente Photos

The **Ente** provider slideshows a **public Ente album link**, with **full
photo metadata** (capture date, GPS location and captions). No Ente account,
password or API key is involved.

Ente is **end-to-end encrypted**, so this provider works differently from the
others: the album's decryption key travels in the link itself and never
reaches Ente's servers. Home Assistant downloads the encrypted bytes and
decrypts them locally, then serves the decrypted image to your dashboard.

1. In Ente (mobile or web), open the album, tap **Share** and create a
   **public link**.
2. Copy the link. It looks like
   `https://albums.ente.io/?t=TOKEN#KEY`.
3. Add the integration and choose **Ente Photos (public album link)**.
4. Paste the link, name the album and pick an image quality.

> [!IMPORTANT]
> **Copy the whole link, including everything after the `#`.** That fragment
> is the album's decryption key. Without it the photos cannot be decrypted,
> and some apps truncate links at the `#` when sharing them. If setup fails
> with "that does not look like an Ente public album link", a missing
> fragment is the usual cause.

### Image Quality

- **Full quality** (default) - the original file, decrypted locally.
- **Preview** - Ente's smaller pre-generated thumbnail; much faster to load
  and lighter on CPU, noticeably softer on a large display.

### Self-hosted Ente

Leave **API endpoint** blank to use Ente's hosted service. If you run your own
Ente (museum) server, enter its API URL there, for example
`https://api.photos.example.com`.

### Notes

- **Date, location and captions all work**, and unlike the folder-style
  providers they cost nothing extra: Ente returns metadata alongside the file
  list, so it is decrypted up front rather than by downloading every photo.
  Reverse-geocoding into a `location` label still applies, with the same
  opt-out and home-country option in the integration's **Configure** dialog.
- **Decryption happens in Home Assistant.** Because there is no URL that
  serves a decrypted image, the camera's `current_url` attribute shows an
  internal `ente://<id>` reference instead of a real link. The access token
  and decryption key are never placed in an image URL or exposed to the
  browser.
- The link's access token and collection key are stored in the config entry so
  the integration can re-list and decrypt on each refresh.
- Full-quality mode decrypts each original in Home Assistant. On a low-powered
  host (a Pi, say) with very large photos, **Preview** gives a smoother
  slideshow.
- Password-protected album links are not supported yet.
- Videos and live photos are skipped.
- Photos added to the album show up on the next refresh.

## Local Folder or NAS

Use any folder accessible to Home Assistant.

Helpful path mappings:

| Input | Resolves To |
|-------|------------|
| `/local/...` | `/config/www/...` |
| `media/...` | `/media/...` |
| `media/local/...` | `/media/...` |

For NAS:
- Mount it first
- Use the mounted path

### EXIF Capture Date and Location

For local-folder entries the integration reads EXIF metadata in the
background after every refresh:

- **Capture date:** `DateTimeOriginal` is preferred; if missing, the file's
  modification time is used so date-based ordering still works for
  screenshots and scans. When `OffsetTimeOriginal` is present (most modern
  cameras and phones) it is honoured; otherwise the timestamp is interpreted
  as the host's local time.
- **GPS coordinates:** `GPSLatitude`/`GPSLongitude` are exposed as the
  `latitude` / `longitude` camera attributes. `(0, 0)` "null island" stamps
  are ignored.
- **Reverse-geocoded location:** by default the integration calls the
  public [Nominatim](https://nominatim.openstreetmap.org/) (OpenStreetMap)
  service to translate coordinates into a human-readable label such as
  `"Lisbon, Portugal"`, exposed as the `location` attribute. The label is
  the town or city (without prefixes such as "City of"), or the province
  or state when the photo was not taken in one, followed by the country.
  Coordinates are rounded to **~100 m** before lookup and the answer is
  cached on disk, so the same neighbourhood is only ever fetched once.
  Nominatim's free-tier policy (1 req/sec, identifying User-Agent) is
  respected.

**Home country:** turn on **Hide the country for places in your home
country** under the album's *Configure* to show `"Lisbon"` instead of
`"Lisbon, Portugal"` for photos taken in the country set in Home
Assistant's general settings. Changing it relabels photos from the cache
without new lookups. Place names supplied by the photo service itself are
not changed.

**Privacy / opt-out:** if you'd rather not send any coordinates to
OpenStreetMap, open *Settings > Devices & Services > Album Slideshow > your
album > Configure* and turn off **Reverse-geocode EXIF GPS coordinates**.
The `latitude`/`longitude` attributes still work; only the `location`
label is suppressed. The opt-out is per-album.

Progress for both phases is exposed as the **Enrichment progress**
diagnostic sensor (percent complete, with `phase`, `exif_done`,
`geocode_done` etc. as attributes).

## Media Source

The **Media Source** provider points the slideshow at any Home Assistant
[Media Source](https://www.home-assistant.io/integrations/media_source/)
folder. It works with local media, Jellyfin, Immich, and any other integration
that exposes a media source. Prefer a direct provider such as
[Immich](#immich) when you need full photo metadata.

1. Add the integration and choose **Media Source (Immich, local media, ...)**.
2. Give the album a **name**.
3. Paste the **Media Source id** of the folder you want (it starts with
   `media-source://`). See below for how to find it.

The integration walks that folder (and its subfolders) collecting images,
skipping videos, system folders (e.g. Synology `@eaDir`), and non-web
formats (`.psd`, `.tiff`, `.heic`, RAW). It re-reads the folder on every
album refresh, so photos you add later show up automatically.

### How to Find the Media Source ID

**Immich**

1. Open the sidebar **Media** browser (or a Media card).
2. Browse into **Immich > Albums / People / Tags > your album**.
3. The folder's id looks like
   `media-source://immich/<config-entry-id>|albums|<album-id>` (people and
   tags use `|people|` / `|tags|`). To copy the exact value, open your
   browser's developer tools > **Network** tab, filter for `media_source`,
   click into the folder, and read the folder's `media_content_id` from the
   `media_source/browse_media` response.

**Local media (e.g. a NAS folder under `/media`)**

You can build the id from the path. Take whatever comes after `/media/` and
prefix it with `media-source://media_source/local/`:

| Media path | Media Source id |
|------------|-----------------|
| `/media/local/Pictures/Family` | `media-source://media_source/local/Pictures/Family` |
| `/media/Photos/2024` | `media-source://media_source/local/Photos/2024` |

> Point the id at a **folder**, not a single file. Don't URL-encode spaces
> in the config field, type them normally.

### Metadata Limitation

Media Source hands the slideshow **URLs**, not files, so there is **no EXIF
to read**. For Media Source albums this means:

- **no date filter / date ordering** (no capture or upload date)
- **no GPS `latitude` / `longitude` / `location`**
- **no description caption**

If your photos are local files (for example a NAS folder mounted under `/media`),
use the **Local Folder** provider instead of Media Source to get full EXIF-based
dates, location, and description captions. Google Photos also lacks location
and descriptions, but does provide dates as shown in the provider table.

## UGREEN NAS (UGOS Photos)

> **Experimental.** This provider talks to the undocumented UGOS Photos web
> API. UGREEN could change it at any time without notice.

The **UGREEN** provider connects straight to the **Photos** app on a UGREEN
NAS running UGOS / UGOS Pro, for capture date and (when present) GPS location.

1. Add the integration and choose **UGREEN NAS (UGOS Photos, experimental)**.
2. Enter your NAS address including port (e.g. `https://192.168.1.10:9443`)
   and an account username and password. Leave **Verify SSL certificate** on
   unless the NAS uses a self-signed certificate (see the notes below).
3. Pick the album to show from the live, searchable dropdown; each entry
   shows its album type (see below) to help tell same-named albums apart.
   The slideshow follows the album by its ID, so renaming it later is fine;
   the **Album title** sensor picks up the new name on the next refresh.

### Notes

- **Album types.** UGOS Photos has three kinds of albums: **Regular** (a
  normal album), **Conditional** (a saved search/filter, e.g. by date range,
  media type, or location), and **Baby** (its baby-photos album). All three
  can be selected.
- **Date works; location depends on your library.** Capture date comes back
  with every photo. GPS coordinates are fetched per photo in the background
  after the first refresh, so the location attribute and caption may take a
  moment to appear, and stay empty for photos with no GPS data in UGOS
  Photos. There is no description/caption field in this API.
- **Place names.** The NAS's own place name is used when it has one. Photos
  with GPS but no NAS place name are labeled through OpenStreetMap Nominatim,
  like the local folder provider (including the home-country option); turn
  off **Reverse-geocode EXIF GPS coordinates via OpenStreetMap** under the
  album's **Configure** to stop those lookups.
- The password is RSA-encrypted before it ever leaves Home Assistant, the
  same way the UGOS web app encrypts it. A fresh session is established on
  every refresh rather than persisting one.
- **Two-factor authentication is not yet supported.** Use an account without
  2FA enabled for now; support for it is planned.
- **Self-signed certificates.** UGOS web interfaces often use a self-signed
  HTTPS certificate, which fails verification. Turning off **Verify SSL
  certificate** lets the connection through without checking which server
  it reaches, so only do that on a network you trust.
- New photos added to the album show up on the next refresh.

> **Use a dedicated account.** Create a separate UGOS account for Home
> Assistant and either create the album with that account or share an
> existing album with it, rather than using your own admin/personal login.
