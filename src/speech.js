function voiceScore(voice) {
  const language = voice.lang.toLowerCase().replaceAll('_', '-');
  if (/^(?:zh|cmn)(?:-(?:hans-)?cn|-hans)$/.test(language)) return voice.localService ? 5 : 4;
  if (/^(?:zh|cmn)(?:-(?:hans-)?sg|-(?:hant-)?tw|-hant)?$/.test(language)) return voice.localService ? 3 : 2;
  return 0;
}

// The original app uses a user-initiated zh-CN Web Speech utterance.
export function createSpeaker(onChange) {
  let current = null;
  let timer;
  const engine = window.speechSynthesis;

  function stop() {
    if (!current) return;
    current = null;
    clearTimeout(timer);
    try { engine.cancel(); } catch { /* The browser may have dropped its speech service. */ }
    onChange(false);
  }

  function speak(text) {
    stop();
    if (!engine || typeof SpeechSynthesisUtterance === 'undefined') {
      onChange(false, '当前浏览器不支持语音朗读。');
      return;
    }

    let utterance;
    try {
      const voices = engine.getVoices();
      const voice = voices.reduce((best, candidate) => {
        return voiceScore(candidate) > (best ? voiceScore(best) : 0) ? candidate : best;
      }, null);
      if (voices.length && !voice) {
        onChange(false, '未找到普通话语音，请在系统设置中添加中文语音。');
        return;
      }

      utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voice?.lang || 'zh-CN';
      utterance.rate = 0.8;
      if (voice) utterance.voice = voice;
      current = utterance;

      const finish = (message = '') => {
        if (current !== utterance) return;
        current = null;
        clearTimeout(timer);
        onChange(false, message);
      };

      utterance.onend = () => finish();
      utterance.onerror = (event) => {
        if (event.error === 'interrupted' || event.error === 'canceled') return finish();
        if (event.error === 'language-unavailable' || event.error === 'voice-unavailable') {
          finish('未找到普通话语音，请在系统设置中添加中文语音。');
        } else {
          finish('朗读未能完成，请再试一次。');
        }
      };
      timer = setTimeout(() => {
        finish('朗读超时，请再试一次。');
        try { engine.cancel(); } catch { /* The timeout has already cleared the UI. */ }
      }, 12000);
      onChange(true);
      engine.speak(utterance);
    } catch {
      current = null;
      clearTimeout(timer);
      onChange(false, '朗读失败，请再试一次。');
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });

  return { speak, stop, get speaking() { return current !== null; } };
}
