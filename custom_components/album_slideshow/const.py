DOMAIN = "album_slideshow"

SERVICE_HIDE_PHOTO = "hide_photo"
SERVICE_UNDO_HIDE = "undo_hide"
SERVICE_RESTORE_PHOTOS = "restore_photos"
SERVICE_RESTORE_ALL_PHOTOS = "restore_all_photos"
SERVICE_LIST_HIDDEN_PHOTOS = "list_hidden_photos"

CONF_PROVIDER = "provider"
CONF_ALBUM_URL = "album_url"
# Google Photos entries that combine several shared albums store the full
# list here; ``album_url`` keeps holding the first link.
CONF_ALBUM_URLS = "album_urls"
CONF_ALBUM_NAME = "album_name"
CONF_LOCAL_PATH = "local_path"
CONF_RECURSIVE = "recursive"
CONF_IMAGE_CACHE_MB = "image_cache_mb"
CONF_GOOGLE_METADATA = "google_metadata"
DEFAULT_GOOGLE_METADATA = True
CONF_GOOGLE_LOCATION = "google_location"
DEFAULT_GOOGLE_LOCATION = False
DEFAULT_GOOGLE_REVERSE_GEOCODE = False
CAMERA_METADATA_FIELDS = (
    "camera_make", "camera_model", "focal_length_mm", "aperture_f_number",
    "iso", "exposure_time_seconds",
)
# Media Source provider: a ``media-source://...`` content id pointing at a
# folder-like node (e.g. an Immich people/album view, or local media). The
# coordinator browses it, collects the image children, and resolves each to
# a playable URL.
CONF_MEDIA_CONTENT_ID = "media_content_id"
# Immich (direct API) provider.
CONF_IMMICH_URL = "immich_url"
CONF_IMMICH_API_KEY = "immich_api_key"
CONF_IMMICH_SELECTION_TYPE = "immich_selection_type"
CONF_IMMICH_SELECTION_ID = "immich_selection_id"
CONF_IMMICH_IMAGE_SIZE = "immich_image_size"
CONF_IMMICH_FILTER = "immich_filter"

IMMICH_SELECTION_ALBUM = "album"
IMMICH_SELECTION_ALBUMS = "albums"
IMMICH_SELECTION_PERSON = "person"
IMMICH_SELECTION_PEOPLE = "people"
IMMICH_SELECTION_FAVORITES = "favorites"
IMMICH_SELECTION_ALL = "all"
IMMICH_SELECTION_RANDOM = "random"
IMMICH_SELECTION_SEARCH = "search"
# Composite: a client-side union of any mix of albums, people, favorites and a
# custom filter. Immich has no OR operator, so each member is queried on its
# own and the results are merged (see #19). The selection id is a JSON object
# ``{"albums": [...], "people": [...], "favorites": bool}``; an empty composite
# means "all photos".
IMMICH_SELECTION_COMPOSITE = "composite"

IMMICH_IMAGE_PREVIEW = "preview"
IMMICH_IMAGE_FULLSIZE = "fullsize"
IMMICH_IMAGE_ORIGINAL = "original"
IMMICH_IMAGE_SIZE_OPTIONS = [
    IMMICH_IMAGE_PREVIEW,
    IMMICH_IMAGE_FULLSIZE,
    IMMICH_IMAGE_ORIGINAL,
]
DEFAULT_IMMICH_IMAGE_SIZE = IMMICH_IMAGE_PREVIEW
# Immich option: include video assets. The camera still renders a poster
# frame for each video; the dashboard card plays the clip on top of it.
CONF_IMMICH_INCLUDE_VIDEOS = "immich_include_videos"
DEFAULT_IMMICH_INCLUDE_VIDEOS = False
# Immich option: play a Live Photo's motion clip over its still.
CONF_IMMICH_LIVE_PHOTOS = "immich_live_photos"
DEFAULT_IMMICH_LIVE_PHOTOS = False
# Local-folder option: when True (default) the coordinator does best-effort
# reverse geocoding of EXIF GPS coordinates via the public Nominatim
# (OpenStreetMap) endpoint and exposes a human-readable ``location``
# attribute. Users with privacy concerns can disable this from the
# integration's options dialog.
CONF_REVERSE_GEOCODE = "reverse_geocode"
DEFAULT_REVERSE_GEOCODE = True
# Leave the country out of OpenStreetMap place names when it matches Home
# Assistant's configured country.
CONF_HIDE_HOME_COUNTRY = "hide_home_country"
DEFAULT_HIDE_HOME_COUNTRY = False
# Immich option: replace the service's own place names with OpenStreetMap's,
# which follow town boundaries (Immich names the nearest town in its list).
# Only applies while reverse geocoding is on.
CONF_OSM_PLACE_NAMES = "osm_place_names"
DEFAULT_OSM_PLACE_NAMES = False

PROVIDER_GOOGLE_SHARED = "google_shared"
PROVIDER_LOCAL_FOLDER = "local_folder"
PROVIDER_MEDIA_SOURCE = "media_source"
PROVIDER_IMMICH = "immich"
PROVIDER_PHOTOPRISM = "photoprism"
PROVIDER_ICLOUD = "icloud"
PROVIDER_SYNOLOGY = "synology"
PROVIDER_NEXTCLOUD = "nextcloud"
PROVIDER_ENTE = "ente"
PROVIDER_UGREEN = "ugreen"

# Providers whose coordinator runs a background enrichment pass: per-photo
# metadata reads, reverse-geocoding, or both. These are the entries that get
# the Enrichment progress diagnostic sensor. Keep this as the single source of
# truth so the sensor can't drift away from what the coordinator actually does.
ENRICHING_PROVIDERS = (
    PROVIDER_LOCAL_FOLDER,
    PROVIDER_IMMICH,
    PROVIDER_NEXTCLOUD,
    PROVIDER_ENTE,
    PROVIDER_UGREEN,
)

# Nextcloud provider - two auth modes against the same PROVIDER_NEXTCLOUD id:
#
# - "folder": authenticated WebDAV folder. Points at any folder in a user's
#   files and lists it over WebDAV. Auth is HTTP Basic with a username + app
#   password (Settings > Security > Devices & sessions); the app password is
#   stored so the coordinator can re-list on each refresh and is sent
#   server-side only, never reaching the browser.
# - "public_link": a public Nextcloud Photos album share link. No credentials
#   involved - the share token embedded in the URL path is the only thing the
#   server checks against the unauthenticated ``photospublic`` WebDAV
#   collection.
CONF_NEXTCLOUD_AUTH_MODE = "nextcloud_auth_mode"
NEXTCLOUD_AUTH_MODE_FOLDER = "folder"
NEXTCLOUD_AUTH_MODE_PUBLIC = "public_link"
DEFAULT_NEXTCLOUD_AUTH_MODE = NEXTCLOUD_AUTH_MODE_FOLDER

CONF_NEXTCLOUD_URL = "nextcloud_url"
CONF_NEXTCLOUD_USERNAME = "nextcloud_username"
CONF_NEXTCLOUD_PASSWORD = "nextcloud_password"
CONF_NEXTCLOUD_FOLDER = "nextcloud_folder"
CONF_NEXTCLOUD_RECURSIVE = "nextcloud_recursive"
CONF_NEXTCLOUD_IMAGE_SIZE = "nextcloud_image_size"
CONF_NEXTCLOUD_SHARE_TOKEN = "nextcloud_share_token"

# ``preview`` uses the core/preview thumbnail endpoint (smoother, smaller);
# ``original`` fetches the real file straight off the WebDAV collection.
NEXTCLOUD_IMAGE_PREVIEW = "preview"
NEXTCLOUD_IMAGE_ORIGINAL = "original"
NEXTCLOUD_IMAGE_SIZE_OPTIONS = [NEXTCLOUD_IMAGE_PREVIEW, NEXTCLOUD_IMAGE_ORIGINAL]
DEFAULT_NEXTCLOUD_IMAGE_SIZE = NEXTCLOUD_IMAGE_PREVIEW
# Long edge (px) requested from the core/preview endpoint for preview quality.
NEXTCLOUD_PREVIEW_PX = 1920

# Ente Photos (public album link) provider. Ente is end-to-end encrypted: the
# access token in the link's ``?t=`` query authenticates to the API, while the
# collection key lives in the link's URL *fragment* and never reaches the
# server. Both are stored so the coordinator can re-list and decrypt on each
# refresh; neither is ever put in an image URL, because Ente images are
# decrypted inside Home Assistant and served from memory.
CONF_ENTE_URL = "ente_url"
CONF_ENTE_ACCESS_TOKEN = "ente_access_token"
CONF_ENTE_COLLECTION_KEY = "ente_collection_key"
CONF_ENTE_API_ORIGIN = "ente_api_origin"
CONF_ENTE_IMAGE_SIZE = "ente_image_size"

# ``full`` downloads the original file; ``preview`` uses Ente's smaller
# pre-generated thumbnail (much faster, noticeably softer on a big screen).
ENTE_IMAGE_FULL = "full"
ENTE_IMAGE_PREVIEW = "preview"
ENTE_IMAGE_SIZE_OPTIONS = [ENTE_IMAGE_FULL, ENTE_IMAGE_PREVIEW]
DEFAULT_ENTE_IMAGE_SIZE = ENTE_IMAGE_FULL

# Synology Photos (direct API) provider. Talks to a DSM Photos package over its
# entry.cgi web API. The account password is stored so the coordinator can
# re-authenticate when the session id expires; accounts with 2FA are handled by
# capturing a trusted-device token during setup (see synology.py).
CONF_SYNOLOGY_URL = "synology_url"
CONF_SYNOLOGY_USERNAME = "synology_username"
CONF_SYNOLOGY_PASSWORD = "synology_password"
CONF_SYNOLOGY_DEVICE_ID = "synology_device_id"
CONF_SYNOLOGY_SPACE = "synology_space"
CONF_SYNOLOGY_ALBUM_ID = "synology_album_id"
CONF_SYNOLOGY_IMAGE_SIZE = "synology_image_size"
# Passphrase for an album that was shared with the configured account. Present
# only when the chosen source is a shared-with-me album; such albums are
# reachable by passphrase rather than by album id.
CONF_SYNOLOGY_PASSPHRASE = "synology_passphrase"
# When True, the source is the account's Favorites (favorited photos) rather
# than the whole space or a specific album.
CONF_SYNOLOGY_FAVORITE = "synology_favorite"
# Composite selection: a client-side union of any mix of albums, people,
# places, tags, subjects and favorites. Synology has no OR across categories,
# so each selected member is queried on its own and the results are merged
# (see the Immich/PhotoPrism composite). Stored as a JSON object:
# ``{"favorites": bool, "album_ids": [...], "passphrases": [...],
#    "person_ids": [...], "geocoding_ids": [...], "tag_ids": [...],
#    "concept_ids": [...]}``; an empty composite means the whole space.
CONF_SYNOLOGY_SELECTION = "synology_selection"

# Personal ("My Photos") vs shared ("Shared Space") library.
SYNOLOGY_SPACE_PERSONAL = "personal"
SYNOLOGY_SPACE_SHARED = "shared"

# Native Synology thumbnail sizes. ``xl`` is the largest (best for a slideshow).
SYNOLOGY_IMAGE_SMALL = "sm"
SYNOLOGY_IMAGE_MEDIUM = "m"
SYNOLOGY_IMAGE_LARGE = "xl"
SYNOLOGY_IMAGE_SIZE_OPTIONS = [
    SYNOLOGY_IMAGE_SMALL,
    SYNOLOGY_IMAGE_MEDIUM,
    SYNOLOGY_IMAGE_LARGE,
]
DEFAULT_SYNOLOGY_IMAGE_SIZE = SYNOLOGY_IMAGE_LARGE

# iCloud Shared Album provider. The share token in the pasted link is the only
# credential; no account or password is involved.
CONF_ICLOUD_URL = "icloud_url"
CONF_ICLOUD_TOKEN = "icloud_token"
CONF_ICLOUD_IMAGE_SIZE = "icloud_image_size"

# Which iCloud backend serves the album. Older share links
# (``www.icloud.com/sharedalbum/#TOKEN``) use the legacy "shared streams" web
# API; iOS 26/macOS 26 and newer links
# (``photos.icloud.com/shared/album/TOKEN``) use CloudKit Web Services. Both are
# public and need no account. Entries created before this option existed default
# to the legacy backend.
CONF_ICLOUD_BACKEND = "icloud_backend"
ICLOUD_BACKEND_SHAREDSTREAMS = "sharedstreams"
ICLOUD_BACKEND_CLOUDKIT = "cloudkit"
DEFAULT_ICLOUD_BACKEND = ICLOUD_BACKEND_SHAREDSTREAMS

# ``full`` picks the largest derivative Apple generated (best for a slideshow,
# usually ~2048px); ``preview`` picks the smallest (a thumbnail; fastest).
ICLOUD_IMAGE_FULL = "full"
ICLOUD_IMAGE_PREVIEW = "preview"
ICLOUD_IMAGE_SIZE_OPTIONS = [ICLOUD_IMAGE_FULL, ICLOUD_IMAGE_PREVIEW]
DEFAULT_ICLOUD_IMAGE_SIZE = ICLOUD_IMAGE_FULL


# PhotoPrism (direct API) provider.
CONF_PHOTOPRISM_URL = "photoprism_url"
CONF_PHOTOPRISM_AUTH_METHOD = "photoprism_auth_method"
CONF_PHOTOPRISM_TOKEN = "photoprism_token"
CONF_PHOTOPRISM_USERNAME = "photoprism_username"
CONF_PHOTOPRISM_PASSWORD = "photoprism_password"
CONF_PHOTOPRISM_SELECTION_TYPE = "photoprism_selection_type"
CONF_PHOTOPRISM_SELECTION_ID = "photoprism_selection_id"
CONF_PHOTOPRISM_IMAGE_SIZE = "photoprism_image_size"
CONF_PHOTOPRISM_FILTER = "photoprism_filter"

PHOTOPRISM_AUTH_APP_PASSWORD = "app_password"
PHOTOPRISM_AUTH_USER_PASSWORD = "user_password"

# PhotoPrism thumbnail sizes (from its Thumbnail Image API). ``preview`` is a
# good slideshow default; the larger sizes trade bandwidth for detail.
PHOTOPRISM_IMAGE_PREVIEW = "fit_1280"
PHOTOPRISM_IMAGE_FULLSIZE = "fit_1920"
PHOTOPRISM_IMAGE_ORIGINAL = "fit_2560"
PHOTOPRISM_IMAGE_SIZE_OPTIONS = [
    PHOTOPRISM_IMAGE_PREVIEW,
    PHOTOPRISM_IMAGE_FULLSIZE,
    PHOTOPRISM_IMAGE_ORIGINAL,
]
DEFAULT_PHOTOPRISM_IMAGE_SIZE = PHOTOPRISM_IMAGE_PREVIEW

# Composite: client-side union of albums + people + favorites (+ optional
# search query). PhotoPrism has no OR across filters, so each member is
# queried separately and merged. Selection id is a JSON object
# ``{"albums": [...], "people": [...], "favorites": bool}``; empty means all.
PHOTOPRISM_SELECTION_COMPOSITE = "composite"


# UGREEN NAS (UGOS Photos) provider. Talks to the undocumented UGOS Photos
# web API (see ``ugreen.py``); login is username + password, with the
# password RSA-encrypted before it ever leaves HA, same as the UGOS web app.
# TLS certificates are verified unless the user turns that off for a NAS with
# a self-signed certificate.
CONF_UGREEN_URL = "ugreen_url"
CONF_UGREEN_USERNAME = "ugreen_username"
CONF_UGREEN_PASSWORD = "ugreen_password"
CONF_UGREEN_VERIFY_SSL = "ugreen_verify_ssl"
# The album is stored by ``album_uuid`` + ``album_type`` (what the API needs),
# so renaming it in UGOS Photos does not break the slideshow. The name is kept
# for display only.
CONF_UGREEN_ALBUM_UUID = "ugreen_album_uuid"
CONF_UGREEN_ALBUM_TYPE = "ugreen_album_type"
CONF_UGREEN_ALBUM_NAME = "ugreen_album_name"


FILL_COVER = "cover"
FILL_CONTAIN = "contain"
FILL_BLUR = "blur"

# Video slides can use their own fill mode, or follow the photos'.
VIDEO_FILL_SAME = "same_as_photos"
VIDEO_FILL_OPTIONS = [VIDEO_FILL_SAME, FILL_BLUR, FILL_COVER, FILL_CONTAIN]

ORIENTATION_MISMATCH_PAIR = "pair"
ORIENTATION_MISMATCH_SINGLE = "single"
ORIENTATION_MISMATCH_AVOID = "avoid"

ORDER_RANDOM = "random"
ORDER_ALBUM = "album_order"
ORDER_NEWEST_TAKEN = "newest_taken"
ORDER_OLDEST_TAKEN = "oldest_taken"
ORDER_NEWEST_ADDED = "newest_added"
ORDER_OLDEST_ADDED = "oldest_added"

ORDER_OPTIONS = [
    ORDER_RANDOM,
    ORDER_ALBUM,
    ORDER_NEWEST_TAKEN,
    ORDER_OLDEST_TAKEN,
    ORDER_NEWEST_ADDED,
    ORDER_OLDEST_ADDED,
]

DATE_FILTER_OFF = "off"
DATE_FILTER_LAST_7 = "last_7_days"
DATE_FILTER_LAST_30 = "last_30_days"
DATE_FILTER_LAST_365 = "last_365_days"
DATE_FILTER_CUSTOM = "custom_days"
DEFAULT_CUSTOM_LOOKBACK_DAYS = 365
MAX_CUSTOM_LOOKBACK_DAYS = 36500
DATE_FILTER_THIS_MONTH = "this_month"
DATE_FILTER_THIS_YEAR = "this_year"
DATE_FILTER_ON_THIS_DAY = "on_this_day"

DATE_FILTER_OPTIONS = [
    DATE_FILTER_OFF,
    DATE_FILTER_LAST_7,
    DATE_FILTER_LAST_30,
    DATE_FILTER_LAST_365,
    DATE_FILTER_CUSTOM,
    DATE_FILTER_THIS_MONTH,
    DATE_FILTER_THIS_YEAR,
    DATE_FILTER_ON_THIS_DAY,
]
DEFAULT_DATE_FILTER = DATE_FILTER_OFF

# How the date filter treats photos that have no EXIF capture date.
#   use_uploaded_at - fall back to the upload date (keeps filters meaningful)
#   include         - keep undated photos (legacy behaviour for windows)
#   exclude         - drop undated photos entirely
MISSING_DATE_USE_UPLOADED = "use_uploaded_at"
MISSING_DATE_INCLUDE = "include"
MISSING_DATE_EXCLUDE = "exclude"

MISSING_DATE_OPTIONS = [
    MISSING_DATE_USE_UPLOADED,
    MISSING_DATE_INCLUDE,
    MISSING_DATE_EXCLUDE,
]
DEFAULT_MISSING_DATE_MODE = MISSING_DATE_USE_UPLOADED

DEFAULT_SLIDE_INTERVAL = 60
MAX_SLIDE_INTERVAL = 86400
DEFAULT_REFRESH_HOURS = 24
DEFAULT_FILL_MODE = FILL_BLUR
DEFAULT_VIDEO_FILL_MODE = VIDEO_FILL_SAME
# Brightness (%) of the blurred background in Blur fill mode.
DEFAULT_BLUR_BRIGHTNESS = 100
DEFAULT_ORIENTATION_MISMATCH_MODE = ORIENTATION_MISMATCH_PAIR
DEFAULT_ORDER_MODE = ORDER_RANDOM
DEFAULT_SHUFFLE_AGE_BIAS = 0
DEFAULT_ASPECT_RATIO = "16:9"
DEFAULT_PAIR_DIVIDER_PX = 8
DEFAULT_PAIR_DIVIDER_COLOR = "#FFFFFF"
# Minimum separation (as a percentage of album size) enforced between the
# current slide's index and a candidate orientation-mismatch pairing
# partner. Helps avoid nearby photos; does not detect photo sessions. Opt-in: 0
# (the default) keeps the original deterministic "nearest candidate first"
# search; a positive value switches to a shuffled search that excludes the
# cooldown zone around the current index.
DEFAULT_PAIR_MIN_GAP_PERCENT = 0
# How a paired slide's second photo is chosen. ``default`` keeps the search
# above; ``same_day_other_years`` first looks for a photo taken on the same
# calendar day in another year, falling back to the search above when there
# is none.
PAIR_PARTNER_DEFAULT = "default"
PAIR_PARTNER_SAME_DAY = "same_day_other_years"
PAIR_PARTNER_OPTIONS = [PAIR_PARTNER_DEFAULT, PAIR_PARTNER_SAME_DAY]
DEFAULT_PAIR_PARTNER = PAIR_PARTNER_DEFAULT
DEFAULT_RECURSIVE = True
# Per-album download cache. Multiple albums add up: 4 × 150 MB = 600 MB
# of just-in-case downloaded JPEGs. 75 MB caches roughly 10-20 photos
# at typical Google Photos resolutions, which is enough for the preload
# path. Users with one album and lots of RAM can bump this via the
# Image cache size number entity.
DEFAULT_IMAGE_CACHE_MB = 75
# Number of fully rendered slides retained on each side of the current frame.
# Previous/Next can swap these JPEGs immediately without downloading,
# composing, or encoding during the button press.
DEFAULT_NAVIGATION_BUFFER_SIZE = 2
# A video slide stays up for the clip's length, capped by this setting.
# Very short clips are held (and looped by the card) for the minimum so a
# one-second clip doesn't flash past.
DEFAULT_VIDEO_MAX_SECONDS = 60
MAX_VIDEO_MAX_SECONDS = 3600
MIN_VIDEO_HOLD_SECONDS = 5
# "Pause when not viewed": each visible card checks in every
# VIEWER_HEARTBEAT_SECONDS (the card hard-codes the same value); the
# slideshow holds once nothing has checked in for VIEWER_GRACE_SECONDS, so
# one or two missed check-ins or a page reload never pause it.
VIEWER_HEARTBEAT_SECONDS = 20
VIEWER_GRACE_SECONDS = 60
WS_VIEWER_HEARTBEAT = "album_slideshow/viewer_heartbeat"

MAX_RESOLUTION_OPTIONS = ["480p", "720p", "1080p", "1440p", "4K (2160p)", "original"]
DEFAULT_MAX_RESOLUTION = "1080p"
MAX_RESOLUTION_SHORT_EDGE: dict[str, int | None] = {
    "480p": 480,
    "720p": 720,
    "1080p": 1080,
    "1440p": 1440,
    "4K (2160p)": 2160,
    "original": None,
}

SERVICE_NEXT_SLIDE = "next_slide"
SERVICE_PREVIOUS_SLIDE = "previous_slide"
SERVICE_REFRESH_ALBUM = "refresh_album"
ATTR_ENTRY_ID = "entry_id"
