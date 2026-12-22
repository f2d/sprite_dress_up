
'use strict';

//* Config: defaults, do not change here, redefine in external config file *---

var	exampleRootDir = ''
,	exampleProjectFiles = []

,	DEFAULT_ALPHA_MASK_PADDING = 1
,	DEFAULT_ALPHA_MASK_THRESHOLD = 16
,	DEFAULT_AUTOCROP = 'top-left/transparent'
,	DEFAULT_COLLAGE_ALIGN = 'top-left'
,	DEFAULT_COLLAGE_COLORS = [
		'Transparent'
	,	'White'
	,	'Gray'
	,	'Black'
	,	'MidnightBlue'
	,	'Teal'
	,	'SteelBlue'
	,	'LightSlateGray'
	,	'DeepSkyBlue'
	,	'LightBlue'
	,	'LightGreen'
	,	'LightYellow'
	,	'Magenta'
	]
,	DEFAULT_COLLAGE_PADDING = 0		//* <- add variant to both inside and outside
,	DEFAULT_COLLAGE_PADDING_INSIDE = 2
,	DEFAULT_COLLAGE_PADDING_OUTSIDE = 1

,	PAUSE_WORK_DURATION = 20
,	PAUSE_WORK_INTERVAL = 200

,	ORA_EXPORT_THUMBNAIL_SIZE = 256
,	PREVIEW_SIZE = 80
,	THUMBNAIL_SIZE = 20
,	ZOOM_STEP_MAX_FACTOR = 2

//* If set to 0, use common setting from above:

,	TAB_PREVIEW_SIZE = 0
,	TAB_THUMBNAIL_SIZE = 0
,	TAB_ZOOM_STEP_MAX_FACTOR = 0	//* <- scaling in one step is blocky, stepping by factor of 2 is blurry, 4 may be okay for 20px and less.

//* Any truthy/falsy value should work:

,	ADD_BATCH_COUNT_ON_BUTTON	= false	//* <- if not, add separate text element.
,	ADD_BATCH_COUNT_ON_NEW_LINE	= false
,	ADD_PAUSE_AT_INTERVALS		= true	//* <- let UI update when loading files, rendering images, counting batch combinations, etc.
,	ADD_PAUSE_BEFORE_EACH_FOLDER	= false	//* <- can take ~1-5x longer than pause at intervals, but UI response is not very good.
,	ADD_PAUSE_BEFORE_EACH_LAYER	= false	//* <- can take ~1.5-2x longer than pause at folders, but UI response does not improve much.
,	ADD_WIP_TEXT_ROLL		= false	//* <- rotating stick symbol, does not look good in tabs
,	ASK_BEFORE_EXIT_IF_OPENED_FILES	= true	//* <- this is annoying and would not be needed if big files could load fast.
,	CACHE_UNALTERABLE_FOLDERS_MERGED	= true	//* <- not much opportunity if almost everything is recolored or passthrough.
,	CACHE_UNALTERABLE_IMAGES_TRIMMED	= false	//* <- use less memory for kept bitmap, but more CPU for trimming; untrimmed images are compressed fast by canvas API when stored as PNG, but need more memory for empty areas when uncompressed for drawing.
,	CLEAR_CANVAS_FOR_GC		= true
,	DEDUPLICATE_LOADED_IMAGES	= false
,	DOWNSCALE_BY_MAX_FACTOR_FIRST	= true	//* <- other way (starting with partial factor) is not better, probably worse.
,	EXAMPLE_NOTICE			= false	//* <- show the warning near the list of files.
,	FILE_NAME_ADD_PARAM_KEY		= true
,	FILE_NAME_OMIT_SINGLE_OPTIONS	= true
,	FILE_NAMING_SUMMARY_HEADER	= true
,	LAYER_IMAGES_FROM_BITMAP	= true
,	LAYER_IMAGES_PRELOAD_ALL	= false
,	LAYER_IMAGES_PRELOAD_USED	= false
,	LOCALIZED_CASE_BY_CROSS_COUNT	= false	//* <- determine word case by product of all numbers in args; if not, then by the last number.
,	LOG_ACTIONS			= false
,	LOG_GROUPING			= false	//* <- becomes a mess with concurrent operations.
,	LOG_TIMERS			= false
,	PNG_OPTIMIZE_ALL		= false
,	PNG_OPTIMIZE_COLOR_FILL		= true	//* <- convert into 3/4-byte RGB(A) array on load, compress with UPNG on save.
,	PNG_OPTIMIZE_UNCOMPRESSED	= true	//* <- saved by Krita, relying only on ORA file ZIP compression instead; but in JS it's slow to unzip and bloats RAM storage; on the other hand, ORA files with recompressed PNGs may get bigger.
,	PNG_USE_UPNG			= true	//* <- otherwise - canvas, which depends on browser implementation
,	PNG_USE_UZIP			= false	//* <- otherwise - pako, which is good for all uses
,	READ_FILE_CONTENT_TO_GET_TYPE	= false	//* <- this relies on the browser or the OS to magically determine file type.
,	REQUIRE_NON_EMPTY_SELECTION	= false	//* <- buggy
,	SAVE_ADDITIONAL_LAYER_NAMES	= true	//* <- verbose names for mask image layers, wrapper folders, etc. to store PSD features into ORA.
,	SAVE_COLOR_AS_ONE_PIXEL_IMAGE	= false	//* <- and stretch by non-standard layer attributes; anyway, color fill is super-compressible in PNG even at full image size.
,	SAVE_OPACITY_ROUNDED		= false
,	SAVE_ORA_CUSTOM_PROPERTIES	= false
,	SAVE_WITH_SELECTED_PRERENDER	= true	//* <- reuse dress-up image, because ora.js rendering is currently very basic.
,	SORT_OPTION_LIST_NAMES		= true
,	SORT_OPTION_SECTION_NAMES	= false
,	START_WITH_BIG_TEXT		= false
,	START_WITH_FIXED_TAB_WIDTH	= true
,	START_WITH_OPEN_FIRST_MENU_TAB	= true
,	TAB_STATUS_TEXT			= true
,	TAB_THUMBNAIL_PRELOAD		= true	//* <- get merged prerendered image from the file before looking at layer tree.
,	TAB_THUMBNAIL_TRIMMED		= false	//* <- more content may become visible, but will take more time and shift image alignment.
,	TAB_THUMBNAIL_ZOOM		= true
,	TAB_THUMBNAIL_ZOOM_TRIMMED	= false
,	TAB_WIDTH_ONLY_GROW		= true	//* <- prevent tabs from shrinking and jumping between rows.
,	TESTING				= false	//* <- dump more info into the console; several levels are possible.
,	TESTING_PNG			= false	//* <- dump a PNG onto the page after converting from pixel data.
,	TESTING_QOI			= false	//* <- compare encode to decode and average timings of repeated runs of various methods.
,	TESTING_RENDER			= false	//* <- dump a PNG onto the page after each rendering operation.
,	TESTING_RENDER_CACHE		= false	//* <- dump a PNG onto the page after each cached crop or merge.
,	USE_CRITERIA_ARRAY		= true
,	USE_MINIFIED_JS			= false	//* <- not automatic checks, added manually where possible.
,	USE_WORKERS			= true	//* <- not possible when page is opened from disk
,	VERIFY_PARAM_COLOR_VS_LAYER_CONTENT	= false
,	ZERO_PERCENT_EQUALS_EMPTY		= false
,	ZIP_SKIP_DUPLICATE_FILENAMES	= true
,	ZIP_USE_ASM			= false	//* <- otherwise - pako, which is good for all uses
,	ZIP_USE_CODECS			= true	//* <- asm or pako instead of zip.js own.
,	ZIP_USE_ONE_FILE_WORKER		= false	//* <- concatenated bundle, which is not included in distribution by default.

//* Array/Map/Set/Object containers all work fine.
//* Set is the fastest in this case, tested in Firefox 56, Basilisk 2021.03.17 (Firefox 56-based) and Vivaldi 3.7.2218.55 (latest Chrome-based).
//* Map is 2nd fastest, but almost the same as Array/Object.

,	PROJECT_BLOBS_CONTAINER_TYPE = Set
	;
