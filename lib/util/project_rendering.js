
'use strict';

//* Page-specific functions: internal, rendering *-----------------------------

function isOptionValueRelevant(project, values, sectionName, listName) {

const	optionName = values[sectionName][listName];

	if (
		REQUIRE_NON_EMPTY_SELECTION
	&&	!optionName
	&&	getProjectOptionParam(project, sectionName, listName, 'required')
	) {
		return false;
	}

	if (
		sectionName === 'separate'
	&&	listName !== 'naming'
	&&	listName !== 'group'
	) {
	const	selectedGroup = values.separate.group;

		if (selectedGroup) {
		const	relevantGroup = getProjectOptionValue(project, sectionName, listName, optionName, 'group');

			if (
				!relevantGroup
			||	selectedGroup !== relevantGroup
			) {
				return false;
			}
		}
	} else {
	const	relevantLayers = getProjectOptionValue(project, sectionName, listName, optionName);

		if (isNonEmptyArray(relevantLayers)) {
			return relevantLayers.some(
				(layer) => getLayerPathVisibilityByValues(project, layer, values, listName)
			);
		}
	}

	return true;
}

function isSelectedOptionRelevant(project, values, sectionName, listName, optionName) {

const	section = values[sectionName];
const	oldOptionName = section[listName];
const	isOptionNameChanged = (oldOptionName !== optionName);

	if (isOptionNameChanged) {
		section[listName] = optionName;
	}

const	result = isOptionValueRelevant(project, values, sectionName, listName);

	if (isOptionNameChanged) {
		section[listName] = oldOptionName;
	}

	return result;
}

function isSetOfValuesOK(project, values) {

	for (const sectionName in values) {
	const	section = values[sectionName];

		for (const listName in section) {
			if (!isOptionValueRelevant(project, values, sectionName, listName)) {
				return false;
			}
		}
	}

	return true;
}

function getSetOfRelevantValues(project, values) {
const	resultSet = {};

	for (const sectionName in values) {
	const	section = values[sectionName];
	const	resultSection = resultSet[sectionName] = {};

		for (const listName in section) {
			resultSection[listName] = (
				isOptionValueRelevant(project, values, sectionName, listName)
				? section[listName]
				: ''
			);
		}
	}

	return resultSet;
}

function selectValueByPos(selectBox, targetPosition) {
	if (
		!selectBox
	||	!selectBox.options
	||	!selectBox.options.length
	) {
		return;
	}

let	newValue = selectBox.value;

	if (targetPosition === 'top') {
		newValue = selectBox.options[0].value;
	} else
	if (targetPosition === 'bottom') {
		newValue = selectBox.options[selectBox.options.length - 1].value;
	} else
	if (targetPosition === 'init') {
		newValue = selectBox.initialValue;
	} else {
		for (const option of selectBox.options)
		if (
			'' === option.value
		||	'' === trim(option.textContent)
		) {
			newValue = option.value;

			break;
		}
	}

	return selectValue(selectBox, newValue);
}

function selectValue(selectBox, newValue) {
	newValue = getJoinedOrEmptyText(newValue);

	if (selectBox.value !== newValue) {
		selectBox.value = newValue;
	}

	updateSelectStyle(selectBox);

	return selectBox.value;
}

function updateSelectStyle(selectBox) {
const	optionItem = getAllByTag('option', selectBox).find(
		(option) => (
			option.selected
		||	option.value === selectBox.value
		)
	);

	if (optionItem) {
		selectBox.style.color = optionItem.style.color || '';
		selectBox.style.backgroundColor = optionItem.style.backgroundColor || '';
	} else {
		selectBox.style.color = '';
		selectBox.style.backgroundColor = '';
	}

//* Set attribute for CSS selectors:

	selectBox.setAttribute(
		'value'
	,	(
			ZERO_PERCENT_EQUALS_EMPTY
		&&	NAME_PARTS_PERCENTAGES.includes(selectBox.getAttribute('data-section'))
		&&	selectBox.value === '0%'
			? '' :
			selectBox.value
		)
	);

	return selectBox.value;
}

function setAllSwitches(project, key, value) {

	for (const checkBox of getAllByType('checkbox', project.container)) {

		if (checkBox.getAttribute('data-switch-type') === key) {
			checkBox.checked = (SWITCH_NAMES_BY_TYPE[key].indexOf(value) > 0);

			updateCheckBox(checkBox);
		}
	}

	if (key !== 'layout') {
		updateFileNaming(project);
	}

	if (key === 'batch') {
		updateBatchCount(project);
	}
}

async function setAllValues(project, targetPosition) {

	for (const selectBox of getAllByTag('select', project.container)) {

		selectValueByPos(selectBox, targetPosition);
	}

	if (
		targetPosition === 'init'
	||	targetPosition === 'empty'
	) {
		for (const checkBox of getAllByType('checkbox', project.container)) {

			checkBox.checked = (
				targetPosition === 'init'
				? checkBox.initialValue
				: false
			);

			updateCheckBox(checkBox);
		}
	}

	await updateBatchCount(project);
	await updateMenuAndShowImage(project);

	updateFileNaming(project);
}

function getSelectedMenuValues(project) {

let	values = project.selectedMenuValues;

	if (values) {
		return values;
	}

	values = getUpdatedMenuValues(project);

	for (const selectBox of getAllByTag('select', project.container)) {

	const	selectValue = selectBox.value;
	const	sectionName = selectBox.getAttribute('data-section');
	const	listName    = selectBox.name;

		values[sectionName][listName] = (
			selectBox.hidden
		||	getPropByNameChain(selectBox, 'options', selectValue, 'hidden')
			? ''
			: selectValue
		);
	}

	return project.selectedMenuValues = values;
}

function getAllMenuValues(project, checkSelectedValue) {
const	values = {};

	for (const selectBox of getAllByTag('select', project.container)) {

	const	sectionName = selectBox.getAttribute('data-section');
	const	listName    = selectBox.name;
	const	optionLists = getOrInitChild(values, sectionName);

		optionLists[listName] = (
			selectBox.noSwitches
		||	(
				checkSelectedValue
			&&	getProjectOptionParam(project, sectionName, listName, 'single')
			)
			? [selectBox.value]
			: getAllByTag('option', selectBox).map((option) => option.value)
		);
	}

	return values;
}

async function getAllValueSets(project, values, startTime, flags) {

	async function goDeeper(optionListIndex) {
	let	isGoingDeeper = true;

	const	[ sectionName, listName, optionNames ] = optionLists[optionListIndex];

		for (const optionName of optionNames) {
			aborted = (
				isStopRequestedAnywhere(thisJob, project)
				|| (
					startTime
				&&	startTime !== project.renderBatchCountStartTime
				)
			);

			if (
				aborted
				|| (
					getOnlyNames
				&&	stopAtMaxCount
				&&	addedCount > MAX_BATCH_PRECOUNT
				)
			) {
				return false;
			}

			valueSetToCheck[sectionName][listName] = optionName;

			if (optionListIndex < maxListIndex) {
				isGoingDeeper = await goDeeper(optionListIndex + 1);
			} else {
				setRenderRootByValues(project, valueSetToCheck);

			const	valueSet = getSetOfRelevantValues(project, valueSetToCheck);
			const	isValid = (
					REQUIRE_NON_EMPTY_SELECTION
					? isSetOfValuesOK(project, valueSet)
					: true
				);

				if (TESTING > 9) console.log(
					[
						'goDeeper:',
						optionListIndex, '/', maxListIndex,
						'=', isValid,
						':', addedCount, 'added',
					].join(' '), [
						JSON.stringify(valueSetToCheck),
						JSON.stringify(valueSet),
					]
				);

				if (
					ADD_PAUSE_AT_INTERVALS
				&&	lastPauseTime + PAUSE_WORK_INTERVAL < getTimeNow()
				) {
					updateProjectOperationProgress(
						project
					,	'project_status_counting_batch'
					,	addedCount
					,	maxPossibleCount
					);

					updateMenuBatchCount(
						project
					,	addedCount
					,	maxPossibleCount
					);

					await pause(PAUSE_WORK_DURATION);

					lastPauseTime = getTimeNow();
				}

				if (!isValid) continue;

			const	fileName = getKeyForValueSet(project, valueSet);

				if (getOnlyNames) {
					if (addToListIfNotYet(valueSets, fileName)) {
						++addedCount;
					}
				} else
				if (!(fileName in valueSets)) {
					valueSets[fileName] = valueSet;

					++addedCount;
				}
			}
		}

		return isGoingDeeper;
	}

const	{
		getOnlyNames,
		stopAtMaxCount,
		checkSelectedValue,

	} = getNonNullOrEmptyObject(flags);

	if (!isNonNullObject(values)) {
		values = getAllMenuValues(project, checkSelectedValue);
	}

const	optionLists = [];
const	valueSetToCheck = {};
let	valueSets = getOnlyNames ? [] : {};
let	aborted = false;
let	addedCount = 0;
let	maxListIndex = 0;
let	maxPossibleCount = 1;
let	section, optionNames, lastPauseTime;

	for (const sectionName in values) if (section = values[sectionName])
	for (const listName in section) if (optionNames = section[listName]) {

		optionLists.push([ sectionName, listName, optionNames ]);

		maxPossibleCount *= optionNames.length;
	}

	if (
		getOnlyNames
	&&	stopAtMaxCount
	&&	maxPossibleCount > MAX_BATCH_PRECOUNT
	) {
		return null;
	}

const	thisJob = { startTime, optionLists };
	pendingJobs.add(thisJob);

	if (optionLists.length > 0) {
		maxListIndex = optionLists.length - 1;

		for (const sectionName in values) {
			valueSetToCheck[sectionName] = {};
		}

		if (TESTING > 9) console.log(
			'getAllValueSets:',
			valueSetToCheck,
			optionLists.map(String),
		);

		if (ADD_PAUSE_AT_INTERVALS) {
			lastPauseTime = startTime || getTimeNow();
		}

		if (! await goDeeper(0)) {
			valueSets = getOnlyNames ? null : {};
		}
	}

	pendingJobs.delete(thisJob);

	if (aborted) {
		return;
	}

	setRenderRootByValues(project, null);

	return valueSets;
}

async function getAllValueSetsCount(project, values, startTime) {
const	valueSets = await getAllValueSets(
		project
	,	values
	,	startTime
	,	{
			'getOnlyNames' : true,
			'checkSelectedValue' : true,
			'stopAtMaxCount' : MAX_BATCH_PRECOUNT && MAX_BATCH_PRECOUNT > 0,
		}
	);

	if (typeof valueSets === 'undefined') {
		return;
	}

	if (valueSets === null) {
		return '{too_many}';
	}

	return valueSets.length;
}

function getUpdatedMenuValues(project, updatedValues) {
	setRenderRootByValues(project, updatedValues);

const	values = {};

	for (const selectBox of getAllByTag('select', project.container)) {

//* 1) check current selected values:

	const	sectionName   = selectBox.getAttribute('data-section');
	const	listName      = selectBox.name;
	const	selectedValue = selectBox.value || '';

	let	hide = false;

//* 2) hide irrelevant options:

		if (updatedValues && updatedValues !== true) {
		let	fallbackValue = '';
		let	selectedValueHidden = false;
		let	allHidden = true;

			for (const option of selectBox.options) {

			const	optionName = option.value || '';
			const	hide = !isSelectedOptionRelevant(project, updatedValues, sectionName, listName, optionName);

				if (hide) {
					if (optionName === selectedValue) {
						selectedValueHidden = true;
					}
				} else {
					if (
						optionName.length > 0
					&&	fallbackValue.length === 0
					) {
						fallbackValue = optionName;
					}
				}
				if (!hide && optionName) {
					allHidden = false;
				}
				if (!option.hidden === hide) {
					option.hidden = option.disabled = hide;
				}
			}

			hide = (allHidden ? 'none' : '');

			selectValue(selectBox, (
				!hide && selectedValueHidden
				? fallbackValue
				: selectedValue
			));

		const	container = getThisOrParentByClass(selectBox, matchClassOption) || selectBox.parentNode;
		const	style = container.style;

			if (style.display != hide) {
				style.display = hide;
			}

			selectBox.hidden = allHidden;
		}

//* 3) get new values after update:

	const	section = getOrInitChild(values, sectionName);
	const	newSelectedValue = selectBox.value;

		section[listName] = (
			!hide
		&&	trim(listName).length > 0
		&&	trim(newSelectedValue).length > 0
			? newSelectedValue
			: ''
		);
	}

	setRenderRootByValues(project, null);

	return (
		updatedValues
		? values
		: getUpdatedMenuValues(project, values)
	);
}

function getOrCreateReusableHeap(project) {
let	uint8array = project.renderingBuffer;

	if (!uint8array) {
	const	realSize = project.width * project.height * 4 * 3;	//* <- 2 RGBA pixel buffers + 1 Alpha mask (as RGBA too for convenience)
	const	paddedSize = nextValidHeapSize(realSize);
	const	buffer = new ArrayBuffer(paddedSize);

		uint8array = project.renderingBuffer = new Uint8Array(buffer);
	}

	return uint8array;
}

async function drawImageOrColor(project, ctx, img, blendMode, opacity, mask, invertMask) {
let	canvas = null;

	if (ctx) {
		if (isCanvasElement(ctx)) {
			canvas = ctx;
			ctx = canvas.getContext('2d');
		} else
		if (isNonNullObject(ctx)) {
			canvas = ctx.canvas;
		}
	}

	if (typeof opacity === 'undefined') opacity = 1;
	if (typeof blendMode === 'undefined') blendMode = BLEND_MODE_NORMAL;

	if (
		canvas
	&&	img
	&&	opacity > 0
	) {
	const	w = canvas.width;
	const	h = canvas.height;

		function drawImageOrColorInside(img) {
			if (
				isImageElement(img)
			||	isCanvasElement(img)
			) {
				ctx.drawImage(img, orz(img.left), orz(img.top));
			} else
			if (
				img.join
			||	img.split
			) {
				ctx.fillStyle = getColorTextFromArray(img);
				ctx.fillRect(0,0, w,h);
			}
		}

		async function tryBlendingEmulation(blendMode) {

			async function tryEmulation(callback) {
			let	logLabelWrap, logLabel, testPrefix;

				if (TESTING_RENDER) {
					console.log(
						'tryBlendingEmulation:', blendMode, [
							'opacity:', opacity,
							mask ? 'callback with mask' : 'callback'
						]
					);

					if (LOG_TIMERS) {
						logLabelWrap = (
							blendMode
						+	': '
						+	getJoinedNames(project.rendering.nestedLayers)
						);

						console.time(logLabelWrap);
						if (LOG_GROUPING) console.group(logLabelWrap);
						console.time(logLabel = blendMode + ': loading image data');
					}
				}

//* Get pixels of layer below (B):

				if (TESTING_RENDER) {
					testPrefix = 'tryBlendingEmulation: ' + blendMode + ', ';

					await addDebugImage(
						project
					,	canvas
					,	testPrefix + 'layer below'
					,	'brown'
					);
				}

			const	dataBelow = ctx.getImageData(0,0, w,h);
			const	rgbaBelow = dataBelow.data;

//* Get pixels of layer above (A):

			let	isCanvasChanged = false;
			let	dataAbove;
			let	rgbaAbove;

				if (isImageData(img)) {
					dataAbove = img;

					if (TESTING_RENDER) await addDebugImage(
						project
					,	dataAbove
					,	testPrefix + 'image data above'
					,	'orange'
					);
				} else {
					isCanvasChanged = true;

					ctx.globalCompositeOperation = BLEND_MODE_NORMAL;
					ctx.globalAlpha = 1;
					ctx.clearRect(0,0, w,h);
					ctx.globalAlpha = (isTransition ? 1 : opacity);

					drawImageOrColorInside(img);

					if (TESTING_RENDER) await addDebugImage(
						project
					,	canvas
					,	testPrefix + 'layer above at ' + (ctx.globalAlpha * 100) + '%'
					,	'orange'
					);

					dataAbove = ctx.getImageData(0,0, w,h);
				}

				if (isImageData(dataAbove)) {
					rgbaAbove = dataAbove.data;
				}

//* Get pixels of transition mask (M):

			let	dataMask;
			let	rgbaMask;

				if (isImageData(mask)) {
					dataMask = (
						invertMask
						? getImageDataInvertAlpha(mask)
						: mask
					);

					if (TESTING_RENDER) await addDebugImage(
						project
					,	dataMask
					,	testPrefix + 'mask image data'
					,	'violet'
					);
				} else
				if (isTransition) {
					isCanvasChanged = true;

					ctx.globalCompositeOperation = BLEND_MODE_NORMAL;
					ctx.globalAlpha = 1;
					ctx.clearRect(0,0, w,h);
					ctx.globalAlpha = opacity;

					drawImageOrColorInside(mask || DEFAULT_MASK_FILL_COLOR);

					if (TESTING_RENDER) await addDebugImage(
						project
					,	canvas
					,	testPrefix + 'mask at ' + (ctx.globalAlpha * 100) + '%'
					,	'violet'
					);

					if (invertMask) {
						ctx.globalCompositeOperation = BLEND_MODE_INVERT;
						ctx.globalAlpha = 1;

						drawImageOrColorInside(DEFAULT_MASK_FILL_COLOR);

						if (TESTING_RENDER) await addDebugImage(
							project
						,	canvas
						,	testPrefix + 'mask inverted'
						,	'violet'
						);
					}

					dataMask = ctx.getImageData(0,0, w,h);
				}

				if (isImageData(dataMask)) {
					rgbaMask = dataMask.data;
				}

//* Compute resulting pixels linearly into dataBelow, and save result back onto canvas:

				if (TESTING_RENDER && LOG_TIMERS) {
					console.timeEnd(logLabel);
					console.time(logLabel = blendMode + ': running calculation');
				}

			const	isDone = callback(rgbaAbove, rgbaBelow, rgbaMask);

				if (TESTING_RENDER && LOG_TIMERS) {
					console.timeEnd(logLabel);
					console.time(logLabel = blendMode + ': saving result to canvas');
				}

				if (
					isDone
				||	isCanvasChanged
				) {
					ctx.putImageData(dataBelow, 0,0);
				}

				if (TESTING_RENDER && LOG_TIMERS) {
					console.timeEnd(logLabel);
					if (LOG_GROUPING) console.groupEnd(logLabelWrap);
					console.timeEnd(logLabelWrap);
				}

				return isDone;
			}

			function usingAsmJS(rgbaAbove, rgbaBelow, rgbaMask) {

				if (!rgbaAbove || !rgbaBelow) {
					return false;
				}

				try {
				const	arrayLength = rgbaAbove.length;
				const	uint8array = getOrCreateReusableHeap(project);
				const	env = null;
				const	heap = uint8array.buffer;
				const	compute = CompositionModule(window, env, heap);

					uint8array.set(rgbaBelow, 0);
					uint8array.set(rgbaAbove, arrayLength);

					if (rgbaMask) {
						uint8array.set(rgbaMask, arrayLength << 1);
					}

					compute[functionName](arrayLength);
					rgbaBelow.set(uint8array.subarray(0, arrayLength));

					return true;

				} catch (error) {
					logError(error, arguments);
				}
			}

//* Try computing in asm.js:

		let	functionName;

			if (
				CompositionModule
			&&	(
					(
						functionNameByBlendMode
					&&	(functionName = functionNameByBlendMode[blendMode])
					) || (
						compositionFunctionNames
					&&	compositionFunctionNames.includes(functionName = getBlendModeFunctionName(blendMode))
					)
				)
			&&	await tryEmulation(usingAsmJS)
			) {
				return true;
			}
		}

		ctx.globalCompositeOperation = blendMode;

	const	ctxBlendMode = ctx.globalCompositeOperation;
	const	isTransition = !!(
			mask
		||	blendMode === BLEND_MODE_FADE_IN
		||	blendMode === BLEND_MODE_FADE_OUT
		);

//* Use native JS blending if available, or emulation fails/unavailable:

		if (
			ctxBlendMode === blendMode
		||	! await tryBlendingEmulation(blendMode)
		) {
			if (TESTING && ctxBlendMode !== blendMode) console.error('blendMode:', [ blendMode, 'fallback:', ctxBlendMode ]);

			ctx.globalAlpha = opacity;

			drawImageOrColorInside(img);
		}

		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = BLEND_MODE_NORMAL;
	}

	return canvas;
}

function getPaddedImageData(referenceImageData, method, threshold, dimensions) {

	function addPadding(referenceImageData, dimensions) {

		function addRoundPadding(r) {
		const	paddingRadius = Math.abs(orz(r));
		const	pixelsAround = Math.ceil(paddingRadius);
		const	startDistance = (isMethodMin ? -Infinity : +Infinity);

			for (let resultY = h; resultY--;) next_result_pixel:
			for (let resultX = w; resultX--;) {

			const	resultByteIndex = getAlphaDataIndex(resultX, resultY, w);
			let	resultDistance = startDistance;

				look_around:
				for (let referenceY, dy = -pixelsAround; dy <= pixelsAround; ++dy) if ((referenceY = resultY + dy) >= 0 && referenceY < h) next_pixel_around:
				for (let referenceX, dx = -pixelsAround; dx <= pixelsAround; ++dx) if ((referenceX = resultX + dx) >= 0 && referenceX < w) {

				const	referenceAlpha = referencePixels[getAlphaDataIndex(referenceX, referenceY, w)];

					if (referenceAlpha <= threshold) {
						continue next_pixel_around;
					}

				const	referenceDistance = getDistance(dx, dy) + 1 - referenceAlpha/MAX_CHANNEL_VALUE;

					if (isMethodMin) {
						if (referenceDistance < paddingRadius) {
							if (resultDistance < referenceDistance) {
								resultDistance = referenceDistance;
							}
						} else {
							resultPixels[resultByteIndex] = MIN_CHANNEL_VALUE;
							continue next_result_pixel;
						}
					} else {
						if (referenceDistance > paddingRadius) {
							if (resultDistance > referenceDistance) {
								resultDistance = referenceDistance;
							}
						} else {
							resultPixels[resultByteIndex] = MAX_CHANNEL_VALUE;
							continue next_result_pixel;
						}
					}
				}

			const	resultDistanceFloor = Math.floor(resultDistance);

				resultPixels[resultByteIndex] = (
					resultDistanceFloor > paddingRadius
					? MIN_CHANNEL_VALUE
					: (MAX_CHANNEL_VALUE * (1 + resultDistanceFloor - resultDistance))
				);
			}
		}

		function addBoxPadding(x,y) {
		const	pixelsAroundX = Math.ceil(Math.abs(orz(x)));
		const	pixelsAroundY = Math.ceil(Math.abs(orz(y)));
		const	startAlpha = (isMethodMin ? MAX_CHANNEL_VALUE : MIN_CHANNEL_VALUE);

			for (let resultY = h; resultY--;) next_result_pixel:
			for (let resultX = w; resultX--;) {

			const	resultByteIndex = getAlphaDataIndex(resultX, resultY, w);
			let	resultAlpha = startAlpha;

				look_around:
				for (let referenceY, dy = -pixelsAroundY; dy <= pixelsAroundY; ++dy) if ((referenceY = resultY + dy) >= 0 && referenceY < h) next_pixel_around:
				for (let referenceX, dx = -pixelsAroundX; dx <= pixelsAroundX; ++dx) if ((referenceX = resultX + dx) >= 0 && referenceX < w) {

				const	referenceAlpha = referencePixels[getAlphaDataIndex(referenceX, referenceY, w)];

					if (referenceAlpha <= threshold) {
						continue next_pixel_around;
					}

					if (isMethodMin) {
						if (resultAlpha > referenceAlpha) {
							resultAlpha = referenceAlpha;
						}

						if (resultAlpha === MIN_CHANNEL_VALUE) {
							break look_around;
						}
					} else {
						if (resultAlpha < referenceAlpha) {
							resultAlpha = referenceAlpha;
						}

						if (resultAlpha === MAX_CHANNEL_VALUE) {
							break look_around;
						}
					}
				}

				resultPixels[resultByteIndex] = resultAlpha;
			}
		}

	const	resultImageData = new ImageData(w,h);
	const	resultPixels = resultImageData.data;
	const	referencePixels = referenceImageData.data;

		(
			dimensions.length > 1
			? addBoxPadding
			: addRoundPadding
		) (...dimensions);

		return resultImageData;
	}

	function subtractPadding(referenceImageData, dimensions) {
		return getImageDataInvertAlpha(
			addPadding(
				getImageDataInvertAlpha(referenceImageData)
			,	dimensions
			)
		);
	}

	if (!referenceImageData) {
		return null;
	}

const	w = referenceImageData.width;
const	h = referenceImageData.height;
const	isMethodMin = (method === 'min');
const	[ paddingX, paddingY ] = dimensions;

	if (dimensions.length > 1) {
		if ((paddingX < 0) !== (paddingY < 0)) {
			if (paddingX < 0) {
				return addPadding(subtractPadding(referenceImageData, [ paddingX, 0 ]), [ 0, paddingY ]);
			} else {
				return addPadding(subtractPadding(referenceImageData, [ 0, paddingY ]), [ paddingX, 0 ]);
			}
		}
	}

	if (paddingX < 0) {
		return subtractPadding(referenceImageData, dimensions);
	} else {
		return addPadding(referenceImageData, dimensions);
	}
}

function padCanvas(ctx, padding) {

	function addPaddingByDimensions(...dimensions) {
		dimensions = dimensions.filter(
			(dimension) => isNonNullObject(dimension)
		);

	const	isHollow = dimensions.every(
			(dimension) => (typeof dimension.in !== 'undefined')
		);

	const	resultImageData = getPaddedImageData(
			referenceImageData
		,	method
		,	threshold
		,	dimensions.map((dimension) => dimension.out)
		);

		ctx.putImageData(resultImageData, 0,0);

		if (isHollow) {
		const	cutImageData = getPaddedImageData(
				referenceImageData
			,	method
			,	threshold
			,	dimensions.map((dimension) => dimension.in)
			);

			ctx.globalAlpha = 1;
			ctx.globalCompositeOperation = BLEND_MODE_CUT;

			ctx.drawImage(getCanvasFromImageData(cutImageData), 0,0);

			ctx.globalCompositeOperation = BLEND_MODE_NORMAL;
		}
	}

	if (
		!isNonNullObject(ctx)
	||	!isNonNullObject(padding)
	) {
		return;
	}

const	{ method, dimensions } = padding;

	if (
		!method
	||	!dimensions
	) {
		return;
	}

const	threshold = Math.abs(orz(padding.threshold));
const	isBox = ('x' in dimensions);

	if (isCanvasElement(ctx)) {
		ctx = ctx.getContext('2d');
	}

const	w = ctx.canvas.width;
const	h = ctx.canvas.height;
const	referenceImageData = ctx.getImageData(0,0, w,h);

	if (isBox) {
		addPaddingByDimensions(dimensions.x, dimensions.y)
	} else {
		addPaddingByDimensions(dimensions.radius)
	}
}

function makeCanvasOpaqueAndGetItsMask(project, ctx) {
	if (project.rendering) {
		++project.rendering.layersBatchCount;
	}

	if (isCanvasElement(ctx)) {
		ctx = ctx.getContext('2d');
	}

const	canvas = cre('canvas');
const	w = canvas.width  = ctx.canvas.width;
const	h = canvas.height = ctx.canvas.height;
const	img = ctx.getImageData(0,0, w,h);

	canvas.getContext('2d').putImageData(img, 0,0);

	for (
	let	data = img.data
	,	index = data.length - 1;
		index >= 0;
		index -= 4
	) {
		data[index] = MAX_CHANNEL_VALUE;
	}

	ctx.putImageData(img, 0,0);

	return canvas;
}

function scrollToDebugImage(target) {
	target = eventStop(event, FLAG_EVENT_STOP_IMMEDIATE).target;

	if (isImageElement(target)) {
		target.scrollIntoView(true);
	}
}

async function addDebugImage(project, imageSource, comment, highLightColor) {
	if (
		TESTING_RENDER
	&&	isNonNullObject(imageSource)
	) {
	const	container = (
			project
			? project.renderDebugContainer || project.renderContainer
			: document.body
		);

	let	canvas, img, src;

		try {
			if (isImageElement(imageSource)) {
				img = getImageElementFromSrc(imageSource.src);
			} else {
				if (isImageData(imageSource)) {
					canvas = getCanvasFromImageData(imageSource);
				} else {
					canvas = imageSource.canvas || imageSource;
				}

				if (isCanvasElement(canvas)) {
					if (img = await getImagePromiseFromCanvasToBlob(canvas)) {
						// URL.revokeObjectURL(img.src);
						// setTimeout(() => URL.revokeObjectURL(img.src), 12345);
					} else {
						img = getImageElementFromSrc(canvas.toDataURL());
					}
				}
			}
		} catch (error) {
			console.error(error);
		}

		if (
			isImageElement(img)
		&&	img.src
		) {
			img.alt = comment;

			if (project) {
			const	PR = project.rendering || DUMMY_EMPTY_ARRAY;
			const	layers = PR.nestedLayers || DUMMY_EMPTY_ARRAY;
			const	layer = layers[layers.length - 1] || PR.lastNestedLayer || DUMMY_EMPTY_ARRAY;

				img.title = [
					'blending step number: ' + PR.blendingStepsCount
				,	'debug image number: ' + (++PR.debugImagesCount)
				,	'render name: ' + PR.fileName
				,	'render nesting level: ' + layers.length
				,	'render nesting path: ' + getJoinedNames(layers)
				,	'layer nesting path: ' + getLayerPathText(layer)
				,	'layer name: ' + (layer ? (layer.nameOriginal || layer.name) : layer)
				,	'comment: ' + comment
				].join(TITLE_LINE_BREAK);
			} else {
				img.title = comment;
			}

			if (highLightColor) {
				img.style.borderColor = highLightColor;
				img.style.boxShadow = '3px 3px ' + highLightColor;
			}

			img.setAttribute('onclick', 'scrollToDebugImage(this)');

			container.appendChild(img);

			return img;
		}

		if (TESTING_RENDER_CACHE || TESTING > 1) console.error('addDebugImage failed:', [
			'arguments:', arguments,
			'canvas:', canvas,
			'img:', img,
			'src:', src,
		]);
	}
}

async function setMergedImage(project, img, layer, canIgnoreColors) {
	if (CACHE_UNALTERABLE_FOLDERS_MERGED) {
		if (CACHE_UNALTERABLE_IMAGES_TRIMMED) {
			img = getCroppedCanvasCopy(project, img) || img;
		}

		if (img = await getImagePromiseFromCanvasToBlob(img, project)) {

			cleanupObjectTree(
				layer
			,	CLEANUP_PROJECT_LAYERS_RECURSIVE_KEYS
			,	CLEANUP_PROJECT_LAYERS_MERGED_CACHE_KEYS
			);

			layer[
				canIgnoreColors
				? 'mergedImageToRecolor'
				: 'mergedImage'
			] = img;

			project.mergedImages.push(img);

			if (TESTING_RENDER_CACHE || TESTING > 1) console.log('Set merged branch image:', layer);

			if (TESTING_RENDER_CACHE) {
				img.onclick = del;
				img.title = [
					getLayerPathText(layer)
				,	'merged branch image: ' + img.width + 'x' + img.height + ', click to remove'
				].join(TITLE_LINE_BREAK);

				if (typeof img.top !== 'undefined') {
					img.title = [
						img.title
					,	'x = ' + img.left
					,	'y = ' + img.top
					].join(TITLE_LINE_BREAK);
				}

				document.body.append(img);
			}
		}

		return img;
	}
}

function getCroppedCanvasCopy(project, img) {
const	crop = getAutoCropArea(img);

	if (TESTING > 1) console.log('Crop area:', crop);

	if (
		isNonNullObject(crop)
	&&	crop.width > 0
	&&	crop.height > 0
	&&	(
			crop.width < img.width
		||	crop.height < img.height
		)
	) {
	const	canvas = getNewCanvasForImage(project, crop);
	const	ctx = canvas.getContext('2d');
		ctx.drawImage(img, -crop.left, -crop.top);

		if (TESTING_RENDER_CACHE || TESTING > 1) console.log('Cropped image on canvas:', canvas);

		if (TESTING_RENDER_CACHE) {
			canvas.onclick = del;
			canvas.title = 'cropped image: ' + canvas.width + 'x' + canvas.height + ', click to remove';

			if (typeof canvas.top !== 'undefined') {
				canvas.title = [
					canvas.title
				,	'x = ' + canvas.left
				,	'y = ' + canvas.top
				].join(TITLE_LINE_BREAK);
			}

			document.body.append(canvas);
		}

		return canvas;
	}
}

function getNewCanvasForProject(project) {
	if (project.rendering) {
		++project.rendering.layersBatchCount;
	}

const	canvas = cre('canvas');

	canvas.width  = project.width;
	canvas.height = project.height;

	return canvas;
}

function getNewCanvasForImage(project, img) {
	if (project.rendering) {
		++project.rendering.layersBatchCount;
	}

const	canvas = cre('canvas');
const	size = getImageContentSize(img);

	canvas.top    = orz(img.top);
	canvas.left   = orz(img.left);
	canvas.width  = orz(size.width)  || project.width;
	canvas.height = orz(size.height) || project.height;

	return canvas;
}

function getCanvasCopy(project, img) {
	if (!isNonNullObject(img)) {
		return null;
	}

const	canvas = getNewCanvasForImage(project, img);
const	ctx = canvas.getContext('2d');

	if (isCanvasElement(img)) {
		ctx.putImageData(getImageDataFromCanvasOrImage(img), 0,0);
	} else {
		ctx.drawImage(img, 0,0);
	}

	return canvas;
}

function getCanvasFlipped(project, img, flipSide, flags) {
	if (!isNonNullObject(img)) {
		return null;
	}

	if (!flipSide) {
		return (
			flags && flags.isCopyNeeded
			? getCanvasCopy(project, img)
			: img
		);
	}

const	canvas = getNewCanvasForImage(project, img);
const	ctx = canvas.getContext('2d');

	ctx.save();

//* Flip: https://stackoverflow.com/a/3129152

	if (flipSide & FLAG_FLIP_HORIZONTAL) {
		ctx.translate(canvas.width, 0);
		ctx.scale(-1, 1);
	}

	if (flipSide & FLAG_FLIP_VERTICAL) {
		ctx.translate(0, canvas.height);
		ctx.scale(1, -1);
	}

	ctx.drawImage(img, 0,0);

//* Restore: https://stackoverflow.com/a/42856420

	ctx.restore();

	return canvas;
}

function getCanvasFilledOutsideOfImage(project, imgOrLayer, fillValue) {
let	imgElement, imgSize;

	fillValue = Math.max(MIN_CHANNEL_VALUE, Math.min(MAX_CHANNEL_VALUE, orz(fillValue)));

	if (isNonNullObject(imgOrLayer)) {

		imgElement = getPropByAnyOfNamesChain(imgOrLayer, 'img');

		if (
			isImageElement(imgElement)
		||	isCanvasElement(imgElement)
		) {
			imgSize = getImageContentSize(imgElement);
		} else {
			imgElement = null;
		}

		if (
			!fillValue
		||	(
				isNonNullObject(imgOrLayer)
			&&	!imgOrLayer.left && !imgElement.left
			&&	!imgOrLayer.top  && !imgElement.top
			&&	isNonNullObject(imgSize)
			&&	(!imgSize.width  || imgSize.width  === project.width)
			&&	(!imgSize.height || imgSize.height === project.height)
			)
		) {
			return imgElement;
		}
	}

	if (fillValue) {
	const	canvas = getNewCanvasForProject(project);
	const	ctx = canvas.getContext('2d');

	const	flatColorData = new ImageData(canvas.width, canvas.height);
		flatColorData.data.fill(fillValue);

		ctx.putImageData(flatColorData, 0,0);

		if (imgElement) {
		const	w = orz(getPropFromAnySource('width',  imgOrLayer, imgSize, project));
		const	h = orz(getPropFromAnySource('height', imgOrLayer, imgSize, project));
		const	x = orz(getPropFromAnySource('left',   imgOrLayer, imgElement));
		const	y = orz(getPropFromAnySource('top',    imgOrLayer, imgElement));

			ctx.clearRect(x,y, w,h);
			ctx.drawImage(imgElement, x,y);
		}

		return canvas;
	}

	return imgElement;
}

async function getCanvasBlended(project, imgBelow, imgAbove, mode, maskOpacity) {
const	canvas = getNewCanvasForProject(project);
const	ctx = canvas.getContext('2d');

	if (imgBelow) await drawImageOrColor(project, ctx, imgBelow);
	if (imgAbove) await drawImageOrColor(project, ctx, imgAbove, mode || BLEND_MODE_CLIP, maskOpacity);

	return canvas;
}

async function getCanvasColored(project, values, listName, img) {
let	canvas, color;
const	selectedColors = project.rendering.colors;

	if (selectedColors) {
		if (listName in selectedColors) {
			color = selectedColors[listName];
		} else {
		const	optionalColors = getSelectedOptionValue(project, values, 'colors', listName);

			if (optionalColors) {
				for (const layer of optionalColors)
				if (
					layer.isColor
				&&	getLayerPathVisibilityByValues(project, layer, values, listName)
				) {
					color = selectedColors[listName] = getPropByAnyOfNamesChain(layer, 'color', 'img', 'layer');

					break;
				}
			}
		}
	}

	if (color) {
		canvas = await getCanvasBlended(
			project
		,	(img || color)
		,	(img ? color : null)
		);
	}

	return canvas || img;
}

async function getMaskIntersection(project, ...masks) {
let	resultMask;

	for (const mask of masks) if (mask) {
		if (resultMask) {
		const	intersectedMask = await getCanvasBlended(project, resultMask, mask, BLEND_MODE_MASK);

			if (TESTING_RENDER) await addDebugImage(
				project
			,	intersectedMask
			,	[
					'mask = getCanvasBlended: ' + BLEND_MODE_MASK
				,	'oldResult = ' + resultMask
				,	'addedMask = ' + mask
				,	'newResult = ' + intersectedMask
				].join(TITLE_LINE_BREAK)
			,	'lightblue'
			);

			resultMask = intersectedMask;
		} else {
			resultMask = mask;
		}
	}

	return resultMask;
}

function getProjectOptionValue(project, sectionName, listName, ...optionName) {
	return getPropByNameChain(project, 'options', sectionName, listName, 'items', ...optionName);
}

function getProjectOptionParam(project, sectionName, listName, ...optionName) {
	return getPropByNameChain(project, 'options', sectionName, listName, 'params', ...optionName);
}

function getSelectedOptionValue(project, values, sectionName, listName) {
const	selectedName = getPropByNameChain(values, sectionName, listName);
const	selectedValue = getProjectOptionValue(project, sectionName, listName, selectedName);

	return selectedValue;
}

function getSelectedMenuValue(project, sectionName, listName, defaultValue) {
const	selectBox = getAllByTag('select', project.container).find(
		(selectBox) => (
			sectionName === selectBox.getAttribute('data-section')
		&&	listName === selectBox.name
		)
	);

	if (selectBox) {
	const	selectedValue = selectBox.value;

		if (isNotEmptyString(selectedValue)) {
			return selectedValue;
		}
	}

	return defaultValue;
}

function isLayerVisibleByCopyPaste(project, layer, values, listName) {

	if (layer.isCopySource) {
	const	aliases = layer.params.copypaste.copy;

		if (
			isNonEmptyArray(aliases)
		&&	aliases.some(
				(alias) => (
					getPropByNameChain(project, 'layersCopyPasteTargetsByAlias', alias)
				||	DUMMY_EMPTY_ARRAY
				).some(
					(targetLayer) => getLayerPathVisibilityByValues(project, targetLayer, values, listName)
				)
			)
		) {
			return true;
		}
	}

	return false;
}

function getLayerPathVisibilityByValues(project, layer, values, listName) {
	if (TESTING && !(isNonNullObject(layer) && layer.params)) {
		console.error('getLayerPathVisibilityByValues: No params, maybe not a layer:', [ project, layer, values, listName ]);
	}

const	renderingRootLayer = project.renderingRootLayer;
const	renderingRootGroup = project.renderingRootGroup;

//* Experimental branch (pretty useless), checking layers in backward order (not really):

	if (layer.params.check_order === 'up') {
	let	layers = getLayerVisibilityChain(layer);

		if (renderingRootLayer) {
		const	checkFromIndex = layers.indexOf(renderingRootLayer) + 1;

			if (checkFromIndex) {
				layers = layers.slice(checkFromIndex);
			} else {
			const	noRenderRoot = layers.find((layer) => layer.isGlobalNoRender);

				if (noRenderRoot) {
				const	noRenderIndex = layers.indexOf(noRenderRoot) + 1;

					if (noRenderIndex) {
						layers = layers.slice(noRenderIndex);
					}
				} else {
					return false;
				}
			}
		}

		for (
		let	layerIndex = layers.length;
			layerIndex--;
		) {
		const	layer = layers[layerIndex];

			if (isLayerVisibleByCopyPaste(project, layer, values, listName)) {
				return true;
			}
		}

		if (layers.some(
			(layer) => !getLayerVisibilityByValues(project, layer, values, listName)
		)) {
			return false;
		}
	} else {
		do {
			if (
				layer.isGlobalNoRender
			||	renderingRootLayer === layer
			||	renderingRootGroup === getParentLayer(layer)
			) {
				return true;
			}

			if (!getLayerVisibilityByValues(project, layer, values, listName)) {
				return false;
			}

			if (isLayerVisibleByCopyPaste(project, layer, values, listName)) {
				return true;
			}
		} while (layer = getLayerVisibilityParent(layer));

		if (renderingRootLayer) {
			return false;
		}
	}

	return true;
}

function getLayerVisibilityByValues(project, layer, values, listName) {

	function skipByFunc(layer, callback, isNot) {
		return (
			layer.names
			? (
				isNot
				? layer.names.some ((name) => callback(name, isNot))
				: layer.names.every((name) => callback(name, isNot))
			)
			: callback(layer.name, isNot)
		);
	}

	function skipByAnyName(listName) {
	const	selectedName = getPropByNameChain(values, layer.type, listName) || '';

		return (!layer.params.not === !selectedName);
	}

	function skipBySpecificName(optionName, isNot) {

		function skipByListName(listName) {
		const	selectedName = getPropByNameChain(values, parent.type, listName) || '';

			return (optionName === selectedName) === isNot;
		}

		return skipByFunc(parent, skipByListName, isNot);
	}

	function getOpacityByAnyName() {
	let	maxOpacity = -1;
	let	unselectable = false;

		if (listName) {
		const	opacity = getSelectedOptionValue(project, values, 'opacities', listName);

			if (isRealNumber(opacity)) {
				maxOpacity = opacity;
			} else {
				unselectable = true;
			}
		} else
		for (const listName of layer.names) {
		const	opacity = getSelectedOptionValue(project, values, 'opacities', listName);

			if (isRealNumber(opacity)) {
				if (maxOpacity < opacity) maxOpacity = opacity;
				if (maxOpacity >= 1) break;
			} else {
				unselectable = true;
			}
		}

		return (
			maxOpacity < 0
			? (isVisible ? layer.opacity : 0)
			: (unselectable ? 1 : maxOpacity)
		);
	}

//* Skip by explicit name or param:

	if (layer.isSkipped) {
		return 0;
	}

//* Skip not selected parts:

const	isRenderingRoot = (layer === project.renderingRootLayer);
let	isVisible = !!(
		isRenderingRoot
	||	layer.isVisible
	||	layer.isVisibilityOptional
	||	layer.copyPastedTo
	||	layer.params.skip_render
	);

	if (
		isRenderingRoot
	||	layer.copyPastedTo
	) {
		return getOpacityByAnyName();
	}

	if (layer.isOnlyForOneSide) {
	const	selectedName = getPropBySameNameChain(values, 'side');

		if (layer.params.side !== selectedName) {
			return 0;
		} else {
			isVisible = true;
		}
	}

	if (layer.isOptionIfAny) {
		if (skipByFunc(layer, skipByAnyName)) {
			return 0;
		} else {
			isVisible = true;
		}
	}

const	parent = layer.optionParent;

	if (parent) {
	const	isNot = (!layer.params.not !== !parent.params.not);

		if (skipByFunc(layer, skipBySpecificName, isNot)) {
			return 0;
		} else {
			isVisible = true;
		}
	}

//* Skip fully transparent:

	return getOpacityByAnyName();
}

function cleanUpCopyPasteLinks(layers) {
const	key = 'copyPastedTo';

	if (isArray(layers))
	for (const layer of layers)
	if (
		isNonNullObject(layer)
	&&	key in layer
	) {
	const	pasteTargets = layer[key];

		if (pasteTargets) {

			if (TESTING > 1 || TESTING_RENDER) console.log(
				'Layers rendered, cleanup copypaste:', [
					'layer:', layer,
					'pasted to:', pasteTargets,
				]
			);

			layer[key] = null;
		}

		delete layer[key];
	}
}

async function getRenderByValues(project, values, nestedLayersBatch, renderParams) {

	async function renderOneLayer(layer) {

		async function onOneLayerDone() {
			if (
				ADD_PAUSE_AT_INTERVALS
			&&	PR.lastPauseTime + PAUSE_WORK_INTERVAL < getTimeNow()
			) {
				updateProjectLoadedImagesCount(project);

				await pause(PAUSE_WORK_DURATION);

				PR.lastPauseTime = getTimeNow();
			}

			PR.nestedLayers.pop();
		}

	const	PR = project.rendering;
		PR.lastNestedLayer = layer;
		PR.nestedLayers.push(layer);
		PR.nestedLevelMax = Math.max(
			PR.nestedLevelMax
		,	PR.nestedLayers.length
		);

		if (TESTING > 9) console.log(
			'Rendering nested layer at:'
		,	PR.nestedLayers.length
		,	getJoinedNames(PR.nestedLayers)
		,	PR.nestedLayers
		);

	const	{
			baseImageBefore,
			clippingGroupWIP,
			ignoreColors,
			skipCopyPaste,

		} = renderParams;

	const	{ names, params } = layer;

	const	isLogicOnly = !!params.if_only;
	const	backward = (
			layer.isOrderedBySide
		&&	isBackSide
		);

	const	flipSide = orz(
			backward
			? layer.flipSide
			: 0
		);

	let	addedCopyPaste = 0;
	let	clippingGroupResult = false;
	let	clippingGroupLayers;

//* Step over clipping group to render or skip at once:

		if (
			!clippingGroupWIP
		&&	!ignoreColors
		&&	(layer.parent !== layersToRenderOne)
		) {
			clippingGroupLayers = [];

		let	siblingIndex = indexToRender;
		let	siblingLayer;

			while (
				(siblingIndex-- > 0)
			&&	(siblingLayer = layersToRender[siblingIndex])
			&&	siblingLayer.isClipped
			&&	siblingLayer.clippingLayer
			) {
				clippingGroupLayers.push(siblingLayer);
			}

			if (clippingGroupLayers.length > 0) {
				indexToRender = siblingIndex + 1;

				clippingGroupLayers.reverse();
				clippingGroupLayers.push(layer);

				clippingGroupResult = true;
			}
		}

//* Skip not visible, not selected, etc:

	let	opacity = getLayerVisibilityByValues(project, layer, values);

		if (!opacity) {
			return await onOneLayerDone();
		}

//* Skip unrelated to alpha composition when getting mask for padding:

	let	blendMode = layer.blendMode;

		if (ignoreColors) {
			if (regLayerBlendModeClip.test(blendMode)) {
				return await onOneLayerDone();
			}

			if (!regLayerBlendModeAlpha.test(blendMode)) {
				blendMode = BLEND_MODE_NORMAL;
			}

			if (
				layer.isClipped
			&&	layer.clippingLayer
			&&	blendMode === BLEND_MODE_NORMAL
			) {
				return await onOneLayerDone();
			}
		} else {
			if (
				clippingGroupWIP
			&&	layer === bottomLayer
			) {
				blendMode = BLEND_MODE_NORMAL;
			}
		}

//* Start rendering:

	let	isImageBeforeReused = false;
	let	imageToAddOrBlend;
	let	imageBeforeSubContext;
	let	canvasForSubContext;
	let	clippingMaskForSubContext;

		if (
			!currentLevelCanvas
		&&	(currentLevelCanvas = renderParams.baseCanvas)
		) {
			currentLevelContext = currentLevelCanvas.getContext('2d');

			if (TESTING_RENDER) {
				await addDebugImage(
					project
				,	currentLevelCanvas
				,	'currentLevelCanvas = renderParams.baseCanvas: ' + currentLevelCanvas
				,	'green'
				);
			}
		}

//* Render clipping group as separate batch:

		if (clippingGroupResult) {
			imageToAddOrBlend = await getRenderByValues(
				project
			,	values
			,	clippingGroupLayers
			,	{
					ignoreColors
				,	skipCopyPaste
				,	'clippingGroupWIP' : true
				}
			);

			if (TESTING_RENDER) await addDebugImage(
				project
			,	imageToAddOrBlend
			,	'imageToAddOrBlend = getRenderByValues: clippingGroupResult'
			,	'cyan'
			);
		} else

//* Get a flat color fill, using the first non-empty value found in associated lists:

		if (
			!isLogicOnly
		&&	layer.isColorList
		) {
			for (const listName of names) {
				if (imageToAddOrBlend = await getCanvasColored(
					project
				,	values
				,	listName
				)) {
					break;
				}
			}
		} else {

//* Get unskipped layers in this folder:

		let	groupMaskLayers;
		let	layers = layer.layers;

			if (isNonEmptyArray(layers)) {
				layers = layers.filter(isLayerRendered);	//* <- use a mutable array copy

//* Skip preexisting top masks:

				if (layer.isMaskGenerated) {
					while (isLayerGroupMasked(layers)) {
						layers.shift();
					}
				} else {

//* Take away top masks to put back on top after reverse:

					while (isLayerGroupMasked(layers)) {
						(groupMaskLayers || (groupMaskLayers = [])).push(layers.shift());
					}
				}

				if (backward) {
					layers.reverse();
				}
			} else {
				layers = null;
			}

//* Add copypasted layers to subqueue:

		let	layerGroupsByType;

			if (skipCopyPaste !== layer)
			for (const pasteType of PARAM_KEYWORDS_PASTE) {
			const	aliasesToPaste = getPropByNameChain(params, 'copypaste', pasteType);

				if (isNonEmptyArray(aliasesToPaste))
				for (const alias of aliasesToPaste) {
				const	linkedLayers = getPropByNameChain(project, 'layersCopyPasteSourcesByAlias', alias);

					if (isNonEmptyArray(linkedLayers))
					for (const linkedLayer of linkedLayers)
					if (!linkedLayer.copyPastedTo) {	//* <- no nested recursion

						++addedCopyPaste;

						getOrInitChild(
							layerGroupsByType || (layerGroupsByType = {})
						,	pasteType
						,	Array
						).push(linkedLayer);

						getOrInitChild(
							linkedLayer
						,	'copyPastedTo'
						,	Array
						).push(layer);
					}
				}
			}

//* Define order of copypasted subqueue:

			if (addedCopyPaste) {
				layers = [
					layer.isLayerFolder
				&&	(
						!layers
					||	!layer.isUnalterable		//* <- add subcontext to merge for caching
					||	layer.isPassThrough
					)
					? layers
					: layer
				];

				for (const pasteType of PARAM_KEYWORDS_PASTE) {
				const	subGroup = layerGroupsByType[pasteType];

					if (subGroup) {
						if (pasteType.includes('below')) {
							layers.push(subGroup);
						} else {
							layers.unshift(subGroup);
						}
					}
				}

				if (backward) {
					layers.reverse();
				}
			}

//* Get layer/folder/batch as flat image:

			if (isNonEmptyArray(layers)) {

				if (groupMaskLayers) {
					layers.unshift(groupMaskLayers);
				}

				layers = (
					getFlatArray(layers)
					.filter(arrayFilterNonEmptyValues)
					.filter(arrayFilterUniqueValues)
				);

//* Passthrough mode:
//*	If folder is to be recolored, ignore passthrough and any color blending inside.
//*	If nothing was rendered below, ignore passthrough, render normally.
//*	In trivial cases, simply render the folder content in its parent's context.
//*	In complicated cases,
//*		interpolate render state between before and after trivial-case rendering
//*		using mask x opacity as transition value map.

			const	isToRecolor = (
					ignoreColors
				||	names.some(
						(listName) => (
							listName in colors
						&&	colors[listName]
						)
					)
				);

				if (
					!isToRecolor
				&&	layer.isPassThrough
				) {
				const	isPassThroughAndClippingBase = (
						indexToRender > 0
					&&	layer.isVirtualFolder	//* <- TODO: blending modes and non-virtual folders
					&&	layer === layersToRender[indexToRender - 1].clippingLayer
					);

				const	isPassThroughAndIsolatedAlpha = (
						layer.isIsolatedAlpha
					// &&	layers.some(isLayerClippedOrMask)
					);

					if (
						flipSide
					||	isPassThroughAndClippingBase
					||	isPassThroughAndIsolatedAlpha
					||	blendMode !== BLEND_MODE_NORMAL
					||	opacity != 1
					||	layer.mask
					||	layer.isMaskGenerated
					) {
						canvasForSubContext = getCanvasFlipped(
							project
						,	currentLevelCanvas
						,	flipSide
						,	FLAG_RENDER_LAYER_COPY
						);

						if (TESTING_RENDER) await addDebugImage(
							project
						,	canvasForSubContext
						,	'canvasForSubContext = getCanvasFlipped: flipSide = ' + flipSide
						,	'gold'
						);

						if (isPassThroughAndIsolatedAlpha) {

							isImageBeforeReused = (
								baseImageBefore
							&&	!flipSide
							&&	layer === bottomLayer
							);

							imageBeforeSubContext = (
								isImageBeforeReused
								? baseImageBefore
								: (
									getImageDataFromCanvasOrImage(canvasForSubContext)
								||	getCanvasCopy(project, canvasForSubContext)
								)
							);

							if (TESTING_RENDER) await addDebugImage(
								project
							,	imageBeforeSubContext
							,	'imageBeforeSubContext = ' + (
									isImageBeforeReused
									? 'renderParams.baseImageBefore: ' + baseImageBefore
									: 'getCanvasCopy: ' + imageBeforeSubContext
								)
							,	(
									isImageBeforeReused
									? 'tan'
									: 'limegreen'
								)
							);
						}

						if (regLayerBlendModeClip.test(blendMode)) {

							clippingMaskForSubContext = makeCanvasOpaqueAndGetItsMask(
								project
							,	canvasForSubContext
							);

							if (TESTING_RENDER) await addDebugImage(
								project
							,	canvasForSubContext
							,	'clippingMaskForSubContext = makeCanvasOpaqueAndGetItsMask'
							,	'blue'
							);
						}
					} else {
						layersToRender = (
							layersToRender.slice(0, indexToRender)
							.concat(layers)
							.concat(layersToRender.slice(indexToRender))
						);

						indexToRender += layers.length;

						return await onOneLayerDone();
					}
				}

//* Render folder contents, isolated or based on result before passthrough:

			const	canSaveMergedImage = (
					layer.isUnalterable
				&&	!addedCopyPaste
				);

				if (
					canSaveMergedImage
				&&	(imageToAddOrBlend = (
						isToRecolor
						? layer.mergedImage || layer.mergedImageToRecolor
						: layer.mergedImage
					))
				) {
					if (TESTING_RENDER) await addDebugImage(
						project
					,	imageToAddOrBlend
					,	(
							imageToAddOrBlend === layer.mergedImage
							? 'imageToAddOrBlend = mergedImage'
							: 'imageToAddOrBlend = mergedImageToRecolor'
						)
					,	'tan'
					);
				} else
				if (
					imageToAddOrBlend = await getRenderByValues(
						project
					,	values
					,	layers
					,	{
							'baseCanvas' : canvasForSubContext
						,	'baseImageBefore' : imageBeforeSubContext
						,	'skipCopyPaste' : (addedCopyPaste ? layer : false)
						,	'ignoreColors' : isToRecolor
						}
					)
				) {
					if (TESTING_RENDER) await addDebugImage(
						project
					,	imageToAddOrBlend
					,	'imageToAddOrBlend = getRenderByValues: subfolder content'
					,	'palegreen'
					);

					if (canSaveMergedImage) {
						await setMergedImage(
							project
						,	imageToAddOrBlend
						,	layer
						,	isToRecolor
						);
					}
				}

				cleanUpCopyPasteLinks(layers);
			} else

//* Not a folder, not a stack of copypaste:

			if (!layer.isLayerFolder) {
				imageToAddOrBlend = await getOrLoadFixedImage(project, layer);

				if (TESTING_RENDER && imageToAddOrBlend) await addDebugImage(
					project
				,	imageToAddOrBlend
				,	'imageToAddOrBlend = getOrLoadFixedImage: layer content'
				+	', x = ' + imageToAddOrBlend.left
				+	', y = ' + imageToAddOrBlend.top
				);
			}
		}

		if (imageToAddOrBlend) {
		let	clippingMask;

			if (clippingGroupResult) {
				opacity = 1;
			} else {

//* Get mask of neighbour content, rendered before or after this layer:

				if (layer.isMaskGenerated) {
				const	paddings = (
						names
						.map(
							(listName) => getSelectedOptionValue(
								project
							,	values
							,	'paddings'
							,	listName
							)
						)
						.filter(arrayFilterNonEmptyValues)
					);

					if (paddings.length > 0) {
						clippingMask = await getRenderByValues(
							project
						,	values
						,	layersToRender.slice(0, indexToRender)	//* <- content after/above this layer
						,	FLAG_RENDER_IGNORE_COLORS		//* <- only care about alpha channel
						);

						if (TESTING_RENDER) await addDebugImage(
							project
						,	clippingMask
						,	'clippingMask = getRenderByValues: current folder content above, colors ignored'
						,	'darkgray'
						);

//* Apply padding to generated mask:

						if (clippingMask) {
							for (const padding of paddings) {
								padCanvas(clippingMask, padding);

								if (TESTING_RENDER) await addDebugImage(
									project
								,	clippingMask
								,	'clippingMask = padCanvas: ' + JSON.stringify(padding)
								,	'lightblue'
								);
							}
						}
					}
				} else

//* Get mask defined in the document:

				if (clippingMask = layer.mask) {
				const	maskFillOutside = orz(clippingMask.fillOutside);
				const	maskImage = await getOrLoadFixedImage(project, clippingMask);

					if (TESTING_RENDER && maskImage) await addDebugImage(
						project
					,	maskImage
					,	'clippingMask = getOrLoadFixedImage: layer mask'
					+	', x = ' + maskImage.left
					+	', y = ' + maskImage.top
					);

					clippingMask = getCanvasFilledOutsideOfImage(
						project
					,	maskImage
					,	maskFillOutside
					);

					if (TESTING_RENDER) await addDebugImage(
						project
					,	clippingMask
					,	'clippingMask = getCanvasFilledOutsideOfImage: ' + maskFillOutside
					,	'lightblue'
					);
				}

				if (canvasForSubContext) {

//* Flip mask to match current buffer:

					if (
						clippingMask
					&&	flipSide
					) {
						clippingMask = getCanvasFlipped(
							project
						,	clippingMask
						,	flipSide
						);

						if (TESTING_RENDER) await addDebugImage(
							project
						,	clippingMask
						,	'clippingMask = getCanvasFlipped: ' + flipSide
						,	'gold'
						);
					}
				} else

//* Apply mask to layer:

				if (clippingMask) {
					imageToAddOrBlend = await getCanvasBlended(
						project
					,	imageToAddOrBlend
					,	clippingMask
					,	BLEND_MODE_MASK
					);

					++PR.blendingStepsCount;

					if (TESTING_RENDER) await addDebugImage(
						project
					,	imageToAddOrBlend
					,	'imageToAddOrBlend = getCanvasBlended: clippingMask'
					,	'red'
					);

					clearCanvasBeforeGC(clippingMask);
				}

//* Apply color to layer:

				if (
					!ignoreColors
				&&	!isLogicOnly
				&&	!layer.isColorList	//* <- already got selected color fill
				) {
					for (const listName of names) {
						imageToAddOrBlend = await getCanvasColored(
							project
						,	values
						,	listName
						,	imageToAddOrBlend
						);

						++PR.blendingStepsCount
					}
				}

//* Flip layer:

				if (flipSide) {
					imageToAddOrBlend = getCanvasFlipped(
						project
					,	imageToAddOrBlend
					,	flipSide
					);

					if (TESTING_RENDER) await addDebugImage(
						project
					,	imageToAddOrBlend
					,	'imageToAddOrBlend = getCanvasFlipped: ' + flipSide
					,	'gold'
					);
				}
			}

		const	isLayerMaskedOrFaded = (
				clippingMask
			||	opacity != 1
			);

//* Prepare current buffer to add layer onto:

			if (!currentLevelContext) {
				currentLevelCanvas = getNewCanvasForProject(project);
				currentLevelContext = currentLevelCanvas.getContext('2d');
			}

			if (canvasForSubContext) {

//* Apply stored mask to the blended clipping group content:

				if (clippingMaskForSubContext) {
					await drawImageOrColor(
						project
					,	imageToAddOrBlend
					,	clippingMaskForSubContext
					,	BLEND_MODE_MASK
					);

					++PR.blendingStepsCount;

					if (TESTING_RENDER) await addDebugImage(
						project
					,	imageToAddOrBlend
					,	'drawImageOrColor: clippingMask = clippingMaskForSubContext'
					,	'red'
					);

					clearCanvasBeforeGC(clippingMaskForSubContext);
				}

//* Apply mask to result of passthrough subfolder:

				if (isLayerMaskedOrFaded) {
				const	alphaMode = BLEND_MODE_FADE_IN;

					await drawImageOrColor(
						project
					,	currentLevelContext
					,	imageToAddOrBlend
					,	alphaMode
					,	opacity
					,	clippingMask
					);

					++PR.blendingStepsCount;

					if (TESTING_RENDER) await addDebugImage(
						project
					,	currentLevelCanvas
					,	[
							'drawImageOrColor: ' + alphaMode
						,	'opacity = ' + opacity
						,	'clippingMask = ' + clippingMask
						].join(TITLE_LINE_BREAK)
					,	'magenta'
					);

					clearCanvasBeforeGC(clippingMask);
					clearCanvasBeforeGC(imageToAddOrBlend);
				} else {
					clearCanvasBeforeGC(currentLevelCanvas);

					currentLevelCanvas = imageToAddOrBlend;
					currentLevelContext = currentLevelCanvas.getContext('2d');
				}

				if (!isImageBeforeReused) {
					clearCanvasBeforeGC(imageBeforeSubContext);
				}
			} else {

//* Apply mask inside passthrough subfolder:

				if (
					baseImageBefore
				&&	regLayerBlendModeMask.test(blendMode)
				) {
				const	invertMask = (blendMode === BLEND_MODE_MASK);
				const	alphaMode = BLEND_MODE_FADE_OUT;

					await drawImageOrColor(
						project
					,	currentLevelContext
					,	baseImageBefore
					,	alphaMode
					,	opacity
					,	imageToAddOrBlend
					,	invertMask
					);

					++PR.blendingStepsCount;

					if (TESTING_RENDER) await addDebugImage(
						project
					,	currentLevelCanvas
					,	[
							'drawImageOrColor: ' + alphaMode
						,	'blendMode = ' + blendMode
						,	'opacity = ' + opacity
						,	'clippingMask = ' + imageToAddOrBlend
						,	'invertMask = ' + invertMask
						,	'baseImageBefore = ' + baseImageBefore
						].join(TITLE_LINE_BREAK)
					,	'magenta'
					);
				} else

//* Draw merged isolated subfolder or a single layer onto current buffer:

				{
					await drawImageOrColor(
						project
					,	currentLevelContext
					,	imageToAddOrBlend
					,	blendMode
					,	opacity
					);

					++PR.blendingStepsCount;

					if (TESTING_RENDER) await addDebugImage(
						project
					,	currentLevelCanvas
					,	'drawImageOrColor: ' + blendMode
					,	(
							blendMode === BLEND_MODE_NORMAL ? null :
							regLayerBlendModeClip.test(blendMode) ? 'cyan' :
							regLayerBlendModeMask.test(blendMode) ? 'deeppink' :
							regLayerBlendModeAlpha.test(blendMode) ? 'pink' :
							null
						)
					);
				}

				clearCanvasBeforeGC(imageToAddOrBlend);
			}

			++project.rendering.layersApplyCount;

//* Store the mask of the clipping group:

			if (
				clippingGroupWIP
			&&	layer === bottomLayer
			) {
				clippingGroupMask = makeCanvasOpaqueAndGetItsMask(project, currentLevelContext);

				if (TESTING_RENDER) await addDebugImage(
					project
				,	currentLevelCanvas
				,	'clippingGroupMask = makeCanvasOpaqueAndGetItsMask'
				,	'blue'
				);
			}
		}

		return await onOneLayerDone();
	}

	if (
		!project
	||	!project.layers
	||	isStopRequestedAnywhere(project)
	) {
		return;
	}

	if (project.loading) {
		if (LOG_ACTIONS) logTime('getRenderByValues - skipped while loading project.');

		return;
	}

	if (!isNonNullObject(renderParams)) {
		renderParams = {};
	}

let	layer, layersToRenderOne;

	if (project.rendering) {
		if (nestedLayersBatch) {
			++project.rendering.layersBatchCount;
		} else {
			if (LOG_ACTIONS) logTime('getRenderByValues - skipped while rendering: no layers in sub-batch.');

			return;
		}
	} else {
		if (layer = setRenderRootByValues(project, values)) {
			layersToRenderOne = (project.renderingRootGroup || project).layers;

			if (!layersToRenderOne.includes(layer)) {
				if (LOG_ACTIONS) logTime('getRenderByValues - skipped before starting: separate layer not found.');

				setRenderRootByValues(project, null);

				return;
			}
		}

	const	startTime = getTimeNow();

		project.rendering = {
			startTime
		,	'lastPauseTime' : startTime
		,	'fileName' : getFileNameByValues(project, values)
		,	'blendingStepsCount' : 0
		,	'debugImagesCount' : 0
		,	'layersApplyCount' : 0
		,	'layersBatchCount' : 1
		,	'nestedLevelMax' : 0
		,	'nestedLayers' : []
		,	'colors' : {}
		};
	}

const	PR = project.rendering;

let	layersToRender = (
		layersToRenderOne
	||	nestedLayersBatch
	||	project.layers
	).filter(isLayerRendered);

let	indexToRender = layersToRender.length - 1;
let	indexToStop = 0;

const	bottomLayer = layersToRender[indexToRender];
const	isBackSide = (getPropBySameNameChain(values, 'side') === 'back');
const	colors = getPropByNameChain(values, 'colors') || {};

	if (
		!ADD_PAUSE_BEFORE_EACH_LAYER
	&&	ADD_PAUSE_BEFORE_EACH_FOLDER
	) {
		await pause(1);
	}

//* Start rendering layer batch:

	if (TESTING_RENDER) {
		project.renderDebugContainer = cre('div', project.renderDebugContainer || project.renderContainer);
		project.renderDebugContainer.className = 'render-debug-nested-level';
	}

	if (layersToRenderOne) {
		indexToStop = layersToRenderOne.indexOf(layer);
		indexToRender = indexToStop;
	}

let	clippingGroupMask;
let	currentLevelCanvas;
let	currentLevelContext;

	for (
		; indexToRender >= indexToStop
		; indexToRender--
	) if (layer = layersToRender[indexToRender]) {

		if (ADD_PAUSE_BEFORE_EACH_LAYER) {
			await pause(1);
		}

		if (isStopRequestedAnywhere(project)) {

			currentLevelCanvas =
			currentLevelContext = null;

			break;
		}

		await renderOneLayer(layer);
	}

	cleanUpCopyPasteLinks(layersToRender);

//* End of layer batch.

	if (
		currentLevelCanvas
	&&	currentLevelContext
	) {

//* Apply stored mask to the blended clipping group content:

		if (clippingGroupMask) {
			await drawImageOrColor(
				project
			,	currentLevelContext
			,	clippingGroupMask
			,	BLEND_MODE_MASK
			);

			++PR.blendingStepsCount;

			if (TESTING_RENDER) await addDebugImage(
				project
			,	currentLevelCanvas
			,	'drawImageOrColor: clippingMask = clippingGroupMask'
			,	'red'
			);

			clearCanvasBeforeGC(clippingGroupMask);
		}
	}

	if (TESTING_RENDER && project.renderDebugContainer) {
		project.renderDebugContainer = project.renderDebugContainer.parentNode;
	}

//* End of layer tree:

	if (!nestedLayersBatch) {
	const	renderingTime = getTimeNow() - PR.startTime;
	const	renderName = PR.fileName;

		if (isStopRequestedAnywhere(project)) {

			currentLevelCanvas =
			currentLevelContext = null;

			if (LOG_ACTIONS) logTime(
				'getRenderByValues - stopped by request after '
			+	(renderingTime / 1000)
			+	' seconds spent.'
			,	renderName
			);
		} else
		if (currentLevelCanvas) {
			currentLevelCanvas.renderingTime = renderingTime;

			if (LOG_ACTIONS) logTime(
				'"' + project.fileName + '" rendered in '
			+	[	PR.layersBatchCount + ' canvas elements'
				,	PR.layersApplyCount + ' layers applied'
				,	PR.blendingStepsCount + ' blending steps'
				,	PR.nestedLevelMax + ' max nesting levels'
				,	(renderingTime / 1000) + ' seconds'
				,	'subtitle'
				].join(', ')
			,	renderName
			);
		} else {
			if (LOG_ACTIONS) logTime(
				'getRenderByValues - visible layers not found.'
			,	renderName
			);
		}

		updateProjectLoadedImagesCount(project);
		setRenderRootByValues(project, null);
		project.rendering = null;
	}

	return currentLevelCanvas;
}

function isOptionSingle(params) {
	return (
		params.single
	||	!(params.batched || params.batch)
	);
}

function isOptionOmitable(params) {
	return (
		params.omitable
	||	!(params.unomitable || params.no_single)
	);
}

function isOptionPrefixed(params) {
	return (
		params.prefixed
	||	!(params.unprefixed || params.no_prefix)
	);
}

function isOptionOptional(params) {
	return (
		(params.optional && !params.required)
	// ||	(params.multi_select &&	params.multi_select.min <= 0)
	);
}

function getFileNameByValues(project, values, flags) {

	function getColoredHTMLOrPlainText(content, colorIndex) {
		return (
			addColorsWithHTML
		&&	content.length > 0
			? (
				'<span class="'
				+	NAME_PARTS_COLORED_CLASSES[orz(colorIndex)]
				+ '">'
				+ (
					colorIndex
					? content.replace(regSanitizeFileName, '_')
					: content
				)
				+ '</span>'
			)
			: content
		);
	}

	function getProcessedSectionName(sectionName) {

		function getProcessedListName(listName) {
		const	params = getProjectOptionParam(project, sectionName, listName);

			if (
				params
			&&	params.skipInStorageKeys
			) {
				return;
			}

		let	optionName = section[listName] || '';

			if (isForStorageKey) {
				return listName + '=' + optionName;
			}

			if (!optionName.length) {
				return;
			}

			if (params) {
				if (params.skipInFileNames) {
					return;
				}

				if (
					FILE_NAME_OMIT_SINGLE_OPTIONS
				&&	checkSelectedValue
				&&	isOptionOmitable(params)
				&&	isOptionSingle(params)
				) {
					return;
				}

				if (skipDefaultPercent) {
					if (sectionName === 'zoom') {
					const	zoomPercentage = orz(optionName);

						if (
							zoomPercentage === 100
						||	zoomPercentage <= 0
						) {
							return;
						}
					}

					if (
						ZERO_PERCENT_EQUALS_EMPTY
					&&	NAME_PARTS_PERCENTAGES.includes(sectionName)
					&&	orz(optionName) === 0
					) {
						return;
					}
				}

				if (
					sectionName === 'separate'
				&&	values.separate.naming === 'equal'
				) {
				const	optionItem = getProjectOptionValue(project, sectionName, listName, optionName);

					if (isNonNullObject(optionItem)) {
					const	newName = (
							optionItem.group
							? optionItem.group + '='
							: ''
						) + optionItem.layer.name;

						if (newName) {
							optionName = newName;
						}
					}
				}

				if (
					FILE_NAME_ADD_PARAM_KEY
				&&	isOptionPrefixed(params)
				) {
					return (
						getColoredHTMLOrPlainText(listName, 1)
					+	'='
					+	getColoredHTMLOrPlainText(optionName, 2)
					);
				}
			}

			return getColoredHTMLOrPlainText(optionName, 2);
		}

	const	section = values[sectionName];

		if (!section) {
			return;
		}

		return (
			(
				isForStorageKey
				? (
					Object
					.keys(section)
					.filter(arrayFilterNonEmptyValues)
					.sort()
				)
				: listNamesBySection[sectionName]
			)
			.map(getProcessedListName)
			.filter(arrayFilterNonEmptyValues)
			.map(getFormattedFileNamePart)
			.join(NAME_PARTS_SEPARATOR)
		);
	}

	if (!isNonNullObject(values)) {
		values = getUpdatedMenuValues(project);
	}

const	{
		addColorsWithHTML,
		checkSelectedValue,
		isForStorageKey,
		skipDefaultPercent,

	} = getNonNullOrEmptyObject(flags);

const	{
		sectionNames,
		listNamesBySection,

	} = project.namePartsOrder;

	return getColoredHTMLOrPlainText(
		(
			isForStorageKey
			? NAME_PARTS_ORDER
			: sectionNames
		)
		.map(getProcessedSectionName)
		.filter(arrayFilterNonEmptyValues)
		.join(NAME_PARTS_SEPARATOR)
	);
}

function getFileNameByValuesToSave(project, values, flags) {

const	joinedPartsText = (
		[
			project.baseName
		,	getFileNameByValues(
				project
			,	values
			,	flags || FLAG_FILENAME_TO_SAVE
			)
		]
		.filter(arrayFilterNonEmptyValues)
		.join(NAME_PARTS_SEPARATOR)
	);

	return (
		flags && flags.addColorsWithHTML
		? joinedPartsText
		: joinedPartsText.replace(regSanitizeFileName, '_')
	);
}

function getKeyForValueSet(project, values) {

	return getFileNameByValuesToSave(
		project
	,	values
	,	FLAG_FILENAME_AS_KEY
	);
}

async function getOrCreateRender(project, render) {
	if (!isNonNullObject(render)) {
		render = {};
	}

const	values    = render.values    || (render.values = getUpdatedMenuValues(project));
const	refValues = render.refValues || (
		render.refValues = getPatchedObject(
			values
		,	(
				isNotEmptyString(getPropBySameNameChain(values, 'autocrop'))
				? replaceJSONpartsForCropRef
				: replaceJSONpartsForZoomRef
			)
		)
	);
const	refName   = render.refName   || (render.refName   = getKeyForValueSet(project, refValues));
const	fileName  = render.fileName  || (render.fileName  = getKeyForValueSet(project, values));
const	img       = render.img       || (render.img       = await getOrCreateRenderedImage(project, render));

	if (img) {
		img.alt =
		img.fileNameToSave =
		render.fileNameToSave = (
			getFileNameByValuesToSave(project, values)
		+	dotExt(img.type || 'png')
		);

		img.title = img.fileNameToSave + img.subtitle;
	}

	return render;
}

async function getOrCreateRenderedImage(project, render) {

	function getAndCacheRenderedImageElementPromise(canvas, fileName) {
		return getImagePromiseFromCanvasToBlob(canvas, project).then(
			(img) => {
				if (!isNonNullObject(img)) {
					return null;
				}

			const	msec = canvas.renderingTime;

				img.alt =
				img.name = fileName + dotExt(img.type || 'png');
				img.subtitle = (
					TITLE_LINE_BREAK
				+	'('
				+		img.width + 'x' + img.height
				+		(
							typeof msec === 'undefined'
							? '' :
							', ' + getLocalizedText('render_took_time', msec / 1000)
						)
				+	')'
				);

				img.title = img.name + img.subtitle;

				prerenders[fileName] = img;

				return img;
			}
		).catch(catchPromiseError);
	}

	if (!isNonNullObject(render)) {
		render = await getOrCreateRender(project);
	}

let	img = render.img;

	if (img) {
		return img;
	}

const	prerenders = getOrInitChild(project, 'renders');
const	fileName = render.fileName;

	if (fileName in prerenders) {
		return prerenders[fileName];
	}

//* Let UI update before creating new image:

	await pause(1);

	if (isStopRequestedAnywhere(project)) {
		return;
	}

const	values = render.values;
const	refName = render.refName;

	img = prerenders[refName];

	if (!img) {
		if (fileName === refName) {
		const	canvas = await getRenderByValues(project, values);

			if (canvas) {
				img = await getAndCacheRenderedImageElementPromise(canvas, refName);
				render.canvas = canvas;
			} else
			if (isStopRequestedAnywhere(project)) {
				return;
			} else {
				prerenders[fileName] = null;
			}
		} else {
			render = { 'values' : render.refValues };
			render = await getOrCreateRender(project, render);
			img = render.img;
		}
	}

	if (isStopRequestedAnywhere(project)) {
		return;
	}

let	zoomPercentage;

	if (
		img
	&&	(zoomPercentage = orz(getPropBySameNameChain(values, 'zoom')))
	&&	zoomPercentage > 0
	&&	zoomPercentage !== 100
	) {
	const	zoomRatio = zoomPercentage / 100;
	const	canvas = cre('canvas');
	const	ctx = canvas.getContext('2d');
	const	w = canvas.width  = Math.max(1, Math.round(zoomRatio * project.width));
	const	h = canvas.height = Math.max(1, Math.round(zoomRatio * project.height));

		ctx.drawImage(img, 0,0, w,h);

		img = await getAndCacheRenderedImageElementPromise(canvas, fileName);
		render.canvas = canvas;
	}

let	autocrop, crop;

	if (
		img
	&&	isNotEmptyString(autocrop = getPropBySameNameChain(values, 'autocrop'))
	&&	isNonNullObject(crop = getAutoCropArea(img, autocrop))
	) {
		if (
			crop.width > 0
		&&	crop.height > 0
		) {
		const	cropValues = getPatchedObject(values, replaceJSONpartsForCropRef);
		const	cropRefName = getKeyForValueSet(project, cropValues);

		const	cropId = [
				'x=' + crop.left
			,	'y=' + crop.top
			,	'w=' + crop.width
			,	'h=' + crop.height
			].join(',');

			cropValues.autocrop = { 'autocrop' : cropId };

		const	cropName = getKeyForValueSet(project, cropValues);
		const	fullSize = getImageContentSize(img);

			if (cropName in prerenders) {
				img = prerenders[fileName] = prerenders[cropName];
			} else
			if (
				crop.width  < fullSize.width
			||	crop.height < fullSize.height
			) {
			const	canvas = cre('canvas');
			const	ctx = canvas.getContext('2d');
			const	w = canvas.width  = crop.width;
			const	h = canvas.height = crop.height;

				ctx.drawImage(img, -crop.left, -crop.top);

				img = prerenders[cropName] = await getAndCacheRenderedImageElementPromise(canvas, fileName);
				render.canvas = canvas;
			} else
			if (cropRefName in prerenders) {
				img = prerenders[fileName] = prerenders[cropName] = prerenders[cropRefName];
			} else {
				prerenders[fileName] = prerenders[cropName] = img;
			}
		} else {
			prerenders[fileName] = null;
		}
	}

	return img;
}

function getNewLineOptionLists(options) {
const	optionsForNewLines = {};

	for (const sectionName in options) {
	const	section = options[sectionName];

		for (const listName in section) {
		const	optionList = section[listName];

			if (getPropByNameChain(optionList, 'params', 'newline')) {
			const	listNames = getOrInitChild(optionsForNewLines, sectionName, Array);
				addToListIfNotYet(listNames, listName);
			}
		}
	}

	return optionsForNewLines;
}

function getNewLineSubcontainer(container, values, options) {
	if (!values || !options) {
		return container;
	}

	for (const sectionName in options) {
	const	section = options[sectionName];

		for (const listName of section) {
		const	optionName = getPropByNameChain(values, sectionName, listName);

			if (optionName !== null) {
			const	optionId = [
					sectionName
				,	listName
				,	optionName
				].join('\n');

			let	element = getChildByAttr(container, 'data-option-id', optionId);

				if (!element) {
					element = cre('div', container);
					element.setAttribute('data-option-id', optionId);
				}

				container = element;
			}
		}
	}

	return container;
}

async function renderAll(project, flags) {
	setWIPstate(true, project);

const	{
		saveToFile,
		saveToZipFile,

	} = flags = getNonNullOrEmptyObject(flags);

	if (
		saveToZipFile
	&&	! await loadLibOnDemandPromise('zip.js')
	) {
		return;
	}

	if (
		!saveToFile
	&&	!saveToZipFile
	) {
		flags.showOnPage = true;
	}

	project.renderBatchCountStartTime = null;

const	logLabel = 'Render all: ' + project.fileName;
	if (LOG_TIMERS) console.time(logLabel);
	if (LOG_GROUPING) console.group(logLabel);

const	startTime = getTimeNow();
const	values = project.renderBatchSelectedOptions || (project.renderBatchSelectedOptions = getAllMenuValues(project, true));
const	valueSets = project.renderBatchSelectedSets || (project.renderBatchSelectedSets = await getAllValueSets(project, values));

	if (
		isNonNullObject(valueSets)
	&&	!isStopRequestedAnywhere(project)
	) {
		await renderBatch(project, flags, startTime, values, valueSets);
	}

	if (LOG_GROUPING) console.groupEnd(logLabel);
	if (LOG_TIMERS) console.timeEnd(logLabel);

	if (TESTING > 1) console.log('trackList:', [ getTrackListFromProject(project), project ]);

	setWIPstate(false, project);
}

async function renderBatch(project, flags, startTime, values, valueSets) {
let	lastPauseTime = getTimeNow();

const	{
		asOneJoinedImage,
		imageType,
		saveToFile,
		saveToZipFile,
		showOnPage,

	} = getNonNullOrEmptyObject(flags);

const	needWaitBetweenDL = (
		saveToFile
	&&	!saveToZipFile
	&&	!asOneJoinedImage
	);

const	renderedImages = [];
const	optionsForNewLines = getNewLineOptionLists(project.options);
const	setsCountTotal = Object.keys(valueSets).length;

	await updateBatchCount(project, values, setsCountTotal);

let	setsCountWithoutPause = 0;
let	setsCount = 0;
let	totalTime = 0;
let	pauseAtIntervals = (ADD_PAUSE_AT_INTERVALS ? PAUSE_WORK_DURATION : 0);
let	batchContainer, subContainer;

	updateProjectOperationProgress(
		project
	,	'project_status_rendering_batch'
	,	setsCount
	,	setsCountTotal
	);

	if (showOnPage) batchContainer = getEmptyRenderContainer(project); else
	if (asOneJoinedImage) batchContainer = cre('div');

	if (LOG_ACTIONS) logTime(
		'"' + project.fileName + '"'
	+	' started rendering ' + setsCountTotal
	+	' sets (listing took ' + (lastPauseTime - startTime)
	+	' ms)'
	);

	for (const fileName in valueSets) {

	const	startTime = getTimeNow();
	const	values = valueSets[fileName];
	const	render = await getOrCreateRender(
			project
		,	{ values, fileName }
		);

	let	img;

		if (batchContainer) {
			subContainer = getNewLineSubcontainer(batchContainer, values, optionsForNewLines);
		}

		if (showOnPage) {
			img = await showImage(
				project
			,	render
			,	subContainer
			,	batchContainer
			);
		}

		if (
			asOneJoinedImage
		||	saveToZipFile
		) {
			if (!img) {
				img = await getRenderedImage(project, render);
			}

			if (img) {
				if (
					addToListIfNotYet(renderedImages, img)
				&&	asOneJoinedImage
				&&	!showOnPage
				&&	!batchContainer.contains(img)
				) {
					subContainer.appendChild(img);
				}
			}
		} else
		if (saveToFile) {
			img = await saveImage(project, imageType, render);
		}

	const	endTime = getTimeNow();
		totalTime += (endTime - startTime);

		++setsCount;
		++setsCountWithoutPause;

//* Note: Chrome skips downloads if more than 10 in 1 second.
//* Source: https://stackoverflow.com/a/53841885

		if (
			(needWaitBetweenDL && (setsCountWithoutPause > 9))
		||	(ADD_PAUSE_AT_INTERVALS && (lastPauseTime + PAUSE_WORK_INTERVAL < endTime))
		) {
			updateProjectOperationProgress(
				project
			,	'project_status_rendering_batch'
			,	setsCount
			,	setsCountTotal
			);

			await pause(
				needWaitBetweenDL
				? Math.max(100 * setsCountWithoutPause, pauseAtIntervals)
				: pauseAtIntervals
			);

			lastPauseTime = getTimeNow();
			setsCountWithoutPause = 0;
		}

		if (isStopRequestedAnywhere(project)) {
			break;
		}
	}

	if (LOG_ACTIONS) logTime(
		'"' + project.fileName + '"'
	+	' finished rendering ' + setsCount
	+	' / ' + setsCountTotal
	+	' sets, took ' + totalTime
	+	' ms total (excluding pauses)'
	);

	if (isStopRequestedAnywhere(project)) {
		return;
	}

	if (batchContainer) {
		for (const subContainer of getAllByTag('div', batchContainer)) {
			if (!getAllByTag('img', subContainer).length) {
				del(subContainer);
			}
		}
	}

	if (saveToZipFile) {
	const	zipFile = new zip.fs.FS();
		zipFile.compressionLevel = 0;

	const	thisJob = { project, 'lastPauseTime' : getTimeNow() };
		pendingJobs.add(thisJob);

	let	imagesDone = 0;
	const	imagesTotal = renderedImages.length;
	const	onImageAddedProgress = getProgressUpdaterCallback(thisJob, 'project_status_saving_images');

		onImageAddedProgress(imagesDone, imagesTotal);

		for (const img of renderedImages) {
		let	content = await getImageContentToSave(img, imageType);

			if (
				content
			&&	isString(content)
			&&	hasPrefix(content, 'blob:')
			) {
				content = await getFilePromiseFromURL(content, 'blob');
			}

			if (TESTING > 9) console.log(
				'Add image to zip file: ' + imagesDone + ' / ' + imagesTotal,
				[
					'img:', img,
					'URI:', img.src,
					'content to save:', content,
					'content type:', content.type || typeof content,
					'content size:', content.size || content.length,
				]
			);

			if (content) {
			const	methodName = (
					isBlob(content)
					? 'addBlob'
					:
					isString(content) && hasPrefix(content, 'data:')
					? 'addData64URI'
					: 'addText'
				);
			const	errors = [];
			let	imgFileName = getFileNameWithSupportedExt(img.fileNameToSave || img.name, imageType);
			let	lastError, duplicateIndex;

				for (
					duplicateIndex = 0;
					duplicateIndex < Number.MAX_SAFE_INTEGER;
					duplicateIndex++
				) {
					try {
						zipFile.root[methodName](
							duplicateIndex
							? getFileNameWithSuffixBeforeExt(imgFileName, '(' + duplicateIndex + ')')
							: imgFileName
						,	content
						);

						break;

					} catch (error) {
						lastError = error;
					}

					if (ZIP_SKIP_DUPLICATE_FILENAMES) {
						break;
					} else {
						errors.push(lastError);
					}
				}

				if (errors.length > 0) {
					console.error('Error:', lastError, imgFileName, duplicateIndex, errors);
				} else
				if (lastError) {
					console.error('Error:', lastError, imgFileName, 'Skipped.');
				}

				onImageAddedProgress(++imagesDone, imagesTotal);
			}
		}

	const	isFileSaved = await new Promise(
			(resolve, reject) => zipFile.exportBlob(
				(blob) => {
					try {
						resolve(saveDL(
							blob
						,	project.fileName + '_' + imagesDone + '_' + imageType
						,	'zip'
						,	1
						));

					} catch (error) {
						reject(error);
					}
				}
			,	getProgressUpdaterCallback(thisJob, 'project_status_saving_file', true)
			,	reject
			)
		).catch(catchPromiseError);

		pendingJobs.delete(thisJob);
	}

	if (asOneJoinedImage) {

		function getBatchCanvasSize(rootContainer) {
		let	x = 0;
		let	y = 0;
		let	width  = 0;
		let	height = 0;

			for (const element of rootContainer.children) {
				if (isImageElement(element)) {
				const	size = getImageContentSize(element);

					element.batchOffsetX = x;
					element.batchOffsetY = y;

					width  = Math.max(width,  x + size.width);
					height = Math.max(height, y + size.height);

					x += size.width + joinedPadding;
				} else {
				const	size = getBatchCanvasSize(element);

					element.batchOffsetX = x = 0;
					element.batchOffsetY = y = (height > 0 ? height + joinedPadding : 0);

					width  = Math.max(width,  x + size.width);
					height = Math.max(height, y + size.height);

					y = height + joinedPadding;
				}
			}

			return { width, height };
		}

		function getBatchOffsetXY(element) {
		let	x = joinedBorder;
		let	y = joinedBorder;

			while (element) {
				x += orz(element.batchOffsetX);
				y += orz(element.batchOffsetY);

				if (
					(element = element.parentNode)
				&&	element.getAttribute('data-option-id') === null
				) {
					break;
				}
			}

			return { x, y };
		}

		updateProjectOperationProgress(project, 'project_status_rendering_collage');

	const	startTime = getTimeNow();
	const	alignImages = getSelectedMenuValue(project, 'collage', 'align') || '';
	const	joinedBorder = Math.max(0, orz(getSelectedMenuValue(project, 'collage', 'border', DEFAULT_COLLAGE_PADDING_OUTSIDE)));
	const	joinedPadding = Math.max(0, orz(getSelectedMenuValue(project, 'collage', 'padding', DEFAULT_COLLAGE_PADDING_INSIDE)));
	const	size = getBatchCanvasSize(batchContainer);

	let	w = size.width;
	let	h = size.height;

		if (w > 0 && h > 0) {
			w += joinedBorder * 2;
			h += joinedBorder * 2;

		const	canvas = cre('canvas');
		const	ctx = canvas.getContext('2d');

			canvas.width = w;
			canvas.height = h;

			if (
				canvas.width !== w
			||	canvas.height !== h
			) {
				alert(getLocalizedText('error_canvas_size', w + 'x' + h));
			} else {
			let	backgroundFill = getSelectedMenuValue(project, 'collage', 'background');

				if (
					backgroundFill
				&&	backgroundFill !== 'transparent'
				&&	(backgroundFill = getColorTextFromArray(backgroundFill))
				&&	backgroundFill !== 'transparent'
				) {
					ctx.fillStyle = backgroundFill;
					ctx.fillRect(0,0, w,h);
				}

				for (const img of renderedImages) {
				const	pos = getBatchOffsetXY(img);

					ctx.drawImage(img, pos.x, pos.y);
				}

			const	img = await getImagePromiseFromCanvasToBlob(canvas, project).then(
					(img) => {
					const	endTime = getTimeNow();
						totalTime = (endTime - startTime);

						img.alt =
						img.name = project.fileName + dotExt(img.type || 'png');
						img.title = (
							img.name
						+	TITLE_LINE_BREAK
						+	'('
						+		w + 'x' + h + ', '
						+		getLocalizedText(
									'collage_took_time'
								,	totalTime / 1000
								,	renderedImages.length
								)
						+	')'
						);

						return img;
					}
				).catch(catchPromiseError);

				if (img) {
					if (showOnPage) {
						makeElementFitOnClick(img);
						getEmptyRenderContainer(project).appendChild(img);
					}

					if (saveToFile) {
						await saveDL(
							await getImageContentToSave(img, imageType, canvas)
						,	project.fileName + '_' + renderedImages.length
						,	imageType || img.type || 'png'
						,	1
						);
					}
				}
			}
		}
	}
}

function showAll (project) { renderAll(project); }
function saveAll (project, flags) { renderAll(project, getCombinedDict(flags, FLAG_SAVE_ALL)); }
function saveZip (project, flags) { renderAll(project, getCombinedDict(flags, FLAG_SAVE_ZIP)); }
function saveJoin(project, flags) { renderAll(project, getCombinedDict(flags, FLAG_SAVE_JOIN)); }
function showJoin(project, flags) { renderAll(project, getCombinedDict(flags, FLAG_SHOW_JOIN)); }

async function showImage(project, render, container, batchContainer) {
const	isSingleWIP = (render ? false : setWIPstate(true, project));
let	img;

	try {

//* Cleanup before showing rendering steps:

	let	imgContainer;

		if (TESTING_RENDER) {
			imgContainer = container || getEmptyRenderContainer(project);
			img = await getOrCreateRenderedImage(project, render);
		} else {

//* Prepare image before container cleanup to avoid flicker:

			img = await getOrCreateRenderedImage(project, render);
			imgContainer = container || getEmptyRenderContainer(project);
		}

		if (img) {
			makeElementFitOnClick(img);

			if (!(batchContainer || imgContainer).contains(img)) {
				imgContainer.appendChild(img);
			}

//* Resize img to thumbnail on button:

			if (!container) {
				setProjectThumbnail(project, img);
			}
		}
	} catch (error) {
		logError(error, arguments);

		project.rendering = null;
	}

	if (isSingleWIP) setWIPstate(false, project);

	return img;
}

async function saveImage(project, fileType, render, fileName) {
const	isSingleWIP = (render ? false : setWIPstate(true, project));
let	img;

	try {
		render = await getOrCreateRender(project, render);
		img = render.img;

		if (img) {
			await saveDL(
				await getImageContentToSave(img, fileType, render.canvas)
			,	fileName || getFileNameWithSupportedExt(render.fileNameToSave || render.fileName, fileType)
			,	fileType || img.type || 'png'
			);
		}
	} catch (error) {
		logError(error, arguments);

		project.rendering = null;
	}

	if (isSingleWIP) setWIPstate(false, project);

	return img;
}

async function getImageContentToSave(img, fileType, canvas) {

	if (fileType === 'qoi') {

		return await getQOIBlobFromImageData(
			canvas
			? getImageDataFromCanvasOrImage(canvas)
			: await getImageDataDecodedFromImage(img)
		);
	} else {
		return img.src
	}
}

async function getRenderedImage(project, render) {
const	isSingleWIP = (render ? false : setWIPstate(true, project));
let	img;

	try {
		img = await getOrCreateRenderedImage(project, render);
	} catch (error) {
		logError(error, arguments);

		project.rendering = null;
	}

	if (isSingleWIP) setWIPstate(false, project);

	return img;
}

function getEmptyRenderContainer(project) {
let	container = project.renderContainer;

	if (!container) {
		container = project.renderContainer = (
			getAllByClass('project-render', project.container)[0]
		||	getAllByClass('project-prerender', project.container)[0]
		);
	}

	if (container) {
		return delAllChildNodes(container);
	}
}

async function saveProject(project, flags) {

	async function getLayersInOraFormat(layers) {

		async function addOneLayer(layer) {
			if (
				ADD_PAUSE_AT_INTERVALS
			&&	thisJob.lastPauseTime + PAUSE_WORK_INTERVAL < getTimeNow()
			) {
				updateProjectLoadedImagesCount(project);

				await pause(PAUSE_WORK_DURATION);

				thisJob.lastPauseTime = getTimeNow();
			}

			if (isStopRequestedAnywhere(thisJob, project)) {
				return null;
			}

		const	name = layer.nameOriginal || layer.name;

		const	visibility = (
				layer.isVisible
				? 'visible'
				: 'hidden'
			);

		const	opacity = (
				layer.opacity >= 0
			&&	layer.opacity <= 1
				? orzFloat(
					SAVE_OPACITY_ROUNDED
					? layer.opacity.toFixed(2)
					: layer.opacity
				)
				: 1
			);

		let	blendMode = layer.blendMode;

			if (!functionNameByBlendMode[blendMode]) {
			const	ctx = getCtxForTest();
				ctx.globalCompositeOperation = blendMode;

				if (ctx.globalCompositeOperation !== blendMode) {
					blendMode = layer.blendModeOriginal;
				}
			}

		const	oraBlendMode = getOraBlendMode(blendMode);

		let	x = orz(layer.left);
		let	y = orz(layer.top);
		let	oraNode;

			if (layer.isLayerFolder) {
			const	subLayers = layer.layers;
			const	oraNodeChildren = await getLayersInOraFormat(subLayers);

				if (null === oraNodeChildren) {
					return null;
				}

				oraNode = new ora.OraStack(name);
				oraNode.layers = oraNodeChildren;
				oraNode.isolation = (
					layer.isPassThrough
					? (
						layer.isIsolatedAlpha
					||	layer.mask
						? ISOLATE_ALPHA		//* <- non-standard, for testing
						:
						!layer.isClipped
					&&	blendMode === BLEND_MODE_NORMAL
					&&	opacity === 1		//* <- consistent with MyPaint for standard trivial case
						? ISOLATE_AUTO		//* <- not consistent with Krita (tested in v4.4.3)
						: ISOLATE_PASS		//* <- non-standard, for testing
					)
					: ISOLATE_ALL
				);
			} else {
				oraNode = new ora.OraLayer(name, layer.width, layer.height);

			const	img = layer.imgFromColor || layer.img || await getOrLoadImage(project, layer);
			let	rgba;

				if (isImageElement(img)) {
					oraNode.image = img;

//* Reuse color-fill image kept from previous save:

					if (layer.imgFromColor) {
						oraNode.width  = Math.max(1, project.width);
						oraNode.height = Math.max(1, project.height);

						x = y = 0;
					}
				} else

//* Get color-fill image from color and keep for next save:

				if (img) {
				let	width  = oraNode.width  = Math.max(1, project.width);
				let	height = oraNode.height = Math.max(1, project.height);

					x = y = 0;

					if (SAVE_COLOR_AS_ONE_PIXEL_IMAGE) {
						width = height = 1;
					}

					rgba = getRGBACutOrPadded(img);

				const	imgFromColor = await getImageElementFromData({
						'data' : rgba
					,	'width' : width
					,	'height' : height
					}, project, 1);

					if (TESTING > 9) console.log(
						'oraNode.image:', [
							'oraNode:', oraNode,
							'layer:', layer,
							'img:', img,
							'rgba:', rgba,
							'imgFromColor:', imgFromColor,
						]
					);

					if (isImageElement(imgFromColor)) {
						oraNode.image = layer.imgFromColor = imgFromColor;
					}
				}

				if (layer.imgFromColor) {
					if (!rgba) {
						rgba = getRGBACutOrPadded(layer.img);
					}

					oraNode.image_type = (
						rgba[3] > MIN_CHANNEL_VALUE
						? 'color'
						: 'empty'
					);
				}

				oraNode.x = x;
				oraNode.y = y;
			}

			if (
				saveOriginalData
			&&	layer.otherAttributes
			) {
				oraNode.otherAttributes = layer.otherAttributes;
			}

		const	mask = layer.mask;
		let	maskImage, maskFillOutside, isMaskImage, isAnyMask;

			if (mask) {
				maskImage = mask.img || await getOrLoadImage(project, mask);
				maskFillOutside = orz(mask.fillOutside);

				isMaskImage = maskImage && isImageElement(maskImage);
				isAnyMask = isMaskImage || (maskFillOutside > 0);
			}

//* Write non-standard properties analogous to PSD, for testing:

			if (SAVE_ORA_CUSTOM_PROPERTIES) {
				if (
					blendMode !== BLEND_MODE_NORMAL
				&&	blendMode !== BLEND_MODE_PASS
				&&	blendMode !== BLEND_MODE_FADE_IN
				&&	blendMode !== BLEND_MODE_FADE_OUT
				) {
					oraNode.composite = oraNode[
						hasAnyPrefix(blendMode, BLEND_MODES_ALPHA_PREFIXES)
						? 'composite_alpha'
						: 'composite_color'
					] = oraBlendMode;
				}

				if (blendMode === BLEND_MODE_CLIP) {
					oraNode.composite = oraNode.composite_alpha = getOraBlendMode(BLEND_MODE_CLIP);
				}

				if (
					!oraNode.composite_alpha
				||	!oraNode.composite_color
				||	oraNode.composite_alpha === oraNode.composite_color
				) {
					delete oraNode.composite_alpha;
					delete oraNode.composite_color;
				}

				if (layer.isClipped) {
					// oraNode.clipping = 'group';
					oraNode.alpha_preserve = 'true';	//* <- https://openraster.org/proposals/layer-alpha-preserve.html
				}

				if (isAnyMask) {
					oraNode.mask = {
						'image' : maskImage
					,	'x' : orz(mask.left)
					,	'y' : orz(mask.top)
					,	'fill_outside' : maskFillOutside
					};
				}
			} else {

//* ORA-standard way to store masks and clipping groups by adding dummy subfolders:

				if (isAnyMask) {
				const	oraMaskNode = new ora.OraLayer(getNameForAuxLayer(LAYER_NAME_MASK_IMAGE, name));
					oraMaskNode.image_type = 'mask';
					oraMaskNode.x = orz(mask.left);
					oraMaskNode.y = orz(mask.top);

				let	maskCanvas;

					if (isMaskImage && maskFillOutside >= MAX_CHANNEL_VALUE) {
						maskCanvas = getCanvasFromMaskInvertAlpha(maskImage);

						oraMaskNode.composite = getOraBlendMode(BLEND_MODE_CUT);
					} else {
						oraMaskNode.composite = getOraBlendMode(BLEND_MODE_MASK);

						if (maskFillOutside > MIN_CHANNEL_VALUE) {
							maskImage = await getOrLoadFixedImage(project, mask);
							maskCanvas = getCanvasFilledOutsideOfImage(project, maskImage, maskFillOutside);

							oraMaskNode.x = 0;
							oraMaskNode.y = 0;
						}
					}

					if (isCanvasElement(maskCanvas)) {
						maskImage = await getImagePromiseFromCanvasToBlob(maskCanvas, project);
					}

					if (isImageElement(maskImage)) {
						oraMaskNode.image = maskImage;
					}

					if (clippingGroup && !layer.isClipped) {

						clippingGroup.unshift(oraMaskNode);
					} else
					if (layer.isLayerFolder) {

						oraNode.layers.unshift(oraMaskNode);
					} else {
					const	oraMaskWrapper = new ora.OraStack(name);
						oraMaskWrapper.layers = [ oraMaskNode, oraNode ];
						oraMaskWrapper.isolation = (
							layer.isPassThrough
							? ISOLATE_ALPHA	//* <- non-standard, for testing
							: ISOLATE_ALL
						);

						oraNode.name = getNameForAuxLayer(LAYER_NAME_MASKED_CONTENT, name);
						oraNode = oraMaskWrapper;
					}
				}

//* Create only valid clipping groups (e.g. with a non-passthrough base layer):

				if (
					clippingGroup
				||	(
						layer.isClipped
					&&	layer.clippingLayer
					)
				) {
					(clippingGroup || (clippingGroup = [])).push(oraNode);
				}

				oraNode.composite = oraBlendMode;
			}

			oraNode.opacity = opacity;
			oraNode.visibility = visibility;

			if (!clippingGroup) {
				oraLayers.push(oraNode);
			}
		}

	const	oraLayers = [];
	let	clippingGroup = null;

		if (layers && layers.length > 0)
		for (const layer of layers)
		if (!(
			saveUsedLayers
		&&	layer.isSkipped
		)) {
		let	tempLayer = layer;

			if (layer.isVirtualFolder) {
			const	subLayer = layer.subLayer;
				tempLayer = {};

				for (const key in subLayer) {
					tempLayer[key] = (
						key in VIRTUAL_FOLDER_TAKEOVER_PROPERTIES
					&&	layer[key] !== VIRTUAL_FOLDER_TAKEOVER_PROPERTIES[key]
						? layer
						: subLayer
					)[key];
				}
			}

			if (null === await addOneLayer(tempLayer)) {
				return null;
			}

			if (clippingGroup && !layer.isClipped) {

			const	oraClippingBase = clippingGroup.pop();
			const	name = oraClippingBase.name;

			const	oraClippingWrapper = new ora.OraStack(getNameForAuxLayer(LAYER_NAME_CLIPPING_GROUP, name));
				oraClippingWrapper.composite = oraClippingBase.composite;
				oraClippingWrapper.isolation = ISOLATE_ALL;

			let	oraClippedWrapper, lastAddedNode;

				for (const oraNode of clippingGroup) {

				const	blendMode = getNormalizedBlendMode(oraNode.composite);

//* Add layer as is, set mode to clipped if needed:

					if (blendMode === BLEND_MODE_NORMAL) {
						oraNode.composite = getOraBlendMode(BLEND_MODE_CLIP);

						oraClippingWrapper.layers.push(lastAddedNode = oraNode);
					} else

					if (blendMode === BLEND_MODE_MASK) {
						oraClippingWrapper.layers.push(lastAddedNode = oraNode);
					} else

//* Add layer inside clipped wrapper to keep original blending modes working:

					if (
						oraClippedWrapper
					&&	oraClippedWrapper === lastAddedNode
					) {
						oraClippedWrapper.layers.push(oraNode);
					} else {
						oraClippedWrapper = new ora.OraStack(getNameForAuxLayer(LAYER_NAME_CLIPPED_CONTENT, name));
						oraClippedWrapper.layers = [ oraNode ];
						oraClippedWrapper.composite = getOraBlendMode(BLEND_MODE_CLIP);
						oraClippedWrapper.isolation = ISOLATE_PASS;	//* <- non-standard, for testing
						// oraClippedWrapper.isolation = ISOLATE_AUTO;	//* <- not consistent with Krita (v4.4.3)

						oraClippingWrapper.layers.push(lastAddedNode = oraClippedWrapper);
					}
				}

				oraClippingBase.composite = getOraBlendMode(BLEND_MODE_NORMAL);

				oraClippingWrapper.layers.push(oraClippingBase);
				oraLayers.push(oraClippingWrapper);

				clippingGroup = null;
			}
		}

		if (clippingGroup) {
			oraLayers.push(...clippingGroup);
		}

		return oraLayers;
	}

	if (! await loadLibOnDemandPromise('ora.js')) {
		return;
	}

const	{
		fileType,
		saveOriginalData,
		saveOriginalPreview,
		saveSelectedPreview,
		saveUsedLayers,

	} = getNonNullOrEmptyObject(flags);

const	isSingleWIP = setWIPstate(true, project);
const	actionLabel = 'exporting to ORA file';

	if (LOG_ACTIONS) logTime('"' + project.fileName + '" started ' + actionLabel);

const	thisJob = { project, 'lastPauseTime' : getTimeNow() };
	pendingJobs.add(thisJob);

let	oraLayers, img, randomOtherImage, failed, timeNow;

//* Use preexisting merged preview from the project file:

	if (
		saveOriginalPreview
	&&	(img = await getProjectMergedImagePromise(project))
	); else

//* Use current selected options to create merged preview:

	if (
		saveSelectedPreview
	||	SAVE_WITH_SELECTED_PRERENDER
	) {
		try {
		const	render = await getOrCreateRender(
				project
			,	{
					'values' : getPatchedObject(
						getUpdatedMenuValues(project)
					,	replaceJSONpartsForZoomRef
					)
				}
			);

			if (isStopRequestedAnywhere(thisJob, project)) {
				oraLayers = null;
			} else {
				if (render) {
					img = render.img;
				}

//* If current selected options give empty result, pick another prerendered image:

				if (!img) {
				const	renders = project.renders;

					if (isNonNullObject(renders)) for (const key in renders)
					if (isImageElement(randomOtherImage = renders[key])) {
						img = randomOtherImage;

						break;
					}
				}

				if (!img) {
					failed = true;
				}
			}
		} catch (error) {

			failed = true;
			console.error(error);
		}
	} else

//* Let the library handle previews:

	{
		failed = ! await loadLibOnDemandPromise('ora-blending.js');
	}

//* Convert layer tree to format used by the library:

	if (!failed) {
		oraLayers = await getLayersInOraFormat(project.layers);
	}

//* Pass prepared data to the library API and save the file content that it gives back:

	if (img || oraLayers) {
	const	oraFile = new ora.Ora(project.width, project.height);
		oraFile.lastModTime = project.lastModTime;
		oraFile.layers = oraLayers;

		if (saveOriginalData) {
		const	sourceDataFile = project.sourceDataFile || project.sourceData;

			if (sourceDataFile) {
				oraFile.zipFile = sourceDataFile.zipFile;
				oraFile.otherAttributes = sourceDataFile.otherAttributes;
			}
		}

		if (img) {
			oraFile.prerendered = img;
			oraFile.thumbnail = (
				(
					project.width  > ORA_EXPORT_THUMBNAIL_SIZE
				||	project.height > ORA_EXPORT_THUMBNAIL_SIZE
				)
				? await getImagePromiseFromCanvasToBlob(getResizedCanvasFromImage(img, ORA_EXPORT_THUMBNAIL_SIZE))
				: img
			);
		}

		failed = ! await new Promise(
			(resolve, reject) => oraFile.save(
				(blob) => {
					try {
						resolve(saveDL(
							blob
						,	project.baseName
						,	fileType || 'ora'
						,	1
						));

					} catch (error) {
						reject(error);
					}
				}
			,	reject
			,	{
					'imageFound' : getProgressUpdaterCallback(thisJob, 'project_status_saving_layers'),
					'imageDedup' : getProgressUpdaterCallback(thisJob, 'project_status_saving_images'),
					'imageMerge' : getProgressUpdaterCallback(thisJob, 'project_status_saving_render'),
					'otherData'  : getProgressUpdaterCallback(thisJob, 'project_status_saving_other'),
					'zipExport'  : getProgressUpdaterCallback(thisJob, 'project_status_saving_file', true),
				}
			)
		).catch(catchPromiseError);
	}

//* Done, report, cleanup:

	pendingJobs.delete(thisJob);

	if (LOG_ACTIONS) logTime('"' + project.fileName + '" ' + (
		failed
		? 'failed'
		: oraLayers === null
		? 'stopped'
		: 'finished'
	) + ' ' + actionLabel);

	if (isSingleWIP) setWIPstate(false, project);
}

function getProgressUpdaterCallback(context, key, isCountFormatted) {

const	getCountFormatted = (
		isCountFormatted
		? (value) => value.toLocaleString(LANG)
		: (value) => value
	);

	return (countDone, countTotal) => {
	const	timeNow = getTimeNow();

		if (context.lastPauseTime + PAUSE_WORK_INTERVAL < timeNow) {
			context.lastPauseTime = timeNow;

			updateProjectOperationProgress(
				context
			,	key
			,	getCountFormatted(countDone)
			,	getCountFormatted(countTotal)
			);
		}
	};
}

async function updateMenuAndShowImage(project) {
	if (
		!isNonNullObject(project)
	||	project.loading
	||	project.rendering
	||	project.isBatchWIP
	) {
		if (LOG_ACTIONS) {
			if (project.loading) logTime('updateMenuAndRender - skipped while loading project.');
			if (project.rendering) logTime('updateMenuAndRender - skipped while already rendering.');
			if (project.isBatchWIP) logTime('updateMenuAndRender - skipped while batch work is in progress.');
		}

		return;
	}

	project.selectedMenuValues = null;

	return await showImage(project);
}

function updateFileNamingPanel(project, action) {

const	isActionClose = !action;
const	isActionSort = (action && action.includes('sort'));
const	isActionChange = (action && action.includes('change'));
const	isActionInitial = (action && action.includes('initial'));
const	isActionDefault = (action && action.includes('default'));
const	isActionReset = (isActionInitial || isActionDefault);
const	orderBox = project.fileNamingOrderBox;

	if (orderBox) {
		orderBox.hidden = isActionClose;
	}

	if (isActionChange || isActionClose) {
		for (const name of PROJECT_NAMING_BUTTON_NAMES)
		for (const button of getAllByName(name, project.container)) {

			if (name.includes('change')) {
				button.disabled = !isActionClose;
			} else {
				button.hidden = isActionClose;
			}
		}
	}

	if (isActionSort || isActionReset) {
	const	{ namePartsOrder } = project;
	const	{ sectionNames, listNamesBySection } = namePartsOrder;

//* Sort in-place:

		if (isActionSort) {
			sectionNames.sort();

			for (const sectionName in listNamesBySection) {
				listNamesBySection[sectionName].sort();
			}
		} else {

//* Reassign in-place, using default or file-defined initial order:

		const	sectionNamesOrdered = namePartsOrder[
				isActionDefault
				? 'sectionNamesDefault'
				: 'sectionNamesInitial'
			];

			arrayAssignValues(
				sectionNames
			,	sectionNamesOrdered
			);

		const	{ listNamesBySectionInitial } = namePartsOrder;

			for (const sectionName in listNamesBySection) {
				arrayAssignValues(
					listNamesBySection[sectionName]
				,	listNamesBySectionInitial[sectionName]
				);
			}
		}

		if (orderBox) {
		const	sectionBoxesByName = {};
		const	sectionBoxes = getAllByClass('section', orderBox);

			for (const sectionBox of sectionBoxes) {
			const	sectionName = sectionBox.getAttribute('data-section');

				if (sectionName) {
					sectionBoxesByName[sectionName] = sectionBox;

				const	listNameBoxesByName = {};
				const	listNameBoxes = getAllByClass('list-name', sectionBox);

					for (const listNameBox of listNameBoxes) {
					const	listName = listNameBox.getAttribute('data-list-name');

						if (listName) {
							listNameBoxesByName[listName] = listNameBox;
						}
					}

					for (const listName of listNamesBySection[sectionName]) {
					const	listNameBox = listNameBoxesByName[listName];

						if (listNameBox) {
							listNameBox.parentNode.appendChild(listNameBox);
						}
					}
				}
			}

			for (const sectionName of sectionNames) {
			const	sectionBox = sectionBoxesByName[sectionName];

				if (sectionBox) {
					sectionBox.parentNode.appendChild(sectionBox);
				}
			}
		}

		updateSaveFileName(project);
	}
}

function updateFileNamingOrder(project, draggedElement, displacedElement) {
let	sectionName, listName, displacedName;
let	sectionNames, listNames, fromIndex, toIndex;

const	{ namePartsOrder } = project;

	if (sectionName = draggedElement.getAttribute('data-section')) {
		displacedName = displacedElement.getAttribute('data-section');
		sectionNames = namePartsOrder.sectionNames;
		fromIndex = sectionNames.indexOf(sectionName);
		toIndex = sectionNames.indexOf(displacedName);

		arrayMoveValue(sectionNames, fromIndex, toIndex);
	} else
	if (listName = draggedElement.getAttribute('data-list-name')) {
		displacedName = displacedElement.getAttribute('data-list-name');
		sectionName = getThisOrParentByClass(draggedElement, matchClassSection).getAttribute('data-section');
		listNames = namePartsOrder.listNamesBySection[sectionName];
		fromIndex = listNames.indexOf(listName);
		toIndex = listNames.indexOf(displacedName);

		arrayMoveValue(listNames, fromIndex, toIndex);
	}

	updateSaveFileName(project);
}

function updateFileNaming(project, values) {

	function isOptionListRelevant(project, values, sectionName, listName) {

	const	value = getPropByNameChain(values, sectionName, listName);
	const	params = getProjectOptionParam(project, sectionName, listName);

		return (
			isOptionSingle(params)
			? (value && !isOptionOmitable(params))
			: true
		);
	}

const	orderBox = project.fileNamingOrderBox;

	if (orderBox) {
		if (!values) {
			values = getSelectedMenuValues(project);
		}

	const	sectionBoxes = getAllByClass('section', orderBox);

		for (const sectionBox of sectionBoxes) {
		const	sectionName = sectionBox.getAttribute('data-section');

			if (sectionName) {
			const	listNameBoxes = getAllByClass('list-name', sectionBox);

			let	isSectionRelevant = (
					listNameBoxes.length > 0
					? false
					: isOptionListRelevant(project, values, sectionName, sectionName)
				);

				for (const listNameBox of listNameBoxes) {
				const	listName = listNameBox.getAttribute('data-list-name');

					if (isOptionListRelevant(project, values, sectionName, listName)) {
						isSectionRelevant = true;

						listNameBox.classList.add('relevant');
					} else {
						listNameBox.classList.remove('relevant');
					}
				}

				sectionBox.classList.toggle('relevant', isSectionRelevant);
			}
		}
	}

	updateSaveFileName(project);
}

function updateCheckBox(checkBox, params) {
	if (params || (params = checkBox.params)) {
	const	switchType = checkBox.getAttribute('data-switch-type');
	const	switchName = SWITCH_NAMES_BY_TYPE[switchType];
	const	targetState = !!checkBox.checked;

		params[switchName[0]] = !targetState;
		params[switchName[1]] = targetState;
	}
}

function updateMenuBatchCount(project, ...args) {
	if (ADD_BATCH_COUNT_ON_BUTTON) {
		for (const name of PROJECT_SAVE_ALL_BUTTON_NAMES)
		for (const button of getAllByName(name, project.container)) {

		const	label = button.lastElementChild || cre('span', button);
			label.className = 'count-label';
			label.textContent = args.join(' / ');
		}
	} else {
	let	label = project.renderBatchCountMenuLabel;

		if (!label) {
		const	labelClass = 'count-line';
			label = getAllByClass(labelClass, project.container)[0];

			if (!label) {
			let	container = (
					getAllByName('show_all',     project.container)[0]
				||	getAllByName('show_all_png', project.container)[0]
				||	project.container
				);

				container = getThisOrParentByClass(container, matchClassSub);

				if (ADD_BATCH_COUNT_ON_NEW_LINE) {
					label = project.renderBatchCountMenuLabel = cre('header', container, container.lastElementChild);
					label.className = labelClass;
				} else {
					label = getAllByTag('header', container)[0];
					label.classList.add(labelClass);
				}
			}
		}

	let	textOverflow = false;

		if (!ADD_BATCH_COUNT_ON_NEW_LINE) {
		const	ref = label.nextElementSibling || label.previousElementSibling;

			if (ref && updateElementMaxWidth(label, ref)) {
				textOverflow = true;
			}
		}

	const	countText = (
			getLocalizedOrEmptyText(
				args.length > 1
				? 'batch_counting'
				: 'batch_count'
			,	...args
			)
		||	args.join(' / ')
		);

		label.title =
		label.textContent = (
			ADD_BATCH_COUNT_ON_NEW_LINE
		||	args.length > 1
			? countText
			: (
				getLocalizedText('batch_view_header')
			+	':\n'
			+	countText.toLowerCase()
			)
		);
	}
}

async function updateBatchCount(project, values, precounted) {
	if (!values) {
		values = getAllMenuValues(project, true);
	}

	if (!precounted) {
		project.renderBatchSelectedOptions = null;
		project.renderBatchSelectedSets = null;
		project.selectedMenuValues = null;
	}

const	startTime = project.renderBatchCountStartTime = getTimeNow();
const	precounts = getOrInitChild(project, 'renderBatchCounts');
const	key = project.renderBatchCountSelectedKey = (
		(
			getAllByClass('batch-checkbox', project.container)
			.map((checkBox) => (checkBox.checked ? 1 : 0))
			.join('')
		)
	+	'_'
	+	getKeyForValueSet(project, getSelectedMenuValues(project))
	);

let	count = (
		precounted
		? (precounts[key] = precounted)
		: precounts[key]
	);

	if (!count) {
		count = await getAllValueSetsCount(project, values, startTime);

//* If stopped by user or another count:

		if (typeof count === 'undefined') {

//* If another count was started, don't update anything here:

			if (startTime !== project.renderBatchCountStartTime) {
				return;
			}

//* Otherwise report something, at least "over 9000" or just "too much":

		} else {
			if (
				MAX_BATCH_PRECOUNT
			&&	MAX_BATCH_PRECOUNT > 0
			&&	count > MAX_BATCH_PRECOUNT
			) {
				count = MAX_BATCH_PRECOUNT + '+';
			}

			precounts[key] = count;
		}
	}

	updateProjectOperationProgress(project, 'project_status_ready_options');
}

function setRenderRootByValues(project, values) {

const	option = project.renderingRootOption = getSelectedOptionValue(project, values, 'separate', 'separate');
const	layer = project.renderingRootLayer = (option ? option.layer : null);
	project.renderingRootGroup = (layer ? getParentLayer(layer) : null);

	return layer;
}

function setWIPstate(isWIP, project) {
	isWIP = !!isWIP;

	if (project) {
		project.isStopRequested = false;
		project.isBatchWIP = isWIP;

		for (const tagName of PROJECT_CONTROL_TAGNAMES)
		for (const element of getAllByTag(tagName, project.container)) {

			if (!PROJECT_NAMING_BUTTON_NAMES.includes(element.name)) {

				element.disabled = (
					!element.name
				&&	tagName === 'button'
				) || (
					tagName === 'button'
				&&	element.name === 'stop'
					? !isWIP
					: isWIP
				);
			}
		}

		if (isWIP) {
			if (PRELOAD_LAYER_IMAGES || project.isLoaded) {
				updateProjectOperationProgress(project, 'project_status_rendering');
			}
		} else {
			updateProjectOperationProgress(
				project
			,	project.options
				? 'project_status_ready_options'
				: 'project_status_ready_no_options'
			);
		}
	} else {
		isStopRequested = false;
		isBatchWIP = isWIP;

		for (const element of getAllByTag('button', getAllByClass('menu-bar')[0])) {

			if (element.name !== 'download_all') {
				element.disabled = (
					element.name === 'stop'
					? !isWIP
					: isWIP
				);
			}
		}
	}

	return isWIP;
}
