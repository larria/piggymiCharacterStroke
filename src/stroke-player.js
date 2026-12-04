import { setIcon } from './icons.js';

const svgNamespace = 'http://www.w3.org/2000/svg';
const boardTransform = 'translate(0 900) scale(1 -1)';

function svgElement(tag, attributes = {}) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

function createDiagram(className) {
  const svg = svgElement('svg', { viewBox: '0 0 1024 1024', class: className });
  const ink = svgElement('g', { transform: boardTransform });
  svg.append(ink);
  return { svg, ink };
}

// Trace each median inside its matching outline, using the original player's coordinate system.
function createBoard(data, character) {
  const { svg, ink } = createDiagram('board-art');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${character}的笔画`);
  const defs = svgElement('defs');
  const outline = svgElement('g', { class: 'stroke-outline' });
  ink.append(defs, outline);

  const strokes = data.strokes.map((shape, index) => {
    const id = `stroke-clip-${index}`;
    const clip = svgElement('clipPath', { id });
    clip.append(svgElement('path', { d: shape }));
    defs.append(clip);
    outline.append(svgElement('path', { d: shape }));

    const fill = svgElement('path', { d: shape, class: 'stroke-ink' });
    const median = data.medians[index];
    const path = median.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
    const length = median.slice(1).reduce((sum, [x, y], i) =>
      sum + Math.hypot(x - median[i][0], y - median[i][1]), 0);
    const dash = length + 200;
    const trace = svgElement('path', {
      d: path,
      'clip-path': `url(#${id})`,
      'stroke-dasharray': dash,
      'stroke-dashoffset': dash,
      class: 'stroke-trace',
    });
    ink.append(fill, trace);
    return { fill, trace, dash };
  });

  return { svg, strokes };
}

function createTile(shapes, index, select) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stroke-tile';
  button.setAttribute('aria-label', `查看第 ${index + 1} 笔`);
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => select(index));

  const { svg, ink } = createDiagram('tile-art');
  svg.setAttribute('aria-hidden', 'true');
  shapes.forEach((path, i) => {
    ink.append(svgElement('path', { d: path, class: i === index ? 'tile-current' : 'tile-ghost' }));
  });

  const number = document.createElement('span');
  number.className = 'stroke-number';
  number.textContent = String(index + 1);
  number.setAttribute('aria-hidden', 'true');
  button.append(svg, number);
  item.append(button);
  return { item, button };
}

export function createStrokePlayer({ board, count, play, previous, next, speed, list, announce }) {
  let diagram;
  let tiles = [];
  let length = 0;
  let position = 0;
  let overview = true;
  let playing = false;
  let finished = false;
  let stepped = false;
  let frame;
  let lastTime;
  let shownStroke = -2;
  let playIcon = '';

  function render() {
    if (!diagram) return;
    const active = overview ? -1 : Math.max(0, Math.min(length - 1, Math.ceil(position) - 1));
    const completed = Math.floor(position);
    const partial = position - completed;

    diagram.strokes.forEach(({ fill, trace, dash }, index) => {
      const state = index >= completed ? '' : index === active ? 'current' : 'complete';
      if (fill.dataset.state !== state) fill.dataset.state = state;
      const tracing = index === completed && partial > 0;
      if (trace.classList.toggle('is-tracing', tracing)) {
        trace.setAttribute('stroke-dashoffset', dash * (1 - partial));
      }
    });

    if (active !== shownStroke) {
      tiles[shownStroke]?.button.setAttribute('aria-pressed', 'false');
      tiles[active]?.button.setAttribute('aria-pressed', 'true');
      count.textContent = overview ? `共 ${length} 笔` : `第 ${active + 1} / ${length} 笔`;
      shownStroke = active;
    }

    const icon = playing ? 'pause' : finished ? 'replay' : 'play';
    if (icon !== playIcon) {
      setIcon(play, icon, playing ? '暂停' : finished ? '重播笔顺' : '播放笔顺');
      playIcon = icon;
    }
    previous.disabled = active < 1;
    next.disabled = active >= length - 1;
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    lastTime = undefined;
  }

  function tick(now) {
    const elapsed = Math.min(80, now - (lastTime ?? now));
    lastTime = now;
    const baseSpeed = Math.min(2.6, Math.max(1.6, length / 7));
    position = Math.min(length, position + elapsed * baseSpeed * Number(speed.value) / 1000);
    if (position >= length) {
      pause();
      overview = true;
      finished = true;
      announce(`笔顺播放完毕，共 ${length} 笔。`);
    } else {
      frame = requestAnimationFrame(tick);
    }
    render();
  }

  function select(index) {
    if (index < 0 || index >= length) return;
    pause();
    overview = false;
    finished = false;
    stepped = true;
    position = index + 1;
    render();
    announce(`第 ${index + 1} 笔，共 ${length} 笔。`);
  }

  play.addEventListener('click', () => {
    if (!diagram) return;
    if (playing) {
      pause();
    } else {
      if (overview || stepped) position = 0;
      overview = false;
      finished = false;
      stepped = false;
      playing = true;
      frame = requestAnimationFrame(tick);
    }
    render();
  });
  previous.addEventListener('click', () => {
    select(Math.ceil(position) - 2);
  });
  next.addEventListener('click', () => {
    select(overview ? 0 : Math.max(1, Math.ceil(position)));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) {
      pause();
      render();
    }
  });

  function clear() {
    pause();
    diagram?.svg.remove();
    diagram = null;
    tiles = [];
    shownStroke = -2;
    list.replaceChildren();
    count.textContent = '';
  }

  function mount(data, character) {
    clear();
    diagram = createBoard(data, character);
    length = data.strokes.length;
    position = length;
    overview = true;
    finished = false;
    stepped = false;
    tiles = data.strokes.map((_, i) => createTile(data.strokes, i, select));
    list.append(...tiles.map(({ item }) => item));
    board.append(diagram.svg);
    render();
  }

  return { mount, clear };
}
