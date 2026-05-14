/* === Navigation module: переходы между параграфами === */
window.Navigation = (function() {
  'use strict';

  function goToPara(num, pushHistory) {
    if (pushHistory === undefined) pushHistory = true;
    num = String(num);
    const state = State.get();
    const DATA = State.getDATA();
    const para = DATA.paragraphs[num];
    if (!para) {
      UI.alertDialog(`Параграф №<b>${num}</b> не найден в книге.`,
        { title: '⚠ Ошибка', icon: '❌' });
      return;
    }

    // Записываем переход в граф
    if (state.currentPara && state.currentPara !== num) {
      if (!state.edges[state.currentPara]) state.edges[state.currentPara] = [];
      if (state.edges[state.currentPara].indexOf(num) === -1) {
        state.edges[state.currentPara].push(num);
      }
    }
    state.visited[num] = (state.visited[num] || 0) + 1;

    if (state.currentPara && pushHistory) state.history.push(state.currentPara);
    state.currentPara = num;
    document.getElementById('currentPara').textContent = num;

    const story = document.getElementById('story');
    story.innerHTML = `<h2>${num}</h2>` + para.html;
    story.scrollTop = 0;

    // Звук перелистывания
    Sound.play('page');

    // Обработчики ссылок (Inventory.renderForPara позже добавит ещё свои listeners для блокировок)
    story.querySelectorAll('a.para-link').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        if (state.gameOver) {
          UI.alertDialog(
            'Игра уже окончена. Начните новую с финального экрана или из шапки.',
            { title: '☠ Игра окончена', icon: 'ℹ' }
          );
          return;
        }
        goToPara(a.dataset.target);
      });
    });

    // Битвы
    if (para.combat && para.combat.length > 0) {
      para.combat.forEach((enemies, idx) => {
        const blocks = story.querySelectorAll('.combat-block');
        const blk = blocks[idx];
        if (blk && !blk.querySelector('.start-battle-btn')) {
          const won = !!(state.battlesWonInPara &&
                         state.battlesWonInPara[num] &&
                         state.battlesWonInPara[num].includes(idx));
          const btn = document.createElement('button');
          btn.className = 'start-battle-btn';
          if (won) {
            // Битва пройдена — отметка + кнопка повтора
            btn.classList.add('battle-won');
            btn.innerHTML = '✓ Битва пройдена · 🔁 Повторить';
            btn.title = 'Эта битва уже выиграна. Нажмите, чтобы провести её заново (например, для тренировки или после изменения статов).';
          } else {
            btn.classList.add('primary');
            btn.textContent = '⚔ Начать битву';
          }
          btn.style.marginTop = '8px';
          btn.onclick = () => Battle.start(enemies, { paraNum: num, battleIdx: idx });
          blk.appendChild(document.createElement('br'));
          blk.appendChild(btn);

          // Если битва пройдена — добавим бейдж "ПРОЙДЕНО" поверх блока
          if (won && !blk.querySelector('.battle-won-badge')) {
            const badge = document.createElement('div');
            badge.className = 'battle-won-badge';
            badge.innerHTML = '✓ ПОБЕДА';
            blk.appendChild(badge);
          }
        }
      });
    }

    // Концовка
    if (para.links.length === 0 && (!para.combat || para.combat.length === 0)) {
      const banner = document.createElement('div');
      banner.className = 'ending-banner';
      banner.innerHTML = `
        ⚑ Это финальный параграф.<br>
        <span style="font-weight:normal;font-size:13px;font-style:italic">
        Если по тексту вы погибли — нажмите «Я погиб». Если победили — поздравляем!
        </span>
        <div class="ending-banner-buttons">
          <button class="danger" onclick="Navigation.triggerGameOver()">☠ Я погиб</button>
          <button class="primary" onclick="Navigation.triggerVictory()">🏆 Я победил!</button>
        </div>
      `;
      story.appendChild(banner);
    }

    // Подсказка о модификаторах боя
    refreshBattleTip();

    // Эффекты параграфа
    Effects.renderForPara(num);

    // Инвентарь (находки и требования к ссылкам)
    Inventory.renderForPara(num);

    // Game over — затемним ссылки
    if (state.gameOver) {
      story.querySelectorAll('a.para-link').forEach(a => {
        a.style.pointerEvents = 'none';
        a.style.opacity = '0.4';
      });
    }

    State.log(`→ Параграф ${num}`, 'info');
    UI.renderAll();
  }

  function refreshBattleTip() {
    const state = State.get();
    const story = document.getElementById('story');
    if (!story || !state.currentPara) return;
    const para = State.getDATA().paragraphs[state.currentPara];
    if (!para || !para.combat || para.combat.length === 0) return;

    const old = story.querySelector('.battle-tip-mods');
    if (old) old.remove();

    const mods = state.nextBattleMods;
    if (mods && (mods.playerMod || mods.enemyMod || mods.autoCopy || mods.autoFire)) {
      const tip = document.createElement('div');
      tip.className = 'battle-tip-mods';
      tip.style.cssText = 'background:#3a2c10;color:#f4c97a;padding:8px 12px;margin:8px 0;border-radius:4px;border-left:3px solid #d4a857;font-size:13px;font-style:italic';
      tip.textContent = `✨ К следующему бою применятся: ${mods.note}`;
      const block = story.querySelector('.combat-block');
      if (block) story.insertBefore(tip, block);
    }
  }

  function manualGoto() {
    const inp = document.getElementById('gotoInput');
    const v = inp.value.trim();
    if (!v) return;
    goToPara(v);
    inp.value = '';
  }

  function back() {
    const state = State.get();
    if (!state || !state.history || !state.history.length) return;

    // Откатим эффекты текущего параграфа
    const cur = state.currentPara;
    if (cur && state.appliedEffects[cur]) {
      Effects.rollbackPara(cur);
    }

    const prev = state.history.pop();
    if (prev) goToPara(prev, false);
  }

  function triggerGameOver() {
    const state = State.get();
    if (state.gameOver) return;
    state.gameOver = true;
    if (!state.stats.endTime) state.stats.endTime = Date.now();
    State.log('☠ Ваша выносливость упала до нуля. Путешествие окончено.', 'dmg-in');
    document.querySelectorAll('.story a.para-link').forEach(a => {
      a.style.pointerEvents = 'none';
      a.style.opacity = '0.4';
    });
    Sound.play('death');
    // Трекаем поражение
    try {
      Analytics.track('game_over', {
        para: state.currentPara,
        visited: Object.keys(state.visited || {}).length,
        playTimeMs: state.stats.endTime - (state.stats.startTime || state.stats.endTime),
        battles: state.stats.battles,
        battlesWon: state.stats.battlesWon,
        battlesLost: state.stats.battlesLost,
      });
    } catch (e) {}
    setTimeout(() => {
      const stats = Stats.renderShort();
      const c = document.getElementById('gameOverStatsContainer');
      if (c) c.innerHTML = stats;
      document.getElementById('gameOverOverlay').classList.remove('hidden');
    }, 400);
  }

  function triggerVictory() {
    const state = State.get();
    state.victory = true;
    state.gameOver = true; // блокируем дальнейшую игру
    if (!state.stats.endTime) state.stats.endTime = Date.now();
    State.log('🏆 Вы победили!', 'luck-good');
    Sound.play('victory');
    // Трекаем победу
    try {
      Analytics.track('game_victory', {
        para: state.currentPara,
        visited: Object.keys(state.visited || {}).length,
        playTimeMs: state.stats.endTime - (state.stats.startTime || state.stats.endTime),
        battles: state.stats.battles,
        battlesWon: state.stats.battlesWon,
        enemiesKilled: state.stats.enemiesKilled,
      });
    } catch (e) {}
    setTimeout(() => {
      const stats = Stats.renderShort();
      const c = document.getElementById('victoryStatsContainer');
      if (c) c.innerHTML = stats;
      document.getElementById('victoryOverlay').classList.remove('hidden');
      // Предлагаем оставить отзыв
      try { Feedback.suggestAfterVictory(); } catch (e) {}
    }, 400);
  }

  return {
    goToPara, manualGoto, back, refreshBattleTip,
    triggerGameOver, triggerVictory
  };
})();
