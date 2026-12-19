/**
 * ============================================================
 *  testimonials.js — рендер секции отзывов на лендинге
 * ============================================================
 *
 * Загружает testimonials.json (рядом с index.html) и рендерит:
 *   1. Hero-карусель (featured отзывы) — в .testimonials-hero-strip
 *   2. Полная сетка всех отзывов — в .testimonials-section .testimonials-grid
 *
 * Формат testimonials.json:
 * {
 *   "testimonials": [
 *     {
 *       "type": "text" | "audio" | "video" | "youtube",
 *       "name": "Имя Фамилия",
 *       "context": "мама двоих детей, 7 и 9 лет",
 *       "quote": "Короткая цитата для карточки",
 *       "full_text": "Полный текст отзыва (необязательно)",
 *       "audio_url": "audio/feedback.mp3",       // для type=audio
 *       "video_url": "video/feedback.mp4",        // для type=video
 *       "poster_url": "video/poster.jpg",         // необязательно, для type=video
 *       "youtube_id": "dQw4w9WgXcQ",              // для type=youtube
 *       "date": "15.11.2026",
 *       "featured": true                          // для hero-карусели
 *     }
 *   ]
 * }
 *
 * Раздел скрывается, если testimonials пустой или файл не загрузился.
 * ============================================================
 */

(function() {
  'use strict';

  const JSON_URL = 'testimonials.json';

  let carouselTimer = null;
  let carouselIndex = 0;
  let carouselItems = [];

  // ============================================================
  // INIT
  // ============================================================
  function init() {
    fetch(JSON_URL + '?v=' + Date.now())
      .then(function(res) { return res.json(); })
      .then(function(data) {
        const list = (data && data.testimonials) ? data.testimonials : [];
        renderAll(list);
      })
      .catch(function(err) {
        // Файл не загрузился или битый — скрываем секции
        console.warn('testimonials.json не загрузился:', err);
        hideSections();
      });
  }

  function hideSections() {
    const hero = document.querySelector('.testimonials-hero-strip');
    const full = document.querySelector('.testimonials-section');
    if (hero) hero.hidden = true;
    if (full) full.hidden = true;
  }

  // ============================================================
  // RENDER ALL
  // ============================================================
  function renderAll(list) {
    const validList = list.filter(function(t) {
      return t && t.type && (t.name || t.quote || t.audio_url || t.video_url || t.youtube_id);
    });

    // Hero carousel — только featured
    const featured = validList.filter(function(t) { return t.featured === true; });
    renderHeroCarousel(featured);

    // Full grid — все отзывы
    renderFullGrid(validList);
  }

  // ============================================================
  // HERO CAROUSEL
  // ============================================================
  function renderHeroCarousel(featured) {
    const wrap = document.querySelector('.testimonials-hero-strip');
    if (!wrap) return;

    if (featured.length === 0) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;

    const contentEl = wrap.querySelector('[data-carousel-content]');
    const dotsEl = wrap.querySelector('[data-carousel-dots]');
    if (!contentEl || !dotsEl) return;

    carouselItems = featured;
    carouselIndex = 0;

    // Render dots
    dotsEl.innerHTML = '';
    featured.forEach(function(item, i) {
      const dot = document.createElement('button');
      dot.className = 'ths-dot' + (i === 0 ? ' active' : '');
      dot.type = 'button';
      dot.setAttribute('aria-label', 'Показать отзыв ' + (i + 1));
      dot.addEventListener('click', function() {
        carouselIndex = i;
        renderCarouselSlide();
        resetCarouselTimer();
      });
      dotsEl.appendChild(dot);
    });

    renderCarouselSlide();

    // Auto-advance каждые 6 секунд (если больше 1 отзыва)
    if (featured.length > 1) {
      resetCarouselTimer();
    }
  }

  function resetCarouselTimer() {
    if (carouselTimer) clearInterval(carouselTimer);
    carouselTimer = setInterval(function() {
      carouselIndex = (carouselIndex + 1) % carouselItems.length;
      renderCarouselSlide();
    }, 6000);
  }

  function renderCarouselSlide() {
    const wrap = document.querySelector('.testimonials-hero-strip');
    if (!wrap) return;
    const contentEl = wrap.querySelector('[data-carousel-content]');
    const dotsEl = wrap.querySelector('[data-carousel-dots]');
    if (!contentEl || !carouselItems[carouselIndex]) return;

    const item = carouselItems[carouselIndex];

    // Цитата: предпочтительно quote, иначе короткий full_text
    let quote = item.quote || '';
    if (!quote && item.full_text) {
      quote = item.full_text.substring(0, 180);
      if (item.full_text.length > 180) quote += '…';
    }
    if (!quote && item.type === 'audio') quote = '🔊 Голосовой отзыв';
    if (!quote && (item.type === 'video' || item.type === 'youtube')) quote = '📹 Видео-отзыв';

    const authorName = escapeHtml(item.name || 'Студент курса');
    const authorCtx = item.context ? ' · ' + escapeHtml(item.context) : '';

    contentEl.innerHTML =
      '<blockquote class="ths-quote">' + escapeHtml(quote) + '</blockquote>' +
      '<div class="ths-author">' + authorName + authorCtx + '</div>';

    // Update dots
    if (dotsEl) {
      const dots = dotsEl.querySelectorAll('.ths-dot');
      dots.forEach(function(d, i) {
        d.classList.toggle('active', i === carouselIndex);
      });
    }
  }

  // ============================================================
  // FULL GRID
  // ============================================================
  function renderFullGrid(list) {
    const section = document.querySelector('.testimonials-section');
    if (!section) return;

    const grid = section.querySelector('.testimonials-grid');
    const placeholder = section.querySelector('.t-placeholder');
    if (!grid) return;

    if (list.length === 0) {
      grid.hidden = true;
      if (placeholder) placeholder.hidden = false;
      section.hidden = false; // секцию показываем — там плейсхолдер
      return;
    }

    section.hidden = false;
    grid.hidden = false;
    if (placeholder) placeholder.hidden = true;

    grid.innerHTML = list.map(renderCard).join('');
  }

  function renderCard(t) {
    const typeLabel = {
      'text': '📝 Текст',
      'audio': '🔊 Аудио',
      'video': '📹 Видео',
      'youtube': '📺 YouTube'
    }[t.type] || '📝 Текст';

    const dateStr = t.date ? escapeHtml(t.date) : '';

    const header =
      '<div class="t-card-header">' +
        '<span class="t-type-badge type-' + escapeHtml(t.type) + '">' + typeLabel + '</span>' +
        (dateStr ? '<span class="t-card-date">' + dateStr + '</span>' : '') +
      '</div>';

    const author =
      '<div class="t-author">' +
        '<div class="t-author-name">' + escapeHtml(t.name || 'Студент курса') + '</div>' +
        (t.context ? '<div class="t-author-context">' + escapeHtml(t.context) + '</div>' : '') +
      '</div>';

    let body = '';
    if (t.type === 'text') {
      if (t.full_text) {
        body += '<p class="t-full-text">' + escapeHtml(t.full_text) + '</p>';
      } else if (t.quote) {
        body += '<p class="t-quote">' + escapeHtml(t.quote) + '</p>';
      }
    } else if (t.type === 'audio') {
      if (t.quote) body += '<p class="t-quote">' + escapeHtml(t.quote) + '</p>';
      if (t.audio_url) {
        body += '<audio class="t-audio-player" controls preload="metadata">' +
                '<source src="' + escapeHtml(t.audio_url) + '" type="audio/mpeg">' +
                'Ваш браузер не поддерживает аудио.' +
                '</audio>';
      }
      if (t.transcript) {
        body += '<p class="t-full-text" style="font-size:13px; color:var(--t-muted); margin-top:6px;">' + escapeHtml(t.transcript) + '</p>';
      }
    } else if (t.type === 'video') {
      if (t.quote) body += '<p class="t-quote">' + escapeHtml(t.quote) + '</p>';
      if (t.video_url) {
        const posterAttr = t.poster_url ? ' poster="' + escapeHtml(t.poster_url) + '"' : '';
        body += '<div class="t-video-wrap">' +
                '<video controls preload="metadata"' + posterAttr + '>' +
                '<source src="' + escapeHtml(t.video_url) + '" type="video/mp4">' +
                'Ваш браузер не поддерживает видео.' +
                '</video>' +
                '</div>';
      }
    } else if (t.type === 'youtube') {
      if (t.quote) body += '<p class="t-quote">' + escapeHtml(t.quote) + '</p>';
      if (t.youtube_id) {
        body += '<div class="t-yt-wrap">' +
                '<iframe src="https://www.youtube.com/embed/' + escapeHtml(t.youtube_id) + '" ' +
                'title="Отзыв от ' + escapeHtml(t.name || 'студента') + '" ' +
                'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" ' +
                'allowfullscreen></iframe>' +
                '</div>';
      }
    }

    return '<article class="t-card">' + header + author + body + '</article>';
  }

  // ============================================================
  // UTILS
  // ============================================================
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
  // RUN
  // ============================================================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
