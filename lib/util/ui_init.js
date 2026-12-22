
'use strict';

//* Runtime: prepare UI *------------------------------------------------------

async function initUI() {
const	LOG_TIMERS_PRECONFIG = LOG_TIMERS || RUNNING_FROM_DISK;
const	logLabelWrap = 'Init';
let	logLabel;

	if (LOG_TIMERS_PRECONFIG) console.time(logLabelWrap);
	if (LOG_GROUPING) console.group(logLabelWrap);

	document.body.classList.remove('stub');
	document.body.classList.add('loading');

	for (const langName of [
		LANG_IN_DOCUMENT,
		LANG_FALLBACK,
	]) {
		if (LOG_TIMERS_PRECONFIG) console.time(logLabel = `Init localization "${ langName }"`);

	let	langLoaded = await loadLibPromise(`${ LIB_LANG_DIR }localization.${ langName }.js`);

		if (LOG_TIMERS_PRECONFIG) console.timeEnd(logLabel);

		if (langLoaded) {
			LANG = langName;

			break;
		}
	}

	if (!LANG) {
		return;
	}

	document.body.innerHTML = getLocalizedHTML('loading');

//* Remember config defaults:

const	configVarDefaults = {};
const	configVarNames = [
		'DEFAULT_ALPHA_MASK_PADDING',
		'DEFAULT_ALPHA_MASK_THRESHOLD',
		'DEFAULT_AUTOCROP',
		'DEFAULT_COLLAGE_ALIGN',
		'DEFAULT_COLLAGE_COLORS',
		'DEFAULT_COLLAGE_PADDING',
		'DEFAULT_COLLAGE_PADDING_INSIDE',
		'DEFAULT_COLLAGE_PADDING_OUTSIDE',
		'ORA_EXPORT_THUMBNAIL_SIZE',
		'PAUSE_WORK_DURATION',
		'PAUSE_WORK_INTERVAL',
		'PREVIEW_SIZE',
		'TAB_PREVIEW_SIZE',
		'TAB_THUMBNAIL_SIZE',
		'TAB_ZOOM_STEP_MAX_FACTOR',
		'THUMBNAIL_SIZE',
		'ZOOM_STEP_MAX_FACTOR',
	];

	for (const varName of configVarNames) {
		configVarDefaults[varName] = window[varName];
	}

//* Load redefined config:

	if (LOG_TIMERS_PRECONFIG) console.time(logLabel = 'Init external config');

	await loadLibPromise(CONFIG_FILE_PATH);

	if (LOG_TIMERS_PRECONFIG) console.timeEnd(logLabel);

//* Restore invalid config values to default:

	for (const varName of configVarNames) {

	const	configuredValue = orz(window[varName]);
	const	invalidBottom = (varName.includes('FACTOR') ? 1 : 0);

		window[varName] = (
			configuredValue > invalidBottom
			? configuredValue
			: configVarDefaults[varName]
		);
	}

//* Finalize config values format:

	initLibParams();

	DEFAULT_COLLAGE_ALIGN = getNestedFilteredArrayJoinedText(DEFAULT_COLLAGE_ALIGN, '/');
	DEFAULT_COLLAGE_COLORS = getNestedFilteredArrayJoinedText(DEFAULT_COLLAGE_COLORS, '/');
	DEFAULT_COLLAGE_PADDING = getNestedFilteredArrayJoinedText(
		[
			getNestedFilteredArrayEnclosedJoinedText(DEFAULT_COLLAGE_PADDING_OUTSIDE, 'border=', 'px', '/'),
			getNestedFilteredArrayEnclosedJoinedText(DEFAULT_COLLAGE_PADDING_INSIDE, 'padding=', 'px', '/'),
			getNestedFilteredArrayEnclosedJoinedText(DEFAULT_COLLAGE_PADDING, '', 'px', '/'),
		]
	,	'/'
	);

	DEFAULT_COLLAGE = getNestedFilteredArrayJoinedText(
		[
			DEFAULT_COLLAGE_ALIGN,
			DEFAULT_COLLAGE_COLORS,
			DEFAULT_COLLAGE_PADDING,
		]
	,	'/'
	);

	PRELOAD_LAYER_IMAGES = (
		LAYER_IMAGES_PRELOAD_ALL
	||	LAYER_IMAGES_PRELOAD_USED
	);

//* Check loading local files:

let	canLoadLocalFiles = true;

	if (RUNNING_FROM_DISK) {
		if (LOG_ACTIONS) logTime('Init: try loading local file.');

		canLoadLocalFiles = !! await getFilePromiseFromURL(FETCH_TEST_FILE_PATH, null).catch(catchPromiseError);
	}

	if (!canLoadLocalFiles) {
		if (LOG_ACTIONS) logTime('Init: running from disk, cannot load local files.');
	}

//* Load libraries not specific to file formats:

	if (LOG_TIMERS) console.time(logLabel = 'Init libraries');

	await loadLibPromise(LIB_UTIL_DIR + 'composition.asm.js');

	if (CompositionModule = AsmCompositionModule) {
		compositionFunctionNames = Object.keys(CompositionModule(window, null, new ArrayBuffer(nextValidHeapSize(0))));

		for (const functionName of compositionFunctionNames) {
			functionNameByBlendMode[getNormalizedBlendMode(functionName)] = functionName;
		}
	}

	if (LOG_TIMERS) console.timeEnd(logLabel);

//* Create main menu:

	function replaceBRsToNewParagraph(content) {
		return content.replace(/(\s*\<br\>){2,}/gi, '</p><p>');
	}

	if (LOG_TIMERS) console.time(logLabel = 'Init menu: file types');

const	todoText = getLocalizedText('todo');
const	todoHTML = '<p>' + getLocalizedHTML('todo') + '</p>';
const	fileTypesByKeys = {};
const	inputFileAcceptExts = [];
const	inputFileAcceptTypes = [];

	for (const loader of FILE_TYPE_LOADERS) if (loader) {

	const	exts = loader.dropFileExts || DUMMY_EMPTY_ARRAY;
	const	mimeTypes = loader.inputFileMimeTypes || DUMMY_EMPTY_ARRAY;
	const	upperCaseExts = exts.map((ext) => ext.toUpperCase());
	const	key = upperCaseExts.shift();
	const	otherTypesByKey = getOrInitChild(fileTypesByKeys, key, Array);

		for (const ext of upperCaseExts) {
			addToListIfNotYet(otherTypesByKey, ext);
		}

		for (const ext of exts.map(dotExt)) {
			addToListIfNotYet(inputFileAcceptExts, ext);
			addToListIfNotYet(inputFileAcceptTypes, ext);
		}

		for (const mimeType of mimeTypes) {
			addToListIfNotYet(inputFileAcceptTypes, mimeType.toLowerCase());
		}
	}

const	supportedFileTypesText = (
		Object
		.keys(fileTypesByKeys)
		.sort()
		.map(
			(key) => {
			const	otherTypesByKey = fileTypesByKeys[key];
			let	text = key;

				if (otherTypesByKey.length > 0) {
					text += ' (' + otherTypesByKey.sort().join(', ') + ')';
				}

				return text;
			}
		)
		.join(', ')
	)
,	inputFileAcceptExtsText = inputFileAcceptExts.sort().join(', ')
,	inputFileAcceptTypesText = inputFileAcceptTypes.sort().join(', ')
,	openingNotesHTML = getLocalizedHTML('file_notes')
,	menuHTMLparts = {};

	menuHTMLparts.file = replaceBRsToNewParagraph(
		'<section>'
	+		'<p>'
	+			getLocalizedHTML('file_select_project')
	+			':'
	+		'</p>'
	+		'<input type="file" onchange="onPageDrop(this)" multiple accept="'
	+			encodeTagAttr(inputFileAcceptTypesText)
	+		'">'
	+		'<input type="file" onchange="onPageDrop(this)" multiple webkitdirectory directory accept="'
	+			encodeTagAttr(inputFileAcceptExtsText)
	+		'">'
	+		'<p>'
	+			getLocalizedHTML('file_formats')
	+			':\n'
	+			supportedFileTypesText
	+			'.'
	+		'</p>'
	+	'</section>'
	+	'<section>'
	+		'<p>'
	+			openingNotesHTML
	+		'</p>'
	+	'</section>'
	);

	if (LOG_TIMERS) {
		console.timeEnd(logLabel);
		console.time(logLabel = 'Init menu: example files');
	}

	function getExampleHeaderRow(content, rowLength) {
		return (
			'<tr>'
		+		'<th colspan="' + rowLength + '">'
		+			content
		+		'</th>'
		+	'</tr>'
		);
	}

	function getExampleButtonsRow(tabs, rowLength) {
		if (tabs.map) {
			return (
				tabs.map(
					(tabs) => getExampleButtonsRow(tabs, rowLength)
				).join('')
			);
		}

		tabs = Object.entries(tabs);

	const	padCount = orz(rowLength) - orz(tabs.length);
	const	padHTML = (
			padCount === 0
			? '' :
			'<td' + (
				padCount === 1
				? '' :
				' colspan="' + padCount + '"'
			) + '></td>'
		);

	const	tabsHTML = (
			tabs.map(
				([ name, label ]) => (
					(
						!canLoadLocalFiles
					&&	!name.includes('download')
					) ? '' : (
						'<td>'
					+		'<button onclick="return loadFromButton(this)" name="'
					+			encodeTagAttr(name)
					+		'">'
					+			getLocalizedText(label)
					+		'</button>'
					+	'</td>'
					)
				)
			).join('')
		);

		return (
			'<tr class="batch-buttons">'
		+		padHTML
		+		tabsHTML
		+	'</tr>'
		);
	}

let	tabsCountMax = 0;
let	totalFilesCount = 0;

const	examplesHTML = getNestedFilteredArrayJoinedText(
		exampleProjectFiles.map(
			(fileGroup) => {
			const	subdir = fileGroup.subdir || '';
			const	headerHTML = (
					!subdir
					? '' :
					'<header>'
				+		getLocalizedHTML(subdir)
				+		':'
				+	'</header>'
				);

			let	tabsCount = 0;
			const	filesCount = fileGroup.files.length;
			const	fileListHTML = getNestedFilteredArrayJoinedText(
					fileGroup.files.map(
						(file) => {
						const	fileName = (
								file.length
							&&	file.length > 0
							&&	file[0]
								? file[0]
								: file.name || file || '?'
							);

						const	fileInfo = (
								file.length
							&&	file.length > 1
							&&	file[1]
								? '(' + file[1] + ')'
								: getNestedFilteredArrayJoinedText(
									[
										file.pixels
									,	getFormattedFileSize(
											file.bytes
										,	file.filesize
										)
									]
								,	', '
								)
							);

						const	thumbnail = (
								'<div class="thumbnail-hover">'
							+	(
									!file.thumbnail
									? '' :
									'<img class="thumbnail" src="'
								+		encodeHTMLSpecialChars(file.thumbnail)
								+	'">'
								)
							+	(
									!file.preview
									? '' :
									'<img class="thumbnail larger" src="'
								+		encodeHTMLSpecialChars(file.preview)
								+	'">'
								)
							+	'</div>'
							);

						const	filePath = getNestedFilteredArrayJoinedText([exampleRootDir, subdir, fileName], '/');
						const	fileURL = filePath + '?version=' + file.modtime.replace(regNonWord, '_');
						const	nameAttr = encodeTagAttr(fileName);
						const	pathAttr = encodeTagAttr(fileURL);

						const	downloadLink = (
								'<a href="'
							+		pathAttr
							+	'" download="'
							+		nameAttr
							+	'">'
							+		getLocalizedHTML('download_file')
							+	'</a>'
							);

						const	loadButton = (
								!canLoadLocalFiles
								? '' :
								'<button onclick="return loadFromButton(this)">'
							+		getLocalizedHTML('open_example_file')
							+	'</button>'
							);

						const	tabs = [
								fileName
							,	thumbnail
							,	fileInfo
							,	getFormattedTime(file.modtime)
							,	downloadLink
							,	loadButton
							];

						const	tabsHTML = getNestedFilteredArrayJoinedText(
								tabs.map(
									(tabContent) => (
										'<td>'
									+		tabContent
									+	'</td>'
									)
								)
							);

							tabsCount = Math.max(tabsCount, tabs.length);
							tabsCountMax = Math.max(tabsCount, tabsCountMax);

							return (
								'<tr class="example-file">'
							+		tabsHTML
							+	'</tr>'
							);
						}
					)
				);

			const	batchButtonsHTML = (
					filesCount > 1
					? getExampleButtonsRow(EXAMPLE_CONTROLS, tabsCount)
					: '<tr><td colspan="' + tabsCountMax + '"></td></tr>'
				);

				totalFilesCount += filesCount;

				return (
					'<tbody class="example-file-type">'
				+		getExampleHeaderRow(headerHTML, tabsCount)
				+		fileListHTML
				+		batchButtonsHTML
				+	'</tbody>'
				);
			}
		)
	);

const	batchButtonsHTML = (
		totalFilesCount > 1
		? (
			'<tfoot>'
		+		getExampleButtonsRow(EXAMPLE_CONTROLS, tabsCountMax)
		+	'</tfoot>'
		) : ''
	);

	menuHTMLparts.examples = (
		!EXAMPLE_NOTICE
		? '' :
		'<p class="warning">'
	+		getLocalizedHTML('examples_notice')
	+	'</p>'
	) + (
		'<table class="example-files">'
	+		examplesHTML
	+		batchButtonsHTML
	+	'</table>'
	);

	if (LOG_TIMERS) {
		console.timeEnd(logLabel);
		console.time(logLabel = 'Init menu: help');
	}

	function getHelpSectionLinkAwayHTML(linkName) {
	const	url = getLocalizedOrEmptyText(linkName);

	const	linkAttr = (
			url
			? encodeTagAttr(url) + '" class="external-link'
			: encodeTagAttr(`javascript:alert(getLocalizedText('unknown_link', '${ linkName }'))`)
		);

	const	linkText = (
			getLocalizedOrEmptyText(linkName + '_text')
		||	linkName
		);

		return `<a href="${ linkAttr }">${ linkText }</a>`;
	}

	function getHelpSectionLinkHTML(sectionName) {
		return (
			`<a onclick="showHelpSection('${
				encodeTagAttr(sectionName)
			}', this)" class="section-link">${
				getLocalizedText(sectionName)
			}</a>`
		);
	}

	function getCodeTableHTML() {
		return replaceAll(
			getTableHTML(...arguments)
		,	['[', '<code class="param">']
		,	[']', '</code>']
		);
	}

	function getArrayCodeReplaceSlashToNewLine(...values) {
		return values.map(
			(value) => wrap.code.listing(
				isFunction(value.split)
				? value.split('/').join('\n')
				: value
			)
		);
	}

	function getCodeWithListNamePrefix(...values) {
		return values.map(
			(value) => (
				wrap.span.name('{help_code_list_name}')
				+ '[' + value + ']'
			)
		);
	}

	function getCodeListNameAndOrPrefix(...values) {
		return values.map(
			(value) => (
				isArray(value)
				? (
					wrap.span.name(
						value[0]
					&&	value[0].length > 0
					&&	value[0]
						.replace(regNumDots, '')
						.replace(regCommaSpace, '')
						.length > 0
						? value[0]
						: '{help_code_list_name}' + value[0]
					)
					+ (value.length <= 1 ? '' : '[' + value[1])
					+ (value.length <= 2 ? '' : ']' + value[2])
				)
				: '[' + value
			)
		);
	}

	function getCodeColoredParamWithListName(...values) {
		return values.map(
			(value) => (
				isArray(value)
				? (
					'['
					+ value[0]
					+ (value.length <= 1 ? '' : wrap.span.sample(value[1]))
					+ ']'
					+ (value.length <= 2 ? '' : wrap.span.name('{help_code_list_name}' + value[2]))
				)
				: (
					'[' + value + ']'
					+ wrap.span.name('{help_code_list_name}')
				)
			)
		);
	}

	function getCodeColoredParamPercentages(...values) {
		return values.map(
			(value) => getCodeListNameAndOrPrefix(value)
			+ wrap.span.sample('10/20/'
			+ wrap.span.custom('({help_code_more_numbers})')
			+ '/100%')
			+ ']'
		);
	}

	function getCodeColoredParamAlias(...values) {
		return values.map(
			(value) => getCodeListNameAndOrPrefix(value)
			+ wrap.span.sample('{help_code_alias}')
			+ ']'
		);
	}

	function getCodeColoredParamOutline(...values) {
		return values.map(
			(value) => wrap.span.name('{help_code_list_name_padding}')
			+ '[outline '
			+ wrap.span.sample(value)
			+ ']'
		);
	}

	function getCodeColoredParamOutlineColorValue(...values) {
		return values.map(
			(value) => wrap.span.name('{help_code_list_name_padding}')
			+ '['
			+ wrap.span.custom('red')
			+ ' outline '
			+ wrap.span.sample(value)
			+ ']'
		);
	}

	function getCodeColoredParamParts(parentParam, childParam) {
		return NAME_PARTS_FOLDERS.map(
			(listType) => [
				'[if ' + (parentParam || '') + wrap.span.sample(listType) + ']',
				wrap.span.name('{help_code_list_name_' + listType + '}'),
				wrap.span.path('/') + (childParam || ''),
				wrap.span.name('{help_code_option_name_' + listType.slice(0, -1) + '}'),
			]
		);
	}

	function getCodeColoredParamPartsAny(parentParam, childParam) {
		return [
			...NAME_PARTS_FOLDERS.map(
				(listType) => [
					'[if ' + wrap.span.sample(listType) + ']',
					wrap.span.name('{help_code_list_name_' + listType + '}'),
					wrap.span.path('/'),
					'[' + (childParam || '') + 'none]',
				]
			),
			...NAME_PARTS_FOLDERS.map(
				(listType) => [
					'[if ' + (parentParam || '') + 'any ' + wrap.span.sample(listType) + ']',
					wrap.span.name('{help_code_list_name_' + listType + '} 1, 2'),
				]
			),
		];
	}

	function getSaveFileNamingExample(name) {
		return (
			wrap.span.button('{save_png}')
			+ ' → '
			+ wrap.span.filename(
				getLocalizedText(name).replace(
					/(\[)([^\[\].=]*=)?([^\[\].]+)(\])/g
				,	(match, open, listName, optionName, close) => (
						open
						+ (
							listName
							? wrap.span.list(listName)
							: ''
						)
						+ wrap.span.option(optionName)
						+ close
					)
				)
			)
		);
	}

const	wrap = {
		'code' : {},
		'span' : {},
	};

const	wrapperClassTexts = [
		'button-text',
		'comment',
		'custom param value',
		'filename',
		'folder ignore',
		'ignore',
		'list-name',
		'listing param',
		'name',
		'nested-layer ignore',
		'option-name',
		'param',
		'path',
		'sample param value',
	];

	for (const wrapperClassText of wrapperClassTexts) {
	const	keyWord = wrapperClassText.split(regNonAlphaNum)[0];

		for (const tagName in wrap) {
			wrap[tagName][keyWord] = (...values) => (
				'<' + tagName + ' class="' + wrapperClassText + '">'
			+		values.join('')
			+	'</' + tagName + '>'
			);
		}
	}

const	helpSections = {
		'autocrop' : [
			{
				'text_key' : 'notes',
			}, {
				'code_sample' : '[autocrop='
					+ wrap.span.custom('{help_code_color_value}/{help_code_color_value}2/({help_code_more_values})')
					+ ']',
				'text_key' : 'color',
				'text_replace_values' : getHelpSectionLinkHTML('help_color_value'),
			}, {
				'code_sample' : '[autocrop='
					+ wrap.span.sample('top-left/top-right/bottom-left/bottom-right')
					+ ']',
				'text_key' : 'corner',
			}, {
				'code_sample' : '[autocrop='
					+ wrap.span.sample('all/etc')
					+ ']',
				'text_key' : 'all',
			}, {
				'code_sample' : '[autocrop]',
				'text_key' : 'default',
				'text_replace_values' : getArrayCodeReplaceSlashToNewLine(DEFAULT_AUTOCROP),
			},
		],
		'batch' : [
			{
				'text_key' : 'notes',
				'text_replace_values' : [
					getTableHTML(
						[
							'1.',
							[
								'<code>',
									wrap.code.param('[' + wrap.span.sample('parts') + ' batch]'),
									wrap.span.name('{help_code_list_name_parts}'),
								'</code>',
							],
						], [
							'2.',
							[
								'<code>',
									wrap.code.param('[' + wrap.span.sample('colors') + ' rows]'),
									wrap.span.name('{help_code_list_name_colors}'),
								'</code>',
							],
						], [
							'3.',
							[
								wrap.code.param('[' + wrap.span.sample('zoom=50/100%') + ' no-batch]'),
							],
						],
					),
				],
			}, {
				'code_sample' : getCodeWithListNamePrefix(
					'batch',
					'batched',
				),
				'text_key' : 'all',
			}, {
				'code_sample' : getCodeWithListNamePrefix(
					'no-batch',
					'single',
				),
				'text_key' : 'single',
			}, {
				'code_sample' : getCodeWithListNamePrefix(
					'inline',
					'columns',
				),
				'text_key' : 'inline',
			}, {
				'code_sample' : getCodeWithListNamePrefix(
					'newline',
					'rows',
				),
				'text_key' : 'newline',
			},
		],
		'collage' : [
			{
				'text_key' : 'notes',
			}, {
				'code_sample' : '[collage='
					+ wrap.span.custom('{help_code_color_value}/{help_code_color_value}2/({help_code_more_values})')
					+ ']',
				'text_key' : 'color',
				'text_replace_values' : getHelpSectionLinkHTML('help_color_value'),
			}, {
				'code_sample' : '[collage='
					+ wrap.span.sample('border=(0,1,2,5...10)px')
					+ ']',
				'text_key' : 'border',
			}, {
				'code_sample' : '[collage='
					+ wrap.span.sample('padding=(0,1,2,5...10)px')
					+ ']',
				'text_key' : 'padding',
			}, {
				'code_sample' : '[collage='
					+ wrap.span.sample('(0,1,2,5...10)px/'
					+ wrap.span.custom('({help_code_more_numbers})')
					+ 'px')
					+ ']',
				'text_key' : 'pixels',
			//* TODO:
			// }, {
				// 'code_sample' : '[collage=top-left/top-right/bottom-left/bottom-right/top/bottom/left/right]',
				// 'text_key' : 'align',
			// }, {
				// 'code_sample' : '[collage=all/etc]',
				// 'text_key' : 'all',
			}, {
				'code_sample' : '[collage]',
				'text_key' : 'default',
				'text_replace_values' : [
					getTableHTML(
						{
							'cell_tag_name' : 'th',
							'cells' : [
								'{help_collage_default_colors}',
								'{help_collage_default_align}',
								'{help_collage_default_padding}',
							],
						}, getArrayCodeReplaceSlashToNewLine(
							DEFAULT_COLLAGE_COLORS,
							DEFAULT_COLLAGE_ALIGN,
							DEFAULT_COLLAGE_PADDING,
						),
					),
					getHelpSectionLinkAwayHTML('help_color_value_names_link'),
				],
			},
		],
		'color_value' : [
			{
				'text_key' : 'notes',
				'text_replace_values' : [
					getCodeTableHTML(
						{
							'cell_tag_name' : 'th',
							'cells' : [
								'{help_color_value_table_short_hex}',
								'{help_color_value_table_split_hex}',
								'{help_color_value_table_split_dec}',
							],
						}, [
							'[#' + wrap.span.sample('1') + ']',
							'[hex=' + wrap.span.sample('11-11-11') + ']',
							'[rgb=' + wrap.span.sample('17-17-17') + ']',
						], [
							'[#' + wrap.span.sample('12') + ']',
							'[hex=' + wrap.span.sample('12-12-12') + ']',
							'[rgb=' + wrap.span.sample('18-18-18') + ']',
						], [
							'[#' + wrap.span.sample('123') + ']',
							'[hex=' + wrap.span.sample('11-22-33') + ']',
							'[rgb=' + wrap.span.sample('17-34-51') + ']',
						], [
							'[#' + wrap.span.sample('1234') + ']',
							'[hex=' + wrap.span.sample('11-22-33-44') + ']',
							'[rgba=' + wrap.span.sample('17-34-51-68') + ']',
						], [
							'[#' + wrap.span.sample('12345') + ']',
							'[hex=' + wrap.span.sample('12-34-5') + ']',
							'[rgb=' + wrap.span.sample('18-52-5') + ']',
						], [
							'[#' + wrap.span.sample('123456') + ']',
							'[hex=' + wrap.span.sample('12-34-56') + ']',
							'[rgb=' + wrap.span.sample('18-52-86') + ']',
						], [
							'[#' + wrap.span.sample('1234567') + ']',
							'[hex=' + wrap.span.sample('12-34-56-7') + ']',
							'[rgba=' + wrap.span.sample('18-52-86-7') + ']',
						], [
							'[#' + wrap.span.sample('12345678') + ']',
							'[hex=' + wrap.span.sample('12-34-56-78') + ']',
							'[rgba=' + wrap.span.sample('18-52-86-120') + ']',
						],
					),
					getHelpSectionLinkAwayHTML('help_color_value_names_link'),
				],
			}, {
				'code_sample' : [
					'[rgb=' + wrap.span.sample('10-20-30') + ']',
					'[rgba=' + wrap.span.sample('0-100-200-255') + ']',
					'[rgba' + wrap.span.sample('(0,100,200,255)') + ']',
				],
				'text_key' : 'split_dec',
			}, {
				'code_sample' : [
					'[hex=' + wrap.span.sample('12-34-56') + ']',
					'[hex=' + wrap.span.sample('12-34-ab-cd') + ']',
					'[hex' + wrap.span.sample('(12,34,ab,cd)') + ']',
				],
				'text_key' : 'split_hex',
			}, {
				'code_sample' : '[#' + wrap.span.sample('1234abcd') + ']',
				'text_key' : 'short_hex',
			}, {
				'code_sample' : '[transparent]',
				'text_key' : 'transparent',
				'text_replace_values' : wrap.code.param('[rgba' + wrap.span.sample('(0,0,0,0)') + ']'),
			},
		],
		'colors' : [
			{
				'text_key' : 'notes',
				'text_replace_values' : [
					wrap.code.param('[no-render]'),
					getHelpSectionLinkHTML('help_skip_layers'),
					getTableHTML(
						[
							'{help_code_list_folder}:',
							[
								'<code>',
									wrap.span.folder(),
									wrap.code.param('[colors]'),
									wrap.span.name('{help_code_list_name_colors}'),
								'</code>',
							],
						], [
							'{help_code_option_layer}:',
							[
								'<code>',
									wrap.span.nested(),
									wrap.span.name('{help_code_option_name_color} 1'),
									wrap.code.custom('[red]'),
								'</code>',
							],
						], [
							'{help_code_option_nested}:',
							[
								'<code>',
									wrap.span.nested(),
									wrap.span.comment('({help_code_more_folders})'),
									wrap.span.path('/'),
									wrap.span.name('{help_code_option_name_color} 2'),
									wrap.code.custom('[green]'),
								'</code>',
							],
						], [
							'{help_code_option_inverted}:',
							[
								'<code>',
									wrap.span.nested(),
									wrap.code.sample('[not]'),
									wrap.span.name('{help_code_option_name_color} 1'),
									wrap.code.custom('[blue]'),
								'</code>',
							],
						], [
							'',
							[
								'<code>',
									wrap.span.ignore('...'),
								'</code>',
							],
						], [
							'{help_code_layer_to_recolor}:',
							[
								'<code>',
									wrap.span.name('{help_code_list_name_colors}'),
								'</code>',
							],
						],
					),
					getHelpSectionLinkHTML('help_color_value'),
				],
			}, {
				'code_sample' : [
					[
						'[colors]',
						wrap.span.name('{help_code_list_name_colors} 1, 2'),
						wrap.span.path('/'),
						wrap.span.name('{help_code_option_name_color} 1, 2'),
						wrap.code.custom('[red]'),
					],
				],
				'text_key' : 'add',
			}, {
				'code_sample' : [
					[
						'[colors]',
						wrap.span.name('{help_code_list_name_colors}'),
						wrap.span.path('/'),
						wrap.span.comment('({help_code_more_folders})'),
						wrap.span.path('/'),
						wrap.span.name('{help_code_option_name_color}'),
						wrap.code.custom('[green]'),
					],
				],
				'text_key' : 'nested',
			}, {
				'code_sample' : [
					[
						'[colors]',
						wrap.span.name('{help_code_list_name_colors}'),
						wrap.span.path('/'),
						wrap.code.sample('[if parts]'),
						wrap.span.name('{help_code_list_name_parts}'),
						wrap.span.path('/'),
						wrap.span.name('{help_code_option_name_part}'),
						wrap.span.path('/'),
						wrap.span.name('{help_code_option_name_color} 1'),
						wrap.code.custom('[blue]'),
					], [
						'[colors]',
						wrap.span.name('{help_code_list_name_colors}'),
						wrap.span.path('/'),
						wrap.code.sample('[not]'),
						wrap.span.name('{help_code_option_name_color} 1'),
						wrap.code.custom('[gray]'),
					], [
						'[colors]',
						wrap.span.name('{help_code_list_name_colors}'),
						wrap.span.path('/'),
						wrap.span.comment('({help_code_otherwise})'),
						wrap.span.name('{help_code_option_name_color} 1'),
						wrap.code.custom('[dark-blue]'),
					],
				],
				'text_key' : 'path_logic',
				'text_replace_values' : [
					wrap.code.param('[not]'),
					wrap.code.param('[if]'),
					getHelpSectionLinkHTML('help_path_logic'),
				],
			},
		],
		'copy_layers' : [
			{
				'text_key' : 'notes',
			}, {
				'code_sample' : getCodeColoredParamAlias('copy='),
				'text_key' : 'copy',
				'text_replace_values' : '{help_code_alias}',
			}, {
				'code_sample' : getCodeColoredParamAlias('paste='),
				'text_key' : 'paste',
				'text_replace_values' : '{help_code_alias}',
			}, {
				'code_sample' : '[paste-above=' + wrap.span.sample('A') + ']',
				'text_key' : 'paste_above',
				'text_replace_values' : wrap.code.param('[paste]'),
			}, {
				'code_sample' : '[paste-below=' + wrap.span.sample('B') + ']',
				'text_key' : 'paste_below',
				'text_replace_values' : [
					wrap.code.param('[paste]'),
					wrap.code.param('[paste-above]'),
				],
			}, {
				'code_sample' : [
					wrap.span.name('{help_code_name} 1, 2') + '[copy]',
					wrap.span.name('{help_code_name} 1, 2') + '[paste]',
				],
				'text_key' : 'layer_names',
			}, {
				'code_sample' : [
					'[copy=]',
					'[paste=]',
				],
				'text_key' : 'empty_id',
			}, {
				'code_sample' : '[copy=' + wrap.span.custom('A') + ' copy=' + wrap.span.sample('B') + ']',
				'text_key' : 'multi_copy',
			}, {
				'code_sample' : '[paste=' + wrap.span.custom('A') + ' paste=' + wrap.span.sample('B') + ']',
				'text_key' : 'multi_paste',
			},
		],
		'naming_order' : [ {
				'text_key' : 'notes',
				'text_replace_values' : [
					wrap.code.param('/'),
					wrap.code.param('[naming-order=' + wrap.span.sample('sort/given/parts/colors') + ']'),
					wrap.code.param('[naming-order=' + wrap.span.sample('sort-t/sep/sid/pad/op/p/c/z') + ']'),
				],
			}, {
				'code_sample' : [
					'naming',
					'naming-order',
					'filename-order',
				].map(
					(prefix) => '[' + prefix + '=' + wrap.span.sample('sort') + ']'
				),
				'text_key' : 'sort',
			}, {
				'code_sample' : [
					'[naming-order=' + wrap.span.sample('sort-types') + ']',
					'[naming-order=' + wrap.span.sample('sort-sections') + ']',
				],
				'text_key' : 'sort_sections',
			}, {
				'code_sample' : [
					'[naming-order=' + wrap.span.sample('sort-lists') + ']',
					'[naming-order=' + wrap.span.sample('sort-options') + ']',
				],
				'text_key' : 'sort_options',
			}, {
				'code_sample' : '[naming-order=' + wrap.span.sample('given') + ']',
				'text_key' : 'given',
				'text_replace_values' : [
					wrap.code.param('[no-render]'),
					getHelpSectionLinkHTML('help_skip_layers'),
				],
			}, {
				'code_sample' : [
					'[naming-order=' + wrap.span.sample('given-types') + ']',
					'[naming-order=' + wrap.span.sample('given-sections') + ']',
				],
				'text_key' : 'given_sections',
			}, {
				'code_sample' : [
					'[naming-order=' + wrap.span.sample('given-lists') + ']',
					'[naming-order=' + wrap.span.sample('given-options') + ']',
				],
				'text_key' : 'given_options',
			}, {
				'code_sample' : '[naming-order='
					+ wrap.span.custom('{help_code_section_name}1/{help_code_section_name}2/({help_code_more_values})')
					+ ']',
				'text_key' : 'names',
				'text_replace_values' : getCodeTableHTML(
					{
						'cell_tag_name' : 'th',
						'cells' : [
							'{help_naming_order_table_section_title}',
							'{help_naming_order_table_section_name}',
						],
					},
					...NAME_PARTS_ORDER.map(
						(sectionName) => [
							getLocalizedSectionName(sectionName),
							wrap.code.param(sectionName),
						]
					),
				),
			},
		],
		'naming_parts' : [
			{
				'text_key' : 'notes',
				'text_replace_values' : getHelpSectionLinkHTML('help_separate'),
			}, {
				'code_sample' : getCodeWithListNamePrefix(
					'prefix',
					'prefixed',
				),
				'text_key' : 'prefix',
				'text_replace_values' : getSaveFileNamingExample('"{filename_option_group}"'),
			}, {
				'code_sample' : getCodeWithListNamePrefix(
					'no-prefix',
					'unprefixed',
				),
				'text_key' : 'no_prefix',
				'text_replace_values' : getSaveFileNamingExample('"{filename_option}"'),
			}, {
				'code_sample' : getCodeWithListNamePrefix(
					'omitable',
					'omit-single',
					'no-single-name',
				),
				'text_key' : 'omitable',
			}, {
				'code_sample' : getCodeWithListNamePrefix(
					'unomitable',
					'add-single',
					'single-name',
				),
				'text_key' : 'unomitable',
			},
		],
		'opacity' : [
			{
				'text_key' : 'notes',
			}, {
				'code_sample' : getCodeColoredParamPercentages(
					['{help_code_list_name_opacity}', 'opacity='],
					['{help_code_list_name_opacity} 1, 2', ''],
				),
				'text_key' : 'set',
				'text_replace_values' : [
					wrap.code.param('[optional]'),
					getHelpSectionLinkHTML('help_selection'),
				],
			},
		],
		'padding' : [
			{
				'text_key' : 'notes',
			}, {
				'code_sample' : getCodeColoredParamOutlineColorValue(
					'0px 1/2/3px (4,5,6)px',
					'(-1...1)/(5...10)px',
				),
				'text_key' : 'outer_radius',
				'text_replace_values' : wrap.code.param('/'),
			}, {
				'code_sample' : getCodeColoredParamOutline(
					'1:2px',
					'((0,1,2...5):(5...10))px',
				),
				'text_key' : 'inner_radius',
				'text_replace_values' : wrap.code.param(':'),
			}, {
				'code_sample' : getCodeColoredParamOutline('1x2px'),
				'text_key' : 'outer_box',
				'text_replace_values' : wrap.code.param('x'),
			}, {
				'code_sample' : getCodeColoredParamOutline('((1:2)x(3:4))px'),
				'text_key' : 'inner_box',
			}, {
				'code_sample' : getCodeColoredParamOutline(
					'1xpx',
					'(x1)px',
				),
				'text_key' : 'outer_square',
			}, {
				'code_sample' : getCodeColoredParamOutline(
					'1:xpx',
					'1x1:px',
					'x((-1...1):(-2...2))px',
				),
				'text_key' : 'inner_square',
			}, {
				'code_sample' : getCodeColoredParamOutline('1x2:3x4px'),
				'text_key' : 'invalid',
				'text_replace_values' : wrap.code.sample('1x2:3px'),
			}, {
				'code_sample' : getCodeColoredParamOutline(
					'at=0,1,2,' + wrap.span.custom('({help_code_more_numbers})'),
					'at=5...10',
				),
				'text_key' : 'threshold',
			//* TODO:
			// }, {
				// 'code_sample' : getCodeColoredParamOutline('max/min'),
				// 'text_key' : 'method',
			}, {
				'code_sample' : getCodeColoredParamOutline('at=0,5...10,16/(1...2):(3...4)x(5...6):(7...8)px'),
				'text_key' : 'cross',
				'text_replace_values' : [
					DEFAULT_ALPHA_MASK_PADDING,
					DEFAULT_ALPHA_MASK_THRESHOLD,
				],
			},
		],
		'param' : [
			{
				'text_key' : 'notes',
				'text_replace_values' : [
					getHelpSectionLinkHTML('help_virtual_path'),
					wrap.code.param('[ {help_param_params} ]'),
					wrap.code.comment('( {help_param_comments} )'),
					wrap.code.name('{help_param_names}'),
					wrap.code.path('/'),
					getTableHTML(
						[
							'1.',
							[
								'<code>',
									wrap.span.name(
										'{help_code_layer} 1, ',
										'{help_code_name} 2, ',
										'{help_code_name} 3, 4',
									),
									wrap.code.param(
										'[{help_code_param}1 ',
										'{help_code_param}2 ',
										'{help_code_param}3 4]',
									),
								'</code>',
							],
						], [
							'2.',
							[
								'<code>',
									wrap.code.param('[{help_code_param}1 {help_code_param}2]'),
									wrap.span.name('{help_code_layer} 1'),
									wrap.span.comment('({help_code_copy} 2)'),
									wrap.span.name('{help_code_name} 2'),
									wrap.code.param('[{help_code_param}3, 4]'),
									wrap.span.name('{help_code_name} 3, 4'),
									wrap.span.comment('({help_code_more_comments})'),
								'</code>',
							],
						],
					),
				],
			},
		],
		'parts' : [
			{
				'text_key' : 'notes',
				'text_replace_values' : [
					getTableHTML(
						[
							'{help_code_list_folder}:',
							[
								'<code>',
									wrap.span.folder(),
									wrap.code.param('[parts]'),
									wrap.span.name('{help_code_list_name_parts}'),
								'</code>',
							],
						], [
							'{help_code_option_layer}:',
							[
								'<code>',
									wrap.span.nested(),
									wrap.span.name('{help_code_option_name_part} 1'),
								'</code>',
							],
						], [
							'{help_code_option_folder}:',
							[
								'<code>',
									wrap.span.nested(),
									wrap.span.name('{help_code_option_name_part} 2'),
									wrap.span.path('/'),
									wrap.span.comment('({help_code_more_layers})'),
								'</code>',
							],
						], [
							'{help_code_option_inverted}:',
							[
								'<code>',
									wrap.span.nested(),
									wrap.code.sample('[not]'),
									wrap.span.name('{help_code_option_name_part} 1'),
								'</code>',
							],
						],
					),
				],
			}, {
				'code_sample' : [
					[
						'[parts]',
						wrap.span.name('{help_code_list_name_parts} 1, 2'),
						wrap.span.path('/'),
						wrap.span.name('{help_code_option_name_part} 1, 2'),
					],
				],
				'text_key' : 'add',
				'text_replace_values' : [
					wrap.code.param('[not]'),
					wrap.code.param('[if]'),
					getHelpSectionLinkHTML('help_path_logic'),
				],
			},
		],
		'path_logic' : [
			{
				'text_key' : 'notes',
				'text_replace_values' : wrap.code.param('[if]'),
			}, {
				'code_sample' : getCodeColoredParamParts(),
				'text_key' : 'if',
			}, {
				'code_sample' : getCodeColoredParamParts('', '[not]'),
				'text_key' : 'if_not_option',
			}, {
				'code_sample' : getCodeColoredParamParts('not '),
				'text_key' : 'if_not_list',
				'text_replace_values' : wrap.code.param('[not]'),
			}, {
				'code_sample' : getCodeColoredParamParts('not ', '[not]'),
				'text_key' : 'if_not_both',
				'text_replace_values' : wrap.code.param('[not]'),
			}, {
				'code_sample' : getCodeColoredParamPartsAny('', 'not '),
				'text_key' : 'if_any',
			}, {
				'code_sample' : getCodeColoredParamPartsAny('not '),
				'text_key' : 'if_not_any',
				'text_replace_values' : wrap.code.param('[not]'),
			}, {
				'code_sample' : '[not]',
				'text_key' : 'not',
				'text_replace_values' : [
					wrap.code.param('[if]'),
					wrap.code.param('[any]'),
				],
			}, {
				'code_sample' : '[any]',
				'text_key' : 'any',
				'text_replace_values' : wrap.code.param('[if]'),
			}, {
				'code_sample' : '[none]',
				'text_key' : 'none',
			},
		],
		'selection' : [
			{
				'code_sample' : getCodeColoredParamWithListName(
					['optional ', 'parts', ''],
					['optional ', 'colors', ''],
					['optional ', 'zoom=25/50%'],
				),
				'text_key' : 'optional',
			}, {
				'code_sample' : getCodeColoredParamWithListName(
					['last ', 'parts', ''],
					['last ', 'colors', ''],
					['last ', 'zoom=25/50%'],
				),
				'text_key' : 'last',
			}, {
				'code_sample' : [
					[
						'[initial]',
						wrap.span.name('{help_code_option_name}'),
					], [
						'[preselect]',
						wrap.span.name('{help_code_option_name}'),
					], [
						wrap.span.sample('[parts]'),
						wrap.span.name('{help_code_list_name}'),
						wrap.span.path('/'),
						wrap.span.name('{help_code_option_name}'),
						'[preselect]',
					],
				],
				'text_key' : 'preselect',
			},
		],
		'separate' : [
			{
				'text_key' : 'notes',
			}, {
				'code_sample' : '[separate]',
				'text_key' : 'global',
			}, {
				'code_sample' : getCodeColoredParamAlias('separate='),
				'text_key' : 'alias_id',
				'text_replace_values' : '{help_code_alias}',
			}, {
				'code_sample' : getCodeColoredParamAlias('separate-equal='),
				'text_key' : 'equal',
				'text_replace_values' : getSaveFileNamingExample('"{separate_naming_equal}"'),
			}, {
				'code_sample' : getCodeColoredParamAlias('separate-numbered='),
				'text_key' : 'numbered',
				'text_replace_values' : getSaveFileNamingExample('"{separate_naming_numbered}"'),
			}, {
				'code_sample': [
					wrap.span.name('{help_code_separate_group_name}') + '[separated]',
					wrap.span.name('{help_code_separate_group_name}') + '[separate-equal]',
					wrap.span.name('{help_code_separate_group_name}') + '[separate-numbered]',
				],
				'text_key' : 'layer_names',
			}, {
				'code_sample' : [
					'[separate=]',
				],
				'text_key' : 'empty_id',
			},
		],
		'side' : [
			{
				'text_key' : 'notes',
			}, {
				'code_sample' : [
					'[front]',
					'[not back]',
					'[if not reverse]',
				],
				'text_key' : 'front',
			}, {
				'code_sample' : [
					'[back]',
					'[not front]',
					'[if reverse]',
				],
				'text_key' : 'back',
			}, {
				'code_sample' : [
					'[reverse]' + wrap.span.comment('({help_code_folder})'),
				],
				'text_key' : 'reverse',
			}, {
				'code_sample' : '[reverse=' + wrap.span.sample('hor') + ']',
				'text_key' : 'flip_hor',
				'text_replace_values' : wrap.code.param('reverse'),
			}, {
				'code_sample' : '[reverse=' + wrap.span.sample('ver') + ']',
				'text_key' : 'flip_ver',
				'text_replace_values' : wrap.code.param('reverse'),
			},
		],
		'skip_layers' : [
			{
				'code_sample' : '[no-render]',
				'text_key' : 'no_render',
			}, {
				'code_sample' : '[skip]',
				'text_key' : 'skip',
			},
		],
		'virtual_path' : [
			{
				'text_key' : 'notes',
				'text_replace_values' : [
					[
						[
							'{help_code_layer}:&nbsp;',
							'<code>',
								wrap.span.name('{help_code_parent_name}'),
								wrap.code.param('[{help_code_parent_param}]'),
								wrap.span.path('/'),
								wrap.span.name('{help_code_child_name}'),
								wrap.code.param('[{help_code_child_param}]'),
							'</code>',
						],
					],
					getTableHTML(
						[
							'{help_code_folder}:',
							[
								'<code>',
									wrap.span.folder(),
									wrap.span.name('{help_code_parent_name}'),
									wrap.code.param('[{help_code_parent_param}]'),
								'</code>',
							],
						], [
							'{help_code_layer}:',
							[
								'<code>',
									wrap.span.nested(),
									wrap.span.name('{help_code_child_name}'),
									wrap.code.param('[{help_code_child_param}]'),
								'</code>',
							],
						],
					),
					getHelpSectionLinkHTML('help_copy_layers'),
				],
			},
		],
		'zoom' : [
			{
				'code_sample' : getCodeColoredParamPercentages(
					'zoom=',
					'x',
				),
				'text_key' : 'notes',
				'text_replace_values' : [
					wrap.code.param('[optional]'),
					getHelpSectionLinkHTML('help_selection'),
				],
			},
		],
	};

	function getHelpSectionHTML(toggleName, sectionName, sectionContent) {
	let	content;

		if (sectionName) {
			content = (
				'<summary class="help-section-header" id="'
			+		encodeTagAttr('top-menu-' + sectionName)
			+	'">'
			+		getLocalizedText(sectionName)
			+	'</summary>'
			);
		} else {
			content = OPEN_CLOSE.map(
				(actionName) => {
				const	buttonName = actionName + '_' + toggleName;

					return (
						'<button onclick="return toggleSection(this)" name="'
					+		encodeTagAttr(buttonName)
					+	'">'
					+		getLocalizedText(buttonName)
					+	'</button>'
					);
				}
			).join('');
		}

		if (sectionContent) {
			content = (
				'<details ontoggle="updateDropdownMenuPositions()">'
			+		content
			+		'<div>'
			+			sectionContent
			+		'</div>'
			+	'</details>'
			);
		} else {
			content = (
				'<header>'
			+		content
			+	'</header>'
			);
		}

		return content;
	}

const	menuHTMLpartsOrder = [
		'param',
		'parts',
		'colors',
		'opacity',
		'padding',
		'side',
		'zoom',
		'autocrop',
		'collage',
		'batch',
		'separate',
		'skip_layers',
		'copy_layers',
		'virtual_path',
		'path_logic',
		'color_value',
		'naming_parts',
		'naming_order',
		'selection',
	];

	menuHTMLparts.help = getNestedFilteredArrayJoinedText([
		getHelpSectionHTML('all_sections')
	,	menuHTMLpartsOrder.map(
			(sectionName) => {
			const	content = helpSections[sectionName];
			const	sectionContentHTML = getNestedFilteredArrayJoinedText(
					isArray(content)
					? content.map(
						(entry) => [
							(
								!entry.code_sample
								? '' :
								(
									'<pre class="' + (entry.code_class || 'param') + '">'
								+		getLocalizedHTML(entry.code_sample)
								+	'</pre>'
								)
							)
						,	(
								!entry.text_key
								? '' :
								(entry.text_key === 'todo')
								? todoHTML :
								(
									getLocalizedHTML(
										'help_' + sectionName + '_' + entry.text_key
									,	...asArray(entry.text_replace_values)
									).replace(regTrimTailBrTags, '')
								+	'<br>'
								)
							)
						]
					)
					: (
						content
					||	getLocalizedHTML('help_' + sectionName + '_content')
					)
				);

				return getHelpSectionHTML('section', 'help_' + sectionName, sectionContentHTML);
			}
		)
	]);

	if (LOG_TIMERS) {
		console.timeEnd(logLabel);
		console.time(logLabel = 'Init menu: about');
	}

const	aboutLinks = [
		{
			'content' : getLocalizedHTML(
				'about_notes'
			,	Object.keys(fileTypesByKeys).sort().join(', ')
			,	'<details>'
			+		'<summary>'
			+		getLocalizedHTML('about_summary')
			+		'</summary>'
			+		getLocalizedHTML('about_details')
			+	'</details>'
			),
		}, {
			// 'pretext' : '<hr>',
			'header' : getLocalizedHTML('about_source'),
			'links' : [
				['https://github.com/f2d/sprite_dress_up', 'GitHub'],
			],
		}, {
			'header' : getLocalizedHTML('about_lang'),
			'links' : (
				getAllByTag('link')
				.filter(
					(element) => (
						element.getAttribute('rel') === 'alternate'
					&&	element.getAttribute('href')
					&&	element.getAttribute('hreflang')
					)
				).map(
					(element) => [
						element.getAttribute('href')
					,	element.getAttribute('hreflang').toUpperCase()
					]
				)
			),
		},
	];

	menuHTMLparts.about = getNestedFilteredArrayJoinedText(
		aboutLinks.map(
			(entry) => replaceBRsToNewParagraph(
				(entry.pretext || '')
			+	'<section>'
			+		'<p>'
			+	(!entry.header ? '' : entry.header + ':<br>')
			+	(!entry.lines ? '' : entry.lines.join('<br>'))
			+	getNestedFilteredArrayJoinedText(
					!entry.links ? '' : entry.links.map(
						([ url, text ]) => (
							'<a href="'
						+		encodeTagAttr(url)
						+	(
								url.includes('//')
								? '" class="external-link'
								: '" class="local-link'
							)
						+	'">'
						+		text
						+	'</a>'
						)
					)
				,	', '
				)
			+	(entry.content || '')
			+		'</p>'
			+	'</section>'
			)
		)
	);

	if (LOG_TIMERS) {
		console.timeEnd(logLabel);
		console.time(logLabel = 'Init GUI content');
	}

const	menuHTML = getNestedFilteredArrayJoinedText(
		Object.entries(menuHTMLparts).map(
			([ menuName, menuHTMLpart ]) => getDropdownMenuHTML(
				getLocalizedOrEmptyText(menuName) || todoText
			,	menuHTMLpart || todoHTML
			,	'top-menu-' + menuName
			)
		)
	);

const	toggleFixedTabWidthHTML = (
		'<button class="fixed-tab-width-button" onclick="return toggleFixedTabWidth()"'
	+		getTagAttrIfNotEmpty('title', getLocalizedOrEmptyText('fixed_tab_width'))
	+	'>'
	+		'[&#x22EF;]'
	+	'</button>'
	);

const	toggleTextSizeHTML = (
		'<button class="larger-text-button" onclick="return toggleTextSize()"'
	+		getTagAttrIfNotEmpty('title', getLocalizedOrEmptyText('larger_text'))
	+	'>'
	+		'<big>'
	+			getLocalizedText('text_size_sample')
	+		'</big>'
	+		'&nbsp;'
	+		'<small>'
	+			getLocalizedText('text_size_sample')
	+		'</small>'
	+	'</button>'
	);

	document.body.innerHTML = (
		'<div class="menu-bar">'
	+		menuHTML
	+	'</div>'
	+	'<div class="main panel row wrap" id="loaded-files-selection"></div>'
	+	'<div class="main panel" id="loaded-files-view"></div>'
	+	'<div class="top-buttons">'
	+		toggleFixedTabWidthHTML
	+		toggleTextSizeHTML
	+	'</div>'
	);

	if (!isStyleIncluded(getAllByClass('panel')[0], 'gap')) {
		document.body.classList.add('no-gap');
	}

	for (const element of getAllByClass('thumbnail')) {

		if (!element.firstElementChild) {
			setImageSrc(element);
		}
	}

const	linkTooltips = [
		['section-link', 'help_section_link'],
		['local-link', 'page_version_link'],
		['external-link', 'external_link'],
	];

	for (const [ className, textKey ] of linkTooltips)
	for (const element of getAllByClass(className)) {

	const	url = element.getAttribute('href');
	const	title = decodeURI(getLocalizedText(textKey, url));

		element.setAttribute('title', title);
	}

	if (LOG_TIMERS) console.timeEnd(logLabel);

//* Enable/disable main menu buttons:

	setWIPstate(false);

//* Add global on-page events:
//* Notes:
//*	"drop" may not work without "dragover".
//*	"keypress" ignores Esc key in some modern browsers.

	addEventListeners(
		window
	,	{
			'beforeunload' : onBeforeUnload
		,	'dragover'     : onPageDragOver
		,	'drop'         : onPageDrop
		,	'keydown'      : onPageKeyDown
		,	'resize'       : onResize
		}
	);

	getOneById('loaded-files-view').addEventListener('click', preventLoadingProjectAutoselect, true);

//* Open or restore state of UI parts:

let	oldSetting;

	if (
		(LS && (oldSetting = LS[LS_KEY_BIG_TEXT]))
		? !FALSY_STRINGS.includes(oldSetting)
		: START_WITH_BIG_TEXT
	) {
		toggleTextSize();
	}

	if (
		(LS && (oldSetting = LS[LS_KEY_FIXED_TAB_WIDTH]))
		? !FALSY_STRINGS.includes(oldSetting)
		: START_WITH_FIXED_TAB_WIDTH
	) {
		toggleFixedTabWidth();
	}

	if (START_WITH_OPEN_FIRST_MENU_TAB) {
		getAllByTag('header')[0].classList.add('show');

		updateDropdownMenuPositions();
	}

//* Ready for user input:

	document.body.classList.remove('loading');
	document.body.classList.add('ready');

	if (LOG_GROUPING) console.groupEnd(logLabelWrap);
	if (LOG_TIMERS_PRECONFIG) console.timeEnd(logLabelWrap);
	if (LOG_ACTIONS) logTime('Init: ready to work.');
}

//* Runtime *------------------------------------------------------------------

if (typeof loadScriptOrFallback !== 'function') {
	document.addEventListener('DOMContentLoaded', initUI, false);
}
