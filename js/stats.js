/* === Stats module: итоговая статистика === */
window.Stats = (function() {
  'use strict';

  function fmtTime(ms) {
    if (!ms) return '—';
    const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h) return `${h}ч ${m}мин`;
    if (m) return `${m}мин ${sec}сек`;
    return `${sec}сек`;
  }

  function spellsUsedSummary(stats) {
    const u = stats.spellsUsed || {};
    const entries = Object.keys(u).map(id => {
      const sp = Spells.getById(id);
      return `${sp ? sp.icon + ' ' + sp.name : id}: ${u[id]}`;
    });
    return entries.length ? entries.join(', ') : '—';
  }

  function compute() {
    const state = State.get();
    if (!state) return null;
    const s = state.stats;
    const visited = Object.keys(state.visited || {}).length;
    const totalParas = Object.keys(State.getDATA().paragraphs).length;
    const playTime = (s.endTime || Date.now()) - (s.startTime || Date.now());
    return {
      visited, totalParas,
      playTime,
      battles: s.battles, battlesWon: s.battlesWon, battlesLost: s.battlesLost, battlesFleed: s.battlesFleed,
      enemiesKilled: s.enemiesKilled,
      strongestEnemy: s.strongestEnemy,
      crits: s.critsDealt, critsReceived: s.critsReceived,
      misses: s.missesDealt, missesReceived: s.missesReceived,
      damageDealt: s.damageDealt, damageReceived: s.damageReceived,
      spellsUsed: s.spellsUsed,
      diceRolled: s.diceRolled,
      luckChecks: s.luckChecks, luckSuccesses: s.luckSuccesses,
      goldEarned: s.goldEarned, goldSpent: s.goldSpent,
      flaskUses: s.flaskUses,
      gameOver: state.gameOver, victory: state.victory,
    };
  }

  function renderShort() {
    const c = compute();
    if (!c) return '';
    return `<div class="stats-container">
      <div class="stat-card">
        <div class="label">Параграфов</div>
        <div class="value">${c.visited}</div>
        <div class="sub">из ${c.totalParas}</div>
      </div>
      <div class="stat-card">
        <div class="label">Битв</div>
        <div class="value">${c.battlesWon} / ${c.battles}</div>
        <div class="sub">побед / всего</div>
      </div>
      <div class="stat-card">
        <div class="label">Врагов убито</div>
        <div class="value">${c.enemiesKilled}</div>
        <div class="sub">${c.strongestEnemy && c.strongestEnemy.name !== '—' ? 'сильнейший: ' + c.strongestEnemy.name : '—'}</div>
      </div>
      <div class="stat-card">
        <div class="label">Время в игре</div>
        <div class="value">${fmtTime(c.playTime)}</div>
      </div>
    </div>`;
  }

  function renderFull() {
    const c = compute();
    if (!c) return '<div>Нет данных</div>';
    const luckRate = c.luckChecks ? Math.round(c.luckSuccesses / c.luckChecks * 100) : 0;
    return `<div class="stats-container">
      <div class="stat-card">
        <div class="label">Параграфов посещено</div>
        <div class="value">${c.visited}</div>
        <div class="sub">из ${c.totalParas} (${Math.round(c.visited / c.totalParas * 100)}%)</div>
      </div>
      <div class="stat-card">
        <div class="label">Время в пути</div>
        <div class="value">${fmtTime(c.playTime)}</div>
      </div>
      <div class="stat-card">
        <div class="label">Битв</div>
        <div class="value">${c.battles}</div>
        <div class="sub">⚔ ${c.battlesWon} побед · ☠ ${c.battlesLost} поражений · 🏃 ${c.battlesFleed} бегств</div>
      </div>
      <div class="stat-card">
        <div class="label">Врагов сражено</div>
        <div class="value">${c.enemiesKilled}</div>
        <div class="sub">${c.strongestEnemy && c.strongestEnemy.name !== '—' ? 'самый сильный: ' + c.strongestEnemy.name + ' (М ' + c.strongestEnemy.mastery + ')' : '—'}</div>
      </div>
      <div class="stat-card">
        <div class="label">Урон нанесён</div>
        <div class="value">${c.damageDealt}</div>
        <div class="sub">💥 ${c.crits} критов · ✗ ${c.misses} промахов</div>
      </div>
      <div class="stat-card">
        <div class="label">Урон получен</div>
        <div class="value">${c.damageReceived}</div>
        <div class="sub">💥 ${c.critsReceived} критов · ✗ ${c.missesReceived} промахов</div>
      </div>
      <div class="stat-card">
        <div class="label">Заклятия</div>
        <div class="value">${Object.values(c.spellsUsed).reduce((a,b)=>a+b, 0)}</div>
        <div class="sub">${spellsUsedSummary(State.get().stats)}</div>
      </div>
      <div class="stat-card">
        <div class="label">Кубиков брошено</div>
        <div class="value">${c.diceRolled}</div>
        <div class="sub">🍀 ${c.luckChecks} проверок удачи (${luckRate}% успех)</div>
      </div>
      <div class="stat-card">
        <div class="label">Золото</div>
        <div class="value">+${c.goldEarned} / −${c.goldSpent}</div>
        <div class="sub">осталось: ${State.get().gold}</div>
      </div>
      <div class="stat-card">
        <div class="label">Фляга</div>
        <div class="value">${c.flaskUses}</div>
        <div class="sub">глотков сделано</div>
      </div>
      ${c.victory ? '<div class="stat-card" style="border-color:var(--gold);background:rgba(200,155,60,0.2)"><div class="label">🏆 ИСХОД</div><div class="value" style="color:var(--gold-bright)">ПОБЕДА</div></div>' : ''}
      ${c.gameOver && !c.victory ? '<div class="stat-card" style="border-color:var(--blood-bright);background:rgba(155,38,32,0.2)"><div class="label">☠ ИСХОД</div><div class="value" style="color:#ea7a6a">ГИБЕЛЬ</div></div>' : ''}
    </div>`;
  }

  return { compute, renderShort, renderFull };
})();
