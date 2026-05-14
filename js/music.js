/* === Music module: фоновая музыка с RuTube === */
window.Music = (function() {
  'use strict';

  let enabled = false;
  let minimized = false;
  const URL = 'https://rutube.ru/play/embed/914d999a7071d6d42cc29fb59215a7e6';

  function toggle() {
    enabled = !enabled;
    const frame = document.getElementById('musicFrame');
    const ctrls = document.getElementById('musicControls');
    const btn = document.getElementById('musicBtn');
    if (enabled) {
      // Случайный таймкод от 0 до 200 секунд
      const t = Math.floor(Math.random() * 200);
      frame.src = URL + '?t=' + t + '&autoStart=true';
      frame.classList.add('visible');
      ctrls.classList.add('visible');
      btn.textContent = '🎵 Музыка ✓';
      btn.style.background = 'linear-gradient(180deg, #6a8a3a, #4a6a1a)';
    } else {
      frame.src = 'about:blank';
      frame.classList.remove('visible');
      ctrls.classList.remove('visible');
      btn.textContent = '🎵 Музыка';
      btn.style.background = '';
    }
    try { localStorage.setItem('chernyzamok_music', enabled ? '1' : '0'); } catch (e) {}
  }

  function toggleSize() {
    const frame = document.getElementById('musicFrame');
    const sizeBtn = document.getElementById('musicSizeBtn');
    minimized = !minimized;
    if (minimized) {
      frame.style.width = '120px';
      frame.style.height = '70px';
      sizeBtn.textContent = '△';
    } else {
      frame.style.width = '';
      frame.style.height = '';
      sizeBtn.textContent = '▽';
    }
  }

  return { toggle, toggleSize };
})();
