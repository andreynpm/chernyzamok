/* === Sound module: звуки с CDN + base64 fallback ===
 * Стратегия:
 *   1. Сначала пробуем CDN (mixkit) — лучшее качество, требует интернет
 *   2. Если CDN не загрузился (timeout 1s) — используем встроенные base64-звуки
 *   3. Включается флагом — после первого failed CDN-запроса переключаемся на fallback
 */
window.Sound = (function() {
  'use strict';

  let enabled = false;  // по умолчанию выключены
  let volume = 0.45;

  // Множители громкости для отдельных звуков — некоторые сэмплы слишком громкие
  // и неприятные при частом срабатывании (page — играет почти на каждый клик)
  const VOLUME_MULT = {
    page: 0.15,      // переход — должен быть едва слышен
    dice: 0.35,      // кубики звучат часто
    coin: 0.5,
    flask: 0.5,
    gain: 0.4,
    damage: 0.6,
    miss: 0.4,
    sword: 0.7,
    crit: 0.85,
    death: 0.85,
    victory: 0.9,
    parry: 0.6,
    fire: 0.7,
    wind: 0.5,
    illusion: 0.55,
    strength: 0.7,
    weakness: 0.55,
    copy: 0.55,
    heal: 0.5,
    water: 0.5,
  };

  function volumeFor(name) {
    return volume * (VOLUME_MULT[name] !== undefined ? VOLUME_MULT[name] : 1);
  }
  let useFallback = false; // если CDN не работает — переключаемся
  let fallbackData = null; // { name: dataURL }
  let cdnFailed = {};      // запоминаем какие CDN не сыграли

  // CDN URLs (mixkit поддерживает hotlinking)
  const SOUNDS = {
    fire:      'https://assets.mixkit.co/active_storage/sfx/2782/2782-preview.mp3',
    wind:      'https://assets.mixkit.co/active_storage/sfx/2434/2434-preview.mp3',
    illusion:  'https://assets.mixkit.co/active_storage/sfx/2576/2576-preview.mp3',
    strength:  'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
    weakness:  'https://assets.mixkit.co/active_storage/sfx/2020/2020-preview.mp3',
    copy:      'https://assets.mixkit.co/active_storage/sfx/2588/2588-preview.mp3',
    heal:      'https://assets.mixkit.co/active_storage/sfx/2018/2018-preview.mp3',
    water:     'https://assets.mixkit.co/active_storage/sfx/2433/2433-preview.mp3',
    sword:     'https://assets.mixkit.co/active_storage/sfx/2810/2810-preview.mp3',
    crit:      'https://assets.mixkit.co/active_storage/sfx/2017/2017-preview.mp3',
    miss:      'https://assets.mixkit.co/active_storage/sfx/2782/2782-preview.mp3',
    parry:     'https://assets.mixkit.co/active_storage/sfx/3399/3399-preview.mp3',
    dice:      'https://assets.mixkit.co/active_storage/sfx/270/270-preview.mp3',
    coin:      'https://assets.mixkit.co/active_storage/sfx/216/216-preview.mp3',
    flask:     'https://assets.mixkit.co/active_storage/sfx/2017/2017-preview.mp3',
    damage:    'https://assets.mixkit.co/active_storage/sfx/3127/3127-preview.mp3',
    gain:      'https://assets.mixkit.co/active_storage/sfx/2018/2018-preview.mp3',
    page:      '',                                                                  // только fallback (мягкий шелест)
    death:     'https://assets.mixkit.co/active_storage/sfx/566/566-preview.mp3',
    victory:   'https://assets.mixkit.co/active_storage/sfx/270/270-preview.mp3',
  };

  // Загрузка fallback base64-звуков
  async function loadFallback() {
    if (fallbackData) return fallbackData;
    try {
      const r = await fetch('data/sounds_b64.json');
      fallbackData = await r.json();
      return fallbackData;
    } catch (e) {
      return null;
    }
  }

  function playFallback(name) {
    if (!fallbackData) return;
    const url = fallbackData[name];
    if (!url) return;
    try {
      const a = new Audio(url);
      a.volume = volumeFor(name);
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }

  function play(name) {
    if (!enabled) return;

    // Если уже знаем что нет интернета — сразу fallback
    if (useFallback) {
      playFallback(name);
      return;
    }

    // Если этот конкретный CDN-звук уже падал — fallback
    if (cdnFailed[name]) {
      playFallback(name);
      return;
    }

    const url = SOUNDS[name];
    if (!url) {
      playFallback(name);
      return;
    }

    try {
      const a = new Audio(url);
      a.volume = volumeFor(name);
      let played = false;
      // Если за 1.5с не начало играть — переключаемся на fallback
      const timeout = setTimeout(() => {
        if (!played) {
          cdnFailed[name] = true;
          // если уже несколько подряд CDN-звуков упало — переключим глобально
          if (Object.keys(cdnFailed).length >= 3) useFallback = true;
          playFallback(name);
        }
      }, 1500);
      a.addEventListener('playing', () => { played = true; clearTimeout(timeout); }, { once: true });
      a.addEventListener('error', () => {
        clearTimeout(timeout);
        if (!played) {
          cdnFailed[name] = true;
          if (Object.keys(cdnFailed).length >= 3) useFallback = true;
          playFallback(name);
        }
      }, { once: true });
      const p = a.play();
      if (p && p.catch) p.catch(() => {
        clearTimeout(timeout);
        if (!played) {
          cdnFailed[name] = true;
          playFallback(name);
        }
      });
    } catch (e) {
      playFallback(name);
    }
  }

  function setEnabled(v) {
    enabled = !!v;
    try { localStorage.setItem('chernyzamok_sound', enabled ? '1' : '0'); } catch (e) {}
  }
  function isEnabled() { return enabled; }
  function setVolume(v) { volume = Math.max(0, Math.min(1, v)); }

  function init() {
    try {
      const saved = localStorage.getItem('chernyzamok_sound');
      // явное "1" → включаем, всё остальное (включая отсутствие) — выключено
      enabled = (saved === '1');
    } catch (e) { enabled = false; }
    // Загружаем fallback в фоне — пригодится когда пользователь включит
    loadFallback();
  }

  // Принудительно переключиться на fallback (например пользователь хочет оффлайн)
  function forceFallback(v) { useFallback = !!v; }

  return { play, setEnabled, isEnabled, setVolume, init, forceFallback };
})();
