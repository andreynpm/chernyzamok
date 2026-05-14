/* === Feedback module: отзывы игроков ===
 *
 * Отзывы отправляются на бэкенд (BACKEND/api/feedback.php).
 * Модерация: отзыв виден после approve в админке.
 * Если за 3 дня не было модерации — отзыв автоматически становится approved
 * (это контролируется на стороне бэкенда).
 */
window.Feedback = (function() {
  'use strict';

  const FEEDBACK_URL = 'https://new-cv213615.tw1.ru/game/api/feedback.php';
  let cachedFeedbacks = null;
  let lastLoadTime = 0;

  function open() {
    const overlay = document.getElementById('feedbackOverlay');
    if (!overlay) return;
    overlay.classList.remove('hidden');
    loadList();
    // Закрытие по Esc
    const closeOnEsc = (e) => {
      if (e.key === 'Escape') {
        close();
        document.removeEventListener('keydown', closeOnEsc);
      }
    };
    document.addEventListener('keydown', closeOnEsc);
  }

  function close() {
    document.getElementById('feedbackOverlay').classList.add('hidden');
  }

  async function loadList() {
    const listEl = document.getElementById('feedbackList');
    if (!listEl) return;
    listEl.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-dim)">Загрузка отзывов…</div>';
    // Кэш — не больше 30 секунд
    const now = Date.now();
    if (cachedFeedbacks && (now - lastLoadTime) < 30000) {
      renderList(cachedFeedbacks);
      return;
    }
    try {
      const r = await fetch(FEEDBACK_URL + '?list=1', { mode: 'cors' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      cachedFeedbacks = data.feedbacks || [];
      lastLoadTime = now;
      renderList(cachedFeedbacks);
    } catch (e) {
      listEl.innerHTML = `<div style="text-align:center;padding:20px;color:var(--text-dim);font-style:italic">
        Не удалось загрузить отзывы.<br>
        <small style="color:var(--text-muted)">Возможно, бэкенд недоступен. Игра работает без отзывов.</small>
      </div>`;
    }
  }

  function renderList(items) {
    const listEl = document.getElementById('feedbackList');
    if (!listEl) return;
    if (!items || items.length === 0) {
      listEl.innerHTML = `<div style="text-align:center;padding:20px;color:var(--text-dim);font-style:italic">
        Пока нет ни одного отзыва.<br>Будьте первым!
      </div>`;
      return;
    }
    listEl.innerHTML = items.map(f => `
      <div class="feedback-item">
        <div class="feedback-header">
          <span class="feedback-author">${escapeHtml(f.name || 'Аноним')}</span>
          <span class="feedback-rating">${renderStars(parseInt(f.rating) || 0)}</span>
          <span class="feedback-date">${formatDate(f.created_at)}</span>
        </div>
        <div class="feedback-text">${escapeHtml(f.message)}</div>
      </div>
    `).join('');
  }

  function renderStars(n) {
    let html = '';
    for (let i = 0; i < 5; i++) {
      html += i < n ? '⭐' : '☆';
    }
    return html;
  }

  function formatDate(s) {
    if (!s) return '';
    try {
      const d = new Date(s.replace(' ', 'T') + 'Z');
      return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) { return s; }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  }

  async function submit() {
    const name = document.getElementById('feedbackName').value.trim();
    const message = document.getElementById('feedbackMessage').value.trim();
    const rating = parseInt(document.getElementById('feedbackRating').value) || 5;

    if (!message || message.length < 5) {
      UI.alertDialog('Пожалуйста, напишите хотя бы пару слов об игре.',
        { title: '⚠ Отзыв слишком короткий', icon: '⚠' });
      return;
    }
    if (message.length > 2000) {
      UI.alertDialog('Отзыв слишком длинный (макс. 2000 символов).',
        { title: '⚠ Длинный отзыв', icon: '⚠' });
      return;
    }

    const submitBtn = document.getElementById('feedbackSubmitBtn');
    const oldText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправка…';

    try {
      const r = await fetch(FEEDBACK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name || 'Аноним',
          message,
          rating,
          playerId: Analytics && Analytics.getPlayerId ? Analytics.getPlayerId() : null,
        }),
        mode: 'cors',
      });
      const data = await r.json();
      if (data && data.ok) {
        document.getElementById('feedbackName').value = '';
        document.getElementById('feedbackMessage').value = '';
        await UI.alertDialog(
          `Спасибо за отзыв!<br><br>${data.auto_approved
            ? 'Ваш отзыв опубликован.'
            : 'Он будет опубликован после модерации (обычно в течение 3 дней).'}`,
          { title: '✓ Отзыв отправлен', icon: '🙏' }
        );
        // Обновим список
        cachedFeedbacks = null;
        loadList();
      } else {
        throw new Error(data && data.error || 'Неизвестная ошибка');
      }
    } catch (e) {
      UI.alertDialog(`Не удалось отправить отзыв.<br><br>${escapeHtml(e.message)}<br><br>Попробуйте позже.`,
        { title: '⚠ Ошибка отправки', icon: '❌' });
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = oldText;
    }
  }

  // Предложение оставить отзыв после прохождения (победы)
  function suggestAfterVictory() {
    const container = document.getElementById('victoryFeedbackPrompt');
    if (!container) return;
    container.innerHTML = `
      <div style="margin-top:14px;padding:12px 16px;background:rgba(200,155,60,0.1);border-left:3px solid var(--gold);text-align:left">
        <div style="color:var(--gold-bright);font-family:'Cinzel',serif;font-size:13px;letter-spacing:0.08em;margin-bottom:6px">
          🙏 ПОДЕЛИТЕСЬ ВПЕЧАТЛЕНИЯМИ
        </div>
        <div style="font-size:14px;line-height:1.5;color:var(--text)">
          Если вам понравилась игра — расскажите об этом!
          Ваш отзыв поможет другим игрокам и поддержит проект.
        </div>
        <div style="margin-top:10px;text-align:center">
          <button class="small" onclick="Feedback.open()">✍ Оставить отзыв</button>
        </div>
      </div>
    `;
  }

  return { open, close, submit, loadList, suggestAfterVictory };
})();
