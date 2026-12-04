import { isHanzi, strokeUrl } from './hanzi.js';

const labels = {
  checking: '检查中',
  downloading: '下载中',
  latest: '已是最新',
  waiting: '有更新，点击安装',
  applying: '正在更新',
  offline: '离线，稍后重试',
  unsupported: '当前浏览器不支持更新',
  failed: '检查失败，点击重试',
  ready: '已可离线使用',
  applyFailed: '更新超时，点击重试',
};

export function setupVersionControl(button, statusText) {
  const version = `v${__APP_VERSION__}`;
  button.textContent = version;
  const serviceWorker = navigator.serviceWorker;
  let registration;
  let registrationTask;
  let state = 'idle';
  let controlled = Boolean(serviceWorker?.controller);
  let lastCheck = Date.now();
  let updateTimer;

  function show(next) {
    state = next;
    statusText.textContent = labels[next] ?? '';
    button.disabled = ['checking', 'downloading', 'applying'].includes(next);
    const action = registration?.waiting ? '安装应用更新' : '检查应用更新';
    button.setAttribute('aria-label', `${version}，${action}`);
  }

  show('idle');
  if (!import.meta.env.PROD || !serviceWorker) {
    button.disabled = true;
    if (import.meta.env.PROD) show('unsupported');
    return;
  }

  function observe(worker) {
    if (!worker) return;
    if (controlled) show('downloading');
    worker.addEventListener('statechange', () => {
      if (state === 'applying') return;
      if (worker.state === 'installed' && registration.waiting && controlled) show('waiting');
      const installing = registration.installing;
      if (worker.state === 'redundant' && !registration.waiting && (!installing || installing === worker)) {
        show(navigator.onLine ? 'failed' : 'offline');
      }
    });
  }

  function register() {
    registrationTask ??= serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(result => {
        registration = result;
        registration.addEventListener('updatefound', () => observe(registration.installing));
        observe(registration.installing);
        if (registration.waiting && controlled) show('waiting');
        return result;
      })
      .catch(error => {
        registrationTask = null;
        throw error;
      });
    return registrationTask;
  }

  async function check() {
    if (['checking', 'downloading', 'applying'].includes(state)) return;
    if (registration?.waiting && controlled) {
      show('waiting');
      return;
    }
    if (!navigator.onLine) {
      show('offline');
      return;
    }
    lastCheck = Date.now();
    show('checking');
    try {
      const result = await register();
      await result.update();
      if (result.waiting && controlled) show('waiting');
      else if (result.installing && controlled) show('downloading');
      else show('latest');
    } catch {
      show(navigator.onLine ? 'failed' : 'offline');
    }
  }

  serviceWorker.addEventListener('controllerchange', () => {
    clearTimeout(updateTimer);
    if (controlled) {
      location.reload();
      return;
    }
    controlled = Boolean(serviceWorker.controller);
    show(controlled ? 'ready' : 'idle');
    const character = new URL(location.href).searchParams.get('zi') ?? '';
    if (isHanzi(character)) void fetch(strokeUrl(character)).catch(() => {});
  });

  button.addEventListener('click', () => {
    const waiting = registration?.waiting;
    if (!waiting || !controlled) {
      void check();
      return;
    }
    show('applying');
    updateTimer = setTimeout(() => show('applyFailed'), 12000);
    try {
      waiting.postMessage({ type: 'ACTIVATE_UPDATE' });
    } catch {
      clearTimeout(updateTimer);
      show('applyFailed');
    }
  });

  const checkInForeground = () => {
    if (Date.now() - lastCheck >= 60000) void check();
  };
  window.addEventListener('online', () => {
    if (state === 'offline') void check();
    else checkInForeground();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    checkInForeground();
  });
  void register().catch(() => show(navigator.onLine ? 'failed' : 'offline'));
}

export function setupInstallControl(button, instructions) {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return;

  let prompt;
  const mobileApple = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  button.hidden = !mobileApple;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    prompt = event;
    button.hidden = false;
  });
  window.addEventListener('appinstalled', () => { button.hidden = true; });
  button.addEventListener('click', async () => {
    if (!prompt) {
      instructions.showModal();
      return;
    }
    const pending = prompt;
    prompt = null;
    try {
      const { outcome } = await pending.prompt();
      button.hidden = outcome === 'accepted' || !prompt;
    } catch {
      instructions.showModal();
    }
  });
}
