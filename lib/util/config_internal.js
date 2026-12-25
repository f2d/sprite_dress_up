
'use strict';

//* Config: internal, do not change *------------------------------------------

const	CONFIG_FILE_PATH = 'config.js'			//* <- declarations-only file to redefine any of the above variables
,	FETCH_TEST_FILE_PATH = 'index.png'		//* <- smallest local file to test loading from disk
,	LS_NAMESPACE = 'spriteDressUp'
,	LS_KEY_BIG_TEXT = LS_NAMESPACE + 'BigText'
,	LS_KEY_FIXED_TAB_WIDTH = LS_NAMESPACE + 'FixedTabWidth'

,	LANG_FALLBACK = 'en'
,	LANG_IN_DOCUMENT = document.documentElement.lang

,	LS = window.localStorage || localStorage
,	URL = window.URL || window.webkitURL || URL

,	RUNNING_FROM_DISK = isURLFromDisk('/')

,	CAN_USE_COMPRESSION = (
		typeof CompressionStream === 'function'
	&&	typeof DecompressionStream === 'function'
	)

,	CAN_USE_WASM = isWebAssemblySupported()

,	CAN_USE_WORKERS = (
		!RUNNING_FROM_DISK
	&&	typeof Worker === 'function'
	)

,	pendingJobs = new Set()

,	regLayerNameParamOrComment = new RegExp(
		'^'
	+		'([^/\\[(]*)'			//* <- [1] layer identity names, e.g. "name1, name2"
	+		'('				//* <- [2] block of logic for any of identity names
	+			'/'			//* <- virtual subfolder, e.g. "parent names [parent param] / child names [child param]"
	+		'|' +	'\\[([^\\]]*)(?:\\]|$)'	//* <- [3] options, e.g. "name1 [param] name2"
	+		'|' +	'\\([^)]*(?:\\)|$)'	//* <- throwaway text, e.g. "name1 (comment) name2"
	+		')'
	+		'(.*?)'				//* <- [4] remainder for next step
	+	'$'
	)

,	regLayerNameToSkip	= null			//* <- old: /^(skip)$/i
,	regSplitLayerNames	= /[\/,]+/g
,	regSplitParam		= /[\s\r\n]+/g		//* <- old: /[\s,_]+/g
,	regTrimParam		= getTrimReg('\\s\\r\\n,_')
,	regTrimParamRadius	= /^(px|at)+|(px|at)+$/ig
,	regEndsWithNumPx	= /^(?:(.*?)\W+)?(\d+)px$/i
,	regColorCode		= /^(?:(rgba?)\W*|(hex)\W*|(#))(\w.*?)$/i

,	regLayerNameParamType = {
		'skip'		: /^(skip)$/i
	,	'skip_render'	: /^(skip|no)-(render)$/i
	,	'check_order'	: /^(?:(?:check|top|bottom)\W+)*(down|up)$/i	//* <- switch for speed/complexity testing, not useful
	,	'none'		: /^(none)$/i
	,	'if_only'	: /^(if|in)$/i
	,	'not'		: /^(\!|not?)$/i
	,	'any'		: /^(\?|any|some)$/i

	,	'copypaste'	: /^(copy|paste(?:-(?:above|below))?)(?:\W(.*))?$/i
	,	'color_code'	: regColorCode

	,	'colors'	: /^(colou?r)s$/i
	,	'parts'		: /^(option|part|type)s$/i

	,	'paddings'	: /^(outline|pad[ding]*)$/i
	,	'radius'	: /^(.*?\d.*)px(?:\W(.*))?$/i
	// ,	'wireframe'	: /^(?:wire\W*)?(frame|fill)$/i

	,	'opacities'	: /^(?:(?:opacit[yies]*)\W*)?(\d[^%]*)%(\d*)$/i
	,	'zoom'		: /^(?:(?:zoom|scale|x)\W*)(\d[^%]*)%(\d*)$/i

	,	'side'		: /^(front|back|reverse(?:\W(.*))?)$/i
	,	'separate'	: /^((?:separate|split)\w*)(?:-((e)?\w*))?(?:\W(.*))?$/i

	,	'autocrop'	: /^(autocrop)(?:\W(.*))?$/i
	,	'collage'	: /^(collage)(?:\W(.*))?$/i
	,	'layout'	: /^(?:(inline|rows)|(newline|columns))$/i

	,	'batch'		: /^(?:(single|no-batch)|(batch|batched))?$/i
	,	'prefix'	: /^(?:(prefix|prefixed)|(unprefixed|no-prefix))?$/i
	,	'option'	: /^(?:(omitable|(?:omit|no)-single(?:-name)?)|(unomitable|(?:add-|)single(?:-name)?))$/i

	,	'naming_order'	: /^((?:file-?)(?:name|naming)(?:-order))(?:\W(.*))?$/i
	,	'multi_select'	: /^(optional|required|x(\d[\d+-]*))$/i
	,	'preselect'	: /^(preselect|initial|(last))$/i
	}

,	regLayerBlendModePass	= /^pass[-through]*$/i
,	regLayerBlendModeAlpha	= /^(source|destination|xor)(-\w+)?$/i
,	regLayerBlendModeClip	= /^(source|destination)-(atop)$/i
,	regLayerBlendModeMask	= /^(source|destination)-(in|out)$/i
,	regLayerTypeSingleTrim	= /s+$/i
,	regSanitizeLayerName	= /\([^\)]*\)|\[[^\]]*\]/g
,	regSanitizeLayerComment	= /[\(\)\[\]\{\}\<\>]+/g
,	regSanitizeFileName	= /[_\s\/\\:<>?*"]+/g
,	regHMS			= /(T\d+)-(\d+)-(\d+\D*)/
,	regMultiDot		= /\.\.+/g
,	regNumDots		= /[\d.]+/g
,	regNaNOrDot		= /[^\d.]+/g
,	regNaN			= /\D+/g
,	regNonWord		= /\W+/g	//* <- "\w" includes underscore "_"
,	regNonHex		= /[^0-9a-f]+/gi
,	regNonAlphaNum		= /[^0-9a-z]+/gi
,	regHasDigit		= /\d/
,	regSpace		= /\s+/g
,	regCommaSpace		= /\,+\s*/g
,	regTemplateVarName	= /\{(\w+)\}/g
,	regTrimBrackets		= getTrimReg('\\(\\)\\[\\]\\{\\}\\<\\>')
,	regTrimNaN		= getTrimReg('\\D')
,	regTrimNaNOrSign	= getTrimReg('^\\d\\.+-')
,	regTrimSpace		= getTrimReg('\\s')
,	regTrimSpaceOrComma	= getTrimReg('\\s,')
,	regTrimSpaceBeforeNewLine = /[^\S\r\n]*(\r\n|\r|\n)/g
,	regTrimTailBrTags	= /(\<br\/\>\s*)+$/gi

,	matchClassButton	= getCriteria('button')
,	matchClassExampleFile	= getCriteria('example-file', 'file')
,	matchClassExampleFiles	= getCriteria('example-file-type', 'example-files', 'files')
,	matchClassLoaded	= getCriteria('loaded')
,	matchClassLoadedFile	= getCriteria('loaded-file', 'file')
,	matchClassMenuBar	= getCriteria('menu-bar')
,	matchClassOption	= getCriteria('project-option', 'option')
,	matchClassSection	= getCriteria('section')
,	matchClassSub		= getCriteria('sub')

,	regJSONstringify = {
		'asFlatLine'	: /^(data)$/i
	,	'asFlatLines'	: /^(layers)$/i
	,	'skipByKey'	: /^(channels|parent|sourceData\w*)$/i
	,	'skipByKeyIfLong' : /^(imageData)$/i
	,	'showFromTree'	: /^(layers|name)$/i
	}

const	SPLIT_SEC = 60
,	MIN_CHANNEL_VALUE = 0
,	MAX_CHANNEL_VALUE = 255
,	MAX_BATCH_PRECOUNT = 9999

,	FLAG_FLIP_HORIZONTAL = 1
,	FLAG_FLIP_VERTICAL = 2

,	FLAG_EVENT_LISTENER_CAPTURE = {
		'capture' : true,
		'passive' : false,
	}

,	FLAG_EVENT_NO_DEFAULT = { 'preventDefault' : true }
,	FLAG_EVENT_STOP_IMMEDIATE = { 'stopImmediatePropagation' : true }
,	FLAG_EVENT_STOP_DEFAULT = {
		'preventDefault' : true,
		'stopImmediatePropagation' : true,
	}

,	FLAG_FILENAME_AS_KEY = { 'isForStorageKey' : true }
,	FLAG_FILENAME_TO_SAVE = {
		'checkSelectedValue' : true,
		'skipDefaultPercent' : true,
	}
,	FLAG_FILENAME_TO_SAVE_HTML = {
		'addColorsWithHTML' : true,
		...FLAG_FILENAME_TO_SAVE,
	}

,	FLAG_JOIN_TEXT_FILTER = { 'filter' : true }

,	FLAG_LAYER_PATH_TEXT = {
		'includeSelf' : true,
		'asText' : true,
	}

,	FLAG_PROJECT_SET_THUMBNAIL = { 'alsoSetThumbnail' : true }

,	FLAG_RENDER_LAYER_COPY = { 'isCopyNeeded' : true }
,	FLAG_RENDER_IGNORE_COLORS = { 'ignoreColors' : true }

,	FLAG_SAVE_ALL = { 'saveToFile' : true }
,	FLAG_SAVE_ZIP = { 'saveToZipFile' : true }
,	FLAG_SHOW_JOIN = { 'asOneJoinedImage' : true }
,	FLAG_SAVE_JOIN = {
		'saveToFile' : true,
		'asOneJoinedImage' : true,
	}

,	FLAG_TIME_LOG_FORMAT = { 'logFormat' : true }
,	FLAG_TIME_FILENAME_FORMAT = { 'fileNameFormat' : true }

,	DUMMY_EMPTY_ARRAY = Object.freeze( [] )		//* <- immutable, for skipping iteration on non-collectable results
,	DUMMY_NULL_ARRAY = Object.freeze( [null] )	//* <- immutable, for cross-product combinations
,	DUMMY_TEXT_ARRAY = Object.freeze( [''] )

,	DEFAULT_COLOR_VALUE_ARRAY = Object.freeze( [0,0,0, MAX_CHANNEL_VALUE] )
,	TRANSPARENT_COLOR_VALUE_ARRAY = Object.freeze( [0,0,0, MIN_CHANNEL_VALUE] )

,	DUMMY_OPTION_PARAMS = Object.freeze({
		'noOptionSwitches' : true,
		'skipInFileNames' : true,
		'preselect' : 'last',
	})

,	DUMMY_OPTIONAL_PARAMS = Object.freeze({
		'optional' : true,
		...DUMMY_OPTION_PARAMS,
	})

,	DUMMY_LAYER = Object.freeze({
		'name' : 'dummy',
		'names' : DUMMY_TEXT_ARRAY,
	})

,	LAYER_NAME_MASK_IMAGE = 'Mask image'
,	LAYER_NAME_MASKED_CONTENT = 'Masked content'
,	LAYER_NAME_CLIPPED_CONTENT = 'Clipped content'	//* <- wrapper for layers with blending modes
,	LAYER_NAME_CLIPPING_GROUP = 'Clipping group'

,	FALSY_STRINGS = [
		'0'
	,	'no'
	,	'none'
	,	'null'
	,	'false'
	,	'hidden'
	,	'disabled'
	,	'undefined'
	]

,	DRAG_ORDER_PREFIX = 'drag-order:\n'
,	BLOB_PREFIX = 'blob:'
,	DATA_PREFIX = 'data:'
,	TYPE_TEXT = 'text/plain'
,	TYPE_IMAGE_PNG = 'image/png'
,	TITLE_LINE_BREAK = ' \r\n'
,	DOUBLE_LINE_BREAK = ' \r\n\r\n'
,	WIP_TEXT_ROLL = '\\|/-'

,	TIME_PARTS_YMD = ['FullYear', 'Month', 'Date']
,	TIME_PARTS_HMS = ['Hours', 'Minutes', 'Seconds']

,	QUERY_SELECTOR = {
		'getElementsByClassName' : ['.', ''],
		'getElementsByTagName'   : ['', ''],
		'getElementsByName' : ['*[name="', '"]'],
		'getElementsByType' : ['*[type="', '"]'],
		'getElementsById'   : ['*[id="', '"]'],
	}

,	DEFAULT_MASK_FILL_COLOR = 'black'

,	ISOLATE_ALL = 'isolate'
,	ISOLATE_ALPHA = 'isolate-alpha'
,	ISOLATE_AUTO = 'auto'
,	ISOLATE_PASS = 'pass-through'

,	BLEND_MODE_NORMAL = 'source-over'
,	BLEND_MODE_CLIP = 'source-atop'
,	BLEND_MODE_MASK = 'destination-in'
,	BLEND_MODE_CUT = 'destination-out'
,	BLEND_MODE_INVERT = 'source-out'
,	BLEND_MODE_ADD = 'lighter'
,	BLEND_MODE_PASS = 'pass'
,	BLEND_MODE_FADE_IN = 'transition-in'
,	BLEND_MODE_FADE_OUT = 'transition-out'

,	BLEND_MODES_ALPHA_PREFIXES = ['source', 'destination', 'src', 'dst', 'xor']

//* Source: https://www.w3.org/TR/SVGCompositing/#comp-op-property

,	BLEND_MODES_IN_SVG = [
		'clear'
	,	'src'
	,	'dst'
	,	'src-over'
	,	'dst-over'
	,	'src-in'
	,	'dst-in'
	,	'src-out'
	,	'dst-out'
	,	'src-atop'
	,	'dst-atop'
	,	'xor'
	,	'plus'
	,	'multiply'
	,	'screen'
	,	'overlay'
	,	'darken'
	,	'lighten'
	,	'color-dodge'
	,	'color-burn'
	,	'hard-light'
	,	'soft-light'
	,	'difference'
	,	'exclusion'
	,	'inherit'
	]

,	BLEND_MODES_REMAP_TO_ORA = {
		[ BLEND_MODE_ADD ] : 'svg:plus'
	}

,	BLEND_MODES_REPLACE_TO_ORA = [
		['source', 'src']
	,	['destination', 'dst']
	,	[new RegExp('^(' + BLEND_MODES_IN_SVG.join('|') + ')$', 'i'), 'svg:$1']
	]

,	BLEND_MODES_REPLACE = [
		['src', 'source']
	,	['dst', 'destination']
	,	['liner', 'linear']
	,	[/^.*:/g]		//* <- remove any "prefix:"
	,	[/[\s\/_-]+/g, '-']	//* <- normalize word separators to use only dashes
	,	[/^subs?tr[au]ct$/, 'subtract']
	,	[regLayerBlendModePass, BLEND_MODE_PASS]
	]

,	BLEND_MODES_REMAP = {
		'normal'	: BLEND_MODE_NORMAL
	,	'add'		: BLEND_MODE_ADD
	,	'plus'		: BLEND_MODE_ADD
	,	'linear-dodge'	: BLEND_MODE_ADD

//* From SAI2, remap according to PSD.js:

	,	'burn'		: 'color-burn'
	,	'burn-dodge'	: 'vivid-light'
	,	'darken-color'	: 'darker-color'
	,	'dodge'		: 'color-dodge'
	,	'exclude'	: 'exclusion'
	,	'lighten-color'	: 'lighter-color'
	,	'shade'		: 'linear-burn'
	,	'shade-shine'	: 'linear-light'
	,	'shine'		: BLEND_MODE_ADD
	}

,	BLEND_MODES_WITH_TS_VERSION = [
		BLEND_MODE_ADD
	,	'color-burn'
	,	'color-dodge'
	,	'difference'
	,	'hard-mix'
	,	'linear-burn'
	,	'linear-dodge'
	,	'linear-light'
	,	'vivid-light'
	]

//* Source: https://github.com/Braunbart/PSDLIB.js

,	PSD_COLOR_MODES = [
		'Bitmap'
	,	'Grayscale'
	,	'Indexed'
	,	'RGB'
	,	'CMYK'
	,	'HSL'
	,	'HSB'
	,	'Multichannel'
	,	'Duotone'
	,	'Lab'
	]

,	OPEN_CLOSE = ['open', 'close']

,	COLOR_LIST_NAMES = ['background']
,	PARAM_KEYWORDS_AUTOCROP = ['transparent', 'topleft', 'topright', 'bottomleft', 'bottomright']
,	PARAM_KEYWORDS_COLLAGE_ALIGN = ['topleft', 'topright', 'bottomleft', 'bottomright', 'top', 'bottom', 'left', 'right']
,	PARAM_KEYWORDS_COLLAGE_PAD = ['border', 'padding']
,	PARAM_KEYWORDS_PADDING_METHODS = ['max', 'min']
,	PARAM_KEYWORDS_SET_VALUE_TO_NAME = ['preselect']
,	PARAM_KEYWORDS_SET_VALUE_TO_TRUE = ['last', 'optional', 'required', 'no_prefix']
,	PARAM_KEYWORDS_SHORTCUT_FOR_ALL = ['all', 'etc']
,	PARAM_KEYWORDS_PASTE = ['paste', 'paste-above', 'paste-below']
,	PARAM_OPTIONS_FOR_EACH_NAME = ['opacities', 'paddings']
,	PARAM_OPTIONS_GLOBAL = ['autocrop', 'collage', 'separate', 'side', 'zoom']
,	PARAM_OPTIONS_LOCAL = ['parts', 'colors', 'paddings', 'opacities']
,	VIEW_SIDES = ['front', 'back']

,	SEPARATE_NAMING_TYPES = ['equal', 'numbered']
,	SEPARATE_PARAM_NAMES_DEFAULT = ['separate', 'split']
,	SEPARATE_GROUP_NAME_DEFAULT = ''

,	NAME_PARTS_SEPARATOR = ''
,	NAME_PARTS_COLORED_CLASSES = ['selected-parts', 'list-name', 'option-name']
,	NAME_PARTS_PERCENTAGES = ['zoom', 'opacities']
,	NAME_PARTS_FOLDERS = ['parts', 'colors']
,	NAME_PARTS_ORDER = ['separate', 'side', 'parts', 'colors', 'paddings', 'opacities', 'zoom', 'autocrop']
,	NAME_PARTS_ORDER_PARAMS = [
		'given',
		'given-lists',
		'given-options',
		'given-sections',
		'given-types',
		'sort',
		'sort-lists',
		'sort-options',
		'sort-sections',
		'sort-types',
		...NAME_PARTS_ORDER
	]

,	PARAM_OPTIONS_ADD_BY_DEFAULT = {
		'collage'  : ['no-batch', 'last', 'optional', 'collage']
	,	'autocrop' : ['no-batch', 'last', 'optional', 'autocrop']
	}

,	SWITCH_LABEL_BY_CLASS = {
		'batch-batched'  : '[\u2E2C]'
	,	'batch-single'   : '[\u2E30]'
	,	'layout-inline'  : '[\u22EF]'
	,	'layout-newline' : '[\u22EE]'
	,	'option-omitable'   : '[\u2212]'
	,	'option-unomitable' : '[+]'
	,	'prefix-prefixed'   : '[=]'
	,	'prefix-unprefixed' : '[o]'
	}

,	SWITCH_CLASS_BY_INDEX = ['unchecked', 'checked']
,	SWITCH_NAMES_BY_TYPE = {
		'batch'  : ['single', 'batched']
	,	'layout' : ['inline', 'newline']
	,	'prefix' : ['prefixed', 'unprefixed']
	,	'option' : ['omitable', 'unomitable']
	}

,	SWITCH_NAMES_DEFAULT = {
		'batch'  : 'batched'
	,	'layout' : 'inline'
	,	'prefix' : 'prefixed'
	,	'option' : 'omitable'
	}

,	PROJECT_OPTION_GROUPS = [
		{
			'header' : 'option_header_collage',
			'select' : {
				'collage' : {
					'align' : 'option_collage_align',
					'background' : 'option_collage_background',
					'border' : 'option_collage_border',
					'padding' : 'option_collage_padding',
				},
			},
		},
		{
			'header' : 'option_header_separate',
			'select' : {
				'separate' : {
					'naming' : 'option_separate_naming',
					'group' : 'option_separate_group',
					'separate' : 'option_separate_part',
				},
			},
		},
		{
			'header' : 'option_header_view',
			'select' : {
				'autocrop' : 'option_autocrop',
				'zoom' : 'option_zoom',
				'side' : 'option_side',
			},
		},
		{
			'parts' : 'option_header_parts',
			'opacities' : 'option_header_opacities',
			'paddings' : 'option_header_paddings',
			'colors' : 'option_header_colors',
		},
	]

,	EXAMPLE_CONTROLS = [
		{
			'download_all' : 'download_all',
			'load_all' : 'open_example_all',
		},
		{
			'stop' : 'stop',
		},
	]

,	PROJECT_FILE_CONTROLS = [
		'show_project_details',
	]

,	PROJECT_VIEW_CONTROLS = [
		{
			'header' : 'original_view_header',
			'buttons' : {
				'show_original_png' : '',
				'save_original_png' : '',
				// 'save_original_qoi' : '',
				'save_original_ora' : '',
				'save_original_ora_all_layers' : '',
				'save_original_ora_used_layers' : '',
			},
		},
		{
			'header' : 'current_view_header',
			'buttons' : {
				'show_png' : '',
				'save_png' : '',
				'save_qoi' : '',
				'save_ora' : '',
				'save_ora_all_layers' : '',
				'save_ora_used_layers' : '',
			},
		},
		{
			'header' : 'batch_view_header',
			'buttons' : {
				'batch' : {
					'show_all_png' : 'show_png_batch',
					'save_all_png' : 'save_png_batch',
					'save_zip_png' : 'save_png_batch_zip',
					'save_zip_qoi' : 'save_qoi_batch_zip',
				},
				'collage' : {
					'show_join_png' : 'show_png_collage',
					'save_join_png' : 'save_png_collage',
					'save_join_qoi' : 'save_qoi_collage',
					'stop' : 'stop',
				},
				// 'stop' : 'stop',
			},
		},
	]

,	PROJECT_HIDDEN_CONTROLS = [
		{
			'header' : 'reset_header',
			'buttons' : {
				'options_init' : {
					'reset_options_to_init' : '',
					'reset_options_to_empty' : '',
				},
				'options' : {
					'reset_options_to_top' : '',
					'reset_options_to_bottom' : '',
				},
				'batching' : {
					'reset_switch_batch_to_batched' : '',
					'reset_switch_batch_to_single' : '',
				},
				'batching_layout' : {
					'reset_switch_layout_to_inline' : '',
					'reset_switch_layout_to_newline' : '',
				},
				'naming_omit' : {
					'reset_switch_option_to_unomitable' : '',
					'reset_switch_option_to_omitable' : '',
				},
				'naming_prefix' : {
					'reset_switch_prefix_to_prefixed' : '',
					'reset_switch_prefix_to_unprefixed' : '',
				},
			},
		},
	]

,	PROJECT_SAVE_ALL_BUTTON_NAMES = Object.keys(
		PROJECT_VIEW_CONTROLS.find(
			(v) => v.buttons.batch
		).buttons.batch
	)

,	PROJECT_NAMING_BUTTON_NAMES = FILE_NAMING_SUMMARY_HEADER ? [
		'saved_file_naming_sort',
		'saved_file_naming_reset_to_default',
		'saved_file_naming_reset_to_initial',
	] : [
		'saved_file_naming_change',
		'saved_file_naming_sort',
		'saved_file_naming_reset_to_default',
		'saved_file_naming_reset_to_initial',
		'saved_file_naming_close',
	]

,	PROJECT_NAMING_EVENT_HANDLERS = {
		'dragstart' : onPanelDragStart,
		'dragenter' : onPanelDragMove,
		'drop'      : onPanelDragMove,
	}

,	PROJECT_CONTROL_TAGNAMES = [
		'button',
		'select',
		'input',
	]

,	IMAGE_FIT_CLASSES = [
		'size-fit',
		'size-full',
	]

,	IMAGE_GEOMETRY_KEYS = [
		['top', 'y'],
		['left', 'x'],
		['width', 'w'],
		['height', 'h'],
	]

,	VIRTUAL_FOLDER_TAKEOVER_PROPERTIES = {
		'blendMode' : BLEND_MODE_NORMAL,
		'isBlendModeTS' : false,
		'isClipped' : false,
		'clippingLayer' : null,
	}

,	IMAGE_DATA_KEYS_TO_LOAD = [
		'toImage',
		'loadImage',
		'imgData',
		'maskData',
		'pixelData',
	]

,	CLEANUP_PROJECT_LAYERS_RECURSIVE_KEYS = ['layers']

,	CLEANUP_PROJECT_LAYERS_MERGED_CACHE_KEYS = [
		'mergedImage',
		'mergedImageToRecolor',
	]

,	CLEANUP_PROJECT_AFTER_LOAD_KEYS = [
		'loading',
		// 'loadImage',		//* <- keep for lazy-loading
		'toPng',
	]

,	CLEANUP_PROJECT_IF_NOT_TESTING_KEYS = [
		// 'blendModeOriginal',	//* <- keep for saving
		'blendModeOriginalAlpha',
		'blendModeOriginalColor',
		// 'nameOriginal',	//* <- keep for saving
		// 'sourceDataFile',	//* <- keep for saving
		'sourceDataNode',
		'sourceData',
		'pixelData',
		'maskData',
		// 'imgData',		//* <- keep for lazy-loading
		...CLEANUP_PROJECT_AFTER_LOAD_KEYS
	]

,	SAVE_PROJECT_FILE_TYPES = ['ora']
,	SAVE_IMAGE_FILE_TYPES = ['png', 'qoi']

//* Config: internal, included scripts and loaders of project files *----------

const	LIB_ROOT_DIR = 'lib/'
,	LIB_FORMATS_DIR = LIB_ROOT_DIR + 'formats/'
,	LIB_LANG_DIR = LIB_ROOT_DIR + 'localization/'
,	LIB_UTIL_DIR = LIB_ROOT_DIR + 'util/'

,	ZIP_LIB_VERSION = (CAN_USE_COMPRESSION ? 2 : 1)

,	ZIP_FORMAT_DIR = LIB_FORMATS_DIR + 'zip/zip_js/' + (
		ZIP_LIB_VERSION > 1
		? '2026-12-20_version_2.28.0/'
		:
		ZIP_LIB_VERSION > 0
		? '2017-09-24_version/'
		: '2013-08-20_version_from_ora_js/'
	)

,	ZLIB_ASM_DIR   = LIB_FORMATS_DIR + 'zlib/zlib-asm/v0.2.2/'	//* <- last version supported by old zip.js, ~ x2 faster than default
,	ZLIB_PAKO_DIR  = LIB_FORMATS_DIR + 'zlib/pako/v3.0.3/'		//* <- good and fast enough for everything
	;

//* External variable names, do not change *-----------------------------------

var	PSD
,	UPNG
,	UZIP
,	agPsd
,	ora
,	pako
,	zip
,	zlib
	;

//* To be figured on the go *--------------------------------------------------

var	LANG

,	AG_PSD_FILE_READING_OPTIONS

,	FILE_TYPE_LIBS
,	FILE_TYPE_LOADERS

,	DEFAULT_COLLAGE
,	PRELOAD_LAYER_IMAGES
,	USE_ES5_JS
,	USE_WORKERS_IF_CAN

,	CompositionModule
,	compositionFunctionNames

,	canvasForTest
,	ctxForTest
,	draggedElement
,	thumbnailPlaceholder
,	isStopRequested
,	isBatchWIP

,	lastTimeProjectTabSelectedByUser = 0

,	functionNameByBlendMode = {}
,	rgbaCacheByColorName = {}
	;

//* Config: internal, wrapped to be called after reading external config *-----

function initLibParams() {

	USE_WORKERS_IF_CAN = (USE_WORKERS && CAN_USE_WORKERS);

const	zlibCodecPNG = [PNG_USE_UZIP ? 'UZIP.js' : 'pako'];
const	zlibCodecZIP = [ZIP_USE_ASM ? 'zlib-asm' : 'pako'];

const	zipAllInOneFileName = (
		ZIP_LIB_VERSION !== 1
		? null
		: 'worker_bundle/z-worker+' + (
			!ZIP_USE_CODECS
			? 'deflate+inflate'
			: ZIP_USE_ASM
			? 'zlib-asm'
			: USE_ES5_JS
			? 'pako.es5'
			: 'pako'
		) + '.js'
	);

const	zipZlibCodecWrapper = (
		ZIP_LIB_VERSION !== 1
		? null
		: 'codecs-' + (
			ZIP_USE_ASM
			? 'zlib-asm'
			: 'pako'
		) + '.js'
	);

	FILE_TYPE_LIBS = {
		'zlib-asm' : {

//* Source: https://github.com/ukyo/zlib-asm

			'varName' : 'zlib'
		,	'dir' : ZLIB_ASM_DIR
		,	'files' : ['zlib.js']
		},

		'pako' : {

//* Source: https://github.com/nodeca/pako
//* Builds: https://unpkg.com/pako@latest/
//* Bundle: https://unpkg.com/pako@3.0.3/dist/browser/pako.umd.min.js

			'varName' : 'pako'
		,	'dir' : ZLIB_PAKO_DIR
		,	'files' : ['pako.umd.min.js']
		},

		'UZIP.js' : {

//* Source: https://github.com/photopea/UZIP.js

			'varName' : 'UZIP'
		,	'dir' : LIB_FORMATS_DIR + 'zlib/UZIP/'
		,	'files' : ['UZIP' + (USE_MINIFIED_JS ? '.min' : '') + '.js']
		,	'depends' : ['pako']
		},

		'UPNG.js' : {

//* Source: https://github.com/photopea/UPNG.js

			'varName' : 'UPNG'
		,	'dir' : LIB_FORMATS_DIR + 'png/UPNG/'
		,	'files' : ['UPNG' + (USE_MINIFIED_JS ? '.min' : '') + '.js']
		,	'depends' : zlibCodecPNG
		},

		'QOI.js' : {

//* Source: https://github.com/pfusik/qoi-ci
//* Note: swapped RGB channels order to match JS ImageData.

			'varName' : 'QOIEncoder'
		,	'dir' : LIB_FORMATS_DIR + 'qoi/qoi-ci/'
		,	'files' : ['qoi-ci-1.1.1-mod-rgba-order.js']
		},

		'zip.js' : {

//* Source: https://github.com/gildas-lormeau/zip.js

			'varName' : 'zip'
		,	'dir' : ZIP_FORMAT_DIR
		,	'files' : (ZIP_LIB_VERSION < 1 ? [
				'zip.js',
				'zip-fs.js',
				'deflate.js',
				'inflate.js',
			] : ZIP_LIB_VERSION > 1 ? [
				'zip-fs'
			+	(CAN_USE_WASM ? '' : '-native')
			+	(USE_MINIFIED_JS ? '.min' : '')
			+	'.js',
			] : [
				'zip.js',
				'zip-fs.js',
				(
					USE_WORKERS_IF_CAN
					? DUMMY_EMPTY_ARRAY
					:

//* CORS workaround: when not using Workers, include scripts here.
//* Source: https://github.com/gildas-lormeau/zip.js/issues/169#issuecomment-312110395

					ZIP_USE_ONE_FILE_WORKER
				&&	zipAllInOneFileName
					? zipAllInOneFileName
					:
					ZIP_USE_CODECS
				&&	zipZlibCodecWrapper
					? zipZlibCodecWrapper
					: [
						'deflate.js',
						'inflate.js',
					]
				)
			])
		,	'depends' : (
				ZIP_LIB_VERSION === 1
			&&	ZIP_USE_CODECS
			&&	!USE_WORKERS_IF_CAN
			&&	!ZIP_USE_ONE_FILE_WORKER
				? zlibCodecZIP
				: DUMMY_EMPTY_ARRAY
			)
		,	'onload' : (lib) => {
				if (CAN_USE_WASM && ZIP_LIB_VERSION >= 2) {
					zip.wasmURI = ZIP_FORMAT_DIR + 'zip-module.wasm';
				}

				if (zip.useWebWorkers = USE_WORKERS_IF_CAN) {

					if (ZIP_LIB_VERSION < 1) {
						zip.workerScriptsPath = dir;
					} else
					if (ZIP_LIB_VERSION > 1) {
						zip.workerURI = ZIP_FORMAT_DIR + 'zip-web-worker' + (CAN_USE_WASM ? '' : '-native') + '.js';
					} else {
					const	zipWorkerScripts = (
							ZIP_USE_ONE_FILE_WORKER
							? [
								ZIP_FORMAT_DIR + zipAllInOneFileName
							]
							: ZIP_USE_CODECS
							? [
								ZIP_FORMAT_DIR + 'z-worker.js',
								ZIP_FORMAT_DIR + zipZlibCodecWrapper,
								...zlibCodecZIP.map(
									(libName) => FILE_TYPE_LIBS[libName].files.map(
										(fileName) => FILE_TYPE_LIBS[libName].dir + fileName
									)
								)
							]
							: null
						);
//* Notes:
//*	Either zip.workerScripts or zip.workerScriptsPath may be set, not both.
//*	Scripts in the array are executed in order, and the first one should be z-worker.js, which is used to start the worker.
//* Source: http://gildas-lormeau.github.io/zip.js/core-api.html#alternative-codecs

						if (zipWorkerScripts) {
							zip.workerScripts = {
								'deflater' : zipWorkerScripts,
								'inflater' : zipWorkerScripts,
							};
						} else {
							zip.workerScriptsPath = dir;
						}
					}
				}
			}
		},

		'ora.js' : {

//* Source: https://github.com/zsgalusz/ora.js

//* No support for ORA in CSP, SAI, etc.
//* Not enough supported features in Krita, etc.

//* Way: draw in SAI2 → export PSD → import PSD in Krita (loses clipping groups) → export ORA (loses opacity masks)
//* Wish: draw in SAI2 → export ORA (all layers rasterized + all blending properties and modes included as attributes or wrapper subfolders)

			'varName' : 'ora'
		,	'dir' : LIB_FORMATS_DIR + 'ora/ora_js/'
		,	'files' : ['ora.js']
		,	'depends' : ['zip.js']
		,	'onload' : (lib) => {
				ora.preloadImages = false;
				ora.zipCompressImageFiles = true;
				ora.zipExportBlobHasTypeArg = (ZIP_LIB_VERSION < 1);
				ora.enableWorkers = USE_WORKERS_IF_CAN;
				ora.scriptsPath = lib.dir;
			}
		},

		'ora-blending.js' : {

//* Source: https://github.com/zsgalusz/ora.js

			'varName' : 'blending'
		,	'dir' : LIB_FORMATS_DIR + 'ora/ora_js/'
		,	'files' : ['ora-blending.js']
		},

		'ag-psd' : {

//* Source: https://github.com/Agamnentzar/ag-psd
//* Builds: https://www.jsdelivr.com/package/npm/ag-psd?version=34.2.8
//* Bundle: https://cdn.jsdelivr.net/npm/ag-psd@34.2.8/dist/bundle.js

			'varName' : 'agPsd'
		,	'dir' : LIB_FORMATS_DIR + 'psd/ag-psd/'
		,	'files' : ['ag-psd-34.2.8-dist-bundle.js']	//* <- also works with PSB files
		},

		'psd.js' : {

//* Source: https://github.com/meltingice/psd.js
//* Builds: https://www.jsdelivr.com/package/npm/psd.js?version=3.9.2
//* Bundle: https://cdn.jsdelivr.net/npm/psd.js@3.9.2/dist/index.js

		// ,	'dir' : LIB_FORMATS_DIR + 'psd/psd_js/'
		// ,	'files' : ['psd.js-3.9.2-dist.js']		//* <- does not work here

//* Source: https://github.com/meltingice/psd.js/issues/154#issuecomment-446279652
//* Based on https://github.com/layervault/psd.rb

			'dir' : LIB_FORMATS_DIR + 'psd/psd_js/psd.js_build_by_rtf-const_2018-12-11/'	//* <- works with bigger files?
		,	'files' : ['psd.js']
		,	'onload' : () => isFunction(PSD) || isFunction(require) && isFunction(PSD = require('psd'))
		},

		'psd.browser.js' : {

//* Source: https://github.com/imcuttle/psd.js/tree/release
//* Fork of https://github.com/meltingice/psd.js

			'varName' : 'PSD'
		,	'dir' : LIB_FORMATS_DIR + 'psd/psd_js/psd.js_fork_by_imcuttle_2018-09-19/'	//* <- works here
		,	'files' : ['psd.browser.js']
		},
	};

	AG_PSD_FILE_READING_OPTIONS = {
		// skipThumbnail          : !TAB_THUMBNAIL_PRELOAD,
		// skipCompositeImageData : !TAB_THUMBNAIL_PRELOAD,
		// skipLayerImageData     : !LAYER_IMAGES_PRELOAD_ALL,
		useImageData    : true, // !!LAYER_IMAGES_FROM_BITMAP,	//* <- "imageData" field instead of "canvas"
		useRawThumbnail : true, // !!LAYER_IMAGES_FROM_BITMAP,	//* <- "thumbnailRaw" field instead of "thumbnail"
		logMissingFeatures : !!TESTING,
		logDevFeatures : (TESTING > 9),
	};

const	psbAndPsdMimeTypes = getJoinedCrossProductTextSet(
		[
			[
				'image'
			,	'application'
			], [
				'psb'
			,	'psd'
			,	'photoshop'
			,	'x-photoshop'
			,	'vnd.adobe.photoshop'
			]
		]
	,	'/'
	);

	FILE_TYPE_LOADERS = [
		{
			'dropFileExts' : ['ora', 'zip']
		,	'inputFileMimeTypes' : [
				'image/openraster',
				'application/zip',
			]
		,	'handlerFuncs' : [
				loadORA,
			]
		},
		{
			'dropFileExts' : ['psd', 'psb']
		,	'inputFileMimeTypes' : psbAndPsdMimeTypes
		,	'handlerFuncs' : [
				loadAgPSD,
			]
		},
		{
			'dropFileExts' : ['psd']
		,	'inputFileMimeTypes' : psbAndPsdMimeTypes.filter((text) => !text.includes('psb'))
		,	'handlerFuncs' : [
				loadPSD,
				loadPSDBrowser,
			]
		},
	];
}
