/**
 * ============================================================
 *  Партнёрская программа «Мир Элли» — JS для сайта курса
 * ============================================================
 *
 * Подключается в index.html курса одной строкой перед </body>:
 *   <script src="affiliate.js"></script>
 *
 * Что делает:
 *   1. Ловит параметр ?ref=IRINA10 из URL
 *   2. Сохраняет в localStorage (переживает закрытие вкладки)
 *   3. Показывает баннер «Вам подарили скидку 10%» с промокодом
 *   4. Тихо логирует переход в Apps Script (через пиксель-трекинг)
 *
 * Никаких стилей в основном CSS не нужно — всё инжектится тут же.
 * ============================================================
 */

(function() {
  'use strict';

  // URL твоего Apps Script Web App
  const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwt0fyqFxyKrbajAUP8o0IFtcLiyEbcQOCp_4V8aEJfcrP9xrR6WpXOB51P1vfQYa1aBQ/exec";

  const STORAGE_KEY          = "elli_affiliate_ref_code_v1";
  const BANNER_DISMISSED_KEY = "elli_affiliate_banner_dismissed_v1";

  // ============================================================
  // Утилиты
  // ============================================================

  function getRefFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('ref');
    } catch (e) { return null; }
  }

  function normalizeCode(s) {
    if (!s) return '';
    return s.trim().toUpperCase();
  }

  function injectStyles() {
    if (document.getElementById('elli-aff-styles')) return;
    const style = document.createElement('style');
    style.id = 'elli-aff-styles';
    style.textContent = `
#elli-affiliate-banner {
  background: linear-gradient(135deg, #DAA520 0%, #F4D35E 50%, #DAA520 100%);
  color: #2D1B4E;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
  border-bottom: 2px solid #B8860B;
  box-shadow: 0 2px 12px rgba(218, 165, 32, 0.25);
  position: relative;
  z-index: 9999;
  animation: elli-aff-slide-in 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}
@keyframes elli-aff-slide-in {
  from { transform: translateY(-100%); opacity: 0; }
  to   { transform: translateY(0);     opacity: 1; }
}
.elli-aff-banner-inner {
  max-width: 920px;
  margin: 0 auto;
  padding: 14px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.elli-aff-content {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 1;
  min-width: 0;
}
.elli-aff-icon {
  font-size: 28px;
  line-height: 1;
  flex-shrink: 0;
}
.elli-aff-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.elli-aff-text strong {
  font-size: 15px;
  font-weight: 700;
  color: #2D1B4E;
  line-height: 1.3;
}
.elli-aff-text span {
  font-size: 14px;
  color: #4A2D6E;
  line-height: 1.4;
}
.elli-aff-text code {
  display: inline-block;
  background: #2D1B4E;
  color: #F4D35E;
  padding: 2px 10px;
  border-radius: 6px;
  font-family: "SF Mono", "Consolas", "Menlo", monospace;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.05em;
  margin-left: 4px;
  user-select: all;
  -webkit-user-select: all;
}
.elli-aff-close {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border: 0;
  background: transparent;
  color: #2D1B4E;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s;
}
.elli-aff-close:hover { background: rgba(45, 27, 78, 0.15); }
.elli-aff-close:focus-visible {
  outline: 3px solid #2D1B4E;
  outline-offset: 2px;
}
@media (max-width: 600px) {
  .elli-aff-banner-inner { padding: 12px 14px; gap: 10px; }
  .elli-aff-icon { font-size: 22px; }
  .elli-aff-text strong { font-size: 14px; }
  .elli-aff-text span { font-size: 13px; }
  .elli-aff-text code { font-size: 13px; padding: 2px 8px; }
  .elli-aff-close { width: 28px; height: 28px; font-size: 20px; }
}
`;
    document.head.appendChild(style);
  }

  // ============================================================
  // Пиксель-трекинг перехода
  // ============================================================
  function trackVisit(code) {
    try {
      const url = APPS_SCRIPT_URL
        + '?action=trackVisit'
        + '&code=' + encodeURIComponent(code)
        + '&origin=' + encodeURIComponent(window.location.hostname)
        + '&_t=' + Date.now();
      const img = new Image();
      img.src = url;
      // После загрузки/ошибки удаляем img из DOM (если он туда попал)
      img.onload = img.onerror = function() {
        if (img.parentNode) img.parentNode.removeChild(img);
      };
      img.style.display = 'none';
      // Не добавляем в DOM — браузер всё равно сделает запрос
    } catch (e) {
      // Тихо игнорируем ошибки трекинга — не должно мешать пользователю
    }
  }

  // ============================================================
  // Баннер
  // ============================================================

  // Название курса берём из заголовка страницы: на лендинге и payment.html
  // «Магия внутри», на страницах первого курса — «Мир Элли».
  function getCourseName() {
    var t = (document.title || '').toLowerCase();
    if (t.indexOf('магия внутри') !== -1) return '«Магия внутри»';
    return '«Мир Элли»';
  }

  function showBanner(code) {
    if (document.getElementById('elli-affiliate-banner')) return;
    injectStyles();

    const banner = document.createElement('div');
    banner.id = 'elli-affiliate-banner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');

    banner.innerHTML =
      '<div class="elli-aff-banner-inner">' +
        '<div class="elli-aff-content">' +
          '<div class="elli-aff-icon">🎁</div>' +
          '<div class="elli-aff-text">' +
            '<strong>Вам подарили скидку 10% на курс ' + getCourseName() + '</strong>' +
            '<span>При оплате сообщите промокод: <code>' + escapeHtml(code) + '</code></span>' +
          '</div>' +
        '</div>' +
        '<button class="elli-aff-close" aria-label="Закрыть уведомление" type="button">×</button>' +
      '</div>';

    // Вставляем в самое начало body, чтобы баннер был сверху страницы
    document.body.insertBefore(banner, document.body.firstChild);

    // Кнопка закрытия
    banner.querySelector('.elli-aff-close').addEventListener('click', function() {
      banner.remove();
      try { localStorage.setItem(BANNER_DISMISSED_KEY, '1'); } catch (e) {}
    });
  }

  function escapeHtml(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ============================================================
  // Инициализация
  // ============================================================
  function init() {
    const refFromUrl = normalizeCode(getRefFromUrl());
    let storedRef = null;
    let dismissed = false;

    try {
      storedRef = normalizeCode(localStorage.getItem(STORAGE_KEY));
      dismissed = localStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    } catch (e) {
      // localStorage недоступен (приватный режим и т.п.) — продолжаем без сохранения
    }

    // 1) Если в URL есть новый ref — сохраняем его и трекаем
    if (refFromUrl && refFromUrl !== storedRef) {
      try {
        localStorage.setItem(STORAGE_KEY, refFromUrl);
        localStorage.removeItem(BANNER_DISMISSED_KEY);
      } catch (e) {}
      trackVisit(refFromUrl);
      showBanner(refFromUrl);
      return;
    }

    // 2) Если в URL есть ref, и он совпадает с сохранённым — просто трекаем повторный визит
    if (refFromUrl && refFromUrl === storedRef) {
      trackVisit(refFromUrl);
      if (!dismissed) showBanner(refFromUrl);
      return;
    }

    // 3) Если в URL нет ref, но есть сохранённый — показываем баннер (если не закрыт)
    if (!refFromUrl && storedRef) {
      if (!dismissed) showBanner(storedRef);
      return;
    }
  }

  // Запуск
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
