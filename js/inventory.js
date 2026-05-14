/* === Inventory module: автоматизация находок и требований === */
window.Inventory = (function() {
  'use strict';

  // ===== Карточки находок =====
  function renderForPara(num) {
    const state = State.get();
    const inv = State.getINVENTORY()[num];
    if (!inv) return;

    const story = document.getElementById('story');

    if (inv.gives && inv.gives.length > 0) {
      // СНАЧАЛА авто-добавляем обязательные вещи (если автоинвентарь включён),
      // ЗАТЕМ строим карточки — тогда они сразу будут в правильном состоянии.
      if (state.autoInventory) {
        inv.gives.forEach((g, idx) => {
          if (g.mode === 'auto') {
            const alreadyHave = state.bag.indexOf(g.item) !== -1;
            if (!alreadyHave) {
              takeItem(num, idx, g);
            }
          }
        });
      }

      const wrap = document.createElement('div');
      wrap.className = 'inventory-wrap';
      wrap.style.cssText = 'margin-top:14px;border-top:1px dashed #8a6a3a;padding-top:10px';
      const heading = document.createElement('div');
      heading.style.cssText = 'color:#5a2810;font-weight:bold;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;font-family:Cinzel,serif';
      heading.textContent = '🎒 Возможные находки';
      wrap.appendChild(heading);

      inv.gives.forEach((g, idx) => {
        const card = makeGiveCard(num, idx, g);
        wrap.appendChild(card);
      });
      story.appendChild(wrap);
    }

    // Подсветка ссылок-требований
    if (inv.reqs && inv.reqs.length > 0) {
      const reqsByTarget = {};
      inv.reqs.forEach(r => {
        if (!reqsByTarget[r.target]) reqsByTarget[r.target] = [];
        reqsByTarget[r.target].push(r);
      });
      story.querySelectorAll('a.para-link').forEach(a => {
        const tgt = a.dataset.target;
        const reqs = reqsByTarget[tgt];
        if (!reqs) return;
        const can = reqs.every(r => hasRequirement(r));
        if (!can) {
          a.classList.add('locked');
          const reqText = reqs.map(r => formatReq(r)).join(', ');
          a.title = `Нужно: ${reqText}`;
          // Перехватываем клик
          a.addEventListener('click', (e) => {
            e.stopImmediatePropagation();
            e.preventDefault();
            UI.confirmDialog(
              `<p>Для перехода на <b>§${tgt}</b> требуется:</p>
              <p style="text-align:center;color:var(--gold-bright);font-size:18px;margin:10px 0">${reqText}</p>
              <p>В вашем инвентаре этого нет.</p>
              <p style="color:#d87a6a">Всё равно перейти?</p>`,
              { title: '🔒 Заблокированный путь', icon: '⚠', okText: 'Всё равно перейти', cancelText: 'Остаться', danger: true }
            ).then(ok => {
              if (ok) Navigation.goToPara(tgt);
            });
          }, true);
        } else {
          // Эффект подсветки и при клике — снимем требуемое
          a.title = `Использует: ${reqs.map(formatReq).join(', ')}`;
          a.style.borderColor = '#4a8a3a';
          a.style.background = 'linear-gradient(180deg, rgba(106,154,74,0.25), rgba(70,120,50,0.15))';
          // Сначала вешаем listener для трат, потом отдаём управление
          a.addEventListener('click', () => {
            reqs.forEach(r => spendRequirement(r, num));
          }, true);
        }
      });
    }
  }

  function hasRequirement(req) {
    const state = State.get();
    if (req.kind === 'spell') {
      return (state.spells[req.key] || 0) > 0;
    } else if (req.kind === 'item') {
      // ищем по подстроке (т.к. имена могут быть слегка разные: "кольцо" vs "медное кольцо")
      const key = req.key.toLowerCase();
      return state.bag.some(item => item.toLowerCase().includes(key) || key.includes(item.toLowerCase()));
    }
    return false;
  }

  function spendRequirement(req, fromPara) {
    const state = State.get();
    if (req.kind === 'spell') {
      // Заклятия тратятся через useSpell, но тут мы списываем напрямую (одно использование)
      const cur = state.spells[req.key] || 0;
      if (cur > 0) {
        state.spells[req.key] = cur - 1;
        const sp = Spells.getById(req.key);
        State.log(`✨ Использовано заклятие ${sp ? sp.name : req.key} для перехода`, 'info');
        // Анимация
        const fxFn = Animations.SPELL_FX[req.key];
        if (fxFn) fxFn();
        const SOUND_MAP = {
          fire: 'fire', levitation: 'wind', illusion: 'illusion',
          strength: 'strength', weakness: 'weakness', copy: 'copy',
          healing: 'heal', swimming: 'water'
        };
        Sound.play(SOUND_MAP[req.key]);
      }
    } else if (req.kind === 'item') {
      const key = req.key.toLowerCase();
      const idx = state.bag.findIndex(item => item.toLowerCase().includes(key) || key.includes(item.toLowerCase()));
      if (idx !== -1) {
        const item = state.bag[idx];
        // Не все предметы расходуются (кольцо может использоваться многократно).
        // По умолчанию НЕ удаляем; помечаем «использован» через лог.
        // Но для расходных (стрела, банан, шкура и пр.) — удаляем.
        const consumable = ['стрела', 'белая стрела', 'банан', 'мандарин', 'апельсин',
          'яблоко', 'груша', 'мясо', 'сыр', 'хлеб', 'колбаса', 'молоко',
          'веревка', 'верёвка', 'свеча', 'оливки', 'печень'];
        const isConsumable = consumable.some(c => item.toLowerCase().includes(c));
        if (isConsumable) {
          state.bag.splice(idx, 1);
          State.log(`📦 Использован «${item}» (израсходован)`, 'info');
        } else {
          State.log(`📦 Использован «${item}» (остался у вас)`, 'info');
        }
      }
    }
    UI.renderAll();
  }

  function formatReq(req) {
    if (req.kind === 'spell') {
      const sp = Spells.getById(req.key);
      return sp ? `заклятие ${sp.name}` : req.key;
    }
    return req.key;
  }

  function makeGiveCard(paraNum, idx, give) {
    const card = document.createElement('div');
    card.className = 'effect-card gain';
    const inBag = State.get().bag.indexOf(give.item) !== -1;
    card.dataset.idx = idx;
    card.dataset.item = give.item;
    card.innerHTML = `
      <span class="ec-icon">🎁</span>
      <div class="ec-text">
        Можно взять: <b>${give.item}</b>
        <small>${give.mode === 'auto' ? '➤ Подбирается автоматически' : '⚠ Условно: только если по тексту вы решили взять'}</small>
      </div>
      <button class="apply-btn">${inBag ? '✓ В мешке' : 'Взять'}</button>
      <button class="undo-btn" style="display:${inBag ? '' : 'none'}">⤺ Выбросить</button>
    `;
    const applyBtn = card.querySelector('.apply-btn');
    const undoBtn = card.querySelector('.undo-btn');
    applyBtn.disabled = inBag;
    if (inBag) card.classList.add('applied');
    applyBtn.onclick = () => { takeItem(paraNum, idx, give); refreshGiveCards(); };
    undoBtn.onclick = () => { dropItem(paraNum, idx, give); refreshGiveCards(); };
    return card;
  }

  function refreshGiveCards() {
    const state = State.get();
    document.querySelectorAll('.inventory-wrap .effect-card').forEach(card => {
      const item = card.dataset.item;
      if (!item) return;
      const inBag = state.bag.indexOf(item) !== -1;
      const ab = card.querySelector('.apply-btn');
      const ub = card.querySelector('.undo-btn');
      ab.disabled = inBag;
      ab.textContent = inBag ? '✓ В мешке' : 'Взять';
      ub.style.display = inBag ? '' : 'none';
      card.classList.toggle('applied', inBag);
    });
  }

  function takeItem(paraNum, idx, give) {
    const state = State.get();
    if (state.bag.length >= 7) {
      UI.alertDialog(
        'В мешке уже <b>7 предметов</b>. Сначала выбросьте что-нибудь.',
        { title: '🎒 Мешок полон', icon: '⚠' }
      );
      return;
    }
    if (state.bag.indexOf(give.item) !== -1) return;
    state.bag.push(give.item);
    State.log(`📦 + ${give.item}`, 'info');
    Sound.play('coin');
    Animations.flashLeftPanel('gold');
    UI.renderAll();
  }

  function dropItem(paraNum, idx, give) {
    const state = State.get();
    const i = state.bag.indexOf(give.item);
    if (i === -1) return;
    state.bag.splice(i, 1);
    State.log(`📦 − ${give.item}`, 'info');
    UI.renderAll();
  }

  function addManualItem() {
    const state = State.get();
    const inp = document.getElementById('newItem');
    const v = inp.value.trim();
    if (!v) return;
    if (state.bag.length >= 7) {
      UI.alertDialog('В мешке уже <b>7 предметов</b>.', { title: '🎒 Мешок полон', icon: '⚠' });
      return;
    }
    state.bag.push(v);
    inp.value = '';
    State.log(`📦 + ${v}`, 'info');
    UI.renderAll();
  }

  function removeItem(i) {
    const state = State.get();
    const item = state.bag[i];
    state.bag.splice(i, 1);
    State.log(`📦 − ${item}`, 'info');
    UI.renderAll();
  }

  return { renderForPara, hasRequirement, spendRequirement, addManualItem, removeItem };
})();
