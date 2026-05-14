/* === Battle module: бои с критами, промахами, бегством === */
window.Battle = (function() {
  'use strict';

  let battle = null;

  const CRIT_CHANCE = 15;   // %
  const MISS_CHANCE = 15;   // %

  const d6 = () => 1 + Math.floor(Math.random() * 6);
  const d100 = () => 1 + Math.floor(Math.random() * 100);

  function isActive() { return battle !== null; }
  function isFinished() { return battle && battle.finished; }
  function getCurrent() { return battle; }

  function start(enemiesTpl, opts) {
    opts = opts || {};
    const state = State.get();
    const mods = state.nextBattleMods || { playerMod: 0, enemyMod: 0, autoCopy: false, autoFire: 0, note: '' };

    let enemies = enemiesTpl.map(e => ({ ...e, staminaMax: e.stamina, _announced: false }));

    // Запоминаем "адрес" битвы для пометки победы
    const battleParaNum = opts.paraNum || state.currentPara;
    const battleIdx = (opts.battleIdx !== undefined) ? opts.battleIdx : 0;

    // Авто-Огонь
    if (mods.autoFire > 0 && enemies.length > 0) {
      enemies[0].stamina = Math.max(0, enemies[0].stamina - mods.autoFire);
      State.log(`🔥 Огненный шар: −${mods.autoFire} «${enemies[0].name}»`, 'dmg-out');
    }

    // Авто-Копия
    let copyMessage = '';
    if (mods.autoCopy && enemies.length > 0) {
      const orig = enemies[0];
      let copyHp = orig.stamina, origHp = orig.stamina;
      let safe = 100;
      while (copyHp > 0 && origHp > 0 && safe-- > 0) {
        const a = d6() + d6() + orig.mastery;
        const b = d6() + d6() + orig.mastery;
        if (a > b) origHp -= 2;
        else if (b > a) copyHp -= 2;
      }
      if (copyHp > 0 && origHp <= 0) {
        enemies.shift();
        copyMessage = `👥 Копия победила «${orig.name}» и исчезла.`;
      } else {
        enemies[0].stamina = Math.max(1, origHp);
        copyMessage = `👥 Копия проиграла. «${orig.name}» ослаблен (${enemies[0].stamina} HP).`;
      }
      State.log(copyMessage, 'info');
    }

    battle = {
      enemies,
      target: 0,
      playerMod: (opts.playerMod || 0) + (mods.playerMod || 0),
      enemyMod: (opts.enemyMod || 0) + (mods.enemyMod || 0),
      luckPending: null,
      log: copyMessage ? [{ msg: copyMessage, cls: 'luck-good' }] : [],
      finished: false,
      forcedCritOnPlayer: false, // для бегства
      paraNum: battleParaNum,
      battleIdx: battleIdx,
    };

    // Запоминаем самого сильного врага в статистике (на будущее, если убьём)
    state.stats.battles++;
    enemies.forEach(e => {
      if (e.mastery > (state.stats.strongestEnemy.mastery || 0)) {
        state.stats.strongestEnemy = { name: e.name, mastery: e.mastery };
      }
    });

    // Баннер модификаторов
    const modsEl = document.getElementById('battleMods');
    if (mods.note || battle.playerMod || battle.enemyMod) {
      const txt = [];
      if (mods.note) txt.push(`Применены заклятия: ${mods.note}`);
      if (battle.playerMod) txt.push(`Ваша СУ ${battle.playerMod > 0 ? '+' : ''}${battle.playerMod}`);
      if (battle.enemyMod) txt.push(`СУ врага ${battle.enemyMod > 0 ? '+' : ''}${battle.enemyMod}`);
      modsEl.innerHTML = txt.join(' · ');
      modsEl.style.display = '';
    } else {
      modsEl.style.display = 'none';
      modsEl.innerHTML = '';
    }

    // Сбрасываем модификаторы (одноразовые)
    state.nextBattleMods = { playerMod: 0, enemyMod: 0, autoCopy: false, autoFire: 0, note: '' };

    // Если все враги уже мертвы (от Огня + Копии)
    if (battle.enemies.every(e => e.stamina <= 0)) {
      battle.finished = true;
      blog('🏆 Все враги повержены до начала рукопашной!', 'luck-good');
    }

    Sound.play('sword');
    render();
    UI.showOverlay('battleOverlay');
  }

  function blog(msg, cls) {
    if (battle) battle.log.push({ msg, cls: cls || '' });
  }

  function render() {
    if (!battle) return;
    const state = State.get();
    const arena = document.getElementById('battleArena');

    let html = `<div class="fighter player">
      <h3>🛡 Вы</h3>
      <div class="stat"><span>Мастерство</span><strong>${state.mastery}${battle.playerMod ? ` (${battle.playerMod > 0 ? '+' : ''}${battle.playerMod})` : ''}</strong></div>
      <div class="stat"><span>Выносливость</span><strong>${state.stamina} / ${state.staminaMax}</strong></div>
      <div class="hp-bar"><div class="hp-fill" style="width:${state.stamina / state.staminaMax * 100}%"></div></div>
    </div>`;

    battle.enemies.forEach((e, i) => {
      html += `<div class="fighter enemy${e.stamina <= 0 ? ' dead' : ''}${i === battle.target ? ' targeted' : ''}" data-idx="${i}" onclick="Battle.selectTarget(${i})">
        <h3>👹 ${e.name}</h3>
        <div class="stat"><span>Мастерство</span><strong>${e.mastery}${battle.enemyMod ? ` (${battle.enemyMod > 0 ? '+' : ''}${battle.enemyMod})` : ''}</strong></div>
        <div class="stat"><span>Выносливость</span><strong>${Math.max(0, e.stamina)} / ${e.staminaMax}</strong></div>
        <div class="hp-bar"><div class="hp-fill" style="width:${Math.max(0, e.stamina / e.staminaMax * 100)}%"></div></div>
        ${i === battle.target && e.stamina > 0 ? '<div class="target-mark">ЦЕЛЬ</div>' : ''}
      </div>`;
    });
    arena.innerHTML = html;

    // Лог
    document.getElementById('battleLog').innerHTML = battle.log.slice(-15)
      .map(l => `<div class="entry ${l.cls || ''}">${l.msg}</div>`).join('');
    document.getElementById('battleLog').scrollTop = 99999;

    const allDead = battle.enemies.every(e => e.stamina <= 0);
    const playerDead = state.stamina <= 0;
    const ended = allDead || playerDead || battle.finished;
    document.getElementById('attackBtn').disabled = ended;
    document.getElementById('luckBtn').disabled = !battle.luckPending || state.luck <= 0 || ended;
    document.getElementById('fleeBtn').disabled = ended;
    document.getElementById('continueBtn').style.display = ended ? '' : 'none';
    document.getElementById('closeBattleBtn').style.display = ended ? 'none' : '';
  }

  function selectTarget(i) {
    if (!battle || battle.enemies[i].stamina <= 0) return;
    battle.target = i;
    render();
  }

  // Бросок d100 для определения крита/промаха/обычного удара
  function rollAttackKind() {
    const r = d100();
    if (r <= MISS_CHANCE) return 'miss';
    if (r > 100 - CRIT_CHANCE) return 'crit';
    return 'normal';
  }

  function rollDicePromise(d1Id, d2Id) {
    const a = d6(), b = d6();
    const e1 = document.getElementById(d1Id), e2 = document.getElementById(d2Id);
    e1.classList.add('rolling'); e2.classList.add('rolling');
    e1.textContent = a; e2.textContent = b;
    setTimeout(() => { e1.classList.remove('rolling'); e2.classList.remove('rolling'); }, 550);
    return [a, b];
  }

  function attack() {
    if (!battle || battle.finished) return;
    const state = State.get();

    // Корректируем цель
    if (battle.enemies[battle.target] && battle.enemies[battle.target].stamina <= 0) {
      const alive = battle.enemies.findIndex(e => e.stamina > 0);
      if (alive < 0) return;
      battle.target = alive;
    }
    const target = battle.enemies[battle.target];
    if (!target || target.stamina <= 0) return;

    // Кубики
    state.stats.diceRolled += 4;
    const [p1, p2] = rollDicePromise('dieP1', 'dieP2');
    const [e1, e2] = rollDicePromise('dieE1', 'dieE2');
    Sound.play('dice');

    const playerPow = p1 + p2 + state.mastery + battle.playerMod;
    const enemyPow = e1 + e2 + target.mastery + battle.enemyMod;
    document.getElementById('powerP').textContent = `СУ: ${playerPow}`;
    document.getElementById('powerE').textContent = `СУ: ${enemyPow}`;
    blog(`Вы: ${p1}+${p2}+${state.mastery}${battle.playerMod ? (battle.playerMod > 0 ? '+' : '') + battle.playerMod : ''} = <b>${playerPow}</b>`);
    blog(`${target.name}: ${e1}+${e2}+${target.mastery}${battle.enemyMod ? (battle.enemyMod > 0 ? '+' : '') + battle.enemyMod : ''} = <b>${enemyPow}</b>`);

    // === Расчёт по основной цели ===
    let playerDamage = 0;   // сколько игрок наносит цели
    let playerWasHit = 0;   // сколько игрок получает

    if (playerPow > enemyPow) {
      // Шанс крита/промаха для удара игрока
      const kind = rollAttackKind();
      if (kind === 'miss') {
        Animations.battleBanner('ПРОМАХ', 'miss');
        Sound.play('miss');
        blog('✗ Ваш удар прошёл мимо', 'miss');
        state.stats.missesDealt++;
        battle.luckPending = null;
      } else if (kind === 'crit') {
        playerDamage = 4;
        Animations.battleBanner('КРИТ! ×2', 'crit');
        Sound.play('crit');
        blog(`💥 КРИТИЧЕСКИЙ УДАР! −${playerDamage} «${target.name}»`, 'crit');
        state.stats.critsDealt++;
        battle.luckPending = { type: 'damage_out', target: battle.target, dmg: playerDamage };
      } else {
        playerDamage = 2;
        Sound.play('sword');
        blog(`✓ Вы ранили «${target.name}» (−${playerDamage})`, 'dmg-out');
        battle.luckPending = { type: 'damage_out', target: battle.target, dmg: playerDamage };
      }
    } else if (playerPow < enemyPow) {
      // Враг побеждает в раунде: его удар может быть промахом/критом
      let kind = rollAttackKind();
      if (battle.forcedCritOnPlayer) {
        kind = 'crit';
        battle.forcedCritOnPlayer = false;
      }
      if (kind === 'miss') {
        Animations.battleBanner('ПРОМАХ', 'miss');
        Sound.play('miss');
        blog(`✗ ${target.name} промахнулся!`, 'miss');
        state.stats.missesReceived++;
        battle.luckPending = null;
      } else if (kind === 'crit') {
        playerWasHit = 4;
        Animations.battleBanner('КРИТИЧЕСКИЙ УДАР!', 'crit');
        Sound.play('crit');
        Animations.shakeModal();
        blog(`💥 ${target.name} наносит КРИТИЧЕСКИЙ УДАР! −${playerWasHit}`, 'crit');
        state.stats.critsReceived++;
        battle.luckPending = { type: 'damage_in', target: battle.target, dmg: playerWasHit };
      } else {
        playerWasHit = 2;
        Sound.play('damage');
        blog(`✗ ${target.name} ранил вас`, 'dmg-in');
        battle.luckPending = { type: 'damage_in', target: battle.target, dmg: playerWasHit };
      }
    } else {
      Animations.battleBanner('ПАРИРОВАНИЕ', 'parry');
      Sound.play('parry');
      blog('= Парирование', '');
      battle.luckPending = null;
    }

    // === Дополнительные противники: их удары проверяются по правилу
    //     "если их СУ больше вашей — ранят" (классическое правило для группы) ===
    battle.enemies.forEach((en, idx) => {
      if (idx === battle.target || en.stamina <= 0) return;
      const ee1 = d6(), ee2 = d6();
      const enemyP = ee1 + ee2 + en.mastery + battle.enemyMod;
      blog(`${en.name}: ${ee1}+${ee2}+${en.mastery} = ${enemyP} (доп.)`, '');
      if (enemyP > playerPow) {
        const kind = rollAttackKind();
        if (kind === 'miss') {
          blog(`✗ ${en.name} промахнулся (доп.)`, 'miss');
          state.stats.missesReceived++;
        } else if (kind === 'crit') {
          playerWasHit += 4;
          state.stats.critsReceived++;
          blog(`💥 ${en.name} нанёс КРИТ (доп.) −4`, 'crit');
        } else {
          playerWasHit += 2;
          blog(`✗ Вас задевает «${en.name}» −2`, 'dmg-in');
        }
      }
    });

    // Применяем урон
    if (playerDamage > 0) {
      target.stamina = Math.max(0, target.stamina - playerDamage);
      state.stats.damageDealt += playerDamage;
      Animations.shakeFighter(battle.target, false);
    }
    if (playerWasHit > 0) {
      state.stamina = Math.max(0, state.stamina - playerWasHit);
      state.stats.damageReceived += playerWasHit;
      State.log(`Вас ранили в бою (−${playerWasHit})`, 'dmg-in');
      Animations.shakeFighter(0, true);
    }

    // Объявление мёртвых
    battle.enemies.forEach((en, idx) => {
      if (en.stamina <= 0 && !en._announced) {
        blog(`☠ «${en.name}» побеждён!`, 'luck-good');
        en._announced = true;
        state.stats.enemiesKilled++;
        Animations.deathFighter(idx);
        Sound.play('death');
      }
    });

    // Переключим цель на живого
    if (battle.enemies[battle.target] && battle.enemies[battle.target].stamina <= 0) {
      const alive = battle.enemies.findIndex(e => e.stamina > 0);
      if (alive >= 0) battle.target = alive;
    }

    render();

    // Финал
    if (battle.enemies.every(e => e.stamina <= 0)) {
      blog('🏆 ПОБЕДА!', 'luck-good');
      battle.finished = true;
      State.log(`🏆 Победа в битве!`, 'dmg-out');
      state.stats.battlesWon++;
      // Помечаем эту битву как пройденную
      const key = battle.paraNum;
      if (key) {
        if (!state.battlesWonInPara[key]) state.battlesWonInPara[key] = [];
        if (!state.battlesWonInPara[key].includes(battle.battleIdx)) {
          state.battlesWonInPara[key].push(battle.battleIdx);
        }
      }
      Sound.play('victory');
      render();
    } else if (state.stamina <= 0) {
      blog('☠ Вы пали в бою.', 'luck-bad');
      battle.finished = true;
      state.stats.battlesLost++;
      render();
      if (!state.gameOver) Navigation.triggerGameOver();
    }
    UI.renderAll();
  }

  function useLuck() {
    if (!battle || !battle.luckPending) {
      UI.alertDialog(
        'Использовать удачу можно сразу <b>после удара</b> (когда вы или противник ранены).',
        { title: '🍀 Удача недоступна', icon: 'ℹ' }
      );
      return;
    }
    const state = State.get();
    if (state.luck <= 0) {
      UI.alertDialog('Ваша УДАЧА равна нулю.', { title: '🍀 Удача', icon: '⚠' });
      return;
    }
    state.stats.luckChecks++;
    const a = d6(), b = d6();
    const sum = a + b;
    const before = state.luck;
    const lucky = sum <= state.luck;
    state.luck = Math.max(0, state.luck - 1);
    if (lucky) state.stats.luckSuccesses++;
    const lp = battle.luckPending;
    if (lp.type === 'damage_out') {
      const en = battle.enemies[lp.target];
      if (lucky) {
        en.stamina = Math.max(0, en.stamina - 2);
        blog(`🍀 ${a}+${b}=${sum} ≤ ${before} — удачно! −2 врагу.`, 'luck-good');
      } else {
        en.stamina = Math.min(en.staminaMax, en.stamina + 1);
        blog(`💀 ${a}+${b}=${sum} > ${before} — неудача. +1 врагу.`, 'luck-bad');
      }
    } else {
      if (lucky) {
        state.stamina = Math.min(state.staminaMax, state.stamina + 1);
        blog(`🍀 ${a}+${b}=${sum} ≤ ${before} — удачно! Удар скользящий, +1 выносл.`, 'luck-good');
      } else {
        state.stamina = Math.max(0, state.stamina - 1);
        blog(`💀 ${a}+${b}=${sum} > ${before} — неудача. −1 выносл.`, 'luck-bad');
      }
    }
    battle.luckPending = null;
    Sound.play(lucky ? 'gain' : 'damage');
    render();
    UI.renderAll();
  }

  function flee() {
    if (!battle) return;
    UI.confirmDialog(
      `<p>Сбежать с поля боя?</p>
      <p style="color:#d87a6a">Противник нанесёт вам <b>гарантированный КРИТИЧЕСКИЙ удар</b> (−4 ВЫНОСЛ.).</p>
      <p style="color:#d87a6a">Вы также потеряете <b>−5 от МАКСИМАЛЬНОЙ ВЫНОСЛИВОСТИ</b> — восстановиться нельзя.</p>`,
      { title: '🏃 Бегство', icon: '⚠', okText: '🏃 Бежать', cancelText: 'Остаться', danger: true }
    ).then(ok => {
      if (!ok) return;
      doFlee();
    });
  }

  function doFlee() {
    const state = State.get();
    state.stats.battlesFleed++;

    // Сначала снижаем максимум выносливости на 5
    const oldMax = state.staminaMax;
    state.staminaMax = Math.max(1, state.staminaMax - 5);
    // Если текущая выносл. была выше нового макса — обрежем (но это не учтётся как урон от крита)
    if (state.stamina > state.staminaMax) state.stamina = state.staminaMax;

    // Затем — гарантированный крит от противника (−4)
    const target = battle.enemies.find(e => e.stamina > 0);
    if (target) {
      Animations.battleBanner('БЕГСТВО! КРИТ ВРАГА!', 'flee');
      Animations.shakeModal();
      Sound.play('crit');
      state.stamina = Math.max(0, state.stamina - 4);
      state.stats.damageReceived += 4;
      state.stats.critsReceived++;
      blog('💥 Противник наносит критический удар вдогонку! −4 выносл.', 'crit');
    }

    blog(`🏃 Бегство. Максимум выносливости: ${oldMax} → ${state.staminaMax} (необратимо).`, 'dmg-in');
    State.log('🏃 Сбежали из боя: −5 от макс, −4 крит', 'dmg-in');

    battle.finished = true;
    if (state.stamina <= 0 && !state.gameOver) {
      Navigation.triggerGameOver();
    }
    render();
    UI.renderAll();
  }

  function close() {
    const wasBattle = battle;
    battle = null;
    UI.hideOverlay('battleOverlay');
    // Если была победа — перерисуем параграф, чтобы показать бейдж "ПОБЕДА"
    const state = State.get();
    if (wasBattle && state && state.currentPara && !state.gameOver) {
      // Перерисовываем только в случае если параграф ещё открыт (не было автоперехода)
      const num = state.currentPara;
      // Откатим в history последнее значение, иначе goToPara запишет дубль
      const lastInHistory = state.history[state.history.length - 1];
      if (lastInHistory === num) state.history.pop();
      // pushHistory=false — не добавлять дубликат в историю
      Navigation.goToPara(num, false);
    }
  }

  return {
    start, isActive, isFinished, getCurrent,
    selectTarget, attack, useLuck, flee, close, render,
  };
})();
