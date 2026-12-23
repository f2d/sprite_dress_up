
'use strict';

//* Create type-checking functions, e.g. "isString()" or "isImageElement()":
//* Source: https://stackoverflow.com/a/17772086
[
	'Array',	//* <- matches anything with 'Array' at the end, e.g. 'Uint8Array'
	'ArrayBuffer',
	'Blob',
	'CanvasElement',
	'Date',
	'Function',	//* <- matches anything with 'Function' at the end, e.g. 'AsyncFunction'
	'ImageData',
	'ImageElement',	//* <- matches anything with 'ImageElement' at the end, e.g. 'HTMLImageElement'
	'Number',
	'Promise',
	'RegExp',
	'SelectElement',
	'String',
].forEach(
	(typeName) => {
	const	functionName = 'is' + typeName;

		if (typeof window[functionName] !== 'function') {
			window[functionName] = (value) => (toString.call(value).slice(-1 - typeName.length, -1) === typeName);
		}
	}
);

//* Create common utility functions before using them in config:

const getFlatArray = (
	typeof Array.prototype.flat === 'function'

//* Modern way:

	? (array, maxDepth) => Array.prototype.flat.call(array, isRealNumber(maxDepth) ? maxDepth : Infinity)

//* Legacy way:

	: (array, maxDepth) => {
		if (!isRealNumber(maxDepth)) {
			maxDepth = Infinity;
		}

	let	flatArray = [];

		for (const value of array) {
			if (isArray(value)) {
				if (maxDepth > 0) {
					flatArray = flatArray.concat(getFlatArray(value, maxDepth - 1));
				} else {
					flatArray = flatArray.concat(value);
				}
			} else {
				flatArray.push(value);
			}
		}

		return flatArray;
	}
);

//* Common utility functions *-------------------------------------------------

const dotExt = (ext) => `.${ String(ext).toLowerCase() }`;

const asArray = (value) => ( isArray(value) ? value : [value] );
const asFlatArray = (value) => getFlatArray(asArray(value || []));
const arrayFromObjectEntriesSortByKey = (a, b) => ( a[0] > b[0] ? 1 : a[0] < b[0] ? -1 : 0 );

//* Reassemble items to new array:
//* Source: https://stackoverflow.com/a/6470794

function arrayMoveItem(array, fromIndex, toIndex) {
	return array.splice(toIndex, 0, array.splice(fromIndex, 1)[0]);
}

//* Reassign items to old array:
//* Source: https://stackoverflow.com/a/21071454

function arrayMoveValue(array, fromIndex, toIndex) {
	if (toIndex === fromIndex) {
		return array;
	}

const	target = array[fromIndex];
const	increment = (toIndex < fromIndex ? -1 : 1);

	for (
	let	k = fromIndex;
		k !== toIndex;
		k += increment
	) {
		array[k] = array[k + increment];
	}

	array[toIndex] = target;

	return array;
}

function arrayAssignValues(toArray, fromArray) {
	Array.from(fromArray).forEach(
		(value, index) => {
			toArray[index] = value;
		}
	);
}

function isNonEmptyArray(value) {
	return (
		isArray(value)
	&&	value.length > 0
	);
}

function isRealNumber(value) {
	return (
		isNumber(value)
	&&	!isNaN(value)
	);
}

function isNullOrUndefined(value) {
	return (
		value === null
	||	typeof value === 'undefined'
	);
}

function isNonNullObject(value) {
	return (
		value !== null
	&&	typeof value === 'object'
	);
}

function isNonNullImageData(imageData) {
	return (
		isNonNullObject(imageData)
	&&	imageData.data
	&&	imageData.data.length > 0
	&&	imageData.width > 0
	&&	imageData.height > 0
	);
}

//* Source: https://stackoverflow.com/a/47880734

function isWebAssemblySupported() {
	try {
		if (
			typeof WebAssembly === "object"
		&&	typeof WebAssembly.instantiate === "function"
		) {
		const	module = new WebAssembly.Module(Uint8Array.of(0x0, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00));

			if (module instanceof WebAssembly.Module) {
				return new WebAssembly.Instance(module) instanceof WebAssembly.Instance;
			}
		}
	} catch (error) {
		console.error('WebAssembly failed:', error);
	}

	return false;
}

function isURLFromDisk(url) {
const	match = String(url).match(/^(\w+):(\/\/|$)/);
const	protocol = (
		(
			match
			? match[1]
			: location.protocol
		)
		.split(':', 1)[0]
		.toLowerCase()
	);

	return (protocol === 'file');
}

//* Check format support by creating minimal image:
//* Source: https://stackoverflow.com/a/55896125

function isImageTypeExportSupported(type) {
	return (
		getCanvasForTest()
		.toDataURL(type)
		.includes(DATA_PREFIX + type)
	);
}

function getCanvasForTest() {
	if (!canvasForTest) {
	const	canvas = canvasForTest = cre('canvas');
		canvas.width = 1;
		canvas.height = 1;
	}

	return canvasForTest;
}

function getCtxForTest() {
	if (!ctxForTest) {
		ctxForTest = getCanvasForTest().getContext('2d');
	}

	return ctxForTest;
}

function getTrimReg(chars) {
	return new RegExp('^[' + chars + ']+|[' + chars + ']+$', 'gi');
}

function getNonNullOrEmptyObject(obj) {
	return isNonNullObject(obj) ? obj : {};
}

function getCombinedDict() {
let	result = null;

	for (const arg of arguments) if (isNonNullObject(arg)) {
		result = (result ? { ...result, ...arg } : arg);
	}

	return result;
}

function getCriteria(...args) {
	return (
		USE_CRITERIA_ARRAY
		? (
			args.length === 1
			? args[0]
			: getFlatArray(args)
		) : (
			isRegExp(args[0])
			? args[0]
			: new RegExp('(^|\\s)(' + getFlatArray(args).join('|') + ')($|\\s)', 'i')
		)
	);
}

/*
//* Source: https://cwestblog.com/2011/05/02/cartesian-product-of-multiple-arrays/
//* Description:
//*	Get array of all possible combinations of values from multiple arrays.
//* Usage example:
//*	var combos = getCrossProductArray( array, array, ... );
//*	var combo = combos[123];
//*	var count = combos.length;

function getCrossProductArray() {
	return Array.prototype.reduce.call(
		arguments
	,	(a, b) => {
		const	result = [];

			for (const a_i of a)
			for (const b_i of b) {
				result.push(a_i.concat([ b_i ]));
			}

			return result;
		}
	,	[[]]
	);
}

//* Shorter version, Source: https://stackoverflow.com/a/43053803

const getCrossProductSub = (a, b) => [].concat(...a.map((d) => b.map((e) => [].concat(d, e))));
const getCrossProductArr = (a, b, ...c) => (b ? getCrossProductArr(getCrossProductSub(a, b), ...c) : a);

//* Source: http://phrogz.net/lazy-cartesian-product
//* Description:
//*	Construct lazy iterator for all possible combinations without saving them all beforehand.
//* Usage example:
//*	var combos = new CrossProductIterator( array, array, ... );
//*	var combo = combos.item(123);
//*	var count = combos.length;

function CrossProductIterator() {
const	dimensions = [];
let	totalCount = 1;

	for (
	let	subCount = 0
	,	argIndex = arguments.length;
		argIndex--;
		totalCount *= subCount
	) {
		dimensions[argIndex] = [
			totalCount
		,	subCount = arguments[argIndex].length
		];
	}

	this.length = totalCount;

	this.item = (comboIndex) => {
	const	combo = [];

		for (
		let	argIndex = arguments.length;
			argIndex--;
		) {
			combo[argIndex] = arguments[argIndex][(comboIndex / dimensions[argIndex][0] << 0) % dimensions[argIndex][1]];
		}

		return combo;
	};
}

//* Source: http://phrogz.net/lazy-cartesian-product
//* Description:
//*	Iterate through all possible combinations without saving them all, until stopped.
//*	Combination array becomes arguments for callback.
//*	Stops on the first truthy result from callback.
//*	Returns true if it was stopped.
//* Usage example:
//*	forEachSetInCrossProductUntilStopped( [array, array, ...], (combo) => combo.includes('stop') );

function forEachSetInCrossProductUntilStopped(arrays, callback, thisContext) {

	function goDeeper(arrayIndex) {
	const	variants = arrays[arrayIndex];
	const	count = counts[arrayIndex];

		if (arrayIndex === lastArrayIndex) {
			for (let i = 0; i < count; ++i) {
				combo[arrayIndex] = variants[i];

				if (callback.apply(thisContext, combo)) {
					return true;
				}
			}
		} else {
			for (let i = 0; i < count; ++i) {
				combo[arrayIndex] = variants[i];

				if (goDeeper(arrayIndex + 1)) {
					return true;
				}
			}
		}

		combo.pop();

		return false;
	}

	if (!thisContext) {
		thisContext = this;
	}

const	lastArrayIndex = arrays.length - 1;
const	combo = [];
const	counts = [];

	for (let i = arrays.length; i--; ) {
		counts[i] = arrays[i].length;
	}

	return goDeeper(0);
}
*/

//* Source: http://phrogz.net/lazy-cartesian-product
//* Description:
//*	Iterate through all possible combinations without saving them all.
//*	Combination array becomes arguments for callback.
//* Usage example:
//*	forEachSetInCrossProduct( [array, array, ...], console.log );

function forEachSetInCrossProduct(arrays, callback, thisContext) {

	function goDeeper(arrayIndex) {
	const	variants = arrays[arrayIndex];
	const	count = counts[arrayIndex];

		if (arrayIndex === lastArrayIndex) {
			for (let i = 0; i < count; ++i) {
				combo[arrayIndex] = variants[i];
				callback.apply(thisContext, combo);
			}
		} else {
			for (let i = 0; i < count; ++i) {
				combo[arrayIndex] = variants[i];
				goDeeper(arrayIndex + 1);
			}
		}

		combo.pop();
	}

	if (!thisContext) {
		thisContext = this;
	}

const	lastArrayIndex = arrays.length - 1;
const	combo = [];
const	counts = [];

	for (let i = arrays.length; i--; ) {
		counts[i] = arrays[i].length;
	}

	goDeeper(0);
}

function getJoinedCrossProductTextSet(arrays, joinText) {
const	combos = [];

	forEachSetInCrossProduct(
		arrays
	,	(...combo) => addToListIfNotYet(combos, combo.join(joinText))
	);

	return combos;
}

function arrayFillRepeat(dest, src) {
const	srcLength = src.length;
let	destIndex = dest.length;

	if (
		destIndex > 0
	&&	srcLength > 0
	) {
		if (destIndex === srcLength) {
			dest.set(src);
		} else {

//* Simple generic solution that works well:
//* Source: https://stackoverflow.com/a/30229089

			while (destIndex--) {
				dest[destIndex] = src[destIndex % srcLength];
			}
		}
	}

	return dest;
}

function arrayFilterNonEmptyValues(value) {
	return (
		isString(value)
	||	(
			isNonNullObject(value)
		&&	typeof value.length !== 'undefined'
		)
		? (value.length > 0)
		: !!value
	);
}

function arrayFilterUniqueValues(value, index, array) { return (array.indexOf(value) === index); }
function orz(value) { return parseInt(value||0)||0; }
function orzFloat(value) { return parseFloat(value||.0)||.0; }
function orzTrim(value) { return orz(String(value).replace(regTrimNaN, '')); }
function orzClamp(value, min, max, parserFunc) { return Math.max(min, Math.min(max, (parserFunc || orz)(value))); }

function getDistance(x,y) { return Math.sqrt(x*x + y*y); }
function getNumberOfChannels(n) { return orzClamp(n || 4, 3,4); }
function getAlphaDataIndex(x,y, width) { return (((y*width + x) << 2) | 3); } // { return (((y*width + x) * 4) + 3); }
function repeatText(text, numberOfTimes) { return (new Array(numberOfTimes + 1)).join(text); }

function replaceAll(text, replaceWhat, replaceWith) {
	if (isArray(replaceWhat)) {
		for (const arg of arguments) if (isArray(arg)) {
			text = replaceAll(text, ...arg);
		}

		return text;
	}

	return String(text).replaceAll(replaceWhat, replaceWith);
}

if (!String.prototype.replaceAll) {
	String.prototype.replaceAll = (replaceWhat, replaceWith) => this.split(replaceWhat).join(replaceWith);
}

function isNotEmptyString(value) {
	return (
		isString(value)
	&&	value.length > 0
	);
}

function isSlicableNotString(value) {
	return (
		!isString(value)
	&&	isNonNullObject(value)
	&&	isFunction(value.slice)
	);
}

function isSameDataURL(a, b) {
	return (
		isString(a)
	&&	isString(b)
	&&	a.length === b.length
	&&	a === b
	);
}

//* Test for equality in ArrayBuffer or TypedArray:
//* Source: https://stackoverflow.com/a/52181275

async function isIdenticalBlob(a, b) {

	function isAlignedToBytes(a, bytesInElenment) {
		return (
			(a.byteOffset % bytesInElenment === 0)
		&&	(a.byteLength % bytesInElenment === 0)
		);
	}

	function isIdentical(a, b, bytesInElenment, typeConstructor) {

		if (bytesInElenment && typeConstructor) {
			return isIdentical(
				new typeConstructor(a.buffer, a.byteOffset, a.byteLength / bytesInElenment)
			,	new typeConstructor(b.buffer, b.byteOffset, b.byteLength / bytesInElenment)
			);
		}

	var	index = a.length;

		while (index--) if (a[index] !== b[index]) {
			return false;
		}

		return true;
	}

	if (
		isBlob(a)
	&&	isBlob(b)
	&&	a.size === b.size
	&&	a.type === b.type
	) {
		if (
			a.size > 0
		&&	(a = new Uint8Array(a.buffer || (a.buffer = await getFilePromise(a))))	//* <- keep the buffers for faster comparisons
		&&	(b = new Uint8Array(b.buffer || (b.buffer = await getFilePromise(b))))
		&&	a.byteLength === b.byteLength
		) {

			if (isAlignedToBytes(a, 4) && isAlignedToBytes(b, 4)) return isIdentical(a, b, 4, Uint32Array);
			if (isAlignedToBytes(a, 2) && isAlignedToBytes(b, 2)) return isIdentical(a, b, 2, Uint16Array);

			return isIdentical(a, b);
		}

		return true;
	}

	return false;
}

async function isIdenticalData(a, b) {
	return (
		isSameDataURL(a, b)
	||	await isIdenticalBlob(a, b)
	);
}

function hasAnyPart(value, parts) { return parts.some((part) => value.includes(part)); }
function hasAnyPrefix(value, parts) { return parts.some((part) => hasPrefix(value, part)); }
function hasAnyPostfix(value, parts) { return parts.some((part) => hasPostfix(value, part)); }

function hasPrefix(value, prefix) {
	return (
		prefix
	&&	prefix.length > 0
	&&	value
	&&	value.length >= prefix.length
	&&	value.slice
	&&	value.slice(0, prefix.length) === prefix
	);
}

function hasPostfix(value, postfix) {
	return (
		postfix
	&&	postfix.length > 0
	&&	value
	&&	value.length >= postfix.length
	&&	value.slice
	&&	value.slice(-postfix.length) === postfix
	);
}

function hasFraming(value, prefix, postfix) {
	return (
		hasPrefix(value, prefix)
	&&	hasPostfix(value, postfix || prefix)
	);
}

function addToListIfNotYet(values, value) {
	if (values.includes(value)) {
		return 0;
	}

	values.push(value);

	return 1;
}

function addRangeToList(values, newValuesText) {
	for (const rangeText of (
		String(newValuesText)
		.split(regCommaSpace)
	)) {
	const	range = (
			String(rangeText)
			.split(regMultiDot)
			.map((textPart) => textPart.replace(regTrimNaNOrSign, ''))
			.filter(arrayFilterNonEmptyValues)
			.map(orzFloat)
		);

		if (range.length > 0) {
		const	min = Math.min(...range);
		const	max = Math.max(...range);
		const	isCountDown = range.indexOf(min) > range.indexOf(max);

			if (
				!values
			||	!isFunction(values.push)
			) {
				values = [];
			}

			if (isCountDown) {
				for (let value = max; value >= min; --value) {
					addToListIfNotYet(values, value);
				}
			} else {
				for (let value = min; value <= max; ++value) {
					addToListIfNotYet(values, value);
				}
			}

//* Don't forget overstepped floats:

			addToListIfNotYet(values, min);
			addToListIfNotYet(values, max);
		}
	}

	return values;
}

function getRangeValuesFromText(rangeText) {
	return addRangeToList([], rangeText);
}

function getThisOrAnyNonEmptyItem(value, index, values) {
	if (value) {
		return value;
	}

let	foundValue;

	if (
		(
			(isNumber(index) || isString(index))
		&&	(foundValue = value[index])
		) || (
			isFunction(values.find)
		&&	(foundValue = values.find((value) => !!value))
		) || (
			isFunction(index.find)
		&&	(foundValue = index.find((value) => !!value))
		)
	) {
		return foundValue;
	}
}

function getJoinedOrEmptyText(text, joinText) {
	return (
		isNullOrUndefined(text)
		? '' :
		(
			text
		&&	isFunction(text.join)
			? text.join(
				isNullOrUndefined(joinText)
				? '\n'
				: joinText
			)
			: String(text)
		)
	);
}

function getNestedJoinedText(value, ...joinTexts) {
	return getNestedArrayJoinedText(value, null, ...joinTexts);
}

function getNestedFilteredArrayJoinedText(value, ...joinTexts) {
	return getNestedArrayJoinedText(value, FLAG_JOIN_TEXT_FILTER, ...joinTexts);
}

function getNestedFilteredArrayEnclosedJoinedText(value, prefix, suffix, ...joinTexts) {
	return getNestedArrayJoinedText(value, { prefix, suffix, 'filter' : true }, ...joinTexts);
}

function getNestedArrayJoinedText(value, flags, ...joinTexts) {
	if (!isNonNullObject(flags)) {
		flags = {};
	}

	if (!isArray(joinTexts) || !joinTexts.length) {
		joinTexts = [''];
	}

const	wrapText = {
		'prefix' : '',
		'suffix' : '',
	};

	for (const key in wrapText) if (key in flags) {
		wrapText[key] = String(flags[key]);

		delete flags[key];
	}

	if (isArray(value)) {
	const	joinText = (
			joinTexts.length > 1
			? joinTexts.shift()
			: joinTexts[0]
		) || '';

		if (flags.filter) {
			value = value.filter(arrayFilterNonEmptyValues);
		}

		value = value.map(
			(value) => getNestedArrayJoinedText(value, flags, ...joinTexts)
		).join(joinText);
	}

	return (
		wrapText.prefix
	+	String(value)
	+	wrapText.suffix
	);
}

function getLocalizedKeyOrNull(key) {
	key = String(key);

	if (key in LOCALIZATION_TEXT) {
		return key;
	}

const	lowKey = key.toLowerCase();

	if (lowKey in LOCALIZATION_TEXT) {
		return lowKey;
	}

	return null;
}

function getLocalizedKeyByCount(key, ...args) {
	key = String(key);

	if (
		(args.length > 0)
	&&	isFunction(getLocalizedCaseByCount)
	) {
	const	finalCount = (
			LOCALIZED_CASE_BY_CROSS_COUNT
			? args.reduce(
				(result, arg) => (
					isRealNumber(arg)
					? arg * (isRealNumber(result) ? result : 1)
					: result
				)
			,	undefined
			)
			: args.reduce(
				(result, arg) => (
					isRealNumber(arg)
					? arg
					: result
				)
			,	undefined
			)
		);

	const	keyCase = getLocalizedCaseByCount(finalCount);
	const	keyByCase = getLocalizedKeyOrNull(key + '_' + keyCase);

		if (keyByCase !== null) {
			return keyByCase;
		}
	}

	return getLocalizedKeyOrNull(key);
}

function getLocalizedOrDefaultText(key, defaultText, ...replacements) {

	function replaceKeyword(placeholder, replacement) {
		text = replaceAll(text, placeholder, getNestedJoinedText(replacement, '\n', ''));
	}

const	foundKey = getLocalizedKeyByCount(key, ...replacements);
let	text = getJoinedOrEmptyText(
		foundKey !== null
		? LOCALIZATION_TEXT[foundKey]
		: (
			defaultText === true
			? getNestedJoinedText(key, '\n', '')
			: defaultText
		)
	);

	if (
		text
	&&	isArray(replacements)
	) {
		replacements.forEach(
			(value, index) => replaceKeyword('{' + index + '}', value)
		);
	}

	if (
		text
	&&	(replacements = text.match(regTemplateVarName))
	) {
		for (const placeholder of replacements) {
		const	keyword = placeholder.replace(regTrimBrackets, '');

			if (keyword.length > 0) {
				if (keyword in LOCALIZATION_TEXT) {
					replaceKeyword(placeholder, LOCALIZATION_TEXT[keyword]);
				} else
				if (keyword in window) {
					replaceKeyword(placeholder, window[keyword]);
				}
			}
		}
	}

	return text;
}

function getLocalizedOrEmptyText(key, ...replacements) {
	return getLocalizedOrDefaultText(key, '', ...replacements);
}

function getLocalizedText(key, ...replacements) {
	return getLocalizedOrDefaultText(key, true, ...replacements);
}

function getLocalizedHTML() {
	return replaceAll(getLocalizedText(...arguments), '\n', '<br>');
}

function getLocalizedSectionName(sectionName) {
	return getCapitalizedString(
		getLocalizedOrEmptyText('option_header_' + sectionName)
	||	getLocalizedOrEmptyText('option_' + sectionName)
	||	sectionName
	);
}

function trim(text) {
	return (
		getJoinedOrEmptyText(text)
		.replace(regTrimSpace, '')
		.replace(regTrimSpaceBeforeNewLine, '\n')
	);
}

function pause(msec) {
	return new Promise((resolve) => setTimeout(resolve, msec));
}

function eventStop(evt, flags) {
	if (
		(
			isNonNullObject(evt)
		&&	typeof evt.eventPhase !== 'undefined'
		&&	evt.eventPhase !== null
		)
		? evt
		: (evt = window.event)
	) {
		if (!isNonNullObject(flags)) {
			flags = {};
		}

		if (evt.cancelBubble !== null) evt.cancelBubble = true;
		if (evt.stopPropagation) evt.stopPropagation();

		for (const key in flags)
		if (
			flags[key]
		&&	isFunction(evt[key])
		) {
			evt[key]();
		}
	}

	return evt;
}

function catchPromiseError(error) {
	console.error('Promise failed:', error);

	return null;
}

function getErrorFromEvent(evt, message, callback) {
const	error = new Error(message || 'Unknown error.');
	error.event = evt;

	if (isFunction(callback)) {
		callback(error);
	}

	return error;
}

function getNormalizedColorText(color) {
	return (
		String(color)
		.replace(regNonAlphaNum, '')
		.toLowerCase()
	);
}

function getRGBACutOrPadded(rgbaSource, rgbaDefault) {
	return (
		rgbaSource.length >= 4
		? rgbaSource.slice(0,4)
		: rgbaSource.concat((rgbaDefault || DEFAULT_COLOR_VALUE_ARRAY).slice(rgbaSource.length))
	);
}

function getRGBAFromHex(text) {

//* Extend shortcut notation:

	text = String(text).replace(regNonHex, '');

const	charsNum = text.length;

	if (charsNum === 1) text = repeatText(text, 6); else	//* #1 -> #111111
	if (charsNum === 2) text = repeatText(text, 3); else	//* #12 -> #121212
	if (charsNum === 3 || charsNum === 4) {
		text = (
			text
			.split('')
			.map((char) => repeatText(char, 2))	//* #123(4) -> #112233(44)
			.join('')
		);
	}

//* Parse string into array of up to 4 numbers, taking up to 2 chars from left at each step:

const	rgba = DEFAULT_COLOR_VALUE_ARRAY.slice();

	for (
	let	index = 0;
		index < rgba.length && text.length > 0;
		index++
	) {
	const	charsNum = Math.min(2, text.length);
		rgba[index] = parseInt(text.substr(0, charsNum), 16);
		text = text.substr(charsNum);
	}

	return rgba;
}

function getRGBAFromColorCodeMatch(match) {
const	rgba = DEFAULT_COLOR_VALUE_ARRAY.slice();

//* Split RGB(A):

	if (match[1]) {
		arrayAssignValues(rgba, getNumbersArray(match[4], 4));
	} else

//* Split hex:

	if (match[2]) {
		arrayAssignValues(rgba,
			getNumbersArray(match[4], 4, regNonHex,
				(channelValue) => parseInt(channelValue.substr(0, 2), 16)
			)
		);
	} else

//* Solid hex:

	if (match[3]) {
		arrayAssignValues(rgba, getRGBAFromHex(match[4]));
	}

	return getNormalizedRGBA(rgba);
}

function getRGBAFromColorCodeText(color) {
const	match = String(color).match(regColorCode);

	if (match) {
		return getRGBAFromColorCodeMatch(match);
	}
}

function getRGBAFromColorCodeOrName(color, maxCount) {
let	rgba = getRGBAFromColorCodeText(color);

	if (rgba) {
		return rgba;
	}

const	normalizedColorText = getNormalizedColorText(color);

//* Reuse previous results, as they won't change without changing the browser:

	if (normalizedColorText in rgbaCacheByColorName) {
		rgba = rgbaCacheByColorName[normalizedColorText];

		if (TESTING && rgba) {
			rgba.reuseCount ? ++rgba.reuseCount : (rgba.reuseCount = 1);
		}

		return rgba;
	}

//* Ask browser built-in API what a color word means:

const	ctx = getCtxForTest();
	ctx.fillStyle = 'transparent';
	ctx.fillStyle = normalizedColorText;

let	rgbaFromCanvas;

	if (
		normalizedColorText === 'transparent'
	||	(
			(rgbaFromCanvas = getRGBAFromColorCodeText(ctx.fillStyle))
		&&	!isColorTransparent(rgbaFromCanvas)
		)
	) {
		ctx.fillRect(0,0, 1,1);

		rgba = getNormalizedRGBAFromImageData(ctx.getImageData(0,0, 1,1), maxCount);
	} else {
		if (TESTING) console.log(
			'getRGBAFromColorCodeOrName: unknown color "'
		+		color
		+	'" ('
		+		normalizedColorText
		+	'), canvas result = "'
		+		ctx.fillStyle
		+	'"'
		);
	}

	return rgbaCacheByColorName[normalizedColorText] = rgba;
}

function getRGBAFromColorCodeOrArray(color, maxCount) {
	return (
		isSlicableNotString(color)
		? getNumbersArray(color, getNumberOfChannels(maxCount))
		: getRGBAFromColorCodeOrName(color, maxCount)
	);
}

function isColorDark(color) {
const	[ r,g,b ] = getRGBAFromColorCodeOrArray(color, 3);

//* Sources:
//*	https://awik.io/determine-color-bright-dark-using-javascript/
//*	http://alienryderflex.com/hsp.html

	return Math.sqrt(
		0.299 * r * r
	+	0.587 * g * g
	+	0.114 * b * b
	) < 150;
}

function isColorTransparent(color) {
	if (getNormalizedColorText(color) === 'transparent') {
		return true;
	}

const	rgba = getRGBAFromColorCodeOrArray(color);

	return (
		rgba
	&&	isArray(rgba)
	&&	!(
			rgba.length === 3
		||	rgba.some((channelValue) => (channelValue > 0))
		)
	);
}

function getNormalizedRGBAFromImageData(imageData, maxCount) {
	return getNormalizedRGBA(
		Array.from(
			imageData.data.subarray(0, getNumberOfChannels(maxCount))
		)
	);
}

function getNormalizedRGBA(rgba) {
	if (rgba.length > 3) {
		if (rgba[3] === MAX_CHANNEL_VALUE) {
			return rgba.slice(0,3);
		}

		if (rgba[3] === MIN_CHANNEL_VALUE) {
			return TRANSPARENT_COLOR_VALUE_ARRAY.slice();
		}
	}

	return rgba;
}

function getColorTextFromArray(rgba, maxCount) {
	if (isSlicableNotString(rgba)) {
		rgba = (
			rgba
			.slice(0, getNumberOfChannels(maxCount))
			.map(
				(channelValue, index) => (
					index === 3
					? getNormalizedOpacity(channelValue).toFixed(3)
					: orz(channelValue)
				)
			)
		);

		while (rgba.length < 3) {
			rgba.push(0);
		}

		return (
			(rgba.length < 4 ? 'rgb' : 'rgba')
		+	'('
		+		rgba.join(', ')
		+	')'
		);
	}

	return String(rgba);
}

//* Clone given object with optional recursive modifications:
//* Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/assign#Deep_Clone

function getPatchedObject(obj, jsonReplacerFunc) {
	return JSON.parse(JSON.stringify(obj, jsonReplacerFunc || null));
}

//* Get text representation of given object with reproducible order of keys:
//* Source: https://stackoverflow.com/a/53593328

function orderedJSONstringify(obj, space) {
const	allKeys = [];

	JSON.stringify(
		obj
	,	(key, value) => {
			allKeys.push(key);
			return value;
		}
	);

	allKeys.sort();

	return JSON.stringify(obj, allKeys, space);
}

function getOrInitChild(obj, key, ...args) {

	function getInitChild(args) {
	const	constructor = args.find(isFunction) || Object;
	const	keys = args.filter(isString);

		if (keys.length > 0) {
		const	child = {};

			while (keys.length > 0) {
			const	key = keys.shift();
				child[key] = new constructor();
			}

			return child;
		} else {
			return new constructor();
		}
	}

	if (!isNonNullObject(obj)) {
		return;
	}

	return (
		key in obj
		? obj[key]
		: (obj[key] = getInitChild(args))
	);
}

function getPropFromAnySource(key, ...sources) {
	for (const obj of sources)
	if (
		isNonNullObject(obj)
	&&	key in obj
	) {
		return obj[key];
	}

	return null;
}

function getPropByNameChain(obj, ...keys) {
	while (keys.length > 0) {
	const	key = keys.shift();

		if (
			typeof key === 'undefined'
		||	!isNonNullObject(obj)
		) {
			return null;
		}

		obj = obj[key];
	}

	return obj;
}

function getPropByAnyOfNamesChain(obj, ...keys) {
	deeper:
	while (isNonNullObject(obj)) {

		for (const key of keys) if (key in obj) {
			obj = obj[key];

			continue deeper;
		}

		break;
	}

	return obj;
}

function getPropBySameNameChain(obj, key) {
	while (
		isNonNullObject(obj)
	&&	key in obj
	) {
		obj = obj[key];
	}

	return obj;
}

function cleanupObjectTree(obj, childKeys, keysToRemove) {
	if (isNonNullObject(obj)) {

		for (const key of keysToRemove) if (key in obj) {

			if (TESTING > 9) console.log(
				'cleanupObjectTree:', [
					obj.fileName || obj.nameOriginal || obj.name,
					'obj:', obj,
					'key:', key,
					'value:', obj[key],
				]
			);

			obj[key] = null;
			delete obj[key];
		}

	let	child;

		for (const key of childKeys) if (child = obj[key]) {

			if (isArray(child)) {
				for (const item of child) {
					cleanupObjectTree(item, childKeys, keysToRemove);
				}
			} else {
				cleanupObjectTree(child, childKeys, keysToRemove);
			}
		}
	}

	return obj;
}

//* Get memory block of minimal allowed size for asm.js:
//* Source: https://gist.github.com/wellcaffeinated/5399067#gistcomment-1364265

function nextValidHeapSize(realSize) {
const	SIZE_64_KB = 65536;	// 0x10000
const	SIZE_64_MB = 67108864;	// 0x4000000

	if (realSize <= SIZE_64_KB) {
		return SIZE_64_KB;
	} else if (realSize <= SIZE_64_MB) {
		return 1 << (Math.ceil(Math.log(realSize)/Math.LN2)|0);
	} else {
		return (SIZE_64_MB*Math.ceil(realSize/SIZE_64_MB)|0)|0;
	}
}

//* Get array of elements by some criteria (tagname, class, etc), should work even in older browsers:

function getElementsArray(by, text, parent) {
	if (!parent) {
		parent = document;
	}

	try {
	const	results = (
			isFunction(parent[by])
			? parent[by](text)
			: parent.querySelectorAll(QUERY_SELECTOR[by].join(text))
		) || DUMMY_EMPTY_ARRAY;

		return Array.prototype.slice.call(results);

	} catch (error) {
		logError(error, arguments);
	}

	return DUMMY_EMPTY_ARRAY;
}

function getAllByClass	(text, parent) { return getElementsArray('getElementsByClassName', text, parent); }
function getAllByTag	(text, parent) { return getElementsArray('getElementsByTagName', text, parent); }
function getAllByType	(text, parent) { return getElementsArray('getElementsByType', text, parent); }
function getAllByName	(text, parent) { return getElementsArray('getElementsByName', text, parent); }
function getAllById	(text, parent) { return getElementsArray('getElementsById', text, parent); }
function getOneById	(text) { return document.getElementById(text); }

function cre(tagName, parent, before) {
const	element = document.createElement(tagName);

	if (parent) {
		if (before) {
			parent.insertBefore(element, before);
		} else {
			parent.appendChild(element);
		}
	}

	return element;
}

function del(element) {
	if (!element) {
		return null;
	}

	if (element.target) {
		element = element.target;
	}

	if (isFunction(element.map)) {
		return element.map(del);
	}

const	parent = element.parentNode;

	if (parent) {
		parent.removeChild(element);

		return parent;
	}
}

function delAllChildNodes(parent) {
	while (del(parent.lastChild));

	return parent;
}

function encodeHTMLSpecialChars(text) {
	return (
		String(text)
		.replace(/&/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
	);
}

function encodeTagAttr(text) {
	return (
		String(text)
		.replace(/"/g, '&quot;')
	);
}

function getCapitalizedString(text) {
	return (
		text.slice(0,1).toUpperCase()
	+	text.slice(1).toLowerCase()
	);
}

//* propNameForIE:

function dashedToCamelCase(text) {
	return (
		String(text)
		.split('-')
		.map(
			(word, index) => (
				index === 0
				? word.toLowerCase()
				: getCapitalizedString(word)
			)
		)
		.join('')
	);
}

function getStyleValue(element, prop) {
let	helperObject;

	if (helperObject = element.currentStyle) {
		return helperObject[dashedToCamelCase(prop)];
	}

	if (helperObject = window.getComputedStyle) {
		return helperObject(element).getPropertyValue(prop);
	}

	return null;
}

function isStyleIncluded(element, prop) {
let	helperObject;

	if (helperObject = element.currentStyle) {
		return (dashedToCamelCase(prop) in helperObject);
	}

	if (helperObject = window.getComputedStyle) {
		return (prop in helperObject(element));
	}

	return false;
}

function getChildByAttr(element, attrName, attrValue) {
	if (element && element.children) {
		for (const child of element.children) {
			if (child.getAttribute(attrName) === attrValue) {
				return child;
			}
		}
	}
}

function getDraggableElementOrParent(element) {
	while (element) {
		if (element.draggable) {
			return element;
		}

		element = element.parentNode;
	}
}

function isElementOrAnyParentDraggable(element) {
	while (element) {
		if (element.draggable) {
			return true;
		}

		element = element.parentNode;
	}

	return false;
}

function isElementAfterSibling(element, sibling) {
	while (element && (element = element.previousSibling)) {
		if (element === sibling) {
			return true;
		}
	}

	return false;
}

function hasAnyClassNames(element, ...args) {
	if (element && args && args.length) {
		for (const arg of args) {
			if (isString(arg)) {
				if (element.classList && element.classList.contains(arg)) {
					return true;
				}
			} else
			if (isRegExp(arg)) {
				if (element.className && arg.test(element.className)) {
					return true;
				}
			} else
			if (isArray(arg)) {
				if (hasAnyClassNames(element, ...arg)) {
					return true;
				}
			}
		}
	}

	return false;
}

function isElementBeforeSibling(element, sibling) {
	while (element && (element = element.nextSibling)) {
		if (element === sibling) {
			return true;
		}
	}

	return false;
}

function getPreviousSiblingByClass(element, className) {

	while (element && (element = element.previousElementSibling)) {
		if (hasAnyClassNames(element, className)) {
			break;
		}
	}

	return element;
}

function getNextSiblingByClass(element, className) {

	while (element && (element = element.nextElementSibling)) {
		if (hasAnyClassNames(element, className)) {
			break;
		}
	}

	return element;
}

function getThisOrParentByClass(element, className) {

	while (element) {
		if (hasAnyClassNames(element, className)) {
			break;
		}

		element = element.parentNode;
	}

	return element;
}

function getThisOrParentByTagName(element, ...tagNames) {
	while (element) {
		if (
			element.tagName
		&&	tagNames.includes(element.tagName.toLowerCase())
		) {
			break;
		}

		element = element.parentNode;
	}

	return element;
}

function getTargetParentByClass(element, className) {
	if (element && element.target) {
		element = element.target;
	}

	element = getThisOrParentByClass(element, className);

	if (element && element.tagName) {
		return element;
	}
}

function getTagAttrIfNotEmpty(name, values, delim) {
	if (name) {
		values = asArray(values).filter(arrayFilterNonEmptyValues);

		if (values.length > 0) {
			return (
				' '
			+		name
			+	'="'
			+		encodeTagAttr(values.join(delim || ' '))
			+	'"'
			);
		}
	}

	return '';
}

function getTableRowHTML(cells, tagName) {
	tagName = String(tagName || '') || 'td';

const	openTag = '<' + tagName + '>';
const	closeTag = '</' + tagName + '>';

	return (
		openTag
	+		getNestedJoinedText(cells, closeTag + openTag, '')
	+	closeTag
	);
}

function getTableHTML(...rows) {
	return (
		'<table><tr>'
	+	rows.map(
			(row) => (
				isNonNullObject(row) && (row.cells || row.cell_tag_name)
				? getTableRowHTML(row.cells, row.cell_tag_name)
				: getTableRowHTML(row)
			)
		).join('</tr><tr>')
	+	'</tr></table>'
	);
}

function getDropdownMenuHTML(headContent, listContent, headId, tagName) {
	if (isArray(arguments[0])) {
		[headContent, listContent, headId, tagName] = arguments[0];
	}

	tagName = String(tagName || '') || 'div';
	headContent = String(headContent);

const	openTag = '<' + tagName + ' class="';
const	closeTag = '</' + tagName + '>';

	return(
		openTag + 'menu-head"'
	+	getTagAttrIfNotEmpty('id', headId || '')
	+	' onmouseover="updateDropdownMenuPositions()">'
	+	(
			hasFraming(headContent, '<', '>')
			? headContent
			: (
				'<header class="button"'
			+	getTagAttrIfNotEmpty('title', getLocalizedOrEmptyText('hint_menu'))
			+	' onclick="toggleDropdownMenu(this)">'
			+		headContent
			+	'</header>'
			)
		)
	+	openTag + 'menu-drop">'
	+	openTag + 'menu-hid">'
	+	openTag + 'menu-list">'
	+		(listContent || '')
	+	closeTag
	+	closeTag
	+	closeTag
	+	closeTag
	);
}

function closeAllDropdownMenuTabs(element) {

const	tabBar = getThisOrParentByClass(element, matchClassMenuBar);
const	tabs = getAllByClass('menu-head', tabBar);

	for (const tab of tabs) {
	const	header = getAllByTag('header', tab)[0];

		if (
			header
		&&	header !== element
		) {
			header.classList.remove('show');
		}
	}

	START_WITH_OPEN_FIRST_MENU_TAB = false;
}

function toggleDropdownMenu(element) {
	closeAllDropdownMenuTabs(element);
	element.classList.toggle('show');
}

function toggleSection(element, action) {

	function toggleOneSection(section) {
		if (section) {
			if (isActionOpen) {
				if (
					!isActionAll
				||	!section.open
				) {
					section.classList.add('opening');

					setTimeout(() => section.classList.remove('opening'), 300);
				}

				section.open = true;
			} else
			if (isActionClose) {
				section.open = false;
			}
		}
	}

const	actionWords = String(action || element.name).split('_');
const	isActionAll = actionWords.includes('all');
const	isActionOpen = actionWords.includes('open');
const	isActionClose = actionWords.includes('close');

	if (isActionAll) {
		getAllByTag('details', getOneById('top-menu-help')).forEach(toggleOneSection);
	} else {
		toggleOneSection(getThisOrParentByTagName(element, 'details', 'section'));
	}

	updateDropdownMenuPositions();
}

function showHelpSection(sectionName, source) {
const	header = getOneById('top-menu-' + sectionName);

	if (header) {
		toggleSection(header, 'open');

		if (source) {
		const	sourceElement = (isString(source) ? getOneById('top-menu-' + source) : source);
		const	toSection = getThisOrParentByTagName(header, 'details', 'section');
		let	fromSection = getThisOrParentByTagName(sourceElement, 'details', 'section');
		let	alignWithTop = true;

			while (fromSection && toSection) {
				fromSection = fromSection.nextElementSibling;

				if (fromSection === toSection) {
					alignWithTop = false;

					break;
				}
			}

			if (toSection) {
				toSection.scrollIntoView(alignWithTop);
			}
		} else {
			header.scrollIntoView();
		}
	}
}

function toggleFixedTabWidth() {
const	isFixedTabWidthEnabled = document.body.classList.toggle('fixed-tab-width');

	if (LS) {
		LS[LS_KEY_FIXED_TAB_WIDTH] = isFixedTabWidthEnabled;
	}
}

function toggleTextSize() {
const	isBigTextEnabled = document.body.classList.toggle('larger-text');

	updateDropdownMenuPositions();

	if (LS) {
		LS[LS_KEY_BIG_TEXT] = isBigTextEnabled;
	}
}

function makeElementFitOnClick(element, initialState) {

//* Not listeners, because need attributes for style:

	element.className = initialState || IMAGE_FIT_CLASSES[0];
	element.setAttribute(
		'onclick'
	,	(
			IMAGE_FIT_CLASSES
			.map((className) => `this.classList.toggle('${ className }')`)
			.join(', ')
		)
	);

	return element;
}

function getOffsetXY(element) {
let	x = 0;
let	y = 0;

	while (element) {
		x += element.offsetLeft;
		y += element.offsetTop;
		element = element.offsetParent;
	}

	return { x, y };
}

function putInView(element, x,y, changeOnlyX, changeOnlyY) {

const	viewport = window.visualViewport;
const	positionType = getStyleValue(element, 'position');
const	isPositionFixed = (positionType === 'fixed');

let	parentOffsetX = 0;
let	parentOffsetY = 0;

	if (positionType === 'absolute') {
	let	offset = getOffsetXY(element.offsetParent);
		parentOffsetX = offset.x;
		parentOffsetY = offset.y;
	}

	if (isRealNumber(x)) {
		x = orz(x) + parentOffsetX;
		y = orz(y) + parentOffsetY;
	} else {
	let	offset = getOffsetXY(element);
		x = offset.x;
		y = offset.y;
	}

	if (!changeOnlyY) {
	let	xMin = orz(isPositionFixed ? (document.body.scrollLeft || document.documentElement.scrollLeft) : 0);
	let	xMax = xMin + (viewport ? viewport.width : window.innerWidth) - element.offsetWidth;

		if (x > xMax) x = xMax;
		if (x < xMin) x = xMin;

		element.style.left = (x - parentOffsetX) + 'px';
	}

	if (!changeOnlyX) {
	let	yMin = orz(isPositionFixed ? (document.body.scrollTop || document.documentElement.scrollTop) : 0);
	let	yMax = yMin + (viewport ? viewport.height : window.innerHeight) - element.offsetHeight;

		if (y > yMax) y = yMax;
		if (y < yMin) y = yMin;

		element.style.top  = (y - parentOffsetY) + 'px';
	}

	return element;
}

function getNumbersArray(data, maxCount, splitBy, transformFunction) {
const	values = (
		isSlicableNotString(data)
		? Array.from(
			data
			.slice(0, orz(maxCount) || Infinity)
		)
		: (
			String(data)
			.split(splitBy || regNaN, orz(maxCount) || -1)
			.filter(isNotEmptyString)
		)
	);

	return (
		values
		.map(transformFunction || orz)
	);
}

function getUniqueNumbersArray() {
	return (
		getNumbersArray(...arguments)
		.filter(arrayFilterUniqueValues)
	);
}

function getFileBaseName(name) {
const	index = name.lastIndexOf('.');

	return (
		index > 0
		? name.substr(0, index)
		: name
	);
}

function getFileNameWithSupportedExt(name, ext) {
	return (
		ext && SAVE_IMAGE_FILE_TYPES.includes(ext)
		? getFileNameWithReplacedExt(name, ext)
		: name
	);
}

function getFileNameWithReplacedExt(name, ext) {

const	parts = name.split(/\./g);
const	lastIndex = parts.length - 1;

	if (lastIndex > 0) {
		parts[lastIndex] = ext;
	} else {
		parts.push(ext);
	}

	return parts.join('.');
}

function getFileNameWithSuffixBeforeExt(name, suffix) {

const	parts = name.split(/\./g);
const	lastIndex = parts.length - 1;

	if (lastIndex > 0) {
		parts[lastIndex - 1] += suffix;

		return parts.join('.');
	} else {
		return name + suffix;
	}
}

function getFileExt(name) { return name.split(/\./g).pop().toLowerCase(); }
function getFileName(path) { return path.split(/\//g).pop(); }
function getFilePathFromUrl(url) { return url.split(/\#/g).shift().split(/\?/g).shift(); }
function getFormattedFileNamePart(name) { return (name ? '[' + name + ']' : ''); }

function getFormattedFileSize(bytes, shortened) {
let	bytesText;

	if (bytes) {
	const	bytesNumber = orz(
			isNumber(bytes)
			? bytes
			: String(bytes).replace(regNaN, '')
		);

		bytesText = getLocalizedText(
			'file_bytes'
		,	bytesNumber.toLocaleString(LANG)	//* <- formatted for display
		,	bytesNumber				//* <- for text case selection, not displayed
		);
	}

	return (
		(shortened && bytesText)
		? (shortened + ' (' + bytesText + ')')
		: (shortened || bytesText || bytes)
	);
}

function leftPadNum(numValue, padToLength, paddingText) {
let	text = String(orz(numValue));
	padToLength = orz(padToLength) || 2;
	paddingText = String(paddingText || 0);

	while (text.length < padToLength) {
		text = paddingText + text;
	}

	return text;
}

function getFormattedTimezoneOffset(date) {
	if (!isDate(date)) {
		date = new Date();
	}

let	offset = date.getTimezoneOffset();

	if (offset) {
	let	sign = '-';

		if (offset < 0) {
			offset = -offset;
			sign = '+';
		}

	const	offsetHours = leftPadNum(Math.floor(offset / SPLIT_SEC));
	const	offsetMinutes = leftPadNum(offset % SPLIT_SEC);

		return sign + offsetHours + ':' + offsetMinutes;
	} else {
		return 'Z';
	}
}

function getFormattedHMS(msec) {
	msec = orz(msec);

const	sign = (msec < 0 ? '-' : '');
const	values = [0, 0, Math.floor(Math.abs(msec) / 1000)];

let	index = values.length;

	while (--index) {
		if (values[index] >= SPLIT_SEC) {
			values[index - 1] = Math.floor(values[index] / SPLIT_SEC);
			values[index] %= SPLIT_SEC;
		}

		if (values[index] < 10) {
			values[index] = '0' + values[index];
		}
	}

	return sign + values.join(':');
}

function getFormattedTime() {

	function getDatePartText(name) {
	let	num = date['get' + name]();

		if (name === 'Month') ++num;

		return leftPadNum(num);
	}

//* Check arguments out of order:

const	flags = {};
let	arg, argDate, argNum, argText, date, YMD, HMS;

	for (const index in arguments) if (arg = arguments[index]) {
		if (isDate(arg)) argDate = arg; else
		if (isNumber(arg)) argNum = arg; else
		if (isString(arg)) argText = arg; else
		if (isNonNullObject(arg)) {
			for (const key in arg) {
				flags[key] = !!arg[key];
			}
		}

		if (TESTING > 9) console.log('getFormattedTime: arg[' + index + '] =', [ typeof arg, arg ]);
	}

	if (!date && argText && isFunction(Date.parse)) {
		date = Date.parse(argText.replace(regHMS, '$1:$2:$3'));
	}
	if (!date && argText) date = orz(argText);
	if (!date && argDate) date = argDate;
	if (!date && argNum) date = argNum;
	if (!date) {
		date = new Date();
	} else
	if (!isDate(date)) {
		if (date < 0) date += getTimeNow();

		date = new Date(date);
	}

//* Get date text parts:

const	textParts = [];

	if (
		flags.onlyYMD
	||	!flags.onlyHMS
	) {
		YMD = (
			TIME_PARTS_YMD
			.map(getDatePartText)
			.join('-')
		);

		textParts.push(YMD);
	}

	if (
		flags.onlyHMS
	||	!flags.onlyYMD
	) {
		HMS = (
			TIME_PARTS_HMS
			.map(getDatePartText)
			.join(flags.fileNameFormat ? '-' : ':')
		);

		if (flags.logFormat) {
		const	msec = (
				isFunction(date.getMilliseconds)
				? date.getMilliseconds()
				: (date % 1000)
			);

			HMS += '.' + leftPadNum(msec, 0,3);
		}

		textParts.push(HMS);
	}

//* Get date text:

	if (
		flags.logFormat
	||	flags.fileNameFormat
	||	flags.plainTextFormat
	||	flags.onlyYMD
	||	flags.onlyHMS
	) {
		return (
			textParts
			.join(flags.fileNameFormat ? '_' : ' ')
		);
	} else {

//* Get date HTML:

		return (
			'<time datetime="'
		+		YMD + 'T'
		+		HMS + getFormattedTimezoneOffset(date)
		+	'" data-t="' + (
				isFunction(date.getTime)
				? date.getTime()
				: Math.floor(date / 1000)
			)
		+	'">'
		+		YMD
		+		' <small>'
		+			HMS
		+		'</small>'
		+	'</time>'
		);
	}
}

function getTimeNow() { return +new Date(); }
function getLogTime() { return getFormattedTime(FLAG_TIME_LOG_FORMAT); }

function logTime() {
let	logText = getLogTime();
let	arg;

	for (const index in arguments) if (typeof (arg = arguments[index]) !== 'undefined') {
	const	textValue = getJoinedOrEmptyText(arg, '\n');

		if (textValue.includes('\n')) {
			if (
				hasFraming(textValue, '(', ')')
			||	hasFraming(textValue, '{', '}')
			||	hasFraming(textValue, '[', ']')
			) {
				logText += ':\n' + textValue;
			} else {
				logText += ':\n[\n' + textValue + '\n]';
			}
		} else
		if (index > 0) {
			logText += ' = "' + textValue + '"';
		} else {
			logText += ' - ' + textValue;
		}
	}

	console.log(logText);
}

function logError(error, args, context) {
	console.error(
		'Error:'
	,	[
			error
		,	...(typeof args === 'undefined' ? DUMMY_EMPTY_ARRAY : [
				// 'In function:', args.callee.name,	//* <- not available in strict mode
				'With arguments:', args,
			])
		,	...(typeof context === 'undefined' ? DUMMY_EMPTY_ARRAY : [
				'Context:', context
			])
		]
	);
}

function callbackOnImageLoad(img, resolve, reject) {
	if (isImageElement(img)) {
		if (img.complete) {
			resolve(img);
		} else {
			img.onerror = reject;
			img.onload = () => resolve(img);
		}
	} else {
		reject(img);
	}
}

async function resolvePromiseOnImageLoad(img, resolve, reject) {
	img = await img;

	if (isPromise(img)) {
		img
		.then((img) => callbackOnImageLoad(img, resolve, reject))
		.catch(reject);
	} else {
		callbackOnImageLoad(img, resolve, reject);
	}
}

function getFilePromise(file, context) {

//* Note: "file" may be a blob object.
//* Source: https://stackoverflow.com/a/15981017

	if (
		!file
	||	typeof FileReader !== 'function'
	) {
		return null;
	}

	return new Promise(
		(resolve, reject) => {
		const	reader = new FileReader();

			if (context) {
				reader.onloadstart =
				reader.onloadend =
				reader.onprogress = (evt) => updateProjectOperationProgress(
					context
				,	'project_status_loading_file'
				,	evt.loaded || evt.position || '?'
				,	getLocalizedOrDefaultText('file_bytes', evt.total || evt.totalSize || '?')
				);
			}

			reader.onabort =
			reader.onerror = (evt) => getErrorFromEvent(evt, 'FileReader failed.', reject);

			reader.onload = (evt) => {
			const	result = evt.target.result;

				if (result) {
					resolve(result);
				} else {
					getErrorFromEvent(evt, 'FileReader completed, got empty or no result.', reject);
				}
			};

			reader.readAsArrayBuffer(file);
		}
	).catch(catchPromiseError);
}

function getFilePromiseFromURL(url, responseType, context) {

//* Note: "url" may be a "blob:" or "data:" url.
//* Source: https://www.mwguy.com/decoding-a-png-image-in-javascript/

	if (
		!url
	||	!isString(url)
	||	typeof XMLHttpRequest !== 'function'
	) {
		return null;
	}

	return new Promise(
		(resolve, reject) => {
		const	request = new XMLHttpRequest();

			if (context) {
				request.onloadstart =
				request.onloadend =
				request.onprogress = (evt) => updateProjectOperationProgress(
					context
				,	'project_status_loading_file'
				,	evt.loaded || evt.position || '?'
				,	getLocalizedOrDefaultText('file_bytes', evt.total || evt.totalSize || '?')
				);
			}

			request.ontimeout =
			request.onabort =
			request.onerror = (
				responseType === null
				? reject
				: (evt) => getErrorFromEvent(evt, 'Request failed.', reject)
			);

			request.onload = (evt) => {
			const	response = evt.target.response;

				if (response) {
					if (isFunction(request.getAllResponseHeaders)) {
						response.headers = request.getAllResponseHeaders();
					}

					if (isFunction(request.getResponseHeader)) {
					const	lastModText = request.getResponseHeader('Last-Modified');

						if (lastModText) {
							response.lastModified = +new Date(lastModText);
						}
					}

					resolve(response);
				} else {
					getErrorFromEvent(evt, 'Request completed, got empty or no response.', reject);
				}
			};

			request.responseType = responseType || 'arraybuffer';
			request.open('GET', url, true);
			request.send();
		}
	).catch(responseType === null ? (() => null) : catchPromiseError);
}

async function getImagePromiseFromCanvasToBlob(canvas, trackList, mimeType, quality, img) {

	async function getImagePromiseFromBlob(blob) {
		if (!blob) {
			throw 'Canvas to blob: got empty or no blob.';
		}

		if (!img) {
			img = cre('img');
		}

		img.type = blob.type.split('/').pop();
		img.fileSize = blob.size;

	let	url;

		if (trackList) {
		const	entry = await getImageBlobAndURLFromDataOrList(blob, blob.type, trackList);

			if (entry) {
				if (entry.img) {
					return entry.img;
				}

				entry.img = img;
				url = entry.url;
			}
		}

		if (!url) {
			url = URL.createObjectURL(blob);

			if (trackList) {
				await addURLToTrackList({ blob, url, img }, trackList);
			}
		}

		return new Promise(
			(resolve, reject) => {
				img.onload = (evt) => {
					// URL.revokeObjectURL(url);	//* <- let the outside code clean up after it's done

					if (canvas.top)  img.top  = canvas.top;
					if (canvas.left) img.left = canvas.left;

					resolve(img);
				};

				img.onerror = (evt) => {
					if (!trackList) {
						URL.revokeObjectURL(url);
					}

					if (TESTING) console.error('Image loading failed:', [ url, img, evt ]);

					getErrorFromEvent(evt, 'Canvas to blob: image loading failed.', reject);
				};

				img.src = url;
			}
		);
	}

	return (
		new Promise(
			(resolve, reject) => canvas.toBlob(resolve, mimeType || TYPE_IMAGE_PNG, quality || 1)
		)
		.then(getImagePromiseFromBlob)
		.catch(catchPromiseError)
	);
}

//* Note: cannot save image by revoked url, so better keep it and revoke later.

async function addURLToTrackList(data, holder) {
	if (isNonNullObject(holder)) {

	const	trackList = getTrackListFromProject(holder);
	let	key = data;

		if (isNonNullObject(data)) {
		let	{ blob, url, img } = data;

			if (img && !url) {
				url = data.url = img.src;
			}

			if (url && !blob) {
				blob = data.blob = await getFilePromiseFromURL(url, 'blob');
			}

			if (img && !img.type) {
				img.type = blob.type.split('/').pop();
			}

			key = url;
		}

		if (trackList instanceof Set) {
			trackList.add(data);
		} else
		if (trackList instanceof Array) {
			addToListIfNotYet(trackList, data);
		} else
		if (trackList instanceof Map) {
			if (!isNonNullObject(trackList.get(key))) {
				trackList.set(key, data);
			}
		} else {
			if (!isNonNullObject(trackList[key])) {
				trackList[key] = data;
			}
		}

		return trackList;
	} else {
		return null;
	}
}

function revokeBlobsFromTrackList(data, key) {
let	count = 0;

	if (data) {
		if (
			isString(key)
		||	isString(key = data.url || data)
		) {
			URL.revokeObjectURL(key);

			++count;
		} else
		if (isNonNullObject(data = getTrackListFromProject(data))) {
			if (
				(data instanceof Array)
			||	(data instanceof Map)
			||	(data instanceof Set)
			) {
				data.forEach(
					(data, key) => {
						count += revokeBlobsFromTrackList(data, key);
					}
				);
			} else {
				for (const key in data) {
					count += revokeBlobsFromTrackList(data[key], key);
				}
			}
		}
	}

	return count;
}

function getTrackListFromProject(holder) {
	if (isNonNullObject(holder)) {

		if (holder.isProject) {
			return (
				holder.blobs
			||	holder.blobsAndURLs
			||	holder.blobsByURL
			||	holder.blobURLs
			||	(
					(PROJECT_BLOBS_CONTAINER_TYPE === Array)
					? getOrInitChild(holder, 'blobsAndURLs', Array)
					:
					(PROJECT_BLOBS_CONTAINER_TYPE === Set)
					? getOrInitChild(holder, 'blobsAndURLs', Set)
					:
					(PROJECT_BLOBS_CONTAINER_TYPE === Map)
					? getOrInitChild(holder, 'blobsByURL', Map)
					: getOrInitChild(holder, 'blobsByURL')
				)
			);
		}

		return holder;
	}
}

function getRGBAFromDataIfColorFill(imageData, project, layer) {
	if (
		PNG_OPTIMIZE_COLOR_FILL
	&&	(layer && !(layer.top || layer.left))
	&&	imageData && project
	&&	imageData.data
	&&	imageData.width  === project.width
	&&	imageData.height === project.height
	) {
	const	data = imageData.data;
	const	size = imageData.data.length;

		if (size > 0) {
		let	index = size;

			while (--index) if (data[index] !== data[index % 4]) {

				if (TESTING > 2) console.log('not RGBA:', index, '/', size, layer.nameOriginal || layer.name);

				break;
			}

			if (index < 4) {
			const	rgba = getNormalizedRGBAFromImageData(imageData);

				if (TESTING > 2) console.log('getNormalizedRGBA:', index, '/', size, layer.nameOriginal || layer.name, rgba);

				return rgba;
			}
		}
	}
}

function getImageDataFromData(imageData) {
	if (isImageData(imageData)) {
		return imageData;
	}

	if (isNonNullImageData(imageData)) {
	const	{ data, width, height } = imageData;

		imageData = new ImageData(width, height);
		arrayFillRepeat(imageData.data, data);

		return imageData;
	}
}

async function getQOIByteArrayFromImageData(imageData) {
	if (
		await loadLibOnDemandPromise('QOI.js')
	&&	isNonNullImageData(imageData)
	) {
		if (TESTING_QOI && LOG_TIMERS) console.time('QOIEncoder');

	const	{ data, width, height } = imageData;
	const	pixels = new Int32Array(data.buffer);	//* <- https://stackoverflow.com/a/16679447
	const	qoiFile = new QOIEncoder();
	const	isDone = qoiFile.encode(width, height, pixels, true);

		if (TESTING_QOI && LOG_TIMERS) console.timeEnd('QOIEncoder');

		if (isDone) {

			if (TESTING_QOI) {

				function testQOIEncoding(methodName) {
				const	times = new Array(count);
				let	counter = count;
				let	start = 0;

					while (counter--) {
						start = +new Date;

						new QOIEncoder()[methodName](width, height, pixels, true);

						times[counter] = +new Date - start;
					}

				const	min = Math.min(...times);
				const	max = Math.max(...times);
				const	sum = times.reduce((a, b) => a + b, 0);
				const	avg = sum / count;

					console.log([
						count + ' runs from same ImageData(' + width + 'x' + height + ')'
					,	'took total ' + sum	+ 'ms'
					,	'min ' + min		+ 'ms'
					,	'avg ' + avg.toFixed(2) + 'ms'
					,	'max ' + max		+ 'ms'
					,	'QOIEncoder.' + methodName
					].join(', '));
				}

			const	count = (
					width > 2000 || height > 2000 ? 10
					: width > 200 || height > 200 ? 100
					: 1000
				);

				if (LOG_TIMERS) console.time('testQOIEncoding');

				testQOIEncoding('encode');
				testQOIEncoding('encodeFasterIndexButTwiceRGBA');
				testQOIEncoding('encode');
				testQOIEncoding('encodeFasterIndexButTwiceRGBA');

				if (LOG_TIMERS) console.timeEnd('testQOIEncoding');
			}

// 10 runs from same ImageData(5614x2406), took total 1088ms, min 106ms, avg 108.8ms, max 116ms, QOIEncoder.encode
// 10 runs from same ImageData(5614x2406), took total 1201ms, min 103ms, avg 120.1ms, max 178ms, QOIEncoder.encodeFasterIndexButTwiceRGBA
// 10 runs from same ImageData(5614x2406), took total 1096ms, min 106ms, avg 109.6ms, max 114ms, QOIEncoder.encode
// 10 runs from same ImageData(5614x2406), took total 1066ms, min 101ms, avg 106.6ms, max 118ms, QOIEncoder.encodeFasterIndexButTwiceRGBA
// Conclusion: not decisive, use simpler method.

			return qoiFile.getEncoded().subarray(0, qoiFile.getEncodedSize());
		} else {
			console.error('Error: failed to encode QOI file content.');
		}
	}
}

async function getQOIBlobFromImageData(imageData) {
const	data = await getQOIByteArrayFromImageData(imageData);

	if (data) {

		if (TESTING_QOI) {

			if (LOG_TIMERS) console.time('QOIDecoder');

		const	qoiFile = new QOIDecoder();
		const	isDone = qoiFile.decode(data, data.length);

			if (LOG_TIMERS) console.timeEnd('QOIDecoder');

			if (isDone) {
			const	qoiImageData = getImageDataFromData({
					'data' : new Uint8Array(qoiFile.getPixels().buffer)
				,	'width' : qoiFile.getWidth()
				,	'height' : qoiFile.getHeight()
				});

			const	canvas = getCanvasFromImageData(imageData);
			const	oldPNG = canvas.toDataURL();

			const	ctx = canvas.getContext('2d');
				ctx.putImageData(qoiImageData, 0,0);

			const	newPNG = canvas.toDataURL();

				if (oldPNG !== newPNG) {
					console.warn([
						'Warning: mismatched result of QOI encode/decode'

					,	'ImageData->PNG:'
					,	imageData.width + 'x' + imageData.height
					,	imageData.data.length + ' bytes in pixels'
					,	oldPNG.length + ' bytes in DataURL'
					,	oldPNG

					,	'ImageData->QOI->ImageData->PNG:'
					,	qoiImageData.width + 'x' + qoiImageData.height
					,	qoiImageData.data.length + ' bytes in pixels'
					,	newPNG.length + ' bytes in DataURL'
					,	newPNG
					]);
					saveDL(oldPNG, 'srcImageDataToPNG', 'png', 1);
					saveDL(newPNG, 'srcImageDataToQOIToImageDataToPNG', 'png', 1);
				} else {
					console.log('Image before QOI encode is same as after QOI decode.');
				}
			} else {
				console.error('Error: failed to decode QOI file content.');
			}
		}

		return new Blob( [data], { type : 'image/x-qoi' } );
	}
}

async function getImageElementFromData(imageData, project, colorsCount) {
	if (imageData = getImageDataFromData(imageData)) {
		if (
			PNG_USE_UPNG
		&&	await loadLibOnDemandPromise('UPNG.js')
		) {
		const	arrayBuffer = UPNG.encode(
				[imageData.data.buffer]	//* <- array of frames. A frame is an ArrayBuffer (RGBA, 8 bits per channel).
			,	imageData.width
			,	imageData.height
			,	orz(colorsCount)	//* <- does not make color-fill PNGs smaller
			);

		const	entry = await getImageBlobAndURLFromDataOrList(arrayBuffer, TYPE_IMAGE_PNG, project);
		let	{ img, url, blob } = entry;

			if (img) {
				img.imageDataLength = imageData.data.length;
				img.fileSize = arrayBuffer.byteLength;

				return img;
			} else {
			const	img = entry.img = cre('img', (TESTING_PNG ? document.body : null));
				img.src = url;

				img.imageDataLength = imageData.data.length;
				img.fileSize = arrayBuffer.byteLength;

				if (TESTING_PNG) console.log('getImageElementFromData:', [ imageData, arrayBuffer, url, img ]);

				return new Promise(
					(resolve, reject) => resolvePromiseOnImageLoad(img, resolve, reject)
				).catch(catchPromiseError);
			}
		} else {
		let	canvas, img;

			if (
				isCanvasElement(canvas = getCanvasFromImageData(imageData))
			&&	isImageElement(img = await getImagePromiseFromCanvasToBlob(canvas, project))
			) {
				img.imageDataLength = imageData.data.length;

				return img;
			}
		}
	}
}

function getImageElementFromSrc(url) {
	if (
		isString(url)
	&&	url.length
	) {
	const	img = cre('img');
		img.src = url;

		return img;
	}
}

function getImageDataFromArrayBuffer(arrayBuffer) {
	if (isArrayBuffer(arrayBuffer)) {
	const	decoded = UPNG.decode(arrayBuffer);
	const	frames = UPNG.toRGBA8(decoded);		//* <- UPNG.toRGBA8 returns array of frames, size = width * height * 4 bytes.
	const	imageData = new ImageData(decoded.width, decoded.height);
		imageData.data.set(new Uint8Array(frames[0]));

		if (TESTING_PNG) console.log('getImageDataFromArrayBuffer:', [
			'arrayBuffer:', arrayBuffer,
			'decoded:', decoded,
			'frames:', frames,
			'imageData:', imageData,
		]);

		return imageData;
	}
}

function getArrayBufferPromiseFromURL(url) {
	return (
		getFilePromiseFromURL(url, 'arraybuffer')
		.catch(catchPromiseError)
	);
}

async function getImageDataDecodedFromImage(source) {
	if (
		PNG_USE_UPNG
	&&	await loadLibOnDemandPromise('UPNG.js')
	) {
		return getImageDataFromArrayBuffer(
			isArrayBuffer(source)
			? source
			:
			isBlob(source)
			? (source.buffer || await source.arrayBuffer())
			: await getArrayBufferPromiseFromURL(
				isImageElement(source)
				? source.src
				: source
			)
		);
	} else {
		return await new Promise(
			(resolve, reject) => resolvePromiseOnImageLoad(
				getImageElementFromSrc(source)
			,	(img) => resolve(getImageDataFromCanvasOrImage(img))
			,	reject
			)
		).catch(catchPromiseError);
	}
}

async function getImageBlobAndURLFromDataOrList(data, type, trackList) {
	if (isArray(data)) {
		data = Uint8Array.from(data, (v) => v.charCodeAt(0)).buffer;
	}

const	blob = (
		isBlob(data)
		? data
		: new Blob( [data], { type } )
	);

//* Reuse buffer to avoid recreating it later:

	if (isArrayBuffer(data)) {
		blob.buffer = data;
	}

//* Reuse old blob:

	if (trackList = getTrackListFromProject(trackList)) {
	let	entry;

		async function getImageBlobAndURLFromList(entry, key) {
			if (
				entry
			&&	entry.blob
			&&	await isIdenticalData(entry.blob, blob)
			) {
				if (TESTING > 1) console.log('getImageBlobAndURLFromDataOrList: reused image', [ key, entry, blob, trackList ]);

				return entry;
			}
		}

		if (
			(trackList instanceof Array)
		||	(trackList instanceof Set)
		) {
			for (const item of trackList) {
				if (entry = await getImageBlobAndURLFromList(item)) {
					return entry;
				}
			}
		} else
		if (trackList instanceof Map) {
			for (const [key, item] of trackList) {
				if (entry = await getImageBlobAndURLFromList(item, key)) {
					return entry;
				}
			}
		} else {
			for (const key in trackList) {
				if (entry = await getImageBlobAndURLFromList(trackList[key], key)) {
					return entry;
				}
			}
		}
	}

//* Use new blob:

const	url = URL.createObjectURL(blob);
const	entry = { url, blob };

	if (trackList) {
		await addURLToTrackList(entry, trackList);
	}

	return entry;
}

async function getImageBlobAndURLFromData(data, trackList) {
	if (URL && URL.createObjectURL) {
	let	type = TYPE_TEXT;

		if (hasPrefix(data, DATA_PREFIX)) {
		const	i = data.indexOf(',');
		const	meta = data.slice(0,i);
		const	k = meta.indexOf(';');

			data = data.slice(i+1);

			if (k < 0) {
				type = meta;
				data = decodeURIComponent(data);
			} else {
				type = meta.slice(0,k);
				if (meta.slice(k+1) === 'base64') data = atob(data);
			}
		}

	const	size = data.length;
	const	{ url, blob } = await getImageBlobAndURLFromDataOrList(data, type, trackList);

		if (url) {
			return { blob, size, type, url };
		}
	}
}

async function saveDL(data, fileName, ext, addTime, jsonReplacerFunc) {

	function cleanUpAfterDL() {
		if (a) del(a);
		if (mustRevokeURL) URL.revokeObjectURL(url);
	}

	if (TESTING > 1) console.log('saveDL:', fileName, ext, data);

	if (!data) {
		return;
	}

let	blob, size, type, url;
let	mustRevokeURL = false;

	if (isBlob(data)) {
		blob = data;
		size = blob.size;
		type = blob.type;
		url = URL.createObjectURL(blob);
		mustRevokeURL = true;
	} else {
		type = TYPE_TEXT;
		data = (
			isNotEmptyString(data)
			? data
			: isNonNullObject(data)
			? JSON.stringify(
				data
			,	jsonReplacerFunc || null
			,	'\t'
			)
			: String(data)
		);

		if (hasPrefix(data, BLOB_PREFIX)) {
			url = data;
			blob = true;
			size = data.length;
		} else {
		const	hasDataPrefix = hasPrefix(data, DATA_PREFIX);

			if (
				(
					!hasDataPrefix
				||	data.length > 1234567
				)
			&&	(blob = await getImageBlobAndURLFromData(data))
			) {
				size = blob.size;
				type = blob.type;
				url  = blob.url;
				mustRevokeURL = true;
			}

			if (!url) {
				if (hasDataPrefix) {
					url = data;
				} else {
					url = DATA_PREFIX + type + ',' + encodeURIComponent(data);
				}

				size = url.length;
				type = url.split(';', 1)[0].split(':', 2)[1];
			}

			if (!ext) {
				ext = type.split('/').pop();
			}
		}
	}

	if (ext === 'plain') ext = 'txt';

const	time = (
		!fileName || addTime
		? getFormattedTime(FLAG_TIME_FILENAME_FORMAT)
		: ''
	);

const	baseName = (
		!fileName ? time
		: (addTime > 0) ? fileName + '_' + time
		: (addTime < 0) ? time + '_' + fileName
		: fileName
	);

	fileName = baseName;

	if (ext && !hasPostfix(fileName, ext = dotExt(ext))) {
		fileName += ext;
	}

	if (LOG_ACTIONS) logTime(
		'saving "' + fileName + '", '
		+ (
			blob
			? 'data size = ' + size + ' bytes, blob URI = ' + url
			: 'data URI size = ' + size + ' bytes'
		)
	);

const	a = cre('a', document.body);

	if (a && 'download' in a) {
		a.download = fileName;
		a.href = url;
		a.click();
	} else {
		window.open(url, '_blank');

		if (LOG_ACTIONS) logTime('opened file to save');
	}

	if (a) {
	const	msec = Math.max(Math.ceil(size / 1000), 12345);

		a.setAttribute('data-self-remove-pause', msec);
		setTimeout(cleanUpAfterDL, msec);
	}

	return size;
}

function loadLibPromise(...libs) {
let	dir, scripts;

	libs = getFlatArray(libs);

	return new Promise(
		(resolve, reject) => {
			function addNextScript() {
				if (
					scripts
				&&	scripts.length > 0
				) {
				const	src = scripts.shift();

					if (isNotEmptyString(src)) {
					const	script = cre('script', document.head);
						script.onload = addNextScript;
						script.onerror = (evt) => getErrorFromEvent(evt, 'Script loading failed.', reject);
						script.src = dir + src;
					} else {
						addNextScript();
					}
				} else if (
					libs
				&&	libs.length > 0
				) {
				const	lib = libs.shift();

					dir = lib.dir || '';
					scripts = asFlatArray(lib.files || lib);

					addNextScript();
				} else {
					resolve(true);
				}
			}

			addNextScript();
		}
	).catch(catchPromiseError);
}

async function loadAllLibsOnDemand(...libs) {

	for (const libName of getFlatArray(libs))
	if (! await loadLibOnDemandPromise(libName)) {
		return false;
	}

	return true;
}

async function loadLibOnDemandPromise(libName) {
	if (!libName) {
		return true;
	}

const	lib = FILE_TYPE_LIBS[libName] || null;

	if (!lib) {
		return false;
	}

//* Avoid duplicate loading, possible due to async:

	if (lib.loadingPromise) {
		return await lib.loadingPromise;
	}

const	varName = lib.varName || '';

	if (varName && window[varName]) {
		return true;
	}

const	dir = lib.dir || '';
const	scripts = asFlatArray(lib.files);
const	depends = asFlatArray(lib.depends);

	if (
		!scripts.length
	||	! await loadAllLibsOnDemand(...depends)
	) {
		return false;
	}

	if (lib.loadingPromise) {
		return await lib.loadingPromise;
	}

	return lib.loadingPromise = new Promise(
		(resolve, reject) => {

			function addNextScript(evt) {

//* Some var init, no better place for this:

				if (varName && window[varName]) {
					if (varName === 'zip') {

						if (CAN_USE_WASM && ZIP_LIB_VERSION >= 2) {
							zip.wasmURI = ZIP_WASM_PATH;
						}

						if (zip.useWebWorkers = USE_WORKERS_IF_CAN) {

							if (ZIP_WORKER_SCRIPTS && ZIP_LIB_VERSION >= 1) {
								if (ZIP_LIB_VERSION >= 2) {
									zip.workerURI = ZIP_WORKER_SCRIPTS;
								} else
//* Notes:
//*	Either zip.workerScripts or zip.workerScriptsPath may be set, not both.
//*	Scripts in the array are executed in order, and the first one should be z-worker.js, which is used to start the worker.
//* Source: http://gildas-lormeau.github.io/zip.js/core-api.html#alternative-codecs

								zip.workerScripts = {
									'deflater' : ZIP_WORKER_SCRIPTS,
									'inflater' : ZIP_WORKER_SCRIPTS,
								};
							} else {
								zip.workerScriptsPath = dir;
							}
						}
					}

					if (varName === 'ora') {
						ora.preloadImages = false;
						ora.zipCompressImageFiles = true;
						ora.zipIsAsync = (ZIP_LIB_VERSION >= 2);
						ora.enableWorkers = USE_WORKERS_IF_CAN;
						ora.scriptsPath = dir;
					}
				}

				if (
					varName === 'PSD_JS'
				&&	!window[varName]
				&&	evt
				&&	typeof require !== 'undefined'
				) {
					window[varName] = require('psd');
				}

//* Add scripts one by one, skip empty values:

			let	scriptSrc;

				while (scripts.length > 0)
				if (scriptSrc = scripts.shift()) {
					break;
				}

				if (scriptSrc) {
				const	script = cre('script', document.head);
					script.setAttribute('data-lib-name', libName);
					script.onload = addNextScript;
					script.onerror = (evt) => {
						lib.loadingPromise = null;
						getErrorFromEvent(evt, 'Script loading failed.', reject);
					};
					script.src = dir + scriptSrc;
				} else

//* Then check whether the required object is present:

				if (!varName || window[varName]) {
					if (LOG_ACTIONS) logTime('"' + libName + '" library finished loading');

					resolve(true);
				} else {

//* Otherwise, cleanup and report fail:

					del(getScriptElementsByLibName(libName));
					lib.loadingPromise = null;

					if (LOG_ACTIONS) logTime('"' + libName + '" library failed loading');

					resolve(false);
				}
			}

			addNextScript();
		}
	).catch(catchPromiseError);
}

function getScriptElementsByLibName(libName) {
	return (
		getAllByTag('script', document.head)
		.filter(
			(script) => (script.getAttribute('data-lib-name') === libName)
		)
	)
}

function addEventListeners(element, funcByEventName) {
	for (const eventName in funcByEventName) {
		try {
			element.addEventListener(
				eventName
			,	funcByEventName[eventName]
			,	FLAG_EVENT_LISTENER_CAPTURE
			);

		} catch (error) {
			console.error(error);

			element.addEventListener(
				eventName
			,	funcByEventName[eventName]
			,	true
			);
		}
	}
}
