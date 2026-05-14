/* === Animations module: визуальные эффекты === */
window.Animations = (function() {
  'use strict';

  function getLayer() { return document.getElementById('fxLayer'); }

  function fxFire() {
    const layer = getLayer();
    const ball = document.createElement('div');
    ball.className = 'fx-particle fx-fire';
    layer.appendChild(ball);
    for (let i = 0; i < 18; i++) {
      const sp = document.createElement('div');
      sp.className = 'fx-particle fx-spark';
      const angle = (i / 18) * Math.PI * 2;
      sp.style.setProperty('--dx', Math.cos(angle) * 280 + 'px');
      sp.style.setProperty('--dy', Math.sin(angle) * 280 + 'px');
      layer.appendChild(sp);
      setTimeout(() => sp.remove(), 1100);
    }
    setTimeout(() => ball.remove(), 1300);
  }

  function fxLevitation() {
    const layer = getLayer();
    const ring = document.createElement('div');
    ring.className = 'fx-particle fx-wind-ring';
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 1600);
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        const el = document.createElement('div');
        el.className = 'fx-particle fx-feather';
        el.textContent = '🪶';
        el.style.left = (40 + i * 5) + '%';
        el.style.top = '50%';
        layer.appendChild(el);
        setTimeout(() => el.remove(), 2100);
      }, i * 80);
    }
  }

  function fxIllusion() {
    const layer = getLayer();
    const eye = document.createElement('div');
    eye.className = 'fx-particle fx-illusion';
    eye.textContent = '👁';
    layer.appendChild(eye);
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        const w = document.createElement('div');
        w.className = 'fx-particle fx-illusion-wave';
        layer.appendChild(w);
        setTimeout(() => w.remove(), 1700);
      }, i * 200);
    }
    setTimeout(() => eye.remove(), 1900);
  }

  function fxStrength() {
    const layer = getLayer();
    const fist = document.createElement('div');
    fist.className = 'fx-particle fx-strength';
    fist.textContent = '✊';
    layer.appendChild(fist);
    const sw = document.createElement('div');
    sw.className = 'fx-particle fx-strength-shockwave';
    layer.appendChild(sw);
    setTimeout(() => { fist.remove(); sw.remove(); }, 1300);
  }

  function fxWeakness() {
    const layer = getLayer();
    const mist = document.createElement('div');
    mist.className = 'fx-particle fx-weakness';
    layer.appendChild(mist);
    const droop = document.createElement('div');
    droop.className = 'fx-particle fx-weakness-icon';
    droop.textContent = '🥀';
    layer.appendChild(droop);
    setTimeout(() => { mist.remove(); droop.remove(); }, 1700);
  }

  function fxCopy() {
    const layer = getLayer();
    const left = document.createElement('div');
    left.className = 'fx-particle fx-copy-l';
    left.textContent = '🧙';
    const right = document.createElement('div');
    right.className = 'fx-particle fx-copy-r';
    right.textContent = '🧙';
    layer.appendChild(left); layer.appendChild(right);
    setTimeout(() => { left.remove(); right.remove(); }, 1500);
  }

  function fxHealing() {
    const layer = getLayer();
    const glow = document.createElement('div');
    glow.className = 'fx-particle fx-heal';
    layer.appendChild(glow);
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        const c = document.createElement('div');
        c.className = 'fx-particle fx-heal-cross';
        c.textContent = '✚';
        c.style.left = (45 + (i % 3) * 6) + '%';
        c.style.top = '50%';
        layer.appendChild(c);
        setTimeout(() => c.remove(), 1700);
      }, i * 120);
    }
    setTimeout(() => glow.remove(), 1500);
  }

  function fxSwimming() {
    const layer = getLayer();
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        const r = document.createElement('div');
        r.className = 'fx-particle fx-swim-ripple';
        layer.appendChild(r);
        setTimeout(() => r.remove(), 1500);
      }, i * 250);
    }
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const d = document.createElement('div');
        d.className = 'fx-particle fx-drop';
        d.textContent = '💧';
        d.style.left = (40 + i * 5) + '%';
        d.style.top = '50%';
        layer.appendChild(d);
        setTimeout(() => d.remove(), 1300);
      }, i * 100);
    }
  }

  // Эффекты на статах: всплывающие "+N" / "-N" над окном текста
  function fxStat(text, kind, anchor) {
    const el = document.createElement('div');
    el.className = 'fx-stat ' + (kind === 'loss' ? 'loss' : 'gain');
    el.textContent = text;
    const story = document.querySelector('.story');
    const rect = (anchor || story).getBoundingClientRect();
    el.style.left = (rect.left + rect.width / 2 - 40 + (Math.random() * 80 - 40)) + 'px';
    el.style.top = (rect.top + 100) + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1700);
  }

  function flashLeftPanel(kind) {
    const panel = document.querySelector('.left-col .panel');
    if (!panel) return;
    panel.classList.remove('fx-flash-red', 'fx-flash-green', 'fx-flash-gold');
    void panel.offsetWidth;
    if (kind === 'loss') panel.classList.add('fx-flash-red');
    else if (kind === 'gain') panel.classList.add('fx-flash-green');
    else panel.classList.add('fx-flash-gold');
    setTimeout(() =>
      panel.classList.remove('fx-flash-red', 'fx-flash-green', 'fx-flash-gold'), 900);
  }

  // Боевой баннер — "КРИТ! ×2", "ПРОМАХ", "ПАРИРОВАНИЕ"
  function battleBanner(text, kind, parent) {
    const banner = document.createElement('div');
    banner.className = 'battle-banner ' + (kind || 'crit');
    banner.textContent = text;
    (parent || document.getElementById('battleArena')).appendChild(banner);
    setTimeout(() => banner.remove(), 1500);
  }

  // Тряска модалки боя
  function shakeModal() {
    const m = document.getElementById('battleModal');
    if (!m) return;
    m.classList.remove('screen-shake');
    void m.offsetWidth;
    m.classList.add('screen-shake');
    setTimeout(() => m.classList.remove('screen-shake'), 400);
  }

  // Тряска бойца
  function shakeFighter(idx, isPlayer) {
    const sel = isPlayer ? '.fighter.player' : `.fighter.enemy[data-idx="${idx}"]`;
    const f = document.querySelector(sel);
    if (!f) return;
    f.classList.remove('shake', 'hit');
    void f.offsetWidth;
    f.classList.add('shake', 'hit');
    setTimeout(() => f.classList.remove('shake', 'hit'), 500);
  }

  // Анимация смерти противника
  function deathFighter(idx) {
    const f = document.querySelector(`.fighter.enemy[data-idx="${idx}"]`);
    if (!f) return;
    f.classList.add('dying');
  }

  const SPELL_FX = {
    fire: fxFire,
    levitation: fxLevitation,
    illusion: fxIllusion,
    strength: fxStrength,
    weakness: fxWeakness,
    copy: fxCopy,
    healing: fxHealing,
    swimming: fxSwimming,
  };

  return {
    SPELL_FX,
    fxStat, flashLeftPanel, battleBanner,
    shakeModal, shakeFighter, deathFighter,
  };
})();
