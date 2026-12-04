import { pinyin } from 'pinyin-pro';
import { readingContexts } from './reading-contexts.js';

const loaded = new Map();
const contextsByCharacter = new Map();

for (const [character, word, reading] of readingContexts) {
  if (!contextsByCharacter.has(character)) contextsByCharacter.set(character, new Map());
  contextsByCharacter.get(character).set(reading, word);
}

export function isHanzi(value) {
  return /^[\p{Unified_Ideograph}〇]$/u.test(value);
}

export function getReadings(character) {
  const contexts = contextsByCharacter.get(character) ?? new Map();
  const entries = pinyin(character, { type: 'array', multiple: true });
  const dictionary = entries.filter(reading => /^[a-z]+$/i.test(reading.normalize('NFD').replace(/\p{Mark}/gu, '')));
  const readings = [...new Set([...dictionary, ...contexts.keys()])];

  return readings.map((reading, index) => ({
    pinyin: reading,
    example: contexts.get(reading),
    speechText: readings.length > 1 && contexts.has(reading)
      ? contexts.get(reading)
      : index === 0 ? character : null,
  }));
}

export function strokeUrl(character) {
  return `${import.meta.env.BASE_URL}hanzi/${character.codePointAt(0).toString(16)}.json`;
}

export async function loadStrokes(character, signal) {
  if (!isHanzi(character)) return null;
  if (loaded.has(character)) return loaded.get(character);

  const response = await fetch(strokeUrl(character), {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (response.status === 404) {
    loaded.set(character, null);
    return null;
  }
  if (!response.ok) {
    const error = new Error('笔顺数据加载失败');
    error.offline = response.headers.has('X-Piggymi-Offline');
    throw error;
  }

  const { strokes, medians } = await response.json();
  if (!Array.isArray(strokes) || !strokes.length || !strokes.every(path => typeof path === 'string')
      || !Array.isArray(medians) || medians.length !== strokes.length
      || !medians.every(line => Array.isArray(line) && line.length >= 2
        && line.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)))) {
    throw new Error('笔顺数据格式有误');
  }

  const result = { strokes, medians };
  loaded.set(character, result);
  return result;
}
