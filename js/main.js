/* === Main module: UI и точка входа === */
window.UI = (function() {
  'use strict';

  let pickStart = null;

  // ===== Рендеринг панелей =====
  function renderAll() {
    const state = State.get();
    if (!state) return;
    document.getElementById('mastery').textContent = state.mastery;
    document.getElementById('masteryMax').textContent = state.masteryMax;
    document.getElementById('stamina').textContent = state.stamina;
    document.getElementById('staminaMax').textContent = state.staminaMax;
    document.getElementById('luck').textContent = state.luck;
    document.getElementById('luckMax').textContent = state.luckMax;
    document.getElementById('gold').textContent = state.gold;
    document.getElementById('weapon').textContent = state.weapon;

    // Фляга
    const dots = document.getElementById('flaskDots');
    dots.innerHTML = '';
    for (let i = 0; i < state.flaskMax; i++) {
      const d = document.createElement('div');
      d.className = 'flask-dot' + (i >= state.flask ? ' used' : '');
      dots.appendChild(d);
    }

    // Заклятия
    const sl = document.getElementById('spellList');
    let totalUses = 0, usedUses = 0;
    sl.innerHTML = Spells.all().filter(s => state.spellsMax[s.id]).map(s => {
      const left = state.spells[s.id] || 0;
      const max = state.spellsMax[s.id] || 0;
      totalUses += max;
      usedUses += (max - left);
      return `<div class="spell ${left === 0 ? 'used' : ''}" onclick="Spells.use('${s.id}')" title="${s.desc}">
        <span class="spell-icon">${s.icon}</span>
        <span class="spell-name">${s.name}</span>
        <span class="spell-uses-badge">${left}/${max}</span>
      </div>`;
    }).join('') || '<div class="help-text">Заклятий нет.</div>';
    document.getElementById('spellsUsed').textContent = usedUses;
    document.getElementById('spellsTotal').textContent = totalUses;

    // Мешок
    const bag = document.getElementById('bag');
    bag.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const slot = document.createElement('div');
      if (state.bag[i]) {
        slot.className = 'bag-slot';
        slot.innerHTML = `<span>${escapeHtml(state.bag[i])}</span><button onclick="Inventory.removeItem(${i})">×</button>`;
      } else {
        slot.className = 'bag-slot empty';
        slot.textContent = 'пусто';
      }
      bag.appendChild(slot);
    }

    // Флаги
    const fl = document.getElementById('flagList');
    fl.innerHTML = state.flags.length === 0
      ? '<div class="help-text">Пока ничего нет.</div>'
      : state.flags.map((f, i) => `<div class="flag-item"><span>${escapeHtml(f)}</span><button onclick="State.removeFlag(${i})">×</button></div>`).join('');

    // Заметки
    document.getElementById('notes').value = state.notes;

    State.autosave();
  }

  function renderLog() {
    const state = State.get();
    if (!state) return;
    const el = document.getElementById('log');
    el.innerHTML = state.log.map(e =>
      `<div class="log-entry ${e.cls}"><span class="t">${e.t}</span> ${e.msg}</div>`
    ).join('');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  }

  // ===== Старт новой игры =====
  function startNewGame() {
    pickStart = { mastery: null, stamina: null, luck: null, flask: null, spells: {} };
    const picker = document.getElementById('spellPicker');
    picker.innerHTML = Spells.all().map(s => `
      <div style="display:flex;align-items:center;gap:6px;padding:6px 8px;background:rgba(0,0,0,0.2);border:1px solid var(--border);font-size:13px" title="${s.desc}">
        <span style="font-size:18px">${s.icon}</span>
        <span style="flex:1">${s.name}</span>
        <button class="small" onclick="UI.adjustPick('${s.id}', -1)">−</button>
        <span id="pickCount_${s.id}" style="min-width:18px;text-align:center;font-family:Cinzel,serif;color:var(--gold-bright)">0</span>
        <button class="small" onclick="UI.adjustPick('${s.id}', +1)">+</button>
      </div>
    `).join('');
    document.getElementById('rollMastery').textContent = '—';
    document.getElementById('rollStamina').textContent = '—';
    document.getElementById('rollLuck').textContent = '—';
    document.getElementById('rollFlask').textContent = '—';
    document.getElementById('pickedTotal').textContent = '0';
    showOverlay('startOverlay');
  }

  function rollStat(which) {
    const d6 = () => 1 + Math.floor(Math.random() * 6);
    const d4 = () => 1 + Math.floor(Math.random() * 4);
    let v;
    if (which === 'mastery') {
      v = d6() + 6; pickStart.mastery = v;
      document.getElementById('rollMastery').textContent = v;
    }
    if (which === 'stamina') {
      v = d6() + d6() + 12; pickStart.stamina = v;
      document.getElementById('rollStamina').textContent = v;
    }
    if (which === 'luck') {
      v = d6() + 6; pickStart.luck = v;
      document.getElementById('rollLuck').textContent = v;
    }
    if (which === 'flask') {
      // 1d4 + 1, диапазон 2-5; и шанс +1 (для редких 6)
      v = Math.max(2, Math.min(6, d4() + 1));
      pickStart.flask = v;
      document.getElementById('rollFlask').textContent = v;
    }
    Sound.play('dice');
  }
  function rollAllStats() {
    rollStat('mastery'); rollStat('stamina'); rollStat('luck'); rollStat('flask');
  }

  function adjustPick(id, delta) {
    const cur = pickStart.spells[id] || 0;
    const total = Object.values(pickStart.spells).reduce((a, b) => a + b, 0);
    if (delta > 0 && total >= 10) return;
    const next = Math.max(0, cur + delta);
    if (next === 0) delete pickStart.spells[id]; else pickStart.spells[id] = next;
    document.getElementById(`pickCount_${id}`).textContent = pickStart.spells[id] || 0;
    document.getElementById('pickedTotal').textContent =
      Object.values(pickStart.spells).reduce((a, b) => a + b, 0);
  }

  function confirmStart() {
    if (pickStart.mastery == null || pickStart.stamina == null ||
        pickStart.luck == null || pickStart.flask == null) {
      UI.alertDialog(
        'Сначала бросьте кубики для <b>всех характеристик</b> (мастерство, выносливость, удача, фляга).',
        { title: '🎲 Не все кубики брошены', icon: '⚠' }
      );
      return;
    }
    const total = Object.values(pickStart.spells).reduce((a, b) => a + b, 0);
    if (total === 0) {
      UI.confirmDialog(
        'Вы не выбрали ни одного заклятия. Без них пройти книгу будет сложнее.<br><br>Всё равно продолжить?',
        { title: '📜 Без заклятий?', icon: '⚠', okText: 'Продолжить без заклятий', cancelText: 'Вернуться' }
      ).then(ok => {
        if (ok) doConfirmStart();
      });
      return;
    }
    doConfirmStart();
  }

  function doConfirmStart() {
    State.reset();
    const state = State.get();
    state.mastery = state.masteryMax = pickStart.mastery;
    state.stamina = state.staminaMax = pickStart.stamina;
    state.luck = state.luckMax = pickStart.luck;
    state.flask = state.flaskMax = pickStart.flask;
    state.spells = { ...pickStart.spells };
    state.spellsMax = { ...pickStart.spells };
    state.autoApplyEffects = !!document.getElementById('autoApplyChk').checked;
    state.autoInventory = !!document.getElementById('autoInventoryChk').checked;
    state.stats.startTime = Date.now();
    hideOverlay('startOverlay');
    State.log('Игра начата. Удачи в Зачарованном лесу!', 'info');
    // Трекаем старт игры
    try {
      Analytics.track('game_start', {
        mastery: state.mastery,
        stamina: state.staminaMax,
        luck: state.luck,
        flask: state.flaskMax,
        spellsCount: Object.values(state.spells).reduce((a, b) => a + b, 0),
        autoApply: state.autoApplyEffects,
        autoInv: state.autoInventory,
      });
    } catch (e) {}
    Navigation.goToPara('1');
    renderAll();
  }

  // ===== Удача (отдельная проверка) =====
  function checkLuckPopup() {
    const state = State.get();
    if (!state) return;
    document.getElementById('luckResult').textContent = `Текущая удача: ${state.luck}`;
    document.getElementById('luckDie1').textContent = '?';
    document.getElementById('luckDie2').textContent = '?';
    showOverlay('luckOverlay');
  }
  function rollLuckCheck() {
    const state = State.get();
    if (state.luck <= 0) {
      document.getElementById('luckResult').textContent = 'Удача равна нулю — вы неудачливы.';
      State.log('🍀 Проверка удачи: 0 — неудачливы', 'luck-bad');
      return;
    }
    const d6 = () => 1 + Math.floor(Math.random() * 6);
    const a = d6(), b = d6();
    state.stats.diceRolled += 2;
    state.stats.luckChecks++;
    const e1 = document.getElementById('luckDie1');
    e1.classList.add('rolling'); e1.textContent = a;
    const e2 = document.getElementById('luckDie2');
    e2.classList.add('rolling'); e2.textContent = b;
    setTimeout(() => { e1.classList.remove('rolling'); e2.classList.remove('rolling'); }, 550);
    Sound.play('dice');
    const sum = a + b;
    const lucky = sum <= state.luck;
    const before = state.luck;
    state.luck = Math.max(0, state.luck - 1);
    if (lucky) state.stats.luckSuccesses++;
    const txt = `${a}+${b}=${sum} ${lucky ? '≤' : '>'} ${before} → ${lucky ? 'УДАЧЛИВЫ' : 'НЕУДАЧЛИВЫ'} (удача стала ${state.luck})`;
    document.getElementById('luckResult').innerHTML =
      `<span style="color:${lucky ? 'var(--green-bright)' : 'var(--blood-bright)'};font-weight:bold">${txt}</span>`;
    State.log(`🍀 ${txt}`, lucky ? 'luck-good' : 'luck-bad');
    Sound.play(lucky ? 'gain' : 'damage');
    renderAll();
  }

  // ===== Свободный бросок =====
  function rollDicePopup() {
    document.getElementById('freeDie1').textContent = '?';
    document.getElementById('freeDie2').textContent = '?';
    document.getElementById('freeDiceResult').textContent = 'Сумма: —';
    showOverlay('diceOverlay');
  }
  function rollFree(n) {
    const d6 = () => 1 + Math.floor(Math.random() * 6);
    const state = State.get();
    if (state) state.stats.diceRolled += n;
    const a = d6();
    const b = n === 2 ? d6() : null;
    const e1 = document.getElementById('freeDie1');
    const e2 = document.getElementById('freeDie2');
    e1.classList.add('rolling'); e1.textContent = a;
    if (b !== null) { e2.classList.add('rolling'); e2.textContent = b; }
    else { e2.textContent = '—'; }
    setTimeout(() => { e1.classList.remove('rolling'); e2.classList.remove('rolling'); }, 550);
    Sound.play('dice');
    const sum = a + (b || 0);
    document.getElementById('freeDiceResult').textContent =
      n === 1 ? `Выпало: ${a}` : `Сумма: ${sum} (${a}+${b})`;
    State.log(`🎲 Бросок: ${n === 1 ? a : a + '+' + b + '=' + sum}`, 'info');
  }

  // ===== Сохранение / загрузка =====
  function saveGame() {
    const state = State.get();
    if (!state) return;
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cherny_zamok_save_p${state.currentPara || 0}.json`;
    a.click();
    URL.revokeObjectURL(url);
    State.log('💾 Сохранено в файл', 'info');
  }
  function loadGame() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json';
    inp.onchange = e => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = ev => {
        try {
          const s = JSON.parse(ev.target.result);
          State.set(s);
          renderAll();
          if (s.currentPara) Navigation.goToPara(s.currentPara, false);
          State.log('📂 Сохранение загружено', 'info');
          // Скроем оверлеи
          ['gameOverOverlay','victoryOverlay'].forEach(id => hideOverlay(id));
        } catch (er) {
          UI.alertDialog(
            `Не удалось прочитать файл сохранения:<br><b>${er.message}</b>`,
            { title: '⚠ Ошибка загрузки', icon: '❌' }
          );
        }
      };
      r.readAsText(f);
    };
    inp.click();
  }
  function restartGame() {
    UI.confirmDialog(
      'Начать игру заново? <b>Текущий прогресс будет потерян.</b>',
      { title: '↻ Начать заново', icon: '⚠', okText: '↻ Начать заново', cancelText: 'Отмена', danger: true }
    ).then(ok => {
      if (!ok) return;
      try { localStorage.removeItem('chernyzamok_auto'); } catch (e) {}
      location.reload();
    });
  }

  // Возврат на главный экран после Game Over / Victory.
  // Без подтверждения — текущая игра уже завершена.
  function startFreshGame() {
    try { localStorage.removeItem('chernyzamok_auto'); } catch (e) {}
    // Закрываем все возможные оверлеи
    ['gameOverOverlay', 'victoryOverlay', 'treeOverlay', 'statsOverlay', 'helpOverlay', 'startOverlay'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
    State.reset();
    // Возвращаем стартовый экран приветствия
    const story = document.getElementById('story');
    story.innerHTML = `
      <h2>Добро пожаловать!</h2>
      <p>Перед вами интерактивная книга-игра «Подземелья Чёрного замка» Дмитрия Браславского.</p>
      <p>Чтобы начать, нажмите кнопку <strong>«Начать путешествие»</strong> ниже — вы бросите кубики, чтобы определить характеристики, и выберете заклятия.</p>
      <div class="notice">В этом приложении автоматизированы все игровые механики:
      кубики, бои с одним и несколькими врагами, шанс крита (15%) и промаха (15%),
      проверки удачи, заклятия, мешок, фляга. Сюжет и решения остаются такими же,
      как в книге.</div>
      <p style="text-align:center;margin-top:24px">
        <button class="primary" style="font-size:14px;padding:12px 28px;letter-spacing:0.15em" onclick="UI.startNewGame()">
          ⚔ Начать путешествие ⚔
        </button>
      </p>
    `;
    document.getElementById('currentPara').textContent = '—';
    UI.renderAll();
  }

  // Алиас, под который написана разметка
  const goToHome = startFreshGame;

  // ===== Правила (под текущую реализацию приложения) =====
  function showHelp() {
    // Авторское предисловие из data/paragraphs.json (intro секций)
    const intro = (State.getDATA() && State.getDATA().intro) || [];
    let originalRules = '';
    if (intro.length > 0) {
      originalRules = `
<details style="margin-top:24px;border-top:1px solid var(--border);padding-top:14px">
  <summary style="cursor:pointer;font-family:'Cinzel',serif;font-size:14px;color:var(--gold-bright);letter-spacing:0.08em;text-transform:uppercase;padding:8px 0;outline:none;list-style:none">
    📜 Авторские правила (Дмитрий Браславский)
    <span style="font-size:11px;color:var(--text-dim);margin-left:8px;font-style:italic;text-transform:none;letter-spacing:0">— нажмите чтобы развернуть</span>
  </summary>
  <div style="margin-top:14px;padding:14px 18px;background:rgba(0,0,0,0.25);border-left:3px solid var(--gold-dim);font-style:normal">
    ${intro.map(s =>
      `<h4 style="color:var(--gold-bright);margin:14px 0 6px 0;font-size:13px">${escapeHtml(s.title)}</h4>${s.html}`
    ).join('')}
  </div>
</details>`;
    }

    const html = `
<h3 style="color:var(--gold-bright);margin-bottom:6px">⚔ Характеристики</h3>
<p>У вашего героя три основные характеристики, которые определяются броском кубиков при создании:</p>
<ul style="line-height:1.8">
<li><b>МАСТЕРСТВО</b> (1d6 + 6, всего 7–12) — боевое умение. Прибавляется к броску в каждой схватке.</li>
<li><b>ВЫНОСЛИВОСТЬ</b> (2d6 + 12, всего 14–24) — здоровье и силы. Если падает до 0 — игра окончена.</li>
<li><b>УДАЧА</b> (1d6 + 6, всего 7–12) — везение. Тратится при проверках удачи и в бою.</li>
</ul>
<p>Также вы получаете <b>15 золотых</b>, <b>меч</b> и <b>флягу</b> (2–6 глотков, по 1d4+1). Каждый глоток фляги восстанавливает 2 ВЫНОСЛИВОСТИ.</p>

<h3 style="color:var(--gold-bright);margin-top:18px">📜 Заклятия</h3>
<p>На старте можно выбрать до <b>10 заклятий</b> (любых, в любом количестве). Доступны 8 видов — каждое расходуется при использовании:</p>
<ul style="line-height:1.7">
<li>🔥 <b>Огня</b> — в следующей битве: −4 ВЫНОСЛ. первому врагу до начала схватки</li>
<li>🪶 <b>Левитации</b> — преодолеть препятствие по сюжету</li>
<li>👁 <b>Иллюзии</b> — обмануть врага по сюжету</li>
<li>✊ <b>Силы</b> — +2 к вашей СИЛЕ УДАРА в следующем бою</li>
<li>🥀 <b>Слабости</b> — −2 к СИЛЕ УДАРА врага в следующем бою</li>
<li>👥 <b>Копии</b> — создаёт двойника, который сражается за вас в следующей битве</li>
<li>💚 <b>Исцеления</b> — восстанавливает +8 ВЫНОСЛИВОСТИ (нельзя в бою)</li>
<li>💧 <b>Плавания</b> — переплыть водную преграду по сюжету</li>
</ul>

<h3 style="color:var(--gold-bright);margin-top:18px">⚔ Бой</h3>
<p>В каждом раунде вы и противник бросаете по 2 кубика и прибавляете своё МАСТЕРСТВО — это <b>СИЛА УДАРА (СУ)</b>. У кого СУ выше — тот наносит удар.</p>
<p>Затем бросается <b>d100</b> для определения характера удара:</p>
<ul style="line-height:1.7">
<li><b>1–15</b> — <span style="color:#aaa">ПРОМАХ</span> (атака не наносит урон)</li>
<li><b>16–85</b> — обычный удар (−2 ВЫНОСЛ.)</li>
<li><b>86–100</b> — <span style="color:var(--gold-bright)">КРИТ ×2</span> (−4 ВЫНОСЛ.)</li>
</ul>
<p>Можно нажать <b>«Удача»</b> сразу после удара, чтобы усилить или ослабить его. Бросаются 2 кубика — если сумма ≤ ваша УДАЧА, эффект усиливается (+2 врагу или +1 вам). Иначе — наоборот. После проверки УДАЧА уменьшается на 1.</p>
<p><b>«Бежать»</b> — выйти из боя ценой потерь: <b>−5</b> от МАКСИМАЛЬНОЙ ВЫНОСЛИВОСТИ (необратимо!) и <b>гарантированный КРИТ от противника</b> вдогонку (−4 ВЫНОСЛ).</p>
<p>После победы у блока битвы появится отметка <b>«✓ ПОБЕДА»</b>, и кнопку можно использовать снова — например, для тренировки или после изменения статов.</p>

<h3 style="color:var(--gold-bright);margin-top:18px">🍀 Проверка удачи</h3>
<p>Бросается 2d6. Если сумма ≤ текущей УДАЧА — вы удачливы. Удача всегда уменьшается на 1 после проверки (даже при успехе).</p>

<h3 style="color:var(--gold-bright);margin-top:18px">🎒 Мешок и инвентарь</h3>
<p>В мешке помещается до <b>7 предметов</b>. Когда параграф предлагает что-то взять, под текстом появляются <b>карточки находок</b>:</p>
<ul style="line-height:1.7">
<li><b>Автоматические</b> (➤) — добавляются в мешок сразу при заходе в параграф (если включена опция «Авто-добавлять предметы»)</li>
<li><b>Условные</b> (⚠) — нужно нажать «Взять», если по тексту вы решили подобрать вещь</li>
</ul>
<p>Когда ссылка требует определённого предмета или заклятия, она помечается <b>🔒</b>. Если у вас всё нужное есть — ссылка зелёная, при клике предмет/заклятие тратится автоматически (если расходный).</p>

<h3 style="color:var(--gold-bright);margin-top:18px">🗺 Карта пути</h3>
<p>Все посещённые параграфы образуют видимую цепочку. Туман войны скрывает соседние ссылки до их посещения. После победы или гибели карта раскрывается полностью.</p>

<h3 style="color:var(--gold-bright);margin-top:18px">💾 Сохранение</h3>
<p>Игра автоматически сохраняется после каждого действия. Можно также сохранять/загружать в JSON-файл (кнопки в шапке).</p>

<h3 style="color:var(--gold-bright);margin-top:18px">⚙ Дополнительные функции</h3>
<ul style="line-height:1.7">
<li><b>🎲 Кубики</b> — свободный бросок 1d6 или 2d6</li>
<li><b>← Назад</b> — вернуться на предыдущий параграф (эффекты автоматически откатываются)</li>
<li><b>Ручное управление статами</b> — кнопками + и − слева, если что-то по сюжету не учтено автоматически</li>
<li><b>Метки</b> — флаги/состояния (например, «знаю пароль», «оборотень дружелюбен»)</li>
<li><b>Заметки</b> — место для ваших записей</li>
<li><b>📊 Статистика</b> — итоги прохождения с разбивкой по битвам, заклятиям, кубикам</li>
</ul>

<p style="margin-top:18px;padding:10px 14px;background:rgba(200,155,60,0.1);border-left:3px solid var(--gold);font-style:italic">
Большинство игровых эффектов автоматизировано, но вы всегда можете править характеристики и инвентарь вручную, если что-то по сюжету не было распознано парсером.
</p>

${originalRules}
    `;
    document.getElementById('helpContent').innerHTML = html;
    showOverlay('helpOverlay');
    // Esc закрывает правила
    const closeOnEsc = (e) => {
      if (e.key === 'Escape') {
        hideOverlay('helpOverlay');
        document.removeEventListener('keydown', closeOnEsc);
      }
    };
    document.addEventListener('keydown', closeOnEsc);
  }

  // ===== Дерево =====
  function showTree() { Tree.show(); }
  function hideTree() { Tree.hide(); }

  // ===== Статистика =====
  function showStats() {
    document.getElementById('statsContent').innerHTML = Stats.renderFull();
    showOverlay('statsOverlay');
  }

  // ===== Музыка / звук =====
  function toggleMusic() { Music.toggle(); }
  function toggleMusicSize() { Music.toggleSize(); }
  function toggleSound() {
    Sound.setEnabled(!Sound.isEnabled());
    const btn = document.getElementById('soundBtn');
    btn.textContent = Sound.isEnabled() ? '🔔 Звуки ✓' : '🔕 Звуки';
    btn.style.background = Sound.isEnabled()
      ? 'linear-gradient(180deg, #6a8a3a, #4a6a1a)' : '';
    if (Sound.isEnabled()) Sound.play('gain');
  }

  // ===== Утилиты =====
  function showOverlay(id) { document.getElementById(id).classList.remove('hidden'); }
  function hideOverlay(id) { document.getElementById(id).classList.add('hidden'); }

  function manualGoto() { Navigation.manualGoto(); }

  // ===== Стилизованные попапы (заменяют alert/confirm) =====
  function alertDialog(message, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'overlay';
      overlay.style.zIndex = '300';
      overlay.innerHTML = `
        <div class="modal" style="max-width:480px;text-align:center">
          ${opts.icon ? `<div style="font-size:48px;margin:6px 0">${opts.icon}</div>` : ''}
          ${opts.title ? `<h2>${escapeHtml(opts.title)}</h2>` : ''}
          <div class="dialog-message" style="font-size:16px;line-height:1.6;margin:14px 0;color:var(--text-bright);font-family:'Lora',serif">${message}</div>
          <div style="display:flex;gap:10px;justify-content:center;margin-top:18px">
            <button class="primary" data-act="ok" style="min-width:120px">${opts.okText || 'ОК'}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const close = () => { overlay.remove(); resolve(true); };
      overlay.querySelector('[data-act="ok"]').onclick = close;
      overlay.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') close(); });
      // Фокус на кнопку
      setTimeout(() => overlay.querySelector('[data-act="ok"]').focus(), 30);
    });
  }

  function confirmDialog(message, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'overlay';
      overlay.style.zIndex = '300';
      const dangerous = opts.danger ? 'danger' : 'primary';
      overlay.innerHTML = `
        <div class="modal" style="max-width:520px">
          ${opts.icon ? `<div style="font-size:48px;margin:6px 0;text-align:center">${opts.icon}</div>` : ''}
          ${opts.title ? `<h2 style="text-align:center">${escapeHtml(opts.title)}</h2>` : ''}
          <div class="dialog-message" style="font-size:16px;line-height:1.65;margin:14px 0;color:var(--text-bright);font-family:'Lora',serif">${message}</div>
          <div style="display:flex;gap:10px;justify-content:center;margin-top:20px;flex-wrap:wrap">
            <button class="${dangerous}" data-act="ok" style="min-width:140px">${opts.okText || '✓ Подтвердить'}</button>
            <button data-act="cancel" style="min-width:140px">${opts.cancelText || 'Отмена'}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const close = (val) => { overlay.remove(); resolve(val); };
      overlay.querySelector('[data-act="ok"]').onclick = () => close(true);
      overlay.querySelector('[data-act="cancel"]').onclick = () => close(false);
      // Esc — отмена, Enter — ОК
      const onKey = (e) => {
        if (e.key === 'Escape') close(false);
        if (e.key === 'Enter') close(true);
      };
      document.addEventListener('keydown', onKey, { once: true });
      setTimeout(() => overlay.querySelector('[data-act="ok"]').focus(), 30);
    });
  }

  return {
    renderAll, renderLog,
    startNewGame, rollStat, rollAllStats, adjustPick, confirmStart,
    checkLuckPopup, rollLuckCheck, rollDicePopup, rollFree,
    saveGame, loadGame, restartGame, startFreshGame, goToHome, showHelp,
    showTree, hideTree, showStats,
    toggleMusic, toggleMusicSize, toggleSound,
    showOverlay, hideOverlay, manualGoto,
    alertDialog, confirmDialog,
  };
})();

// === Точка входа: загрузка данных и инициализация ===
(async function init() {
  try {
    // Загружаем все JSON параллельно
    const [paragraphs, effects, inventory] = await Promise.all([
      fetch('data/paragraphs.json').then(r => r.json()),
      fetch('data/effects.json').then(r => r.json()),
      fetch('data/inventory.json').then(r => r.json()),
    ]);
    State.setData(paragraphs, effects, inventory);

    // Инициализация звука
    Sound.init();
    document.getElementById('soundBtn').textContent =
      Sound.isEnabled() ? '🔔 Звуки ✓' : '🔕 Звуки';
    if (Sound.isEnabled()) {
      document.getElementById('soundBtn').style.background =
        'linear-gradient(180deg, #6a8a3a, #4a6a1a)';
    } else {
      document.getElementById('soundBtn').style.background = '';
    }

    // Инициализация аналитики (отправит session_start на бэкенд)
    try { Analytics.init(); } catch (e) { console.warn('Analytics init failed:', e); }

    // Слушатели на инпутах
    document.getElementById('gotoInput').addEventListener('keydown', e => {
      if (e.key === 'Enter') Navigation.manualGoto();
    });
    document.getElementById('newItem').addEventListener('keydown', e => {
      if (e.key === 'Enter') Inventory.addManualItem();
    });
    document.getElementById('newFlag').addEventListener('keydown', e => {
      if (e.key === 'Enter') State.addFlag();
    });
    document.getElementById('backBtn').onclick = () => Navigation.back();

    // Загрузка автосохранения
    const saved = State.loadAuto();
    if (saved && saved.currentPara) {
      const restore = await UI.confirmDialog(
        `Найдено автосохранение на <b>параграфе §${saved.currentPara}</b>.<br><br>Загрузить его и продолжить игру?`,
        { title: '💾 Автосохранение', icon: '📂', okText: '📂 Загрузить', cancelText: 'Начать заново' }
      );
      if (restore) {
        State.set(saved);
        UI.renderAll();
        Navigation.goToPara(saved.currentPara, false);
      } else {
        try { localStorage.removeItem('chernyzamok_auto'); } catch (e) {}
      }
    }

    // Предложение прочитать правила при первом заходе
    let firstVisit = false;
    try {
      firstVisit = !localStorage.getItem('chernyzamok_visited');
      if (firstVisit) localStorage.setItem('chernyzamok_visited', '1');
    } catch (e) { firstVisit = false; }
    if (firstVisit && !State.isReady()) {
      // ждём пока другие диалоги отыграют
      setTimeout(async () => {
        const wantHelp = await UI.confirmDialog(
          `<p style="text-align:center;margin:8px 0">Добро пожаловать в книгу-игру!</p>
          <p style="text-align:center">Прежде чем отправиться в путешествие, рекомендуем ознакомиться с правилами:</p>
          <ul style="line-height:1.7;margin:14px 0">
            <li>Как работают характеристики и кубики</li>
            <li>Бои с критами, промахами, бегством</li>
            <li>Заклятия и их эффекты</li>
            <li>Инвентарь и автоматизация</li>
          </ul>
          <p style="text-align:center;color:var(--text-dim);font-style:italic;margin-top:12px">Это займёт всего пару минут.</p>`,
          { title: '📖 Добро пожаловать!', icon: '⚔', okText: '📖 Прочитать правила', cancelText: 'Пропустить' }
        );
        if (wantHelp) UI.showHelp();
      }, 200);
    }

    console.log('Game loaded.', Object.keys(paragraphs.paragraphs).length, 'paragraphs');
  } catch (e) {
    console.error('Failed to load game data:', e);
    UI.alertDialog(
      `Не удалось загрузить данные игры:<br><b>${escapeForHtml(e.message)}</b><br><br>Убедитесь, что вы запускаете игру через локальный сервер (например <code style="background:rgba(0,0,0,0.3);padding:2px 6px">python -m http.server</code>).`,
      { title: '⚠ Ошибка загрузки', icon: '❌' }
    );
  }
})();

function escapeForHtml(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}
