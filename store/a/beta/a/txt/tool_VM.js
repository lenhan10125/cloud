// ==UserScript==
// @name         Safe Image Hider (Rayfield UI)
// @namespace    vmtool.safeimg.ui
// @version      1.0.1
// @description  Ẩn ảnh + video thành màu đen + chặn ảnh ẩn toàn màn hình (anti-debug/anti-capture trap) — Rayfield UI
// @author       VM Tool
// @match        *://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    const win = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || window;
    const VERSION = '1.0.1';
    const isTopFrame = (win.top === win.self);
    const SP = 'safeimg_';

    /* ============================================================
     * 0. LOAD GUARD
     * ============================================================ */
    if (win._safeImgLoaded) { console.log('[SafeImg] already loaded'); return; }
    win._safeImgLoaded = true;

    /* ============================================================
     * 1. STORAGE
     * ============================================================ */
    function safeGet(k, fb) {
        try {
            if (typeof GM_getValue === 'function') {
                const v = GM_getValue(SP + k);
                if (v !== undefined && v !== null) return v;
            }
        } catch (e) {}
        try {
            const r = localStorage.getItem(SP + k);
            if (r !== null) return JSON.parse(r);
        } catch (e) {}
        return fb;
    }
    function safeSet(k, v) {
        try { if (typeof GM_setValue === 'function') GM_setValue(SP + k, v); } catch (e) {}
        try { localStorage.setItem(SP + k, JSON.stringify(v)); } catch (e) {}
    }

    function getHost() {
        try {
            return win.location.hostname.toLowerCase().replace(/^www\./, '');
        } catch (e) { return ''; }
    }

    /* ============================================================
     * 2. APP STATE
     * ============================================================ */
    const appState = {
        enabled:           safeGet('enabled', true),
        hideImages:        safeGet('hideImages', true),   // ẩn cả ảnh + video
        blockTraps:        safeGet('blockTraps', true),
        trapAction:        safeGet('trapAction', 'hide'), // hide | black | remove
        zThreshold:        safeGet('zThreshold', 100000),
        scanInterval:      safeGet('scanInterval', 5000),
        silent:            safeGet('silent', false),
        showToast:         safeGet('showToast', true),
        theme:             safeGet('theme', 'Neon'),
        bubbleSize:        safeGet('bubbleSize', 40),
        transparencyPct:   safeGet('transparencyPct', 4),
        compactMode:       safeGet('compactMode', false),
        keyboardShortcuts: safeGet('keyboardShortcuts', true),
        whitelist:         safeGet('whitelist', []),
        colors:            safeGet('colors', {}) || {},
        winSize:           safeGet('winSize', { width: 510, height: 540 }),
        flags:             safeGet('flags', {}) || {},
        stats:             safeGet('stats', { hidden: 0, trapsBlocked: 0, lastAction: '' }) ||
                           { hidden: 0, trapsBlocked: 0, lastAction: '' }
    };

    function isWhitelisted() {
        const host = getHost();
        if (!host) return false;
        return (appState.whitelist || []).some(d => host === d || host.endsWith('.' + d));
    }

    function persist() {
        safeSet('enabled', appState.enabled);
        safeSet('hideImages', appState.hideImages);
        safeSet('blockTraps', appState.blockTraps);
        safeSet('trapAction', appState.trapAction);
        safeSet('zThreshold', appState.zThreshold);
        safeSet('scanInterval', appState.scanInterval);
        safeSet('silent', appState.silent);
        safeSet('showToast', appState.showToast);
        safeSet('theme', appState.theme);
        safeSet('bubbleSize', appState.bubbleSize);
        safeSet('transparencyPct', appState.transparencyPct);
        safeSet('compactMode', appState.compactMode);
        safeSet('keyboardShortcuts', appState.keyboardShortcuts);
        safeSet('whitelist', appState.whitelist);
        safeSet('colors', appState.colors);
        safeSet('winSize', appState.winSize);
        safeSet('flags', appState.flags);
        safeSet('stats', appState.stats);
    }

    /* ============================================================
     * 3. HIDE IMAGE/VIDEO CSS
     * ============================================================ */
    let hideStyleEl = null;

    const HIDE_CSS = `
        /* === ẢNH: phủ đen hoàn toàn === */
        img, picture, canvas {
            filter: brightness(0) saturate(0) !important;
            -webkit-filter: brightness(0) saturate(0) !important;
        }

        /* === VIDEO: đen hoàn toàn, không tương tác === */
        video {
            filter: brightness(0) saturate(0) !important;
            -webkit-filter: brightness(0) saturate(0) !important;
            pointer-events: none !important;
            background: #000 !important;
        }

        /* === Poster của video === */
        video[poster] {
            background-image: none !important;
            background-color: #000 !important;
        }

        /* === Iframe nhúng media (youtube/vimeo/...) === */
        iframe[src*="youtube"],
        iframe[src*="youtu.be"],
        iframe[src*="vimeo"],
        iframe[src*="dailymotion"],
        iframe[src*="twitch"],
        iframe[src*="facebook.com/plugins/video"] {
            filter: brightness(0) saturate(0) !important;
            -webkit-filter: brightness(0) saturate(0) !important;
            pointer-events: none !important;
        }

        /* === Background-image tĩnh === */
        [style*="background-image: url"],
        [style*="background-image:url"],
        [style*="background: url"],
        [style*="background:url"] {
            background-image: none !important;
            background-color: #000 !important;
        }
    `;

    function applyHideCSS() {
        if (!appState.enabled || !appState.hideImages || isWhitelisted()) {
            removeHideCSS();
            return;
        }
        if (hideStyleEl) return;
        try {
            hideStyleEl = document.createElement('style');
            hideStyleEl.id = 'safeimg-hide-style';
            hideStyleEl.textContent = HIDE_CSS;
            (document.head || document.documentElement).appendChild(hideStyleEl);
        } catch (e) { console.error('[SafeImg] CSS inject fail:', e); }
    }

    function removeHideCSS() {
        if (!hideStyleEl) return;
        try { hideStyleEl.remove(); } catch (e) {}
        hideStyleEl = null;
    }

    /* ============================================================
     * 4. SMART TRAP DETECTOR
     * ============================================================ */
    function isFullscreen(el) {
        try {
            const st = getComputedStyle(el);
            if (st.position !== 'fixed' && st.position !== 'absolute') return false;
            if (st.width === '100vw' && st.height === '100vh') return true;
            if (st.top === '0px' && st.left === '0px' &&
                st.bottom === '0px' && st.right === '0px') return true;
            if (st.display !== 'none') {
                const r = el.getBoundingClientRect();
                const vw = win.innerWidth  || document.documentElement.clientWidth  || 0;
                const vh = win.innerHeight || document.documentElement.clientHeight || 0;
                if (vw && vh && r.width >= vw * 0.9 && r.height >= vh * 0.9) return true;
            }
            return false;
        } catch (e) { return false; }
    }

    function hasImageContent(el) {
        const tag = el.tagName;
        if (tag === 'IMG' || tag === 'CANVAS' || tag === 'SVG' ||
            tag === 'PICTURE' || tag === 'VIDEO') return true;
        if (el.querySelector && el.querySelector('img, canvas, svg, video')) return true;
        if (tag === 'IFRAME') {
            const src = (el.src || el.getAttribute('src') || '').toLowerCase();
            if (/youtube|youtu\.be|vimeo|dailymotion|twitch|video/.test(src)) return true;
        }
        try {
            const st = getComputedStyle(el);
            if (st.backgroundImage && st.backgroundImage !== 'none') return true;
        } catch (e) {}
        return false;
    }

    function isHiddenElement(el) {
        try {
            const st = getComputedStyle(el);
            if (st.display === 'none') return true;
            if (st.visibility === 'hidden' || st.visibility === 'collapse') return true;
            const op = parseFloat(st.opacity);
            if (!isNaN(op) && op < 0.1) return true;
            return false;
        } catch (e) { return false; }
    }

    function hasInteractiveUI(el) {
        return !!el.querySelector('button, a, input, select, textarea, [role="button"], [onclick]');
    }

    function classifyTrap(el) {
        if (!el || el.nodeType !== 1) return null;
        if (el.hasAttribute('data-safeimg-trap')) return null;
        if (el.closest && el.closest('#rf-logo, #safeimg-window, .rf-notifications')) return null;
        try {
            if (!isFullscreen(el)) return null;
            if (!hasImageContent(el)) return null;
            if (isHiddenElement(el)) return 'hidden-trap';
            const st = getComputedStyle(el);
            const z  = parseInt(st.zIndex, 10) || 0;
            if (z >= appState.zThreshold && !hasInteractiveUI(el)) return 'overlay-trap';
            return null;
        } catch (e) { return null; }
    }

    /* ============================================================
     * 5. NEUTRALIZE TRAP
     * ============================================================ */
    const BLACK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    function blackenChildren(el) {
        try {
            // Ảnh → gif đen
            el.querySelectorAll('img').forEach(i => { i.src = BLACK_PIXEL; });

            // Canvas → clear + phủ đen
            el.querySelectorAll('canvas').forEach(c => {
                try { c.getContext('2d')?.clearRect(0, 0, c.width, c.height); } catch (e) {}
                c.style.setProperty('background', '#000', 'important');
            });

            // SVG → filter đen
            el.querySelectorAll('svg').forEach(s => {
                s.style.setProperty('filter', 'brightness(0)', 'important');
            });

            // Video → pause + đen + disable + xóa poster
            el.querySelectorAll('video').forEach(v => {
                try { v.pause(); v.currentTime = 0; } catch (e) {}
                v.style.setProperty('filter', 'brightness(0) saturate(0)', 'important');
                v.style.setProperty('background', '#000', 'important');
                v.style.setProperty('pointer-events', 'none', 'important');
                try { v.removeAttribute('poster'); } catch (e) {}
            });

            // Iframe media → filter đen
            el.querySelectorAll('iframe').forEach(f => {
                const src = (f.src || f.getAttribute('src') || '').toLowerCase();
                if (/youtube|youtu\.be|vimeo|dailymotion|twitch|video/.test(src)) {
                    f.style.setProperty('filter', 'brightness(0) saturate(0)', 'important');
                    f.style.setProperty('pointer-events', 'none', 'important');
                }
            });
        } catch (e) {}
    }

    function neutralizeTrap(el, type) {
        if (!el) return;

        if (appState.trapAction === 'remove') {
            try { el.remove(); } catch (e) {}
            appState.stats.trapsBlocked++;
            appState.stats.lastAction = 'remove ' + type;
            safeSet('stats', appState.stats);
            refreshStatusUI();
            return;
        }

        if (appState.trapAction === 'hide') {
            el.style.setProperty('display', 'none', 'important');
            el.style.setProperty('visibility', 'hidden', 'important');
            el.style.setProperty('opacity', '0', 'important');
            el.style.setProperty('pointer-events', 'none', 'important');
            el.setAttribute('data-safeimg-trap', '1');
            if (el.tagName === 'VIDEO') { try { el.pause(); } catch (e) {} }
            appState.stats.trapsBlocked++;
            appState.stats.lastAction = 'hide ' + type;
            safeSet('stats', appState.stats);
            refreshStatusUI();
            return;
        }

        // === BLACK mode ===
        el.setAttribute('data-safeimg-trap', '1');
        try {
            const tag = el.tagName;

            if (tag === 'IMG') {
                el.src = BLACK_PIXEL;
                el.style.setProperty('background', '#000', 'important');
            }
            else if (tag === 'CANVAS') {
                try { el.getContext('2d')?.clearRect(0, 0, el.width, el.height); } catch (e) {}
                el.style.setProperty('background', '#000', 'important');
            }
            else if (tag === 'VIDEO') {
                try { el.pause(); el.currentTime = 0; } catch (e) {}
                el.style.setProperty('filter', 'brightness(0) saturate(0)', 'important');
                el.style.setProperty('background', '#000', 'important');
                el.style.setProperty('pointer-events', 'none', 'important');
                try { el.removeAttribute('poster'); } catch (e) {}
                el.querySelectorAll('source').forEach(s => s.remove());
            }
            else if (tag === 'IFRAME') {
                el.style.setProperty('filter', 'brightness(0) saturate(0)', 'important');
                el.style.setProperty('pointer-events', 'none', 'important');
            }
            else {
                el.style.setProperty('background-image', 'none', 'important');
                el.style.setProperty('background-color', '#000', 'important');
                blackenChildren(el);
            }

            if (!hasInteractiveUI(el)) {
                el.style.setProperty('pointer-events', 'none', 'important');
            }
        } catch (e) {}

        appState.stats.trapsBlocked++;
        appState.stats.lastAction = 'black ' + type;
        safeSet('stats', appState.stats);
        refreshStatusUI();
    }

    /* ============================================================
     * 6. OBSERVER + BACKUP SCAN
     * ============================================================ */
    let observer = null;
    let backupTimer = null;
    let lastScanCount = 0;

    function checkNode(el) {
        if (!el || el.nodeType !== 1) return;
        const type = classifyTrap(el);
        if (type) neutralizeTrap(el, type);
    }

    function checkSubtree(el) {
        if (!el || el.nodeType !== 1) return;
        checkNode(el);
        if (!el.querySelectorAll) return;
        try {
            el.querySelectorAll('img, canvas, svg, video, picture, iframe').forEach(checkNode);
            el.querySelectorAll('[style]').forEach(child => {
                const s = child.getAttribute('style') || '';
                if (s.indexOf('fixed') >= 0 ||
                    s.indexOf('absolute') >= 0 ||
                    s.indexOf('background-image') >= 0) checkNode(child);
            });
        } catch (e) {}
    }

    function startObserver() {
        if (observer || !appState.enabled || !appState.blockTraps || isWhitelisted()) return;
        if (!document.documentElement) return;
        try {
            observer = new MutationObserver(muts => {
                for (const m of muts) {
                    if (m.type === 'childList') {
                        for (const node of m.addedNodes) {
                            if (node.nodeType === 1) checkSubtree(node);
                        }
                    } else if (m.type === 'attributes') {
                        checkNode(m.target);
                    }
                }
            });
            observer.observe(document.documentElement, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['style', 'class']
            });
        } catch (e) { console.error('[SafeImg] observer error:', e); }
    }

    function stopObserver() {
        if (observer) { try { observer.disconnect(); } catch (e) {} observer = null; }
    }

    function startBackupScan() {
        if (backupTimer) clearInterval(backupTimer);
        if (!appState.enabled || !appState.blockTraps || isWhitelisted()) return;
        backupTimer = setInterval(() => {
            if (!appState.enabled || !appState.blockTraps || isWhitelisted()) return;
            try {
                let n = 0;
                document.querySelectorAll('img, canvas, svg, video, iframe').forEach(el => {
                    const t = classifyTrap(el);
                    if (t) { neutralizeTrap(el, t); n++; }
                });
                lastScanCount = n;
            } catch (e) {}
        }, Math.max(2000, appState.scanInterval));
    }

    /* ============================================================
     * 7. THEMES
     * ============================================================ */
    const Themes = {
        Default: {
            '--rf-text':'#f0f0f0','--rf-element-bg':'#232323','--rf-element-hover':'#2b2b2b',
            '--rf-element-stroke':'#343434','--rf-secondary-bg':'#181818','--rf-secondary-stroke':'#2a2a2a',
            '--rf-tab-text':'#cbd5e1','--rf-tab-text-selected':'#111827','--rf-input-bg':'#141414',
            '--rf-input-stroke':'#3f3f46','--rf-placeholder':'#94a3b8',
            bg:'#191919', topbar:'#222222', rail:'#2d2d2d', accent:'#3b82f6'
        },
        Light: {
            '--rf-text':'#1e293b','--rf-element-bg':'#f8fafc','--rf-element-hover':'#f1f5f9',
            '--rf-element-stroke':'#e2e8f0','--rf-secondary-bg':'#f1f5f9','--rf-secondary-stroke':'#cbd5e1',
            '--rf-tab-text':'#334155','--rf-tab-text-selected':'#ffffff','--rf-input-bg':'#ffffff',
            '--rf-input-stroke':'#cbd5e1','--rf-placeholder':'#64748b',
            bg:'#ffffff', topbar:'#f1f5f9', rail:'#e2e8f0', accent:'#0284c7'
        },
        Neon: {
            '--rf-text':'#e0f7ff','--rf-element-bg':'#111827','--rf-element-hover':'#182438',
            '--rf-element-stroke':'#1f2d44','--rf-secondary-bg':'#0d1424','--rf-secondary-stroke':'#1e293b',
            '--rf-tab-text':'#94a3b8','--rf-tab-text-selected':'#06101c','--rf-input-bg':'#080c16',
            '--rf-input-stroke':'#233552','--rf-placeholder':'#64748b',
            bg:'#0a0e1a', topbar:'#111827', rail:'#152033', accent:'#00d4ff'
        }
    };

    let currentThemeName = appState.theme || 'Neon';
    if (!Themes[currentThemeName]) currentThemeName = 'Neon';

    function computeOpacity(pct) {
        const c = Math.max(0, Math.min(96, Number(pct) || 0));
        return Math.max(0.04, Number((1 - c / 100).toFixed(2)));
    }

    function applyVisualCustomization() {
        const root = document.documentElement.style;
        const palette = Themes[currentThemeName] || Themes.Neon;
        Object.entries(palette).forEach(([k, v]) => {
            if (!['bg','topbar','rail','accent'].includes(k)) root.setProperty(k, v);
        });
        root.setProperty('--rf-bg', appState.colors.bg || palette.bg);
        root.setProperty('--rf-topbar', appState.colors.topbar || palette.topbar);
        root.setProperty('--rf-rail-bg', appState.colors.rail || palette.rail);
        root.setProperty('--rf-accent', appState.colors.accent || palette.accent);
        root.setProperty('--rf-opacity', String(computeOpacity(appState.transparencyPct)));
        root.setProperty('--rf-bubble-size',
            `${Math.max(10, Math.min(96, Number(appState.bubbleSize) || 40))}px`);
    }

    function applyTheme(name) {
        const palette = Themes[name] || Themes.Neon;
        currentThemeName = name;
        appState.theme = name;
        appState.colors = {
            bg: palette.bg,
            topbar: palette.topbar,
            rail: palette.rail,
            accent: palette.accent
        };
        safeSet('theme', name);
        safeSet('colors', appState.colors);
        applyVisualCustomization();
    }

    /* ============================================================
     * 8. NOTIFY + TOAST
     * ============================================================ */
    let notifContainer = null;

    function _notifyRaw(settings) {
        if (!document.body) return;
        settings = settings || {};
        if (!notifContainer) {
            notifContainer = document.createElement('div');
            notifContainer.className = 'rf-notifications';
            document.body.appendChild(notifContainer);
        }
        const n = document.createElement('div');
        n.className = 'rf-notification';
        n.innerHTML =
            `<div class="rf-notification-icon">🛡️</div>` +
            `<div class="rf-notification-body">` +
            `<div class="rf-notification-title"></div>` +
            `<div class="rf-notification-content"></div>` +
            `</div>` +
            `<div class="rf-notification-progress"></div>`;
        n.querySelector('.rf-notification-title').textContent = settings.Title || 'SafeImg';
        n.querySelector('.rf-notification-content').textContent = settings.Content || '';
        notifContainer.appendChild(n);

        const duration = (settings.Duration || 3) * 1000;
        const progress = n.querySelector('.rf-notification-progress');
        progress.style.width = '0%';
        progress.style.transition = `width ${duration}ms linear`;
        requestAnimationFrame(() => {
            n.classList.add('rf-show');
            progress.style.width = '100%';
        });
        setTimeout(() => {
            n.classList.remove('rf-show');
            n.classList.add('rf-hide');
            setTimeout(() => n.remove(), 350);
        }, duration);
    }

    function notify(settings) {
        if (appState.silent && !settings?._force) return;
        return _notifyRaw(settings);
    }

    let statusRefreshFn = () => {};
    function refreshStatusUI() { statusRefreshFn(); }

    function showStatus(msg, isError = false) {
        const status = document.getElementById('vm-status');
        if (status) {
            status.style.color = isError ? '#fb7185' : '#34d399';
            status.innerText = msg;
        }
        if ((appState.silent || !appState.showToast) && !isError) return;
        _notifyRaw({
            Title: isError ? 'Cảnh báo' : 'SafeImg',
            Content: msg,
            Duration: isError ? 3.5 : 2.2
        });
    }

    /* ============================================================
     * 9. RAYFIELD CSS
     * ============================================================ */
    function injectCSS(cssText, id) {
        if (document.getElementById(id)) return;
        const s = document.createElement('style');
        s.id = id;
        s.textContent = cssText;
        (document.head || document.documentElement || document.body).appendChild(s);
    }

    function injectRayfieldStyles() {
        injectCSS(`:root{--rf-opacity:0.96;--rf-bubble-size:40px;--rf-bg:#0a0e1a;--rf-topbar:#111827;--rf-rail-bg:#152033;--rf-accent:#00d4ff}
.rf-window,.rf-window *,.rf-icon,.rf-icon *,.rf-notifications,.rf-notifications *{box-sizing:border-box;font-family:-apple-system,'Segoe UI',Roboto,'Helvetica Neue',sans-serif;-webkit-font-smoothing:antialiased}
#rf-logo.rf-icon{position:fixed;width:var(--rf-bubble-size,40px);height:var(--rf-bubble-size,40px);min-width:20px;min-height:20px;border-radius:50%;background:var(--rf-accent,#00d4ff);color:#06101c;display:flex;align-items:center;justify-content:center;font-size:calc(var(--rf-bubble-size,40px) * 0.42);font-weight:900;cursor:grab;z-index:2147483645;box-shadow:0 0 14px rgba(0,0,0,0.55);user-select:none;opacity:var(--rf-opacity,0.96);transition:width 0.16s ease,height 0.16s ease,font-size 0.16s ease,opacity 0.16s ease,background 0.2s ease}
#rf-logo.rf-icon::before{content:'';position:absolute;inset:-3px;border-radius:50%;border:1.5px solid var(--rf-accent,#00d4ff);animation:rf-pulse-ring 2.2s ease-out infinite;pointer-events:none}
@keyframes rf-pulse-ring{0%{transform:scale(1);opacity:0.7}100%{transform:scale(1.75);opacity:0}}
#rf-logo.rf-icon:hover{filter:brightness(1.15)}
#rf-logo.rf-icon:active{cursor:grabbing}
#rf-logo.rf-icon.rf-hidden-all{display:none!important}
#rf-logo.rf-icon.rf-off{background:#64748b!important}
#rf-logo.rf-icon.rf-off::before{border-color:#64748b!important;animation:none!important;opacity:0.3!important}
.rf-window{position:fixed;width:510px;height:540px;min-width:310px;min-height:240px;max-width:calc(100vw - 16px);max-height:calc(100vh - 20px);background:var(--rf-bg);border-radius:10px;border:1px solid var(--rf-element-stroke);box-shadow:0 18px 60px rgba(0,0,0,0.72);display:none;flex-direction:column;overflow:hidden;z-index:2147483646;opacity:var(--rf-opacity,0.96);transform:scale(0.95) translateY(14px);user-select:none;color:var(--rf-text);transition:opacity 0.22s ease,transform 0.28s cubic-bezier(0.22,1,0.36,1)}
.rf-window.rf-open{display:flex;transform:scale(1) translateY(0)}
.rf-window.rf-hidden{display:none!important}
.rf-window.rf-maximized{left:10px!important;top:10px!important;width:calc(100vw - 20px)!important;height:calc(100vh - 20px)!important}
.rf-window.rf-minimised{height:46px!important;min-height:46px!important}
.rf-window.rf-minimised .rf-tablist,.rf-window.rf-minimised .rf-elements,.rf-window.rf-minimised .rf-resize-handle{display:none!important}
.rf-loading{position:absolute;inset:0;background:var(--rf-bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;z-index:25;transition:opacity 0.4s ease}
.rf-loading.rf-fade{opacity:0;pointer-events:none}
.rf-spinner{width:30px;height:30px;border-radius:50%;border:3px solid rgba(255,255,255,0.15);border-top-color:var(--rf-accent);animation:rf-spin 0.8s linear infinite}
@keyframes rf-spin{to{transform:rotate(360deg)}}
.rf-topbar{height:46px;min-height:46px;background:var(--rf-topbar);display:flex;align-items:center;justify-content:space-between;padding:0 12px;cursor:grab;border-bottom:1px solid var(--rf-element-stroke)}
.rf-topbar:active{cursor:grabbing}
.rf-title-wrap{display:flex;align-items:center;gap:8px;min-width:0}
.rf-mini-badge{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 5px;border-radius:6px;background:var(--rf-accent);color:#06101c;font-weight:900;font-size:11px;flex-shrink:0}
.rf-title{font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rf-topbar-buttons{display:flex;gap:4px;flex-shrink:0}
.rf-topbar-btn{width:28px;height:28px;border:1px solid transparent;background:rgba(255,255,255,0.05);color:var(--rf-text);cursor:pointer;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;transition:all 0.18s ease}
.rf-topbar-btn:hover{background:rgba(255,255,255,0.14);border-color:var(--rf-element-stroke)}
.rf-tablist{position:relative;display:flex;gap:6px;padding:8px 12px;background:var(--rf-rail-bg);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;scroll-behavior:smooth;border-bottom:1px solid var(--rf-element-stroke);flex-shrink:0}
.rf-tablist::-webkit-scrollbar{display:none}
.rf-tab-btn{padding:6px 12px;height:30px;border-radius:7px;background:rgba(255,255,255,0.05);color:var(--rf-tab-text);border:1px solid var(--rf-element-stroke);cursor:pointer;font-size:12px;font-weight:600;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;flex-shrink:0;transition:all 0.2s ease}
.rf-tab-btn:hover{transform:translateY(-1px);border-color:var(--rf-accent)}
.rf-tab-btn.rf-active{background:var(--rf-accent);color:var(--rf-tab-text-selected);border-color:transparent;box-shadow:0 3px 12px rgba(0,0,0,0.28)}
.rf-elements{flex:1;overflow-y:auto;overflow-x:hidden;padding:10px 12px 14px;display:flex;flex-direction:column;gap:7px}
.rf-elements::-webkit-scrollbar{width:6px}
.rf-elements::-webkit-scrollbar-thumb{background:var(--rf-element-stroke);border-radius:3px}
.rf-page{display:none;flex-direction:column;gap:7px}
.rf-page.rf-active{display:flex;animation:rf-tab-slide-left 0.26s cubic-bezier(0.22,1,0.36,1)}
@keyframes rf-tab-slide-left{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:translateX(0)}}
.rf-page.rf-active > .rf-anim-item{opacity:0;transform:translateY(10px);animation:rf-elem-slide-up 0.28s cubic-bezier(0.22,1,0.36,1) forwards;animation-delay:calc(var(--rf-idx,0) * 32ms)}
@keyframes rf-elem-slide-up{to{opacity:1;transform:translateY(0)}}
.rf-section{padding:3px 2px 1px;font-weight:700;font-size:12px;display:flex;align-items:center;gap:7px;color:var(--rf-text);opacity:0.92}
.rf-section::before{content:'';width:3px;height:13px;background:var(--rf-accent);border-radius:2px}
.rf-element{position:relative;overflow:hidden;background:var(--rf-element-bg);border:1px solid var(--rf-element-stroke);border-radius:7px;padding:8px 11px;font-size:12.5px;transition:background 0.18s ease,border-color 0.18s ease,transform 0.14s ease}
.rf-ripple{position:absolute;border-radius:50%;background:rgba(255,255,255,0.28);transform:scale(0);animation:rf-ripple-anim 0.55s linear;pointer-events:none}
@keyframes rf-ripple-anim{to{transform:scale(2.4);opacity:0}}
.rf-button{cursor:pointer;display:flex;align-items:center;justify-content:center;font-weight:700;min-height:35px}
.rf-button:hover{background:var(--rf-element-hover);border-color:var(--rf-accent);transform:translateY(-1px)}
.rf-button:active{transform:scale(0.985)}
.rf-btn-accent{background:var(--rf-accent);color:#06101c;border-color:transparent}
.rf-btn-orange{background:linear-gradient(135deg,#f97316,#ea580c);border-color:transparent;color:#ffffff}
.rf-btn-violet{background:linear-gradient(135deg,#8b5cf6,#7c3aed);border-color:transparent;color:#ffffff}
.rf-btn-teal{background:linear-gradient(135deg,#14b8a6,#0d9488);border-color:transparent;color:#ffffff}
.rf-btn-sky{background:linear-gradient(135deg,#0ea5e9,#0284c7);border-color:transparent;color:#ffffff}
.rf-btn-blue{background:linear-gradient(135deg,#3b82f6,#2563eb);border-color:transparent;color:#ffffff}
.rf-btn-amber{background:linear-gradient(135deg,#f59e0b,#d97706);border-color:transparent;color:#111827}
.rf-btn-danger{background:linear-gradient(135deg,#ef4444,#dc2626);border-color:transparent;color:#ffffff}
.rf-toggle{cursor:pointer;display:flex;align-items:center;justify-content:space-between;min-height:35px}
.rf-toggle:hover{background:var(--rf-element-hover)}
.rf-toggle-switch{width:38px;height:20px;border-radius:10px;background:rgba(15,23,42,0.75);border:1px solid #64748b;position:relative;transition:all 0.25s ease;flex-shrink:0}
.rf-toggle-dot{position:absolute;top:50%;left:2px;transform:translateY(-50%) scale(1);width:12px;height:12px;border-radius:50%;background:#94a3b8;transition:left 0.3s cubic-bezier(0.34,1.56,0.64,1),transform 0.25s ease,background 0.2s ease}
.rf-toggle.rf-on .rf-toggle-switch{border-color:var(--rf-accent);box-shadow:0 0 14px var(--rf-accent)}
.rf-toggle.rf-on .rf-toggle-dot{left:22px;transform:translateY(-50%) scale(1.12);background:var(--rf-accent)}
.rf-slider-row{display:flex;flex-direction:column;gap:5px}
.rf-slider-top{display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:600}
.rf-range{width:100%;accent-color:var(--rf-accent);cursor:pointer;transition:transform 0.16s ease}
.rf-range:active{transform:scaleY(1.15)}
.rf-dropdown{display:flex;flex-direction:column;gap:6px}
.rf-dropdown-header{display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-weight:600;font-size:12px}
.rf-dropdown-badge{padding:2px 8px;border-radius:5px;background:var(--rf-secondary-bg);border:1px solid var(--rf-element-stroke);color:var(--rf-accent);font-size:11px}
.rf-dropdown-list{display:none;flex-direction:column;gap:4px;padding-top:4px;border-top:1px solid var(--rf-element-stroke)}
.rf-dropdown.rf-open .rf-dropdown-list{display:flex;animation:rf-elem-slide-up 0.2s ease}
.rf-dropdown-opt{padding:6px 8px;border-radius:5px;background:var(--rf-secondary-bg);cursor:pointer;font-size:12px;display:flex;justify-content:space-between}
.rf-dropdown-opt:hover{border:1px solid var(--rf-accent)}
.rf-dropdown-opt.rf-selected{color:var(--rf-accent);font-weight:700}
.rf-textarea,.rf-input-box,.rf-inline-input{width:100%;background:var(--rf-input-bg);border:1px solid var(--rf-input-stroke);border-radius:6px;padding:7px 9px;color:var(--rf-text);font-size:12px;line-height:1.4;outline:none;user-select:text}
.rf-textarea{min-height:68px;resize:vertical}
.rf-textarea:focus,.rf-input-box:focus,.rf-inline-input:focus{border-color:var(--rf-accent)}
.rf-paragraph-box{background:var(--rf-secondary-bg);border:1px solid var(--rf-secondary-stroke);border-radius:7px;padding:9px 11px;font-size:12px;line-height:1.5;white-space:pre-line}
.rf-paragraph-title{font-weight:700;margin-bottom:4px;color:var(--rf-accent)}
.rf-status-bar{padding:7px 12px;background:var(--rf-secondary-bg);border-top:1px solid var(--rf-element-stroke);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px}
#vm-status{color:#34d399;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rf-resize-handle{position:absolute;right:2px;bottom:2px;width:14px;height:14px;cursor:nwse-resize;display:flex;align-items:flex-end;justify-content:flex-end;padding:2px;opacity:0.65;z-index:5}
.rf-resize-handle::after{content:'◢';font-size:10px;color:var(--rf-accent);line-height:1}
.rf-window.rf-maximized .rf-resize-handle{display:none!important}
.rf-notifications{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center;z-index:2147483647;pointer-events:none}
.rf-notification{background:var(--rf-bg);border-radius:8px;padding:10px 14px;min-width:260px;max-width:370px;color:var(--rf-text);box-shadow:0 12px 32px rgba(0,0,0,0.6);display:flex;gap:10px;align-items:flex-start;opacity:0;transform:translateY(16px) scale(0.95);transition:all 0.35s ease;pointer-events:auto;position:relative;overflow:hidden;border:1px solid var(--rf-element-stroke)}
.rf-notification.rf-show{opacity:1;transform:translateY(0) scale(1)}
.rf-notification.rf-hide{opacity:0;transform:translateY(-10px) scale(0.92)}
.rf-notification-title{font-weight:700;font-size:12px;margin-bottom:2px}
.rf-notification-content{font-size:11.5px;opacity:0.88;white-space:pre-line}
.rf-notification-progress{position:absolute;bottom:0;left:0;height:2px;background:var(--rf-accent)}
`, 'rf-safeimg-style');
    }

    function attachRippleEffect(el) {
        if (!el || el._rfRippleBound) return;
        el._rfRippleBound = true;
        el.addEventListener('pointerdown', (e) => {
            const rect = el.getBoundingClientRect();
            const ripple = document.createElement('span');
            ripple.className = 'rf-ripple';
            const size = Math.max(rect.width, rect.height) * 1.4;
            ripple.style.width = size + 'px';
            ripple.style.height = size + 'px';
            ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
            ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
            el.appendChild(ripple);
            setTimeout(() => ripple.remove(), 550);
        });
    }

    /* ============================================================
     * 10. APPLY/TOGGLE LOGIC
     * ============================================================ */
    function updateBubbleVisual() {
        const logo = document.getElementById('rf-logo');
        if (!logo) return;
        logo.classList.toggle('rf-off', !appState.enabled);
        logo.textContent = appState.enabled ? '🛡️' : '👁️';
    }

    function applyCompactBubble() {
        const logo = document.getElementById('rf-logo');
        if (!logo) return;
        if (appState.compactMode) {
            logo.style.setProperty('width', '18px', 'important');
            logo.style.setProperty('height', '18px', 'important');
            logo.style.setProperty('min-width', '18px', 'important');
            logo.style.setProperty('min-height', '18px', 'important');
            logo.style.setProperty('font-size', '9px', 'important');
        } else {
            ['width','height','min-width','min-height','font-size']
                .forEach(p => logo.style.removeProperty(p));
        }
    }

    function applyAll() {
        if (appState.enabled) {
            applyHideCSS();
            startObserver();
            startBackupScan();
        } else {
            removeHideCSS();
            stopObserver();
            if (backupTimer) { clearInterval(backupTimer); backupTimer = null; }
        }
        updateBubbleVisual();
        persist();
        refreshStatusUI();
    }

    function toggleEnabled() {
        if (isWhitelisted() && !appState.enabled) {
            showStatus('Trang này đang trong whitelist', true);
            return;
        }
        appState.enabled = !appState.enabled;
        applyAll();
        showStatus(appState.enabled ? '🛡️ Bảo vệ: BẬT' : '👁️ Bảo vệ: TẮT');
    }

    /* ============================================================
     * 11. EXPORT / IMPORT
     * ============================================================ */
    function exportAllData() {
        const data = {
            version: VERSION,
            exportedAt: new Date().toISOString(),
            appState: {
                enabled: appState.enabled,
                hideImages: appState.hideImages,
                blockTraps: appState.blockTraps,
                trapAction: appState.trapAction,
                zThreshold: appState.zThreshold,
                scanInterval: appState.scanInterval,
                silent: appState.silent,
                showToast: appState.showToast,
                theme: currentThemeName,
                bubbleSize: appState.bubbleSize,
                transparencyPct: appState.transparencyPct,
                compactMode: appState.compactMode,
                keyboardShortcuts: appState.keyboardShortcuts
            },
            whitelist: appState.whitelist
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `safeimg_backup_${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        showStatus('Đã xuất file backup');
    }

    function importAllData(jsonText) {
        try {
            const data = JSON.parse(jsonText);
            if (!data.version) throw new Error('Invalid file');
            if (data.appState) {
                Object.entries(data.appState).forEach(([k, v]) => {
                    if (k === 'theme') applyTheme(v);
                    else appState[k] = v;
                });
            }
            if (data.whitelist) appState.whitelist = data.whitelist;
            persist();
            applyAll();
            showStatus(`Import OK (v${data.version})`);
            return true;
        } catch (err) {
            showStatus('Import lỗi: ' + err.message, true);
            return false;
        }
    }

    /* ============================================================
     * 12. KEYBOARD SHORTCUTS
     * ============================================================ */
    function initKeyboardShortcuts() {
        if (!appState.keyboardShortcuts) return;
        document.addEventListener('keydown', (e) => {
            if (!e.ctrlKey || !e.shiftKey) return;
            const active = document.activeElement;
            if (active && (active.tagName === 'INPUT' ||
                active.tagName === 'TEXTAREA' ||
                active.isContentEditable)) return;
            const key = e.key.toLowerCase();

            if (key === 'i') { e.preventDefault(); toggleEnabled(); return; }
            if (key === 'm') {
                e.preventDefault();
                const winEl = document.getElementById('safeimg-window');
                if (winEl) {
                    const isOpen = winEl.classList.contains('rf-open') &&
                                   !winEl.classList.contains('rf-hidden');
                    if (isOpen) {
                        winEl.classList.remove('rf-open');
                        winEl.classList.add('rf-hidden');
                    } else {
                        winEl.classList.remove('rf-hidden');
                        winEl.classList.add('rf-open');
                    }
                } else {
                    document.getElementById('rf-logo')?.click();
                }
                return;
            }
            if (key === 'b') {
                e.preventDefault();
                document.getElementById('rf-logo')?.classList.toggle('rf-hidden-all');
                return;
            }
            if (key === 's') {
                e.preventDefault();
                const n = manualScan();
                showStatus(`Đã quét: +${n} trap`);
                return;
            }
            if (key === 'h') {
                e.preventDefault();
                notify({
                    Title: '📊 Quick Info',
                    Content:
                        `Enabled: ${appState.enabled}\n` +
                        `Hide images/videos: ${appState.hideImages}\n` +
                        `Traps blocked: ${appState.stats.trapsBlocked}\n` +
                        `Host: ${getHost()}`,
                    Duration: 4,
                    _force: true
                });
                return;
            }
        }, true);
    }

    function manualScan() {
        let n = 0;
        try {
            document.querySelectorAll('img, canvas, svg, video, iframe').forEach(el => {
                const t = classifyTrap(el);
                if (t) { neutralizeTrap(el, t); n++; }
            });
        } catch (e) {}
        return n;
    }

    /* ============================================================
     * 13. UI BUILDER (Rayfield)
     * ============================================================ */
    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c =>
            ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
    }

    function createToolkitUI() {
        if (!isTopFrame || !document.body) return;
        injectRayfieldStyles();
        applyVisualCustomization();

        let allHidden = false, minimisedFlag = false, maximizedFlag = false;
        let logo = document.getElementById('rf-logo');
        let winEl = document.getElementById('safeimg-window');

        function setWindowOpen(open) {
            if (!winEl) return;
            if (open) {
                allHidden = false;
                logo?.classList.remove('rf-hidden-all');
                winEl.classList.remove('rf-hidden');
                winEl.classList.add('rf-open');
            } else {
                winEl.classList.remove('rf-open');
                winEl.classList.add('rf-hidden');
            }
        }

        /* --- BUBBLE --- */
        if (!logo) {
            logo = document.createElement('div');
            logo.id = 'rf-logo';
            logo.className = 'rf-icon';
            logo.textContent = '🛡️';
            logo.title = 'Safe Image Hider — Click để mở, kéo để di chuyển';
            const savedPos = safeGet('logo_pos', null);
            const sz = Math.max(20, Math.min(96, Number(appState.bubbleSize) || 40));
            const defaultX = Math.max(8, 12);
            const defaultY = Math.max(8, win.innerHeight - sz - 18);
            const initX = savedPos && typeof savedPos.x === 'number'
                ? Math.max(4, Math.min(win.innerWidth - sz - 4, savedPos.x))
                : defaultX;
            const initY = savedPos && typeof savedPos.y === 'number'
                ? Math.max(4, Math.min(win.innerHeight - sz - 4, savedPos.y))
                : defaultY;
            logo.style.left = initX + 'px';
            logo.style.top = initY + 'px';

            let dragging = false, moved = false, offX = 0, offY = 0, startX = 0, startY = 0;
            logo.addEventListener('mousedown', (e) => {
                if (e.button !== 0) return;
                dragging = true; moved = false;
                offX = e.clientX - logo.offsetLeft;
                offY = e.clientY - logo.offsetTop;
                startX = e.clientX; startY = e.clientY;
                e.preventDefault();
            });
            document.addEventListener('mousemove', (e) => {
                if (!dragging) return;
                if (Math.abs(e.clientX - startX) > 3 ||
                    Math.abs(e.clientY - startY) > 3) moved = true;
                if (!moved) return;
                const curW = logo.offsetWidth || 40;
                const curH = logo.offsetHeight || 40;
                logo.style.left = Math.max(4, Math.min(win.innerWidth - curW - 4, e.clientX - offX)) + 'px';
                logo.style.top = Math.max(4, Math.min(win.innerHeight - curH - 4, e.clientY - offY)) + 'px';
            });
            document.addEventListener('mouseup', () => {
                if (!dragging) return;
                dragging = false;
                if (moved) {
                    safeSet('logo_pos', { x: logo.offsetLeft, y: logo.offsetTop });
                } else {
                    const isOpen = winEl && winEl.classList.contains('rf-open') &&
                                   !winEl.classList.contains('rf-hidden');
                    setWindowOpen(!isOpen);
                }
            });
            document.body.appendChild(logo);
            setTimeout(() => { applyCompactBubble(); updateBubbleVisual(); }, 300);
        }

        /* --- WINDOW --- */
        if (!winEl) {
            winEl = document.createElement('div');
            winEl.id = 'safeimg-window';
            winEl.className = 'rf-window';
            const initW = Math.max(310, Math.min(win.innerWidth - 16, Number(appState.winSize?.width) || 510));
            const initH = Math.max(240, Math.min(win.innerHeight - 20, Number(appState.winSize?.height) || 540));
            winEl.style.width = initW + 'px';
            winEl.style.height = initH + 'px';
            const savedPos = safeGet('win_pos', null);
            const wl = savedPos && typeof savedPos.left === 'number'
                ? Math.max(8, Math.min(win.innerWidth - 140, savedPos.left))
                : Math.max(10, Math.round(win.innerWidth / 2 - initW / 2));
            const wt = savedPos && typeof savedPos.top === 'number'
                ? Math.max(8, Math.min(win.innerHeight - 100, savedPos.top))
                : Math.max(10, Math.round(win.innerHeight / 2 - initH / 2));
            winEl.style.left = wl + 'px';
            winEl.style.top = wt + 'px';

            winEl.innerHTML = `
                <div class="rf-loading" id="rf-splash">
                    <div class="rf-spinner"></div>
                    <div style="font-weight:700;font-size:13px;">SafeImg</div>
                    <div style="font-size:11px;opacity:0.7;">Smart Trap Blocker • Rayfield UI • v${VERSION}</div>
                </div>
                <div class="rf-topbar" id="si-header">
                    <div class="rf-title-wrap">
                        <span class="rf-mini-badge">SI</span>
                        <div class="rf-title">Safe Image Hider v${VERSION}</div>
                    </div>
                    <div class="rf-topbar-buttons">
                        <button class="rf-topbar-btn" data-act="theme" title="Đổi theme">🎨</button>
                        <button class="rf-topbar-btn" data-act="max" title="Phóng to / Khôi phục">⬜</button>
                        <button class="rf-topbar-btn" data-act="min" title="Thu gọn">−</button>
                        <button class="rf-topbar-btn" data-act="close" title="Ẩn">&times;</button>
                    </div>
                </div>
                <div class="rf-tablist" id="rf-tablist"></div>
                <div class="rf-elements" id="rf-elements"></div>
                <div class="rf-resize-handle" id="rf-resize-handle"></div>
                <div class="rf-status-bar">
                    <span id="vm-status">Sẵn sàng</span>
                    <span id="vm-stats" style="font-weight:700;opacity:0.85;">0 trap</span>
                </div>
            `;
            document.body.appendChild(winEl);
            setTimeout(() => {
                const s = document.getElementById('rf-splash');
                if (s) { s.classList.add('rf-fade'); setTimeout(() => s.remove(), 420); }
            }, 500);
        }

        const tabListEl = document.getElementById('rf-tablist');
        const elementsContainer = document.getElementById('rf-elements');
        let isFirstTab = true;

        function createTab(tabName) {
            const slug = tabName.toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '') || `tab-${Math.random().toString(36).slice(2, 6)}`;
            const btn = document.createElement('button');
            btn.className = 'rf-tab-btn' + (isFirstTab ? ' rf-active' : '');
            btn.dataset.page = slug;
            btn.textContent = tabName;
            attachRippleEffect(btn);
            const page = document.createElement('div');
            page.className = 'rf-page' + (isFirstTab ? ' rf-active' : '');
            page.id = `rf-page-${slug}`;
            let itemIdx = 0;

            btn.addEventListener('click', () => {
                if (minimisedFlag) return;
                Array.from(tabListEl.querySelectorAll('.rf-tab-btn'))
                    .forEach(b => b.classList.toggle('rf-active', b === btn));
                Array.from(elementsContainer.querySelectorAll('.rf-page'))
                    .forEach(p => p.classList.toggle('rf-active', p === page));
                btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            });
            isFirstTab = false;
            tabListEl.appendChild(btn);
            elementsContainer.appendChild(page);

            function registerAnim(el) {
                el.classList.add('rf-anim-item');
                el.style.setProperty('--rf-idx', String(itemIdx++));
                page.appendChild(el);
                return el;
            }

            return {
                CreateSection(title) {
                    const sec = document.createElement('div');
                    sec.className = 'rf-section';
                    sec.textContent = title;
                    return registerAnim(sec);
                },
                CreateParagraph(cfg = {}) {
                    const box = document.createElement('div');
                    box.className = 'rf-paragraph-box';
                    if (cfg.Title) {
                        const t = document.createElement('div');
                        t.className = 'rf-paragraph-title';
                        t.textContent = cfg.Title;
                        box.appendChild(t);
                    }
                    const c = document.createElement('div');
                    c.textContent = cfg.Content || '';
                    box.appendChild(c);
                    return registerAnim(box);
                },
                CreateButton(cfg = {}) {
                    const btnEl = document.createElement('div');
                    btnEl.className = 'rf-element rf-button ' + (cfg.ClassName || '');
                    btnEl.textContent = cfg.Name || 'Button';
                    attachRippleEffect(btnEl);
                    btnEl.addEventListener('click', () => {
                        try {
                            if (typeof cfg.Callback === 'function') cfg.Callback();
                        } catch (err) {
                            notify({ Title: 'Lỗi', Content: String(err.message || err), Duration: 4, _force: true });
                        }
                    });
                    return registerAnim(btnEl);
                },
                CreateToggle(cfg = {}) {
                    const flag = cfg.Flag;
                    const initVal = flag && appState.flags[flag] !== undefined
                        ? !!appState.flags[flag]
                        : !!cfg.CurrentValue;
                    const row = document.createElement('div');
                    row.className = 'rf-element rf-toggle' + (initVal ? ' rf-on' : '');
                    row.innerHTML = `<span></span><div class="rf-toggle-switch"><div class="rf-toggle-dot"></div></div>`;
                    row.querySelector('span').textContent = cfg.Name || 'Toggle';
                    attachRippleEffect(row);
                    let stateVal = initVal;
                    function setState(next, invokeCb = true) {
                        stateVal = !!next;
                        row.classList.toggle('rf-on', stateVal);
                        if (flag) {
                            appState.flags[flag] = stateVal;
                            safeSet('flags', appState.flags);
                        }
                        if (invokeCb && typeof cfg.Callback === 'function') {
                            try { cfg.Callback(stateVal); } catch (e) {}
                        }
                    }
                    row.addEventListener('click', () => setState(!stateVal, true));
                    registerAnim(row);
                    return { Set: (v) => setState(v, true), Get: () => stateVal };
                },
                CreateSlider(cfg = {}) {
                    const rangeArr = Array.isArray(cfg.Range) ? cfg.Range : [0, 100];
                    const min = Number(rangeArr[0] ?? 0);
                    const max = Number(rangeArr[1] ?? 100);
                    const step = Number(cfg.Increment ?? 1);
                    const suffix = cfg.Suffix || '';
                    const flag = cfg.Flag;
                    const startVal = flag && appState.flags[flag] !== undefined
                        ? Number(appState.flags[flag])
                        : Number(cfg.CurrentValue ?? min);
                    const wrap = document.createElement('div');
                    wrap.className = 'rf-element rf-slider-row';
                    wrap.innerHTML =
                        `<div class="rf-slider-top">` +
                        `<span class="rf-sl-name"></span>` +
                        `<span class="rf-sl-val"></span>` +
                        `</div>` +
                        `<input type="range" class="rf-range" min="${min}" max="${max}" step="${step}" value="${startVal}">`;
                    wrap.querySelector('.rf-sl-name').textContent = cfg.Name || 'Slider';
                    const valEl = wrap.querySelector('.rf-sl-val');
                    const inputEl = wrap.querySelector('input[type="range"]');
                    valEl.textContent = `${startVal}${suffix}`;
                    inputEl.addEventListener('input', () => {
                        const v = Number(inputEl.value);
                        valEl.textContent = `${v}${suffix}`;
                        if (flag) {
                            appState.flags[flag] = v;
                            safeSet('flags', appState.flags);
                        }
                        if (typeof cfg.Callback === 'function') {
                            try { cfg.Callback(v); } catch (e) {}
                        }
                    });
                    return registerAnim(wrap);
                },
                CreateDropdown(cfg = {}) {
                    const opts = Array.isArray(cfg.Options) ? cfg.Options : [];
                    const flag = cfg.Flag;
                    const saved = flag && appState.flags[flag] !== undefined
                        ? appState.flags[flag]
                        : (cfg.CurrentOption || [opts[0] || '']);
                    let selectedList = Array.isArray(saved) ? saved.slice() : [saved];
                    const box = document.createElement('div');
                    box.className = 'rf-element rf-dropdown';
                    box.innerHTML =
                        `<div class="rf-dropdown-header">` +
                        `<span class="rf-dd-title"></span>` +
                        `<span class="rf-dropdown-badge"></span>` +
                        `</div>` +
                        `<div class="rf-dropdown-list"></div>`;
                    box.querySelector('.rf-dd-title').textContent = cfg.Name || 'Dropdown';
                    const badge = box.querySelector('.rf-dropdown-badge');
                    const listEl = box.querySelector('.rf-dropdown-list');
                    badge.textContent = selectedList.join(', ') || '-';
                    box.querySelector('.rf-dropdown-header').addEventListener('click', () => {
                        box.classList.toggle('rf-open');
                    });
                    opts.forEach((opt) => {
                        const item = document.createElement('div');
                        item.className = 'rf-dropdown-opt' + (selectedList.includes(opt) ? ' rf-selected' : '');
                        item.innerHTML =
                            `<span>${escapeHtml(opt)}</span>` +
                            `<span>${selectedList.includes(opt) ? '✓' : ''}</span>`;
                        item.addEventListener('click', () => {
                            selectedList = [opt];
                            badge.textContent = opt;
                            Array.from(listEl.children).forEach((ch, i) => {
                                const active = opts[i] === opt;
                                ch.classList.toggle('rf-selected', active);
                                ch.lastChild.textContent = active ? '✓' : '';
                            });
                            box.classList.remove('rf-open');
                            if (flag) {
                                appState.flags[flag] = selectedList;
                                safeSet('flags', appState.flags);
                            }
                            if (typeof cfg.Callback === 'function') {
                                try { cfg.Callback(selectedList); } catch (e) {}
                            }
                        });
                        listEl.appendChild(item);
                    });
                    return registerAnim(box);
                },
                CreateInput(cfg = {}) {
                    const flag = cfg.Flag;
                    const initVal = flag && appState.flags[flag] !== undefined
                        ? String(appState.flags[flag])
                        : (cfg.CurrentValue ? String(cfg.CurrentValue) : '');
                    const wrap = document.createElement('div');
                    wrap.className = 'rf-element';
                    wrap.style.display = 'flex';
                    wrap.style.flexDirection = 'column';
                    wrap.style.gap = '5px';
                    const lbl = document.createElement('div');
                    lbl.style.fontWeight = '600';
                    lbl.style.fontSize = '12px';
                    lbl.textContent = cfg.Name || 'Input';
                    const inp = document.createElement('input');
                    inp.type = 'text';
                    inp.className = 'rf-inline-input';
                    inp.placeholder = cfg.PlaceholderText || '';
                    inp.value = initVal;
                    inp.addEventListener('change', () => {
                        if (flag) {
                            appState.flags[flag] = inp.value;
                            safeSet('flags', appState.flags);
                        }
                        if (typeof cfg.Callback === 'function') {
                            try { cfg.Callback(inp.value); } catch (e) {}
                        }
                    });
                    wrap.appendChild(lbl);
                    wrap.appendChild(inp);
                    return registerAnim(wrap);
                }
            };
        }

        winEl.querySelector('[data-act="close"]')?.addEventListener('click', () => setWindowOpen(false));
        winEl.querySelector('[data-act="min"]')?.addEventListener('click', () => {
            minimisedFlag = !minimisedFlag;
            winEl.classList.toggle('rf-minimised', minimisedFlag);
        });
        winEl.querySelector('[data-act="max"]')?.addEventListener('click', () => {
            maximizedFlag = !maximizedFlag;
            winEl.classList.toggle('rf-maximized', maximizedFlag);
        });
        winEl.querySelector('[data-act="theme"]')?.addEventListener('click', () => {
            const list = Object.keys(Themes);
            const next = list[(list.indexOf(currentThemeName) + 1) % list.length];
            applyTheme(next);
            showStatus(`Đổi theme: ${next}`);
        });

        /* --- DRAG --- */
        (function makeDraggable() {
            const handle = winEl.querySelector('#si-header');
            let sx = 0, sy = 0, ox = 0, oy = 0, drag = false;
            handle.addEventListener('mousedown', (e) => {
                if (e.target.closest('.rf-topbar-btn')) return;
                drag = true;
                sx = e.clientX; sy = e.clientY;
                const r = winEl.getBoundingClientRect();
                ox = r.left; oy = r.top;
                e.preventDefault();
            });
            document.addEventListener('mousemove', (e) => {
                if (!drag) return;
                winEl.style.left = (ox + e.clientX - sx) + 'px';
                winEl.style.top = (oy + e.clientY - sy) + 'px';
            });
            document.addEventListener('mouseup', () => {
                if (drag) safeSet('win_pos', { left: winEl.offsetLeft, top: winEl.offsetTop });
                drag = false;
            });
        })();

        /* --- RESIZE --- */
        (function makeResizable() {
            const handle = winEl.querySelector('#rf-resize-handle');
            if (!handle) return;
            let sx = 0, sy = 0, ow = 0, oh = 0, resize = false;
            handle.addEventListener('mousedown', (e) => {
                if (winEl.classList.contains('rf-maximized')) return;
                resize = true;
                sx = e.clientX; sy = e.clientY;
                ow = winEl.offsetWidth; oh = winEl.offsetHeight;
                e.preventDefault(); e.stopPropagation();
            });
            document.addEventListener('mousemove', (e) => {
                if (!resize) return;
                winEl.style.width = Math.max(310, ow + e.clientX - sx) + 'px';
                winEl.style.height = Math.max(240, oh + e.clientY - sy) + 'px';
            });
            document.addEventListener('mouseup', () => {
                if (resize) {
                    appState.winSize = { width: winEl.offsetWidth, height: winEl.offsetHeight };
                    safeSet('winSize', appState.winSize);
                }
                resize = false;
            });
        })();

        /* ============ TABS ============ */
        const Main = createTab('Main');
        const Settings = createTab('Settings');
        const Whitelist = createTab('Whitelist');
        const About = createTab('About');

        /* === MAIN === */
        Main.CreateSection('Trạng thái');
        Main.CreateParagraph({
            Title: '🛡️ Safe Image Hider v' + VERSION,
            Content:
                'Chức năng:\n' +
                '• Ẩn toàn bộ ảnh + video thành màu đen\n' +
                '• Phát hiện ảnh ẩn toàn màn hình (anti-debug trap)\n' +
                '• Chặn overlay trap z-index cực cao\n' +
                '• Whitelist domain để tắt hoàn toàn\n' +
                '• Safe mode: không phá lightbox/player thật'
        });

        Main.CreateSection('Điều khiển nhanh');
        Main.CreateButton({
            Name: '🔄 Bật / Tắt bảo vệ',
            ClassName: 'rf-btn-accent',
            Callback: () => toggleEnabled()
        });
        Main.CreateButton({
            Name: '🔍 Quét trap thủ công',
            ClassName: 'rf-btn-orange',
            Callback: () => {
                const n = manualScan();
                showStatus(`Đã quét: ${n} trap mới bị chặn`);
            }
        });
        Main.CreateButton({
            Name: '👁️ Hiện ảnh + video (tắt tạm thời)',
            Callback: () => {
                if (appState.enabled) toggleEnabled();
                showStatus('Đã tắt — reload lại nếu cần');
            }
        });

        Main.CreateSection('Thống kê');
        const statsBox = document.createElement('div');
        statsBox.className = 'rf-anim-item rf-paragraph-box';
        statsBox.id = 'si-stats-box';
        document.getElementById('rf-page-main')?.appendChild(statsBox);

        /* === SETTINGS === */
        Settings.CreateSection('Ẩn ảnh + video');
        Settings.CreateToggle({
            Name: '🖼️ 🎬 Ẩn toàn bộ ảnh & video (thành màu đen)',
            CurrentValue: appState.hideImages,
            Flag: 'hideImages',
            Callback: (v) => { appState.hideImages = v; persist(); applyAll(); }
        });

        Settings.CreateSection('🛡️ Chặn trap ảnh/video fullscreen');
        Settings.CreateToggle({
            Name: '🚫 Bật phát hiện trap',
            CurrentValue: appState.blockTraps,
            Flag: 'blockTraps',
            Callback: (v) => { appState.blockTraps = v; persist(); applyAll(); }
        });
        Settings.CreateDropdown({
            Name: '⚙️ Hành động khi phát hiện trap',
            Options: ['hide', 'black', 'remove'],
            CurrentOption: [appState.trapAction],
            Flag: 'trapAction',
            Callback: (sel) => {
                appState.trapAction = sel[0];
                persist();
                showStatus('Hành động: ' + sel[0]);
            }
        });
        Settings.CreateSlider({
            Name: '📐 Ngưỡng z-index nghi ngờ',
            Range: [1000, 2147483647],
            Increment: 1000,
            Suffix: '',
            CurrentValue: appState.zThreshold,
            Flag: 'zThreshold',
            Callback: (v) => { appState.zThreshold = v; persist(); }
        });
        Settings.CreateSlider({
            Name: '⏱ Chu kỳ quét backup',
            Range: [2000, 30000],
            Increment: 1000,
            Suffix: 'ms',
            CurrentValue: appState.scanInterval,
            Flag: 'scanInterval',
            Callback: (v) => { appState.scanInterval = v; persist(); startBackupScan(); }
        });

        Settings.CreateSection('Thông báo & UX');
        Settings.CreateToggle({
            Name: '🔔 Hiện thông báo nổi',
            CurrentValue: appState.showToast,
            Flag: 'showToast',
            Callback: (v) => { appState.showToast = v; persist(); }
        });
        Settings.CreateToggle({
            Name: '🔇 Silent mode',
            CurrentValue: appState.silent,
            Flag: 'silent',
            Callback: (v) => { appState.silent = v; persist(); }
        });
        Settings.CreateToggle({
            Name: '⌨️ Keyboard shortcuts (Ctrl+Shift+I/M/B/S/H)',
            CurrentValue: appState.keyboardShortcuts,
            Flag: 'keyboardShortcuts',
            Callback: (v) => { appState.keyboardShortcuts = v; persist(); showStatus('Reload để áp dụng'); }
        });
        Settings.CreateToggle({
            Name: '🔘 Compact bubble (thu nhỏ bong bóng)',
            CurrentValue: appState.compactMode,
            Flag: 'compactMode',
            Callback: (v) => { appState.compactMode = v; persist(); applyCompactBubble(); }
        });

        Settings.CreateSection('Giao diện');
        Settings.CreateSlider({
            Name: '📐 Kích thước bong bóng',
            Range: [20, 96],
            Increment: 2,
            Suffix: 'px',
            CurrentValue: appState.bubbleSize,
            Flag: 'bubbleSize',
            Callback: (v) => {
                appState.bubbleSize = v;
                persist();
                document.documentElement.style.setProperty('--rf-bubble-size', v + 'px');
            }
        });
        Settings.CreateSlider({
            Name: '🎨 Độ trong suốt',
            Range: [0, 80],
            Increment: 1,
            Suffix: '%',
            CurrentValue: appState.transparencyPct,
            Flag: 'transparencyPct',
            Callback: (v) => {
                appState.transparencyPct = v;
                persist();
                document.documentElement.style.setProperty('--rf-opacity', String(computeOpacity(v)));
            }
        });
        Settings.CreateDropdown({
            Name: '🎭 Theme',
            Options: Object.keys(Themes),
            CurrentOption: [currentThemeName],
            Flag: 'theme',
            Callback: (sel) => applyTheme(sel[0])
        });

        /* === WHITELIST === */
        Whitelist.CreateSection('Domain Whitelist');
        Whitelist.CreateParagraph({
            Title: '🌐 Whitelist',
            Content:
                'Domain trong danh sách này sẽ KHÔNG bị ẩn ảnh/video và KHÔNG chặn trap.\n' +
                'Dùng cho site bạn tin tưởng (ví dụ: trang xem ảnh hợp pháp, video player).'
        });

        Whitelist.CreateButton({
            Name: '➕ Thêm trang hiện tại',
            ClassName: 'rf-btn-accent',
            Callback: () => {
                const host = getHost();
                if (!host) { showStatus('Không xác định được host', true); return; }
                if (appState.whitelist.includes(host)) {
                    showStatus('Đã có trong whitelist: ' + host, true);
                    return;
                }
                appState.whitelist.push(host);
                persist();
                applyAll();
                refreshWhitelistUI();
                showStatus('✅ Đã whitelist: ' + host);
            }
        });

        const wlWrap = document.createElement('div');
        wlWrap.id = 'si-wl-wrap';
        wlWrap.className = 'rf-anim-item';
        wlWrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
        document.getElementById('rf-page-whitelist')?.appendChild(wlWrap);

        function refreshWhitelistUI() {
            const w = document.getElementById('si-wl-wrap');
            if (!w) return;
            const host = getHost();
            const currentTag = isWhitelisted()
                ? `<div class="rf-paragraph-box" style="color:#34d399;font-size:11px;">✅ Trang hiện tại (${escapeHtml(host)}) đang trong whitelist</div>`
                : `<div class="rf-paragraph-box" style="color:#94a3b8;font-size:11px;">⏳ Trang hiện tại (${escapeHtml(host)}) KHÔNG trong whitelist — đang bảo vệ</div>`;
            const list = appState.whitelist.length === 0
                ? '<div class="rf-paragraph-box" style="text-align:center;color:#666;font-size:11px;">Chưa có domain nào</div>'
                : appState.whitelist.map(d =>
                    `<div class="rf-element" style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:11px;">` +
                    `<span>${escapeHtml(d)}</span>` +
                    `<button class="rf-dropdown-badge" data-wl-remove="${escapeHtml(d)}" style="cursor:pointer;">🗑️ Xóa</button>` +
                    `</div>`
                ).join('');
            w.innerHTML = currentTag + list;
            w.querySelectorAll('button[data-wl-remove]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const d = btn.dataset.wlRemove;
                    appState.whitelist = appState.whitelist.filter(x => x !== d);
                    persist();
                    applyAll();
                    refreshWhitelistUI();
                    showStatus('Đã xóa: ' + d);
                });
            });
        }

        /* === ABOUT === */
        About.CreateSection('Thông tin');
        About.CreateParagraph({
            Title: 'Safe Image Hider v' + VERSION,
            Content:
                'Rayfield UI Edition\n\n' +
                '🛡️ Tính năng:\n' +
                '• Ẩn ảnh + video thành màu đen (filter CSS)\n' +
                '• Smart trap detector 3 lớp\n' +
                '• 3 chế độ xử lý trap: hide/black/remove\n' +
                '• Observer + backup scan định kỳ\n' +
                '• Whitelist theo domain\n' +
                '• Theme Neon / Default / Light\n' +
                '• Keyboard shortcuts\n' +
                '• Export/Import JSON\n\n' +
                '⌨️ Shortcuts:\n' +
                '• Ctrl+Shift+I: Toggle bảo vệ\n' +
                '• Ctrl+Shift+M: Mở/đóng cửa sổ\n' +
                '• Ctrl+Shift+B: Ẩn/hiện bong bóng\n' +
                '• Ctrl+Shift+S: Quét thủ công\n' +
                '• Ctrl+Shift+H: Quick info'
        });

        About.CreateSection('Backup & Restore');
        About.CreateButton({
            Name: '📤 Xuất file backup',
            ClassName: 'rf-btn-teal',
            Callback: () => exportAllData()
        });
        const importWrap = document.createElement('div');
        importWrap.className = 'rf-anim-item';
        importWrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
        importWrap.innerHTML =
            `<input type="file" id="si-import-file" accept=".json" style="font-size:11px;width:100%;">` +
            `<button type="button" id="si-import-btn" class="rf-element rf-button rf-btn-sky">📥 Import từ file JSON</button>`;
        document.getElementById('rf-page-about')?.appendChild(importWrap);
        importWrap.querySelector('#si-import-btn')?.addEventListener('click', () => {
            const f = importWrap.querySelector('#si-import-file')?.files?.[0];
            if (!f) { showStatus('Chưa chọn file', true); return; }
            const reader = new FileReader();
            reader.onload = (e) => importAllData(e.target.result);
            reader.onerror = () => showStatus('Đọc file lỗi', true);
            reader.readAsText(f);
        });

        About.CreateSection('Debug');
        About.CreateButton({
            Name: '🩺 Health Check',
            Callback: () => {
                const report = {
                    'Version': VERSION,
                    'Host': getHost(),
                    'Whitelisted': isWhitelisted(),
                    'Enabled': appState.enabled,
                    'Hide images+videos': appState.hideImages,
                    'Block traps': appState.blockTraps,
                    'Trap action': appState.trapAction,
                    'zThreshold': appState.zThreshold,
                    'Scan interval': appState.scanInterval + 'ms',
                    'Observer active': !!observer,
                    'Backup scan active': !!backupTimer,
                    'Traps blocked': appState.stats.trapsBlocked,
                    'Last trap': appState.stats.lastAction || '(none)',
                    'Whitelist count': appState.whitelist.length,
                    'Theme': currentThemeName
                };
                notify({
                    Title: '🩺 Health Check',
                    Content: Object.entries(report).map(([k, v]) => `• ${k}: ${v}`).join('\n'),
                    Duration: 10,
                    _force: true
                });
            }
        });

        /* === STATUS REFRESH === */
        statusRefreshFn = () => {
            const cnt = document.getElementById('vm-stats');
            if (cnt) cnt.textContent = `${appState.stats.trapsBlocked} trap • ${appState.whitelist.length} wl`;
            const sb = document.getElementById('si-stats-box');
            if (sb) {
                sb.innerHTML =
                    `<div class="rf-paragraph-title">📊 Thống kê</div>` +
                    `<div style="font-size:12px;line-height:1.6;">` +
                    `• Bảo vệ: <b>${appState.enabled ? '🟢 BẬT' : '🔴 TẮT'}</b><br>` +
                    `• Ẩn ảnh + video: <b>${appState.hideImages ? '✅' : '❌'}</b><br>` +
                    `• Chặn trap: <b>${appState.blockTraps ? '✅' : '❌'}</b> ` +
                    `<span style="opacity:0.7;">(${appState.trapAction})</span><br>` +
                    `• Whitelist: <b>${appState.whitelist.length}</b> domain<br>` +
                    `• Trap đã chặn: <b>${appState.stats.trapsBlocked}</b><br>` +
                    `• Hành động cuối: <b>${escapeHtml(appState.stats.lastAction || '(chưa)')}</b>` +
                    `</div>`;
            }
        };

        refreshWhitelistUI();

        setTimeout(() => {
            if (!allHidden) winEl.classList.add('rf-open');
            refreshStatusUI();
        }, 300);
    }

    /* ============================================================
     * 14. MENU COMMANDS
     * ============================================================ */
    if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('🔄 Toggle Safe Image Hider', () => toggleEnabled());
        GM_registerMenuCommand('🌐 Whitelist trang này', () => {
            const host = getHost();
            if (!host) { alert('Không xác định được host'); return; }
            if (!appState.whitelist.includes(host)) {
                appState.whitelist.push(host);
                persist();
                applyAll();
                alert('✅ Đã whitelist: ' + host);
            } else {
                alert('Trang này đã có trong whitelist: ' + host);
            }
        });
        GM_registerMenuCommand('📋 Xem config', () => {
            alert(
                'Safe Image Hider v' + VERSION + ' (Rayfield UI)\n\n' +
                'enabled      : ' + appState.enabled + '\n' +
                'hideImages   : ' + appState.hideImages + ' (ảnh + video)\n' +
                'blockTraps   : ' + appState.blockTraps + '\n' +
                'trapAction   : ' + appState.trapAction + '\n' +
                'zThreshold   : ' + appState.zThreshold + '\n' +
                'whitelist    : ' + (appState.whitelist.join(', ') || '(trống)') + '\n' +
                'host         : ' + getHost() + '\n' +
                'trapsBlocked : ' + appState.stats.trapsBlocked
            );
        });
    }

    /* ============================================================
     * 15. INIT
     * ============================================================ */
    applyVisualCustomization();
    applyHideCSS();

    if (isTopFrame) {
        const boot = () => {
            createToolkitUI();
            startObserver();
            startBackupScan();
            initKeyboardShortcuts();
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', boot, { once: true });
        } else {
            boot();
        }
    } else {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                startObserver();
                startBackupScan();
            }, { once: true });
        } else {
            startObserver();
            startBackupScan();
        }
    }

    /* ============================================================
     * 16. EXPOSE API (debug)
     * ============================================================ */
    win._safeImgAPI = {
        version: VERSION,
        getConfig: () => ({ ...appState }),
        setConfig: (k, v) => { appState[k] = v; persist(); applyAll(); },
        toggle: toggleEnabled,
        scanNow: manualScan,
        applyAll,
        classifyTrap,
        neutralizeTrap,
        getStats: () => ({ ...appState.stats }),
        getHost,
        isWhitelisted
    };

    console.log(
        `[SafeImg] v${VERSION} Rayfield UI loaded — ` +
        `host=${getHost()} whitelisted=${isWhitelisted()} enabled=${appState.enabled}`
    );
})();
