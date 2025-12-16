// ==UserScript==
// @name         HuEvaLinks
// @namespace    http://tampermonkey.net/
// @version      3.0
// @description  EvaTeam has enormous use of popups. Most links opened that way. Furthermore, to obtain plain link you need then additional click to expand or go to link twice. That userscript fixes that and adds 2 icons for links - for direct link, and also fo copying that.
// @author       You
// @match        https://eva.gid.team/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const WRAPPER_ATTR = 'data-hueva-wrapper';

  if (typeof ClipboardJS === 'undefined') {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/clipboard@2.0.11/dist/clipboard.min.js';
    script.onload = init;
    script.onerror = () => {
      console.warn('[HuEvaLinks] CDN fallback...');
      const fallback = document.createElement('script');
      fallback.src = 'https://cdn.jsdelivr.net/npm/clipboard@2.0.11/dist/clipboard.min.js';
      fallback.onload = init;
      fallback.onerror = () => console.error('[HuEvaLinks] ❌ clipboard.js не загружен');
      document.head.appendChild(fallback);
    };
    document.head.appendChild(script);
  } else {
    init();
  }

  function init() {
    console.log('[HuEvaLinks] ✅ v3.0: правильный регистр в popup= (CmfTask), класс hueva-direct-link');

    let clipboard;
    try {
      clipboard = new ClipboardJS('.hueva-copy-btn');
    } catch (e) {
      console.error('[HuEvaLinks] ❌ ClipboardJS:', e);
      return;
    }

    clipboard.on('success', e => {
      const btn = e.trigger;
      const orig = btn.textContent;
      btn.textContent = '✓';
      setTimeout(() => btn.textContent = orig, 800);
      e.clearSelection();
    });

    clipboard.on('error', e => {
      const text = e.trigger.getAttribute('data-clipboard-text');
      prompt('📋 Скопируйте вручную:', text);
    });

    function processTaskLink(a) {
      if (a.closest(`[${WRAPPER_ATTR}]`)) return;
      if (a.hasAttribute('data-hueva-processing')) return;
      a.setAttribute('data-hueva-processing', 'true');

      if (!a.href || !a.href.trim()) {
        a.removeAttribute('data-hueva-processing');
        return;
      }

      let url;
      try {
        url = new URL(a.href, location.origin);
      } catch (e) {
        a.removeAttribute('data-hueva-processing');
        return;
      }

      if (url.origin !== location.origin) {
        a.removeAttribute('data-hueva-processing');
        return;
      }

      const { searchParams } = url;
      const popupParam = searchParams.get('popup');
      const objParam = searchParams.get('obj');

      let fullUrl = null;

      // 🔹 popup=Type:ID — регистр Type сохраняется!
      if (popupParam) {
        const popupMatch = popupParam.match(/^([A-Za-z]+)\s*:\s*([A-Za-z0-9-]+)$/i);
        if (popupMatch) {
          const type = popupMatch[1]; // ← как в параметре: CmfTask, Task, Issue...
          const id = popupMatch[2];
          fullUrl = new URL(`/project/${type}:${id}`, location.origin).href;
        }
      }

      // 🔹 obj=task:ID-NNN → /project/Task/ID-NNN
      if (!fullUrl && objParam) {
        const objMatch = objParam.match(/^([A-Za-z]+)\s*:\s*([A-Z]{2,10}-\d+)$/i);
        if (objMatch) {
          const typeLower = objMatch[1].toLowerCase();
          const targetId = objMatch[2].toUpperCase();
          if (typeLower === 'task') {
            fullUrl = new URL(`/project/Task/${targetId}`, location.origin).href;
          }
          // Раскомментируйте при необходимости:
          // else if (typeLower === 'cmftask') {
          //   fullUrl = new URL(`/project/CmfTask/${targetId}`, location.origin).href;
          // }
        }
      }

      if (!fullUrl) {
        a.removeAttribute('data-hueva-processing');
        return;
      }

      // 🔗 Прямая ссылка — с классом hueva-direct-link ✅
      const linkEl = document.createElement('a');
      linkEl.href = fullUrl;
      linkEl.textContent = '🔗';
      linkEl.className = 'hueva-direct-link';
      linkEl.title = `Прямая ссылка: ${fullUrl}`;
      linkEl.style.cssText = `
        text-decoration: none;
        color: #1a0dab;
        font-size: 0.9em;
        margin: 0 2px;
      `;

      // 📋 Кнопка копирования
      const copyEl = document.createElement('button');
      copyEl.className = 'hueva-copy-btn';
      copyEl.setAttribute('data-clipboard-text', fullUrl);
      copyEl.textContent = '📋';
      copyEl.title = 'Копировать';
      copyEl.style.cssText = `
        cursor: pointer;
        border: none;
        background: none;
        font-size: 0.9em;
        padding: 0;
        margin: 0 2px;
      `;

      // 📦 Обёртка
      const wrapper = document.createElement('div');
      wrapper.className = 'task-links';
      wrapper.setAttribute(WRAPPER_ATTR, 'true');
      wrapper.style.cssText = `
        display: inline-flex;
        align-items: center;
        gap: 2px;
        vertical-align: middle;
      `;

      // ✅ Безопасная вставка
      try {
        a.insertAdjacentElement('afterend', wrapper);
        wrapper.append(a, linkEl, copyEl);
        a.removeAttribute('data-hueva-processing');
        console.log('[HuEvaLinks] ✅ Обёрнуто:', fullUrl);
      } catch (err) {
        console.error('[HuEvaLinks] ❌ Ошибка вставки:', err.message, a.href);
        wrapper.remove();
        a.removeAttribute('data-hueva-processing');
      }
    }

    function run() {
      document.querySelectorAll(`a[href*='popup='], a[href*='obj=']`).forEach(a => {
        if (!a.closest(`[${WRAPPER_ATTR}]`)) {
          processTaskLink(a);
        }
      });
    }

    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true });

    run();
    setTimeout(run, 1500);

    window.addEventListener('beforeunload', () => {
      clipboard?.destroy();
      observer?.disconnect();
    });
  }
})();