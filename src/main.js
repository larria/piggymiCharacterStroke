import './style.css';
import { getReadings, isHanzi, loadStrokes } from './hanzi.js';
import { setIcon } from './icons.js';
import { setupInstallControl, setupVersionControl } from './pwa.js';
import { createSpeaker } from './speech.js';
import { createStrokePlayer } from './stroke-player.js';

const byId = (id) => document.getElementById(id);
const form = byId('search-form');
const query = byId('query');
const clear = byId('clear');
const searchError = byId('search-error');
const examples = [...document.querySelectorAll('[data-character]')];
const pinyin = byId('pinyin');
const pronounce = byId('pronounce');
const readingOptions = byId('reading-options');
const readingExample = byId('reading-example');
const speechError = byId('speech-error');
const fallback = byId('glyph-fallback');
const controls = byId('animation-controls');
const boardMessage = byId('board-message');
const boardStatus = byId('board-status');
const retry = byId('retry');
const sequence = byId('sequence-panel');
const announcement = byId('announcement');

setupInstallControl(byId('install-app'), byId('install-instructions'));
setupVersionControl(byId('app-version'), byId('version-status'));

setIcon(byId('search-icon'), 'search');
setIcon(clear, 'times');
setIcon(byId('speed-icon'), 'chevron');
setIcon(byId('previous'), 'previous');
setIcon(byId('next'), 'next');

let composing = false;
let currentCharacter = '';
let request;
let readings = [];
let activeReading = 0;

const speaker = createSpeaker((speaking, message = '') => {
  renderSpeechButton(speaking);
  speechError.textContent = message;
  speechError.hidden = !message;
});
const player = createStrokePlayer({
  board: byId('board'),
  count: byId('stroke-count'),
  play: byId('play'),
  previous: byId('previous'),
  next: byId('next'),
  speed: byId('speed'),
  list: byId('stroke-list'),
  announce: (text) => { announcement.textContent = text; },
});

function renderSpeechButton(speaking) {
  const reading = readings[activeReading];
  const example = reading?.speechText !== currentCharacter && reading?.example;
  const label = example ? '听例词' : '听读音';
  setIcon(pronounce, speaking ? 'stop' : 'speaker', speaking ? '停止朗读' : label);
  pronounce.setAttribute('aria-label', speaking ? '停止朗读' : example ? `朗读例词 ${example}` : `朗读 ${currentCharacter}`);
}

function selectReading(index) {
  speaker.stop();
  activeReading = index;
  const reading = readings[index];
  pinyin.textContent = reading?.pinyin ?? '暂无拼音';
  pinyin.lang = reading ? 'zh-Latn' : 'zh-CN';
  pinyin.classList.toggle('missing-reading', !reading);
  speechError.hidden = true;

  readingExample.hidden = !reading?.example;
  readingExample.textContent = reading?.example ? `例词 · ${reading.example}` : '';
  for (const button of readingOptions.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.reading) === index));
  }
  renderSpeechButton(false);
}

function renderReadings(character) {
  readings = getReadings(character);
  readingOptions.replaceChildren();
  readingOptions.hidden = readings.length <= 1;
  if (!readingOptions.hidden) {
    const playable = readings.filter(reading => reading.speechText);
    for (const [index, reading] of readings.entries()) {
      if (reading.speechText && playable.length > 1) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'reading-option';
        button.lang = 'zh-Latn';
        button.textContent = reading.pinyin;
        button.dataset.reading = index;
        button.addEventListener('click', () => selectReading(index));
        readingOptions.append(button);
      }
    }
    const remaining = readings.filter(reading => !reading.speechText);
    if (remaining.length) {
      const note = document.createElement('span');
      note.className = 'other-readings';
      note.textContent = `其他读音 ${remaining.map(reading => reading.pinyin).join(' · ')}`;
      readingOptions.append(note);
    }
  }
  selectReading(0);
}

pronounce.addEventListener('click', () => {
  if (speaker.speaking) speaker.stop();
  else speaker.speak(readings[activeReading]?.speechText || currentCharacter);
});

async function showCharacter(character, reload = false) {
  if (character === currentCharacter && !reload) return;
  currentCharacter = character;
  request?.abort();
  const controller = new AbortController();
  request = controller;

  if (!reload) renderReadings(character);
  examples.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.character === character));
  });

  player.clear();
  announcement.textContent = '';
  fallback.textContent = character;
  fallback.hidden = false;
  fallback.classList.add('is-loading');
  controls.hidden = true;
  sequence.hidden = true;
  boardMessage.hidden = false;
  boardStatus.textContent = '正在加载笔顺…';
  retry.hidden = true;

  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const data = await loadStrokes(character, controller.signal);
    if (request !== controller) return;
    if (data) {
      player.mount(data, character);
      fallback.hidden = true;
      controls.hidden = false;
      sequence.hidden = false;
      boardMessage.hidden = true;
      const reading = readings[activeReading]?.pinyin;
      announcement.textContent = `${character}${reading ? `，${reading}` : ''}，共 ${data.strokes.length} 笔。`;
    } else {
      boardStatus.textContent = `字库暂未收录「${character}」的笔顺。`;
    }
  } catch (error) {
    if (request !== controller) return;
    boardStatus.textContent = error.offline || !navigator.onLine
      ? '此字的笔顺还未缓存，联网后可重试。'
      : '笔顺加载失败，请重试。';
    retry.hidden = false;
  } finally {
    clearTimeout(timeout);
    if (request === controller) fallback.classList.remove('is-loading');
  }
}

function commitQuery(character) {
  const url = new URL(window.location.href);
  url.searchParams.set('zi', character);
  if (url.href !== window.location.href) history.replaceState(null, '', url);
  void showCharacter(character);
}

function updateField() {
  clear.hidden = !query.value;
  searchError.hidden = true;
  searchError.textContent = '';
  query.removeAttribute('aria-invalid');
  const character = query.value.trim();
  if (!composing && isHanzi(character)) commitQuery(character);
}

function clearField() {
  query.value = '';
  updateField();
  query.focus();
}

query.addEventListener('compositionstart', () => { composing = true; });
query.addEventListener('compositionend', () => {
  composing = false;
  updateField();
});
query.addEventListener('input', (event) => {
  if (!event.isComposing) updateField();
});
query.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !composing && query.value) clearField();
});
clear.addEventListener('click', clearField);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (composing) return;
  const character = query.value.trim();
  if (isHanzi(character)) {
    commitQuery(character);
  } else {
    query.setAttribute('aria-invalid', 'true');
    searchError.textContent = character ? '每次查询一个汉字，例如「永」。' : '请输入要查询的汉字。';
    searchError.hidden = false;
    query.focus();
  }
});

examples.forEach((button) => {
  button.addEventListener('click', () => {
    query.value = button.dataset.character;
    updateField();
  });
});
retry.addEventListener('click', () => { void showCharacter(currentCharacter, true); });

const initial = new URL(window.location.href).searchParams.get('zi') ?? '';
if (isHanzi(initial)) {
  query.value = initial;
  clear.hidden = false;
}
void showCharacter(isHanzi(initial) ? initial : '永');
