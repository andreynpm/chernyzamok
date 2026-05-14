/* === Analytics module: отправка статистики на бэкенд ===
 *
 * Все события отправляются на BACKEND_URL.
 * Идентификация анонимная — uuid в localStorage.
 * IP/город/страна определяются на стороне сервера.
 * Fire-and-forget: ошибки запросов не ломают игру.
 */
window.Analytics = (function() {
  'use strict';

  // Бэкенд (PHP-сервер на отдельном хостинге)
  const BACKEND_URL = 'https://new-cv213615.tw1.ru/game/api/track.php';

  let playerId = null;
  let sessionId = null;
  let enabled = true;
  let lastEventTime = 0;
  const eventQueue = [];

  function uuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function init() {
    try {
      playerId = localStorage.getItem('chernyzamok_player_id');
      if (!playerId) {
        playerId = uuid();
        localStorage.setItem('chernyzamok_player_id', playerId);
      }
    } catch (e) {
      playerId = uuid();
    }
    sessionId = uuid();

    try {
      const optOut = localStorage.getItem('chernyzamok_analytics_off');
      if (optOut === '1') enabled = false;
    } catch (e) {}

    track('session_start', {
      screen: `${window.screen.width}x${window.screen.height}`,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      pixelRatio: window.devicePixelRatio || 1,
      lang: navigator.language || '',
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
      referrer: document.referrer || '',
      url: location.href,
      platform: navigator.platform || '',
      mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
    });

    window.addEventListener('beforeunload', () => {
      flushBeacon('session_end', {});
    });
  }

  function track(eventType, payload) {
    if (!enabled) return;
    payload = payload || {};
    const event = {
      type: eventType,
      playerId,
      sessionId,
      ts: Date.now(),
      ua: navigator.userAgent,
      data: payload,
    };
    const now = Date.now();
    if (now - lastEventTime < 50) {
      eventQueue.push(event);
      setTimeout(processQueue, 100);
      return;
    }
    lastEventTime = now;
    sendEvent(event);
  }

  function processQueue() {
    if (eventQueue.length === 0) return;
    const batch = eventQueue.splice(0, eventQueue.length);
    sendBatch(batch);
  }

  function sendEvent(event) {
    if (!BACKEND_URL) return;
    try {
      fetch(BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
        keepalive: true,
        mode: 'cors',
      }).catch(() => {});
    } catch (e) {}
  }

  function sendBatch(events) {
    if (!BACKEND_URL) return;
    try {
      fetch(BACKEND_URL + '?batch=1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events }),
        keepalive: true,
        mode: 'cors',
      }).catch(() => {});
    } catch (e) {}
  }

  function flushBeacon(eventType, payload) {
    if (!enabled || !navigator.sendBeacon) return;
    payload = payload || {};
    const event = {
      type: eventType,
      playerId,
      sessionId,
      ts: Date.now(),
      ua: navigator.userAgent,
      data: payload,
    };
    try {
      const blob = new Blob([JSON.stringify(event)], { type: 'application/json' });
      navigator.sendBeacon(BACKEND_URL, blob);
    } catch (e) {}
  }

  function setEnabled(v) {
    enabled = !!v;
    try {
      localStorage.setItem('chernyzamok_analytics_off', enabled ? '0' : '1');
    } catch (e) {}
  }

  function isEnabled() { return enabled; }
  function getPlayerId() { return playerId; }
  function getSessionId() { return sessionId; }
  function getBackendUrl() { return BACKEND_URL; }

  return {
    init, track, setEnabled, isEnabled, getPlayerId, getSessionId, getBackendUrl,
  };
})();
