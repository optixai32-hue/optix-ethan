/*
 * Nelth-IA Images — SPA bridge (center-only navigation).
 *
 * NOTE (Next.js adaptation): this bridge is inert in the Next.js app — /imagen
 * mounts the React app directly. It is kept as part of the complete bundle for
 * hosts that expose the Open WebUI shell.
 *
 * ARCHITECTURE (critical "permanent sidebar" requirement):
 *  - The Open WebUI application (compiled Svelte SPA) remains mounted
 *    permanently: its sidebar is NEVER reloaded, replaced, or redrawn — we
 *    only inject an "Images" icon there by cloning the exact structure of the
 *    Workspace item (identical alignment).
 *  - The Images space is an overlay positioned in the central zone of the
 *    shell (div.flex-1), covering only the content: the sidebar, theme, auth,
 *    and SPA conversations are intact.
 */

(() => {
  'use strict';
  if (window.__nelthImagesBridge) return;
  window.__nelthImagesBridge = true;

  const HASH = '#/images';
  const BUILD = '20261119a5';
  const SCRIPT_URL = '/static/images/main.js?v=' + BUILD;
  const CSS_URL = '/static/images/app.css?v=' + BUILD;

  const NAV = {
    images: {
      hash: HASH,
      label: 'Images',
      rail: { wrapper: 'images-rail', anchor: 'sidebar-images-rail-button' },
      drawer: { wrapper: 'images-nav', anchor: 'sidebar-images-drawer-button' }
    }
  };

  const IMAGE_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.6"/>' +
    '<path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>';

  let active = false;
  let overlayEl = null;
  let mainEl = null;
  let origPosition = '';
  let inerted = [];
  let openedByUs = false;

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; sync(); });
  }
  for (const name of ['pushState', 'replaceState']) {
    const orig = History.prototype[name];
    History.prototype[name] = function (...args) {
      const result = orig.apply(this, args);
      schedule();
      return result;
    };
  }
  window.addEventListener('popstate', schedule);
  window.addEventListener('hashchange', schedule);

  function isImages() {
    return location.hash === HASH || location.hash === '#images';
  }
  function sync() {
    const want = isImages();
    if (want === active) return;
    if (want) open();
    else close();
  }

  function drawerList() {
    return document.getElementById('pinned-menu-items-list');
  }
  function railEl() {
    const sb = document.getElementById('sidebar');
    return sb && !sb.contains(drawerList()) && sb.querySelector('a') ? sb : null;
  }

  function decontaminate() {
    document.querySelectorAll('#' + NAV.images.drawer.wrapper).forEach((el) => {
      const list = drawerList();
      if (!list || el.previousElementSibling !== list) el.remove();
    });
    document.querySelectorAll('#' + NAV.images.rail.wrapper).forEach((el) => {
      const rail = railEl();
      if (!rail || !rail.contains(el)) el.remove();
    });
  }

  function stripIds(root) {
    root.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  }

  function swapSvg(a, label) {
    const svg = a.querySelector('svg');
    if (svg) {
      const wrap = document.createElement('div');
      wrap.innerHTML = IMAGE_SVG.trim();
      const fresh = wrap.firstElementChild;
      if (fresh) {
        const cls = svg.getAttribute('class');
        if (cls) fresh.setAttribute('class', cls);
        fresh.setAttribute('aria-hidden', 'true');
        svg.replaceWith(fresh);
      }
    }
    a.setAttribute('aria-label', label);
    a.setAttribute('draggable', 'false');
  }

  function rewriteLabel(a, label) {
    const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
    let textNode = null;
    let next;
    while ((next = walker.nextNode())) {
      if (next.nodeValue && next.nodeValue.trim()) textNode = next;
    }
    if (textNode) textNode.nodeValue = label;
  }

  function closeMobileDrawer() {
    if (!window.matchMedia('(max-width: 767px)').matches) return;
    const toggle =
      document.getElementById('sidebar-toggle-button') ||
      document.querySelector('div[role="navigation"] button[aria-label="Close Sidebar"]');
    if (toggle) toggle.click();
  }

  function hijackClick(a) {
    a.setAttribute('rel', 'external');
    a.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isImages()) return;
      openedByUs = true;
      location.hash = '/images';
      closeMobileDrawer();
    }, true);
  }

  function decorate(clone, anchorId, label) {
    const a = clone.querySelector('a');
    if (!a) return false;
    a.id = anchorId;
    a.setAttribute('href', HASH);
    swapSvg(a, label);
    rewriteLabel(a, label);
    hijackClick(a);
    return true;
  }

  function injectRailIcon() {
    const rail = railEl();
    if (!rail) return;
    if (rail.querySelector('#' + NAV.images.rail.wrapper)) return;
    const anchor =
      rail.querySelector('#sidebar-workspace-button') ||
      rail.querySelector('a[aria-label="Workspace"], a[aria-label="Espace de travail"]') ||
      rail.querySelector('a[href="/workspace"]') ||
      rail.querySelector('#sidebar-notes-button');
    if (!anchor) return;
    const flexRow = anchor.parentElement;
    let outer = flexRow && flexRow.parentElement;
    if (!outer || outer === anchor || !outer.contains(anchor)) outer = flexRow;
    const clone = outer.cloneNode(true);
    stripIds(clone);
    clone.id = NAV.images.rail.wrapper;
    if (!decorate(clone, NAV.images.rail.anchor, NAV.images.label)) return;
    outer.after(clone);
  }

  function injectDrawerIcon() {
    const list = drawerList();
    if (!list) return;
    if (list.nextElementSibling && list.nextElementSibling.id === NAV.images.drawer.wrapper) return;
    const ws =
      list.querySelector('#workspace') ||
      list.querySelector('#sidebar-workspace-button')?.closest('div') ||
      list.querySelector('a[href="/workspace"]')?.closest('div') ||
      list.querySelector('#sidebar-notes-button')?.closest('div');
    if (!ws || !list.contains(ws)) return;
    const clone = ws.cloneNode(true);
    stripIds(clone);
    clone.id = NAV.images.drawer.wrapper;
    if (!decorate(clone, NAV.images.drawer.anchor, NAV.images.label)) return;
    list.after(clone);
  }

  function injectSidebarIcons() {
    if (!document.body) return;
    decontaminate();
    injectRailIcon();
    injectDrawerIcon();
    syncActiveStyle();
  }

  function iconNodes() {
    const railInner = document.querySelector('#' + NAV.images.rail.wrapper + ' a div');
    const drawer = document.getElementById(NAV.images.drawer.wrapper);
    return { railInner, drawer };
  }
  function syncActiveStyle() {
    const { railInner, drawer } = iconNodes();
    if (railInner) {
      railInner.classList.toggle('bg-gray-100', active);
      railInner.classList.toggle('dark:bg-gray-900', active);
    }
    if (drawer) {
      drawer.classList.toggle('bg-gray-100', active);
      drawer.classList.toggle('dark:bg-gray-900', active);
    }
  }

  function findMainRegion() {
    const chat = document.getElementById('chat-container');
    if (chat) return chat;
    const rail = document.getElementById('sidebar');
    if (!rail) return null;
    const shell = rail.parentElement;
    if (!shell) return null;
    for (const el of shell.children) {
      if (el instanceof HTMLElement && el !== rail && el.classList.contains('flex-1')) return el;
    }
    return null;
  }

  function applyInert() {
    if (!mainEl || !overlayEl) return;
    for (const el of mainEl.children) {
      if (el === overlayEl) continue;
      if (!el.hasAttribute('inert')) {
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
        inerted.push(el);
      }
    }
  }

  function ensureCss() {
    if (document.getElementById('nelth-images-css')) return;
    const link = document.createElement('link');
    link.id = 'nelth-images-css';
    link.rel = 'stylesheet';
    link.href = CSS_URL;
    document.head.appendChild(link);
  }

  function ensureScript(cb) {
    const existing = document.getElementById('nelth-images-js');
    if (existing && window.NelthImages) { cb(); return; }
    if (existing) { existing.addEventListener('load', cb, { once: true }); return; }
    const s = document.createElement('script');
    s.id = 'nelth-images-js';
    s.src = SCRIPT_URL;
    s.defer = true;
    s.addEventListener('load', cb, { once: true });
    document.head.appendChild(s);
  }

  function open() {
    if (active) {
      if (overlayEl && overlayEl.isConnected) return;
      hardReset();
    }
    active = true;
    mainEl = findMainRegion();
    if (!mainEl) { active = false; return; }
    origPosition = mainEl.style.position || '';
    mainEl.style.position = 'relative';

    overlayEl = document.createElement('div');
    overlayEl.id = 'nelth-images-overlay';
    overlayEl.setAttribute('role', 'region');
    overlayEl.setAttribute('aria-label', 'Images');
    overlayEl.style.cssText =
      'position:absolute;inset:0;z-index:40;display:flex;flex-direction:column;' +
      'overflow:hidden;background:var(--images-bg,#FFFFFF);opacity:0;transition:opacity .18s ease';
    mainEl.appendChild(overlayEl);
    requestAnimationFrame(() => { if (overlayEl) overlayEl.style.opacity = '1'; });

    applyInert();
    const mo = new MutationObserver(() => { if (active) applyInert(); });
    mo.observe(mainEl, { childList: true });
    overlayEl.__mo = mo;

    ensureCss();
    ensureScript(() => {
      if (!overlayEl || !active) return;
      try { window.NelthImages?.mount(overlayEl); }
      catch (e) { console.warn('[images] mount failed', e); }
    });
    syncActiveStyle();
  }

  function hardReset() {
    if (overlayEl && overlayEl.__mo) {
      try { overlayEl.__mo.disconnect(); } catch { /* ignore */ }
    }
    if (overlayEl) { const node = overlayEl; node.remove(); overlayEl = null; }
    for (const el of inerted) { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
    inerted = [];
    if (mainEl) { mainEl.style.position = origPosition; mainEl = null; }
    active = false;
  }

  function close() {
    if (!active) return;
    active = false;
    openedByUs = false;
    if (overlayEl && overlayEl.__mo) {
      try { overlayEl.__mo.disconnect(); } catch { /* ignore */ }
    }
    try { window.NelthImages?.unmount(); } catch { /* ignore */ }
    for (const el of inerted) { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
    inerted = [];
    if (overlayEl) {
      const node = overlayEl;
      node.style.opacity = '0';
      setTimeout(() => node.remove(), 180);
      overlayEl = null;
    }
    if (mainEl) { mainEl.style.position = origPosition; mainEl = null; }
    syncActiveStyle();
  }

  window.addEventListener('nelth:images:close', () => {
    if (!active) return;
    if (openedByUs && window.history.length > 1) window.history.back();
    else if (isImages()) location.hash = '';
    else close();
  });

  function tick() {
    injectSidebarIcons();
    if (isImages()) open();
    else if (active) close();
  }

  function sidebarMutation(m) {
    if (m.type !== 'childList') return false;
    const relevant = (el) =>
      el instanceof HTMLElement &&
      ((el.id && (el.id === 'sidebar' || el.id === 'pinned-menu-items-list' || el.id === 'sidebar-resizer')) ||
        el.getAttribute('role') === 'navigation' ||
        (el.id === 'images-rail' || el.id === 'images-nav'));
    if (relevant(m.target)) return true;
    return [...m.addedNodes, ...m.removedNodes].some(relevant);
  }

  let moScheduled = false;
  function armSidebarObserver() {
    const shell = document.querySelector('.app');
    if (!shell) { setTimeout(armSidebarObserver, 1000); return; }
    const mo = new MutationObserver((muts) => {
      if (!muts.some(sidebarMutation)) return;
      if (moScheduled) return;
      moScheduled = true;
      requestAnimationFrame(() => { moScheduled = false; injectSidebarIcons(); });
    });
    mo.observe(shell, { childList: true, subtree: true });
  }
  armSidebarObserver();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => tick());
  } else {
    tick();
  }
  setInterval(tick, 2000);
})();
