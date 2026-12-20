
'use strict';

//* Page-specific functions: internal, utility *-------------------------------

function getProjectContainer(element) { return getTargetParentByClass(element, matchClassLoadedFile); }
function getProjectButton(element) { return getTargetParentByClass(element, matchClassButton); }

function replaceJSONpartsForCropRef(key, value) {
	if (key === 'autocrop') {
		return;
	}

	return value;
}

function replaceJSONpartsForZoomRef(key, value) {
	if (key === 'autocrop') {
		return;
	}

	if (key === 'zoom') {

//* Remove invalid values, reassure the percent sign:

		if (isString(value)) {
		const	targetRefZoom = orz(value);

			if (targetRefZoom <= 0 || targetRefZoom === 100) {
				return;
			}

//* Zoom in steps, downscale by no more than x2, starting from 100 to nearest-sized reference:

		let	nearestRefZoom = 100;

			while (
				nearestRefZoom > 0
			&&	nearestRefZoom > targetRefZoom
			) {
			const	nextStepZoom = Math.floor(nearestRefZoom / ZOOM_STEP_MAX_FACTOR);

				if (targetRefZoom >= nextStepZoom) {
					break;
				}

				nearestRefZoom = nextStepZoom;
			}

			if (nearestRefZoom <= 0 || nearestRefZoom === 100) {
				return;
			}

			return String(nearestRefZoom) + '%';
		} else

//* Keep as is the same-key object parent, throw away anything else:

		if (!isNonNullObject(value)) {
			return;
		}
	}

	return value;
}

function clearCanvasBeforeGC(canvas) {
	if (
		CLEAR_CANVAS_FOR_GC
	&&	canvas
	&&	isCanvasElement(canvas = canvas.canvas || canvas)
	) {
		canvas.width = 1;
		canvas.height = 1;

		return canvas;
	}
}

function getImageSrcPlaceholder() {
	if (!thumbnailPlaceholder) {
	const	canvas = cre('canvas');
	const	ctx = canvas.getContext('2d');
	const	imageSize = TAB_THUMBNAIL_SIZE || THUMBNAIL_SIZE;
	const	w = canvas.width  = imageSize;
	const	h = canvas.height = imageSize;
	const	textHeight = imageSize - 2;

		ctx.fillStyle = 'lightgray';
		ctx.fillRect(0,0, w,h);

		ctx.lineWidth = 1;
		ctx.strokeStyle = 'gray';
		ctx.strokeRect(0,0, w,h);

		ctx.fillStyle = 'gray';
		ctx.strokeStyle = 'gray';
		ctx.textAlign = 'left';
		ctx.textBaseline = 'top';
		ctx.font = 'bold ' + textHeight + 'px sans-serif';

	const	text = '?';
	const	textWidth = ctx.measureText(text).width;
	const	x = Math.round((w - textWidth) / 2);
	const	y = Math.round((h - textHeight) / 2);

		ctx.fillText(text, x,y);

		thumbnailPlaceholder = canvas.toDataURL();
	}

	return thumbnailPlaceholder;
}

function setImageSrc(img, data, onLoad, onError) {
	if (isImageElement(img)) {
		if (data || !img.src) {
			img.src = data || getImageSrcPlaceholder();

			if (onLoad || onError) {
				return new Promise(
					(resolve, reject) => resolvePromiseOnImageLoad(
						img
					,	(onLoad  ? ((img)   => { resolve(img),  onLoad(img)    }) : resolve)
					,	(onError ? ((error) => { reject(error), onError(error) }) : reject)
					)
				).catch(catchPromiseError);
			}
		}
	} else
	if (
		isNonNullObject(img)
	&&	img.style
	) {
		if (data || !img.style.backgroundImage) {
			data = data || getImageSrcPlaceholder();
			img.style.backgroundImage = 'url("' + data + '")';
		}
	}

	return img;
}

function getImageContentSize(img) {
	if (isNonNullObject(img)) {
	const	width  = img.naturalWidth  || img.width;
	const	height = img.naturalHeight || img.height;

		if (width && height) {
			return { width, height };
		}
	}

	if (TESTING > 2) console.error('getImageContentSize failed:', arguments);
}

function getCanvasFromImage(img) {
const	size = getImageContentSize(img);

	if (!size) {
		return;
	}

const	canvas = cre('canvas');
const	ctx = canvas.getContext('2d');

	canvas.width  = size.width;
	canvas.height = size.height;

	ctx.drawImage(img, 0,0);

	return canvas;
}

function getResizedCanvasFromImage(img, w,h) {
const	size = getImageContentSize(img);

	if (!size) {
		return;
	}

const	canvas = cre('canvas');
const	ctx = canvas.getContext('2d');
const	widthFrom  = size.width;
const	heightFrom = size.height;

let	widthTo  = w || widthFrom || 1;
let	heightTo = h || w || heightFrom || 1;

const	widthRatio  = widthFrom/widthTo;
const	heightRatio = heightFrom/heightTo;
const	zoomFactor = TAB_ZOOM_STEP_MAX_FACTOR || ZOOM_STEP_MAX_FACTOR;

	if (
		widthRatio  > zoomFactor
	||	heightRatio > zoomFactor
	) {

//* Caclulate nearest scale factor top down:

		if (DOWNSCALE_BY_MAX_FACTOR_FIRST) {
			canvas.width  = widthTo  = Math.round(widthFrom  / zoomFactor);
			canvas.height = heightTo = Math.round(heightFrom / zoomFactor);
		} else {

//* Caclulate nearest scale factor bottom up - more complex, but result is not better:

			if (widthRatio < heightRatio) {
				widthTo = Math.round(widthFrom / heightRatio);
			} else
			if (widthRatio > heightRatio) {
				heightTo = Math.round(heightFrom / widthRatio);
			}

		let	widthToUp  = widthTo;
		let	heightToUp = heightTo;

			while (
				widthTo  < widthFrom
			&&	heightTo < heightFrom
			) {
				widthToUp  *= zoomFactor;
				heightToUp *= zoomFactor;

				if (
					widthToUp  < widthFrom
				&&	heightToUp < heightFrom
				) {
					widthTo  = widthToUp;
					heightTo = heightToUp;
				} else {
					break;
				}
			}

			canvas.width  = widthTo;
			canvas.height = heightTo;
		}

		ctx.drawImage(img, 0,0, widthFrom, heightFrom, 0,0, widthTo, heightTo);

		return getResizedCanvasFromImage(canvas, w,h);
	} else {
	let	xOffset = 0;
	let	yOffset = 0;

		canvas.width = widthTo;
		canvas.height = heightTo;

		if (widthRatio < heightRatio) {
			widthTo = Math.round(widthFrom / heightRatio);
			xOffset = Math.round((canvas.width - widthTo) / 2);
		} else
		if (widthRatio > heightRatio) {
			heightTo = Math.round(heightFrom / widthRatio);
			yOffset = Math.round((canvas.height - heightTo) / 2);
		}

		ctx.drawImage(img, 0,0, widthFrom, heightFrom, xOffset, yOffset, widthTo, heightTo);

		return canvas;
	}
}

function getCanvasFromImageData(imageData) {
	if (imageData = getImageDataFromData(imageData)) {
	const	canvas = cre('canvas');
	const	ctx = canvas.getContext('2d');
	const	{ data, width, height } = imageData;

		canvas.width = width;
		canvas.height = height;

		ctx.putImageData(imageData, 0,0);

		return canvas;
	}

	if (TESTING > 2) console.error('getCanvasFromImageData failed:', arguments);
}

function getCtxFromImageData(imageData) {
const	canvas = getCanvasFromImageData(imageData);

	if (canvas) {
		return canvas.getContext('2d');
	}
}

function getMaskFromOpaqueImageData(img) {

	if (!isNonNullImageData(img)) {
		return;
	}

const	mask = new ImageData(img.width, img.height);

	for (
	let	sourceData = img.data
	,	maskData = mask.data
	,	index = sourceData.length - 1;
		index >= 0;
		index -= 4
	) {
		maskData[index] = sourceData[index - 1];
	}

	if (TESTING > 1) console.log('getMaskFromOpaqueImageData:', [img, 'maskData:', mask]);

	return mask;
}

function getCanvasFromMaskInvertAlpha(img) {
const	canvas = getCanvasFromImage(img);

	if (!canvas) {
		return;
	}

const	ctx = canvas.getContext('2d');
const	w = canvas.width;
const	h = canvas.height;

	ctx.globalAlpha = 1;
	ctx.globalCompositeOperation = BLEND_MODE_INVERT;
	ctx.fillStyle = DEFAULT_MASK_FILL_COLOR;
	ctx.fillRect(0,0, w,h);

	return canvas;
}

function getImageDataInvertAlpha(imageData) {
const	ctx = getCtxFromImageData(imageData);

	if (!ctx) {
		return;
	}

const	w = imageData.width;
const	h = imageData.height;

	ctx.globalAlpha = 1;
	ctx.globalCompositeOperation = BLEND_MODE_INVERT;
	ctx.fillStyle = DEFAULT_MASK_FILL_COLOR;
	ctx.fillRect(0,0, w,h);

	return ctx.getImageData(0,0, w,h);
}

function getImageDataFromCanvasOrImage(img, x,y, w,h) {
const	size = getImageContentSize(img);

	if (!size) {
		return;
	}

	if (isCanvasElement(img)) {
	const	canvas = img;
	const	ctx = canvas.getContext('2d');

		x = orz(x);
		y = orz(y);
		w = orz(w) || (size.width  - x);
		h = orz(h) || (size.height - y);

		return ctx.getImageData(x,y, w,h);
	}

	if (isImageElement(img)) {
	const	canvas = cre('canvas');
	const	ctx = canvas.getContext('2d');

		canvas.width  = w = orz(w || size.width)  - orz(x);
		canvas.height = h = orz(h || size.height) - orz(y);
		x = 0;
		y = 0;

		ctx.drawImage(img, x,y);

		return ctx.getImageData(x,y, w,h);
	}
}

function getFirstPixelRGBA(img) {
	if (
		isNonNullObject(img)
	&&	(
			img.slice
		||	(
				(img = getImageDataFromCanvasOrImage(img, 0,0, 1,1))
			&&	(img = img.data)
			&&	img.slice
			)
		)
	) {
		return img.slice(0,4);
	}

	if (TESTING > 2) console.error('getFirstPixelRGBA failed:', arguments);
}

function getAutoCropArea(img, bgToCheck) {
const	imageData = getImageDataFromCanvasOrImage(img);

	if (!isNonNullImageData(imageData)) {
		return;
	}

const	w = imageData.width;
const	h = imageData.height;
const	data = imageData.data;
const	totalBytes = data.length;
const	horizontalBytes = w << 2;

let	bgRGBA;
let	bgPixelIndex = -1;
let	foundBottom = -1;
let	foundRight = -1;
let	foundLeft = -1;
let	foundTop = -1;

	if (
		bgToCheck
	&&	bgToCheck.length
	&&	bgToCheck !== 'transparent'
	) {
		if (bgToCheck === 'topleft') bgPixelIndex = 0; else
		if (bgToCheck === 'topright') bgPixelIndex = w - 1; else
		if (bgToCheck === 'bottomleft') bgPixelIndex = w*(h - 1); else
		if (bgToCheck === 'bottomright') bgPixelIndex = (w*h) - 1;

		if (bgPixelIndex >= 0) {
		const	bgByteIndex = bgPixelIndex << 2;

			bgRGBA = data.subarray(bgByteIndex, bgByteIndex + 4);
		} else {
			if (isString(bgToCheck)) {
				bgToCheck = getRGBAFromColorCodeOrName(bgToCheck);
			}

			if (isArray(bgToCheck)) {
				bgRGBA = getRGBACutOrPadded(bgToCheck);
			}
		}
	}

	if (!isArray(bgRGBA)) {
		bgRGBA = TRANSPARENT_COLOR_VALUE_ARRAY;
	}

//* Find fully transparent areas:

	if (bgRGBA[3] === 0) {

		find_top:
		for (let index = 3; index < totalBytes; index += 4) {
			if (data[index]) {
				foundTop = Math.floor(index / horizontalBytes);

				break find_top;
			}
		}

	//* Found no content:

		if (foundTop < 0) {
			return;
		}

	//* Found something:

		find_bottom:
		for (let index = totalBytes - 1; index >= 0; index -= 4) {
			if (data[index]) {
				foundBottom = Math.floor(index / horizontalBytes);

				break find_bottom;
			}
		}

	//* Reduce field of search:

	const	foundTopIndex = (foundTop * horizontalBytes) + 3;
	const	foundBottomIndex = (foundBottom * horizontalBytes) + 3;

		find_left:
		for (let x = 0; x < w; ++x)
		for (let index = (x << 2) + foundTopIndex; index <= foundBottomIndex; index += horizontalBytes) {
			if (data[index]) {
				foundLeft = x;

				break find_left;
			}
		}

		find_right:
		for (let x = w-1; x >= 0; --x)
		for (let index = (x << 2) + foundTopIndex; index <= foundBottomIndex; index += horizontalBytes) {
			if (data[index]) {
				foundRight = x;

				break find_right;
			}
		}
	} else {

//* Find same RGBA filled areas:

	let	index = totalBytes;

		find_bottom:
		while (index--) {
			if (data[index] !== bgRGBA[index & 3]) {
				foundBottom = Math.floor(index / horizontalBytes);

				break find_bottom;
			}
		}

	//* Found no content:

		if (foundBottom < 0) {
			return;
		}

	//* Found something:

		find_top:
		for (let index = 0; index < totalBytes; ++index) {
			if (data[index] !== bgRGBA[index & 3]) {
				foundTop = Math.floor(index / horizontalBytes);

				break find_top;
			}
		}

	//* Reduce field of search:

	const	foundTopIndex = (foundTop * horizontalBytes);
	const	foundBottomIndex = (foundBottom * horizontalBytes);

		find_left:
		for (let x = 0; x < w; ++x)
		for (let index = (x << 2) + foundTopIndex; index <= foundBottomIndex; index += horizontalBytes) {
			if (
				data[index  ] !== bgRGBA[0]
			||	data[index|1] !== bgRGBA[1]
			||	data[index|2] !== bgRGBA[2]
			||	data[index|3] !== bgRGBA[3]
			) {
				foundLeft = x;

				break find_left;
			}
		}

		find_right:
		for (let x = w-1; x >= 0; --x)
		for (let index = (x << 2) + foundTopIndex; index <= foundBottomIndex; index += horizontalBytes) {
			if (
				data[index  ] !== bgRGBA[0]
			||	data[index|1] !== bgRGBA[1]
			||	data[index|2] !== bgRGBA[2]
			||	data[index|3] !== bgRGBA[3]
			) {
				foundRight = x;

				break find_right;
			}
		}
	}

const	foundWidth = foundRight - foundLeft + 1;
const	foundHeight = foundBottom - foundTop + 1;

	return {
		'left'   : foundLeft
	,	'right'  : foundRight

	,	'top'    : foundTop
	,	'bottom' : foundBottom

	,	'width'  : foundWidth
	,	'height' : foundHeight
	};
}

function addButton(parent, text, func) {
const	button = cre('button', parent);
	button.textContent = text || button.tagName;

	if (func) {
		button.setAttribute('onclick', func);
	}

	return button;
}

function addNamedButton(container, name, label) {
const	button = addButton(container, getLocalizedText(label || name));
	button.name = name || label;

	return button;
}

function addButtonGroup(container, group) {

const	buttonsBox = cre('div', container);
	buttonsBox.className = 'panel';

	for (const buttonName in group) {
	const	entry = group[buttonName];

		if (isString(entry)) {
			addNamedButton(buttonsBox, buttonName, entry);
		} else
		if (isNonNullObject(entry)) {
		const	nestedBox = addButtonGroup(buttonsBox, entry);
			nestedBox.classList.add('row');
		}
	}

	return container;
}

function addOption(parent, text, value) {
const	option = cre('option', parent);

	text = getJoinedOrEmptyText(text);
	value = getJoinedOrEmptyText(value) || text;

	option.value = value;
	option.textContent = text;

	return option;
}

function trimParam(text) {
	return (
		String(text)
		.replace(regTrimParam, '')
	);
}

function getOtherSwitchParamName(switchType, switchName) {
const	names = SWITCH_NAMES_BY_TYPE[switchType];
const	index = names.indexOf(switchName);

	return names[index === 0 ? 1 : 0];
}

function isLayerGroupMasked(layers) {
	return (
		isArray(layers)
	&&	layers.length > 1
	&&	regLayerBlendModeMask.test(layers[0].blendMode)
	);
}

function getNameForAuxLayer(prefix, name) {
let	fullText, shorterText;

	if (
		SAVE_ADDITIONAL_LAYER_NAMES
	&&	(name = trim(name)).length > 0
	&&	(fullText = trim(
			name
			.replace(regSanitizeLayerComment, '')
			.replace(regSpace, ' ')
		)).length > 0
	) {
		if (fullText.length > 32) {
			shorterText = trim(
				name
				.replace(regSanitizeLayerName, '')
				.replace(regSanitizeLayerComment, '')
				.replace(regSpace, ' ')
			);
		}

		return '(' + prefix + ': ' + (shorterText || fullText) + ')';
	}

	return '(' + prefix + ')';
}

function getTruthyValue(value) {
	return !(
		!value
	||	!(value = String(value))
	||	FALSY_STRINGS.includes(value.toLowerCase())
	);
}

function getNormalizedOpacity(numValue) {
	return Math.max(0, Math.min(1, orz(numValue) / MAX_CHANNEL_VALUE));
}

function getNormalizedBlendMode(text, remaps, replacements) {
	remaps = remaps || BLEND_MODES_REMAP;
	replacements = replacements || BLEND_MODES_REPLACE;

const	blendMode = String(text).toLowerCase();
let	replaced;

	return (
		remaps[blendMode]
	||	remaps[
			replaced = trim(
				replacements.reduce(
					(text, [ from, to ]) => text.replace(from, to || '')
				,	blendMode
				)
			)
		]
	||	replaced
	||	blendMode
	);
}

function getOraBlendMode(text) {
	return getNormalizedBlendMode(
		text
	,	BLEND_MODES_REMAP_TO_ORA
	,	BLEND_MODES_REPLACE_TO_ORA
	);
}

function getBlendModeFunctionName(text) { return text.replace(/\W+/g, '_').toLowerCase(); }

function getParentLayer(layer, stopConditionCallback) {
	if (!layer) {
		return null;
	}

const	isStopConditionDefined = isFunction(stopConditionCallback);

	while (layer = layer.parent) {
		if (
			layer.params	//* <- skip arrays, stop on actual layer objects
		&&	(
				!isStopConditionDefined
			||	stopConditionCallback(layer)	//* <- optionally look deeper for something else
			)
		) {
			break;
		}
	}

	return layer;
}

function getLayerVisibilityParent(layer) {
	if (layer.copyPastedTo) {
		return null;
	}

	return layer.clippingLayer || getParentLayer(layer);
}

function getLayerChain(layer, getNextLayerCallback) {
const	layers = [];

	while (layer) {
		layers.push(layer);

		layer = getNextLayerCallback(layer);
	}

	return layers.reverse();
}

function getLayerNestingChain(layer) { return getLayerChain(layer, getParentLayer); }
function getLayerVisibilityChain(layer) { return getLayerChain(layer, getLayerVisibilityParent); }

function getLayerPathNamesChain(layer, flags) {
	if (!layer) {
		return DUMMY_EMPTY_ARRAY;
	}

	if (!isNonNullObject(flags)) {
		flags = {};
	}

const	path = (flags.includeSelf ? [ layer.name || layer.nameOriginal ] : []);

	while (layer = getParentLayer(layer)) {
		path.unshift(layer.name || layer.nameOriginal);
	}

	if (flags.asText) {
		return path.join(flags.separator || ' / ');
	}

	return path;
}

function getLayerPathText(layer) {
	return getLayerPathNamesChain(layer, FLAG_LAYER_PATH_TEXT);
}

function getJoinedNames(layers) {
	return layers.map((layer) => (layer.name || layer.nameOriginal)).join(' / ');
}

function getLayersTopSeparated(layers) {
let	layersToRender = DUMMY_EMPTY_ARRAY;

	while (isNonEmptyArray(layers)) {
		layersToRender = layers.filter(isLayerRendered);

		if (layersToRender.length > 1) {
			return layersToRender;
		} else
		if (layersToRender.length > 0) {
			layers = layersToRender[0].layers;
		} else {
			break;
		}
	}

	return layersToRender;
}

function isLayerClippedOrMask(layer) {
	if (TESTING && !(isNonNullObject(layer) && layer.blendMode)) {
		console.error('isLayerClippedOrMask: No blendMode, maybe not a layer:', [ layer, getLayerPathText(layer) ]);
	}

	return (
		// regLayerBlendModeAlpha.test(layer.blendMode)
		regLayerBlendModeClip.test(layer.blendMode)
	||	regLayerBlendModeMask.test(layer.blendMode)
	);
}

function isLayerRendered(layer) {
	if (TESTING && !(isNonNullObject(layer) && layer.params)) {
		console.error('isLayerRendered: No params, maybe not a layer:', [ layer, getLayerPathText(layer) ]);
	}

	return !(
		layer.isSkipped
	||	layer.params.skip
	||	layer.params.skip_render
	||	(layer.clippingLayer && !isLayerRendered(layer.clippingLayer))
	);
}

function isLayerSkipped(layer) {
	if (TESTING && !(isNonNullObject(layer) && layer.params)) {
		console.error('isLayerSkipped: No params, maybe not a layer:', [ layer, getLayerPathText(layer) ]);
	}

	return !!(
		layer.isSkipped
	||	layer.params.skip
	||	(regLayerNameToSkip && regLayerNameToSkip.test(layer.name))
	||	(layer.clippingLayer && isLayerSkipped(layer.clippingLayer))
	);
}

function hasImageToLoad(layer) {
	return (
		layer.params.color_code
	||	IMAGE_DATA_KEYS_TO_LOAD.some((key) => (key in layer))
	||	(
			layer.mask
		&&	IMAGE_DATA_KEYS_TO_LOAD.some((key) => (key in layer.mask))
		)
	||	(
			!layer.layers
		&&	layer.width > 0
		&&	layer.height > 0
		)
	);
}

//* Pile of hacks and glue to get things working:

async function getOrLoadFixedImage(project, layer) {
const	img = layer.img || await getOrLoadImage(project, layer);

	if (img) {
		img.top  = layer.top;
		img.left = layer.left;
	}

	return img;
}

async function getOrLoadImage(project, layer) {

	async function thisToPngTryOne(target, node) {

		function getResultPromiseIfMethodExists(methodName) {
			return (
				isNonRecursiveFunction(node[methodName])
				? new Promise(
					(resolve, reject) => (
						hasPrefix(methodName, 'to')
						? resolvePromiseOnImageLoad(node[methodName](), resolve, reject)
						: node[methodName](resolve, reject)
					)
				).catch(catchPromiseError)
				: null
			);
		}

		function isNonRecursiveFunction(func) {
			return (
				func
			&&	isFunction(func)
			&&	(
					func !== getOrLoadImage
				||	node !== target
				)
			);
		}

		if (isImageElement(node)) {
			return node;
		}

	let	pixelData, img;

//* Try converting raw pixel data:

		if (pixelData = getPropByAnyOfNamesChain(node, 'imageData', 'imgData', 'maskData', 'pixelData')) {
		const	imageData = {
				'data' : getPropByAnyOfNamesChain(pixelData, 'data')
			,	'width' : getPropFromAnySource('width', pixelData, target, node)
			,	'height' : getPropFromAnySource('height', pixelData, target, node)
			};

			if (img = (
				getRGBAFromDataIfColorFill(imageData, project, layer)
			||	await getImageElementFromData(imageData, project)
			)) {
				return img;
			}
		}

//* Try library-provided methods, which internally may use canvas API and possibly premultiply alpha, trading precision for speed:

		for (
			const methodName
			of [
				'loadImage',
				'toImage',
				'toImagePngBlobPromise',
				'toImagePngBase64Promise',
				'toPng',
			]
		) {
			if (img = await getResultPromiseIfMethodExists(methodName)) {
				return img;
			}
		}

		return null;
	}

	async function thisToPngTryEach(...targets) {

	let	img;

		for (const target of targets) if (isNonNullObject(target))
		for (
			const sourceOrTarget
			of (target.isProject ? [
				target.sourceData
			,	target.sourceDataFile
			// ,	target.sourceDataNode
			,	target
			] : [
				target
			])
		) if (isNonNullObject(sourceOrTarget))
		for (
			const mergedOrNode
			of (layer ? [
				sourceOrTarget
			] : [
				sourceOrTarget.mergedImage
			,	sourceOrTarget.prerendered
			,	sourceOrTarget.thumbnail
			,	sourceOrTarget
			])
		) if (isNonNullObject(mergedOrNode))
		for (
			const imgOrNode
			of [
				mergedOrNode.image
			,	mergedOrNode.img
			,	mergedOrNode
			]
		) if (isNonNullObject(imgOrNode))
		if (img = await thisToPngTryOne(target, imgOrNode)) {

			if (
				(
					PNG_OPTIMIZE_ALL
				||	PNG_OPTIMIZE_UNCOMPRESSED
				)
			&&	isImageElement(img)
			&&	!img.imageDataLength
			) {
			let	buffer;
			const	url = img.src;
			const	imageSize = getImageContentSize(img);
			const	fileSize = (
					img.file_size
				||	img.fileSize
				||	getPropByNameChain(
						buffer = await getArrayBufferPromiseFromURL(url)
					,	'byteLength'
					)
				);

				if (
					PNG_OPTIMIZE_ALL
				||	(
						fileSize >
						imageSize.width *
						imageSize.height * 3
					)
				) {
				const	imageData = await getImageDataDecodedFromImage(buffer || url);
				const	reencodedImage = (
						getRGBAFromDataIfColorFill(imageData, project, layer)
					||	await getImageElementFromData(imageData, project)
					);

					if (reencodedImage) {

						if (TESTING_PNG) console.log('getOrLoadImage: reencoded', [
							'imageDataLength:', img.imageDataLength,
							'img:', img,
							'url:', url,
							'size:', fileSize,
							'buffer:', buffer,
							'imageData:', imageData,
							'reencodedImage:', reencodedImage,
							'reencodedSize:', reencodedImage.fileSize,
							'layer:', layer,
							'project:', project,
						]);

						img = reencodedImage;
					}
				}
			} else
			if (img.imageDataLength) {

				if (TESTING_PNG > 1) console.log('getOrLoadImage: skipped reencoding', [
					'fileSize:', img.fileSize,
					'imageDataLength:', img.imageDataLength,
					'img:', img,
					'layer:', layer,
					'project:', project,
				]);
			}

			if (layer) {
				target.img = img;
			} else {
				target.mergedImage = img;
			}

			if (layer) {
				if (layer.top)  img.top  = layer.top;
				if (layer.left) img.left = layer.left;
			}

			if (project) {
				if (!layer) {
					img.alt =
					img.title = project.fileName;
				} else
				if (addToListIfNotYet(project.imagesLoaded, img)) {
					img.alt =
					img.title = layer.name;
				}

			const	url = img.src;

				if (hasPrefix(url, BLOB_PREFIX)) {
					await addURLToTrackList(
						(
							DEDUPLICATE_LOADED_IMAGES
							? { url, img }
							: url
						)
					,	project
					);
				}
			}

			return img;
		}

		return null;
	}

	try {
		return await thisToPngTryEach(layer || project);
	} catch (error) {
		if (layer) {
			console.error('Failed to get layer or mask image:', [ getLayerPathText(layer), error ]);
		} else {
			console.error('Failed to get project image:', error);
		}
	}
}

//* Page-specific functions: internal, loading *-------------------------------

function isStopRequestedAnywhere(...sources) {
	return (
		isStopRequested
	||	sources.some(
			(obj) => (
				isNonNullObject(obj)
			&&	(
					obj.isStopRequested
				||	(
						obj.buttonTab
					&&	obj.buttonTab.isStopRequested
					)
				)
			)
		)
	);
}

async function removeProjectView(fileId) {
const	countDeleted = getAllById(fileId).reduce(
		(count, container) => {
			if (container.project) {
				container.project.isStopRequested = true;
			}

			if (del(container)) {
				++count;
			}
		}
	,	0
	);

	if (countDeleted && LOG_ACTIONS) {
		logTime('"' + fileId + '" closed, ' + countDeleted + ' element(s) removed');
	}
}

async function addProjectViewTab(sourceFile, startTime) {

	if (START_WITH_OPEN_FIRST_MENU_TAB) {
		closeAllDropdownMenuTabs(getAllByClass('menu-bar')[0]);
	}

	if (!sourceFile) {
		return false;
	}

	if (!sourceFile.name) {
		if (sourceFile.url) {
			sourceFile.name = getFileName(getFilePathFromUrl(sourceFile.url));
		}
	}

	if (!sourceFile.name) {
		return false;
	}

	if (!sourceFile.baseName) {
		sourceFile.baseName = getFileBaseName(sourceFile.name);
	}

	if (!sourceFile.ext) {
		sourceFile.ext = getFileExt(sourceFile.name);
	}

//* Prepare detached branch of DOM:

const	buttonTab = cre('div', getOneById('loaded-files-selection'));
	buttonTab.className = 'button loading';

const	buttonSelect = cre('div', buttonTab);	//* <- not 'button' tag, because it breaks :hover in CSS in Firefox 56
	buttonSelect.className = 'button-select';

const	buttonThumb = cre('div', buttonSelect);
	buttonThumb.className = 'button-thumbnail';

const	imgHover = cre('div', buttonThumb);
	imgHover.className = 'thumbnail-hover';

const	imgThumb = cre('img', imgHover);
	imgThumb.className = 'thumbnail';

const	buttonText = cre('div', buttonSelect);
	buttonText.className = 'button-text';

const	buttonFileName = cre('div', buttonText);
	buttonFileName.className = 'button-name';
	buttonFileName.textContent = buttonFileName.title = sourceFile.name;

let	buttonStatus;

	if (TAB_STATUS_TEXT) {
		buttonStatus = cre('div', buttonText);
		buttonStatus.className = 'button-status';
	}

const	buttonClose = cre('div', buttonTab);
	buttonClose.className = 'button-close';
	buttonClose.title = getLocalizedText('hint_close_tab');

	buttonClose.setAttribute('onclick', 'closeProject(this)');

	setImageSrc(imgThumb);

const	projectButtons = {
		buttonTab,
		buttonText,
		buttonStatus,
		imgThumb,
		'errorParams' : sourceFile.ext,
		'errorPossible' : 'project_status_error_file_type',
	};

	updateProjectOperationProgress(projectButtons, 'project_status_loading');

let	project, container;

	try {
		project = await getNormalizedProjectData(sourceFile, projectButtons);

		if (project && !isStopRequestedAnywhere(project, projectButtons)) {
			buttonTab.project = project;

			container = (
				await getProjectViewMenu(project)
			||	await getProjectViewImage(project)
			);

			if (isStopRequestedAnywhere(project, projectButtons)) {
				container = null;
			}
		}

		if (container) {
		const	fileId = 'loaded-file: ' + sourceFile.name;

			cleanupObjectTree(
				project
			,	CLEANUP_PROJECT_LAYERS_RECURSIVE_KEYS
			,	(
					TESTING
					? CLEANUP_PROJECT_AFTER_LOAD_KEYS
					: CLEANUP_PROJECT_IF_NOT_TESTING_KEYS
				)
			);

			container.className = 'loaded-file';
			container.project = project;
			project.container = container;

		let	result = !isStopRequestedAnywhere(project, projectButtons);

			if (result) {
				if (!project.options) {
					buttonTab.className = 'button loaded without-options';

					updateProjectOperationProgress(projectButtons, 'project_status_ready_no_options');
				} else
				if (result = await updateMenuAndShowImage(project) || TESTING) {
					await updateBatchCount(project);

					if (!FILE_NAMING_SUMMARY_HEADER) updateFileNamingPanel(project);

					updateFileNaming(project);

					buttonTab.className = 'button loaded with-options';
				}
			}

//* Attach prepared DOM branch to visible document:

			if (result && !isStopRequestedAnywhere(project, projectButtons)) {
				project.isLoaded = true;

				removeProjectView(fileId);
				container.id = buttonTab.id = fileId;

			const	parent = getOneById('loaded-files-view')
				parent.appendChild(container);

				buttonSelect.setAttribute('onclick', 'selectProject(this)');

				if (
					(lastTimeProjectTabSelectedByUser < startTime)
				||	(getAllByClass('show', parent).length === 0)
				) {
					selectProject(buttonSelect, true);
				}

				return true;
			}
		}

//* Cleanup on errors or cancel:

	} catch (error) {
		logError(error, arguments);
	}

	buttonTab.className = 'button loading failed';

	if (isStopRequestedAnywhere(project, projectButtons)) {
		project = null;
		projectButtons.errorPossible = 'project_status_aborted';
	}

	updateProjectOperationProgress(
		projectButtons
	,	(
			getPropByNameChain(project, 'loading', 'errorPossible')
		||	getPropByNameChain(projectButtons, 'errorPossible')
		||	'project_status_error'
		)
	,	...asArray(
			getPropByNameChain(project, 'loading', 'errorParams')
		||	getPropByNameChain(projectButtons, 'errorParams')
		||	DUMMY_EMPTY_ARRAY
		)
	);

	setTimeout(() => removeFailedTab(buttonTab), 2000);

	return false;
}

function removeFailedTab(buttonTab) {
	buttonTab.classList.add('fade-out');

	setTimeout(() => del(buttonTab), 800);
}

async function getFileFromLoadingData(data, projectButtons) {

	projectButtons.errorPossible = 'project_status_error_loading_file';
	projectButtons.errorParams = data.name;

	if (isNonNullObject(data)) {
		if (
			!data.file
		&&	data.url
		) {
			data.file = await getFilePromiseFromURL(data.url, 'blob', projectButtons).catch(catchPromiseError);
		}

		return data.file;
	}
}

async function getNormalizedProjectData(sourceFile, projectButtons) {

	async function tryFileParserFunc(func, project) {
		try {
			return await func(project);
		} catch (error) {
			logError(error, arguments);
		}

		return null;
	}

	if (!sourceFile) {
		return null;
	}

	if (READ_FILE_CONTENT_TO_GET_TYPE) {
		if (!sourceFile.file) {
			if (! await getFileFromLoadingData(sourceFile, projectButtons)) {
				return null;
			}
		}
	}

const	{ buttonTab, buttonText, buttonStatus, imgThumb } = projectButtons;
const	{ name : fileName, baseName, ext } = sourceFile;

const	mimeType = getPropByNameChain(sourceFile, 'file', 'type');
const	actionLabel = 'processing document structure';

let	loadersTried = 0;
let	project, totalStartTime;

	try_loaders:
	for (const loader of FILE_TYPE_LOADERS) if (loader)
	if (
		loader.dropFileExts.includes(ext)
	||	loader.inputFileMimeTypes.includes(mimeType)
	) for (const func of loader.handlerFuncs) {

		projectButtons.errorPossible = 'project_status_error_in_format';

	const	startTime = getTimeNow();

		if (!loadersTried++) {
			totalStartTime = startTime;

			if (LOG_ACTIONS) logTime('"' + fileName + '" started ' + actionLabel);
		}

		project = {
			fileName
		,	baseName
		,	buttonTab
		,	buttonText
		,	buttonStatus
		,	'thumbnail' : imgThumb
		,	'isProject' : true
		,	'isUsingAllLayers' : true
		,	'usedFoldersCount' : 0
		,	'usedLayersCount' : 0
		,	'foldersCount' : 0
		,	'layersCount' : 0
		,	'imagesCount' : 0
		,	'imagesLoadedCount' : 0
		,	'imagesLoaded' : []
		,	'loading' : {
				startTime
			,	'data' : sourceFile
			,	'images' : []
			,	'errorPossible' : 'project_status_error_in_format'
			}
		};

		if (await tryFileParserFunc(func, project)) {
			break try_loaders;
		} else
		if (isStopRequestedAnywhere(project, projectButtons)) {
			projectButtons.errorPossible = 'project_status_aborted';

			break try_loaders;
		} else {
		const	loadingError = getPropByNameChain(project, 'loading', 'errorPossible');
		const	loadingContext = getPropByNameChain(project, 'loading', 'errorParams');

			if (loadingError) {
				projectButtons.errorPossible = loadingError;

				if (loadingContext) {
					projectButtons.errorParams = loadingContext;
				}
			}
		}

		project = null;
	}

	if (loadersTried > 0) {
	const	tookTime = getTimeNow() - totalStartTime;

		if (LOG_ACTIONS) logTime(
			'"' + fileName + '"'
		+	(
				project
				? ' finished ' + actionLabel + ', took '
				: ' stopped by ' + (
					isStopRequestedAnywhere(project, projectButtons)
					? 'request'
					: 'error'
				) + ' while ' + actionLabel + ' after '
			)
		+	tookTime
		+	' ms total'
		);
	} else {
		if (TESTING) console.error(
			'Error: Unknown file type:'
		,	[
				ext
			,	mimeType
			,	fileName
			]
			.filter(arrayFilterNonEmptyValues)
			.filter(arrayFilterUniqueValues)
		);
	}

	if (isStopRequestedAnywhere(project, projectButtons)) {
		return null;
	}

	return project;
}

async function getProjectViewMenu(project) {

	async function preloadProjectImages(project) {

		project.loading.errorPossible = 'project_status_error_in_images';

	const	images = (
			project.loading.images
			.filter(arrayFilterUniqueValues)
			.filter(hasImageToLoad)
		);

	const	imagesCount = project.loading.imagesCount = images.length;
	const	fileName = project.fileName;
	const	actionLabel = (
			PRELOAD_LAYER_IMAGES
			? 'preloading ' + imagesCount + ' images or colors'
			: 'checking colors of ' + imagesCount + ' layers'
		);

		if (LOG_ACTIONS) logTime('"' + fileName + '" started ' + actionLabel);

//* Try loading one by one to avoid flood of errors:

	const	startTime = getTimeNow();

	let	lastPauseTime = startTime;
	let	result, layer;

		while (
			!isStopRequestedAnywhere(project)
		&&	(images.length > 0)
		&&	(layer = images.pop())
		&&	(result = await getLayerImageLoadPromise(layer, project))
		&&	(result = await getLayerMaskLoadPromise(layer.mask, project))
		) if (
			ADD_PAUSE_AT_INTERVALS
		&&	lastPauseTime + PAUSE_WORK_INTERVAL < getTimeNow()
		) {
			updateProjectLoadedImagesCount(project);

			await pause(PAUSE_WORK_DURATION);

			lastPauseTime = getTimeNow();
		}

	const	tookTime = getTimeNow() - startTime;
	const	loadedCount = project.imagesLoadedCount;
	const	skippedCount = imagesCount - loadedCount;
	const	isStopRequested = isStopRequestedAnywhere(project);
	const	actionSummary = (
			!skippedCount
			? '' : (
				', skipped ' + skippedCount
			+	', loaded ' + loadedCount
			)
		);

		if (LOG_ACTIONS) logTime(
			'"' + fileName + '"'
		+	(
				result
				? ' finished ' + actionLabel + actionSummary + ', took '
				: ' stopped by ' + (
					isStopRequested
					? 'request'
					: 'error'
				) + ' while ' + actionLabel + actionSummary + ' after '
			)
		+	tookTime
		+	' ms'
		);

		return isStopRequested ? false : result;
	}

	async function getProjectOptionsContainer(project) {

		try {
			project.loading.errorPossible = 'project_status_error_in_options';

		const	options = getProjectOptions(project);

			if (!options) {
				if (LOG_ACTIONS) logTime('"' + project.fileName + '" has no options.');
			} else
			if (await preloadProjectImages(project)) {

				project.loading.errorPossible = 'project_status_error_creating_menu';
				project.options = options;
				project.layersTopSeparated = getLayersTopSeparated(project.layers);

			const	sectionNames = [];
			const	listNamesBySection = {};
			const	listNamesBySectionInitial = {};
			const	orderParams = project.namePartsOrderParams || [];

			const	isAllOrderAutoSorted = orderParams.includes('sort');
			const	isAllOrderKeptAsGiven = orderParams.includes('given');

			const	isSectionOrderKeptAsGiven = (
					isAllOrderKeptAsGiven
				||	orderParams.includes('given-types')
				||	orderParams.includes('given-sections')
				);

			const	isListOrderKeptAsGiven = (
					isAllOrderKeptAsGiven
				||	orderParams.includes('given-lists')
				||	orderParams.includes('given-options')
				);

			const	isSectionOrderAutoSorted = (
					isAllOrderAutoSorted
				||	orderParams.includes('sort-types')
				||	orderParams.includes('sort-sections')
				);

			const	isListOrderAutoSorted = (
					isAllOrderAutoSorted
				||	orderParams.includes('sort-lists')
				||	orderParams.includes('sort-options')
				);

			const	autoSortSectionNames = (
					!isSectionOrderKeptAsGiven
				&&	(
						isSectionOrderAutoSorted
					||	SORT_OPTION_SECTION_NAMES
					)
				);

			const	autoSortListNames = (
					!isListOrderKeptAsGiven
				&&	(
						isListOrderAutoSorted
					||	SORT_OPTION_LIST_NAMES
					)
				);

				for (const sectionName in options)
				if (NAME_PARTS_ORDER.includes(sectionName)) {

					addToListIfNotYet(sectionNames, sectionName);

				const	listNames = listNamesBySection[sectionName] = [];
				const	listNamesOrdered = Object.keys(options[sectionName]);

					if (autoSortListNames) {
						listNamesOrdered.sort();
					}

					for (const listName of listNamesOrdered) {
						addToListIfNotYet(listNames, listName);
					}

					listNamesBySectionInitial[sectionName] = listNames.slice();
				}

			const	sectionNamesDefault = NAME_PARTS_ORDER.filter(
					(sectionName) => sectionNames.includes(sectionName)
				);

//* Forget initial order from the file:

				if (autoSortSectionNames) {
					sectionNames.sort();
				} else
				if (!isSectionOrderKeptAsGiven) {
					arrayAssignValues(sectionNames, sectionNamesDefault);
				}

//* Move names to front, in reversed order from given params:

				for (
				let	paramIndex = orderParams.length;
					paramIndex--;
				) {
				const	sectionName = orderParams[paramIndex];
				const	orderIndex = sectionNames.indexOf(sectionName);

					if (orderIndex > 0) {
						arrayMoveValue(sectionNames, orderIndex, 0);
					}
				}

//* Remember resulting order as initial for reset:

			const	sectionNamesInitial = sectionNames.slice();

				project.namePartsOrder = {
					sectionNames,
					sectionNamesDefault,
					sectionNamesInitial,
					listNamesBySection,
					listNamesBySectionInitial,
				};

//* Render default set when everything is ready:

			const	container = createProjectView(project);
				createOptionsMenu(project, getAllByClass('project-options', container)[0] || container);

				return container;
			}
		} catch (error) {
			logError(error, arguments);

			if (project.options) {
				project.options = null;
				delete project.options;
			}
		}

		return null;
	}

	function getProjectOptions(project) {

		function processUnskippedLayer(layer) {

			if (layer.isSkipped) {
				return;
			}

			function getOptionGroup(sectionName, listName) {
				if (!isNonNullObject(options)) {
					options = {};
				}

				sectionName = String(sectionName);
				listName    = String(listName);

			const	section     = getOrInitChild(options, sectionName);
			const	optionGroup = getOrInitChild(section, listName, 'params', 'items');

				return optionGroup;
			}

			function checkSwitchParams(globalOptionParams) {
				for (const switchType in SWITCH_NAMES_BY_TYPE)
				for (const switchName of SWITCH_NAMES_BY_TYPE[switchType])
				if (params[switchName]) {

				const	switchParams = getOrInitChild(project, 'switchParamNames');
				const	switchParam  = getOrInitChild(switchParams, switchType);

					if (!switchParam.implicit) {
						switchParam.implicit = getOtherSwitchParamName(switchType, switchName);
						switchParam.explicit = switchName;
					}

					globalOptionParams[switchName] = true;
				}
			}

			function checkMinMaxParams(params, optionParams, paramName) {
			const	paramMS = params[paramName];

				if (isNonNullObject(paramMS)) {
				const	optionMS = optionParams[paramName];

					if (isNonNullObject(optionMS)) {
						if (optionMS.min > paramMS.min) optionMS.min = paramMS.min;
						if (optionMS.max < paramMS.max) optionMS.max = paramMS.max;
					} else {
						optionParams[paramName] = {
							'min' : paramMS.min
						,	'max' : paramMS.max
						};
					}
				}

			}

			function addOptionGroup(sectionName, listName) {
			const	optionGroup = getOptionGroup(sectionName, listName);
			const	optionParams = optionGroup.params;

				checkSwitchParams(optionParams);
				checkMinMaxParams(params, optionParams, 'multi_select');

				for (const paramName of PARAM_KEYWORDS_SET_VALUE_TO_TRUE) {
					if (params[paramName]) {
						optionParams[paramName] = true;
					}
				}

				return optionGroup;
			}

			function addOptionItem(layer, sectionName, listName, optionName) {
				layer.isOption = true;

				if (!layer.type) {
					layer.type = sectionName.replace(regLayerTypeSingleTrim, '');
				}

			const	optionGroup = getOptionGroup(sectionName, listName);
			const	optionParams = optionGroup.params;
			const	optionItems = optionGroup.items;
			const	optionItemLayers = getOrInitChild(optionItems, optionName, Array);

				if (optionName !== '') {
					for (const paramName of PARAM_KEYWORDS_SET_VALUE_TO_NAME)  {
						if (params[paramName]) {
							optionParams[paramName] = optionName;
						}
					}

					optionItemLayers.push(layer);
				}
			}

			function addOptionsFromParam(sectionName, listName) {

				function addOptionsFromParamKeywords(keywordsList, paramList) {
					for (const optionValue of paramList) {
					let	optionName = String(optionValue);

						if (isRealNumber(optionValue)) {
							optionItems[optionName] = optionValue;
						} else {
							optionName = optionName.replace(regNonAlphaNum, '').toLowerCase();

							if (PARAM_KEYWORDS_SHORTCUT_FOR_ALL.includes(optionName)) {
								for (const optionName of keywordsList) {
									optionItems[optionName] = optionName;
								}
							} else
							if (keywordsList.includes(optionName)) {
								optionItems[optionName] = optionName;
							} else
							if (getRGBAFromColorCodeOrName(optionValue)) {
								optionItems[optionValue] = optionValue;
							}
						}
					}
				}

			const	param = params[sectionName];

				if (!param) {
					return;
				}

				if (!listName && sectionName === 'collage') {
					for (const listName in param) {
						addOptionsFromParam(sectionName, listName);
					}

					return;
				}

			const	optionGroup = addOptionGroup(sectionName, listName || sectionName);
			const	optionParams = optionGroup.params;
			const	optionItems = optionGroup.items;

				checkSwitchParams(optionParams);

				if (sectionName === 'separate') {
					if (!optionParams.totalCount) {
						optionParams.totalCount = 0;
					}

					if (!isNonNullObject(param)) {
						optionParams.useAutoRoot = true;
					} else {
						if (param.useAutoRoot) {
							optionParams.useAutoRoot = true;
						}

					const	naming = param.naming;

						if (naming) {
							optionParams.naming = naming;
						}

					const	groupNames = param.groupNames;

						if (isArray(groupNames)) {
							for (const optionName of groupNames) {
							let	renderedLayers;
							let	renderedCount;

								if (
									layersInside
								&&	(renderedLayers = layer.layers.filter(isLayerRendered))
								&&	(renderedCount = renderedLayers.length) > 0
								&&	getLayerVisibilityChain(layer).every(isLayerRendered)
								) {
								const	optionItemLayers = getOrInitChild(optionItems, optionName, Array);

									if (addToListIfNotYet(optionItemLayers, layer)) {
										optionParams.totalCount += renderedCount;
									}
								}
							}
						}
					}
				} else
				if (sectionName === 'side') {
					for (const optionName of VIEW_SIDES) {
						optionItems[optionName] = getLocalizedText(sectionName + '_' + optionName);
					}

				const	index = VIEW_SIDES.indexOf(param);

					if (index >= 0) {
						params[sectionName] = (
							params.not
							? VIEW_SIDES[index ? 0 : 1]
							: param
						);

						layer.isOnlyForOneSide = true;
					} else
					if (params.if_only) {
						params[sectionName] = VIEW_SIDES[params.not ? 0 : 1];

						layer.isOnlyForOneSide = true;
					} else {
						layer.isOrderedBySide = true;
					}
				} else
				if (sectionName === 'paddings') {
				const	paddings = params['radius'];

					if (isArray(paddings)) {
						for (let padding of paddings) {
							if (isString(padding)) {
								padding = JSON.parse(padding);
							}

						const	{ method, threshold, dimensions } = padding;
						const	isBox = ('x' in dimensions);
						const	[ openBracket, closeBracket ] = (isBox ? '[]' : '()');
						const	optionNameParts = [
								(
									isBox
									? [dimensions.x, dimensions.y]
									: [dimensions.radius]
								).map(
									(interval) => (
										'in' in interval
										? (
											openBracket
										+	interval.in
										+	'..'
										+	interval.out
										+	closeBracket
										)
										: interval.out
									)
								).join('x') + 'px'
							,	(
									!threshold
									? 'a > ' + threshold
									: ''
								)
							,	(
									method
								&&	PARAM_KEYWORDS_PADDING_METHODS.includes(method)
									? method
									: ''
								)
							];

						const	optionName = (
								optionNameParts
								.filter(arrayFilterNonEmptyValues)
								.join(', ')
							);

							optionItems[optionName] = padding;
						}
					}

					layer.isMaskGenerated = true;
				} else
				if (sectionName === 'autocrop') {
					addOptionsFromParamKeywords(PARAM_KEYWORDS_AUTOCROP, param);
				} else
				if (sectionName === 'collage') {
					if (listName === 'align') {
						addOptionsFromParamKeywords(PARAM_KEYWORDS_COLLAGE_ALIGN, param[listName]);
					} else
					if (isArray(param[listName])) {
						for (const optionValue of param[listName]) {
						const	optionName = String(optionValue);
							optionItems[optionName] = optionValue;
						}
					}
				} else
				if (sectionName === 'zoom' || sectionName === 'opacities') {
				const	format = param.format;

					if (format) {
						optionParams.format = format;
					}

				const	values = param.values;

					if (isArray(values)) {
						for (const optionValue of values) {

//* Pad bare numbers to avoid numeric autosorting in <select>:

						const	optionName = optionValue + '%';

							optionItems[optionName] = (
								sectionName === 'opacities'
								? (orz(optionValue) / 100)
								: optionValue
							);
						}
					}
				}
			}

		const	params = layer.params;
		const	name = layer.name;
		const	names = layer.names;

			if (!names.length || params.none) {
				names.push('');
			}

		const	layersInside = layer.layers;
		const	layerCopyParams = params.copypaste;
		const	fileNamingParts = params.naming_order;

			if (isNonNullObject(fileNamingParts)) {
			const	orderParams = getOrInitChild(project, 'namePartsOrderParams', Array);

				for (const namePart of fileNamingParts) {
					addToListIfNotYet(orderParams, namePart);
				}
			}

			if (isNonNullObject(layerCopyParams)) {
			const	layerParents = getLayerNestingChain(layer);
			const	sourcesByAlias = getOrInitChild(project, 'layersCopyPasteSourcesByAlias');
			const	targetsByAlias = getOrInitChild(project, 'layersCopyPasteTargetsByAlias');

				for (const paramType in layerCopyParams) {

				const	aliases = (
						paramType === 'copy'
						? sourcesByAlias
						: targetsByAlias
					);

					if (paramType === 'copy') {
						layer.isCopySource = true;
					} else {
						layer.isPasteTarget = true;

//* Prevent recursive copypaste, ignore pasting aliases inside any parent labeled as source of that alias:

						layerCopyParams[paramType] = layerCopyParams[paramType].filter(
							(alias) => !layerParents.some(
								(layerParent) => {
								const	aliasesToCopy = getPropByNameChain(
										layerParent.params
									,	'copypaste'
									,	'copy'
									);

									return (
										isArray(aliasesToCopy)
									&&	aliasesToCopy.includes(alias)
									);
								}
							)
						);
					}

					for (const alias of layerCopyParams[paramType]) {
					const	layersByAlias = getOrInitChild(aliases, alias, Array);

						addToListIfNotYet(layersByAlias, layer);
					}
				}
			}

			for (const sectionName of PARAM_OPTIONS_GLOBAL) {
				addOptionsFromParam(sectionName);
			}

			for (const sectionName of PARAM_OPTIONS_FOR_EACH_NAME)
			for (const listName of names) {
				addOptionsFromParam(sectionName, listName);
			}

			if (layer.isOptionList) {
				for (const listName of names) {
					addOptionGroup(layer.type, listName);
				}
			} else {
			let	parent = getParentLayer(layer);

				if (
					parent
				&&	parent.isOptionIfList
				) {
					layer.isOptionIf = true;
				}

				if (
					layer.isInsideColorList
				&&	!layersInside
				) {
					layer.isColor = true;
					parent = getParentLayer(layer, (layer) => !layer.isInsideColorList);
				}

				if (
					parent
				&&	parent.isOptionList
				&&	(layer.isColor || !layer.isInsideColorList)
				) {
					for (const listName of parent.names)
					for (const optionName of names) {
						addOptionItem(layer, parent.type, listName, optionName);
					}
				}
			}

			if (
				layer.isOption
			||	layer.isOptionIf
			) {
				layer.optionParent = (
					layer.isColor
					? getParentLayer(layer, (layer) => !layer.isInsideColorList)
					: getParentLayer(layer)
				);
			}

			if (
				!LAYER_IMAGES_PRELOAD_ALL
			&&	layer.opacity > 0
			) {
				project.loading.images.push(layer);
			}

			if (
				layer.parent
			&&	!layer.isVirtualFolder
			) {
				if (layer.isLayerFolder) {
					++project.usedFoldersCount;
				} else {
					++project.usedLayersCount;
				}
			}

			if (layersInside) {
				processUnskippedLayers(
					layersInside
				,	layer.isColorList
				||	layer.isInsideColorList
				);
			}
		}

		function processUnskippedLayers(layers, isInsideColorList) {

			if (!isNonEmptyArray(layers)) {
				return [];
			}

		let	clippingLayer = null;

			for (
			let	layerIndex = layers.length;
				layerIndex--;
			) {
			const	layer = layers[layerIndex];

				if (layer.isClipped) {
					layer.clippingLayer = clippingLayer;
				} else {
					clippingLayer = (
						layer.isPassThrough
					&&	!layer.isVirtualFolder
						? null	//* <- clipping to passthrough is not yet supported here (or in SAI2)
						: layer
					);
				}

				if (isLayerSkipped(layer)) {
					layer.isSkipped = true;
				} else
				if (isInsideColorList) {
					layer.isInsideColorList = true;
				}
			}

			if (LAYER_IMAGES_PRELOAD_ALL) {
				project.loading.images.push(...layers);
			}

			layers.forEach(processUnskippedLayer);
		}

	let	options;

		processUnskippedLayers(project.layers);

		if (options) {

//* Use dummy layers to process default parameters without adding them to the tree:

			for (const sectionName in PARAM_OPTIONS_ADD_BY_DEFAULT)
			if (!options[sectionName]) {

				processUnskippedLayer(
					getLayerWithParamsFromParamList(
						PARAM_OPTIONS_ADD_BY_DEFAULT[sectionName]
					)
				);
			}

//* Set any undefined batch/layout settings to computed default:

			for (const switchType in SWITCH_NAMES_BY_TYPE) {

			const	switchParams = getOrInitChild(project, 'switchParamNames');
			const	switchParam  = getOrInitChild(switchParams, switchType);

				if (!switchParam.implicit) {
				const	switchName = SWITCH_NAMES_DEFAULT[switchType];

					switchParam.implicit = switchName;
					switchParam.explicit = getOtherSwitchParamName(switchType, switchName);
				}
			}

			if (CACHE_UNALTERABLE_FOLDERS_MERGED) {

				function isContentUnalterable(layers) {
					return layers.reduce(
						(isResultUnalterable, layer) => {

							if (layer.isSkipped) {
								return isResultUnalterable;
							}

						const	isContentAlterable = (
								isArray(layer.layers)
								? !isContentUnalterable(layer.layers)
								: false
							);

						const	isLayerAlterable = (
								isContentAlterable
							||	getPropByAnyOfNamesChain(layer.params.copypaste, ...PARAM_KEYWORDS_PASTE)
							||	(
									layer.params.side
									? VIEW_SIDES.includes(layer.params.side)
									: layer.isVisibilityOptional
								)
							);

							layer.isUnalterable = !(
								isLayerAlterable
							||	layer.isPassThrough
							);

							return (
								isResultUnalterable
							&&	!isLayerAlterable
							&&	!layer.names.some((name) => alterableLayerNames.includes(name))
							);
						}
					,	true
					);
				}

			let	section;
			let	alterableLayerNames = [];
			let	colorListNames = [];

				for (const sectionName of PARAM_OPTIONS_LOCAL) if (section = options[sectionName])
				for (const listName of Object.keys(section)) {
					addToListIfNotYet(alterableLayerNames, listName);

					if (sectionName === 'colors') {
						addToListIfNotYet(colorListNames, listName);
					}
				}

				project.alterableLayerNames = alterableLayerNames.sort();
				project.isUnalterable = isContentUnalterable(project.layers);
				project.mergedImages = [];
			}
		}

		return options;
	}

	function getLayerImageLoadPromise(layer, project) {
		if (layer.layers) {
			if (TESTING > 9) console.log(
				'No image loaded because it is a folder:', [
					getLayerPathText(layer),
					layer,
				]
			);

			return true;
		}

	const	colorCode = getPropByNameChain(layer, 'params', 'color_code');

		if (colorCode) {
			layer.img = colorCode;

			if (!VERIFY_PARAM_COLOR_VS_LAYER_CONTENT) {
				if (TESTING > 1) console.log(
					'Got color code in param, layer content not checked:', [
						getColorTextFromArray(colorCode),
						getLayerPathText(layer),
						layer,
					]
				);

				return true;
			}
		}

		if (
			!layer.isColor
		&&	!PRELOAD_LAYER_IMAGES
		) {
			return true;
		}

		return getOrLoadImage(project, layer).then(
			(img) => {
				if (
					layer.isColor
				&&	(
						isArray(img)
					||	isImageElement(img)
					)
				) {
				const	layerRGBA = (
						isArray(img)
						? img
						: getFirstPixelRGBA(img)
					);

					if (colorCode) {
					const	colorCodeText = getColorTextFromArray(colorCode);
					const	layerRGBAText = getColorTextFromArray(layerRGBA);

						if (layerRGBAText !== colorCodeText) {

							console.error(
								'Got color code in param, prefered:', [
									colorCodeText,
									'ignored color code in layer content:',
									layerRGBAText,
									getLayerPathText(layer),
									layer,
									img,
								]
							);
						}

						layer.img = colorCode;
					} else {
						layer.img = layerRGBA;
					}

					return true;
				} else
				if (isImageElement(img)) {
					return true;
				} else
				if (colorCode) {

					if (TESTING) console.log(
						'Got color code in param, layer content not found:', [
							getColorTextFromArray(colorCode),
							getLayerPathText(layer),
							layer,
							img,
						]
					);

					layer.img = colorCode;

					return true;
				} else
				if (img === null) {
					return true;
				} else {
					if (TESTING) console.error('Image loading failed:', [ img, layer ]);

					return false;
				}
			}
		).catch(catchPromiseError);
	}

	function getLayerMaskLoadPromise(mask, project) {
		if (
			!mask
		||	!PRELOAD_LAYER_IMAGES
		) {
			return true;
		}

		return getOrLoadImage(project, mask).then(
			(img) => {
				if (
					img === null
				||	isImageElement(img)
				) {
					return true;
				} else {
					if (TESTING) console.error('Image loading failed:', [ img, layer ]);

					return false;
				}
			}
		).catch(catchPromiseError);
	}

	function createOptionsMenu(project, container) {

		function addOptions(sectionName, entry) {

			function addOptionColor(rgba) {
				if (rgba) {
				const	colorStyle = getColorTextFromArray(rgba, 3);

					if (colorStyle) {
						addToListIfNotYet(colorStyles, colorStyle);
					}
				}
			}

			function getOptionLabelFromColor(colorCode, prefix) {
			const	rgba = getRGBAFromColorCodeOrName(colorCode);
			let	text = String(colorCode);

				if (prefix) {
					text = prefix + ', ' + text;
				}

				if (rgba) {
					addOptionColor(rgba);
					text += ', ' + getColorTextFromArray(rgba);
				}

				return text;
			}

//* Section = type of use (fill colors, draw parts, etc):

		const	isZeroSameAsEmpty = (
				ZERO_PERCENT_EQUALS_EMPTY
			&&	NAME_PARTS_PERCENTAGES.includes(sectionName)
			);

		const	section = options[sectionName];
		const	isEntryList = (entry && !isString(entry));
		const	optionLists = (isEntryList ? entry : section);
		let	optionList, colorStyles;

			if (
				sectionName === 'separate'
			&&	(optionList = section[sectionName])
			) {
				section.naming = {
					'items' : {}
				,	'params' : { 'skipInStorageKeys' : true, ...DUMMY_OPTION_PARAMS }
				};

				section.group = {
					'items' : {}
				,	'params' : DUMMY_OPTIONAL_PARAMS
				};

			const	items = optionList.items;
			const	params = optionList.params;
			const	groups = section.group.items;
			const	namings = section.naming.items;
			const	separatedLayers = {};
			const	allSeparatedLayers = project.allSeparatedLayers = [];

				for (const namingType of SEPARATE_NAMING_TYPES) {
					namings[namingType] = 1;
				}

				if (params.naming) {
					section.naming.params.preselect = params.naming;
				}

				if (params.useAutoRoot) {
				const	defaultGroup = getOrInitChild(items, SEPARATE_GROUP_NAME_DEFAULT, Array);

					addToListIfNotYet(defaultGroup, project.layersTopSeparated);
				}

				for (const optionName in items) {

					groups[optionName] = (
						isString(optionName)
					&&	trim(optionName).length > 0
						? optionName
						: SEPARATE_GROUP_NAME_DEFAULT
					);

					getFlatArray(
						asArray(items[optionName])
						.map((v) => (v.layers || v))
						.filter(arrayFilterUniqueValues)
					)
					.filter(isLayerRendered)
					.forEach(
						(layer, index) => {
							allSeparatedLayers.push(layer);

						const	partNum = index + 1;
						const	groupName = section.group.items[optionName];
						const	optionLabel = getNestedFilteredArrayJoinedText([
								groupName
							,	'(' + partNum + ')'
							,	layer.name
							], ' ');

							separatedLayers[optionLabel] = {
								'layer' : layer
							,	'group' : groupName
							,	'index' : partNum
							};
						}
					);
				}

				optionList.items = separatedLayers;

				if (TESTING > 1) console.log('addOptions: "' + sectionName + '", options:', section);

				function markGlobalNotRenderedLayers(layers) {
					layers.forEach(
						(layer) => {
							if (allSeparatedLayers.includes(layer)) {
								return;
							}

							if (layer.params.skip_render) {
								layer.isGlobalNoRender = true;
							}

							if (layer.layers) {
								markGlobalNotRenderedLayers(layer.layers);
							}
						}
					);
				}

				markGlobalNotRenderedLayers(project.layers);
			}

//* List box = set of parts:

			for (const listName in optionLists) if (optionList = section[listName]) {

			const	items = optionList.items;
			const	params = optionList.params;
			const	listLabel = getLocalizedText(
					(isEntryList ? optionLists[listName] : entry)
				||	listName
				);

			let	addEmpty = !(
					sectionName === 'side'
				||	'' in items
				) && isOptionOptional(params);

			const	tr = cre('tr', table);
				tr.className = 'project-option';

			const	textColumn = cre('td', tr);
				textColumn.title = listLabel;
				textColumn.textContent = listLabel + ':';

			const	selectColumn = cre('td', tr);
				selectColumn.className = 'option-select';

			const	selectBox = cre('select', selectColumn);
				selectBox.name = listName;
				selectBox.setAttribute('data-section', sectionName);

				if (
					params.noOptionSwitches
				||	sectionName === 'collage'
				) {
					selectColumn.classList.add('no-switches');
					selectBox.noSwitches = true;
				} else
				for (const switchType in SWITCH_NAMES_BY_TYPE) {

				const	implicitName = getPropByNameChain(project, 'switchParamNames', switchType, 'implicit');
				const	explicitName = getPropByNameChain(project, 'switchParamNames', switchType, 'explicit');
				const	isImplied = (typeof params[explicitName] === 'undefined');

					params[implicitName] = isImplied;
					params[explicitName] = !isImplied;

				const	switchNames = SWITCH_NAMES_BY_TYPE[switchType];
				const	switchColumn = cre('td', tr);
					switchColumn.className = 'option-switch';

				const	label = cre('label', switchColumn);
				const	checkBox = cre('input', label);

					checkBox.type = 'checkbox';
					checkBox.className = switchType + '-checkbox';
					checkBox.setAttribute('data-switch-type', switchType);
					checkBox.checked = checkBox.initialValue = !params[SWITCH_NAMES_BY_TYPE[switchType][0]];
					checkBox.params = params;

				const	hintTextParts = [];

					for (const index in switchNames) {

					const	switchName = switchNames[index];
					const	switchClass = switchType + '-' + switchName;
					const	textKey = 'switch_' + switchType + '_' + switchName;
					const	button = cre('div', label);
						button.className = switchClass + ' ' + SWITCH_CLASS_BY_INDEX[index];

						hintTextParts.push(
							SWITCH_LABEL_BY_CLASS[switchClass]
						+	' '
						+	getLocalizedText(textKey)
						+	':'
						+	TITLE_LINE_BREAK
						+	getLocalizedText('hint_' + textKey)
						);
					}

					label.title = hintTextParts.join(DOUBLE_LINE_BREAK)
				}

//* list item = each part:

				for (const optionName in items) {

//* Skip empty to add it last:

					if (
						optionName === ''
					||	(
							isZeroSameAsEmpty
						&&	orz(optionName) === 0
						)
					) {
						addEmpty = true;

						continue;
					}

					if (sectionName === 'zoom') {
					const	zoomPercentage = orz(optionName);

						if (
							zoomPercentage === 100
						||	zoomPercentage <= 0
						) {
							if (addedDefaultZoom) {
								continue;
							}

							addedDefaultZoom = true;
							addEmpty = false;

							addOption(selectBox, '100%');

							continue;
						}

						addOption(selectBox, optionName);

						continue;
					} else {
					let	optionLabel = optionName;
					let	optionValue = optionName;

						colorStyles = [];

						function setLocalizedColorOptionLabel(key, colorListNames) {

						const	localizedLabel = getLocalizedOrEmptyText(key);

							if (localizedLabel) {
								optionLabel = localizedLabel;

								return true;
							}

							if (
								!colorListNames
							||	colorListNames.includes(listName)
							) {
								if (
									optionName !== 'transparent'
								&&	isColorTransparent(optionName)
								) {
									if ('transparent' in items) {
										return false;
									}

									optionValue = optionName = 'transparent';
								}

								optionLabel = getOptionLabelFromColor(optionName);
							}

							return true;
						}

						if (sectionName === 'autocrop') {
							if (!setLocalizedColorOptionLabel(sectionName + '_' + optionName)) {
								continue;
							}
						} else
						if (sectionName === 'collage') {
							if (!setLocalizedColorOptionLabel(listName + '_' + optionName, COLOR_LIST_NAMES)) {
								continue;
							}
						} else
						if (sectionName === 'separate' && listName === 'naming') {
							optionLabel = getLocalizedText(sectionName + '_' + listName + '_' + optionName);
						} else
						if (sectionName === 'side') {
							optionLabel = getLocalizedText(sectionName + '_' + optionName);
						} else
						if (sectionName === 'colors') {
							for (const layer of items[optionName]) {
								addOptionColor(layer.img);
							}
						}

					const	optionItem = addOption(selectBox, optionLabel, optionValue);

						for (const colorStyle of colorStyles) {

//* Standard only allows minimal styling of options, no nested color boxes:

							optionItem.style.backgroundColor = colorStyle;
							optionItem.style.color = (
								isColorDark(colorStyle)
								? 'white'
								: 'black'
							);
						}
					}
				}

				if (addEmpty) {
					addOption(selectBox, '', isZeroSameAsEmpty ? '0%' : '');
				}

			const	preselectByValue = getProjectOptionParam(project, sectionName, listName, 'preselect');

				selectBox.initialValue = (
					preselectByValue
					? selectValue(selectBox, preselectByValue)
					: selectValueByPos(selectBox, params.last ? 'bottom' : 'top')
				);

			const	tabCount = getAllByTag('td', tr).length;

				if (maxTabCount < tabCount) {
					maxTabCount = tabCount;
				}
			}
		}

		function addHeader(text) {
		const	header = cre('header', cre('th', cre('tr', table)));
			header.textContent = getLocalizedText(text) + ':';
		}

	const	options = project.options;
	const	table = cre('table', container);

	let	maxTabCount = 0;
	let	addedDefaultZoom = false;

		for (let sections of PROJECT_OPTION_GROUPS) {
			if (sections.header) {
			let	header = sections.header;
				sections = sections.select;

				for (const sectionName in sections) {
					if (options[sectionName]) {
						if (header) {
							addHeader(header);
							header = null;
						}

						addOptions(sectionName, sections[sectionName]);
					}
				}
			} else {
				for (const sectionName in sections) {
					if (options[sectionName]) {
						addHeader(sections[sectionName]);
						addOptions(sectionName);
					}
				}
			}
		}

		for (const cell of getAllByTag('th', table)) {
			cell.colSpan = maxTabCount;
		}

		for (const cell of getAllByClass('no-switches', table)) {
			cell.colSpan = maxTabCount - getAllByTag('td', cell.parentNode).length + 1;
		}
	}

	return await getProjectOptionsContainer(project);
}

function createProjectView(project) {
const	container = cre('div');

const	projectTitle = cre('header', container);
	projectTitle.className = 'filename';
	projectTitle.textContent = project.fileName;

const	buttonsPanel = cre('div', container);
	buttonsPanel.className = 'panel row text wrap';

	if (project.options) {
		if (!FILE_NAMING_SUMMARY_HEADER) {
		const	fileSaveTitle = cre('header', container);
			fileSaveTitle.className = 'panel row';

		const	fileSaveNamePretext = cre('div', fileSaveTitle);
			fileSaveNamePretext.className = 'pretext';
			fileSaveNamePretext.textContent = getLocalizedText('saved_file_naming_preview') + ':';

		const	fileSaveNamePreview = project.currentFileNamePreview = cre('div', fileSaveTitle);
			fileSaveNamePreview.className = 'filename';
			fileSaveNamePreview.textContent = project.baseName + '.png';
		}

	const	fileNamingPanel = cre('div', container);
		fileNamingPanel.className = (FILE_NAMING_SUMMARY_HEADER ? 'panel mid row' : 'panel row');

	const	fileNamingBox = cre((FILE_NAMING_SUMMARY_HEADER ? 'details' : 'div'), fileNamingPanel);
		fileNamingBox.className = 'sub panel';

		if (FILE_NAMING_SUMMARY_HEADER) {
		const	fileSaveNamePretext = cre('summary', fileNamingBox);
			fileSaveNamePretext.className = 'pretext';
			fileSaveNamePretext.textContent = getLocalizedText('saved_file_naming_preview') + ': ';

		const	fileSaveNamePreview = project.currentFileNamePreview = cre('span', fileSaveNamePretext);
			fileSaveNamePreview.className = 'filename text';
			fileSaveNamePreview.textContent = project.baseName + '.png';
		}

	const	fileNamingButtons = cre('div', fileNamingBox);
		fileNamingButtons.className = 'panel row';

		for (const buttonName of PROJECT_NAMING_BUTTON_NAMES) {
			addNamedButton(fileNamingButtons, buttonName);
		}

	const	fileNamingOrderBox = project.fileNamingOrderBox = cre('div', fileNamingBox);
		fileNamingOrderBox.className = 'panel draggable-order';

		addEventListeners(fileNamingOrderBox, PROJECT_NAMING_EVENT_HANDLERS);

	const	optionalButtonsPanel = cre('div', container);
		optionalButtonsPanel.className = 'panel mid row';

		for (const controlGroup of PROJECT_HIDDEN_CONTROLS) {
		const	buttonsGroup = cre('details', optionalButtonsPanel);
			buttonsGroup.className = 'sub panel';

		const	buttonsHeader = cre('summary', buttonsGroup);
			buttonsHeader.className = 'text';
			buttonsHeader.textContent = getLocalizedText(controlGroup.header);

			addButtonGroup(buttonsGroup, controlGroup.buttons);
		}

	const	sectionNames = (
			project.namePartsOrder.sectionNames
		||	NAME_PARTS_ORDER
		);

	const	listNamesBySection = (
			project.namePartsOrder.listNamesBySection
		||	project.options
		);

		for (const sectionName of sectionNames) {
		const	optionLists = listNamesBySection[sectionName];

			if (!isNonNullObject(optionLists)) {
				continue;
			}

		const	listNames = (
				isArray(optionLists)
				? optionLists
				: Object.keys(optionLists)
			);

		const	isOnlySectionName = !(
				listNames.length > 0
			&&	listNames.some((listName) => (listName !== sectionName))
			);

		let	fileNamingSection;

			for (const listName of listNames) {

				if (!fileNamingSection) {
					fileNamingSection = cre('div', fileNamingOrderBox);
					fileNamingSection.className = 'sub panel row section';
					fileNamingSection.setAttribute('data-section', sectionName);
					fileNamingSection.draggable = true;

				const	fileNamingSectionName = cre('header', fileNamingSection);
					fileNamingSectionName.textContent = getLocalizedSectionName(sectionName);

					if (listNames.length > 1) {
						fileNamingSection = cre('div', fileNamingSection);
						fileNamingSection.className = 'panel row wrap';
					}
				}

				if (isOnlySectionName) {
					break;
				}

			const	fileNamingListName = cre('div', fileNamingSection);
				fileNamingListName.className = 'sub panel list-name';
				fileNamingListName.setAttribute('data-list-name', listName);
				fileNamingListName.textContent = listName;

				if (listNames.length > 1) {
					fileNamingListName.draggable = true;
				}
			}
		}
	}

//* Show overall project info:

const	{
		width,
		height,
		bitDepth,
		channels,
		colorMode,
		layersCount,
		foldersCount,
		usedLayersCount,
		usedFoldersCount,

	} = project;

const	summary = cre('div', buttonsPanel);
	summary.className = 'sub panel';

const	summaryBody = cre('div', summary);
const	summaryFooter = cre('footer', summary);
	summaryFooter.className = 'panel';

const	bitDepthText = (
		channels && bitDepth
		? getLocalizedText('project_bits_channels', channels, bitDepth)
		: channels ? getLocalizedText('project_channels', channels)
		: bitDepth ? getLocalizedText('project_bits', bitDepth)
		: ''
	);

const	canvasSizeText = getLocalizedText('project_pixels', width, height);
const	resolutionText = getNestedFilteredArrayJoinedText([canvasSizeText, bitDepthText, colorMode], ', ');

const	imagesCount  = project.imagesCount || (project.imagesCount = project.loading.imagesCount);
const	imagesCountStubHTML = '<span class="project-images-loaded"></span>';
const	layersTextParts = [];

const	isUsingAllLayers = project.isUsingAllLayers = !(
		(usedLayersCount && usedLayersCount !== layersCount)
	||	(usedFoldersCount && usedFoldersCount !== foldersCount)
	);

	if (usedLayersCount || layersCount)  layersTextParts.push(
		usedLayersCount === layersCount
		? getLocalizedText('project_layers', layersCount)
		: getLocalizedText('project_used_layers', usedLayersCount, layersCount)
	);

	if (usedFoldersCount || foldersCount) layersTextParts.push(
		usedFoldersCount === foldersCount
		? getLocalizedText('project_folders', foldersCount)
		: getLocalizedText('project_used_folders', usedFoldersCount, foldersCount)
	);

let	layersText = getNestedFilteredArrayJoinedText(layersTextParts, ', ');

	if (!isUsingAllLayers) {
		layersText = getLocalizedText('project_used_count', layersText);
	}

const	sourceFile = project.loading.data.file || {};
const	sourceFileTime = project.lastModTime = sourceFile.lastModified || sourceFile.lastModifiedDate;
const	fileSizeText = (sourceFile.size ? getFormattedFileSize(sourceFile.size) : '');
const	fileTimeText = (sourceFileTime ? getLocalizedText('file_date', getFormattedTime(sourceFileTime)) : '');

const	summaryTextParts = [
		fileTimeText,
		fileSizeText,
		resolutionText,
		layersText,
		imagesCountStubHTML,
	];

	summaryBody.innerHTML = getNestedFilteredArrayJoinedText(summaryTextParts, '<br>');
	project.imagesLoadedCountText = getAllByClass('project-images-loaded', summaryBody)[0];
	updateProjectLoadedImagesCount(project);

	for (const buttonName of PROJECT_FILE_CONTROLS) {
		addNamedButton(summaryFooter, buttonName);
	}

//* Add batch controls:

	for (const controlGroup of PROJECT_VIEW_CONTROLS)
	if (
		project.options
	||	controlGroup.header === 'original_view_header'
	) {
	const	buttonsGroup = cre('div', buttonsPanel);
		buttonsGroup.className = 'sub panel';

	const	buttonsHeader = cre('header', buttonsGroup);
		buttonsHeader.textContent = getLocalizedText(controlGroup.header) + ':';

		addButtonGroup(buttonsGroup, controlGroup.buttons);
	}

//* Hide redundant or useless buttons:

	for (const button of getAllByTag('button', buttonsPanel))
	if (button) {
		if (button.name) {
		const	actionWords = button.name.split(regNonAlphaNum);

			if (!actionWords.includes('save')); else
			if (SAVE_PROJECT_FILE_TYPES.some(
				(fileType) => actionWords.includes(fileType)
			)) {
			const	isNotForUsingAllLayers = (
					actionWords.includes('all')
				||	actionWords.includes('used')
				||	actionWords.includes('layers')
				);

				button.hidden = (isUsingAllLayers === isNotForUsingAllLayers);

				if (TESTING > 9) console.log(
					'createProjectView: "' + project.fileName + '"', [
						'action:', button.name,
						'actionWords:', actionWords,
						'using all:', isUsingAllLayers,
						'not for all:', isNotForUsingAllLayers,
						'button.hidden:', button.hidden,
						'button', button,
					]
				);

				if (button.hidden) {
					del(button);
				}
			} else
			if (!SAVE_IMAGE_FILE_TYPES.some(
				(fileType) => actionWords.includes(fileType)
			)) {
				del(button);
			}
		} else {
			button.disabled = true;
		}
	}

	if (project.options) {
		container.addEventListener('change', onProjectMenuUpdate, false);

//* Add place for options menu and results:

	const	renderingPanel = cre('div', container);
		renderingPanel.className = 'panel row';

	const	renderingOptions = cre('div', renderingPanel);
		renderingOptions.className = 'project-options';

	const	renderedImages = cre('div', renderingPanel);
		renderedImages.className = 'project-render';
	}

	container.addEventListener('click', onProjectButtonClick, false);

	return container;
}

function setProjectThumbnail(project, img, onLoad, onError) {
	try {
		if (
			img
		&&	project
		&&	project.thumbnail
		) {
		const	imgOrPart = (
				TAB_THUMBNAIL_TRIMMED || TAB_THUMBNAIL_ZOOM_TRIMMED
				? getCroppedCanvasCopy(project, img)
				: img
			) || img;

		let	canvas = getResizedCanvasFromImage(
				(
					TAB_THUMBNAIL_TRIMMED
					? imgOrPart
					: img
				)
			,	TAB_THUMBNAIL_SIZE || THUMBNAIL_SIZE
			);

			if (canvas) {
				setImageSrc(project.thumbnail, canvas.toDataURL(), onLoad, onError);
			} else
			if (onError) {
				onError(canvas);
			}

			if (TAB_THUMBNAIL_ZOOM) {
			let	preview = project.thumbnail.nextElementSibling;

				if (!preview) {
				const	container = project.thumbnail.parentNode;
					container.classList.add('thumbnail-hover');

					preview = cre('img', container);
					preview.className = 'thumbnail larger';
				}

				canvas = getResizedCanvasFromImage(
					(
						TAB_THUMBNAIL_ZOOM_TRIMMED
						? imgOrPart
						: img
					)
				,	TAB_PREVIEW_SIZE || PREVIEW_SIZE
				);

				if (canvas) {
					setImageSrc(preview, canvas.toDataURL());
				}
			}
		} else
		if (onError) {
			onError(img);
		}
	} catch (error) {
		logError(error, arguments);

		if (onError) {
			onError(error);
		}
	}
}

async function getProjectMergedImagePromise(project, flags) {
	if (isStopRequestedAnywhere(project)) {
		return;
	}

	if (isNonNullObject(project)) {

	const	{
			alsoSetThumbnail,
			waitForThumbnail,

		} = getNonNullOrEmptyObject(flags);

	const	img = project.mergedImage || await getOrLoadImage(project);

		return new Promise(
			(resolve, reject) => resolvePromiseOnImageLoad(
				img
			,	(img) => {
					makeElementFitOnClick(img);

					if (
						alsoSetThumbnail
					&&	waitForThumbnail
					) {
						setProjectThumbnail(project, img, resolve, reject);
					} else {
						resolve(img);

						if (alsoSetThumbnail) {
							setProjectThumbnail(project, img);
						}
					}
				}
			,	reject
			)
		).catch(catchPromiseError);
	}
}

async function getProjectViewImage(project) {
const	img = await getProjectMergedImagePromise(project, FLAG_PROJECT_SET_THUMBNAIL);

	if (isStopRequestedAnywhere(project)) {
		return;
	}

	if (img) {
	const	container = createProjectView(project);
	const	header = getAllByTag('header', container)[0];
	const	footer = getAllByTag('footer', container)[0];

	const	comment = (
			footer
			? cre('header', footer, footer.firstElementChild)
			: header || cre('header', container)
		);

		comment.innerHTML = getLocalizedHTML('no_options');

	const	preview = cre('div', container);
		preview.className = 'project-prerender';
		preview.appendChild(img);

		return container;
	}

	return null;
}

function isParamInLayerName(name) {
	while (
		name
	&&	name.length > 0
	) {
	const	paramStart = name.indexOf('[');

//* No "[param]", nothing else to see:

		if (paramStart < 0) {
			return false;
		}

	const	commentStart = name.indexOf('(');

//* Has "[param]" and no "(comment)":

		if (commentStart < 0) {
			return true;
		}

//* Has "[param]" before "(comment)":

		if (paramStart < commentStart) {
			return true;
		}

	const	commentEnd = name.indexOf(')', commentStart);

//* The rest is unclosed "(comment...", nothing else to see:

		if (commentEnd < 0) {
			return false;
		}

//* Continue looking after "(comment)":

		name = name.substr(commentEnd + 1);
	}

	return false;
}

function getLayerWithParamsFromParamList(paramList, layer) {

	function addUniqueParamValuesToList(...args) {
	let	collection = params;

		while (args.length > 2) {
			collection = getOrInitChild(collection, args.shift());
		}

		if (args.length > 1) {
			collection = getOrInitChild(collection, args[0], Array);

			for (const value of asArray(args[1])) {
				addToListIfNotYet(collection, value);
			}
		}
	}

	function getParamValueOrLayerNamesOrDefault(value, fallback) {
		return (
			isString(value) ? value :
			isNonEmptyArray(layer.names) ? layer.names :
			fallback
		) || '';
	}

	function getSlashSeparatedParts(text) {
		return (
			String(text)
			.split('/')
			.filter(arrayFilterNonEmptyValues)
		);
	}

	function getWIPLayerPathText() {
		return getLayerPathText(layer.parent) + '"' + (layer.name || layer.nameOriginal) + '"';
	}

	if (!layer) {
		layer = { ...DUMMY_LAYER };
	}

const	params = getOrInitChild(layer, 'params');

	if (!isArray(paramList)) {
		return layer;
	}

	paramList = paramList.filter(arrayFilterUniqueValues);

	param_list:
	for (const param of paramList) {
	let	match;

		param_types:
		for (const paramType in regLayerNameParamType)
		if (match = param.match(regLayerNameParamType[paramType])) {

			if (paramType in SWITCH_NAMES_BY_TYPE) {
				params[SWITCH_NAMES_BY_TYPE[paramType][match[1] ? 0 : 1]] = true;
			} else

			if (NAME_PARTS_FOLDERS.includes(paramType)) {
				layer.type = paramType;
				layer.isVisibilityOptional = true;
			} else

			if (paramType === 'zoom' || paramType === 'opacities') {
			const	values = getUniqueNumbersArray(match[1]);
			const	format = orz(match[2]);
			const	collection = params[paramType];

				if (collection) {
					for (const value of values) {
						addToListIfNotYet(collection.values, value);
					}

					collection.format = format;
				} else {
					params[paramType] = { values, format };
				}
			} else

			if (paramType === 'radius') {
				layer.isVisibilityOptional = true;

			let	methods = [];
			let	thresholds = [];
			let	boundaries = [];

			const	paramTextParts = getSlashSeparatedParts(param.toLowerCase());

				for (const paramTextPart of paramTextParts) {

				//* Methods:

					if (PARAM_KEYWORDS_SHORTCUT_FOR_ALL.includes(paramTextPart)) {
						for (const keyword of PARAM_KEYWORDS_PADDING_METHODS) {
							addToListIfNotYet(methods, keyword);
						}
					} else
					if (PARAM_KEYWORDS_PADDING_METHODS.includes(paramTextPart)) {
						addToListIfNotYet(methods, paramTextPart);
					} else

				//* Thresholds:

					if (
						hasPrefix(paramTextPart, 'at')
					||	(paramTextPart.replace(regNumDots, '') === 'a')
					) {
					const	values = getRangeValuesFromText(
							paramTextPart
							.replace(regTrimParamRadius, '')
						);

						for (const value of values) {
							addToListIfNotYet(thresholds, Math.abs(orz(value)));
						}

					} else

				//* Boundaries:

					if (
						hasPostfix(paramTextPart, 'px')
					||	(paramTextPart.replace(regNumDots, '') === '')
					) {
					let	isHollow = false;

					const	dimensions = (
							paramTextPart
							.replace(regTrimParamRadius, '')
							.split('x', 2)
							.map(
								(dimensionText) => (
									!dimensionText.length
									? null :
									dimensionText
									.split(':', 2)
									.map(
										(boundaryText) => (
											!boundaryText.length
											? null :
											getRangeValuesFromText(boundaryText)
										)
									)
								)
							)
						);

					const	explicitDimensions = (
							dimensions
							.map(
								(dimensionBoundaries) => {
									if (isArray(dimensionBoundaries)) {
										if (dimensionBoundaries.length > 1) {
											isHollow = true;
										}

									const	explicitBoundaries = (
											dimensionBoundaries
											.filter(arrayFilterNonEmptyValues)
										);

										if (explicitBoundaries.length > 0) {
											return explicitBoundaries;
										}
									}

									return null;
								}
							)
							.filter(arrayFilterNonEmptyValues)
						);

					const	isBox = (explicitDimensions.length > 1);
					const	isRound = (explicitDimensions.length === 1) && (dimensions.length === 1);
					const	isSquare = (explicitDimensions.length === 1) && (dimensions.length > 1);

					let	count = 0;

						if (isRound || isSquare) {
						const	directions = explicitDimensions[0];
						const	addToBoundaryList = (
								isRound
								? (interval) => {
									count += addToListIfNotYet(
										boundaries
									,	{
											'radius' : interval
										}
									);
								}
								: (interval) => {
									count += addToListIfNotYet(
										boundaries
									,	{
											'x' : interval
										,	'y' : interval
										}
									);
								}
							);

							if (directions.length > 1) {
								forEachSetInCrossProduct(
									directions
								,	(...args) => {
									const	interval = {
											'in'  : Math.min(...args)
										,	'out' : Math.max(...args)
										};

										addToBoundaryList(interval);
									}
								);
							} else {
								for (const outerRadius of directions[0]) {
								const	interval = (
										isHollow
										? {
											'in'  : outerRadius
										,	'out' : outerRadius
										}
										: {
											'out' : outerRadius
										}
									);

									addToBoundaryList(interval);
								}
							}
						} else
						if (isBox) {
							if (isHollow) {
								forEachSetInCrossProduct(
									[
										dimensions[0][0] || DUMMY_NULL_ARRAY
									,	dimensions[0][1] || DUMMY_NULL_ARRAY
									,	dimensions[1][0] || DUMMY_NULL_ARRAY
									,	dimensions[1][1] || DUMMY_NULL_ARRAY
									]
								,	(x1, x2, y1, y2) => {
										if (x1 === null) x1 = x2; else
										if (x2 === null) x2 = x1;
										if (y1 === null) y1 = y2; else
										if (y2 === null) y2 = y1;

										if (
											x1 === null
										||	x2 === null
										||	y1 === null
										||	y2 === null
										) {
											return;
										}

										count += addToListIfNotYet(
											boundaries
										,	{
												'x' : {
													'in'  : Math.min(x1, x2)
												,	'out' : Math.max(x1, x2)
												}
											,	'y' : {
													'in'  : Math.min(y1, y2)
												,	'out' : Math.max(y1, y2)
												}
											}
										);
									}
								);
							} else {
								forEachSetInCrossProduct(
									[
										dimensions[0][0] || dimensions[0][1]
									,	dimensions[1][0] || dimensions[1][1]
									]
								,	(outerX, outerY) => {
										if (
											outerX === null
										||	outerY === null
										) {
											return;
										}

										count += addToListIfNotYet(
											boundaries
										,	{
												'x' : { 'out' : outerX }
											,	'y' : { 'out' : outerY }
											}
										);
									}
								);
							}
						}
					}
				}

				if (
					boundaries.length > 0
				||	methods.length > 0
				||	thresholds.length > 0
				) {
				const	collection = getOrInitChild(params, paramType, Array);

					if (!boundaries.length) {
						boundaries = [{ 'radius' : { 'out' : DEFAULT_ALPHA_MASK_PADDING } }];
					}

					if (!methods.length) {
						methods = [PARAM_KEYWORDS_PADDING_METHODS[0]];
					}

					if (!thresholds.length) {
						thresholds = [DEFAULT_ALPHA_MASK_THRESHOLD];
					}

					forEachSetInCrossProduct(
						[methods, thresholds, boundaries]
					,	(method, threshold, dimensions) => addToListIfNotYet(
							collection
						,	orderedJSONstringify({ method, threshold, dimensions })
						)
					);
				}
			} else

			if (paramType === 'multi_select') {
			const	values = (
					match[1] === 'optional' ? [0,1] :
					match[1] === 'required' ? [1,1] :
					getNumbersArray(match[2], 2)
				);

			const	limits = params[paramType] = {
					'min' : Math.max(0, values[0])
				,	'max' : Math.max(1, values[values.length > 1 ? 1 : 0])
				};

				if (limits.min > 0) {
					params.required = true;
				} else {
					params.optional = true;
				}
			} else

			if (paramType === 'preselect') {
				params[match[2] || paramType] = true;
			} else

			if (paramType === 'check_order') {
				params[paramType] = match[1];
			} else

			if (paramType === 'copypaste') {
				addUniqueParamValuesToList(
					paramType
				,	match[1]
				,	getParamValueOrLayerNamesOrDefault(match[2])
				);
			} else

			if (paramType === 'separate') {

//* Designated root separation into a named group:

				if (
					!SEPARATE_PARAM_NAMES_DEFAULT.includes(match[1])
				||	match[2]
				||	match[3]
				||	match[4]
				) {
					addUniqueParamValuesToList(
						paramType
					,	'groupNames'
					,	getParamValueOrLayerNamesOrDefault(
							match[4]
						,	SEPARATE_GROUP_NAME_DEFAULT
						)
					);

					params[paramType].naming = (match[2] && !match[3] ? 'numbered' : 'equal');
				} else {

//* Use automatic root separation:

					getOrInitChild(params, paramType).useAutoRoot = true;

					params[paramType].naming = 'numbered';
				}
			} else

			if (paramType === 'naming_order') {
				if (match[2]) {
				const	paramParts = getSlashSeparatedParts(match[2]).filter(arrayFilterNonEmptyValues);

					next_param_part:
					for (const paramPart of paramParts)
					for (const validPart of NAME_PARTS_ORDER_PARAMS) {

						if (hasPrefix(validPart, paramPart)) {
							addUniqueParamValuesToList(paramType, validPart);

							continue next_param_part;
						}
					}
				}
			} else

			if (paramType === 'autocrop') {
				addUniqueParamValuesToList(
					paramType
				,	getSlashSeparatedParts(match[2] || DEFAULT_AUTOCROP)
				);
			} else

			if (paramType === 'collage') {
			const	paramParts = getSlashSeparatedParts(match[2] || DEFAULT_COLLAGE);

				for (const value of paramParts) {

				let	listName = 'background';
				let	match, values;

				const	keyword = value.replace(regNonAlphaNum, '').toLowerCase()

					if (
						PARAM_KEYWORDS_COLLAGE_ALIGN.includes(keyword)
					||	PARAM_KEYWORDS_SHORTCUT_FOR_ALL.includes(keyword)
					) {
						listName = 'align';
					} else
					if (match = value.match(regEndsWithNumPx)) {
						listName = match[1];

						if (
							!listName
						||	!PARAM_KEYWORDS_COLLAGE_PAD.includes(listName)
						) {
							listName = PARAM_KEYWORDS_COLLAGE_PAD;	//* <- add same value to all lists
						}

						values = (
							getRangeValuesFromText(value)
							.map(
								(value) => (
									Math.abs(orz(value)) + 'px'
								)
							)
						);

						if (!values.length) {
							values.push(match[2] + 'px');
						}
					}

					if (listName) {
					const	listNames = asArray(listName);

						for (const listName of listNames) {
							addUniqueParamValuesToList(
								paramType
							,	listName
							,	values || value
							);
						}
					}
				}
			} else

			if (paramType === 'color_code') {
				params[paramType] = getRGBAFromColorCodeMatch(match);
			} else {
				if (paramType === 'side') {
					layer.isVisibilityOptional = true;

				const	side = match[2];

					if (side) {
						if (side[0] === 'h') layer.flipSide = orz(layer.flipSide) | FLAG_FLIP_HORIZONTAL; else
						if (side[0] === 'v') layer.flipSide = orz(layer.flipSide) | FLAG_FLIP_VERTICAL;
					}
				}

				params[paramType] = param || paramType;
			}

			if (TESTING > 9) console.log('Known param type:', [ paramType, param, getWIPLayerPathText() ]);

			continue param_list;
		}

	const	colorCode = getRGBAFromColorCodeOrName(param);

		if (colorCode) {
			params.color_code = colorCode;

			continue param_list;
		}

		if (TESTING) console.error('Unknown param type:', [ param, getWIPLayerPathText() ]);
	}

	return layer;
}

async function getNextParentAfterAddingLayerToTree(layer, sourceDataNode, nameOriginal, parentGroup, isLayerFolder, isInsideVirtualPath) {
	if (
		!isInsideVirtualPath
	&&	(
			isLayerFolder
			? ADD_PAUSE_BEFORE_EACH_FOLDER
			: ADD_PAUSE_BEFORE_EACH_LAYER
		)
	) {
		await pause(1);
	}

const	paramList = [];
const	params = {};

	if (typeof layer.sourceDataNode === 'undefined') layer.sourceDataNode = sourceDataNode;
	if (typeof layer.nameOriginal === 'undefined') layer.nameOriginal = nameOriginal;

let	name = nameOriginal.replace(regTrimSpaceOrComma, '');

const	checkVirtualPath = (
		isInsideVirtualPath
	||	isParamInLayerName(name)
	);

//* Common sense and generalization fixes:

	// if (layer.blendMode === BLEND_MODE_CLIP) {
		// layer.blendMode = BLEND_MODE_NORMAL;
		// layer.isClipped = true;		//* <- non-standard and incorrect, src-atop does not imply an isolated subcontext
	// }

	if (layer.blendMode === BLEND_MODE_PASS) {
		layer.blendMode = BLEND_MODE_NORMAL;
		layer.isPassThrough = true;
	}

	if (layer.isPassThrough) {
		if (isLayerFolder) {
			if (!regLayerBlendModeAlpha.test(layer.blendMode)) {
				layer.blendMode = BLEND_MODE_NORMAL;
			}
		} else {
			layer.isPassThrough = false;
		}
	}

//* Make virtual subfolder from layer name:

let	isSubLayerFolder = false;
let	match, separator, subLayer;

	while (match = name.match(regLayerNameParamOrComment))
	if (
		checkVirtualPath
	&&	(separator = match[2])
	&&	(separator === '/')
	) {
		subLayer = layer;
		isSubLayerFolder = isLayerFolder;
		isLayerFolder = true;
		name          = match[1].replace(regTrimSpaceOrComma, '');
		subLayer.name = match[4].replace(regTrimSpaceOrComma, '');

		layer = {
			nameOriginal
		,	subLayer
		,	'isVirtualFolder' : true
		,	'isVisible' : true
		,	'opacity' : 1
		};

		for (const key in VIRTUAL_FOLDER_TAKEOVER_PROPERTIES) {

		const	defaultValue = VIRTUAL_FOLDER_TAKEOVER_PROPERTIES[key];

			if (subLayer[key] !== defaultValue) {
				layer[key] = subLayer[key];
				subLayer[key] = defaultValue;
			} else {
				layer[key] = defaultValue;
			}
		}

		layer.isPassThrough = (layer.blendMode === BLEND_MODE_NORMAL);

		break;
	} else {

//* Gather "[params]", remove "(comments)":

	const	paramGroupText = match[3];

		if (isNotEmptyString(paramGroupText)) {
			paramGroupText
			.split(regSplitParam)
			.map(trimParam)
			.filter(arrayFilterNonEmptyValues)
			.forEach((param) => paramList.push(param.toLowerCase()));
		}

		name = (
			(match[1] + ', ' + match[4])
			.replace(regTrimSpaceOrComma, '')
		);
	}

//* Process params:

	layer.name = name;
	layer.names = (
		name
		.split(regSplitLayerNames)
		.map(trim)
		.filter(arrayFilterNonEmptyValues)
		.filter(arrayFilterUniqueValues)
	);

	layer.params = params;
	layer.parent = parentGroup;

	if (paramList.length > 0) {
		getLayerWithParamsFromParamList(paramList, layer);

	const	layerType = layer.type;

		if (isNotEmptyString(layerType)) {
			if (params.if_only) {
				if (params.any) {
					layer.isOptionIfAny = true;
				} else
				if (isLayerFolder) {
					layer.isOptionIfList = true;
				} else {
					delete layer.type;
				}
			} else {
				if (isLayerFolder) {
					if (NAME_PARTS_FOLDERS.includes(layerType)) {
						layer.isOptionList = true;

						if (layerType === 'colors') {
							layer.isColorList = true;
						}
					}
				} else {
					delete layer.type;
				}
			}
		}
	}

//* Place the layer into custom generic tree structure:

	parentGroup.push(layer);

const	paramName = 'check_order';

	if (!params[paramName]) {
	const	parentValue = getPropByNameChain(getParentLayer(layer), 'params', paramName);

		if (parentValue) {
			params[paramName] = parentValue;
		}
	}

	if (isLayerFolder) {
		parentGroup = layer.layers = [];
		parentGroup.parent = layer;

//* Add content to virtual subfolder:

		if (subLayer) {
			parentGroup = await getNextParentAfterAddingLayerToTree(
				subLayer
			,	sourceDataNode
			,	subLayer.name
			,	parentGroup
			,	isSubLayerFolder
			,	true
			);
		}
	}

	return parentGroup;
}

async function addLayerGroupCommonWrapper(project, parentGroup, layers, callback) {
	for (const layer of layers) {

		if (isStopRequestedAnywhere(project)) {
			return false;
		}

		await callback(layer, parentGroup);
	}

	return true;
}

function updateProjectLoadedImagesCount(project) {

const	element = project.imagesLoadedCountText;
const	imagesCount = project.imagesCount;
const	loadedCount = project.imagesLoaded.length;
const	notChanged = (project.imagesLoadedCount === loadedCount);

	if (!ADD_WIP_TEXT_ROLL && notChanged) {
		return;
	}

	project.imagesLoadedCount = loadedCount;

	if (!project.isLoaded || !project.rendering) {
		updateProjectOperationProgress(
			project
		,	'project_status_reading_images'
		,	loadedCount
		,	imagesCount
		);
	}

	if (!element || notChanged) {
		return;
	}

	element.textContent = (
		!loadedCount
		? getLocalizedText('project_images', imagesCount)
		: getLocalizedText('project_loaded_count',
			loadedCount !== imagesCount
			? getLocalizedText('project_loaded_images', loadedCount, imagesCount)
			: getLocalizedText('project_loaded_all_images', loadedCount)
		)
	);

	updateElementMinWidth(element);
}

function updateElementMinWidth(element, ref) { return updateElementFixedWidth(element, ref, 'minWidth'); }
function updateElementMaxWidth(element, ref) { return updateElementFixedWidth(element, ref, 'maxWidth'); }
function updateElementFixedWidth(element, ref, key) {
	if (
		element
	&&	element.style
	) {
		if (!ref) ref = element;
		if (!key) key = 'width';

	const	refWidth = Math.ceil(ref.width || ref.offsetWidth || ref.scrollWidth || ref.clientWidth);
	const	ownWidth = orz(element.style[key]);

		if (TESTING > 9) console.log(
			'updateElementFixedWidth:', [
				'ref:', refWidth, ref,
				(refWidth > ownWidth ? '>' : '<='),
				'target:', ownWidth, element,
			]
		);

		if (refWidth > ownWidth) {
			element.style[key] = refWidth + 'px';

			return true;
		}
	}
}

function updateProjectOperationProgress(context, operation, ...args) {
const	project = context.project || context;

	if (TESTING > 9) console.log('updateProjectOperationProgress:', arguments);

	if (operation === 'project_status_ready_options') {
	let	count = args[0];

		if (!isRealNumber(count)) {
		const	precounts = getOrInitChild(project, 'renderBatchCounts');
		const	key = project.renderBatchCountSelectedKey;

			if (count = precounts[key]) {
				args[0] = count;
			} else {
				count = '{too_many}';
			}
		}

		updateMenuBatchCount(project, count);
	}

let	element;

	if (TAB_STATUS_TEXT) {
		if (element = project.buttonStatus) {
			element.title =
			element.textContent = getLocalizedText(operation, ...args);

			if (ADD_WIP_TEXT_ROLL) {
				if (operation.includes('project_status_ready')) {
					element.classList.remove('wip');
				} else {
				const	i = WIP_TEXT_ROLL.indexOf(element.getAttribute('data-wip')) + 1;
					element.setAttribute('data-wip', WIP_TEXT_ROLL[i % WIP_TEXT_ROLL.length]);
					element.classList.add('wip');
				}
			}
		}
	} else {
		if (element = project.buttonTab) {
			element.title = getLocalizedText(operation, ...args);
		}
	}

	if (TAB_WIDTH_ONLY_GROW) {
		updateElementMinWidth(project.buttonStatus || project.buttonText || project.buttonTab);
	}
}

function setImageGeometryProperties(target, ...sources) {

	sides:
	for (const keys of IMAGE_GEOMETRY_KEYS) {
	const	targetKey = keys[0];

		if (targetKey in target) {
			continue sides;
		}

		for (const source of sources) if (isNonNullObject(source))
		for (const key of keys) if (key in source) {
			target[targetKey] = orz(source[key]);

			continue sides;
		}

		// target[targetKey] = 0;
	}
}

function addImageGeometryProperties(target, ...sources) {

	sides:
	for (const keys of IMAGE_GEOMETRY_KEYS) {
	const	targetKey = keys[0];

		for (const source of sources) if (isNonNullObject(source))
		for (const key of keys) if (key in source) {

			if (targetKey in target) {
				target[targetKey] += orz(source[key]);
			} else {
				target[targetKey] = orz(source[key]);
			}

			continue sides;
		}
	}
}

//* Page-specific functions: internal, loading from file *---------------------

async function loadCommonWrapper(
	project
,	libName
,	getParsedFilePromise
,	makeNormalizedLayerTree
) {
	project.loading.errorPossible = 'project_status_error_loading_library';
	project.loading.errorParams = libName;

	if (! await loadLibOnDemandPromise(libName)) {
		return;
	}

let	sourceDataFile;
const	actionLabel = 'processing document with ' + libName;

	if (LOG_ACTIONS) logTime('"' + project.fileName + '" started ' + actionLabel);

	project.loading.errorPossible = 'project_status_error_loading_file';
	project.loading.errorParams = project.fileName;
	project.loading.startParsingTime = getTimeNow();

	try {
	const	file = await getFileFromLoadingData(project.loading.data, project.loading);

		if (file) {
			sourceDataFile = await getParsedFilePromise(file).catch(catchPromiseError);
		}
	} catch (error) {
		logError(error, arguments);
	}

	if (LOG_ACTIONS) logTime(
		'"' + project.fileName + '"'
	+	(
			sourceDataFile
			? ' finished ' + actionLabel + ', took '
			: ' stopped by ' + (
				isStopRequestedAnywhere(project)
				? 'request'
				: 'error'
			) + ' while ' + actionLabel + ' after '
		)
	+	(getTimeNow() - project.loading.startParsingTime)
	+	' ms'
	);

	if (isStopRequestedAnywhere(project)) {
		return;
	}

	if (sourceDataFile) {

		if (TESTING > 1) console.log('loadCommonWrapper: "' + libName + '", sourceDataFile:', sourceDataFile);

		project.loading.errorPossible = 'project_status_error_in_layers';
		project.sourceDataFile = sourceDataFile;

		if (TAB_THUMBNAIL_PRELOAD) {
			getProjectMergedImagePromise(project, FLAG_PROJECT_SET_THUMBNAIL);
		}

		if (await makeNormalizedLayerTree(project, sourceDataFile)) {
			return (
				project.loading.then
				? await project.loading.then(project)
				: project
			);
		}
	}
}

async function loadORA(project) {

	function getParsedFilePromise(file) {
		return new Promise(
			(resolve, reject) => {
				try {
					ora.load(
						file
					,	resolve
					,	reject
					,	(stepsDone, stepsTotal) => updateProjectOperationProgress(
							project
						,	'project_status_reading_file'
						,	stepsDone
						,	stepsTotal
						)
					);
				} catch (error) {
					reject(error);
				}
			}
		);
	}

	async function makeNormalizedLayerTree(project, oraFile) {
		if (
			!oraFile.layers
		||	!oraFile.layers.length
		) {
			return;
		}

		project.foldersCount = orz(oraFile.stacksCount);
		project.layersCount  = orz(oraFile.layersCount);
		project.nodesCount   = oraFile.layers.length;

		project.width  = orz(oraFile.width);
		project.height = orz(oraFile.height);

//* Fixes for original ora.js:

		if (
			!project.foldersCount
		&&	!project.layersCount
		) {
			project.layersCount = project.nodesCount;
		}

	const	rootLayers = (
			ora.keepLayersOrderTopToBottom
			? oraFile.layers
			: oraFile.layers.slice().reverse()
		);

//* Gather layers into a tree object:

		async function addLayerToTree(oraNode, parentGroup) {

			function setImageLoadOrCountIfLoaded(imageHolder, newHolder) {
			const	img = getPropByAnyOfNamesChain(imageHolder, 'img', 'image');

			//* Already loaded img element:

				if (img && img !== imageHolder) {
					newHolder.img = img;

					project.imagesLoaded.push(img);

					++project.imagesCount;
				} else

			//* Deferred loading, only when needed:

				if (imageHolder.loadImage) {
					newHolder.loadImage = (onDone, onError) => {
						imageHolder.loadImage(onDone, onError);
					};

					++project.imagesCount;
				}

				setImageGeometryProperties(newHolder, imageHolder, img);
			}

		const	name = oraNode.name || '';
		const	mask = oraNode.mask || null;				//* <- non-standard, for testing
		const	layers = oraNode.layers || null;
		const	isLayerFolder = (
				(isNonNullObject(layers) && isRealNumber(layers.length))
			||	(oraNode instanceof ora.OraStack)
			);

		const	opacity = orzClamp(oraNode.opacity, 0, 1, orzFloat);

		const	oraBlendMode = oraNode.composite || '';
		const	oraAlphaMode = oraNode.composite_alpha || oraBlendMode || '';	//* <- non-standard, for testing
		const	oraColorMode = oraNode.composite_color || oraBlendMode || '';	//* <- non-standard, for testing

		const	alphaMode = getNormalizedBlendMode(oraAlphaMode);
		const	colorMode = getNormalizedBlendMode(oraColorMode);
		const	blendMode = colorMode || alphaMode || getNormalizedBlendMode(oraBlendMode);

		const	isolation = oraNode.isolation || '';
		const	isIsolatedAlpha = (isolation === ISOLATE_ALPHA);	//* <- non-standard, for testing
		const	isPassThrough = (
				isIsolatedAlpha
			||	blendMode === BLEND_MODE_PASS			//* <- non-standard, for testing
			||	isolation === ISOLATE_PASS			//* <- non-standard, for testing
			||	regLayerBlendModePass.test(isolation)		//* <- non-standard, for testing
			||	(
					isolation === ISOLATE_AUTO		//* <- not consistent with Krita (tested in v4.4.3)
				&&	opacity === 1				//* <- consistent with MyPaint for standard trivial case
				&&	blendMode === BLEND_MODE_NORMAL
				&&	alphaMode === BLEND_MODE_NORMAL
				&&	colorMode === BLEND_MODE_NORMAL
				)
			);

//* Note:
//*	ORA-standard way for layer clipping is using compositing mode "src-atop" above base content inside isolated folder.
//*	All the content inside isolation context below an "src-atop" layer becomes the base for clipping.
//*	A clipping group must be always made explicitly as (alpha-)isolated folder if needed.

		const	isClipped = (
				getTruthyValue(oraNode.alpha_preserve)		//* <- https://openraster.org/proposals/layer-alpha-preserve.html
			||	getTruthyValue(oraNode.clipping)		//* <- non-standard, for testing
			// ||	alphaMode === BLEND_MODE_CLIP			//* <- non-standard and incorrect
			);

		const	isVisible = (
				typeof oraNode.visibility === 'undefined'
			||	oraNode.visibility === 'visible'
			||	oraNode.visibility !== 'hidden'
			||	getTruthyValue(oraNode.visibility)		//* <- non-standard, for testing
			);

		const	layerWIP = {
				'nameOriginal' : name
			,	name
			,	isLayerFolder
			,	isVisible
			,	isClipped
			,	isPassThrough
			,	isIsolatedAlpha
			,	opacity
			,	blendMode
			,	'blendModeOriginal' : oraBlendMode
			,	'blendModeOriginalAlpha' : oraAlphaMode
			,	'blendModeOriginalColor' : oraColorMode
			};

			if (oraNode.otherAttributes) {
				layerWIP.otherAttributes = oraNode.otherAttributes;
			}

			if (!isLayerFolder) {
				setImageLoadOrCountIfLoaded(oraNode, layerWIP);
			}

//* Note:
//*	ORA-standard way for layer masks is using compositing mode "dst-in" above masked content inside isolated folder.
//*	All the content inside isolation context below an "dst-in" layer becomes masked.

			if (mask) {
				setImageLoadOrCountIfLoaded(mask, layerWIP.mask = {
					'fillOutside' : orz(mask.fill_outside)
				});
			}

			parentGroup = await getNextParentAfterAddingLayerToTree(
				layerWIP
			,	oraNode
			,	name
			,	parentGroup
			,	isLayerFolder
			);

			++nodesDoneCount;

			if (
				ADD_PAUSE_AT_INTERVALS
			&&	lastPauseTime + PAUSE_WORK_INTERVAL < getTimeNow()
			) {
				updateProjectOperationProgress(
					project
				,	'project_status_reading_layers'
				,	nodesDoneCount
				,	project.nodesCount
				);

				await pause(PAUSE_WORK_DURATION);

				lastPauseTime = getTimeNow();
			}

			if (isStopRequested = isStopRequestedAnywhere(project)) {
				project.loading.errorPossible = 'project_status_aborted';

				return;
			}

			if (isLayerFolder) {
				await addLayerGroupCommonWrapper(project, parentGroup, layers, addLayerToTree);
			}
		}

	let	nodesDoneCount = 0;
	let	lastPauseTime = getTimeNow();
	let	isStopRequested;

		if (isStopRequested) {
			return;
		}

		return await addLayerGroupCommonWrapper(
			project
		,	project.layers = []
		,	rootLayers
		,	addLayerToTree
		);
	}

	return await loadCommonWrapper(
		project
	,	'ora.js'
	,	getParsedFilePromise
	,	makeNormalizedLayerTree
	);
}

async function loadPSD       (project) { return await loadPSDCommonWrapper(project, 'psd.js', 'PSD_JS'); }
async function loadPSDBrowser(project) { return await loadPSDCommonWrapper(project, 'psd.browser.js', 'PSD'); }

async function loadPSDCommonWrapper(project, libName, varName) {

	function getParsedFilePromise(file) {
		return window[varName].fromDroppedFile(file);
	}

	async function makeNormalizedLayerTree(project, psdFile) {
		if (
			!psdFile.layers
		||	!psdFile.layers.length
		) {
			return;
		}

	const	rootLayers = psdFile.tree().children();

	const	psdHeader = psdFile.header || psdFile;
	const	psdColorMode = psdHeader.mode;

		project.nodesCount = psdFile.layers.length;

		project.width    = psdHeader.cols || psdHeader.width;
		project.height   = psdHeader.rows || psdHeader.height;
		project.bitDepth = psdHeader.depth;
		project.channels = psdHeader.channels;
		project.colorMode = (
			isRealNumber(psdColorMode)
			? PSD_COLOR_MODES[psdColorMode]
			: psdColorMode
		);

//* Gather layers into a tree object:

		function isFolderNode(node) {
			return (
				(isFunction(node.isFolder) && node.isFolder())
			||	(isFunction(node.isLayer) && !node.isLayer())
			||	(isFunction(node.hasChildren) && node.hasChildren())
			);
		}

		async function addLayerToTree(psdNode, parentGroup) {
		const	psdLayer = psdNode.layer || psdNode;

		const	layers = (
				[psdNode, psdLayer].some(isFolderNode)
				? psdNode.children()
				: null
			);

		const	isLayerFolder = (
				isNonNullObject(layers)
			&&	isRealNumber(layers.length)
			);

		const	name = getPropFromAnySource('name',  psdLayer, psdNode) || '';
		const	img  = getPropFromAnySource('image', psdLayer, psdNode);
		const	mask = getPropFromAnySource('mask',  psdLayer, psdNode, img);
		const	isVisible = getTruthyValue(getPropByAnyOfNamesChain(psdLayer, 'visible', 'visibility'));
		const	isClipped = getTruthyValue(getPropByAnyOfNamesChain(psdLayer, 'blendMode', 'clipping', 'clipped'));
		const	psdBlendMode = getPropByAnyOfNamesChain(psdLayer, 'blendMode', 'blending', 'mode');
		const	psdPassMode = getPropByNameChain(psdLayer, 'adjustments', 'sectionDivider', 'obj', 'blendMode');
		const	blendMode = getNormalizedBlendMode(psdBlendMode);

		const	isPassThrough = (
				regLayerBlendModePass.test(blendMode)
			||	regLayerBlendModePass.test(psdPassMode)
			||	regLayerBlendModePass.test(psdBlendMode)
			);

		const	fillOpacity = (
				isFunction(psdLayer.fillOpacity)
				? getPropByNameChain(psdLayer.fillOpacity(), 'layer', 'adjustments', 'fillOpacity', 'obj', 'value')
				: null
			);

		const	hasNoFillOpacityValue = (
				isNullOrUndefined(fillOpacity)
			||	!isRealNumber(fillOpacity)
			);

		const	opacity = (
				hasNoFillOpacityValue
				? getNormalizedOpacity(psdLayer.opacity)
				: getNormalizedOpacity(psdLayer.opacity) * getNormalizedOpacity(fillOpacity)
			);

//* Note:
//*	"Fill" opacity is used in PSD from SAI2
//*	to store opacity value instead of standard opacity
//*	for layers with certain blending modes (non-TS versions).
//* Source: https://github.com/meltingice/psd.js/issues/153#issuecomment-436456896

		const	layerWIP = {
				name
			,	isLayerFolder
			,	isVisible
			,	isClipped
			,	isPassThrough
			,	opacity
			,	blendMode
			,	'blendModeOriginal' : psdBlendMode
			,	'isBlendModeTS' : (
					hasNoFillOpacityValue
				&&	BLEND_MODES_WITH_TS_VERSION.includes(blendMode)
				)
			};

			if (img) {
				if (!isLayerFolder) {
				const	data = getPropFromAnySource('pixelData', psdLayer, psdNode, img);

					if (data && data.length > 0) {
						if (LAYER_IMAGES_FROM_BITMAP) {
							layerWIP.imgData = data;
						} else {
							layerWIP.toImage = () => getOrLoadImage(project, psdLayer);
						}

						setImageGeometryProperties(layerWIP, psdLayer, img);

						++project.imagesCount;
					}
				}

				if (
					img.hasMask
				&&	img.maskData
				&&	mask
				&&	!(mask.disabled || (mask.flags & 2))		//* <- mask visibility checkbox, supposedly
				) {
					layerWIP.mask = {
						'fillOutside' : orz(mask.defaultColor)
					,	'imgData' : img.maskData		//* <- RGBA byte array
					};

					setImageGeometryProperties(layerWIP.mask, mask, img);

					++project.imagesCount;
				}
			}

			parentGroup = await getNextParentAfterAddingLayerToTree(
				layerWIP
			,	psdNode
			,	name
			,	parentGroup
			,	isLayerFolder
			);

			++nodesDoneCount;

			if (
				ADD_PAUSE_AT_INTERVALS
			&&	lastPauseTime + PAUSE_WORK_INTERVAL < getTimeNow()
			) {
				updateProjectOperationProgress(
					project
				,	'project_status_reading_layers'
				,	nodesDoneCount
				,	project.nodesCount
				);

				await pause(PAUSE_WORK_DURATION);

				lastPauseTime = getTimeNow();
			}

			if (isStopRequested = isStopRequestedAnywhere(project)) {
				project.loading.errorPossible = 'project_status_aborted';

				return;
			}

			if (isLayerFolder) {
				++project.foldersCount;

				await addLayerGroupCommonWrapper(project, parentGroup, layers, addLayerToTree);
			} else {
				++project.layersCount;
			}
		}

	let	nodesDoneCount = 0;
	let	lastPauseTime = getTimeNow();
	let	isStopRequested;

		if (isStopRequested) {
			return;
		}

		return await addLayerGroupCommonWrapper(
			project
		,	project.layers = []
		,	rootLayers
		,	addLayerToTree
		);
	}

	return await loadCommonWrapper(
		project
	,	libName
	,	getParsedFilePromise
	,	makeNormalizedLayerTree
	);
}

async function loadAgPSD(project) {

	function getParsedFilePromise(file) {
		return (
			getFilePromise(file, 'arraybuffer', project)
			.then((buffer) => agPsd.readPsd(buffer, AG_PSD_FILE_READING_OPTIONS))
			.catch(catchPromiseError)
		);
	}

	async function makeNormalizedLayerTree(project, psdFile) {

	const	versionFields = getPropByNameChain(psdFile, 'imageResources', 'versionInfo');

		if (TESTING > 1) {
		const	versionText = (
				['readerName', 'writerName']
				.map((key) => key + ': ' + getPropByNameChain(versionFields, key))
				.filter(arrayFilterNonEmptyValues)
				.filter(arrayFilterUniqueValues)
				.join('\n')
			);

			console.log('loadAgPSD:', [
				'project:', project,
				'file:', psdFile,
				'version:', versionText,
				'options:', AG_PSD_FILE_READING_OPTIONS,
			]);
		}

	const	rootLayers = psdFile.children;

		if (
			!rootLayers
		||	!rootLayers.length
		) {
			return;
		}

		if (versionFields) {
			project.versionInfo = versionFields;
		}

	const	psdColorMode = psdFile.colorMode;

		project.width	  = psdFile.width;
		project.height	  = psdFile.height;
		project.bitDepth  = psdFile.bitsPerChannel;
		project.channels  = psdFile.channels;
		project.colorMode = (
			isRealNumber(psdColorMode)
			? PSD_COLOR_MODES[psdColorMode]
			: psdColorMode
		);

		project.nodesCount = getPropByNameChain(psdFile, 'imageResources', 'layersGroup', 'length');


//* Gather layers into a tree object:

		async function addLayerToTree(psdNode, parentGroup) {

		const	{
				name,
				mask,
				imageData,
				fillOpacity,
				children : layers,

			} = psdNode;

		const	isLayerFolder = (
				isNonNullObject(layers)
			&&	isRealNumber(layers.length)
			);

		const	isVisible = !!(psdNode.visible || !psdNode.hidden);
		const	isClipped = !!(psdNode.clipped || psdNode.clipping);

		const	psdBlendMode = psdNode.blendMode;
		const	blendMode = getNormalizedBlendMode(psdBlendMode);

		const	psdPassMode = getPropByAnyOfNamesChain(psdNode, 'sectionDivider', 'key');
		const	isPassThrough = !!(psdPassMode && regLayerBlendModePass.test(psdPassMode));

		const	hasNoFillOpacityValue = (
				isNullOrUndefined(fillOpacity)
			||	!isRealNumber(fillOpacity)
			);

		const	opacity = (
				hasNoFillOpacityValue
				? psdNode.opacity
				: psdNode.opacity * fillOpacity
			);
//* Note:
//*	"Fill" opacity is used in PSD from SAI2
//*	to store opacity value instead of standard opacity
//*	for layers with certain blending modes (non-TS versions).

		const	layerWIP = {
				name
			,	isLayerFolder
			,	isVisible
			,	isClipped
			,	isPassThrough
			,	opacity
			,	blendMode
			,	'blendModeOriginal' : psdBlendMode
			,	'isBlendModeTS' : !!psdNode.transparencyShapesLayer
			};

			if (
				!isLayerFolder
			&&	isImageData(imageData)
			) {
				layerWIP.imgData = imageData;

				setImageGeometryProperties(layerWIP, psdNode, imageData);

				++project.imagesCount;
			}

			if (
				isNonNullObject(mask)
			&&	!mask.disabled
			&&	isImageData(mask.imageData)
			) {
				layerWIP.mask = {
					'fillOutside' : orz(mask.defaultColor)
				,	'imgData' : getMaskFromOpaqueImageData(mask.imageData)
				};

				setImageGeometryProperties(layerWIP.mask, mask, mask.imageData);

				if (mask.positionRelativeToLayer) {
					addImageGeometryProperties(layerWIP.mask, layerWIP);
				}

				++project.imagesCount;
			}

			parentGroup = await getNextParentAfterAddingLayerToTree(
				layerWIP
			,	psdNode
			,	name
			,	parentGroup
			,	isLayerFolder
			);

			++nodesDoneCount;

			if (
				ADD_PAUSE_AT_INTERVALS
			&&	lastPauseTime + PAUSE_WORK_INTERVAL < getTimeNow()
			) {
				updateProjectOperationProgress(
					project
				,	'project_status_reading_layers'
				,	nodesDoneCount
				,	project.nodesCount
				);

				await pause(PAUSE_WORK_DURATION);

				lastPauseTime = getTimeNow();
			}

			if (isStopRequested = isStopRequestedAnywhere(project)) {
				project.loading.errorPossible = 'project_status_aborted';

				return;
			}

			if (isLayerFolder) {
				++project.foldersCount;

				await addLayerGroupCommonWrapper(project, parentGroup, layers.slice().reverse(), addLayerToTree);
			} else {
				++project.layersCount;
			}
		}

	let	nodesDoneCount = 0;
	let	lastPauseTime = getTimeNow();
	let	isStopRequested;

		if (isStopRequested) {
			return;
		}

		return await addLayerGroupCommonWrapper(
			project
		,	project.layers = []
		,	rootLayers.slice().reverse()
		,	addLayerToTree
		);
	}

	return await loadCommonWrapper(
		project
	,	'ag-psd'
	,	getParsedFilePromise
	,	makeNormalizedLayerTree
	);
}
