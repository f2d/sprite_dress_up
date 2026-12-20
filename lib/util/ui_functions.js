
'use strict';

//* Page-specific functions: UI-side *-----------------------------------------

function getProjectFromEvent(evt) { return getProjectContainer(evt.target).project; }

function addDebugTextToPage(textId, text) {
let	element = getOneById(textId);

	if (!element) {
		element = cre('p', getAllByClass('top-buttons')[0]);
		element.id = element.title = textId;
	}

	element.textContent = text;
}

function preventLoadingProjectAutoselect() {
	lastTimeProjectTabSelectedByUser = getTimeNow();

	if (TESTING > 1) (TESTING > 9 ? addDebugTextToPage : console.log)('lastTimeProjectTabSelectedByUser:', lastTimeProjectTabSelectedByUser);
}

function onBeforeUnload(evt) {
	evt = eventStop(evt, FLAG_EVENT_STOP_IMMEDIATE);

	if (
		ASK_BEFORE_EXIT_IF_OPENED_FILES
	&&	getOneById('loaded-files-view').firstElementChild
	) {

//* Note: given message text won't be used in modern browsers.
//* Source: https://habr.com/ru/post/141793/

	const	message = getLocalizedText('confirm_close_page');

		if (typeof evt === 'undefined') {
			evt = window.event;
		}

		if (evt) {
			evt.returnValue = message;
		}

		return message;
	}
}

function onResize(evt) {

//* Workaround for Firefox 56, reset style to recalculate:

const	style = document.documentElement.style;
	style.marginRight = 0;
	style.marginRight = '';

	updateDropdownMenuPositions(evt);
}

function updateDropdownMenuPositions(evt) {
	eventStop(evt, FLAG_EVENT_STOP_IMMEDIATE);

	for (const menuPanel of getAllByClass('menu-hid')) {
		putInView(menuPanel, 0,0, true);
	}
}

function onPageKeyDown(evt) {
	evt = evt || window.event;

	if (TESTING > 5) console.log('onPageKeyDown:', evt);

//* Esc:

	if (
		!(
			evt.altKey
		||	evt.ctrlKey
		||	evt.shiftKey
		) && (
			evt.which === 27
		||	evt.keyCode === 27
		||	evt.code === 'Escape'
		||	evt.key === 'Escape'
		)
	) {
		for (const job of pendingJobs) {
			job.isStopRequested = true;
		}

		for (const button of getAllByName('stop')) {
			button.click();
		}

		for (const button of getAllByClass('loading', getOneById('loaded-files-selection'))) {

			button.isStopRequested = true;

			if (button.project) {
				button.project.isStopRequested = true;
			}
		}
	}
}

function onProjectButtonClick(evt) {
	evt = evt || window.event;

let	button = evt;

	if (
		evt
	&&	evt.type
	&&	evt.type === 'click'
	&&	evt.target
	) {
		button = evt.target;
	}

	if (
		!button
	||	!button.tagName
	||	!(button = getThisOrParentByTagName(button, 'button'))
	) {
		return;
	}

	eventStop(evt, FLAG_EVENT_STOP_IMMEDIATE);
	preventLoadingProjectAutoselect();

	if (button.disabled) {
		return;
	}

const	container = getProjectContainer(button);
const	project = container.project;
const	action = String(button.name);
const	actionWords = action.split(regNonAlphaNum);

	if (actionWords.includes('stop')) {
		project.isStopRequested = true;
	} else
	if (actionWords.includes('naming')) {
		if (actionWords.includes('reset')) {
			if (actionWords.includes('initial'))
				updateFileNamingPanel(project, 'initial');
			else	updateFileNamingPanel(project, 'default');
		} else
		if (actionWords.includes('change')) updateFileNamingPanel(project, 'change'); else
		if (actionWords.includes('sort'  )) updateFileNamingPanel(project, 'sort');
		else updateFileNamingPanel(project);
	} else
	if (actionWords.includes('show')) {
		if (actionWords.includes('details')) {
			console.log(project);

			alert(getLocalizedText('see_console'));
		} else
		if (actionWords.includes('original')) {
			getProjectMergedImagePromise(project).then(
				(img) => getEmptyRenderContainer(project).appendChild(img)
			).catch(catchPromiseError);
		} else
		if (actionWords.includes('all' )) showAll (project); else
		if (actionWords.includes('join')) showJoin(project);
		else showImage(project);
	} else
	if (actionWords.includes('save')) {
		if (SAVE_PROJECT_FILE_TYPES.some(
			(fileType) => {
				if (actionWords.includes(fileType)) {
				const	saveAllData  = actionWords.includes('all');
				const	saveUsedData = actionWords.includes('used');
				const	saveOriginal = actionWords.includes('original');
				const	saveSelected = (
						actionWords.includes('selected')
					||	actionWords.includes('current')
					);

					saveProject(
						project
					,	{
							fileType,
							'saveUsedLayers' : saveUsedData,
							'saveOriginalData' : saveAllData || !saveUsedData,
							'saveOriginalPreview' : saveOriginal,
							'saveSelectedPreview' : saveSelected || !saveOriginal,
						}
					);

					return true;
				}
			}
		)); else
		if (actionWords.includes('original')) {
			getProjectMergedImagePromise(project).then(
				(img) => saveDL(
					img.src
				,	project.baseName || project.fileName
				,	img.type || 'png'
				)
			).catch(catchPromiseError);
		} else {
		const	imageType = SAVE_IMAGE_FILE_TYPES.find(
				(fileType) => actionWords.includes(fileType)
			) || 'png';

			if (actionWords.includes('zip' )) saveZip (project, { imageType }); else
			if (actionWords.includes('all' )) saveAll (project, { imageType }); else
			if (actionWords.includes('join')) saveJoin(project, { imageType });
			else saveImage(project, imageType);
		}
	} else
	if (actionWords.includes('reset')) {
	const	toIndex = actionWords.indexOf('to');

		if (actionWords.includes('switch')) setAllSwitches(
			project
		,	actionWords[toIndex - 1]
		,	actionWords[toIndex + 1]
		); else
		if (actionWords.includes('options')) setAllValues(
			project
		,	actionWords[toIndex + 1]
		);
	} else {
		console.error(
			'Unknown action: ' + action
		,	[
				evt
			,	button
			,	container
			,	project
			]
		);

		alert(getLocalizedText('unknown_button', action));
	}
}

async function onProjectMenuUpdate(evt) {
	evt = evt || window.event;

let	element = evt;

	if (
		evt
	&&	evt.type
	&&	evt.type === 'change'
	&&	evt.target
	) {
		element = evt.target;
	}

	if (
		!element
	||	!element.tagName
	) {
		return;
	}

	eventStop(evt, FLAG_EVENT_STOP_IMMEDIATE);
	preventLoadingProjectAutoselect();

const	container = getProjectContainer(element);
const	project = container.project;

	if (element.type === 'checkbox') {
		updateCheckBox(element);

	const	key = element.getAttribute('data-switch-type');

		if (key !== 'layout') {
			updateFileNaming(project);
		}

		if (key === 'batch') {
			updateBatchCount(project);
		}

		return;
	}

	if (isSelectElement(element)) {
		updateSelectStyle(element);

	const	sectionName = element.getAttribute('data-section');
	const	listName = element.name;

		if (sectionName === 'collage') {
			return;
		}

		if (
			sectionName === 'separate'
		&&	listName === 'naming'
		) {
		const	batchOptions = project.renderBatchSelectedOptions;
		const	batchSets = project.renderBatchSelectedSets;
		const	menuValues = project.selectedMenuValues;
		const	selectValue = element.value;

			try {
				if (menuValues) {
					menuValues.separate.naming = selectValue;
				}

				if (batchOptions) {
					batchOptions.separate.naming[0] = selectValue;
				}

				if (batchSets) {
					for (const fileName in batchSets) {
						batchSets[fileName].separate.naming = selectValue;
					}
				}

			} catch (error) {
				console.error(error);

				if (TESTING) console.log(
					'onProjectMenuUpdate:', [
						sectionName,
						listName,
						selectValue,
						batchOptions,
						batchSets,
					]
				);

				project.renderBatchSelectedOptions = null;
				project.renderBatchSelectedSets = null;
				project.selectedMenuValues = null;
			}

			updateSaveFileName(project);

			return;
		}

		await updateBatchCount(project);
		await updateMenuAndShowImage(project);

		updateFileNaming(project);
	}
}

function updateSaveFileName(project) {

const	values = getSelectedMenuValues(project);
const	element = project.currentFileNamePreview;
const	fileName = project.currentFileName = getFileNameByValuesToSave(
		project
	,	values
	,	FLAG_FILENAME_TO_SAVE_HTML
	) + '.png';

	if (element) {
		element.innerHTML = fileName;
	}
}

function updateDraggedElement(evt) {
	if (
		evt
	&&	evt.type
	&&	evt.type === 'dragstart'
	) {
		return draggedElement = getDraggableElementOrParent(evt.target);
	}

	if (
		evt
	&&	evt.type
	&&	evt.type === 'drop'
	) {
		return draggedElement = null;
	}

	return draggedElement;
}

function onPanelDragStart(evt) {

	if (!isElementOrAnyParentDraggable(evt.target)) {
		return;
	}

	evt = eventStop(evt, FLAG_EVENT_STOP_IMMEDIATE);

	if (!updateDraggedElement(evt)) {
		return;
	}

const	sectionHeader = draggedElement.firstElementChild || draggedElement.parentNode.firstElementChild;
const	sectionName = sectionHeader.name || sectionHeader.textContent;
let	content;

	if (draggedElement.firstElementChild) {
		content = sectionName;
	} else {
		content = sectionName + '\n' + (draggedElement.name || draggedElement.textContent);
	}

	evt.dataTransfer.effectAllowed = 'move';
	evt.dataTransfer.setData('text/plain', DRAG_ORDER_PREFIX + content);
}

function onPanelDragMove(evt) {

	if (!isElementOrAnyParentDraggable(evt.target)) {
		updateDraggedElement(evt);

		return;
	}

	if (!draggedElement) {
		return;
	}

	evt = eventStop(evt, FLAG_EVENT_STOP_IMMEDIATE);

const	targetElement = evt.target;

	if (
		targetElement
	&&	targetElement.draggable
	&&	targetElement !== draggedElement
	&&	targetElement.parentNode
	&&	targetElement.parentNode === draggedElement.parentNode
	) {
		evt.dataTransfer.dropEffect = 'move';

		targetElement.parentNode.insertBefore(
			draggedElement
		,	(
				isElementAfterSibling(draggedElement, targetElement)
				? targetElement
				: targetElement.nextSibling
			)
		);

		updateFileNamingOrder(getProjectFromEvent(evt), draggedElement, targetElement);
	}

	updateDraggedElement(evt);
}

function onPageDragOver(evt) {
	evt = eventStop(evt, FLAG_EVENT_NO_DEFAULT);

const	batch = evt.dataTransfer;
const	files = batch.files;
const	items = batch.items;
let	itemsArray;

	batch.dropEffect = (
		hasPrefix(batch.getData('text/plain'), DRAG_ORDER_PREFIX)
		? (
			isElementOrAnyParentDraggable(evt.target)
			? 'move'
			: 'none'
		)
		: (
			(files && files.length > 0)
		||	(items && items.length > 0 && Array.from(items).some((item) => (item.kind === 'file')))
			? 'copy'
			: 'none'
		)
	);
}

function onPageDrop(evt) {
	evt = eventStop(evt, FLAG_EVENT_NO_DEFAULT) || evt;

	updateDraggedElement(evt);

	if (
		evt
	&&	evt.dataTransfer
	&&	hasPrefix(evt.dataTransfer.getData('text/plain'), DRAG_ORDER_PREFIX)
	) {
		return;
	}

let	inputElement = (
		evt
	&&	evt.tagName
		? evt
		:
		evt
	&&	evt.target
	&&	evt.target.tagName
		? evt.target
		: null
	);

const	acceptedExts = (
		inputElement
	&&	inputElement.getAttribute('directory') !== null
	&&	inputElement.getAttribute('accept') !== null
		? inputElement.getAttribute('accept').split(regCommaSpace)
		: null
	);

const	filesToLoad = [];
let	files, name, ext;

//* Get list of files to process:

	for (const batch of [
		evt.dataTransfer
	,	evt.target
	,	evt.files
	,	evt.value
	,	evt
	]) if (
		batch
	&&	(files = batch.files)
	&&	files.length
	) {
		if (TESTING > 1) console.log('onPageDrop:', batch);

		for (const file of files)
		if (
			file
		&&	(name = file.name).length > 0
		&&	(ext = getFileExt(name)).length > 0
		&&	(
				!acceptedExts
			||	acceptedExts.includes(ext)
			||	acceptedExts.includes(dotExt(ext))
			)
		) {
			filesToLoad.push({ evt, file, name, ext });
		}
	}

//* Clear selected input value:

	if (
		inputElement
	&&	inputElement.value
	) {
		inputElement.value = null;
	}

//* Process files:

	loadFromFileList(filesToLoad, evt);
}

async function loadFromFileList(files, evt) {
let	loadedProjectsCount = 0;
const	startTime = getTimeNow();
const	thisJob = { startTime, files, evt };
	pendingJobs.add(thisJob);

	if (
		files
	&&	files.length > 0
	) {
	const	logLabel = [
			'Load'
		,	files.length
		,	'project files:'
		,	getNestedFilteredArrayJoinedText(
				files.length < 10
				? files.map((file) => file.name)
				: Object.entries(
					files.reduce(
						(countsByExt, file) => {

							file.ext in countsByExt
							? ++countsByExt[file.ext]
							: countsByExt[file.ext] = 1;

							return countsByExt;
						}
					,	{}
					)
				)
				.sort(arrayFromObjectEntriesSortByKey)
				.map(([ key, count ]) => count + ' ' + key)
			,	', '
			)
		].join(' ');

		if (LOG_TIMERS) console.time(logLabel);
		if (LOG_GROUPING) console.group(logLabel);

		for (const file of files) {
			if (await addProjectViewTab(file, startTime)) {
				++loadedProjectsCount;
			}

			if (isStopRequestedAnywhere(thisJob)) {
				break;
			}
		}

		if (LOG_GROUPING) console.groupEnd(logLabel);
		if (LOG_TIMERS) console.timeEnd(logLabel);

		if (LOG_ACTIONS) console.log('Loaded ' + loadedProjectsCount + ' of ' + files.length + ' project files.');
	} else if (TESTING) {
		console.error('Cannot load files:', [ files, 'From event:', evt ]);
	}

	pendingJobs.delete(thisJob);

	return loadedProjectsCount;
}

async function loadFromURL(url, startTime) {
	if (!url) {
		return;
	}

const	logLabel = 'Load project from url: ' + url;

	if (LOG_TIMERS) console.time(logLabel);
	if (LOG_GROUPING) console.group(logLabel);

const	isProjectLoaded = await addProjectViewTab({ url }, startTime);

	if (LOG_GROUPING) console.groupEnd(logLabel);
	if (LOG_TIMERS) console.timeEnd(logLabel);

	return isProjectLoaded;
}

async function loadFromButton(button, startTime, inBatch) {

	function getButtonURL(button) {
	let	url = button.getAttribute('data-url');
	let	container, link;

		if (
			!url
		&&	(container = getThisOrParentByClass(button, matchClassExampleFile))
		&&	(link = getAllByTag('a', container)[0])
		) {
			url = link.href;
		}

		return url;
	}

	if (!inBatch) {
		if (button.disabled) {
			return;
		}

		button.disabled = true;
	}

	if (!startTime) {
		startTime = getTimeNow();
	}

const	action = button.name || button.getAttribute('data-action');
const	urls = [];
let	url;
let	isProjectLoaded = false;

	if (action) {
	const	filesTable = getThisOrParentByClass(button, matchClassExampleFiles);

		if (action === 'stop') {
			isStopRequested = true;
		} else
		if (action === 'download_all') {
		let	countWithoutPause = 0;

			for (const link of getAllByTag('a', filesTable)) {
				if (link.download) {

					link.click();

//* Note: Chrome skips downloads if more than 10 in 1 second.
//* Source: https://stackoverflow.com/a/53841885

					if (++countWithoutPause >= 10) {
						countWithoutPause = 0;

						await pause(1000);
					}
				}
			}
		} else
		if (action === 'load_all') {
			setWIPstate(true);

			for (const otherButton of getAllByTag('button', filesTable)) {
				if (url = getButtonURL(otherButton)) {

					addToListIfNotYet(urls, url);

					if (await loadFromButton(otherButton, startTime, true)) {
						isProjectLoaded = true;
					}

					if (isStopRequested) {
						isStopRequested = false;

						break;
					}
				}
			}

			setWIPstate(false);
		} else {
			console.error('Unknown action: ' + action, [ button, filesTable ]);
		}
	} else
	if (url = getButtonURL(button)) {

//* Show loading status:

	const	className = 'loading';
	const	fileRow = getThisOrParentByClass(button, matchClassExampleFile);

		if (fileRow) {
			if (fileRow.classList.contains(className)) {
				return;
			} else {
				fileRow.classList.add(className);
			}
		}

//* Process the file:

		isProjectLoaded = await loadFromURL(url, startTime);

//* Remove loading status:

		if (fileRow) {
			fileRow.classList.remove(className);
		}

	}

	if (!inBatch) {
		button.disabled = false;
	}

	return isProjectLoaded;
}

function selectProject(buttonTab, autoSelected) {
	if (buttonTab = getProjectButton(buttonTab)) {

		for (const otherButtonTab of buttonTab.parentNode.children) {
		const	selectedState = (otherButtonTab === buttonTab);

			for (const element of getAllById(otherButtonTab.id)) {
				element.classList.toggle('show', selectedState);
			}
		}

		if (!autoSelected) {
			preventLoadingProjectAutoselect();
		}
	}
}

function closeProject(buttonTab) {
	if (buttonTab = getProjectButton(buttonTab)) {
	const	fileId = buttonTab.id;
	const	project = buttonTab.project;

		if (buttonTab.classList.contains('show')) {
			selectProject(
				getNextSiblingByClass(buttonTab, matchClassLoaded)
			||	getPreviousSiblingByClass(buttonTab, matchClassLoaded)
			);
		}

//* Note: if loading did not complete, the loader function will do cleanup.

		if (buttonTab.classList.contains('loading')) {
			buttonTab.classList.add('failed');

			buttonTab.isStopRequested = true;

			if (project) {
				project.isStopRequested = true;
			}
		}

		if (buttonTab.classList.contains('loaded')) {
			removeProjectView(fileId);
		}

	const	revokedBlobsCount = revokeBlobsFromTrackList(project);

		if (revokedBlobsCount) {
			if (LOG_ACTIONS) logTime(`"${ project.fileName }" closed, revoked ${ revokedBlobsCount } blobs.`);
			if (TESTING > 2) console.log('closeProject:', project);
		}
	}
}
