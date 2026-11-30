const data = window.comparisonAudio;
const entryAudioBase = new URL('audio/', document.currentScript.src);
const texture = document.querySelector('#texture');
const presets = document.querySelectorAll('[data-texture]');
const play = document.querySelector('#shape-play');
const position = document.querySelector('#shape-position');
const status = document.querySelector('#shape-status');
const entry = document.querySelector('#entry');
const beat = document.querySelector('#entry-beat');
const entryTime = document.querySelector('#entry-time');
const volume = document.querySelector('#volume');
const volumeSetting = document.querySelector('#volume-setting');
const panel = play.closest('details');
const nativePlayers = document.querySelectorAll('audio, video');

let context, buffer, filter, percussion, calibration, master, source, frame;
let offset = 0;
let started = 0;

function geometric([start, end], fraction) {
  return start * (end / start) ** fraction;
}

function setLevel(parameter, value, immediately) {
  if (immediately) parameter.setValueAtTime(value, context.currentTime);
  else parameter.setTargetAtTime(value, context.currentTime, .025);
}

function updateTexture(immediately = false) {
  const fraction = Number(texture.value) / 100;
  for (const preset of presets) {
    preset.setAttribute('aria-pressed', String(preset.dataset.texture === texture.value));
  }
  if (!filter) return;
  const last = data.loudnessGains.length - 1;
  const point = fraction * last;
  const left = Math.min(Math.floor(point), last - 1);
  const gain = data.loudnessGains[left]
    + (point - left) * (data.loudnessGains[left + 1] - data.loudnessGains[left]);
  setLevel(filter.frequency, geometric(data.curve.cutoffHz, fraction), immediately);
  setLevel(percussion.gain, geometric(data.curve.percussionGain, fraction), immediately);
  setLevel(calibration.gain, gain, immediately);
}

async function prepare() {
  if (!context) {
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    context = new AudioEngine({ sampleRate: data.curve.sampleRate });
  }
  await context.resume();
  if (buffer) return;
  const bytes = Uint8Array.from(atob(data.wave), char => char.charCodeAt(0));
  buffer = await context.decodeAudioData(bytes.buffer);
  filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = -3.0103;
  percussion = context.createGain();
  calibration = context.createGain();
  master = context.createGain();
  master.gain.value = Number(volume.value) / 100;
  filter.connect(calibration);
  percussion.connect(calibration);
  calibration.connect(master);
  master.connect(context.destination);
  updateTexture(true);
}

function passageTime() {
  return (offset + Math.max(0, context.currentTime - started)) % buffer.duration;
}

function showPosition() {
  position.value = passageTime();
  frame = requestAnimationFrame(showPosition);
}

function pauseTexture() {
  if (!source) return;
  offset = passageTime();
  position.value = offset;
  cancelAnimationFrame(frame);
  source.stop();
  source.disconnect();
  source = null;
  play.textContent = '▶ Resume';
}

play.addEventListener('click', async () => {
  status.hidden = true;
  if (source) {
    pauseTexture();
    return;
  }
  play.disabled = true;
  try {
    await prepare();
    if (panel && !panel.open) return;
    for (const player of nativePlayers) player.pause();
    const splitter = context.createChannelSplitter(3);
    source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(splitter);
    splitter.connect(filter, 0);
    splitter.connect(percussion, 1);
    splitter.connect(calibration, 2);
    source.onended = () => splitter.disconnect();
    started = context.currentTime;
    source.start(started, offset);
    play.textContent = '❚❚ Pause';
    showPosition();
  } catch {
    if (source) source.disconnect();
    source = null;
    status.textContent = 'The clip could not play in this browser.';
    status.hidden = false;
  } finally {
    play.disabled = false;
  }
});

texture.addEventListener('input', () => updateTexture());
for (const preset of presets) {
  preset.addEventListener('click', () => {
    texture.value = preset.dataset.texture;
    updateTexture();
  });
}
updateTexture();

beat.max = data.entries.length - 1;
const dots = data.entries.map(() => document.createElement('span'));
document.querySelector('.entry-dots').append(...dots);
beat.addEventListener('input', () => {
  const { seconds } = data.entries[Number(beat.value)];
  entry.pause();
  entryTime.value = `${seconds.toFixed(1)} s`;
  beat.setAttribute('aria-valuetext', `${seconds.toFixed(1)} seconds`);
});
beat.addEventListener('change', () => {
  entry.src = new URL(data.entries[Number(beat.value)].file, entryAudioBase).href;
});
for (const player of nativePlayers) {
  player.addEventListener('play', () => {
    if (!player.paused) pauseTexture();
  });
}
panel?.addEventListener('toggle', () => {
  if (!panel.open) pauseTexture();
});

function updateVolume() {
  volumeSetting.value = `${volume.value}%`;
  if (master) setLevel(master.gain, Number(volume.value) / 100, false);
}

entry.volume = Number(volume.value) / 100;
volume.addEventListener('input', () => {
  entry.volume = Number(volume.value) / 100;
  entry.muted = false;
  updateVolume();
});
entry.addEventListener('volumechange', () => {
  volume.value = entry.muted ? 0 : Math.round(entry.volume * 100);
  updateVolume();
});
