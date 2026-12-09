const FORMAT_SIZES = {
  portrait: [720, 1280],
  landscape: [1280, 720],
  square: [900, 900]
};

const STORAGE_KEY = 'motion-studio-v2-project';
const MAX_PROJECT_BYTES = 300000;

const EXAMPLE_PROJECT = {
  version: 2,
  title: 'Little Sparks',
  width: 720,
  height: 1280,
  duration: 8,
  fps: 30,
  scenes: [
    {
      id: 'scene-opening',
      title: 'The spark',
      start: 0,
      duration: 3.2,
      background: '#171323',
      transition: 'cut',
      transitionDuration: 0.45,
      layers: [
        { id: 'opening-orbit', type: 'circle', x: 360, y: 440, radius: 158, color: '#352654', opacity: 100, enter: 'scale', enterDuration: 0.9, motion: 'breathe', motionIntensity: 7 },
        { id: 'opening-orbit-inner', type: 'circle', x: 360, y: 440, radius: 113, color: '#684baa', opacity: 100, enter: 'pop', enterDuration: 0.8, motion: 'float', motionIntensity: 5 },
        { id: 'opening-title', type: 'text', text: 'IDEAS', x: 360, y: 416, fontSize: 91, weight: 800, color: '#ffffff', align: 'center', opacity: 100, rotation: 0, enter: 'rise', enterDuration: 0.65, motion: 'float', motionIntensity: 3, maxWidth: 620 },
        { id: 'opening-subtitle', type: 'text', text: 'START WITH A SPARK', x: 360, y: 500, fontSize: 22, weight: 700, color: '#dfd2ff', align: 'center', opacity: 100, rotation: 0, enter: 'fade', enterDuration: 0.85, motion: 'none', motionIntensity: 0, maxWidth: 620 },
        { id: 'opening-caption', type: 'text', text: 'A story begins right here.', x: 360, y: 825, fontSize: 29, weight: 500, color: '#d2ccd9', align: 'center', opacity: 100, rotation: 0, enter: 'rise', enterDuration: 1.2, motion: 'none', motionIntensity: 0, maxWidth: 650 }
      ]
    },
    {
      id: 'scene-motion',
      title: 'Make it move',
      start: 3.2,
      duration: 2.8,
      background: '#19152a',
      transition: 'fade',
      transitionDuration: 0.45,
      layers: [
        { id: 'motion-panel', type: 'rect', x: 360, y: 515, width: 520, height: 300, radius: 28, color: '#33265a', opacity: 100, rotation: -5, enter: 'scale', enterDuration: 0.5, motion: 'float', motionIntensity: 8 },
        { id: 'motion-title', type: 'text', text: 'THEN IT', x: 360, y: 472, fontSize: 53, weight: 700, color: '#ffffff', align: 'center', opacity: 100, rotation: 0, enter: 'slide-left', enterDuration: 0.5, motion: 'none', motionIntensity: 0, maxWidth: 620 },
        { id: 'motion-highlight', type: 'text', text: 'COMES ALIVE', x: 360, y: 548, fontSize: 54, weight: 800, color: '#b69bff', align: 'center', opacity: 100, rotation: 0, enter: 'pop', enterDuration: 0.8, motion: 'breathe', motionIntensity: 3, maxWidth: 640 },
        { id: 'motion-orbit-a', type: 'circle', x: 121, y: 465, radius: 22, color: '#ffcb8a', opacity: 100, enter: 'pop', enterDuration: 0.8, motion: 'orbit', motionIntensity: 23 },
        { id: 'motion-orbit-b', type: 'circle', x: 590, y: 560, radius: 14, color: '#85d9bd', opacity: 100, enter: 'pop', enterDuration: 1.1, motion: 'orbit', motionIntensity: 17 }
      ]
    },
    {
      id: 'scene-outro',
      title: 'Make something',
      start: 5.6,
      duration: 2.4,
      background: '#14171c',
      transition: 'fade',
      transitionDuration: 0.4,
      layers: [
        { id: 'outro-star', type: 'circle', x: 360, y: 435, radius: 75, color: '#b49aff', opacity: 100, enter: 'pop', enterDuration: 0.5, motion: 'breathe', motionIntensity: 5 },
        { id: 'outro-title', type: 'text', text: 'MAKE IT', x: 360, y: 590, fontSize: 69, weight: 800, color: '#fffaf0', align: 'center', opacity: 100, rotation: 0, enter: 'rise', enterDuration: 0.5, motion: 'none', motionIntensity: 0, maxWidth: 650 },
        { id: 'outro-subtitle', type: 'text', text: 'MOVE.', x: 360, y: 675, fontSize: 69, weight: 800, color: '#b49aff', align: 'center', opacity: 100, rotation: 0, enter: 'rise', enterDuration: 0.75, motion: 'none', motionIntensity: 0, maxWidth: 650 },
        { id: 'outro-caption', type: 'text', text: 'YOUR NEXT IDEA STARTS NOW', x: 360, y: 1000, fontSize: 17, weight: 700, color: '#b4b1bd', align: 'center', opacity: 100, rotation: 0, enter: 'fade', enterDuration: 0.9, motion: 'none', motionIntensity: 0, maxWidth: 650 }
      ]
    }
  ]
};

const $ = selector => document.querySelector(selector);
const canvas = $('#preview-canvas');
const ctx = canvas.getContext('2d');
const specInput = $('#spec-input');
const stage = $('.stage');
let project;
let currentTime = 0;
let selectedSceneId = null;
let selectedLayerId = null;
let isPlaying = false;
let playStartedAt = 0;
let playOffset = 0;
let animationFrame = 0;
let zoom = 1;
let dragState = null;
let undoStack = [];
let redoStack = [];
let editingSnapshot = false;
let saveTimer = 0;
let lastSavedJSON = '';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function activeScene() {
  return project.scenes.find(scene => scene.id === selectedSceneId) || project.scenes[0];
}

function activeLayer() {
  const scene = activeScene();
  return scene ? scene.layers.find(layer => layer.id === selectedLayerId) : null;
}

function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function validColor(value) {
  return typeof value === 'string' && CSS.supports('color', value);
}

function validateProject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Project must be a JSON object.');
  if (value.version !== 2) throw new Error('This editor supports V2 animation projects only (version: 2).');
  if (typeof value.title !== 'string' || value.title.length > 60) throw new Error('Add a project title of 60 characters or fewer.');
  if (!Number.isInteger(value.width) || value.width < 240 || value.width > 1920) throw new Error('Canvas width must be 240–1920 pixels.');
  if (!Number.isInteger(value.height) || value.height < 240 || value.height > 1920) throw new Error('Canvas height must be 240–1920 pixels.');
  if (!Number.isFinite(value.duration) || value.duration < 1 || value.duration > 30) throw new Error('Project duration must be 1–30 seconds.');
  if (![24, 25, 30, 60].includes(value.fps)) throw new Error('Frame rate must be 24, 25, 30, or 60.');
  if (!Array.isArray(value.scenes) || value.scenes.length < 1 || value.scenes.length > 20) throw new Error('A project needs 1–20 scenes.');

  const ids = new Set();
  value.scenes.forEach((scene, sceneIndex) => {
    if (!scene || typeof scene !== 'object') throw new Error(`Scene ${sceneIndex + 1} is invalid.`);
    if (typeof scene.id !== 'string' || ids.has(scene.id)) throw new Error(`Scene ${sceneIndex + 1} needs a unique id.`);
    ids.add(scene.id);
    if (typeof scene.title !== 'string' || scene.title.length > 80) throw new Error(`Scene ${sceneIndex + 1} needs a title under 80 characters.`);
    if (!Number.isFinite(scene.start) || scene.start < 0 || !Number.isFinite(scene.duration) || scene.duration < 0.3) throw new Error(`Scene ${sceneIndex + 1} needs a valid start and duration.`);
    if (scene.start + scene.duration > value.duration + 0.001) throw new Error(`Scene ${sceneIndex + 1} extends beyond the project duration.`);
    if (!validColor(scene.background)) throw new Error(`Scene ${sceneIndex + 1} has an invalid background color.`);
    if (!['cut', 'fade', 'wipe'].includes(scene.transition || 'cut')) throw new Error(`Scene ${sceneIndex + 1} has an unsupported transition.`);
    if (scene.transitionDuration !== undefined && (!Number.isFinite(scene.transitionDuration) || scene.transitionDuration < 0 || scene.transitionDuration > 2)) {
      throw new Error(`Scene ${sceneIndex + 1} transition duration must be 0–2 seconds.`);
    }
    if (!Array.isArray(scene.layers) || scene.layers.length > 40) throw new Error(`Scene ${sceneIndex + 1} can contain up to 40 layers.`);
    scene.layers.forEach((layer, layerIndex) => {
      if (!layer || !['text', 'rect', 'circle'].includes(layer.type)) throw new Error(`Scene ${sceneIndex + 1}, layer ${layerIndex + 1}: use text, rect, or circle.`);
      if (typeof layer.id !== 'string' || ids.has(layer.id)) throw new Error(`Scene ${sceneIndex + 1}, layer ${layerIndex + 1} needs a unique id.`);
      ids.add(layer.id);
      if (!Number.isFinite(layer.x) || !Number.isFinite(layer.y)) throw new Error(`Scene ${sceneIndex + 1}, layer ${layerIndex + 1} needs numeric x/y positions.`);
      if (!validColor(layer.color)) throw new Error(`Scene ${sceneIndex + 1}, layer ${layerIndex + 1} has an invalid color.`);
      if (layer.opacity !== undefined && (!Number.isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 100)) throw new Error('Layer opacity must be 0–100.');
      if (layer.rotation !== undefined && (!Number.isFinite(layer.rotation) || Math.abs(layer.rotation) > 360)) throw new Error('Layer rotation must be between -360° and 360°.');
      if (!['none', 'fade', 'rise', 'slide-left', 'slide-right', 'scale', 'grow', 'pop', 'blur'].includes(layer.enter || 'none')) throw new Error('Layer entrance animation is not supported.');
      if (layer.enterDuration !== undefined && (!Number.isFinite(layer.enterDuration) || layer.enterDuration < 0.05 || layer.enterDuration > 10)) throw new Error('Layer entrance duration must be 0.05–10 seconds.');
      if (!['none', 'float', 'breathe', 'orbit', 'spin'].includes(layer.motion || 'none')) throw new Error('Layer motion is not supported.');
      if (layer.motionIntensity !== undefined && (!Number.isFinite(layer.motionIntensity) || layer.motionIntensity < 0 || layer.motionIntensity > 60)) throw new Error('Motion intensity must be 0–60.');
      if (layer.type === 'text') {
        if (typeof layer.text !== 'string' || layer.text.length > 300) throw new Error('Text layers must contain 300 characters or fewer.');
        if (!Number.isFinite(layer.fontSize) || layer.fontSize < 8 || layer.fontSize > 240) throw new Error('Text size must be 8–240 pixels.');
        if (layer.weight !== undefined && (!Number.isFinite(layer.weight) || layer.weight < 100 || layer.weight > 900)) throw new Error('Text weight must be 100–900.');
        if (!['left', 'center', 'right'].includes(layer.align || 'center')) throw new Error('Text alignment must be left, center, or right.');
      }
      if (layer.type === 'rect' && (!Number.isFinite(layer.width) || !Number.isFinite(layer.height) || layer.width < 1 || layer.height < 1 || layer.width > 1920 || layer.height > 1920)) throw new Error('Rectangle dimensions must be 1–1920 pixels.');
      if (layer.type === 'circle' && (!Number.isFinite(layer.radius) || layer.radius < 1 || layer.radius > 960)) throw new Error('Circle radius must be 1–960 pixels.');
    });
  });
  return value;
}

function pushUndo() {
  undoStack.push(JSON.stringify(project));
  if (undoStack.length > 50) undoStack.shift();
  redoStack = [];
  updateHistoryButtons();
}

function updateHistoryButtons() {
  $('#undo').disabled = undoStack.length === 0;
  $('#redo').disabled = redoStack.length === 0;
}

function beginEdit() {
  if (editingSnapshot) return;
  pushUndo();
  editingSnapshot = true;
}

function endEdit() {
  editingSnapshot = false;
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify(project));
  project = JSON.parse(undoStack.pop());
  editingSnapshot = false;
  selectedSceneId = project.scenes[0].id;
  selectedLayerId = null;
  refreshAll();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify(project));
  project = JSON.parse(redoStack.pop());
  editingSnapshot = false;
  selectedSceneId = project.scenes[0].id;
  selectedLayerId = null;
  refreshAll();
}

function setStatus(message, type = '') {
  const element = $('#validation-message');
  element.textContent = message;
  element.className = type;
}

function saveProject() {
  clearTimeout(saveTimer);
  $('#save-state').textContent = 'Saving locally…';
  saveTimer = setTimeout(() => {
    try {
      const json = JSON.stringify(project);
      localStorage.setItem(STORAGE_KEY, json);
      lastSavedJSON = json;
      $('#save-state').textContent = 'All changes saved locally';
    } catch (error) {
      $('#save-state').textContent = 'Local save unavailable — export a backup';
      setStatus(`Could not save this project locally: ${error.message}`, 'error');
    }
  }, 180);
}

function syncSpec() {
  specInput.value = JSON.stringify(project, null, 2);
}

function fitCanvas() {
  if (!project) return;
  const availableWidth = Math.max(120, stage.clientWidth - 26);
  const availableHeight = Math.max(120, stage.clientHeight - 24);
  const scale = Math.min(availableWidth / project.width, availableHeight / project.height) * zoom;
  canvas.width = project.width;
  canvas.height = project.height;
  canvas.style.width = `${Math.max(1, Math.floor(project.width * scale))}px`;
  canvas.style.height = `${Math.max(1, Math.floor(project.height * scale))}px`;
  drawFrame(currentTime);
  $('#zoom-label').textContent = `${Math.round(zoom * 100)}%`;
}

function easeOut(value) {
  return 1 - Math.pow(1 - value, 3);
}

function layerMotion(layer, seconds, width, height) {
  const intensity = layer.motionIntensity || 0;
  if (layer.motion === 'float') return { x: 0, y: Math.sin(seconds * 2.2 + layer.x * .01) * intensity, rotation: 0, scale: 1 };
  if (layer.motion === 'breathe') {
    const pulse = Math.sin(seconds * 2.5 + layer.y * .008) * intensity / 100;
    return { x: 0, y: 0, rotation: 0, scale: 1 + pulse };
  }
  if (layer.motion === 'orbit') {
    const phase = seconds * 1.25 + layer.x * .01;
    return { x: Math.cos(phase) * intensity, y: Math.sin(phase) * intensity * .7, rotation: 0, scale: 1 };
  }
  if (layer.motion === 'spin') return { x: 0, y: 0, rotation: seconds * intensity * 12, scale: 1 };
  return { x: 0, y: 0, rotation: 0, scale: 1 };
}

function paintLayer(target, layer, localTime, sceneDuration, width, height) {
  if (layer.visible === false) return;
  const enterDuration = Math.min(layer.enterDuration || .55, sceneDuration);
  const rawProgress = layer.enter === 'none' ? 1 : clamp(localTime / enterDuration, 0, 1);
  const eased = easeOut(rawProgress);
  let alpha = (layer.opacity === undefined ? 100 : layer.opacity) / 100;
  let x = layer.x;
  let y = layer.y;
  let scale = 1;
  let blur = 0;
  switch (layer.enter) {
    case 'fade': alpha *= eased; break;
    case 'rise': alpha *= eased; y += (1 - eased) * height * .065; break;
    case 'slide-left': alpha *= eased; x += (1 - eased) * width * .09; break;
    case 'slide-right': alpha *= eased; x -= (1 - eased) * width * .09; break;
    case 'scale': alpha *= eased; scale = .72 + .28 * eased; break;
    case 'grow': alpha *= eased; scale = .28 + .72 * eased; break;
    case 'pop': alpha *= eased; scale = .6 + .4 * (eased + Math.sin(rawProgress * Math.PI) * .15); break;
    case 'blur': alpha *= eased; blur = (1 - eased) * 12; break;
  }

  const motion = layerMotion(layer, localTime, width, height);
  x += motion.x;
  y += motion.y;
  scale *= motion.scale;
  target.save();
  target.globalAlpha = clamp(alpha, 0, 1);
  target.translate(x, y);
  target.rotate(((layer.rotation || 0) + motion.rotation) * Math.PI / 180);
  target.scale(scale, scale);
  if (blur) target.filter = `blur(${blur}px)`;
  target.fillStyle = layer.color;

  if (layer.type === 'text') {
    target.font = `${layer.weight || 500} ${layer.fontSize}px ${layer.fontFamily || 'Arial, sans-serif'}`;
    target.textAlign = layer.align || 'center';
    target.textBaseline = 'middle';
    target.shadowColor = layer.shadow ? layer.color : 'transparent';
    target.shadowBlur = layer.shadow ? Math.min(layer.fontSize * .28, 35) : 0;
    target.fillText(layer.text, 0, 0, layer.maxWidth || width * .9);
  } else if (layer.type === 'rect') {
    const reveal = layer.enter === 'grow' ? eased : 1;
    const rectWidth = layer.width * reveal;
    const radius = clamp(layer.radius || 0, 0, Math.min(rectWidth, layer.height) / 2);
    target.beginPath();
    target.roundRect(-rectWidth / 2, -layer.height / 2, rectWidth, layer.height, radius);
    target.fill();
  } else {
    const reveal = layer.enter === 'grow' ? eased : 1;
    target.beginPath();
    target.arc(0, 0, layer.radius * reveal, 0, Math.PI * 2);
    target.fill();
  }
  target.restore();
}

function paintScene(target, scene, seconds) {
  target.fillStyle = scene.background;
  target.fillRect(0, 0, project.width, project.height);
  const localTime = seconds - scene.start;
  scene.layers.forEach(layer => paintLayer(target, layer, localTime, scene.duration, project.width, project.height));
}

function drawFrame(seconds) {
  if (!project) return;
  ctx.clearRect(0, 0, project.width, project.height);
  const scenes = project.scenes;
  const active = scenes.map((scene, index) => ({ scene, index })).filter(({ scene, index }) => {
    const inScene = seconds >= scene.start && seconds < scene.start + scene.duration;
    const next = scenes[index + 1];
    const inOutgoingTransition = next && next.transition !== 'cut' && next.transitionDuration > 0 &&
      seconds >= next.start && seconds < next.start + next.transitionDuration;
    return inScene || inOutgoingTransition;
  });
  active.forEach(({ scene, index }) => {
    const transition = scene.transition || 'cut';
    const transitionDuration = scene.transitionDuration || .45;
    let alpha = 1;
    if (index > 0 && transition !== 'cut' && transitionDuration > 0 && seconds < scene.start + transitionDuration) {
      alpha = clamp((seconds - scene.start) / transitionDuration, 0, 1);
    }
    if (index < scenes.length - 1) {
      const next = scenes[index + 1];
      const nextTransition = next.transition || 'cut';
      const nextDuration = next.transitionDuration || .45;
      if (nextTransition !== 'cut' && nextDuration > 0 && seconds >= next.start && seconds < next.start + nextDuration) {
        if (nextTransition !== 'wipe') alpha *= 1 - clamp((seconds - next.start) / nextDuration, 0, 1);
      }
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    if (transition === 'wipe' && index > 0) {
      const progress = clamp((seconds - scene.start) / transitionDuration, 0, 1);
      ctx.beginPath();
      ctx.rect(0, 0, project.width * progress, project.height);
      ctx.clip();
    }
    paintScene(ctx, scene, seconds);
    ctx.restore();
  });
  if (!active.length) {
    const firstFuture = scenes.find(scene => seconds < scene.start);
    const backgroundScene = firstFuture || scenes[scenes.length - 1];
    ctx.fillStyle = backgroundScene.background;
    ctx.fillRect(0, 0, project.width, project.height);
  }
}

function updatePlaybackUI() {
  $('#current-time').textContent = formatTime(currentTime);
  $('#total-time').textContent = formatTime(project.duration);
  $('#playhead').max = project.duration;
  $('#playhead').value = clamp(currentTime, 0, project.duration);
  $('#timeline-duration').textContent = `${project.duration.toFixed(1)}s`;
}

function stopPlayback() {
  isPlaying = false;
  cancelAnimationFrame(animationFrame);
  $('#play-icon').textContent = '▶';
  $('#play-label').textContent = 'Preview';
}

function framePlayback(now) {
  if (!isPlaying) return;
  currentTime = Math.min(project.duration, playOffset + (now - playStartedAt) / 1000);
  drawFrame(currentTime);
  updatePlaybackUI();
  if (currentTime >= project.duration) {
    stopPlayback();
    return;
  }
  animationFrame = requestAnimationFrame(framePlayback);
}

function startPlayback() {
  if (currentTime >= project.duration) currentTime = 0;
  isPlaying = true;
  playOffset = currentTime;
  playStartedAt = performance.now();
  $('#play-icon').textContent = 'Ⅱ';
  $('#play-label').textContent = 'Pause';
  animationFrame = requestAnimationFrame(framePlayback);
}

function layerLabel(layer) {
  if (layer.type === 'text') return layer.text || 'Text';
  return layer.name || (layer.type === 'rect' ? 'Rectangle' : 'Circle');
}

function renderLayerList() {
  const scene = activeScene();
  const list = $('#layer-list');
  list.replaceChildren();
  $('#layer-count').textContent = scene ? scene.layers.length : '0';
  $('#empty-layers').hidden = !!(scene && scene.layers.length);
  if (!scene) return;
  [...scene.layers].reverse().forEach(layer => {
    const row = document.createElement('div');
    row.className = `layer-row${layer.id === selectedLayerId ? ' selected' : ''}`;
    row.dataset.layerId = layer.id;
    const kind = layer.type === 'text' ? 'T' : layer.type === 'rect' ? '▰' : '◯';
    row.innerHTML = `<span class="layer-kind">${kind}</span><span class="layer-name"></span><button class="layer-visibility" title="${layer.visible === false ? 'Show layer' : 'Layer visible'}">${layer.visible === false ? '○' : '◉'}</button>`;
    row.querySelector('.layer-name').textContent = layerLabel(layer);
    row.addEventListener('click', event => {
      if (event.target.closest('.layer-visibility')) {
        pushUndo();
        layer.visible = layer.visible === false;
        saveAndRender();
        return;
      }
      selectedLayerId = layer.id;
      renderLayerList();
      renderInspector();
      drawFrame(currentTime);
    });
    list.append(row);
  });
}

function makeLabel(label, key, value, type = 'number', options = {}) {
  const wrapper = document.createElement('label');
  wrapper.className = 'inspector-label';
  const title = document.createElement('span');
  title.textContent = label;
  let input;
  if (type === 'select') {
    input = document.createElement('select');
    input.className = 'inspector-input';
    options.values.forEach(([optionValue, text]) => {
      const option = document.createElement('option');
      option.value = optionValue;
      option.textContent = text;
      input.append(option);
    });
  } else {
    input = document.createElement('input');
    input.className = 'inspector-input';
    input.type = type;
    if (type === 'number' || type === 'range') {
      if (options.min !== undefined) input.min = options.min;
      if (options.max !== undefined) input.max = options.max;
      if (options.step !== undefined) input.step = options.step;
    }
  }
  input.dataset.property = key;
  input.value = value === undefined ? '' : value;
  if (options.placeholder) input.placeholder = options.placeholder;
  input.addEventListener('focus', beginEdit);
  input.addEventListener('input', () => {
    const layer = activeLayer();
    if (!layer) return;
    let next = input.value;
    if (type === 'number' || type === 'range') next = Number(next);
    layer[key] = next;
    if (key === 'text') updateLayerName(layer);
    renderLayerList();
    drawFrame(currentTime);
    saveProject();
    syncSpec();
  });
  input.addEventListener('change', endEdit);
  input.addEventListener('blur', endEdit);
  wrapper.append(title, input);
  return wrapper;
}

function updateLayerName(layer) {
  const row = $(`.layer-row[data-layer-id="${CSS.escape(layer.id)}"] .layer-name`);
  if (row) row.textContent = layerLabel(layer);
}

function renderInspector() {
  const scene = activeScene();
  const fields = $('#inspector-fields');
  fields.replaceChildren();
  if (!scene) return;
  const layer = activeLayer();
  const title = document.createElement('div');
  title.className = 'inspector-section-title';
  title.textContent = layer ? 'LAYER PROPERTIES' : 'SCENE SETTINGS';
  fields.append(title);
  if (!layer) {
    const grid = document.createElement('div');
    grid.className = 'field-grid';
    grid.append(
      makeSceneField('Scene name', 'title', scene.title, 'text'),
      makeSceneField('Background', 'background', scene.background, 'color'),
      makeSceneField('Start · sec', 'start', scene.start, 'number', { min: 0, max: project.duration, step: .1 }),
      makeSceneField('Length · sec', 'duration', scene.duration, 'number', { min: .3, max: project.duration, step: .1 }),
      makeSceneField('Transition', 'transition', scene.transition || 'cut', 'select', { values: [['cut', 'Cut'], ['fade', 'Crossfade'], ['wipe', 'Wipe']] }),
      makeSceneField('Transition · sec', 'transitionDuration', scene.transitionDuration || .45, 'number', { min: 0, max: 2, step: .05 })
    );
    fields.append(grid);
    return;
  }
  const common = document.createElement('div');
  common.className = 'field-grid';
  if (layer.type === 'text') common.append(makeLabel('Copy', 'text', layer.text, 'text'), makeLabel('Size', 'fontSize', layer.fontSize, 'number', { min: 8, max: 240, step: 1 }));
  common.append(
    makeLabel('X position', 'x', layer.x, 'number', { min: 0, max: project.width, step: 1 }),
    makeLabel('Y position', 'y', layer.y, 'number', { min: 0, max: project.height, step: 1 }),
    makeLabel('Color', 'color', layer.color, 'color'),
    makeLabel('Opacity %', 'opacity', layer.opacity === undefined ? 100 : layer.opacity, 'number', { min: 0, max: 100, step: 1 }),
    makeLabel('Rotation °', 'rotation', layer.rotation || 0, 'number', { min: -360, max: 360, step: 1 })
  );
  if (layer.type === 'rect') common.append(
    makeLabel('Width', 'width', layer.width, 'number', { min: 1, max: 1920, step: 1 }),
    makeLabel('Height', 'height', layer.height, 'number', { min: 1, max: 1920, step: 1 }),
    makeLabel('Corner radius', 'radius', layer.radius || 0, 'number', { min: 0, max: 400, step: 1 })
  );
  if (layer.type === 'circle') common.append(makeLabel('Radius', 'radius', layer.radius, 'number', { min: 1, max: 960, step: 1 }));
  if (layer.type === 'text') common.append(
    makeLabel('Alignment', 'align', layer.align || 'center', 'select', { values: [['left', 'Left'], ['center', 'Center'], ['right', 'Right']] }),
    makeLabel('Weight', 'weight', layer.weight || 600, 'select', { values: [[400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold']] })
  );
  fields.append(common);
  const motionTitle = document.createElement('div');
  motionTitle.className = 'inspector-section-title';
  motionTitle.textContent = 'MOTION & ENTRANCE';
  fields.append(motionTitle);
  const motionGrid = document.createElement('div');
  motionGrid.className = 'field-grid';
  motionGrid.append(
    makeLabel('Entrance', 'enter', layer.enter || 'none', 'select', { values: [['none', 'None'], ['fade', 'Fade'], ['rise', 'Rise'], ['slide-left', 'Slide left'], ['slide-right', 'Slide right'], ['scale', 'Scale'], ['grow', 'Grow'], ['pop', 'Pop'], ['blur', 'Soft blur']] }),
    makeLabel('Enter time · sec', 'enterDuration', layer.enterDuration || .55, 'number', { min: .05, max: 10, step: .05 }),
    makeLabel('Loop motion', 'motion', layer.motion || 'none', 'select', { values: [['none', 'None'], ['float', 'Float'], ['breathe', 'Breathe'], ['orbit', 'Orbit'], ['spin', 'Spin']] }),
    makeLabel('Motion amount', 'motionIntensity', layer.motionIntensity || 0, 'range', { min: 0, max: 60, step: 1 })
  );
  fields.append(motionGrid);
  const actions = document.createElement('div');
  actions.className = 'layer-actions';
  [['↑ Move up', () => moveLayer(1)], ['↓ Move down', () => moveLayer(-1)], ['Duplicate', duplicateLayer], ['Delete', deleteLayer, true]].forEach(([text, action, danger]) => {
    const button = document.createElement('button');
    button.textContent = text;
    if (danger) button.classList.add('danger');
    button.addEventListener('click', action);
    actions.append(button);
  });
  fields.append(actions);
}

function makeSceneField(label, key, value, type = 'number', options = {}) {
  const wrapper = document.createElement('label');
  wrapper.className = 'inspector-label';
  const caption = document.createElement('span');
  caption.textContent = label;
  let input;
  if (type === 'select') {
    input = document.createElement('select');
    input.className = 'inspector-input';
    options.values.forEach(([val, text]) => {
      const option = document.createElement('option');
      option.value = val;
      option.textContent = text;
      input.append(option);
    });
  } else {
    input = document.createElement('input');
    input.className = 'inspector-input';
    input.type = type;
    if (options.min !== undefined) input.min = options.min;
    if (options.max !== undefined) input.max = options.max;
    if (options.step !== undefined) input.step = options.step;
  }
  input.value = value;
  input.addEventListener('focus', beginEdit);
  input.addEventListener('input', () => {
    const scene = activeScene();
    if (!scene) return;
    scene[key] = type === 'number' ? Number(input.value) : input.value;
    if (key === 'title' || key === 'background') renderSceneStrip();
    if (key === 'start') currentTime = scene.start;
    saveAndRender();
  });
  input.addEventListener('change', endEdit);
  input.addEventListener('blur', endEdit);
  wrapper.append(caption, input);
  return wrapper;
}

function renderSceneStrip() {
  const strip = $('#scene-strip');
  strip.replaceChildren();
  project.scenes.forEach((scene, index) => {
    const card = document.createElement('div');
    card.className = `scene-card${scene.id === selectedSceneId ? ' selected' : ''}`;
    card.style.backgroundColor = scene.background;
    card.innerHTML = `<div class="scene-card-top"><span>SCENE ${String(index + 1).padStart(2, '0')}</span><button title="Remove scene" aria-label="Remove scene">×</button></div><div class="scene-card-title"></div><div class="scene-card-bottom"><span></span><span>${scene.layers.length} LAYERS</span></div>`;
    card.querySelector('.scene-card-title').textContent = scene.title;
    card.querySelector('.scene-card-bottom span').textContent = `${scene.start.toFixed(1)}s — ${(scene.start + scene.duration).toFixed(1)}s`;
    card.addEventListener('click', event => {
      if (event.target.closest('button')) {
        deleteScene(scene.id);
        return;
      }
      selectedSceneId = scene.id;
      selectedLayerId = null;
      currentTime = scene.start;
      renderLayerList();
      renderInspector();
      renderSceneStrip();
      updatePlaybackUI();
      drawFrame(currentTime);
      $('#scene-counter').textContent = `SCENE ${String(index + 1).padStart(2, '0')} / ${String(project.scenes.length).padStart(2, '0')}`;
    });
    strip.append(card);
  });
  const index = Math.max(0, project.scenes.findIndex(scene => scene.id === selectedSceneId));
  $('#scene-counter').textContent = `SCENE ${String(index + 1).padStart(2, '0')} / ${String(project.scenes.length).padStart(2, '0')}`;
}

function renderProjectSettings() {
  $('#setting-title').value = project.title;
  $('#setting-width').value = project.width;
  $('#setting-height').value = project.height;
  $('#setting-duration').value = project.duration;
  $('#setting-fps').value = project.fps;
  $('#project-title').textContent = project.title || 'Untitled Project';
  $('#stage-size').textContent = `${project.width} × ${project.height}`;
  $('#fps-badge').textContent = `${project.fps} FPS`;
}

function refreshAll() {
  selectedSceneId = project.scenes.some(scene => scene.id === selectedSceneId) ? selectedSceneId : project.scenes[0].id;
  if (!activeScene().layers.some(layer => layer.id === selectedLayerId)) selectedLayerId = null;
  renderProjectSettings();
  renderSceneStrip();
  renderLayerList();
  renderInspector();
  syncSpec();
  updatePlaybackUI();
  fitCanvas();
  updateHistoryButtons();
  saveProject();
}

function saveAndRender() {
  renderProjectSettings();
  renderSceneStrip();
  renderLayerList();
  renderInspector();
  syncSpec();
  updatePlaybackUI();
  drawFrame(currentTime);
  saveProject();
}

function addLayer(type) {
  const scene = activeScene();
  if (!scene || scene.layers.length >= 40) {
    setStatus('This scene has reached the 40-layer limit.', 'error');
    return;
  }
  pushUndo();
  const centerX = Math.round(project.width / 2);
  const centerY = Math.round(project.height / 2);
  let layer;
  if (type === 'text') layer = { id: createId('text'), type, name: 'New text', text: 'Your headline', x: centerX, y: centerY, fontSize: 58, weight: 700, color: '#ffffff', align: 'center', opacity: 100, rotation: 0, enter: 'rise', enterDuration: .55, motion: 'none', motionIntensity: 0, maxWidth: Math.round(project.width * .88) };
  else if (type === 'rect') layer = { id: createId('shape'), type, name: 'Rectangle', x: centerX, y: centerY, width: 230, height: 120, radius: 18, color: '#8065c9', opacity: 85, rotation: 0, enter: 'scale', enterDuration: .55, motion: 'none', motionIntensity: 0 };
  else layer = { id: createId('circle'), type, name: 'Circle', x: centerX, y: centerY, radius: 70, color: '#b49aff', opacity: 90, rotation: 0, enter: 'pop', enterDuration: .5, motion: 'breathe', motionIntensity: 4 };
  scene.layers.push(layer);
  selectedLayerId = layer.id;
  setStatus(`${type[0].toUpperCase()}${type.slice(1)} layer added.`, 'success');
  saveAndRender();
}

function duplicateLayer() {
  const scene = activeScene();
  const layer = activeLayer();
  if (!scene || !layer) return;
  pushUndo();
  const copy = clone(layer);
  copy.id = createId(layer.type);
  copy.name = `${layer.name || layerLabel(layer)} copy`;
  copy.x = clamp(copy.x + 26, 0, project.width);
  copy.y = clamp(copy.y + 26, 0, project.height);
  scene.layers.push(copy);
  selectedLayerId = copy.id;
  saveAndRender();
}

function deleteLayer() {
  const scene = activeScene();
  if (!scene || !activeLayer()) return;
  pushUndo();
  scene.layers = scene.layers.filter(layer => layer.id !== selectedLayerId);
  selectedLayerId = null;
  saveAndRender();
}

function moveLayer(direction) {
  const scene = activeScene();
  const index = scene ? scene.layers.findIndex(layer => layer.id === selectedLayerId) : -1;
  const next = index + direction;
  if (!scene || index < 0 || next < 0 || next >= scene.layers.length) return;
  pushUndo();
  [scene.layers[index], scene.layers[next]] = [scene.layers[next], scene.layers[index]];
  saveAndRender();
}

function addScene() {
  if (project.scenes.length >= 20) {
    setStatus('This project has reached the 20-scene limit.', 'error');
    return;
  }
  pushUndo();
  const previous = project.scenes[project.scenes.length - 1];
  const start = previous.start + previous.duration;
  if (start + 2 > 30) {
    setStatus('There is no room for another 2-second scene. Increase duration or shorten existing scenes.', 'error');
    undoStack.pop();
    updateHistoryButtons();
    return;
  }
  project.duration = Math.max(project.duration, start + 2);
  const scene = { id: createId('scene'), title: `Scene ${project.scenes.length + 1}`, start, duration: 2, background: '#1b1924', transition: 'fade', transitionDuration: .4, layers: [] };
  project.scenes.push(scene);
  selectedSceneId = scene.id;
  selectedLayerId = null;
  currentTime = start;
  saveAndRender();
  setStatus('New scene created. Add text or shapes to build it.', 'success');
}

function duplicateScene() {
  if (project.scenes.length >= 20) {
    setStatus('This project has reached the 20-scene limit.', 'error');
    return;
  }
  const source = activeScene();
  const start = source.start + source.duration;
  if (start + source.duration > 30) {
    setStatus('There is no room to duplicate this scene within the 30-second limit.', 'error');
    return;
  }
  pushUndo();
  const copy = clone(source);
  copy.id = createId('scene');
  copy.title = `${source.title} copy`;
  copy.start = start;
  copy.layers.forEach(layer => { layer.id = createId(layer.type); });
  project.scenes.splice(project.scenes.indexOf(source) + 1, 0, copy);
  project.duration = Math.max(project.duration, copy.start + copy.duration);
  selectedSceneId = copy.id;
  selectedLayerId = null;
  currentTime = copy.start;
  saveAndRender();
}

function deleteScene(id) {
  if (project.scenes.length <= 1) {
    setStatus('A project must keep at least one scene.', 'error');
    return;
  }
  pushUndo();
  project.scenes = project.scenes.filter(scene => scene.id !== id);
  const maxEnd = Math.max(...project.scenes.map(scene => scene.start + scene.duration));
  project.duration = Math.max(1, maxEnd);
  if (selectedSceneId === id) selectedSceneId = project.scenes[Math.min(project.scenes.length - 1, 0)].id;
  selectedLayerId = null;
  currentTime = activeScene().start;
  saveAndRender();
}

function applySpec(raw) {
  try {
    if (raw.length > MAX_PROJECT_BYTES) throw new Error('Project JSON is too large (maximum 300 KB).');
    const parsed = validateProject(JSON.parse(raw));
    pushUndo();
    project = parsed;
    selectedSceneId = parsed.scenes[0].id;
    selectedLayerId = null;
    currentTime = 0;
    refreshAll();
    setStatus(`“${project.title}” loaded · ${project.scenes.length} scenes · ready to edit.`, 'success');
    return true;
  } catch (error) {
    setStatus(error instanceof SyntaxError ? `Invalid JSON: ${error.message}` : error.message, 'error');
    return false;
  }
}

function buildPrompt() {
  const idea = $('#idea').value.trim();
  if (!idea) {
    $('#idea').focus();
    $('#idea').setCustomValidity('Describe the video you want to make.');
    $('#idea').reportValidity();
    return;
  }
  $('#idea').setCustomValidity('');
  const transcript = $('#transcript').value.trim();
  const [width, height] = FORMAT_SIZES[$('#format').value];
  const duration = Number($('#duration').value);
  const style = $('#style').value;
  const audience = $('#audience').value;
  const sceneCount = duration <= 10 ? 3 : duration <= 15 ? 4 : 5;
  const shortBrief = idea.length > 1300 ? `${idea.slice(0, 1297)}...` : idea;
  const safeTranscript = transcript.length > 2500 ? `${transcript.slice(0, 2497)}...` : transcript;
  const midpoint = Math.round(width / 2);
  const centerY = Math.round(height / 2);
  const prompt = `You are a senior motion-design director, visual storyteller, and Remotion-style animation planner. Design a polished, story-led motion-graphics video and return one valid JSON object that Motion Studio V2 can edit and render. Treat the brief as creative direction, not as permission to add unsupported code.\n\nCREATIVE BRIEF\nCore idea: ${shortBrief}\n${safeTranscript ? `Narration / required lines (preserve the meaning and wording):\n${safeTranscript}` : 'Narration: Create concise original on-screen copy that supports the idea.'}\nArt direction: ${style}\nAudience / placement: ${audience}\nFrame: ${width} × ${height} (${width === height ? '1:1 square' : width > height ? '16:9 landscape' : '9:16 portrait'})\nTotal runtime: exactly ${duration} seconds\n\nCREATIVE QUALITY BAR\n- Build a clear mini-story: immediate visual hook, meaningful development, and satisfying payoff. Give every scene one primary idea; make scene-to-scene progression feel intentional rather than like a stack of unrelated title cards.\n- Choose one coherent visual metaphor and repeat a small set of graphic motifs. Establish a restrained palette (2–4 colors plus neutrals), clear hierarchy, and consistent typography. Create contrast and deliberate negative space.\n- Use concise, readable on-screen copy. Preserve transcript meaning; break long lines into separate layers instead of squeezing them into tiny type. Keep essential text inside a centered 80% safe region and away from the top/bottom 8%.\n- Compose each scene for the exact ${width} × ${height} frame. Position layers in canvas pixels. Use considered scale, alignment, spacing, and balance; do not put every element at the same center coordinate.\n- Make movement feel designed: stagger entrances in reading order, mix restrained fade/rise/slide/pop/scale entrances, use ease-out timing, and reserve looping float/breathe/orbit/spin motion for a few supporting elements. Avoid excessive motion, random jitter, simultaneous entrances, or permanent spins on copy.\n- Use transitions purposefully; prefer a clean cut for a rhythmic beat and a short crossfade or wipe for a deliberate emotional/visual bridge. Keep overlaps and total runtime correct.\n- Add depth with layered shapes, thoughtful opacity, selective rounded geometry, and small accent details. Keep it self-contained: no external images, audio, video, fonts, URLs, scripts, JSX, JavaScript, or executable code.\n\nSTRICT V2 OUTPUT CONTRACT\nReturn JSON only: no Markdown fences, explanation, comments, trailing commas, or extra top-level keys. JSON root schema:\n{\n  "version": 2,\n  "title": "Short project title",\n  "width": ${width},\n  "height": ${height},\n  "duration": ${duration},\n  "fps": 30,\n  "scenes": [\n    {\n      "id": "unique-scene-id",\n      "title": "Short scene label",\n      "start": 0,\n      "duration": 3.5,\n      "background": "#171323",\n      "transition": "cut",\n      "transitionDuration": 0.4,\n      "layers": [\n        {"id":"unique-layer-id","type":"text","name":"Headline","text":"Short copy","x":${midpoint},"y":${centerY},"fontSize":64,"weight":700,"color":"#ffffff","align":"center","opacity":100,"rotation":0,"maxWidth":${Math.round(width * .86)},"enter":"rise","enterDuration":0.55,"motion":"none","motionIntensity":0}\n      ]\n    }\n  ]\n}\n\nALLOWED SCHEMA VALUES AND LIMITS\n- Produce exactly ${sceneCount} scenes, in timeline order, with meaningful titles. Scene start + duration must not exceed ${duration}; first scene starts at 0. Prefer natural scene timing and brief overlaps only when needed for a transition.\n- Scene background: any valid CSS color. transition: "cut", "fade", or "wipe". transitionDuration: 0–2 seconds (use about 0.3–0.6 for fades/wipes; cut needs 0).\n- Layers support only these types and properties:\n  • text: id, type, optional name, text, x, y, fontSize (8–240), weight (100–900), color, align ("left"|"center"|"right"), opacity (0–100), rotation (-360–360), maxWidth, enter, enterDuration, motion, motionIntensity.\n  • rect: id, type, optional name, x, y, width, height, optional radius, color, opacity, rotation, enter, enterDuration, motion, motionIntensity.\n  • circle: id, type, optional name, x, y, radius, color, opacity, rotation, enter, enterDuration, motion, motionIntensity.\n- Entrance choices: "none", "fade", "rise", "slide-left", "slide-right", "scale", "grow", "pop", "blur". Keep enterDuration 0.25–0.9s for most layers.\n- Loop motion choices: "none", "float", "breathe", "orbit", "spin". motionIntensity is 0–60; use subtle values (typically 2–14, orbit 8–28). Default motion to "none" for most text.\n- Give every id a unique short string. Keep to 4–9 useful layers per scene. Every visible layer requires a valid color and numeric x/y. Use only supported properties and never include hidden scripts/code.\n\nBefore returning, mentally validate strict JSON syntax, unique ids, valid colors, numeric values, allowed enum strings, sensible layer bounds, all scene end times, and the total duration. The output must be directly pasteable into Motion Studio V2's JSON editor.`;
  $('#prompt-output').value = prompt;
  $('#prompt-result').hidden = false;
  $('#prompt-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function safeFilename(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'motion-studio-project';
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function exportProject() {
  downloadBlob(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }), `${safeFilename(project.title)}.json`);
  setStatus('Project JSON exported.', 'success');
}

function renderVideo() {
  if (!project) return;
  if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
    setStatus('WebM export needs a current Chrome or Edge browser with MediaRecorder support.', 'error');
    return;
  }
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
  if (!mimeType) {
    setStatus('This browser does not support WebM video recording.', 'error');
    return;
  }
  stopPlayback();
  currentTime = 0;
  drawFrame(currentTime);
  updatePlaybackUI();
  const stream = canvas.captureStream(project.fps);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType });
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    setStatus(`Could not start video rendering: ${error.message}`, 'error');
    return;
  }
  const chunks = [];
  const button = $('#render-video');
  const progress = $('.render-progress');
  const progressBar = progress.querySelector('span');
  let started;
  button.disabled = true;
  button.textContent = 'Rendering…';
  progress.hidden = false;
  progressBar.style.width = '0%';
  setStatus('Rendering on this device. Keep the tab open.');
  recorder.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
  recorder.addEventListener('error', event => {
    stream.getTracks().forEach(track => track.stop());
    button.disabled = false;
    button.innerHTML = 'Render WebM <span>↗</span>';
    progress.hidden = true;
    setStatus(`Video render failed: ${event.error ? event.error.message : 'recording error'}`, 'error');
  }, { once: true });
  recorder.addEventListener('stop', () => {
    stream.getTracks().forEach(track => track.stop());
    button.disabled = false;
    button.innerHTML = 'Render WebM <span>↗</span>';
    progress.hidden = true;
    currentTime = project.duration;
    drawFrame(currentTime);
    updatePlaybackUI();
    if (!chunks.length) {
      setStatus('The browser returned an empty recording. Try again with a shorter animation.', 'error');
      return;
    }
    const blob = new Blob(chunks, { type: mimeType });
    downloadBlob(blob, `${safeFilename(project.title)}.webm`);
    setStatus(`WebM exported · ${(blob.size / 1048576).toFixed(1)} MB`, 'success');
  }, { once: true });
  recorder.start(250);
  started = performance.now();
  const tick = now => {
    const elapsed = (now - started) / 1000;
    currentTime = Math.min(project.duration, elapsed);
    drawFrame(currentTime);
    updatePlaybackUI();
    progressBar.style.width = `${Math.min(100, elapsed / project.duration * 100)}%`;
    if (elapsed >= project.duration) recorder.stop();
    else animationFrame = requestAnimationFrame(tick);
  };
  animationFrame = requestAnimationFrame(tick);
}

function getLayerBounds(layer) {
  if (layer.type === 'circle') return { left: layer.x - layer.radius, top: layer.y - layer.radius, right: layer.x + layer.radius, bottom: layer.y + layer.radius };
  if (layer.type === 'rect') return { left: layer.x - layer.width / 2, top: layer.y - layer.height / 2, right: layer.x + layer.width / 2, bottom: layer.y + layer.height / 2 };
  const width = Math.min(layer.maxWidth || project.width * .9, (layer.text || '').length * layer.fontSize * .62);
  return { left: layer.x - width / 2, top: layer.y - layer.fontSize * .7, right: layer.x + width / 2, bottom: layer.y + layer.fontSize * .7 };
}

function hitTest(x, y, scene) {
  for (let index = scene.layers.length - 1; index >= 0; index--) {
    const layer = scene.layers[index];
    if (layer.visible === false) continue;
    const bounds = getLayerBounds(layer);
    if (x >= bounds.left - 10 && x <= bounds.right + 10 && y >= bounds.top - 10 && y <= bounds.bottom + 10) return layer;
  }
  return null;
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
}

canvas.addEventListener('pointerdown', event => {
  if (isPlaying) return;
  const point = canvasPoint(event);
  const scene = project.scenes.find(item => currentTime >= item.start && currentTime < item.start + item.duration) || activeScene();
  selectedSceneId = scene.id;
  renderSceneStrip();
  const layer = hitTest(point.x, point.y, scene);
  if (!layer) {
    selectedLayerId = null;
    renderLayerList();
    renderInspector();
    return;
  }
  selectedLayerId = layer.id;
  beginEdit();
  dragState = { layer, offsetX: layer.x - point.x, offsetY: layer.y - point.y };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('dragging');
  renderLayerList();
  renderInspector();
});

canvas.addEventListener('pointermove', event => {
  if (!dragState) return;
  const point = canvasPoint(event);
  dragState.layer.x = Math.round(clamp(point.x + dragState.offsetX, 0, project.width));
  dragState.layer.y = Math.round(clamp(point.y + dragState.offsetY, 0, project.height));
  drawFrame(currentTime);
  const x = $('[data-property="x"]');
  const y = $('[data-property="y"]');
  if (x) x.value = dragState.layer.x;
  if (y) y.value = dragState.layer.y;
  syncSpec();
  saveProject();
});

function finishDrag() {
  if (!dragState) return;
  dragState = null;
  canvas.classList.remove('dragging');
  endEdit();
  renderLayerList();
  renderInspector();
  syncSpec();
}
canvas.addEventListener('pointerup', finishDrag);
canvas.addEventListener('pointercancel', finishDrag);

$('#idea').addEventListener('input', event => {
  $('#idea-count').textContent = `${event.target.value.length} / 1600`;
  event.target.setCustomValidity('');
});
$('#generate-prompt').addEventListener('click', buildPrompt);
$('#copy-prompt').addEventListener('click', async () => {
  const text = $('#prompt-output').value;
  try {
    await navigator.clipboard.writeText(text);
    $('#copy-prompt').textContent = 'Copied ✓';
    setTimeout(() => { $('#copy-prompt').textContent = 'Copy prompt'; }, 1400);
  } catch (error) {
    $('#prompt-output').focus();
    $('#prompt-output').select();
    setStatus('Clipboard access was denied. Prompt is selected — copy with Ctrl+C.', 'error');
  }
});

document.querySelectorAll('[data-add-layer]').forEach(button => button.addEventListener('click', () => addLayer(button.dataset.addLayer)));
$('#add-layer-menu').addEventListener('click', () => $('.add-layer-options button').focus());
$('#add-scene').addEventListener('click', addScene);
$('#duplicate-scene').addEventListener('click', duplicateScene);
$('#load-spec').addEventListener('click', () => applySpec(specInput.value));
$('#restore-example').addEventListener('click', () => {
  specInput.value = JSON.stringify(EXAMPLE_PROJECT, null, 2);
  applySpec(specInput.value);
});
$('#export-project').addEventListener('click', exportProject);
$('#render-video').addEventListener('click', renderVideo);
$('#import-project').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > MAX_PROJECT_BYTES) {
    setStatus('Project file is too large (maximum 300 KB).', 'error');
    return;
  }
  applySpec(await file.text());
});
$('#play-toggle').addEventListener('click', () => isPlaying ? stopPlayback() : startPlayback());
$('#step-play').addEventListener('click', () => isPlaying ? stopPlayback() : startPlayback());
$('#playhead').addEventListener('input', () => {
  stopPlayback();
  currentTime = Number($('#playhead').value);
  const scene = [...project.scenes].reverse().find(item => currentTime >= item.start && currentTime < item.start + item.duration);
  if (scene && scene.id !== selectedSceneId) {
    selectedSceneId = scene.id;
    selectedLayerId = null;
    renderSceneStrip();
    renderLayerList();
    renderInspector();
  }
  drawFrame(currentTime);
  updatePlaybackUI();
});
$('#step-back').addEventListener('click', () => {
  currentTime = Math.max(0, currentTime - 1 / project.fps);
  drawFrame(currentTime);
  updatePlaybackUI();
});
$('#step-forward').addEventListener('click', () => {
  currentTime = Math.min(project.duration, currentTime + 1 / project.fps);
  drawFrame(currentTime);
  updatePlaybackUI();
});
$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);
$('#zoom-in').addEventListener('click', () => { zoom = Math.min(1.5, zoom + .1); fitCanvas(); });
$('#zoom-out').addEventListener('click', () => { zoom = Math.max(.5, zoom - .1); fitCanvas(); });

$('#layers-tab').addEventListener('click', () => {
  $('#layers-tab').classList.add('active');
  $('#settings-tab').classList.remove('active');
  $('#layer-view').hidden = false;
  $('#project-view').hidden = true;
});
$('#settings-tab').addEventListener('click', () => {
  $('#settings-tab').classList.add('active');
  $('#layers-tab').classList.remove('active');
  $('#layer-view').hidden = true;
  $('#project-view').hidden = false;
});

function updateProjectSetting(input, key, type) {
  if (type === 'number') {
    input.value = clamp(Number(input.value) || project[key], Number(input.min), Number(input.max));
    project[key] = key === 'duration' ? Math.round(Number(input.value) * 10) / 10 : Number(input.value);
  } else project[key] = input.value;
  if (key === 'duration') {
    const end = Math.max(...project.scenes.map(scene => scene.start + scene.duration));
    project.duration = Math.max(project.duration, end);
    input.value = project.duration;
  }
  refreshAll();
}

[
  ['setting-title', 'title', 'text'],
  ['setting-width', 'width', 'number'],
  ['setting-height', 'height', 'number'],
  ['setting-duration', 'duration', 'number'],
  ['setting-fps', 'fps', 'number']
].forEach(([id, key, type]) => {
  const input = $(`#${id}`);
  input.addEventListener('focus', beginEdit);
  input.addEventListener('change', () => {
    updateProjectSetting(input, key, type);
    endEdit();
  });
});

document.addEventListener('keydown', event => {
  const target = event.target;
  const editingText = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !editingText) {
    event.preventDefault();
    event.shiftKey ? redo() : undo();
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y' && !editingText) {
    event.preventDefault();
    redo();
  } else if (event.code === 'Space' && !editingText) {
    event.preventDefault();
    isPlaying ? stopPlayback() : startPlayback();
  } else if ((event.key === 'Delete' || event.key === 'Backspace') && !editingText && activeLayer()) {
    event.preventDefault();
    deleteLayer();
  } else if (event.key === 'Escape' && isPlaying) stopPlayback();
});

window.addEventListener('beforeunload', () => {
  if (JSON.stringify(project) !== lastSavedJSON) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(project)); } catch (error) { /* storage may be disabled */ }
  }
});

function initialize() {
  let stored;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw && raw.length <= MAX_PROJECT_BYTES) stored = validateProject(JSON.parse(raw));
  } catch (error) {
    stored = null;
  }
  project = stored || clone(EXAMPLE_PROJECT);
  selectedSceneId = project.scenes[0].id;
  selectedLayerId = null;
  lastSavedJSON = localStorage.getItem(STORAGE_KEY) || '';
  refreshAll();
  setStatus(stored ? `Restored “${project.title}” from this browser. You can continue editing.` : 'V2 example loaded · ready to edit.', 'success');
  new ResizeObserver(fitCanvas).observe(stage);
}

initialize();
