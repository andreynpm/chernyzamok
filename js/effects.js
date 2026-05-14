/* === Effects module: интерактивные эффекты параграфов === */
window.Effects = (function() {
  'use strict';

  function meta(eff) {
    switch (eff.type) {
      case 'lose_stamina': return { cls: 'loss', icon: '💔', label: `Потеря выносливости: <b>−${eff.value}</b>` };
      case 'gain_stamina': return { cls: 'gain', icon: '💖', label: `Восстановление выносливости: <b>+${eff.value}</b>` };
      case 'lose_luck':    return { cls: 'loss', icon: '🍂', label: `Потеря удачи: <b>−${eff.value}</b>` };
      case 'gain_luck':    return { cls: 'gain', icon: '🍀', label: `Прибавка удачи: <b>+${eff.value}</b>` };
      case 'lose_mastery': return { cls: 'loss', icon: '⚔', label: `Потеря мастерства: <b>−${eff.value}</b>` };
      case 'gain_mastery': return { cls: 'gain', icon: '⚔', label: `Прибавка мастерства: <b>+${eff.value}</b>` };
      case 'lose_gold':    return { cls: 'loss', icon: '💰', label: `Заплатить: <b>−${eff.value} золотых</b>` };
      default: return { cls: 'gain', icon: '•', label: 'Эффект' };
    }
  }

  function makeCard(paraNum, idx, eff, appliedRecord) {
    const m = meta(eff);
    const card = document.createElement('div');
    card.className = 'effect-card ' + m.cls + (appliedRecord ? ' applied' : '');
    card.dataset.idx = idx;
    card.innerHTML = `
      <span class="ec-icon">${m.icon}</span>
      <div class="ec-text">
        ${m.label}
        <small>${eff.conditional ? '⚠ Условный (применяйте, только если по тексту это к вам относится)' : '➤ Применяется автоматически по сюжету'}</small>
      </div>
      <button class="apply-btn">${appliedRecord ? '✓ Применено' : 'Применить'}</button>
      <button class="undo-btn" style="display:${appliedRecord ? '' : 'none'}">⤺ Откатить</button>
    `;
    const applyBtn = card.querySelector('.apply-btn');
    const undoBtn = card.querySelector('.undo-btn');
    applyBtn.disabled = !!appliedRecord;
    applyBtn.onclick = () => { apply(paraNum, idx, eff); refreshCards(); };
    undoBtn.onclick = () => { undo(paraNum, idx); refreshCards(); };
    return card;
  }

  function apply(paraNum, idx, eff) {
    const state = State.get();
    if (!state.appliedEffects[paraNum]) state.appliedEffects[paraNum] = {};
    if (state.appliedEffects[paraNum][idx]) return;

    const before = {
      mastery: state.mastery, stamina: state.stamina, luck: state.luck,
      masteryMax: state.masteryMax, luckMax: state.luckMax, gold: state.gold
    };
    let actual = 0;
    const story = document.querySelector('.story');

    switch (eff.type) {
      case 'lose_stamina': {
        const newVal = Math.max(0, state.stamina - eff.value);
        actual = newVal - state.stamina;
        state.stamina = newVal;
        State.log(`💔 −${-actual} ВЫНОСЛИВОСТЬ (стало ${state.stamina})`, 'dmg-in');
        Animations.fxStat(`−${-actual}`, 'loss', story);
        Animations.flashLeftPanel('loss');
        Sound.play('damage');
        state.stats.damageReceived += -actual;
        if (state.stamina === 0 && !state.gameOver) setTimeout(() => Navigation.triggerGameOver(), 200);
        break;
      }
      case 'gain_stamina': {
        const newVal = Math.min(state.staminaMax, state.stamina + eff.value);
        actual = newVal - state.stamina;
        state.stamina = newVal;
        State.log(`💖 +${actual} ВЫНОСЛИВОСТЬ (стало ${state.stamina})`, 'dmg-out');
        Animations.fxStat(`+${actual}`, 'gain', story);
        Animations.flashLeftPanel('gain');
        Sound.play('gain');
        break;
      }
      case 'lose_luck': {
        const newVal = Math.max(0, state.luck - eff.value);
        actual = newVal - state.luck;
        state.luck = newVal;
        State.log(`🍂 −${-actual} УДАЧА (стало ${state.luck})`, 'luck-bad');
        Animations.fxStat(`−${-actual}🍀`, 'loss', story);
        Animations.flashLeftPanel('loss');
        Sound.play('weakness');
        break;
      }
      case 'gain_luck': {
        const newVal = state.luck + eff.value;
        actual = eff.value;
        state.luck = newVal;
        if (state.luck > state.luckMax) state.luckMax = state.luck;
        State.log(`🍀 +${actual} УДАЧА (стало ${state.luck})`, 'luck-good');
        Animations.fxStat(`+${actual}🍀`, 'gain', story);
        Animations.flashLeftPanel('gold');
        Sound.play('gain');
        break;
      }
      case 'lose_mastery': {
        const newVal = Math.max(0, state.mastery - eff.value);
        actual = newVal - state.mastery;
        state.mastery = newVal;
        State.log(`⚔ −${-actual} МАСТЕРСТВО (стало ${state.mastery})`, 'dmg-in');
        Animations.fxStat(`−${-actual}⚔`, 'loss', story);
        Animations.flashLeftPanel('loss');
        Sound.play('weakness');
        break;
      }
      case 'gain_mastery': {
        state.mastery += eff.value;
        if (state.mastery > state.masteryMax) state.masteryMax = state.mastery;
        actual = eff.value;
        State.log(`⚔ +${actual} МАСТЕРСТВО (стало ${state.mastery})`, 'dmg-out');
        Animations.fxStat(`+${actual}⚔`, 'gain', story);
        Animations.flashLeftPanel('gold');
        Sound.play('strength');
        break;
      }
      case 'lose_gold': {
        const newVal = Math.max(0, state.gold - eff.value);
        actual = newVal - state.gold;
        state.gold = newVal;
        State.log(`💰 −${-actual} золотых (осталось ${state.gold})`, 'dmg-in');
        Animations.fxStat(`−${-actual}💰`, 'loss', story);
        Animations.flashLeftPanel('gold');
        Sound.play('coin');
        state.stats.goldSpent += -actual;
        break;
      }
    }

    state.appliedEffects[paraNum][idx] = { type: eff.type, actual, before };
    UI.renderAll();
  }

  function undo(paraNum, idx) {
    const state = State.get();
    const rec = state.appliedEffects[paraNum] && state.appliedEffects[paraNum][idx];
    if (!rec) return;
    const b = rec.before;
    state.mastery = b.mastery;
    state.stamina = b.stamina;
    state.luck = b.luck;
    state.masteryMax = b.masteryMax;
    if (b.luckMax !== undefined) state.luckMax = b.luckMax;
    if (b.gold !== undefined) state.gold = b.gold;
    delete state.appliedEffects[paraNum][idx];
    if (Object.keys(state.appliedEffects[paraNum]).length === 0) {
      delete state.appliedEffects[paraNum];
    }
    State.log(`⤺ Откачен эффект`, 'info');
    UI.renderAll();
  }

  function refreshCards() {
    const state = State.get();
    if (!state) return;
    const num = state.currentPara;
    const wrap = document.querySelector('.effects-wrap');
    if (!wrap || !num) return;
    const paraEffects = State.getEFFECTS()[num] || [];
    const applied = state.appliedEffects[num] || {};
    const cards = wrap.querySelectorAll('.effect-card');
    cards.forEach((card, idx) => {
      const eff = paraEffects[idx];
      if (!eff) return;
      const isApplied = !!applied[idx];
      card.classList.toggle('applied', isApplied);
      const ab = card.querySelector('.apply-btn');
      const ub = card.querySelector('.undo-btn');
      ab.disabled = isApplied;
      ab.textContent = isApplied ? '✓ Применено' : 'Применить';
      ub.style.display = isApplied ? '' : 'none';
    });
  }

  function renderForPara(num) {
    const state = State.get();
    const story = document.getElementById('story');
    const paraEffects = State.getEFFECTS()[num];
    if (!paraEffects || paraEffects.length === 0) return;

    // Сначала auto-apply (если нужно), ПОТОМ создаём карточки.
    // Так карточки сразу появятся в правильном состоянии.
    if (state.autoApplyEffects && (!state.appliedEffects[num] || Object.keys(state.appliedEffects[num] || {}).length === 0)) {
      paraEffects.forEach((eff, idx) => {
        if (!eff.conditional) apply(num, idx, eff);
      });
    }

    const wrap = document.createElement('div');
    wrap.className = 'effects-wrap';
    wrap.style.cssText = 'margin-top:18px;border-top:2px dashed #8a6a3a;padding-top:14px';
    const heading = document.createElement('div');
    heading.style.cssText = 'color:#5a2810;font-weight:bold;font-size:13px;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;font-family:Cinzel,serif';
    heading.textContent = '⚜ Игровые эффекты в этом параграфе';
    wrap.appendChild(heading);

    const applied = state.appliedEffects[num] || {};
    paraEffects.forEach((eff, idx) => {
      wrap.appendChild(makeCard(num, idx, eff, applied[idx]));
    });
    story.appendChild(wrap);
  }

  function rollbackPara(num) {
    // Откатывает все эффекты параграфа (вызывается при «Назад»)
    const state = State.get();
    if (!state.appliedEffects[num]) return;
    const indices = Object.keys(state.appliedEffects[num]).map(Number).sort((a, b) => b - a);
    indices.forEach(idx => undo(num, idx));
  }

  return { meta, apply, undo, makeCard, refreshCards, renderForPara, rollbackPara };
})();
