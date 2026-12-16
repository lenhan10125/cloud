// ==UserScript==
// @name         VM Tool — MP4 Catcher + Safe Image Hider (Rayfield UI)
// @namespace    vmtool.combo.ui
// @version      2.0.0
// @description  MP4 Catcher (15 features) + Safe Image Hider (trap blocker) — Rayfield UI
// @author       VM Tool
// @match        *://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_download
// @grant        GM_registerMenuCommand
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    const win = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || globalThis.window;
    const SP = 'vmtool_mp4_';
    const VERSION = '2.0.0';
    const isTopFrame = (win.top === win.self);
    const _gmDownload = (typeof GM_download !== 'undefined') ? GM_download : undefined;
    const _gmRequest = (typeof GM_xmlhttpRequest !== 'undefined') ? GM_xmlhttpRequest : undefined;

    /* ============================================================
     * 0. LOAD GUARD
     * ============================================================ */
    if (win._vmToolLoaded) { console.log('[VM] already loaded'); return; }
    win._vmToolLoaded = true;

    /* ============================================================
     * 1. STORAGE
     * ============================================================ */
    function getHostname() {
        try { return win.location.hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return ''; }
    }
    function safeGet(k, fb) {
        try { if (typeof GM_getValue === 'function') { const v = GM_getValue(SP + k); if (v !== undefined && v !== null) return v; } } catch (e) {}
        try { const r = localStorage.getItem(SP + k); if (r !== null) return JSON.parse(r); } catch (e) {}
        return fb;
    }
    function safeSet(k, v) {
        try { if (typeof GM_setValue === 'function') GM_setValue(SP + k, v); } catch (e) {}
        try { localStorage.setItem(SP + k, JSON.stringify(v)); } catch (e) {}
    }
    function matchesDomainList(host, list) {
        if (!host || !Array.isArray(list)) return false;
        return list.some(d => host === d || host.endsWith('.' + d));
    }

    /* ============================================================
     * 2. SITE FILTER
     * ============================================================ */
    const SITE_BLACKLIST_DEFAULT = [
        'google.com', 'google.com.vn', 'googleusercontent.com', 'gstatic.com',
        'gmail.com', 'youtube.com', 'facebook.com', 'fb.com', 'fbcdn.net',
        'instagram.com', 'twitter.com', 'x.com', 'tiktok.com', 'threads.net',
        'reddit.com', 'wikipedia.org', 'github.com', 'gitlab.com', 'bitbucket.org',
        'stackoverflow.com', 'stackexchange.com', 'linkedin.com',
        'shopee.vn', 'lazada.vn', 'tiki.vn', 'sendo.vn',
        'amazon.com', 'ebay.com', 'alibaba.com', 'aliexpress.com',
        'chatgpt.com', 'openai.com', 'claude.ai', 'gemini.google.com', 'copilot.microsoft.com',
        'zalo.me', 'messenger.com', 'telegram.org', 'discord.com', 'viber.com',
        'outlook.com', 'office.com', 'microsoft.com', 'apple.com', 'icloud.com',
        'dropbox.com', 'drive.google.com', 'docs.google.com', 'notion.so',
        'vnexpress.net', 'dantri.com.vn', 'tuoitre.vn', 'thanhnien.vn', 'vietnamnet.vn',
        'baomoi.com', '24h.com.vn', 'kenh14.vn', 'zingnews.vn', 'tienphong.vn',
        'bing.com', 'duckduckgo.com', 'yahoo.com', 'yandex.com', 'baidu.com'
    ];

    function isSiteBlocked() {
        const host = getHostname();
        const userWL = safeGet('siteWhitelist', []) || [];
        if (matchesDomainList(host, userWL)) return false;
        const userBL = safeGet('siteBlacklist', []) || [];
        if (matchesDomainList(host, userBL)) return true;
        if (safeGet('useDefaultBlacklist', true) && matchesDomainList(host, SITE_BLACKLIST_DEFAULT)) return true;
        return false;
    }

    if (isSiteBlocked()) {
        console.log('[VM] Site blocked:', getHostname());
        return;
    }

    /* ============================================================
     * 3. APP STATE (MP4 + Image Hider combined)
     * ============================================================ */
    const appState = {
        // === MP4 Catcher ===
        autoDownload: safeGet('autoDownload', false),
        requireToken: safeGet('requireToken', false),
        silent: safeGet('silent', false),
        soundOnDone: safeGet('soundOnDone', true),
        theme: safeGet('theme', 'Neon'),
        bubbleSize: safeGet('bubbleSize', 10),
        lockSize: safeGet('lockSize', false),
        transparencyPct: safeGet('transparencyPct', 4),
        colors: { bg: '#0a0e1a', topbar: '#111827', rail: '#152033', accent: '#00d4ff', ...(safeGet('colors', {}) || {}) },
        winSize: safeGet('winSize', { width: 510, height: 540 }),
        flags: safeGet('flags', {}) || {},
        htmlScanEnabled: safeGet('htmlScanEnabled', true),
        htmlScanInterval: safeGet('htmlScanInterval', 3000),
        responseScanEnabled: safeGet('responseScanEnabled', true),
        autoRetryScan: safeGet('autoRetryScan', true),
        mediaHookEnabled: safeGet('mediaHookEnabled', true),
        blobHookEnabled: safeGet('blobHookEnabled', true),
        hlsEnabled: safeGet('hlsEnabled', true),
        decodeObfuscated: safeGet('decodeObfuscated', true),
        sendReferer: safeGet('sendReferer', true),
        showToast: safeGet('showToast', false),
        groupByQuality: safeGet('groupByQuality', true),
        useDownloadQueue: safeGet('useDownloadQueue', true),
        useDefaultBlacklist: safeGet('useDefaultBlacklist', true),
        autoDetectMode: safeGet('autoDetectMode', true),
        keyboardShortcuts: safeGet('keyboardShortcuts', true),
        compactMode: safeGet('compactMode', false),
        autoCleanup: safeGet('autoCleanup', true),
        maxLinks: safeGet('maxLinks', 100),
        maxConcurrent: safeGet('maxConcurrent', 2),
        throttleMs: safeGet('throttleMs', 300),
        maxRetries: safeGet('maxRetries', 2),
        browserNotif: safeGet('browserNotif', false),

        // === Safe Image Hider ===
        imageEnabled: safeGet('imageEnabled', true),
        hideImages: safeGet('hideImages', true),
        blockTraps: safeGet('blockTraps', true),
        trapAction: safeGet('trapAction', 'hide'),
        zThreshold: safeGet('zThreshold', 100000),
        trapScanInterval: safeGet('trapScanInterval', 5000),
        imageWhitelist: safeGet('imageWhitelist', []),
        imageStats: safeGet('imageStats', { hidden: 0, trapsBlocked: 0, lastAction: '' }) ||
                    { hidden: 0, trapsBlocked: 0, lastAction: '' }
    };

    function isImageWhitelisted() {
        const host = getHostname();
        if (!host) return false;
        return (appState.imageWhitelist || []).some(d => host === d || host.endsWith('.' + d));
    }
    function persistImage() {
        safeSet('imageEnabled', appState.imageEnabled);
        safeSet('hideImages', appState.hideImages);
        safeSet('blockTraps', appState.blockTraps);
        safeSet('trapAction', appState.trapAction);
        safeSet('zThreshold', appState.zThreshold);
        safeSet('trapScanInterval', appState.trapScanInterval);
        safeSet('imageWhitelist', appState.imageWhitelist);
        safeSet('imageStats', appState.imageStats);
    }

    /* ============================================================
     * 4. HIDE CSS (image + video + iframe media)
     * ============================================================ */
    let hideStyleEl = null;
    const HIDE_CSS = `
        img, picture, canvas {
            filter: brightness(0) saturate(0) !important;
            -webkit-filter: brightness(0) saturate(0) !important;
        }
        video {
            filter: brightness(0) saturate(0) !important;
            -webkit-filter: brightness(0) saturate(0) !important;
            pointer-events: none !important;
            background: #000 !important;
        }
        video[poster] {
            background-image: none !important;
            background-color: #000 !important;
        }
        iframe[src*="youtube"], iframe[src*="youtu.be"],
        iframe[src*="vimeo"], iframe[src*="dailymotion"],
        iframe[src*="twitch"], iframe[src*="facebook.com/plugins/video"] {
            filter: brightness(0) saturate(0) !important;
            -webkit-filter: brightness(0) saturate(0) !important;
            pointer-events: none !important;
        }
        [style*="background-image: url"],
        [style*="background-image:url"],
        [style*="background: url"],
        [style*="background:url"] {
            background-image: none !important;
            background-color: #000 !important;
        }
    `;

    function applyHideCSS() {
        if (!appState.imageEnabled || !appState.hideImages || isImageWhitelisted()) {
            removeHideCSS();
            return;
        }
        if (hideStyleEl) return;
        try {
            const target = document.head || document.documentElement;
            if (!target) { setTimeout(applyHideCSS, 50); return; }
            hideStyleEl = document.createElement('style');
            hideStyleEl.id = 'vmtool-hide-style';
            hideStyleEl.textContent = HIDE_CSS;
            target.appendChild(hideStyleEl);
        } catch (e) { console.error('[VM] hide CSS fail:', e); }
    }
    function removeHideCSS() {
        if (!hideStyleEl) return;
        try { hideStyleEl.remove(); } catch (e) {}
        hideStyleEl = null;
    }

    /* ============================================================
     * 5. TRAP DETECTOR
     * ============================================================ */
    function isFullscreen(el) {
        try {
            const st = getComputedStyle(el);
            if (st.position !== 'fixed' && st.position !== 'absolute') return false;
            if (st.width === '100vw' && st.height === '100vh') return true;
            if (st.top === '0px' && st.left === '0px' && st.bottom === '0px' && st.right === '0px') return true;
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
        if (el.hasAttribute('data-vmtool-trap')) return null;
        if (el.closest && el.closest('#rf-logo, #vm-tool-window, #safeimg-window, .rf-notifications')) return null;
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
     * 6. NEUTRALIZE TRAP
     * ============================================================ */
    const BLACK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    function blackenChildren(el) {
        try {
            el.querySelectorAll('img').forEach(i => { i.src = BLACK_PIXEL; });
            el.querySelectorAll('canvas').forEach(c => {
                try { c.getContext('2d')?.clearRect(0, 0, c.width, c.height); } catch (e) {}
                c.style.setProperty('background', '#000', 'important');
            });
            el.querySelectorAll('svg').forEach(s => {
                s.style.setProperty('filter', 'brightness(0)', 'important');
            });
            el.querySelectorAll('video').forEach(v => {
                try { v.pause(); v.currentTime = 0; } catch (e) {}
                v.style.setProperty('filter', 'brightness(0) saturate(0)', 'important');
                v.style.setProperty('background', '#000', 'important');
                v.style.setProperty('pointer-events', 'none', 'important');
                try { v.removeAttribute('poster'); } catch (e) {}
            });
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
            appState.imageStats.trapsBlocked++;
            appState.imageStats.lastAction = 'remove ' + type;
            safeSet('imageStats', appState.imageStats);
            refreshStatusUI();
            return;
        }
        if (appState.trapAction === 'hide') {
            el.style.setProperty('display', 'none', 'important');
            el.style.setProperty('visibility', 'hidden', 'important');
            el.style.setProperty('opacity', '0', 'important');
            el.style.setProperty('pointer-events', 'none', 'important');
            el.setAttribute('data-vmtool-trap', '1');
            if (el.tagName === 'VIDEO') { try { el.pause(); } catch (e) {} }
            appState.imageStats.trapsBlocked++;
            appState.imageStats.lastAction = 'hide ' + type;
            safeSet('imageStats', appState.imageStats);
            refreshStatusUI();
            return;
        }
        // BLACK
        el.setAttribute('data-vmtool-trap', '1');
        try {
            const tag = el.tagName;
            if (tag === 'IMG') {
                el.src = BLACK_PIXEL;
                el.style.setProperty('background', '#000', 'important');
            } else if (tag === 'CANVAS') {
                try { el.getContext('2d')?.clearRect(0, 0, el.width, el.height); } catch (e) {}
                el.style.setProperty('background', '#000', 'important');
            } else if (tag === 'VIDEO') {
                try { el.pause(); el.currentTime = 0; } catch (e) {}
                el.style.setProperty('filter', 'brightness(0) saturate(0)', 'important');
                el.style.setProperty('background', '#000', 'important');
                el.style.setProperty('pointer-events', 'none', 'important');
                try { el.removeAttribute('poster'); } catch (e) {}
                el.querySelectorAll('source').forEach(s => s.remove());
            } else if (tag === 'IFRAME') {
                el.style.setProperty('filter', 'brightness(0) saturate(0)', 'important');
                el.style.setProperty('pointer-events', 'none', 'important');
            } else {
                el.style.setProperty('background-image', 'none', 'important');
                el.style.setProperty('background-color', '#000', 'important');
                blackenChildren(el);
            }
            if (!hasInteractiveUI(el)) el.style.setProperty('pointer-events', 'none', 'important');
        } catch (e) {}
        appState.imageStats.trapsBlocked++;
        appState.imageStats.lastAction = 'black ' + type;
        safeSet('imageStats', appState.imageStats);
        refreshStatusUI();
    }

    /* ============================================================
     * 7. TRAP OBSERVER + BACKUP SCAN
     * ============================================================ */
    let trapObserver = null;
    let trapBackupTimer = null;

    function checkTrapNode(el) {
        if (!el || el.nodeType !== 1) return;
        const type = classifyTrap(el);
        if (type) neutralizeTrap(el, type);
    }
    function checkTrapSubtree(el) {
        if (!el || el.nodeType !== 1) return;
        checkTrapNode(el);
        if (!el.querySelectorAll) return;
        try {
            el.querySelectorAll('img, canvas, svg, video, picture, iframe').forEach(checkTrapNode);
            el.querySelectorAll('[style]').forEach(child => {
                const s = child.getAttribute('style') || '';
                if (s.indexOf('fixed') >= 0 || s.indexOf('absolute') >= 0 || s.indexOf('background-image') >= 0) checkTrapNode(child);
            });
        } catch (e) {}
    }
    function startTrapObserver() {
        if (trapObserver || !appState.imageEnabled || !appState.blockTraps || isImageWhitelisted()) return;
        if (!document.documentElement) return;
        try {
            trapObserver = new MutationObserver(muts => {
                for (const m of muts) {
                    if (m.type === 'childList') {
                        for (const node of m.addedNodes) { if (node.nodeType === 1) checkTrapSubtree(node); }
                    } else if (m.type === 'attributes') {
                        checkTrapNode(m.target);
                    }
                }
            });
            trapObserver.observe(document.documentElement, {
                childList: true, subtree: true, attributes: true,
                attributeFilter: ['style', 'class']
            });
        } catch (e) { console.error('[VM] trap observer error:', e); }
    }
    function stopTrapObserver() {
        if (trapObserver) { try { trapObserver.disconnect(); } catch (e) {} trapObserver = null; }
    }
    function startTrapBackupScan() {
        if (trapBackupTimer) clearInterval(trapBackupTimer);
        if (!appState.imageEnabled || !appState.blockTraps || isImageWhitelisted()) return;
        trapBackupTimer = setInterval(() => {
            if (!appState.imageEnabled || !appState.blockTraps || isImageWhitelisted()) return;
            try {
                document.querySelectorAll('img, canvas, svg, video, iframe').forEach(el => {
                    const t = classifyTrap(el);
                    if (t) neutralizeTrap(el, t);
                });
            } catch (e) {}
        }, Math.max(2000, appState.trapScanInterval));
    }
    function manualTrapScan() {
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
     * 8. MP4 CORE
     * ============================================================ */
    const mp4State = {
        links: [],
        seenUrls: new Set(),
        regex: /\.mp4(\?|$|#)/i,
        hlsRegex: /\.m3u8(\?|$|#)/i,
        urlExtractRegex: /(?:https?:\/\/|\/\/)[^\s"'<>\\]+?\.mp4(?:\?[^\s"'<>\\]*)?/gi,
        hlsExtractRegex: /(?:https?:\/\/|\/\/)[^\s"'<>\\]+?\.m3u8(?:\?[^\s"'<>\\]*)?/gi,
        relUrlExtractRegex: /['"](\/[^\s"'<>]+?\.mp4(?:\?[^\s"'<>]*)?)['"]/gi,
        relHlsExtractRegex: /['"](\/[^\s"'<>]+?\.m3u8(?:\?[^\s"'<>]*)?)['"]/gi,
        escapedUrlRegex: /https?:\\\/\\\/[^\s"'<>]+?\.(?:mp4|m3u8)(?:\?[^\s"'<>]*)?/gi,
        confKeyRegex: /(?:video_url|video_alt_url|file|src|url|stream|source|playlist|hls|mp4)\s*[:=]\s*['"]([^'"]+?\.(?:mp4|m3u8)[^'"]*)['"]/gi,
        tokenKeys: ['v-acctoken', 'token', 'sign', 'sig', 'hash', 'expires', 'auth', 'key', 'acctoken', 'st', 'e']
    };

    function guessMp4Name(url) {
        try {
            const u = new URL(url, win.location.href);
            const parts = u.pathname.split('/').filter(Boolean);
            const base = decodeURIComponent(parts.pop() || ('video_' + Date.now()));
            return /\.(mp4|m3u8|ts)$/i.test(base) ? base : base + '.mp4';
        } catch (e) { return 'video_' + Date.now() + '.mp4'; }
    }
    function decodeHtmlEntities(url) {
        if (!url) return url;
        return url.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
                  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\\\//g, '/');
    }
    function hasToken(url) {
        try {
            const clean = decodeHtmlEntities(url);
            const u = new URL(clean, win.location.href);
            return mp4State.tokenKeys.some(k => u.searchParams.has(k));
        } catch (e) { return false; }
    }
    function parseQualityFromUrl(url) {
        try {
            const u = new URL(url, win.location.href);
            const path = u.pathname.toLowerCase(), qs = u.search.toLowerCase();
            let m = path.match(/(\d{3,4})p/i) || qs.match(/(\d{3,4})p/i);
            if (m) return { label: m[1] + 'p', height: parseInt(m[1]) };
            if (/4k|uhd/i.test(path) || /4k|uhd/i.test(qs)) return { label: '4K', height: 2160 };
            if (/fhd/i.test(path) || /fhd/i.test(qs)) return { label: '1080p', height: 1080 };
            if (/\bhd\b/i.test(path) || /\bhd\b/i.test(qs)) return { label: '720p', height: 720 };
            if (/\bsd\b/i.test(path) || /\bsd\b/i.test(qs)) return { label: '480p', height: 480 };
            const alt = u.searchParams.get('alt');
            if (alt) {
                const map = { '1': { label: '480p', height: 480 }, '2': { label: '720p', height: 720 }, '3': { label: '1080p', height: 1080 } };
                if (map[alt]) return map[alt];
                return { label: 'Alt ' + alt, height: 0 };
            }
            return { label: 'Unknown', height: 0 };
        } catch (e) { return { label: 'Unknown', height: 0 }; }
    }
    function getBaseKey(url) {
        try {
            const u = new URL(url, win.location.href);
            let base = u.origin + u.pathname;
            base = base.replace(/_\d{3,4}p(?=\.mp4)/i, '');
            base = base.replace(/\/(hd|sd|4k|fhd|uhd)\//i, '/');
            return base;
        } catch (e) { return url; }
    }
    function getQualityGroups(sourceList) {
        const list = sourceList || mp4State.links;
        const groups = new Map();
        for (const item of list) {
            const key = getBaseKey(item.url);
            if (!groups.has(key)) groups.set(key, { key, title: item.name, variants: [] });
            const g = groups.get(key);
            const q = item.quality ? { label: item.quality, height: item.qualityHeight || 0 } : parseQualityFromUrl(item.url);
            g.variants.push({ ...item, quality: q.label, qualityHeight: q.height });
        }
        for (const g of groups.values()) {
            g.variants.sort((a, b) => (b.qualityHeight || 0) - (a.qualityHeight || 0));
            g.best = g.variants[0];
        }
        return Array.from(groups.values());
    }

    /* ============================================================
     * 9. HISTORY
     * ============================================================ */
    const historyState = {
        items: safeGet('history', []) || [],
        maxSize: 500,
        domain: getHostname()
    };
    function addToHistory(item) {
        const entry = {
            url: item.url, name: item.name, quality: item.quality || 'Unknown',
            source: item.source || '', time: item.time || new Date().toLocaleTimeString(),
            date: Date.now(), domain: historyState.domain
        };
        if (historyState.items.some(x => x.url === entry.url)) return;
        historyState.items.unshift(entry);
        if (historyState.items.length > historyState.maxSize) historyState.items = historyState.items.slice(0, historyState.maxSize);
        safeSet('history', historyState.items);
    }

    /* ============================================================
     * 10. DOWNLOAD QUEUE
     * ============================================================ */
    const dlQueue = {
        items: [], processing: false,
        maxConcurrent: appState.maxConcurrent,
        throttleMs: appState.throttleMs,
        maxRetries: appState.maxRetries
    };
    function getQueueStats() {
        return {
            total: dlQueue.items.length,
            done: dlQueue.items.filter(x => x.status === 'done').length,
            error: dlQueue.items.filter(x => x.status === 'error').length,
            pending: dlQueue.items.filter(x => x.status === 'pending').length,
            downloading: dlQueue.items.filter(x => x.status === 'downloading').length
        };
    }
    function addToQueue(url, name) {
        if (dlQueue.items.some(x => x.url === url && x.status !== 'error')) return false;
        const id = Date.now() + Math.random();
        dlQueue.items.push({ id, url, name: name || guessMp4Name(url), status: 'pending', progress: 0, error: null, retryCount: 0 });
        refreshQueueUI();
        processQueue();
        return true;
    }
    async function processQueue() {
        if (dlQueue.processing) return;
        dlQueue.processing = true;
        while (true) {
            const downloading = dlQueue.items.filter(x => x.status === 'downloading');
            if (downloading.length >= dlQueue.maxConcurrent) { await new Promise(r => setTimeout(r, 500)); continue; }
            const next = dlQueue.items.find(x => x.status === 'pending');
            if (!next) {
                if (dlQueue.items.filter(x => x.status === 'downloading').length === 0) break;
                await new Promise(r => setTimeout(r, 500));
                continue;
            }
            next.status = 'downloading';
            refreshQueueUI();
            downloadFromQueue(next);
            await new Promise(r => setTimeout(r, dlQueue.throttleMs));
        }
        dlQueue.processing = false;
        refreshQueueUI();
    }
    function downloadFromQueue(item) {
        if (!_gmRequest) { item.status = 'error'; item.error = 'No GM_xmlhttpRequest'; refreshQueueUI(); return; }
        const failAndRetry = (reason) => {
            item.error = reason;
            if (item.retryCount < dlQueue.maxRetries) {
                item.retryCount++;
                item.status = 'pending'; item.progress = 0;
                setTimeout(() => processQueue(), 2000);
            } else { item.status = 'error'; }
            refreshQueueUI();
        };
        _gmRequest({
            method: 'GET', url: item.url, headers: buildDownloadHeaders(),
            responseType: 'blob',
            onprogress: (e) => {
                if (e.lengthComputable) { item.progress = Math.round((e.loaded / e.total) * 100); refreshQueueUI(); }
            },
            onload: (res) => {
                if (res.status >= 200 && res.status < 400 && res.response) {
                    try {
                        const blobUrl = URL.createObjectURL(res.response);
                        triggerBlobDownload(blobUrl, item.name);
                        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
                        item.status = 'done'; item.progress = 100;
                        playDoneSound();
                        browserNotify('✅ Tải xong', item.name);
                    } catch (e) { failAndRetry('blob fail'); }
                } else { failAndRetry('HTTP ' + res.status); }
                refreshQueueUI();
            },
            onerror: () => failAndRetry('network'),
            ontimeout: () => failAndRetry('timeout')
        });
    }
    function retryQueueItem(id) {
        const item = dlQueue.items.find(x => x.id === id);
        if (!item) return;
        item.status = 'pending'; item.progress = 0; item.error = null; item.retryCount = 0;
        refreshQueueUI(); processQueue();
    }
    function clearQueue() {
        dlQueue.items = dlQueue.items.filter(x => x.status === 'downloading');
        refreshQueueUI();
    }
    let _refreshQueueUI = () => {};
    function refreshQueueUI() { _refreshQueueUI(); }

    /* ============================================================
     * 11. DOWNLOAD FUNCTIONS
     * ============================================================ */
    function buildDownloadHeaders() {
        const headers = {};
        if (appState.sendReferer) {
            headers['Referer'] = win.location.href;
            headers['Origin'] = win.location.origin;
        }
        return headers;
    }
    function downloadMp4(url, name) {
        const isHls = mp4State.hlsRegex.test(url);
        if (isHls && appState.hlsEnabled) { downloadHls(url, name); return; }
        if (appState.useDownloadQueue) { addToQueue(url, name); return; }
        if (_gmRequest && appState.sendReferer) {
            if (appState.showToast) notify({ Title: '⬇️ Đang tải', Content: name, Duration: 2, _force: true });
            _gmRequest({
                method: 'GET', url, headers: buildDownloadHeaders(), responseType: 'blob',
                onload: (res) => {
                    if (res.status >= 200 && res.status < 400 && res.response) {
                        try {
                            const blobUrl = URL.createObjectURL(res.response);
                            triggerBlobDownload(blobUrl, name);
                            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
                            playDoneSound();
                            showStatus(`✅ Đã tải: ${name}`);
                        } catch (e) { fallbackDownload(url, name); }
                    } else { fallbackDownload(url, name); }
                },
                onerror: () => fallbackDownload(url, name),
                ontimeout: () => fallbackDownload(url, name)
            });
            return;
        }
        fallbackDownload(url, name);
    }
    function triggerBlobDownload(blobUrl, name) {
        const a = document.createElement('a');
        a.href = blobUrl; a.download = name || 'video.mp4';
        document.body.appendChild(a); a.click(); a.remove();
    }
    function fallbackDownload(url, name) {
        const a = document.createElement('a');
        a.href = url; a.download = name || guessMp4Name(url);
        a.target = '_blank';
        document.body.appendChild(a); a.click(); a.remove();
    }

    /* ============================================================
     * 12. HLS DOWNLOADER
     * ============================================================ */
    async function downloadHls(m3u8Url, baseName) {
        if (!_gmRequest) { fallbackDownload(m3u8Url, baseName); return; }
        notify({ Title: '🎞️ HLS', Content: 'Đang phân tích...', Duration: 3, _force: true });
        try {
            const playlist = await gmGetText(m3u8Url);
            const lines = playlist.split(/\r?\n/);
            let currentVariant = null;
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (line.startsWith('#EXT-X-STREAM-INF')) {
                    const next = lines[i + 1]?.trim();
                    if (next && !next.startsWith('#')) { currentVariant = new URL(next, m3u8Url).href; break; }
                }
            }
            if (currentVariant) return downloadHls(currentVariant, baseName);
            const segments = [];
            for (const line of lines) { const t = line.trim(); if (t && !t.startsWith('#')) segments.push(new URL(t, m3u8Url).href); }
            if (segments.length === 0) { notify({ Title: '⚠️ HLS', Content: 'Không có segment', Duration: 4, _force: true }); return; }
            notify({ Title: '⬇️ HLS', Content: `${segments.length} segments...`, Duration: 3, _force: true });
            showStatus(`Đang tải HLS: 0/${segments.length}`);
            const buffers = [];
            for (let i = 0; i < segments.length; i++) {
                try { const buf = await gmGetBuffer(segments[i], buildDownloadHeaders()); buffers.push(buf); showStatus(`Đang tải HLS: ${i + 1}/${segments.length}`); }
                catch (e) { console.error('[HLS] fail:', segments[i], e); }
            }
            const total = buffers.reduce((s, b) => s + b.byteLength, 0);
            const merged = new Uint8Array(total);
            let offset = 0;
            for (const b of buffers) { merged.set(new Uint8Array(b), offset); offset += b.byteLength; }
            const blob = new Blob([merged], { type: 'video/mp2t' });
            const blobUrl = URL.createObjectURL(blob);
            const cleanName = (baseName || 'hls').replace(/\.m3u8$/i, '') + '.ts';
            triggerBlobDownload(blobUrl, cleanName);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
            playDoneSound();
            showStatus(`✅ HLS: ${cleanName}`);
        } catch (err) { notify({ Title: '❌ HLS lỗi', Content: String(err?.message || err), Duration: 5, _force: true }); }
    }
    function gmGetText(url) {
        return new Promise((resolve, reject) => {
            _gmRequest({ method: 'GET', url, headers: buildDownloadHeaders(),
                onload: r => r.status < 400 ? resolve(r.responseText) : reject(new Error('HTTP ' + r.status)),
                onerror: () => reject(new Error('network')), ontimeout: () => reject(new Error('timeout')) });
        });
    }
    function gmGetBuffer(url, headers = {}) {
        return new Promise((resolve, reject) => {
            _gmRequest({ method: 'GET', url, headers, responseType: 'arraybuffer',
                onload: r => r.status < 400 ? resolve(r.response) : reject(new Error('HTTP ' + r.status)),
                onerror: () => reject(new Error('network')), ontimeout: () => reject(new Error('timeout')) });
        });
    }

    /* ============================================================
     * 13. MEDIA HOOK
     * ============================================================ */
    (function hookMediaElement() {
        if (!appState.mediaHookEnabled || win._vmMediaHooked) return;
        win._vmMediaHooked = true;
        try {
            const desc = Object.getOwnPropertyDescriptor(win.HTMLMediaElement.prototype, 'src');
            if (desc && desc.set) {
                Object.defineProperty(win.HTMLMediaElement.prototype, 'src', {
                    configurable: true, get: desc.get,
                    set: function (val) {
                        try {
                            if (val && typeof val === 'string') {
                                if (mp4State.regex.test(val)) addMp4Link(val, 'media-src-set');
                                else if (mp4State.hlsRegex.test(val)) addMp4Link(val, 'media-src-set-hls');
                            }
                        } catch (e) {}
                        return desc.set.call(this, val);
                    }
                });
            }
            const origSetAttr = win.Element.prototype.setAttribute;
            win.Element.prototype.setAttribute = function (name, value) {
                try {
                    if (this && (this.tagName === 'VIDEO' || this.tagName === 'SOURCE' || this.tagName === 'AUDIO')) {
                        if ((name === 'src' || name === 'href') && value && typeof value === 'string') {
                            if (mp4State.regex.test(value)) addMp4Link(value, 'setAttribute');
                            else if (mp4State.hlsRegex.test(value)) addMp4Link(value, 'setAttribute-hls');
                        }
                    }
                } catch (e) {}
                return origSetAttr.call(this, name, value);
            };
            const origLoad = win.HTMLMediaElement.prototype.load;
            win.HTMLMediaElement.prototype.load = function () {
                try {
                    if (this.src && mp4State.regex.test(this.src)) addMp4Link(this.src, 'media-load');
                    if (this.currentSrc && mp4State.regex.test(this.currentSrc)) addMp4Link(this.currentSrc, 'media-load-current');
                } catch (e) {}
                return origLoad.apply(this, arguments);
            };
            const origPlay = win.HTMLMediaElement.prototype.play;
            win.HTMLMediaElement.prototype.play = function () {
                try {
                    if (this.src && mp4State.regex.test(this.src)) addMp4Link(this.src, 'media-play');
                    if (this.currentSrc && mp4State.regex.test(this.currentSrc)) addMp4Link(this.currentSrc, 'media-play-current');
                } catch (e) {}
                return origPlay.apply(this, arguments);
            };
        } catch (e) { console.error('[VM] mediaHook error:', e); }
    })();

    /* ============================================================
     * 14. BLOB HOOK
     * ============================================================ */
    const _blobMap = new WeakMap();
    (function hookBlob() {
        if (!appState.blobHookEnabled || win._vmBlobHooked) return;
        win._vmBlobHooked = true;
        try {
            const origCreate = win.URL.createObjectURL;
            win.URL.createObjectURL = function (obj) {
                const blobUrl = origCreate.call(this, obj);
                try {
                    if (obj instanceof win.Blob) {
                        _blobMap.set(blobUrl, obj);
                        if ((obj.type || '').startsWith('video/')) {
                            addMp4Link(blobUrl, 'blob-create', 'blob');
                        }
                    }
                } catch (e) {}
                return blobUrl;
            };
        } catch (e) { console.error('[VM] blobHook error:', e); }
    })();

    /* ============================================================
     * 15. OBFUSCATED DECODER
     * ============================================================ */
    function tryDecodeBase64(str) {
        try {
            if (!/^[A-Za-z0-9+/=]{16,}$/.test(str)) return null;
            const decoded = win.atob(str);
            if (mp4State.regex.test(decoded) || mp4State.hlsRegex.test(decoded)) return decoded;
            return null;
        } catch (e) { return null; }
    }
    function tryDecodeHex(str) {
        try {
            if (!/^[0-9a-fA-F]+$/.test(str) || str.length % 2 !== 0) return null;
            let decoded = '';
            for (let i = 0; i < str.length; i += 2) decoded += String.fromCharCode(parseInt(str.substr(i, 2), 16));
            if (mp4State.regex.test(decoded) || mp4State.hlsRegex.test(decoded)) return decoded;
            return null;
        } catch (e) { return null; }
    }
    function decodeObfuscatedUrls(text) {
        if (!appState.decodeObfuscated || !text) return 0;
        let added = 0;
        const b64Candidates = text.match(/[A-Za-z0-9+/=]{20,}/g) || [];
        for (const c of b64Candidates) {
            const dec = tryDecodeBase64(c);
            if (dec) {
                const matches = dec.match(mp4State.urlExtractRegex) || dec.match(mp4State.hlsExtractRegex);
                if (matches) matches.forEach(u => { if (addMp4Link(u, 'base64-decode')) added++; });
                else if (mp4State.regex.test(dec) || mp4State.hlsRegex.test(dec)) { if (addMp4Link(dec, 'base64-decode')) added++; }
            }
        }
        const hexCandidates = text.match(/\b[0-9a-fA-F]{32,}\b/g) || [];
        for (const c of hexCandidates) {
            const dec = tryDecodeHex(c);
            if (dec) {
                const matches = dec.match(mp4State.urlExtractRegex) || dec.match(mp4State.hlsExtractRegex);
                if (matches) matches.forEach(u => { if (addMp4Link(u, 'hex-decode')) added++; });
                else if (mp4State.regex.test(dec) || mp4State.hlsRegex.test(dec)) { if (addMp4Link(dec, 'hex-decode')) added++; }
            }
        }
        return added;
    }

    /* ============================================================
     * 16. HTML SCANNER
     * ============================================================ */
    function scanTextForMp4(text, source = 'text-scan') {
        if (!text || typeof text !== 'string') return 0;
        let added = 0;
        try {
            const absMatches = text.match(mp4State.urlExtractRegex);
            if (absMatches) for (const m of absMatches) {
                const cleaned = decodeHtmlEntities(m.replace(/[\\"'<>]+$/, ''));
                if (addMp4Link(cleaned, source)) added++;
            }
        } catch (e) {}
        try {
            const hlsMatches = text.match(mp4State.hlsExtractRegex);
            if (hlsMatches) for (const m of hlsMatches) {
                const cleaned = decodeHtmlEntities(m.replace(/[\\"'<>]+$/, ''));
                if (addMp4Link(cleaned, source + '-hls')) added++;
            }
        } catch (e) {}
        try {
            mp4State.relUrlExtractRegex.lastIndex = 0;
            let m;
            while ((m = mp4State.relUrlExtractRegex.exec(text)) !== null) { if (m[1] && addMp4Link(m[1], source + '-rel')) added++; }
        } catch (e) {}
        try {
            mp4State.relHlsExtractRegex.lastIndex = 0;
            let m;
            while ((m = mp4State.relHlsExtractRegex.exec(text)) !== null) { if (m[1] && addMp4Link(m[1], source + '-rel-hls')) added++; }
        } catch (e) {}
        try {
            const escMatches = text.match(mp4State.escapedUrlRegex);
            if (escMatches) for (const m of escMatches) { const cleaned = decodeHtmlEntities(m); if (addMp4Link(cleaned, source + ':escaped')) added++; }
        } catch (e) {}
        try {
            mp4State.confKeyRegex.lastIndex = 0;
            let cm;
            while ((cm = mp4State.confKeyRegex.exec(text)) !== null) { const cleaned = decodeHtmlEntities(cm[1]); if (addMp4Link(cleaned, source + ':conf')) added++; }
        } catch (e) {}
        added += decodeObfuscatedUrls(text);
        return added;
    }
    function scanPageHTML(source = 'html-scan') {
        if (!appState.htmlScanEnabled) return 0;
        let added = 0;
        try { const html = document.documentElement?.innerHTML; if (html) added += scanTextForMp4(html, source); } catch (e) {}
        try { document.querySelectorAll('script:not([src])').forEach(s => { if (s.textContent) added += scanTextForMp4(s.textContent, source + ':script'); }); } catch (e) {}
        try {
            document.querySelectorAll('[data-src], [data-url], [data-video], [data-mp4], [data-file], [data-href], [data-link]').forEach(el => {
                ['data-src', 'data-url', 'data-video', 'data-mp4', 'data-file', 'data-href', 'data-link'].forEach(attr => {
                    const v = el.getAttribute(attr);
                    if (v && (mp4State.regex.test(v) || mp4State.hlsRegex.test(v))) { if (addMp4Link(v, source + ':data-attr')) added++; }
                });
            });
        } catch (e) {}
        try {
            document.querySelectorAll('meta[content], link[href]').forEach(el => {
                const v = el.getAttribute('content') || el.getAttribute('href');
                if (v && (mp4State.regex.test(v) || mp4State.hlsRegex.test(v))) { if (addMp4Link(v, source + ':meta')) added++; }
            });
        } catch (e) {}
        try {
            const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_COMMENT);
            let node;
            while ((node = walker.nextNode())) { if (node.nodeValue) added += scanTextForMp4(node.nodeValue, source + ':comment'); }
        } catch (e) {}
        try {
            document.querySelectorAll('video, source').forEach(el => {
                if (el.src && addMp4Link(el.src, source + ':video-el')) added++;
                if (el.currentSrc && addMp4Link(el.currentSrc, source + ':video-cursrc')) added++;
            });
        } catch (e) {}
        return added;
    }

    /* ============================================================
     * 17. ADD LINK
     * ============================================================ */
    function addMp4Link(url, source = 'unknown', type = 'mp4') {
        if (!url || typeof url !== 'string') return false;
        let cleanUrl = decodeHtmlEntities(url.trim());
        let fullUrl = cleanUrl;
        try { fullUrl = new URL(cleanUrl, win.location.href).href; } catch (e) { return false; }
        const isMp4 = mp4State.regex.test(fullUrl);
        const isHls = mp4State.hlsRegex.test(fullUrl);
        if (!isMp4 && !isHls) return false;
        if (mp4State.seenUrls.has(fullUrl)) return false;
        if (appState.requireToken && !hasToken(fullUrl)) return false;
        mp4State.seenUrls.add(fullUrl);
        const quality = parseQualityFromUrl(fullUrl);
        const item = {
            url: fullUrl, name: guessMp4Name(fullUrl), time: new Date().toLocaleTimeString(),
            source, type: isHls ? 'hls' : 'mp4', quality: quality.label, qualityHeight: quality.height
        };
        mp4State.links.push(item);
        addToHistory(item);
        refreshMp4UI();
        if (appState.showToast) notify({ Title: '🎬 Bắt ' + (isHls ? 'HLS' : 'MP4') + ' ' + quality.label, Content: `${item.name}\n[${source}]`, Duration: 2.5, _force: true });
        if (appState.autoDownload) downloadMp4(item.url, item.name);
        return true;
    }

    /* ============================================================
     * 18. NETWORK HOOKS
     * ============================================================ */
    (function hookNetwork() {
        if (win._vmNetworkHooked) return;
        win._vmNetworkHooked = true;
        const origFetch = win.fetch;
        if (typeof origFetch === 'function') {
            win.fetch = function(...args) {
                let reqUrl = '';
                try {
                    reqUrl = typeof args[0] === 'string' ? args[0] : args[0]?.url || '';
                    if (reqUrl && mp4State.regex.test(reqUrl)) addMp4Link(reqUrl, 'fetch-url');
                    if (reqUrl && mp4State.hlsRegex.test(reqUrl)) addMp4Link(reqUrl, 'fetch-url-hls');
                } catch (e) {}
                const promise = origFetch.apply(this, args);
                if (appState.responseScanEnabled) {
                    promise.then(response => {
                        try {
                            const ct = (response.headers.get('content-type') || '').toLowerCase();
                            const isTextLike = ct.includes('text/html') || ct.includes('text/plain') || ct.includes('application/json') || ct.includes('javascript') || ct.includes('text/javascript') || ct.includes('mpegurl');
                            if (isTextLike) response.clone().text().then(txt => { if (txt.length < 5000000) scanTextForMp4(txt, 'fetch-response'); }).catch(() => {});
                        } catch (e) {}
                    }).catch(() => {});
                }
                return promise;
            };
        }
        const OrigXHR = win.XMLHttpRequest;
        function PatchedXHR() {
            const xhr = new OrigXHR();
            const origOpen = xhr.open, origSend = xhr.send;
            xhr.open = function(m, u, ...rest) {
                try {
                    if (u && mp4State.regex.test(u)) addMp4Link(u, 'xhr-url');
                    if (u && mp4State.hlsRegex.test(u)) addMp4Link(u, 'xhr-url-hls');
                } catch (e) {}
                return origOpen.apply(this, [m, u, ...rest]);
            };
            xhr.send = function(...args) {
                if (appState.responseScanEnabled) {
                    xhr.addEventListener('load', function() {
                        try {
                            if (xhr.responseType === '' || xhr.responseType === 'text') {
                                if (typeof xhr.responseText === 'string' && xhr.responseText.length < 5000000) scanTextForMp4(xhr.responseText, 'xhr-response');
                            }
                        } catch (e) {}
                    });
                }
                return origSend.apply(this, args);
            };
            return xhr;
        }
        PatchedXHR.prototype = OrigXHR.prototype;
        win.XMLHttpRequest = PatchedXHR;
    })();

    /* ============================================================
     * 19. DOM OBSERVER
     * ============================================================ */
    (function hookDom() {
        const scan = (node) => {
            if (!(node instanceof Element)) return;
            if (node.tagName === 'VIDEO') {
                if (node.src) addMp4Link(node.src, 'dom-video-src');
                if (node.currentSrc) addMp4Link(node.currentSrc, 'dom-video-current');
                node.querySelectorAll?.('source').forEach(s => { if (s.src) addMp4Link(s.src, 'dom-video-source'); });
            }
            if (node.tagName === 'SOURCE' && node.src) addMp4Link(node.src, 'dom-source');
            if (node.tagName === 'A' && node.href) addMp4Link(node.href, 'dom-a');
            node.querySelectorAll?.('video, source, a[href]').forEach(el => {
                const u = el.src || el.currentSrc || el.href;
                if (u) addMp4Link(u, 'dom-query');
            });
            if (node.getAttribute) {
                ['data-src', 'data-url', 'data-video', 'data-mp4', 'data-file', 'data-href'].forEach(attr => {
                    const v = node.getAttribute(attr);
                    if (v && (mp4State.regex.test(v) || mp4State.hlsRegex.test(v))) addMp4Link(v, 'dom-data-attr');
                });
            }
        };
        const start = () => {
            const obs = new MutationObserver(muts => {
                for (const m of muts) { m.addedNodes.forEach(scan); if (m.type === 'attributes') scan(m.target); }
            });
            obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'href', 'data-src'] });
            scan(document.documentElement);
            setTimeout(() => scanPageHTML('initial-scan'), 500);
        };
        if (document.documentElement) start();
        else document.addEventListener('DOMContentLoaded', start);
    })();

    /* ============================================================
     * 20. AUTO-RETRY SCAN
     * ============================================================ */
    (function startAutoRetryScan() {
        if (!appState.autoRetryScan) return;
        const delays = [500, 1000, 2000, 3000, 5000, 8000, 12000, 20000];
        delays.forEach((d, i) => {
            setTimeout(() => {
                const added = scanPageHTML(`auto-retry-${i}`);
                if (added > 0 && appState.showToast) notify({ Title: '🔄 Auto-retry', Content: `Lần ${i + 1}: +${added} link`, Duration: 2, _force: true });
            }, d);
        });
    })();

    /* ============================================================
     * 21. PERIODIC SCAN
     * ============================================================ */
    (function startPeriodicHTMLScan() {
        const run = () => { if (appState.htmlScanEnabled) scanPageHTML('periodic-scan'); };
        setTimeout(run, 1000);
        setInterval(run, Math.max(1000, appState.htmlScanInterval));
    })();

    /* ============================================================
     * 22. AUTO-CLEANUP
     * ============================================================ */
    const autoCleanup = { enabled: appState.autoCleanup, maxLinks: appState.maxLinks };
    function runCleanup() {
        if (!autoCleanup.enabled) return;
        if (mp4State.links.length > autoCleanup.maxLinks) {
            const toRemove = mp4State.links.length - autoCleanup.maxLinks;
            const removed = mp4State.links.splice(0, toRemove);
            removed.forEach(x => mp4State.seenUrls.delete(x.url));
            refreshMp4UI();
            if (appState.showToast) showStatus(`Đã dọn ${toRemove} link cũ`);
        }
    }
    setInterval(runCleanup, 60000);

    /* ============================================================
     * 23. THEMES
     * ============================================================ */
    const Themes = {
        Default: { '--rf-text':'#f0f0f0','--rf-element-bg':'#232323','--rf-element-hover':'#2b2b2b','--rf-element-stroke':'#343434','--rf-secondary-bg':'#181818','--rf-secondary-stroke':'#2a2a2a','--rf-tab-text':'#cbd5e1','--rf-tab-text-selected':'#111827','--rf-input-bg':'#141414','--rf-input-stroke':'#3f3f46','--rf-placeholder':'#94a3b8', bg:'#191919', topbar:'#222222', rail:'#2d2d2d', accent:'#3b82f6' },
        Light: { '--rf-text':'#1e293b','--rf-element-bg':'#f8fafc','--rf-element-hover':'#f1f5f9','--rf-element-stroke':'#e2e8f0','--rf-secondary-bg':'#f1f5f9','--rf-secondary-stroke':'#cbd5e1','--rf-tab-text':'#334155','--rf-tab-text-selected':'#ffffff','--rf-input-bg':'#ffffff','--rf-input-stroke':'#cbd5e1','--rf-placeholder':'#64748b', bg:'#ffffff', topbar:'#f1f5f9', rail:'#e2e8f0', accent:'#0284c7' },
        Neon: { '--rf-text':'#e0f7ff','--rf-element-bg':'#111827','--rf-element-hover':'#182438','--rf-element-stroke':'#1f2d44','--rf-secondary-bg':'#0d1424','--rf-secondary-stroke':'#1e293b','--rf-tab-text':'#94a3b8','--rf-tab-text-selected':'#06101c','--rf-input-bg':'#080c16','--rf-input-stroke':'#233552','--rf-placeholder':'#64748b', bg:'#0a0e1a', topbar:'#111827', rail:'#152033', accent:'#00d4ff' }
    };
    let currentThemeName = appState.theme || 'Neon';
    function computeOpacity(pct) { const c = Math.max(0, Math.min(96, Number(pct) || 0)); return Math.max(0.04, Number((1 - c / 100).toFixed(2))); }
    function applyVisualCustomization() {
        const root = document.documentElement.style;
        const palette = Themes[currentThemeName] || Themes.Neon;
        Object.entries(palette).forEach(([k, v]) => { if (!['bg','topbar','rail','accent'].includes(k)) root.setProperty(k, v); });
        root.setProperty('--rf-bg', appState.colors.bg);
        root.setProperty('--rf-topbar', appState.colors.topbar);
        root.setProperty('--rf-rail-bg', appState.colors.rail);
        root.setProperty('--rf-accent', appState.colors.accent);
        root.setProperty('--rf-opacity', String(computeOpacity(appState.transparencyPct)));
        root.setProperty('--rf-bubble-size', `${Math.max(10, Math.min(64, Number(appState.bubbleSize) || 10))}px`);
    }
    function applyTheme(name) {
        const palette = Themes[name] || Themes.Neon;
        currentThemeName = name; appState.theme = name;
        appState.colors = { bg: palette.bg, topbar: palette.topbar, rail: palette.rail, accent: palette.accent };
        safeSet('theme', name); safeSet('colors', appState.colors);
        applyVisualCustomization();
    }

    /* ============================================================
     * 24. NOTIFY + STATUS + SOUND
     * ============================================================ */
    let notifContainer = null;
    function _notifyRaw(settings) {
        if (!document.body) return;
        settings = settings || {};
        if (!notifContainer) { notifContainer = document.createElement('div'); notifContainer.className = 'rf-notifications'; document.body.appendChild(notifContainer); }
        const n = document.createElement('div'); n.className = 'rf-notification';
        n.innerHTML = `<div class="rf-notification-icon">⚡</div><div class="rf-notification-body"><div class="rf-notification-title"></div><div class="rf-notification-content"></div><div class="rf-notification-actions"></div></div><div class="rf-notification-progress"></div>`;
        n.querySelector('.rf-notification-title').textContent = settings.Title || 'VM Tool';
        n.querySelector('.rf-notification-content').textContent = settings.Content || '';
        notifContainer.appendChild(n);
        const duration = (settings.Duration || 3) * 1000;
        const progress = n.querySelector('.rf-notification-progress');
        progress.style.width = '0%'; progress.style.transition = `width ${duration}ms linear`;
        requestAnimationFrame(() => { n.classList.add('rf-show'); progress.style.width = '100%'; });
        setTimeout(() => { n.classList.remove('rf-show'); n.classList.add('rf-hide'); setTimeout(() => n.remove(), 350); }, duration);
    }
    function notify(settings) { if (appState.silent && !settings?._force) return; return _notifyRaw(settings); }
    function showStatus(msg, isError = false) {
        const status = document.getElementById('vm-status');
        if (status) { status.style.color = isError ? '#fb7185' : '#34d399'; status.innerText = msg; }
        if ((appState.silent || !appState.showToast) && !isError) return;
        _notifyRaw({ Title: isError ? 'Cảnh báo' : 'VM Tool', Content: msg, Duration: isError ? 3.5 : 2.2 });
    }
    function playDoneSound() {
        if (!appState.soundOnDone) return;
        try {
            const ctx = new (win.AudioContext || win.webkitAudioContext)();
            const osc = ctx.createOscillator(); const gain = ctx.createGain();
            osc.connect(gain); gain.connect(ctx.destination);
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.setValueAtTime(1320, ctx.currentTime + 0.1);
            gain.gain.setValueAtTime(0.15, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
            osc.start(); osc.stop(ctx.currentTime + 0.3);
        } catch (e) {}
    }

    /* ============================================================
     * 25. BROWSER NOTIFICATION
     * ============================================================ */
    function browserNotify(title, body) {
        if (!appState.browserNotif) return;
        if (!('Notification' in win)) return;
        if (Notification.permission !== 'granted') return;
        try { new Notification(title, { body, silent: true }); } catch (e) {}
    }

    /* ============================================================
     * 26. RAYFIELD CSS
     * ============================================================ */
    function injectCSS(cssText) {
        if (document.getElementById('rf-vm-style')) return;
        const s = document.createElement('style'); s.id = 'rf-vm-style'; s.textContent = cssText;
        (document.head || document.documentElement || document.body).appendChild(s);
    }
    function injectRayfieldStyles() {
        injectCSS(`:root{--rf-opacity:0.96;--rf-bubble-size:10px;--rf-bg:#0a0e1a;--rf-topbar:#111827;--rf-rail-bg:#152033;--rf-accent:#00d4ff}.rf-window,.rf-window *,.rf-icon,.rf-icon *,.rf-notifications,.rf-notifications *{box-sizing:border-box;font-family:-apple-system,'Segoe UI',Roboto,'Helvetica Neue',sans-serif;-webkit-font-smoothing:antialiased}#rf-logo.rf-icon{position:fixed;width:var(--rf-bubble-size,10px);height:var(--rf-bubble-size,10px);min-width:10px;min-height:10px;border-radius:50%;background:var(--rf-accent,#00d4ff);color:#06101c;display:flex;align-items:center;justify-content:center;font-size:calc(var(--rf-bubble-size,10px) * 0.42);font-weight:900;cursor:grab;z-index:2147483645;box-shadow:0 0 10px rgba(0,0,0,0.45);user-select:none;opacity:var(--rf-opacity,0.96);transition:width 0.16s ease,height 0.16s ease,font-size 0.16s ease,opacity 0.16s ease,background 0.2s ease}#rf-logo.rf-icon::before{content:'';position:absolute;inset:-3px;border-radius:50%;border:1.5px solid var(--rf-accent,#00d4ff);animation:rf-pulse-ring 2.2s ease-out infinite;pointer-events:none}@keyframes rf-pulse-ring{0%{transform:scale(1);opacity:0.7}100%{transform:scale(1.75);opacity:0}}#rf-logo.rf-icon:hover{filter:brightness(1.15)}#rf-logo.rf-icon:active{cursor:grabbing}#rf-logo.rf-icon.rf-hidden-all{display:none!important}#rf-logo.rf-icon.rf-off{background:#64748b!important}#rf-logo.rf-icon.rf-off::before{border-color:#64748b!important;animation:none!important;opacity:0.3!important}.rf-window{position:fixed;width:510px;height:540px;min-width:310px;min-height:240px;max-width:calc(100vw - 16px);max-height:calc(100vh - 20px);background:var(--rf-bg);border-radius:10px;border:1px solid var(--rf-element-stroke);box-shadow:0 18px 60px rgba(0,0,0,0.72);display:none;flex-direction:column;overflow:hidden;z-index:2147483646;opacity:var(--rf-opacity,0.96);transform:scale(0.95) translateY(14px);user-select:none;color:var(--rf-text);transition:opacity 0.22s ease,transform 0.28s cubic-bezier(0.22,1,0.36,1)}.rf-window.rf-open{display:flex;transform:scale(1) translateY(0)}.rf-window.rf-hidden{display:none!important}.rf-window.rf-maximized{left:10px!important;top:10px!important;width:calc(100vw - 20px)!important;height:calc(100vh - 20px)!important}.rf-window.rf-minimised{height:46px!important;min-height:46px!important}.rf-window.rf-minimised .rf-tablist,.rf-window.rf-minimised .rf-elements,.rf-window.rf-minimised .rf-resize-handle{display:none!important}.rf-loading{position:absolute;inset:0;background:var(--rf-bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;z-index:25;transition:opacity 0.4s ease}.rf-loading.rf-fade{opacity:0;pointer-events:none}.rf-spinner{width:30px;height:30px;border-radius:50%;border:3px solid rgba(255,255,255,0.15);border-top-color:var(--rf-accent);animation:rf-spin 0.8s linear infinite}@keyframes rf-spin{to{transform:rotate(360deg)}}.rf-topbar{height:46px;min-height:46px;background:var(--rf-topbar);display:flex;align-items:center;justify-content:space-between;padding:0 12px;cursor:grab;border-bottom:1px solid var(--rf-element-stroke)}.rf-topbar:active{cursor:grabbing}.rf-title-wrap{display:flex;align-items:center;gap:8px;min-width:0}.rf-mini-badge{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 5px;border-radius:6px;background:var(--rf-accent);color:#06101c;font-weight:900;font-size:11px;flex-shrink:0}.rf-title{font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rf-topbar-buttons{display:flex;gap:4px;flex-shrink:0}.rf-topbar-btn{width:28px;height:28px;border:1px solid transparent;background:rgba(255,255,255,0.05);color:var(--rf-text);cursor:pointer;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;transition:all 0.18s ease}.rf-topbar-btn:hover{background:rgba(255,255,255,0.14);border-color:var(--rf-element-stroke)}.rf-tablist{position:relative;display:flex;gap:6px;padding:8px 12px;background:var(--rf-rail-bg);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;scroll-behavior:smooth;border-bottom:1px solid var(--rf-element-stroke);flex-shrink:0}.rf-tablist::-webkit-scrollbar{display:none}.rf-tab-btn{padding:6px 12px;height:30px;border-radius:7px;background:rgba(255,255,255,0.05);color:var(--rf-tab-text);border:1px solid var(--rf-element-stroke);cursor:pointer;font-size:12px;font-weight:600;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;flex-shrink:0;transition:all 0.2s ease}.rf-tab-btn:hover{transform:translateY(-1px);border-color:var(--rf-accent)}.rf-tab-btn.rf-active{background:var(--rf-accent);color:var(--rf-tab-text-selected);border-color:transparent;box-shadow:0 3px 12px rgba(0,0,0,0.28)}.rf-elements{flex:1;overflow-y:auto;overflow-x:hidden;padding:10px 12px 14px;display:flex;flex-direction:column;gap:7px}.rf-elements::-webkit-scrollbar{width:6px}.rf-elements::-webkit-scrollbar-thumb{background:var(--rf-element-stroke);border-radius:3px}.rf-page{display:none;flex-direction:column;gap:7px}.rf-page.rf-active{display:flex;animation:rf-tab-slide-left 0.26s cubic-bezier(0.22,1,0.36,1)}@keyframes rf-tab-slide-left{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:translateX(0)}}.rf-page.rf-active > .rf-anim-item{opacity:0;transform:translateY(10px);animation:rf-elem-slide-up 0.28s cubic-bezier(0.22,1,0.36,1) forwards;animation-delay:calc(var(--rf-idx,0) * 32ms)}@keyframes rf-elem-slide-up{to{opacity:1;transform:translateY(0)}}.rf-section{padding:3px 2px 1px;font-weight:700;font-size:12px;display:flex;align-items:center;gap:7px;color:var(--rf-text);opacity:0.92}.rf-section::before{content:'';width:3px;height:13px;background:var(--rf-accent);border-radius:2px}.rf-element{position:relative;overflow:hidden;background:var(--rf-element-bg);border:1px solid var(--rf-element-stroke);border-radius:7px;padding:8px 11px;font-size:12.5px;transition:background 0.18s ease,border-color 0.18s ease,transform 0.14s ease}.rf-ripple{position:absolute;border-radius:50%;background:rgba(255,255,255,0.28);transform:scale(0);animation:rf-ripple-anim 0.55s linear;pointer-events:none}@keyframes rf-ripple-anim{to{transform:scale(2.4);opacity:0}}.rf-button{cursor:pointer;display:flex;align-items:center;justify-content:center;font-weight:700;min-height:35px}.rf-button:hover{background:var(--rf-element-hover);border-color:var(--rf-accent);transform:translateY(-1px)}.rf-button:active{transform:scale(0.985)}.rf-btn-accent{background:var(--rf-accent);color:#06101c;border-color:transparent}.rf-btn-orange{background:linear-gradient(135deg,#f97316,#ea580c);border-color:transparent;color:#ffffff}.rf-btn-violet{background:linear-gradient(135deg,#8b5cf6,#7c3aed);border-color:transparent;color:#ffffff}.rf-btn-teal{background:linear-gradient(135deg,#14b8a6,#0d9488);border-color:transparent;color:#ffffff}.rf-btn-sky{background:linear-gradient(135deg,#0ea5e9,#0284c7);border-color:transparent;color:#ffffff}.rf-btn-blue{background:linear-gradient(135deg,#3b82f6,#2563eb);border-color:transparent;color:#ffffff}.rf-btn-amber{background:linear-gradient(135deg,#f59e0b,#d97706);border-color:transparent;color:#111827}.rf-toggle{cursor:pointer;display:flex;align-items:center;justify-content:space-between;min-height:35px}.rf-toggle:hover{background:var(--rf-element-hover)}.rf-toggle-switch{width:38px;height:20px;border-radius:10px;background:rgba(15,23,42,0.75);border:1px solid #64748b;position:relative;transition:all 0.25s ease;flex-shrink:0}.rf-toggle-dot{position:absolute;top:50%;left:2px;transform:translateY(-50%) scale(1);width:12px;height:12px;border-radius:50%;background:#94a3b8;transition:left 0.3s cubic-bezier(0.34,1.56,0.64,1),transform 0.25s ease,background 0.2s ease}.rf-toggle.rf-on .rf-toggle-switch{border-color:var(--rf-accent);box-shadow:0 0 14px var(--rf-accent)}.rf-toggle.rf-on .rf-toggle-dot{left:22px;transform:translateY(-50%) scale(1.12);background:var(--rf-accent)}.rf-slider-row{display:flex;flex-direction:column;gap:5px}.rf-slider-top{display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:600}.rf-range{width:100%;accent-color:var(--rf-accent);cursor:pointer;transition:transform 0.16s ease}.rf-range:active{transform:scaleY(1.15)}.rf-dropdown{display:flex;flex-direction:column;gap:6px}.rf-dropdown-header{display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-weight:600;font-size:12px}.rf-dropdown-badge{padding:2px 8px;border-radius:5px;background:var(--rf-secondary-bg);border:1px solid var(--rf-element-stroke);color:var(--rf-accent);font-size:11px}.rf-dropdown-list{display:none;flex-direction:column;gap:4px;padding-top:4px;border-top:1px solid var(--rf-element-stroke)}.rf-dropdown.rf-open .rf-dropdown-list{display:flex;animation:rf-elem-slide-up 0.2s ease}.rf-dropdown-opt{padding:6px 8px;border-radius:5px;background:var(--rf-secondary-bg);cursor:pointer;font-size:12px;display:flex;justify-content:space-between}.rf-dropdown-opt:hover{border:1px solid var(--rf-accent)}.rf-dropdown-opt.rf-selected{color:var(--rf-accent);font-weight:700}.rf-textarea,.rf-input-box,.rf-inline-input{width:100%;background:var(--rf-input-bg);border:1px solid var(--rf-input-stroke);border-radius:6px;padding:7px 9px;color:var(--rf-text);font-size:12px;line-height:1.4;outline:none;user-select:text}.rf-textarea{min-height:68px;resize:vertical}.rf-textarea:focus,.rf-input-box:focus,.rf-inline-input:focus{border-color:var(--rf-accent)}.rf-paragraph-box{background:var(--rf-secondary-bg);border:1px solid var(--rf-secondary-stroke);border-radius:7px;padding:9px 11px;font-size:12px;line-height:1.5;white-space:pre-line}.rf-paragraph-title{font-weight:700;margin-bottom:4px;color:var(--rf-accent)}.rf-status-bar{padding:7px 12px;background:var(--rf-secondary-bg);border-top:1px solid var(--rf-element-stroke);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px}#vm-status{color:#34d399;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rf-resize-handle{position:absolute;right:2px;bottom:2px;width:14px;height:14px;cursor:nwse-resize;display:flex;align-items:flex-end;justify-content:flex-end;padding:2px;opacity:0.65;z-index:5}.rf-resize-handle::after{content:'◢';font-size:10px;color:var(--rf-accent);line-height:1}.rf-window.rf-size-locked .rf-resize-handle,.rf-window.rf-maximized .rf-resize-handle{display:none!important}.rf-notifications{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center;z-index:2147483647;pointer-events:none}.rf-notification{background:var(--rf-bg);border-radius:8px;padding:10px 14px;min-width:260px;max-width:370px;color:var(--rf-text);box-shadow:0 12px 32px rgba(0,0,0,0.6);display:flex;gap:10px;align-items:flex-start;opacity:0;transform:translateY(16px) scale(0.95);transition:all 0.35s ease;pointer-events:auto;position:relative;overflow:hidden;border:1px solid var(--rf-element-stroke)}.rf-notification.rf-show{opacity:1;transform:translateY(0) scale(1)}.rf-notification.rf-hide{opacity:0;transform:translateY(-10px) scale(0.92)}.rf-notification-title{font-weight:700;font-size:12px;margin-bottom:2px}.rf-notification-content{font-size:11.5px;opacity:0.88;white-space:pre-line}.rf-notification-progress{position:absolute;bottom:0;left:0;height:2px;background:var(--rf-accent)}`);
    }
    function attachRippleEffect(el) {
        if (!el || el._rfRippleBound) return;
        el._rfRippleBound = true;
        el.addEventListener('pointerdown', (e) => {
            const rect = el.getBoundingClientRect();
            const ripple = document.createElement('span'); ripple.className = 'rf-ripple';
            const size = Math.max(rect.width, rect.height) * 1.4;
            ripple.style.width = size + 'px'; ripple.style.height = size + 'px';
            ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
            ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
            el.appendChild(ripple);
            setTimeout(() => ripple.remove(), 550);
        });
    }

    /* ============================================================
     * 27. FILTER + SELECT STATE
     * ============================================================ */
    const filterState = { query: '', quality: 'all', source: 'all', sortBy: 'time' };
    const selectedUrls = new Set();
    function filterLinks() {
        let list = mp4State.links.slice();
        if (filterState.query) {
            const q = filterState.query.toLowerCase();
            list = list.filter(x => x.name.toLowerCase().includes(q) || x.url.toLowerCase().includes(q) || (x.source || '').toLowerCase().includes(q));
        }
        if (filterState.quality !== 'all') list = list.filter(x => x.quality === filterState.quality);
        if (filterState.source !== 'all') list = list.filter(x => (x.source || '').startsWith(filterState.source));
        return list;
    }
    function toggleSelect(url) { if (selectedUrls.has(url)) selectedUrls.delete(url); else selectedUrls.add(url); refreshMp4UI(); }
    function selectAll() { filterLinks().forEach(x => selectedUrls.add(x.url)); refreshMp4UI(); }
    function clearSelection() { selectedUrls.clear(); refreshMp4UI(); }

    /* ============================================================
     * 28. EXPORT / IMPORT (MP4 + Image Hider)
     * ============================================================ */
    function exportAllData() {
        const data = {
            version: VERSION, exportedAt: new Date().toISOString(),
            appState: {
                // MP4
                autoDownload: appState.autoDownload, requireToken: appState.requireToken,
                showToast: appState.showToast, silent: appState.silent, soundOnDone: appState.soundOnDone,
                theme: currentThemeName, bubbleSize: appState.bubbleSize, transparencyPct: appState.transparencyPct,
                htmlScanEnabled: appState.htmlScanEnabled, responseScanEnabled: appState.responseScanEnabled,
                autoRetryScan: appState.autoRetryScan, mediaHookEnabled: appState.mediaHookEnabled,
                blobHookEnabled: appState.blobHookEnabled, hlsEnabled: appState.hlsEnabled,
                decodeObfuscated: appState.decodeObfuscated, sendReferer: appState.sendReferer,
                useDownloadQueue: appState.useDownloadQueue, keyboardShortcuts: appState.keyboardShortcuts,
                compactMode: appState.compactMode, autoCleanup: appState.autoCleanup,
                maxLinks: appState.maxLinks, browserNotif: appState.browserNotif,
                // Image Hider
                imageEnabled: appState.imageEnabled, hideImages: appState.hideImages,
                blockTraps: appState.blockTraps, trapAction: appState.trapAction,
                zThreshold: appState.zThreshold, trapScanInterval: appState.trapScanInterval
            },
            history: historyState.items,
            imageWhitelist: appState.imageWhitelist,
            siteWhitelist: safeGet('siteWhitelist', []) || [],
            siteBlacklist: safeGet('siteBlacklist', []) || [],
            useDefaultBlacklist: safeGet('useDefaultBlacklist', true),
            autoDetectMode: safeGet('autoDetectMode', true)
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `vmtool_backup_${Date.now()}.json`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        showStatus('Đã xuất file backup');
    }
    function importAllData(jsonText) {
        try {
            const data = JSON.parse(jsonText);
            if (!data.version) throw new Error('Invalid file');
            if (data.appState) {
                Object.assign(appState, data.appState);
                Object.entries(data.appState).forEach(([k, v]) => safeSet(k, v));
            }
            if (data.history) { historyState.items = data.history; safeSet('history', historyState.items); }
            if (data.imageWhitelist) { appState.imageWhitelist = data.imageWhitelist; safeSet('imageWhitelist', appState.imageWhitelist); }
            if (data.siteWhitelist) safeSet('siteWhitelist', data.siteWhitelist);
            if (data.siteBlacklist) safeSet('siteBlacklist', data.siteBlacklist);
            if (typeof data.useDefaultBlacklist === 'boolean') safeSet('useDefaultBlacklist', data.useDefaultBlacklist);
            if (typeof data.autoDetectMode === 'boolean') safeSet('autoDetectMode', data.autoDetectMode);
            if (data.appState?.theme) applyTheme(data.appState.theme);
            applyImageHiderAll();
            refreshMp4UI();
            showStatus(`Import OK (v${data.version}) — reload trang để áp dụng`);
            return true;
        } catch (err) { showStatus('Import lỗi: ' + err.message, true); return false; }
    }

    /* ============================================================
     * 29. COMPACT BUBBLE + IMAGE HIDER APPLY
     * ============================================================ */
    function applyCompactBubble() {
        const logo = document.getElementById('rf-logo');
        if (!logo) return;
        if (appState.compactMode) {
            logo.style.setProperty('width', '6px', 'important');
            logo.style.setProperty('height', '6px', 'important');
            logo.style.setProperty('min-width', '6px', 'important');
            logo.style.setProperty('min-height', '6px', 'important');
            logo.style.setProperty('font-size', '0px', 'important');
            logo.style.opacity = '0.5';
        } else {
            ['width','height','min-width','min-height','font-size'].forEach(p => logo.style.removeProperty(p));
            logo.style.opacity = '';
        }
    }
    function updateBubbleVisual() {
        const logo = document.getElementById('rf-logo');
        if (!logo) return;
        logo.classList.toggle('rf-off', !appState.imageEnabled);
        logo.textContent = appState.imageEnabled ? '🛡️' : '👁️';
        logo.title = `VM Tool v${VERSION} — ${appState.imageEnabled ? 'Bảo vệ: BẬT' : 'Bảo vệ: TẮT'} (Ctrl+Shift+M toggle, Ctrl+Shift+I image)`;
    }
    function applyImageHiderAll() {
        if (appState.imageEnabled) {
            applyHideCSS();
            startTrapObserver();
            startTrapBackupScan();
        } else {
            removeHideCSS();
            stopTrapObserver();
            if (trapBackupTimer) { clearInterval(trapBackupTimer); trapBackupTimer = null; }
        }
        persistImage();
        updateBubbleVisual();
        refreshStatusUI();
    }
    function toggleImageEnabled() {
        if (isImageWhitelisted() && !appState.imageEnabled) {
            showStatus('Domain này đang trong image whitelist', true);
            return;
        }
        appState.imageEnabled = !appState.imageEnabled;
        applyImageHiderAll();
        showStatus(appState.imageEnabled ? '🛡️ Ẩn ảnh: BẬT' : '👁️ Ẩn ảnh: TẮT');
    }

    /* ============================================================
     * 30. KEYBOARD SHORTCUTS
     * ============================================================ */
    (function initKeyboardShortcuts() {
        if (!appState.keyboardShortcuts) return;
        document.addEventListener('keydown', (e) => {
            if (!e.ctrlKey || !e.shiftKey) return;
            const active = document.activeElement;
            if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
            const key = e.key.toLowerCase();
            const api = win._vmAPI;
            if (key === 'm') {
                e.preventDefault();
                const winEl = document.getElementById('vm-tool-window');
                if (winEl) {
                    const isOpen = winEl.classList.contains('rf-open') && !winEl.classList.contains('rf-hidden');
                    if (isOpen) { winEl.classList.remove('rf-open'); winEl.classList.add('rf-hidden'); }
                    else { winEl.classList.remove('rf-hidden'); winEl.classList.add('rf-open'); }
                } else document.getElementById('rf-logo')?.click();
                return;
            }
            if (key === 'b') { e.preventDefault(); document.getElementById('rf-logo')?.classList.toggle('rf-hidden-all'); return; }
            if (key === 'i') { e.preventDefault(); toggleImageEnabled(); return; }
            if (key === 't') { e.preventDefault(); const n = manualTrapScan(); showStatus(`Đã quét trap: +${n}`); return; }
            if (!api) return;
            if (key === 'd') {
                e.preventDefault();
                const links = api.getLinks();
                if (links.length > 0) { api.download(links[0].url, links[0].name); api.showStatus(`Đang tải: ${links[0].name}`); }
                else api.showStatus('Chưa có link nào', true);
                return;
            }
            if (key === 'c') {
                e.preventDefault();
                const links = api.getLinks();
                if (links.length === 0) { api.showStatus('Chưa có link', true); return; }
                navigator.clipboard.writeText(links.map(x => x.url).join('\n')).then(() => api.showStatus(`Đã copy ${links.length} URL`)).catch(() => api.showStatus('Copy fail', true));
                return;
            }
            if (key === 'x') { e.preventDefault(); api.clear(); api.showStatus('Đã xóa danh sách'); return; }
            if (['1','2','3'].includes(key)) {
                e.preventDefault();
                const q = { '1': '480p', '2': '720p', '3': '1080p' }[key];
                const links = api.getLinks().filter(x => x.quality === q);
                if (links.length === 0) { api.showStatus(`Không có ${q}`, true); return; }
                links.forEach(x => api.download(x.url, x.name));
                api.showStatus(`Đang tải ${links.length} link ${q}`);
                return;
            }
            if (key === 'h') {
                e.preventDefault();
                api.notify({
                    Title: '📊 Quick Info',
                    Content:
                        `Links: ${api.getLinks().length}\n` +
                        `Groups: ${api.getGroups().length}\n` +
                        `Image: ${appState.imageEnabled ? 'ON' : 'OFF'}\n` +
                        `Traps: ${appState.imageStats.trapsBlocked}\n` +
                        `Version: ${api.version}`,
                    Duration: 4, _force: true
                });
                return;
            }
        });
        console.log('[VM] Shortcuts: Ctrl+Shift+(M/B/I/T/D/C/X/1/2/3/H)');
    })();

    /* ============================================================
     * 31. UI
     * ============================================================ */
    let refreshMp4UI = () => {};
    let refreshStatusUI = () => {};
    function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

    function createToolkitUI() {
        if (!isTopFrame || !document.body) return;
        injectRayfieldStyles();
        applyVisualCustomization();

        let allHidden = false, minimisedFlag = false, maximizedFlag = false;
        let logo = document.getElementById('rf-logo');
        let winEl = document.getElementById('vm-tool-window');

        function setWindowOpen(open) {
            if (!winEl) return;
            if (open) { allHidden = false; logo?.classList.remove('rf-hidden-all'); winEl.classList.remove('rf-hidden'); winEl.classList.add('rf-open'); }
            else { winEl.classList.remove('rf-open'); winEl.classList.add('rf-hidden'); }
        }

        if (!logo) {
            logo = document.createElement('div'); logo.id = 'rf-logo'; logo.className = 'rf-icon'; logo.textContent = '🛡️';
            logo.title = `VM Tool v${VERSION} — Click để mở, kéo để di chuyển`;
            const savedPos = safeGet('logo_pos', null);
            const sz = Number(appState.bubbleSize) || 10;
            const defaultX = Math.max(8, win.innerWidth - sz - 18), defaultY = Math.max(8, win.innerHeight - sz - 18);
            const initX = savedPos && typeof savedPos.x === 'number' ? Math.max(4, Math.min(win.innerWidth - sz - 4, savedPos.x)) : defaultX;
            const initY = savedPos && typeof savedPos.y === 'number' ? Math.max(4, Math.min(win.innerHeight - sz - 4, savedPos.y)) : defaultY;
            logo.style.left = initX + 'px'; logo.style.top = initY + 'px';
            let dragging = false, moved = false, offX = 0, offY = 0, startX = 0, startY = 0;
            logo.addEventListener('mousedown', (e) => {
                if (e.button !== 0) return;
                dragging = true; moved = false;
                offX = e.clientX - logo.offsetLeft; offY = e.clientY - logo.offsetTop;
                startX = e.clientX; startY = e.clientY; e.preventDefault();
            });
            document.addEventListener('mousemove', (e) => {
                if (!dragging) return;
                if (Math.abs(e.clientX - startX) > 3 || Math.abs(e.clientY - startY) > 3) moved = true;
                if (!moved) return;
                const curW = logo.offsetWidth || 10, curH = logo.offsetHeight || 10;
                logo.style.left = Math.max(4, Math.min(win.innerWidth - curW - 4, e.clientX - offX)) + 'px';
                logo.style.top = Math.max(4, Math.min(win.innerHeight - curH - 4, e.clientY - offY)) + 'px';
            });
            document.addEventListener('mouseup', () => {
                if (!dragging) return;
                dragging = false;
                if (moved) safeSet('logo_pos', { x: logo.offsetLeft, y: logo.offsetTop });
                else { const isOpen = winEl && winEl.classList.contains('rf-open') && !winEl.classList.contains('rf-hidden'); setWindowOpen(!isOpen); }
            });
            document.body.appendChild(logo);
            setTimeout(() => { applyCompactBubble(); updateBubbleVisual(); }, 300);
        }

        if (!winEl) {
            winEl = document.createElement('div'); winEl.id = 'vm-tool-window'; winEl.className = 'rf-window';
            const initW = Math.max(310, Math.min(win.innerWidth - 16, Number(appState.winSize?.width) || 510));
            const initH = Math.max(240, Math.min(win.innerHeight - 20, Number(appState.winSize?.height) || 540));
            winEl.style.width = initW + 'px'; winEl.style.height = initH + 'px';
            if (appState.lockSize) winEl.classList.add('rf-size-locked');
            const savedPos = safeGet('win_pos', null);
            const wl = savedPos && typeof savedPos.left === 'number' ? Math.max(8, Math.min(win.innerWidth - 140, savedPos.left)) : Math.max(10, Math.round(win.innerWidth / 2 - initW / 2));
            const wt = savedPos && typeof savedPos.top === 'number' ? Math.max(8, Math.min(win.innerHeight - 100, savedPos.top)) : Math.max(10, Math.round(win.innerHeight / 2 - initH / 2));
            winEl.style.left = wl + 'px'; winEl.style.top = wt + 'px';

            winEl.innerHTML = `
                <div class="rf-loading" id="rf-splash"><div class="rf-spinner"></div><div style="font-weight:700;font-size:13px;">VM Tool</div><div style="font-size:11px;opacity:0.7;">MP4 Catcher + Image Hider • v${VERSION}</div></div>
                <div class="rf-topbar" id="aut-header">
                    <div class="rf-title-wrap"><span class="rf-mini-badge">VM</span><div class="rf-title" id="rf-win-title">VM Tool v${VERSION}</div></div>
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
                <div class="rf-status-bar"><span id="vm-status">Sẵn sàng</span><span id="vm-count" style="font-weight:700;opacity:0.85;">0 link • 0 trap</span></div>
            `;
            document.body.appendChild(winEl);
            setTimeout(() => { const s = document.getElementById('rf-splash'); if (s) { s.classList.add('rf-fade'); setTimeout(() => s.remove(), 420); } }, 500);
        }

        const tabListEl = document.getElementById('rf-tablist');
        const elementsContainer = document.getElementById('rf-elements');
        let isFirstTab = true;

        function createTab(tabName) {
            const slug = tabName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `tab-${Math.random().toString(36).slice(2, 6)}`;
            const btn = document.createElement('button');
            btn.className = 'rf-tab-btn' + (isFirstTab ? ' rf-active' : '');
            btn.dataset.page = slug; btn.textContent = tabName; attachRippleEffect(btn);
            const page = document.createElement('div');
            page.className = 'rf-page' + (isFirstTab ? ' rf-active' : '');
            page.id = `rf-page-${slug}`;
            let itemIdx = 0;
            btn.addEventListener('click', () => {
                if (minimisedFlag) return;
                Array.from(tabListEl.querySelectorAll('.rf-tab-btn')).forEach(b => b.classList.toggle('rf-active', b === btn));
                Array.from(elementsContainer.querySelectorAll('.rf-page')).forEach(p => p.classList.toggle('rf-active', p === page));
                btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            });
            isFirstTab = false;
            tabListEl.appendChild(btn); elementsContainer.appendChild(page);
            function registerAnim(el) { el.classList.add('rf-anim-item'); el.style.setProperty('--rf-idx', String(itemIdx++)); page.appendChild(el); return el; }
            return {
                CreateSection(title) { const sec = document.createElement('div'); sec.className = 'rf-section'; sec.textContent = title; return registerAnim(sec); },
                CreateParagraph(cfg = {}) {
                    const box = document.createElement('div'); box.className = 'rf-paragraph-box';
                    if (cfg.Title) { const t = document.createElement('div'); t.className = 'rf-paragraph-title'; t.textContent = cfg.Title; box.appendChild(t); }
                    const c = document.createElement('div'); c.textContent = cfg.Content || ''; box.appendChild(c);
                    return registerAnim(box);
                },
                CreateButton(cfg = {}) {
                    const btnEl = document.createElement('div');
                    btnEl.className = 'rf-element rf-button ' + (cfg.ClassName || '');
                    btnEl.textContent = cfg.Name || 'Button';
                    attachRippleEffect(btnEl);
                    btnEl.addEventListener('click', () => {
                        try { if (typeof cfg.Callback === 'function') cfg.Callback(); }
                        catch (err) { notify({ Title: 'Lỗi', Content: String(err.message || err), Duration: 4, _force: true }); }
                    });
                    return registerAnim(btnEl);
                },
                CreateToggle(cfg = {}) {
                    const flag = cfg.Flag;
                    const initVal = flag && appState.flags[flag] !== undefined ? !!appState.flags[flag] : !!cfg.CurrentValue;
                    const row = document.createElement('div');
                    row.className = 'rf-element rf-toggle' + (initVal ? ' rf-on' : '');
                    row.innerHTML = `<span></span><div class="rf-toggle-switch"><div class="rf-toggle-dot"></div></div>`;
                    row.querySelector('span').textContent = cfg.Name || 'Toggle';
                    attachRippleEffect(row);
                    let stateVal = initVal;
                    function setState(next, invokeCb = true) {
                        stateVal = !!next; row.classList.toggle('rf-on', stateVal);
                        if (flag) { appState.flags[flag] = stateVal; safeSet('flags', appState.flags); }
                        if (invokeCb && typeof cfg.Callback === 'function') { try { cfg.Callback(stateVal); } catch (e) {} }
                    }
                    row.addEventListener('click', () => setState(!stateVal, true));
                    registerAnim(row);
                    return { Set: (v) => setState(v, true), Get: () => stateVal };
                },
                CreateSlider(cfg = {}) {
                    const rangeArr = Array.isArray(cfg.Range) ? cfg.Range : [0, 100];
                    const min = Number(rangeArr[0] ?? 0), max = Number(rangeArr[1] ?? 100);
                    const step = Number(cfg.Increment ?? 1), suffix = cfg.Suffix || '', flag = cfg.Flag;
                    const startVal = flag && appState.flags[flag] !== undefined ? Number(appState.flags[flag]) : Number(cfg.CurrentValue ?? min);
                    const wrap = document.createElement('div'); wrap.className = 'rf-element rf-slider-row';
                    wrap.innerHTML = `<div class="rf-slider-top"><span class="rf-sl-name"></span><span class="rf-sl-val"></span></div><input type="range" class="rf-range" min="${min}" max="${max}" step="${step}" value="${startVal}">`;
                    wrap.querySelector('.rf-sl-name').textContent = cfg.Name || 'Slider';
                    const valEl = wrap.querySelector('.rf-sl-val'); const inputEl = wrap.querySelector('input[type="range"]');
                    valEl.textContent = `${startVal}${suffix}`;
                    inputEl.addEventListener('input', () => {
                        const v = Number(inputEl.value); valEl.textContent = `${v}${suffix}`;
                        if (flag) { appState.flags[flag] = v; safeSet('flags', appState.flags); }
                        if (typeof cfg.Callback === 'function') { try { cfg.Callback(v); } catch (e) {} }
                    });
                    return registerAnim(wrap);
                },
                CreateDropdown(cfg = {}) {
                    const opts = Array.isArray(cfg.Options) ? cfg.Options : [];
                    const flag = cfg.Flag;
                    const saved = flag && appState.flags[flag] !== undefined ? appState.flags[flag] : (cfg.CurrentOption || [opts[0] || '']);
                    let selectedList = Array.isArray(saved) ? saved.slice() : [saved];
                    const box = document.createElement('div'); box.className = 'rf-element rf-dropdown';
                    box.innerHTML = `<div class="rf-dropdown-header"><span class="rf-dd-title"></span><span class="rf-dropdown-badge"></span></div><div class="rf-dropdown-list"></div>`;
                    box.querySelector('.rf-dd-title').textContent = cfg.Name || 'Dropdown';
                    const badge = box.querySelector('.rf-dropdown-badge'); const listEl = box.querySelector('.rf-dropdown-list');
                    badge.textContent = selectedList.join(', ') || '-';
                    box.querySelector('.rf-dropdown-header').addEventListener('click', () => box.classList.toggle('rf-open'));
                    opts.forEach((opt) => {
                        const item = document.createElement('div');
                        item.className = 'rf-dropdown-opt' + (selectedList.includes(opt) ? ' rf-selected' : '');
                        item.innerHTML = `<span>${escapeHtml(opt)}</span><span>${selectedList.includes(opt) ? '✓' : ''}</span>`;
                        item.addEventListener('click', () => {
                            selectedList = [opt]; badge.textContent = opt;
                            Array.from(listEl.children).forEach((ch, i) => {
                                const active = opts[i] === opt;
                                ch.classList.toggle('rf-selected', active); ch.lastChild.textContent = active ? '✓' : '';
                            });
                            box.classList.remove('rf-open');
                            if (flag) { appState.flags[flag] = selectedList; safeSet('flags', appState.flags); }
                            if (typeof cfg.Callback === 'function') { try { cfg.Callback(selectedList); } catch (e) {} }
                        });
                        listEl.appendChild(item);
                    });
                    return registerAnim(box);
                },
                CreateInput(cfg = {}) {
                    const flag = cfg.Flag;
                    const initVal = flag && appState.flags[flag] !== undefined ? String(appState.flags[flag]) : '';
                    const wrap = document.createElement('div'); wrap.className = 'rf-element';
                    wrap.style.display = 'flex'; wrap.style.flexDirection = 'column'; wrap.style.gap = '5px';
                    const lbl = document.createElement('div'); lbl.style.fontWeight = '600'; lbl.style.fontSize = '12px'; lbl.textContent = cfg.Name || 'Input';
                    const inp = document.createElement('input'); inp.type = 'text'; inp.className = 'rf-inline-input';
                    inp.placeholder = cfg.PlaceholderText || ''; inp.value = initVal;
                    inp.addEventListener('change', () => {
                        if (flag) { appState.flags[flag] = inp.value; safeSet('flags', appState.flags); }
                        if (typeof cfg.Callback === 'function') { try { cfg.Callback(inp.value); } catch (e) {} }
                    });
                    wrap.appendChild(lbl); wrap.appendChild(inp);
                    return registerAnim(wrap);
                }
            };
        }

        winEl.querySelector('[data-act="close"]')?.addEventListener('click', () => setWindowOpen(false));
        winEl.querySelector('[data-act="min"]')?.addEventListener('click', () => { minimisedFlag = !minimisedFlag; winEl.classList.toggle('rf-minimised', minimisedFlag); });
        winEl.querySelector('[data-act="max"]')?.addEventListener('click', () => { maximizedFlag = !maximizedFlag; winEl.classList.toggle('rf-maximized', maximizedFlag); });
        winEl.querySelector('[data-act="theme"]')?.addEventListener('click', () => {
            const list = Object.keys(Themes);
            const next = list[(list.indexOf(currentThemeName) + 1) % list.length];
            applyTheme(next); showStatus(`Đổi theme: ${next}`);
        });

        (function makeDraggable() {
            const handle = winEl.querySelector('#aut-header');
            let sx = 0, sy = 0, ox = 0, oy = 0, drag = false;
            handle.addEventListener('mousedown', (e) => {
                if (e.target.closest('.rf-topbar-btn')) return;
                drag = true; sx = e.clientX; sy = e.clientY;
                const r = winEl.getBoundingClientRect(); ox = r.left; oy = r.top; e.preventDefault();
            });
            document.addEventListener('mousemove', (e) => { if (!drag) return; winEl.style.left = (ox + e.clientX - sx) + 'px'; winEl.style.top = (oy + e.clientY - sy) + 'px'; });
            document.addEventListener('mouseup', () => { if (drag) safeSet('win_pos', { left: winEl.offsetLeft, top: winEl.offsetTop }); drag = false; });
        })();

        (function makeResizable() {
            const handle = winEl.querySelector('#rf-resize-handle');
            if (!handle) return;
            let sx = 0, sy = 0, ow = 0, oh = 0, resize = false;
            handle.addEventListener('mousedown', (e) => {
                if (winEl.classList.contains('rf-size-locked') || winEl.classList.contains('rf-maximized')) return;
                resize = true; sx = e.clientX; sy = e.clientY; ow = winEl.offsetWidth; oh = winEl.offsetHeight; e.preventDefault(); e.stopPropagation();
            });
            document.addEventListener('mousemove', (e) => { if (!resize) return; winEl.style.width = Math.max(310, ow + e.clientX - sx) + 'px'; winEl.style.height = Math.max(240, oh + e.clientY - sy) + 'px'; });
            document.addEventListener('mouseup', () => { if (resize) { appState.winSize = { width: winEl.offsetWidth, height: winEl.offsetHeight }; safeSet('winSize', appState.winSize); } resize = false; });
        })();

        /* ============ TABS ============ */
        const Main = createTab('Main');
        const LinksTab = createTab('Links');
        const QueueTab = createTab('Queue');
        const Tools = createTab('Tools');
        const Settings = createTab('Settings');
        const ImageTab = createTab('🖼️ Image');
        const About = createTab('About');

        /* === MAIN === */
        Main.CreateSection('Trạng thái');
        Main.CreateParagraph({ Title: `🎬 MP4 Catcher + 🛡️ Image Hider v${VERSION}`, Content: 'Đã tích hợp 15+ tính năng MP4 + Safe Image Hider:\n• Site filter (block Google, FB...)\n• Quality groups (480p/720p/1080p)\n• Queue + progress + retry\n• History per domain\n• Filter + Search + Multi-select\n• Ẩn ảnh + video thành màu đen\n• Smart trap detector 3 lớp\n• 3 chế độ xử lý trap: hide/black/remove\n• Image whitelist theo domain\n• Keyboard shortcuts + Export/Import' });

        Main.CreateSection('🛡️ Ẩn ảnh & Video nhanh');
        Main.CreateButton({
            Name: '🔄 Bật / Tắt ẩn ảnh + video',
            ClassName: 'rf-btn-accent',
            Callback: () => toggleImageEnabled()
        });
        Main.CreateButton({
            Name: '🔍 Quét trap ảnh thủ công',
            ClassName: 'rf-btn-orange',
            Callback: () => { const n = manualTrapScan(); showStatus(`Đã quét trap: +${n} bị chặn`); }
        });
        Main.CreateButton({
            Name: '👁️ Hiện ảnh + video (tắt tạm thời)',
            Callback: () => {
                if (appState.imageEnabled) toggleImageEnabled();
                showStatus('Đã tắt — reload lại nếu cần');
            }
        });

        Main.CreateSection('🎬 MP4 Controls');
        Main.CreateButton({
            Name: '🔔 Bật/Tắt thông báo nổi',
            ClassName: 'rf-btn-violet',
            Callback: () => { appState.showToast = !appState.showToast; safeSet('showToast', appState.showToast); showStatus(`Thông báo nổi: ${appState.showToast ? 'BẬT' : 'TẮT'}`); }
        });
        Main.CreateButton({
            Name: '🔍 Quét HTML trang',
            ClassName: 'rf-btn-orange',
            Callback: () => { const count = scanPageHTML('manual-scan'); showStatus(`Quét HTML xong — thêm ${count} link`); }
        });
        Main.CreateButton({
            Name: '🔍 Quét <video>/<source>',
            Callback: () => {
                let count = 0;
                document.querySelectorAll('video, source').forEach(el => { if (el.src && addMp4Link(el.src, 'manual-video')) count++; if (el.currentSrc && addMp4Link(el.currentSrc, 'manual-video-current')) count++; });
                showStatus(`Quét video xong — thêm ${count} link`);
            }
        });
        Main.CreateButton({
            Name: '⬇️ Tải tất cả',
            ClassName: 'rf-btn-accent',
            Callback: () => {
                if (mp4State.links.length === 0) { showStatus('Chưa có link', true); return; }
                mp4State.links.forEach(x => downloadMp4(x.url, x.name));
                playDoneSound();
                showStatus(`Đã đẩy ${mp4State.links.length} link vào queue`);
            }
        });
        Main.CreateButton({
            Name: '🧹 Xóa danh sách',
            Callback: () => { mp4State.links = []; mp4State.seenUrls.clear(); selectedUrls.clear(); refreshMp4UI(); showStatus('Đã xóa'); }
        });

        Main.CreateSection('📊 Thống kê');
        const statsBox = document.createElement('div');
        statsBox.className = 'rf-anim-item rf-paragraph-box';
        statsBox.id = 'si-stats-box';
        document.getElementById('rf-page-main')?.appendChild(statsBox);

        /* === LINKS TAB === */
        LinksTab.CreateSection('Danh sách link (gom theo chất lượng)');
        const filterBar = document.createElement('div');
        filterBar.className = 'rf-anim-item';
        filterBar.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-bottom:4px;';
        filterBar.innerHTML = `
            <input type="text" id="vm-filter-query" class="rf-inline-input" placeholder="🔍 Tìm theo tên, URL, source..." style="font-size:11px;">
            <div style="display:flex;gap:4px;">
                <select id="vm-filter-quality" class="rf-inline-input" style="flex:1;font-size:11px;">
                    <option value="all">Tất cả chất lượng</option>
                    <option value="480p">480p</option>
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                    <option value="4K">4K</option>
                    <option value="Unknown">Unknown</option>
                </select>
                <select id="vm-filter-source" class="rf-inline-input" style="flex:1;font-size:11px;">
                    <option value="all">Tất cả nguồn</option>
                    <option value="fetch">fetch</option>
                    <option value="xhr">xhr</option>
                    <option value="dom">dom</option>
                    <option value="media">media</option>
                    <option value="conf">conf</option>
                    <option value="blob">blob</option>
                </select>
            </div>
        `;
        document.getElementById('rf-page-links')?.appendChild(filterBar);
        filterBar.querySelector('#vm-filter-query')?.addEventListener('input', (e) => { filterState.query = e.target.value; refreshMp4UI(); });
        filterBar.querySelector('#vm-filter-quality')?.addEventListener('change', (e) => { filterState.quality = e.target.value; refreshMp4UI(); });
        filterBar.querySelector('#vm-filter-source')?.addEventListener('change', (e) => { filterState.source = e.target.value; refreshMp4UI(); });

        const listWrap = document.createElement('div');
        listWrap.id = 'mp4-list-wrap';
        listWrap.className = 'rf-anim-item';
        listWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
        document.getElementById('rf-page-links')?.appendChild(listWrap);

        refreshMp4UI = () => {
            const wrap = document.getElementById('mp4-list-wrap');
            if (!wrap) return;
            const filtered = filterLinks();
            const useFilter = filterState.query || filterState.quality !== 'all' || filterState.source !== 'all';
            if (filtered.length === 0) {
                wrap.innerHTML = `<div class="rf-paragraph-box" style="text-align:center;color:#666;">${useFilter ? 'Không có link khớp bộ lọc' : 'Chưa bắt được link nào'}</div>`;
            } else {
                const groups = getQualityGroups(filtered);
                wrap.innerHTML = groups.map((g, gi) => {
                    const variantHtml = g.variants.map((v, vi) => {
                        const idx = mp4State.links.findIndex(x => x.url === v.url);
                        const isHls = v.type === 'hls';
                        const icon = isHls ? '🎞️' : (v.quality === 'Unknown' ? '🎬' : '🎥');
                        const isBest = vi === 0 && g.variants.length > 1;
                        const isSelected = selectedUrls.has(v.url);
                        return `
                            <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;background:var(--rf-secondary-bg);border-radius:5px;border:1px solid ${isSelected ? 'var(--rf-accent)' : 'var(--rf-secondary-stroke)'};margin-top:3px;">
                                <label style="display:flex;align-items:center;gap:5px;cursor:pointer;flex:1;">
                                    <input type="checkbox" class="vm-select-cb" data-mp4-url="${escapeHtml(v.url)}" ${isSelected ? 'checked' : ''} style="cursor:pointer;">
                                    <span style="font-size:11px;color:${isBest ? '#fbbf24' : '#94a3b8'};font-weight:${isBest ? '700' : '400'};">${icon} ${v.quality}${isBest ? ' ★' : ''}</span>
                                </label>
                                <button class="rf-dropdown-badge" data-mp4-idx="${idx}" style="cursor:pointer;">⬇ Tải</button>
                            </div>
                        `;
                    }).join('');
                    return `
                        <div class="rf-element" style="display:flex;flex-direction:column;gap:4px;padding:8px;">
                            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:4px;">
                                <div style="font-weight:700;color:#7dd3fc;font-size:11px;word-break:break-all;flex:1;">${escapeHtml(g.title)}</div>
                                <span style="color:#666;font-size:10px;flex-shrink:0;">${g.variants.length} bản</span>
                            </div>
                            <div style="color:#888;font-size:10px;word-break:break-all;max-height:32px;overflow:hidden;">${escapeHtml(g.best.url)}</div>
                            <div style="color:#666;font-size:10px;">⏱ ${g.best.time} • ${escapeHtml(g.best.source || '')}</div>
                            ${g.variants.length > 1 ? `<div style="margin-top:4px;padding-top:4px;border-top:1px dashed var(--rf-element-stroke);"><div style="font-size:10px;color:#94a3b8;font-weight:600;margin-bottom:2px;">📊 Chọn chất lượng:</div>${variantHtml}</div>` : `<div style="margin-top:4px;">${variantHtml}</div>`}
                            ${g.variants.length > 1 ? `<button class="rf-dropdown-badge" data-dl-all-group="${gi}" style="cursor:pointer;margin-top:4px;background:var(--rf-accent);color:#06101c;border:none;padding:5px 10px;font-weight:700;">⬇ Tải tất cả ${g.variants.length} bản</button>` : ''}
                        </div>
                    `;
                }).join('');
                wrap.querySelectorAll('button[data-mp4-idx]').forEach(btn => {
                    btn.addEventListener('click', () => { const it = mp4State.links[+btn.dataset.mp4Idx]; if (it) downloadMp4(it.url, it.name); });
                });
                wrap.querySelectorAll('button[data-dl-all-group]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const g = getQualityGroups(filtered)[+btn.dataset.dlAllGroup];
                        if (g) { g.variants.forEach(v => downloadMp4(v.url, v.name)); playDoneSound(); showStatus(`Đã gửi ${g.variants.length} bản`); }
                    });
                });
                wrap.querySelectorAll('.vm-select-cb').forEach(cb => { cb.addEventListener('change', () => toggleSelect(cb.dataset.mp4Url)); });
            }
            const cnt = document.getElementById('vm-count');
            if (cnt) cnt.textContent = `${mp4State.links.length} link • ${getQualityGroups().length} nhóm • ${appState.imageStats.trapsBlocked} trap`;
        };

        /* === QUEUE TAB === */
        QueueTab.CreateSection('Download Queue');
        QueueTab.CreateButton({ Name: '🧹 Dọn queue đã xong', Callback: () => { clearQueue(); showStatus('Đã dọn queue'); } });
        const queueWrap = document.createElement('div');
        queueWrap.id = 'vm-queue-wrap';
        queueWrap.className = 'rf-anim-item';
        queueWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
        document.getElementById('rf-page-queue')?.appendChild(queueWrap);

        _refreshQueueUI = () => {
            const wrap = document.getElementById('vm-queue-wrap');
            if (!wrap) return;
            const stats = getQueueStats();
            const statBox = `<div class="rf-paragraph-box" style="text-align:center;font-size:11px;">✅ ${stats.done} • ⬇️ ${stats.downloading} • ⏳ ${stats.pending} • ❌ ${stats.error}</div>`;
            if (dlQueue.items.length === 0) { wrap.innerHTML = statBox + '<div class="rf-paragraph-box" style="text-align:center;color:#666;">Queue trống</div>'; return; }
            wrap.innerHTML = statBox + dlQueue.items.map(it => {
                const color = it.status === 'done' ? '#34d399' : it.status === 'error' ? '#fb7185' : it.status === 'downloading' ? '#00d4ff' : '#94a3b8';
                const icon = it.status === 'done' ? '✅' : it.status === 'error' ? '❌' : it.status === 'downloading' ? '⬇️' : '⏳';
                const progressBar = it.status === 'downloading' ? `<div style="height:3px;background:rgba(0,212,255,0.2);border-radius:2px;overflow:hidden;margin-top:4px;"><div style="height:100%;width:${it.progress}%;background:#00d4ff;transition:width 0.2s;"></div></div>` : '';
                const retryBtn = it.status === 'error' ? `<button class="rf-dropdown-badge" data-queue-retry="${it.id}" style="cursor:pointer;">🔄 Retry</button>` : '';
                return `<div class="rf-element" style="padding:6px 8px;font-size:11px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;"><span style="color:${color};font-weight:600;">${icon} ${escapeHtml(it.name)}</span>${retryBtn}</div>
                    <div style="color:#666;font-size:10px;margin-top:2px;">${it.status}${it.error ? ' — ' + it.error : ''}${it.status === 'downloading' ? ' — ' + it.progress + '%' : ''}</div>
                    ${progressBar}
                </div>`;
            }).join('');
            wrap.querySelectorAll('button[data-queue-retry]').forEach(btn => { btn.addEventListener('click', () => retryQueueItem(+btn.dataset.queueRetry)); });
        };

        /* === TOOLS TAB === */
        Tools.CreateSection('Clipboard');
        Tools.CreateButton({
            Name: '📋 Copy tất cả URL',
            Callback: async () => {
                if (mp4State.links.length === 0) { showStatus('Chưa có link', true); return; }
                try { await navigator.clipboard.writeText(mp4State.links.map(x => x.url).join('\n')); showStatus(`Đã copy ${mp4State.links.length} URL`); }
                catch (e) { showStatus('Copy fail', true); }
            }
        });
        Tools.CreateButton({
            Name: '📥 Tải link từ clipboard',
            Callback: async () => {
                try { const text = await navigator.clipboard.readText(); const count = scanTextForMp4(text, 'clipboard'); showStatus(`Đã thêm ${count} link`); }
                catch (e) { showStatus('Không đọc được clipboard', true); }
            }
        });
        Tools.CreateButton({ Name: '🔊 Test âm thanh', Callback: () => { playDoneSound(); showStatus('Đã phát âm thanh'); } });

        Tools.CreateSection('Batch (multi-select)');
        Tools.CreateButton({ Name: '☑️ Chọn tất cả (đang hiển thị)', Callback: () => { selectAll(); showStatus(`Đã chọn ${selectedUrls.size} link`); } });
        Tools.CreateButton({
            Name: '⬇️ Tải mục đã chọn', ClassName: 'rf-btn-accent',
            Callback: () => {
                if (selectedUrls.size === 0) { showStatus('Chưa chọn link nào', true); return; }
                const links = mp4State.links.filter(x => selectedUrls.has(x.url));
                links.forEach(x => downloadMp4(x.url, x.name));
                showStatus(`Đang tải ${links.length} link đã chọn`);
            }
        });
        Tools.CreateButton({
            Name: '📋 Copy URL đã chọn',
            Callback: async () => {
                if (selectedUrls.size === 0) { showStatus('Chưa chọn link nào', true); return; }
                try { await navigator.clipboard.writeText(Array.from(selectedUrls).join('\n')); showStatus(`Đã copy ${selectedUrls.size} URL`); }
                catch (e) { showStatus('Copy fail', true); }
            }
        });
        Tools.CreateButton({ Name: '✖️ Bỏ chọn tất cả', Callback: () => { clearSelection(); showStatus('Đã bỏ chọn'); } });

        /* === SETTINGS TAB === */
        Settings.CreateSection('Cấu hình bắt MP4');
        Settings.CreateToggle({ Name: '🚀 Tự động tải khi bắt được', CurrentValue: appState.autoDownload, Flag: 'autoDownload', Callback: (v) => { appState.autoDownload = v; safeSet('autoDownload', v); } });
        Settings.CreateToggle({ Name: '🔐 Chỉ bắt link có token', CurrentValue: appState.requireToken, Flag: 'requireToken', Callback: (v) => { appState.requireToken = v; safeSet('requireToken', v); } });
        Settings.CreateToggle({ Name: '🔔 Hiện thông báo nổi khi quét', CurrentValue: appState.showToast, Flag: 'showToast', Callback: (v) => { appState.showToast = v; safeSet('showToast', v); } });
        Settings.CreateToggle({ Name: '📊 Gom link theo chất lượng', CurrentValue: appState.groupByQuality, Flag: 'groupByQuality', Callback: (v) => { appState.groupByQuality = v; safeSet('groupByQuality', v); refreshMp4UI(); } });
        Settings.CreateToggle({ Name: '📦 Dùng download queue', CurrentValue: appState.useDownloadQueue, Flag: 'useDownloadQueue', Callback: (v) => { appState.useDownloadQueue = v; safeSet('useDownloadQueue', v); } });
        Settings.CreateToggle({ Name: '🔇 Silent mode', CurrentValue: appState.silent, Flag: 'silent', Callback: (v) => { appState.silent = v; safeSet('silent', v); } });
        Settings.CreateToggle({ Name: '🔔 Âm thanh khi tải xong', CurrentValue: appState.soundOnDone, Flag: 'soundOnDone', Callback: (v) => { appState.soundOnDone = v; safeSet('soundOnDone', v); } });

        Settings.CreateSection('🌐 Site Filter');
        Settings.CreateToggle({ Name: '🚫 Bật blacklist mặc định', CurrentValue: safeGet('useDefaultBlacklist', true), Flag: 'useDefaultBlacklist', Callback: (v) => { safeSet('useDefaultBlacklist', v); showStatus(`Blacklist: ${v ? 'BẬT' : 'TẮT'} — reload trang`); } });
        Settings.CreateToggle({ Name: '🕵️ Auto-detect: chỉ bật khi có video', CurrentValue: safeGet('autoDetectMode', true), Flag: 'autoDetectMode', Callback: (v) => { safeSet('autoDetectMode', v); showStatus(`Auto-detect: ${v ? 'BẬT' : 'TẮT'} — reload trang`); } });
        Settings.CreateInput({
            Name: '✅ Whitelist (domain, cách bởi dấu phẩy)', PlaceholderText: 'xnhau.nz, video.example.com', Flag: 'siteWhitelistText',
            Callback: (v) => { const list = v.split(',').map(s => s.trim().toLowerCase()).filter(Boolean); safeSet('siteWhitelist', list); showStatus(`Đã lưu ${list.length} whitelist`); }
        });
        Settings.CreateInput({
            Name: '❌ Blacklist thêm (domain, cách bởi dấu phẩy)', PlaceholderText: 'site-can-ban.com', Flag: 'siteBlacklistText',
            Callback: (v) => { const list = v.split(',').map(s => s.trim().toLowerCase()).filter(Boolean); safeSet('siteBlacklist', list); showStatus(`Đã lưu ${list.length} blacklist`); }
        });

        Settings.CreateSection('🆕 Web đen Mode');
        Settings.CreateToggle({ Name: '🎥 Hook video.src setter', CurrentValue: appState.mediaHookEnabled, Flag: 'mediaHookEnabled', Callback: (v) => { appState.mediaHookEnabled = v; safeSet('mediaHookEnabled', v); } });
        Settings.CreateToggle({ Name: '🫧 Hook URL.createObjectURL (blob)', CurrentValue: appState.blobHookEnabled, Flag: 'blobHookEnabled', Callback: (v) => { appState.blobHookEnabled = v; safeSet('blobHookEnabled', v); } });
        Settings.CreateToggle({ Name: '🎞️ HLS Downloader', CurrentValue: appState.hlsEnabled, Flag: 'hlsEnabled', Callback: (v) => { appState.hlsEnabled = v; safeSet('hlsEnabled', v); } });
        Settings.CreateToggle({ Name: '🔓 Decode Base64/Hex URL', CurrentValue: appState.decodeObfuscated, Flag: 'decodeObfuscated', Callback: (v) => { appState.decodeObfuscated = v; safeSet('decodeObfuscated', v); } });
        Settings.CreateToggle({ Name: '📨 Gửi Referer + Origin', CurrentValue: appState.sendReferer, Flag: 'sendReferer', Callback: (v) => { appState.sendReferer = v; safeSet('sendReferer', v); } });

        Settings.CreateSection('HTML Scanner');
        Settings.CreateToggle({ Name: '🌐 Bật quét HTML định kỳ', CurrentValue: appState.htmlScanEnabled, Flag: 'htmlScanEnabled', Callback: (v) => { appState.htmlScanEnabled = v; safeSet('htmlScanEnabled', v); } });
        Settings.CreateToggle({ Name: '📡 Quét response body', CurrentValue: appState.responseScanEnabled, Flag: 'responseScanEnabled', Callback: (v) => { appState.responseScanEnabled = v; safeSet('responseScanEnabled', v); } });
        Settings.CreateToggle({ Name: '🔄 Auto-retry scan (8 lần)', CurrentValue: appState.autoRetryScan, Flag: 'autoRetryScan', Callback: (v) => { appState.autoRetryScan = v; safeSet('autoRetryScan', v); } });
        Settings.CreateSlider({ Name: '⏱ Chu kỳ quét HTML', Range: [1000, 15000], Increment: 500, Suffix: 'ms', CurrentValue: appState.htmlScanInterval, Flag: 'htmlScanInterval', Callback: (v) => { appState.htmlScanInterval = v; safeSet('htmlScanInterval', v); } });

        Settings.CreateSection('Queue & Cleanup');
        Settings.CreateSlider({ Name: '🐢 Throttle giữa các download', Range: [0, 3000], Increment: 100, Suffix: 'ms', CurrentValue: appState.throttleMs, Flag: 'throttleMs', Callback: (v) => { appState.throttleMs = v; dlQueue.throttleMs = v; safeSet('throttleMs', v); } });
        Settings.CreateSlider({ Name: '🔁 Số lần retry', Range: [0, 5], Increment: 1, Suffix: ' lần', CurrentValue: appState.maxRetries, Flag: 'maxRetries', Callback: (v) => { appState.maxRetries = v; dlQueue.maxRetries = v; safeSet('maxRetries', v); } });
        Settings.CreateSlider({ Name: '🧹 Max link giữ lại', Range: [20, 500], Increment: 10, Suffix: ' link', CurrentValue: appState.maxLinks, Flag: 'maxLinks', Callback: (v) => { appState.maxLinks = v; autoCleanup.maxLinks = v; safeSet('maxLinks', v); } });
        Settings.CreateToggle({ Name: '🗑️ Tự động dọn link cũ', CurrentValue: appState.autoCleanup, Flag: 'autoCleanup', Callback: (v) => { appState.autoCleanup = v; autoCleanup.enabled = v; safeSet('autoCleanup', v); } });

        Settings.CreateSection('Notifications & UX');
        Settings.CreateToggle({
            Name: '🔔 Browser notification khi tải xong', CurrentValue: appState.browserNotif, Flag: 'browserNotif',
            Callback: (v) => {
                appState.browserNotif = v; safeSet('browserNotif', v);
                if (v && 'Notification' in win && Notification.permission !== 'granted') {
                    Notification.requestPermission().then(p => showStatus(p === 'granted' ? 'Đã bật browser notification' : 'Chưa được cấp quyền', p !== 'granted'));
                }
            }
        });
        Settings.CreateToggle({ Name: '⌨️ Keyboard shortcuts', CurrentValue: appState.keyboardShortcuts, Flag: 'keyboardShortcuts', Callback: (v) => { appState.keyboardShortcuts = v; safeSet('keyboardShortcuts', v); showStatus('Reload trang để áp dụng'); } });
        Settings.CreateToggle({ Name: '🔘 Compact bubble (thu nhỏ bong bóng)', CurrentValue: appState.compactMode, Flag: 'compactMode', Callback: (v) => { appState.compactMode = v; safeSet('compactMode', v); applyCompactBubble(); } });

        Settings.CreateSection('Giao diện');
        Settings.CreateSlider({ Name: '📐 Kích thước bong bóng', Range: [10, 64], Increment: 1, Suffix: 'px', CurrentValue: appState.bubbleSize, Flag: 'bubbleSize', Callback: (v) => { appState.bubbleSize = v; safeSet('bubbleSize', v); document.documentElement.style.setProperty('--rf-bubble-size', v + 'px'); } });
        Settings.CreateSlider({ Name: '🎨 Độ trong suốt', Range: [0, 80], Increment: 1, Suffix: '%', CurrentValue: appState.transparencyPct, Flag: 'transparencyPct', Callback: (v) => { appState.transparencyPct = v; safeSet('transparencyPct', v); document.documentElement.style.setProperty('--rf-opacity', String(computeOpacity(v))); } });
        Settings.CreateDropdown({ Name: '🎭 Theme', Options: Object.keys(Themes), CurrentOption: [appState.theme], Flag: 'theme', Callback: (sel) => applyTheme(sel[0]) });

        /* === IMAGE TAB === */
        ImageTab.CreateSection('🛡️ Ẩn ảnh + video');
        ImageTab.CreateParagraph({
            Title: 'Safe Image Hider v' + VERSION,
            Content: 'Chức năng:\n• Ẩn toàn bộ ảnh + video thành màu đen\n• Phát hiện ảnh ẩn toàn màn hình (anti-debug trap)\n• Chặn overlay trap z-index cực cao\n• Whitelist domain để tắt hoàn toàn\n• Safe mode: không phá lightbox/player thật'
        });

        ImageTab.CreateSection('Điều khiển nhanh');
        ImageTab.CreateToggle({
            Name: '🛡️ Bật bảo vệ ảnh + video',
            CurrentValue: appState.imageEnabled,
            Flag: 'imageEnabled',
            Callback: (v) => { appState.imageEnabled = v; applyImageHiderAll(); }
        });
        ImageTab.CreateButton({
            Name: '🔍 Quét trap thủ công',
            ClassName: 'rf-btn-orange',
            Callback: () => { const n = manualTrapScan(); showStatus(`Đã quét: ${n} trap mới bị chặn`); }
        });
        ImageTab.CreateButton({
            Name: '👁️ Hiện ảnh (tắt tạm thời)',
            Callback: () => {
                if (appState.imageEnabled) toggleImageEnabled();
                showStatus('Đã tắt — reload lại nếu cần');
            }
        });

        ImageTab.CreateSection('Cấu hình ẩn ảnh');
        ImageTab.CreateToggle({
            Name: '🖼️ 🎬 Ẩn toàn bộ ảnh & video',
            CurrentValue: appState.hideImages,
            Flag: 'hideImages',
            Callback: (v) => { appState.hideImages = v; applyImageHiderAll(); }
        });
        ImageTab.CreateToggle({
            Name: '🚫 Chặn trap ảnh fullscreen',
            CurrentValue: appState.blockTraps,
            Flag: 'blockTraps',
            Callback: (v) => { appState.blockTraps = v; applyImageHiderAll(); }
        });
        ImageTab.CreateDropdown({
            Name: '⚙️ Hành động khi phát hiện trap',
            Options: ['hide', 'black', 'remove'],
            CurrentOption: [appState.trapAction],
            Flag: 'trapAction',
            Callback: (sel) => { appState.trapAction = sel[0]; persistImage(); showStatus('Hành động: ' + sel[0]); }
        });
        ImageTab.CreateSlider({
            Name: '📐 Ngưỡng z-index nghi ngờ',
            Range: [1000, 2147483647], Increment: 1000, Suffix: '',
            CurrentValue: appState.zThreshold, Flag: 'zThreshold',
            Callback: (v) => { appState.zThreshold = v; persistImage(); }
        });
        ImageTab.CreateSlider({
            Name: '⏱ Chu kỳ quét trap backup',
            Range: [2000, 30000], Increment: 1000, Suffix: 'ms',
            CurrentValue: appState.trapScanInterval, Flag: 'trapScanInterval',
            Callback: (v) => { appState.trapScanInterval = v; persistImage(); startTrapBackupScan(); }
        });

        ImageTab.CreateSection('Whitelist cho ảnh');
        ImageTab.CreateParagraph({
            Title: '🌐 Image Whitelist',
            Content: 'Domain trong danh sách này sẽ KHÔNG bị ẩn ảnh/video và KHÔNG chặn trap ảnh.\nDùng cho site bạn tin tưởng (trang xem ảnh hợp pháp, video player).'
        });
        ImageTab.CreateButton({
            Name: '➕ Thêm trang hiện tại vào image whitelist',
            ClassName: 'rf-btn-accent',
            Callback: () => {
                const host = getHostname();
                if (!host) { showStatus('Không xác định được host', true); return; }
                if (appState.imageWhitelist.includes(host)) { showStatus('Đã có trong whitelist: ' + host, true); return; }
                appState.imageWhitelist.push(host);
                persistImage(); applyImageHiderAll();
                refreshImageWhitelistUI();
                showStatus('✅ Đã whitelist: ' + host);
            }
        });
        const imgWlWrap = document.createElement('div');
        imgWlWrap.id = 'si-wl-wrap';
        imgWlWrap.className = 'rf-anim-item';
        imgWlWrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
        document.getElementById('rf-page-image')?.appendChild(imgWlWrap);

        function refreshImageWhitelistUI() {
            const w = document.getElementById('si-wl-wrap');
            if (!w) return;
            const host = getHostname();
            const currentTag = isImageWhitelisted()
                ? `<div class="rf-paragraph-box" style="color:#34d399;font-size:11px;">✅ Trang hiện tại (${escapeHtml(host)}) đang trong image whitelist</div>`
                : `<div class="rf-paragraph-box" style="color:#94a3b8;font-size:11px;">⏳ Trang hiện tại (${escapeHtml(host)}) KHÔNG trong image whitelist — đang bảo vệ</div>`;
            const list = appState.imageWhitelist.length === 0
                ? '<div class="rf-paragraph-box" style="text-align:center;color:#666;font-size:11px;">Chưa có domain nào</div>'
                : appState.imageWhitelist.map(d => `<div class="rf-element" style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;font-size:11px;"><span>${escapeHtml(d)}</span><button class="rf-dropdown-badge" data-img-wl-remove="${escapeHtml(d)}" style="cursor:pointer;">🗑️ Xóa</button></div>`).join('');
            w.innerHTML = currentTag + list;
            w.querySelectorAll('button[data-img-wl-remove]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const d = btn.dataset.imgWlRemove;
                    appState.imageWhitelist = appState.imageWhitelist.filter(x => x !== d);
                    persistImage(); applyImageHiderAll(); refreshImageWhitelistUI();
                    showStatus('Đã xóa: ' + d);
                });
            });
        }

        ImageTab.CreateSection('Thống kê');
        const imgStatsBox = document.createElement('div');
        imgStatsBox.className = 'rf-anim-item rf-paragraph-box';
        imgStatsBox.id = 'si-img-stats';
        document.getElementById('rf-page-image')?.appendChild(imgStatsBox);

        /* === ABOUT TAB === */
        About.CreateSection('Thông tin');
        About.CreateParagraph({ Title: `VM Tool v${VERSION}`, Content: 'COMBO — MP4 Catcher + Safe Image Hider\nUI: Rayfield\n\n🎬 MP4 Catcher:\n• Site blacklist (Google/FB/YouTube...)\n• Auto-detect video page\n• Whitelist/Blacklist custom\n• Download queue + progress + retry\n• History per domain\n• Search + Filter quality/source\n• Multi-select + Batch\n• Export/Import JSON\n\n🛡️ Safe Image Hider:\n• Ẩn ảnh + video thành màu đen (CSS filter)\n• Smart trap detector 3 lớp (fullscreen + image + z-index/hidden)\n• 3 chế độ xử lý trap: hide/black/remove\n• Observer + backup scan định kỳ\n• Image whitelist theo domain\n• Safe mode: không phá lightbox/player thật\n\n⌨️ Shortcuts: Ctrl+Shift+M/B/I/T/D/C/X/1/2/3/H' });

        About.CreateSection('Backup & Restore');
        About.CreateButton({ Name: '📤 Xuất file backup', ClassName: 'rf-btn-teal', Callback: () => exportAllData() });
        const importWrap = document.createElement('div');
        importWrap.className = 'rf-anim-item';
        importWrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;';
        importWrap.innerHTML = `<input type="file" id="vm-import-file" accept=".json" style="font-size:11px;width:100%;"><button type="button" id="vm-import-btn" class="rf-element rf-button rf-btn-sky">📥 Import từ file JSON</button>`;
        document.getElementById('rf-page-about')?.appendChild(importWrap);
        importWrap.querySelector('#vm-import-btn')?.addEventListener('click', () => {
            const f = importWrap.querySelector('#vm-import-file')?.files?.[0];
            if (!f) { showStatus('Chưa chọn file', true); return; }
            const reader = new FileReader();
            reader.onload = (e) => importAllData(e.target.result);
            reader.onerror = () => showStatus('Đọc file lỗi', true);
            reader.readAsText(f);
        });

        About.CreateButton({
            Name: '🩺 Health Check',
            Callback: () => {
                const report = {
                    'Version': VERSION,
                    'Links caught': mp4State.links.length,
                    'Quality groups': getQualityGroups().length,
                    'Queue size': dlQueue.items.length,
                    'History entries': historyState.items.length,
                    'Show toast': appState.showToast,
                    'Auto-download': appState.autoDownload,
                    'Require token': appState.requireToken,
                    'Media Hook': appState.mediaHookEnabled,
                    'Blob Hook': appState.blobHookEnabled,
                    'HLS': appState.hlsEnabled,
                    'Decode': appState.decodeObfuscated,
                    'HTML Scan': appState.htmlScanEnabled,
                    'Response Scan': appState.responseScanEnabled,
                    'Image hider enabled': appState.imageEnabled,
                    'Hide images': appState.hideImages,
                    'Block traps': appState.blockTraps,
                    'Trap action': appState.trapAction,
                    'zThreshold': appState.zThreshold,
                    'Trap observer': !!trapObserver,
                    'Trap backup scan': !!trapBackupTimer,
                    'Traps blocked': appState.imageStats.trapsBlocked,
                    'Image whitelist count': appState.imageWhitelist.length
                };
                notify({ Title: '🩺 Health Check', Content: Object.entries(report).map(([k, v]) => `• ${k}: ${v}`).join('\n'), Duration: 10, _force: true });
            }
        });

        /* === STATUS REFRESH === */
        refreshStatusUI = () => {
            const cnt = document.getElementById('vm-count');
            if (cnt) cnt.textContent = `${mp4State.links.length} link • ${appState.imageStats.trapsBlocked} trap`;
            const sb = document.getElementById('si-stats-box');
            if (sb) {
                sb.innerHTML = `<div class="rf-paragraph-title">📊 Thống kê tổng hợp</div><div style="font-size:12px;line-height:1.6;">
                    <b style="color:#7dd3fc;">🎬 MP4 Catcher:</b><br>
                    • Link đã bắt: <b>${mp4State.links.length}</b><br>
                    • Nhóm chất lượng: <b>${getQualityGroups().length}</b><br>
                    • Queue: <b>${dlQueue.items.length}</b><br>
                    • History: <b>${historyState.items.length}</b><br>
                    <b style="color:#34d399;">🛡️ Image Hider:</b><br>
                    • Bảo vệ: <b>${appState.imageEnabled ? '🟢 BẬT' : '🔴 TẮT'}</b><br>
                    • Ẩn ảnh + video: <b>${appState.hideImages ? '✅' : '❌'}</b><br>
                    • Chặn trap: <b>${appState.blockTraps ? '✅' : '❌'}</b> <span style="opacity:0.7;">(${appState.trapAction})</span><br>
                    • Trap đã chặn: <b>${appState.imageStats.trapsBlocked}</b><br>
                    • Image whitelist: <b>${appState.imageWhitelist.length}</b> domain<br>
                    • Hành động cuối: <b>${escapeHtml(appState.imageStats.lastAction || '(chưa)')}</b>
                </div>`;
            }
            const isb = document.getElementById('si-img-stats');
            if (isb) {
                isb.innerHTML = `<div class="rf-paragraph-title">📊 Image Hider Stats</div><div style="font-size:12px;line-height:1.6;">
                    • Bảo vệ: <b>${appState.imageEnabled ? '🟢 BẬT' : '🔴 TẮT'}</b><br>
                    • Ẩn ảnh + video: <b>${appState.hideImages ? '✅' : '❌'}</b><br>
                    • Chặn trap: <b>${appState.blockTraps ? '✅' : '❌'}</b> <span style="opacity:0.7;">(${appState.trapAction})</span><br>
                    • zThreshold: <b>${appState.zThreshold}</b><br>
                    • Chu kỳ quét: <b>${appState.trapScanInterval}ms</b><br>
                    • Observer: <b>${trapObserver ? '🟢 active' : '🔴 inactive'}</b><br>
                    • Backup scan: <b>${trapBackupTimer ? '🟢 active' : '🔴 inactive'}</b><br>
                    • Trap đã chặn: <b>${appState.imageStats.trapsBlocked}</b><br>
                    • Whitelist: <b>${appState.imageWhitelist.length}</b> domain<br>
                    • Hành động cuối: <b>${escapeHtml(appState.imageStats.lastAction || '(chưa)')}</b>
                </div>`;
            }
        };

        refreshImageWhitelistUI();

        setTimeout(() => {
            if (!allHidden) winEl.classList.add('rf-open');
            refreshMp4UI();
            refreshQueueUI();
            refreshStatusUI();
        }, 300);
    }

    /* ============================================================
     * 32. MENU COMMANDS
     * ============================================================ */
    if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('🔄 Toggle Image Hider', () => toggleImageEnabled());
        GM_registerMenuCommand('🔍 Quét trap ảnh', () => { const n = manualTrapScan(); showStatus(`Đã quét: +${n} trap`); });
        GM_registerMenuCommand('🌐 Whitelist ảnh trang này', () => {
            const host = getHostname();
            if (!host) { alert('Không xác định được host'); return; }
            if (!appState.imageWhitelist.includes(host)) {
                appState.imageWhitelist.push(host);
                persistImage(); applyImageHiderAll();
                alert('✅ Đã image whitelist: ' + host);
            } else alert('Đã có trong image whitelist: ' + host);
        });
        GM_registerMenuCommand('📋 Xem config', () => {
            alert(
                `VM Tool v${VERSION} (MP4 + Image Hider)\n\n` +
                `=== MP4 Catcher ===\n` +
                `links         : ${mp4State.links.length}\n` +
                `queue         : ${dlQueue.items.length}\n` +
                `history       : ${historyState.items.length}\n` +
                `\n=== Image Hider ===\n` +
                `imageEnabled  : ${appState.imageEnabled}\n` +
                `hideImages    : ${appState.hideImages}\n` +
                `blockTraps    : ${appState.blockTraps}\n` +
                `trapAction    : ${appState.trapAction}\n` +
                `zThreshold    : ${appState.zThreshold}\n` +
                `trapsBlocked  : ${appState.imageStats.trapsBlocked}\n` +
                `imageWl       : ${appState.imageWhitelist.join(', ') || '(trống)'}\n` +
                `host          : ${getHostname()}`
            );
        });
    }

    /* ============================================================
     * 33. EXPOSE API
     * ============================================================ */
    win._vmAPI = {
        // MP4 Catcher API
        addLink: addMp4Link,
        download: downloadMp4,
        downloadAll: () => mp4State.links.forEach(x => downloadMp4(x.url, x.name)),
        clear: () => { mp4State.links = []; mp4State.seenUrls.clear(); selectedUrls.clear(); refreshMp4UI(); },
        getLinks: () => mp4State.links.slice(),
        getGroups: getQualityGroups,
        getState: () => appState,
        setState: (k, v) => { appState[k] = v; safeSet(k, v); },
        scan: scanPageHTML,
        refreshUI: refreshMp4UI,
        notify: notify,
        showStatus: showStatus,
        exportData: exportAllData,
        importData: importAllData,
        // Image Hider API
        toggleImage: toggleImageEnabled,
        applyImage: applyImageHiderAll,
        scanTraps: manualTrapScan,
        classifyTrap: classifyTrap,
        neutralizeTrap: neutralizeTrap,
        getImageStats: () => ({ ...appState.imageStats }),
        isImageWhitelisted: isImageWhitelisted,
        version: VERSION
    };

    /* ============================================================
     * 34. INIT
     * ============================================================ */
    function bootAll() {
        // Image hider engine (runs in all frames)
        try {
            if (document.documentElement) {
                applyHideCSS();
                startTrapObserver();
                startTrapBackupScan();
            }
        } catch (e) { console.error('[VM] image engine boot fail:', e); }
        // UI (top frame only)
        if (isTopFrame && document.body) {
            createToolkitUI();
            refreshStatusUI();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootAll, { once: true });
    } else {
        // DOM already loaded but maybe no body yet — retry
        if (document.body) bootAll();
        else {
            const retry = setInterval(() => {
                if (document.body) { clearInterval(retry); bootAll(); }
            }, 100);
        }
    }

    // Apply image visuals immediately (best effort)
    try { applyVisualCustomization(); } catch (e) {}

    console.log(`[VM] v${VERSION} MP4 + ImageHider loaded — host=${getHostname()} imageEnabled=${appState.imageEnabled}`);

})();
