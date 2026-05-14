/* === Spells module: магия === */
window.Spells = (function() {
  'use strict';

  const SPELLS = [
    { id: 'levitation', name: 'Левитации', icon: '🪶', desc: 'Подняться в воздух и перелететь препятствие.' },
    { id: 'fire', name: 'Огня', icon: '🔥', desc: 'Огненный шар по врагам.' },
    { id: 'illusion', name: 'Иллюзии', icon: '👁', desc: 'Создать у врага иллюзию.' },
    { id: 'strength', name: 'Силы', icon: '💪', desc: '+2 к СИЛЕ УДАРА в бою.' },
    { id: 'weakness', name: 'Слабости', icon: '🌀', desc: '−2 к СИЛЕ УДАРА врага.' },
    { id: 'copy', name: 'Копии', icon: '👥', desc: 'Создаёт копию противника.' },
    { id: 'healing', name: 'Исцеления', icon: '💚', desc: '+8 ВЫНОСЛИВОСТИ (не в бою).' },
    { id: 'swimming', name: 'Плавания', icon: '🏊', desc: 'Переплыть водную преграду.' },
  ];

  function getById(id) { return SPELLS.find(s => s.id === id); }
  function all() { return SPELLS; }

  const EFFECT_DESC = {
    healing: 'Восстановит +8 ВЫНОСЛИВОСТИ (но не выше максимума). Нельзя в бою.',
    strength: 'Прибавит +2 к вашей СИЛЕ УДАРА в следующей битве.',
    weakness: 'Отнимет −2 от СИЛЫ УДАРА врага в следующей битве.',
    fire: 'В следующей битве нанесёт врагу −4 выносливости огненным шаром.',
    copy: 'В следующей битве создаст Копию первого противника, она сразится за вас.',
    levitation: 'Будет помечено как использованное (применяется по сюжету).',
    illusion: 'Будет помечено как использованное (применяется по сюжету).',
    swimming: 'Будет помечено как использованное (применяется по сюжету).',
  };

  function use(id) {
    const state = State.get();
    if (!state || state.gameOver) return;
    const left = state.spells[id] || 0;
    if (left <= 0) return;
    const sp = getById(id);

    // Исцеление нельзя в бою
    if (id === 'healing' && Battle.isActive() && !Battle.isFinished()) {
      UI.alertDialog(
        'Заклятие <b>Исцеления</b> нельзя применять во время битвы.<br><br>Используйте его до начала боя или после.',
        { title: 'Нельзя использовать сейчас', icon: '⚠' }
      );
      return;
    }

    // Стилизованное подтверждение
    UI.confirmDialog(
      `<div style="text-align:center;margin-bottom:12px">
        <span style="font-size:48px">${sp.icon}</span>
      </div>
      <p style="text-align:center;margin:8px 0">Использовать заклятие <b style="color:var(--gold-bright);font-family:'Cinzel',serif;letter-spacing:0.05em">${sp.name}</b>?</p>
      <p style="font-style:italic;color:var(--text);text-align:center">${EFFECT_DESC[id] || ''}</p>
      <p style="text-align:center;color:var(--text-dim);font-size:14px;margin-top:12px">
        Останется использований: <b style="color:var(--gold-bright)">${left - 1}</b> из <b>${state.spellsMax[id] || 0}</b>
      </p>`,
      {
        title: '📜 Заклятие',
        okText: '✨ Использовать',
        cancelText: 'Отмена',
      }
    ).then(confirmed => {
      if (!confirmed) return;
      applySpell(id, sp, left);
    });
  }

  function applySpell(id, sp, left) {
    const state = State.get();
    state.spells[id] = left - 1;
    state.stats.spellsUsed[id] = (state.stats.spellsUsed[id] || 0) + 1;

    // Анимация + звук
    const fxFn = Animations.SPELL_FX[id];
    if (fxFn) fxFn();
    const SOUND_MAP = {
      fire: 'fire', levitation: 'wind', illusion: 'illusion',
      strength: 'strength', weakness: 'weakness', copy: 'copy',
      healing: 'heal', swimming: 'water'
    };
    Sound.play(SOUND_MAP[id]);

    // Применяем эффект
    switch (id) {
      case 'healing': {
        const heal = Math.min(8, state.staminaMax - state.stamina);
        state.stamina += heal;
        State.log(`✨ Заклятие Исцеления: +${heal} выносливости`, 'dmg-out');
        break;
      }
      case 'strength': {
        state.nextBattleMods.playerMod += 2;
        state.nextBattleMods.note = (state.nextBattleMods.note ? state.nextBattleMods.note + ', ' : '') + 'Сила (+2 вам)';
        State.log(`✨ Заклятие Силы: +2 к СУ в следующем бою`, 'info');
        break;
      }
      case 'weakness': {
        state.nextBattleMods.enemyMod -= 2;
        state.nextBattleMods.note = (state.nextBattleMods.note ? state.nextBattleMods.note + ', ' : '') + 'Слабость (−2 врагу)';
        State.log(`✨ Заклятие Слабости: −2 к СУ врага в следующем бою`, 'info');
        break;
      }
      case 'fire': {
        state.nextBattleMods.autoFire += 4;
        state.nextBattleMods.note = (state.nextBattleMods.note ? state.nextBattleMods.note + ', ' : '') + 'Огонь (−4 врагу)';
        State.log(`✨ Заклятие Огня готово: −4 врагу в следующем бою`, 'info');
        break;
      }
      case 'copy': {
        state.nextBattleMods.autoCopy = true;
        state.nextBattleMods.note = (state.nextBattleMods.note ? state.nextBattleMods.note + ', ' : '') + 'Копия';
        State.log(`✨ Заклятие Копии: ваша Копия сразится с врагом`, 'info');
        break;
      }
      default:
        State.log(`✨ Использовано заклятие ${sp.name}`, 'info');
    }

    Navigation.refreshBattleTip();
    UI.renderAll();
  }

  return { all, getById, use };
})();
