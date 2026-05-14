/* === State module: игровое состояние и сохранения === */
window.State = (function() {
  'use strict';

  let state = null;
  let DATA = null;       // загружается main.js
  let EFFECTS = null;
  let INVENTORY = null;

  function defaultState() {
    return {
      mastery: 0, masteryMax: 0,
      stamina: 0, staminaMax: 0,
      luck: 0, luckMax: 0,
      gold: 15,
      weapon: 'меч',
      flask: 2, flaskMax: 2,
      spells: {},
      spellsMax: {},
      bag: [],
      flags: [],
      currentPara: null,
      history: [],          // стек предыдущих параграфов для «Назад»
      visited: {},          // { paraNum: visitCount } — все посещённые
      edges: {},            // { from -> [to1, to2, ...] } — известные переходы
      notes: '',
      log: [],
      nextBattleMods: { playerMod: 0, enemyMod: 0, autoCopy: false, autoFire: 0, note: '' },
      gameOver: false,
      victory: false,
      appliedEffects: {},   // { paraNum: { effIdx: { actual, before } } }
      autoApplyEffects: false,
      autoInventory: true,  // авто-добавление вещей
      battlesWonInPara: {}, // {paraNum: [idx1, idx2,...]} — какие битвы выиграны в каком параграфе
      // Статистика
      stats: {
        startTime: null,
        battles: 0,
        battlesWon: 0,
        battlesLost: 0,
        battlesFleed: 0,
        critsDealt: 0,
        critsReceived: 0,
        missesDealt: 0,
        missesReceived: 0,
        spellsUsed: {},
        diceRolled: 0,
        luckChecks: 0,
        luckSuccesses: 0,
        goldEarned: 0,
        goldSpent: 0,
        strongestEnemy: { name: '—', mastery: 0 },
        enemiesKilled: 0,
        damageReceived: 0,
        damageDealt: 0,
        flaskUses: 0,
      },
    };
  }

  function setData(paragraphs, effects, inventory) {
    DATA = paragraphs;
    EFFECTS = effects;
    INVENTORY = inventory;
  }

  function getDATA() { return DATA; }
  function getEFFECTS() { return EFFECTS; }
  function getINVENTORY() { return INVENTORY; }

  function get() { return state; }
  function set(s) { state = s; }
  function reset() { state = defaultState(); }
  function isReady() { return !!state; }

  function log(msg, cls) {
    if (!state) return;
    state.log.unshift({
      msg: msg,
      cls: cls || '',
      t: new Date().toLocaleTimeString().slice(0, 5)
    });
    if (state.log.length > 200) state.log.pop();
    UI.renderLog();
  }

  function adjustStat(stat, delta) {
    if (!state) return;
    const max = state[stat + 'Max'];
    state[stat] = Math.max(0, Math.min(max, state[stat] + delta));
    if (delta < 0 && stat === 'stamina') {
      log(`Потеря выносливости: ${-delta} (осталось ${state.stamina})`, 'dmg-in');
      state.stats.damageReceived += -delta;
    }
    if (delta > 0 && stat === 'stamina') {
      log(`+${delta} выносливости (стало ${state.stamina})`, 'dmg-out');
    }
    if (state.stamina === 0 && !state.gameOver) {
      Navigation.triggerGameOver();
    }
    UI.renderAll();
  }

  function adjustGold(delta) {
    if (!state) return;
    const newGold = Math.max(0, state.gold + delta);
    const actual = newGold - state.gold;
    state.gold = newGold;
    if (actual > 0) state.stats.goldEarned += actual;
    if (actual < 0) state.stats.goldSpent += -actual;
    if (delta) log(`Золото: ${delta > 0 ? '+' : ''}${delta} (всего ${state.gold})`, 'info');
    UI.renderAll();
  }

  function drinkFlask() {
    if (!state) return;
    if (state.flask <= 0) {
      UI.alertDialog('Ваша фляга <b>пуста</b>.', { title: '🍶 Фляга', icon: '⚠' });
      return;
    }
    state.flask--;
    state.stats.flaskUses++;
    state.stamina = Math.min(state.staminaMax, state.stamina + 2);
    log('🍶 Глоток из фляги (+2 выносливости)', 'dmg-out');
    Sound.play('flask');
    Animations.flashLeftPanel('gain');
    UI.renderAll();
  }

  function addFlag() {
    const inp = document.getElementById('newFlag');
    const v = inp.value.trim();
    if (!v || !state) return;
    state.flags.push(v);
    inp.value = '';
    UI.renderAll();
  }
  function removeFlag(i) {
    if (!state) return;
    state.flags.splice(i, 1);
    UI.renderAll();
  }

  function saveNotes() {
    if (!state) return;
    state.notes = document.getElementById('notes').value;
    autosave();
  }

  function autosave() {
    if (!state) return;
    try { localStorage.setItem('chernyzamok_auto', JSON.stringify(state)); }
    catch (e) {}
  }

  function loadAuto() {
    try {
      const saved = localStorage.getItem('chernyzamok_auto');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  }

  return {
    defaultState, setData, getDATA, getEFFECTS, getINVENTORY,
    get, set, reset, isReady,
    log, adjustStat, adjustGold, drinkFlask,
    addFlag, removeFlag, saveNotes,
    autosave, loadAuto,
  };
})();
