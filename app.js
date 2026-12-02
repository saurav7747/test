const FORMAT_SIZES = {
  portrait: { width: 720, height: 1280, label: '9:16' },
  landscape: { width: 1280, height: 720, label: '16:9' },
  square: { width: 900, height: 900, label: '1:1' }
};

const EXAMPLE_SPEC = {
  title: 'Little sparks',
  width: 720,
  height: 1280,
  duration: 6,
  fps: 30,
  scenes: [{
    start: 0,
    duration: 6,
    background: '#171323',
    layers: [
      { type: 'circle', x: 360, y: 430, radius: 146, color: '#362760', enter: 'scale', enterDuration: 1.1 },
      { type: 'circle', x: 360, y: 430, radius: 111, color: '#6544a5', enter: 'scale', enterDuration: 1.4 },
      { type: 'text', text: 'IDEAS', x: 360, y: 400, fontSize: 91, weight: 800, color: '#ffffff', align: 'center', enter: 'rise', enterDuration: 0.8 },
      { type: 'text', text: 'IN MOTION', x: 360, y: 493, fontSize: 35, weight: 700, color: '#d9caff', align: 'center', enter: 'rise', enterDuration: 1.05 },
      { type: 'rect', x: 360, y: 572, width: 225, height: 5, radius: 3, color: '#a58aff', enter: 'grow', enterDuration: 1.2 },
      { type: 'text', text: 'A story begins with a spark.', x: 360, y: 760, fontSize: 30, color: '#d3cede', align: 'center', enter: 'fade', enterDuration: 1.4 },
      { type: 'text', text: 'MAKE SOMETHING MOVE', x: 360, y: 1118, fontSize: 18, weight: 700, color: '#9e91ba', align: 'center', enter: 'fade', enterDuration: 1.8 }
    ]
  }]
};

const canvas = document.querySelector('#preview-canvas');
const context = canvas.getContext('2d');
const specInput = document.querySelector('#spec-input');
const timeline = document.querySelector('#timeline');
const playToggle = document.querySelector('#play-toggle');
const playIcon = document.querySelector('#play-icon');
const validationMessage = document.querySelector('#validation-message');
const exportButton = document.querySelector('#export-video');
const stageEmpty = document.querySelector('#stage-empty');
let currentSpec = null;
let currentTime = 0;
let isPlaying = false;
let playStartedAt = 0;
let playOffset = 0;
let animationFrame = 0;
let resizeObserver;

function setMessage(message, type = '') {
  validationMessage.textContent = message;
  validationMessage.className = `validation-message${type ? ` ${type}` : ''}`;
}

function formatTime(seconds) {
  const wholeSeconds = Math.floor(Math.max(0, seconds));
  const centiseconds = Math.floor((Math.max(0, seconds) % 1) * 100);
  return `${String(Math.floor(wholeSeconds / 60)).padStart(2, '0')}:${String(wholeSeconds % 60).padStart(2, '0')}.${String(centiseconds).padStart(2, '0')}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function validateSpec(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The spec must be a JSON object.');
  if (typeof value.title !== 'string' || !value.title.trim()) throw new Error('Add a title to the animation spec.');
  if (!Number.isInteger(value.width) || value.width < 240 || value.width > 1920) throw new Error('Width must be a whole number between 240 and 1920.');
  if (!Number.isInteger(value.height) || value.height < 240 || value.height > 1920) throw new Error('Height must be a whole number between 240 and 1920.');
  if (!Number.isFinite(value.duration) || value.duration <= 0 || value.duration > 30) throw new Error('Duration must be between 0 and 30 seconds.');
  if (!Number.isInteger(value.fps) || value.fps < 1 || value.fps > 60) throw new Error('FPS must be a whole number between 1 and 60.');
  if (!Array.isArray(value.scenes) || value.scenes.length === 0 || value.scenes.length > 30) throw new Error('Add between 1 and 30 scenes.');

  value.scenes.forEach((scene, sceneIndex) => {
    if (!scene || !Number.isFinite(scene.start) || scene.start < 0 || !Number.isFinite(scene.duration) || scene.duration <= 0) {
      throw new Error(`Scene ${sceneIndex + 1} needs a non-negative start and a positive duration.`);
    }
    if (scene.start + scene.duration > value.duration + 0.01) throw new Error(`Scene ${sceneIndex + 1} extends past the total duration.`);
    if (typeof scene.background !== 'string' || !CSS.supports('color', scene.background)) throw new Error(`Scene ${sceneIndex + 1} has an invalid background color.`);
    if (!Array.isArray(scene.layers) || scene.layers.length > 60) throw new Error(`Scene ${sceneIndex + 1} needs a layers array with no more than 60 items.`);
    scene.layers.forEach((layer, layerIndex) => validateLayer(layer, sceneIndex, layerIndex));
  });
  return value;
}

function validateLayer(layer, sceneIndex, layerIndex) {
  const location = `Scene ${sceneIndex + 1}, layer ${layerIndex + 1}`;
  if (!layer || !['text', 'rect', 'circle'].includes(layer.type)) throw new Error(`${location}: type must be text, rect, or circle.`);
  for (const key of ['x', 'y']) {
    if (!Number.isFinite(layer[key])) throw new Error(`${location}: ${key} must be a number.`);
  }
  if (typeof layer.color !== 'string' || !CSS.supports('color', layer.color)) throw new Error(`${location}: enter a valid CSS color.`);
  if (layer.type === 'text') {
    if (typeof layer.text !== 'string' || layer.text.length > 300) throw new Error(`${location}: text must be a string under 300 characters.`);
    if (!Number.isFinite(layer.fontSize) || layer.fontSize < 8 || layer.fontSize > 240) throw new Error(`${location}: fontSize must be between 8 and 240.`);
  }
  if (layer.type === 'rect') {
    if (!Number.isFinite(layer.width) || layer.width <= 0 || layer.width > 1920 || !Number.isFinite(layer.height) || layer.height <= 0 || layer.height > 1920) {
      throw new Error(`${location}: rectangle width and height must be between 0 and 1920.`);
    }
  }
  if (layer.type === 'circle' && (!Number.isFinite(layer.radius) || layer.radius <= 0 || layer.radius > 960)) {
    throw new Error(`${location}: circle radius must be between 0 and 960.`);
  }
  if (layer.enter !== undefined && !['fade', 'rise', 'slide-left', 'scale', 'grow', 'none'].includes(layer.enter)) {
    throw new Error(`${location}: enter must be fade, rise, slide-left, scale, grow, or none.`);
  }
  if (layer.enterDuration !== undefined && (!Number.isFinite(layer.enterDuration) || layer.enterDuration <= 0 || layer.enterDuration > 10)) {
    throw new Error(`${location}: enterDuration must be between 0 and 10 seconds.`);
  }
}

function drawLayer(layer, sceneTime, sceneDuration, width, height) {
  const enterDuration = Math.min(layer.enterDuration || 0.7, sceneDuration);
  const progress = layer.enter === 'none' ? 1 : clamp(sceneTime / enterDuration, 0, 1);
  const eased = 1 - Math.pow(1 - progress, 3);
  const alpha = layer.enter === 'fade' || layer.enter === 'rise' || layer.enter === 'slide-left' || layer.enter === 'scale'
    ? eased
    : 1;
  let x = layer.x;
  let y = layer.y;
  let scale = 1;
  if (layer.enter === 'rise') y += (1 - eased) * height * 0.045;
  if (layer.enter === 'slide-left') x += (1 - eased) * width * 0.1;
  if (layer.enter === 'scale') scale = 0.72 + eased * 0.28;
  if (layer.type === 'text' && layer.enter === 'grow') scale = 0.65 + eased * 0.35;

  context.save();
  context.globalAlpha = alpha;
  context.translate(x, y);
  context.scale(scale, scale);
  context.fillStyle = layer.color;

  if (layer.type === 'text') {
    context.font = `${layer.weight || 500} ${layer.fontSize}px ${layer.fontFamily || 'Arial, sans-serif'}`;
    context.textAlign = layer.align || 'center';
    context.textBaseline = 'middle';
    context.shadowColor = layer.shadow ? layer.color : 'transparent';
    context.shadowBlur = layer.shadow ? Math.min(layer.fontSize * 0.35, 40) : 0;
    if (layer.maxWidth) {
      context.fillText(layer.text, 0, 0, layer.maxWidth);
    } else {
      context.fillText(layer.text, 0, 0);
    }
  } else if (layer.type === 'rect') {
    const reveal = layer.enter === 'grow' ? eased : 1;
    const rectWidth = layer.width * reveal;
    const radius = clamp(layer.radius || 0, 0, Math.min(rectWidth, layer.height) / 2);
    roundedRect(context, -rectWidth / 2, -layer.height / 2, rectWidth, layer.height, radius);
    context.fill();
  } else {
    const reveal = layer.enter === 'grow' ? eased : 1;
    context.beginPath();
    context.arc(0, 0, layer.radius * reveal, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function drawFrame(time) {
  if (!currentSpec) return;
  const width = currentSpec.width;
  const height = currentSpec.height;
  context.clearRect(0, 0, width, height);
  const activeScenes = currentSpec.scenes.filter(scene => time >= scene.start && time < scene.start + scene.duration);
  activeScenes.forEach(scene => {
    context.fillStyle = scene.background;
    context.fillRect(0, 0, width, height);
    const sceneTime = time - scene.start;
    scene.layers.forEach(layer => drawLayer(layer, sceneTime, scene.duration, width, height));
  });
  if (activeScenes.length === 0 && time >= currentSpec.duration) {
    const lastScene = currentSpec.scenes[currentSpec.scenes.length - 1];
    context.fillStyle = lastScene.background;
    context.fillRect(0, 0, width, height);
  }
}

function fitCanvas() {
  if (!currentSpec) return;
  const stage = document.querySelector('.stage');
  const availableWidth = Math.max(100, stage.clientWidth - 30);
  const availableHeight = Math.max(100, stage.clientHeight - 22);
  const scale = Math.min(availableWidth / currentSpec.width, availableHeight / currentSpec.height);
  canvas.width = currentSpec.width;
  canvas.height = currentSpec.height;
  canvas.style.width = `${Math.floor(currentSpec.width * scale)}px`;
  canvas.style.height = `${Math.floor(currentSpec.height * scale)}px`;
  drawFrame(currentTime);
}

function updateTimeUI() {
  document.querySelector('#current-time').textContent = formatTime(currentTime);
  document.querySelector('#total-time').textContent = formatTime(currentSpec ? currentSpec.duration : 0);
  timeline.max = currentSpec ? currentSpec.duration : 0;
  timeline.value = currentTime;
  document.querySelector('#stage-format').textContent = currentSpec ? `${currentSpec.width} × ${currentSpec.height}` : '';
}

function stopPlayback() {
  isPlaying = false;
  cancelAnimationFrame(animationFrame);
  playIcon.textContent = '▶';
  playToggle.setAttribute('aria-label', 'Play preview');
}

function playFrame(now) {
  if (!isPlaying || !currentSpec) return;
  currentTime = Math.min(currentSpec.duration, playOffset + (now - playStartedAt) / 1000);
  drawFrame(currentTime);
  updateTimeUI();
  if (currentTime >= currentSpec.duration) {
    stopPlayback();
    return;
  }
  animationFrame = requestAnimationFrame(playFrame);
}

function startPlayback() {
  if (!currentSpec) return;
  if (currentTime >= currentSpec.duration) currentTime = 0;
  isPlaying = true;
  playOffset = currentTime;
  playStartedAt = performance.now();
  playIcon.textContent = 'Ⅱ';
  playToggle.setAttribute('aria-label', 'Pause preview');
  animationFrame = requestAnimationFrame(playFrame);
}

function loadSpec(raw = specInput.value) {
  try {
    const parsed = validateSpec(JSON.parse(raw));
    stopPlayback();
    currentSpec = parsed;
    currentTime = 0;
    stageEmpty.hidden = true;
    fitCanvas();
    updateTimeUI();
    setMessage(`“${parsed.title}” loaded · ${parsed.scenes.length} scene${parsed.scenes.length === 1 ? '' : 's'} · ${parsed.duration}s`, 'success');
    return true;
  } catch (error) {
    setMessage(error instanceof SyntaxError ? `Invalid JSON: ${error.message}` : error.message, 'error');
    return false;
  }
}

function buildPrompt() {
  const idea = document.querySelector('#idea').value.trim();
  if (!idea) {
    document.querySelector('#idea').focus();
    document.querySelector('#idea').setCustomValidity('Describe your video idea first.');
    document.querySelector('#idea').reportValidity();
    return;
  }
  document.querySelector('#idea').setCustomValidity('');
  const transcript = document.querySelector('#transcript').value.trim();
  const format = FORMAT_SIZES[document.querySelector('#format').value];
  const duration = Number(document.querySelector('#duration').value);
  const style = document.querySelector('#style').value;
  const audience = document.querySelector('#audience').value;
  const prompt = `You are a motion graphics art director. Create a concise, engaging animated video concept and return ONLY valid JSON matching the animation spec below. Do not return JavaScript, HTML, markdown, comments, or code fences. The app safely renders this declarative JSON; it does not execute code.\n\nVIDEO BRIEF\nIdea: ${idea}\n${transcript ? `Transcript / key lines: ${transcript}` : 'Transcript: Write concise on-screen copy that supports the idea.'}\nVisual direction: ${style}\nAudience / use: ${audience}\nFormat: ${format.label} (${format.width}x${format.height})\nTarget duration: ${duration} seconds\n\nSPEC REQUIREMENTS\n- Return exactly one JSON object with: title, width, height, duration, fps, scenes.\n- Use width ${format.width}, height ${format.height}, duration ${duration}, fps 30.\n- Create 3–5 scenes. Each scene has start (seconds), duration (seconds), background (CSS color), and layers (array). Scene timing must fit within the total duration.\n- Layers may only be: text {type:"text", text, x, y, fontSize, weight, color, align, enter, enterDuration, maxWidth}; rect {type:"rect", x, y, width, height, radius, color, enter, enterDuration}; circle {type:"circle", x, y, radius, color, enter, enterDuration}.\n- Use pixel positions within the ${format.width}x${format.height} frame. Keep important text inside the central 80% safe area.\n- Available enter animations: fade, rise, slide-left, scale, grow, none. Use short staggered entrance timings for an intentional motion-graphics feel.\n- Use readable contrast, brief on-screen copy, and a clear visual beginning, middle, and ending. Avoid excessive layers; max 12 per scene.\n- Never add unknown properties, scripts, external assets, or executable code.\n\nJSON SHAPE EXAMPLE\n{"title":"A small idea","width":${format.width},"height":${format.height},"duration":${duration},"fps":30,"scenes":[{"start":0,"duration":${duration},"background":"#171323","layers":[{"type":"text","text":"Hello, world","x":${Math.round(format.width / 2)},"y":${Math.round(format.height / 2)},"fontSize":64,"weight":700,"color":"#ffffff","align":"center","enter":"rise","enterDuration":0.8}]}]}`;

  document.querySelector('#prompt-output').value = prompt;
  document.querySelector('#prompt-result').hidden = false;
  document.querySelector('#prompt-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function exportVideo() {
  if (!currentSpec) {
    setMessage('Load a valid animation spec before rendering.', 'error');
    return;
  }
  if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    setMessage('Video export is not supported in this browser. Try a current version of Chrome or Edge.', 'error');
    return;
  }
  const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find(type => MediaRecorder.isTypeSupported(type));
  if (!mimeType) {
    setMessage('This browser does not support WebM recording.', 'error');
    return;
  }

  stopPlayback();
  currentTime = 0;
  drawFrame(0);
  updateTimeUI();
  const stream = canvas.captureStream(currentSpec.fps);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType });
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    setMessage(`Could not start video rendering: ${error.message}`, 'error');
    return;
  }

  const chunks = [];
  const progress = document.querySelector('#export-progress');
  const progressBar = progress.querySelector('span');
  const startedAt = performance.now();
  exportButton.disabled = true;
  exportButton.innerHTML = 'Rendering… <span aria-hidden="true">◌</span>';
  progress.hidden = false;
  progressBar.style.width = '0%';
  setMessage('Rendering in your browser… keep this tab open.');
  recorder.addEventListener('dataavailable', event => {
    if (event.data.size) chunks.push(event.data);
  });
  recorder.addEventListener('error', event => {
    stream.getTracks().forEach(track => track.stop());
    exportButton.disabled = false;
    exportButton.innerHTML = 'Render video <span aria-hidden="true">↗</span>';
    setMessage(`Video rendering failed: ${event.error ? event.error.message : 'recording error'}`, 'error');
  }, { once: true });
  recorder.addEventListener('stop', () => {
    stream.getTracks().forEach(track => track.stop());
    cancelAnimationFrame(animationFrame);
    currentTime = currentSpec.duration;
    drawFrame(currentTime);
    updateTimeUI();
    exportButton.disabled = false;
    exportButton.innerHTML = 'Render video <span aria-hidden="true">↗</span>';
    progress.hidden = true;
    if (!chunks.length) {
      setMessage('The browser returned an empty recording. Try a shorter video or another browser.', 'error');
      return;
    }
    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeFilename(currentSpec.title)}.webm`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(`Video exported · ${(blob.size / (1024 * 1024)).toFixed(1)} MB WebM`, 'success');
  }, { once: true });

  recorder.start(250);
  const renderNextFrame = now => {
    const elapsed = (now - startedAt) / 1000;
    currentTime = Math.min(elapsed, currentSpec.duration);
    drawFrame(currentTime);
    updateTimeUI();
    progressBar.style.width = `${Math.min(100, (elapsed / currentSpec.duration) * 100)}%`;
    if (elapsed >= currentSpec.duration) {
      recorder.stop();
    } else {
      animationFrame = requestAnimationFrame(renderNextFrame);
    }
  };
  animationFrame = requestAnimationFrame(renderNextFrame);
}

function safeFilename(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'motion-video';
}

document.querySelector('#idea').addEventListener('input', event => {
  document.querySelector('#idea-count').textContent = `${event.target.value.length} / 1600`;
  event.target.setCustomValidity('');
});
document.querySelector('#generate-prompt').addEventListener('click', buildPrompt);
document.querySelector('#copy-prompt').addEventListener('click', async () => {
  const button = document.querySelector('#copy-prompt');
  try {
    await navigator.clipboard.writeText(document.querySelector('#prompt-output').value);
    button.textContent = 'Copied ✓';
    setTimeout(() => { button.innerHTML = 'Copy prompt <span aria-hidden="true">▣</span>'; }, 1600);
  } catch (error) {
    const output = document.querySelector('#prompt-output');
    output.focus();
    output.select();
    setMessage('Clipboard access was blocked. The prompt is selected — copy it with Ctrl+C.', 'error');
  }
});
document.querySelector('#load-spec').addEventListener('click', () => loadSpec());
document.querySelector('#load-example').addEventListener('click', () => {
  specInput.value = JSON.stringify(EXAMPLE_SPEC, null, 2);
  loadSpec();
});
playToggle.addEventListener('click', () => isPlaying ? stopPlayback() : startPlayback());
timeline.addEventListener('input', () => {
  stopPlayback();
  currentTime = Number(timeline.value);
  drawFrame(currentTime);
  updateTimeUI();
});
exportButton.addEventListener('click', exportVideo);

specInput.value = JSON.stringify(EXAMPLE_SPEC, null, 2);
currentSpec = validateSpec(EXAMPLE_SPEC);
resizeObserver = new ResizeObserver(fitCanvas);
resizeObserver.observe(document.querySelector('.stage'));
fitCanvas();
updateTimeUI();
