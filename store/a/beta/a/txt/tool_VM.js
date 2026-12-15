/* ============================================================
 * VM TOOL — MP4 Catcher (Rayfield UI) v1.4.0
 * Full edition: dynamic player + HLS + blob + obfuscated URL
 * + Quality selector + Toast toggle (default OFF)
 * Hosted on server, loaded by load_VM.js
 * ============================================================ */
(function () {
    'use strict';

    const win = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || globalThis.window;
    const SP = 'vmtool_mp4_';
    const _gmDownload = (typeof GM_download !== 'undefined') ? GM_download : undefined;
    const _gmRequest = (typeof GM_xmlhttpRequest !== 'undefined') ? GM_xmlhttpRequest : undefined;

    /* ============================================================
     * 0. LOAD GUARD
     * ============================================================ */
    if (win._vmToolLoaded) {
        console.log('[VM] Tool already loaded, skipping');
        return;
    }
    win._vmToolLoaded = true;

    /* ============================================================
     * 1. STORAGE
     * ============================================================ */
    function safeGetValue(k, fb) {
        try { if (typeof GM_getValue === 'function') { const v = GM_getValue(SP + k); if (v !== undefined && v !== null) return v; } } catch (e) {}
        try { const r = localStorage.getItem(SP + k); if (r !== null) return JSON.parse(r); } catch (e) {}
        return fb;
    }
    function safeSetValue(k, v) {
        try { if (typeof GM_setValue === 'function') GM_setValue(SP + k, v); } catch (e) {}
        try { localStorage.setItem(SP + k, JSON.stringify(v)); } catch (e) {}
    }

    const appState = {
        autoDownload: safeGetValue('autoDownload', false),
        requireToken: safeGetValue('requireToken', false),
        silent: safeGetValue('silent', false),
        soundOnDone: safeGetValue('soundOnDone', true),
        theme: safeGetValue('theme', 'Neon'),
        bubbleSize: safeGetValue('bubbleSize', 10),
        lockSize: safeGetValue('lockSize', false),
        transparencyPct: safeGetValue('transparencyPct', 4),
        colors: { bg: '#0a0e1a', topbar: '#111827', rail: '#152033', accent: '#00d4ff', ...(safeGetValue('colors', {}) || {}) },
        winSize: safeGetValue('winSize', { width: 510, height: 540 }),
        flags: safeGetValue('flags', {}) || {},
        htmlScanEnabled: safeGetValue('htmlScanEnabled', true),
        htmlScanInterval: safeGetValue('htmlScanInterval', 3000),
        responseScanEnabled: safeGetValue('responseScanEnabled', true),
        autoRetryScan: safeGetValue('autoRetryScan', true),
        mediaHookEnabled: safeGetValue('mediaHookEnabled', true),
        blobHookEnabled: safeGetValue('blobHookEnabled', true),
        hlsEnabled: safeGetValue('hlsEnabled', true),
        decodeObfuscated: safeGetValue('decodeObfuscated', true),
        sendReferer: safeGetValue('sendReferer', true),
        // 🆕 v1.4
        showToast: safeGetValue('showToast', false),
        groupByQuality: safeGetValue('groupByQuality', true)
    };

    /* ============================================================
     * 2. MP4 CATCHER CORE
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

    /* ============================================================
     * 🆕 v1.4 — PARSE CHẤT LƯỢNG
     * ============================================================ */
    function parseQualityFromUrl(url) {
        try {
            const u = new URL(url, win.location.href);
            const path = u.pathname.toLowerCase();
            const qs = u.search.toLowerCase();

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
        } catch (e) {
            return { label: 'Unknown', height: 0 };
        }
    }

    function getBaseKey(url) {
        try {
            const u = new URL(url, win.location.href);
            let base = u.origin + u.pathname;
            base = base.replace(/_\d{3,4}p(?=\.mp4)/i, '');
            base = base.replace(/\/(hd|sd|4k|fhd|uhd)\//i, '/');
            return base;
        } catch (e) {
            return url;
        }
    }

    function getQualityGroups() {
        const groups = new Map();
        for (const item of mp4State.links) {
            const key = getBaseKey(item.url);
            if (!groups.has(key)) {
                groups.set(key, { key, title: item.name, variants: [] });
            }
            const g = groups.get(key);
            g.variants.push({ ...item, quality: item.quality || parseQualityFromUrl(item.url).label, qualityHeight: item.qualityHeight || parseQualityFromUrl(item.url).height });
        }
        for (const g of groups.values()) {
            g.variants.sort((a, b) => (b.qualityHeight || 0) - (a.qualityHeight || 0));
            g.best = g.variants[0];
        }
        return Array.from(groups.values());
    }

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
            url: fullUrl,
            name: guessMp4Name(fullUrl),
            time: new Date().toLocaleTimeString(),
            source,
            type: isHls ? 'hls' : 'mp4',
            quality: quality.label,
            qualityHeight: quality.height
        };
        mp4State.links.push(item);
        refreshMp4UI();

        if (appState.showToast) {
            notify({
                Title: '🎬 Bắt ' + (isHls ? 'HLS' : 'MP4') + ' ' + quality.label,
                Content: `${item.name}\n[${source}]`,
                Duration: 2.5,
                _force: true
            });
        }

        if (appState.autoDownload) downloadMp4(item.url, item.name);
        return true;
    }

    /* ============================================================
     * 3. DOWNLOAD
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
                    } else {
                        notify({ Title: '❌ HTTP ' + res.status, Content: 'Thử fallback...', Duration: 3, _force: true });
                        fallbackDownload(url, name);
                    }
                },
                onerror: () => { notify({ Title: '❌ Lỗi mạng', Content: 'Thử fallback...', Duration: 3, _force: true }); fallbackDownload(url, name); },
                ontimeout: () => fallbackDownload(url, name)
            });
            return;
        }

        if (typeof _gmDownload === 'function') {
            try {
                _gmDownload({
                    url, name: name || guessMp4Name(url), saveAs: false,
                    headers: buildDownloadHeaders(),
                    onerror: (err) => {
                        const msg = err?.details || err?.error || 'download failed';
                        notify({ Title: '❌ Tải lỗi', Content: msg, Duration: 4, _force: true });
                        fallbackDownload(url, name);
                    }
                });
                return;
            } catch (e) { fallbackDownload(url, name); return; }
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
     * 4. HLS DOWNLOADER
     * ============================================================ */
    async function downloadHls(m3u8Url, baseName) {
        if (!_gmRequest) { fallbackDownload(m3u8Url, baseName); return; }
        notify({ Title: '🎞️ HLS Detected', Content: 'Đang phân tích playlist...', Duration: 3, _force: true });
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
            if (currentVariant) {
                notify({ Title: '🎞️ HLS Variant', Content: 'Chọn stream tốt nhất...', Duration: 2, _force: true });
                return downloadHls(currentVariant, baseName);
            }

            const segments = [];
            for (const line of lines) {
                const t = line.trim();
                if (t && !t.startsWith('#')) segments.push(new URL(t, m3u8Url).href);
            }
            if (segments.length === 0) {
                notify({ Title: '⚠️ HLS', Content: 'Không tìm thấy segment nào', Duration: 4, _force: true });
                return;
            }

            notify({ Title: '⬇️ HLS Download', Content: `${segments.length} segments...`, Duration: 3, _force: true });
            showStatus(`Đang tải HLS: 0/${segments.length}`);

            const buffers = [];
            for (let i = 0; i < segments.length; i++) {
                try {
                    const buf = await gmGetBuffer(segments[i], buildDownloadHeaders());
                    buffers.push(buf);
                    showStatus(`Đang tải HLS: ${i + 1}/${segments.length}`);
                } catch (e) { console.error('[HLS] Segment fail:', segments[i], e); }
            }
            const totalBytes = buffers.reduce((s, b) => s + b.byteLength, 0);
            const merged = new Uint8Array(totalBytes);
            let offset = 0;
            for (const b of buffers) { merged.set(new Uint8Array(b), offset); offset += b.byteLength; }

            const blob = new Blob([merged], { type: 'video/mp2t' });
            const blobUrl = URL.createObjectURL(blob);
            const cleanName = (baseName || 'hls_video').replace(/\.m3u8$/i, '') + '.ts';
            triggerBlobDownload(blobUrl, cleanName);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
            playDoneSound();
            showStatus(`✅ HLS xong: ${cleanName} (${(totalBytes / 1024 / 1024).toFixed(1)}MB)`);
        } catch (err) {
            notify({ Title: '❌ HLS lỗi', Content: String(err?.message || err), Duration: 5, _force: true });
        }
    }

    function gmGetText(url) {
        return new Promise((resolve, reject) => {
            _gmRequest({
                method: 'GET', url, headers: buildDownloadHeaders(),
                onload: r => r.status < 400 ? resolve(r.responseText) : reject(new Error('HTTP ' + r.status)),
                onerror: () => reject(new Error('network')), ontimeout: () => reject(new Error('timeout'))
            });
        });
    }

    function gmGetBuffer(url, headers = {}) {
        return new Promise((resolve, reject) => {
            _gmRequest({
                method: 'GET', url, headers, responseType: 'arraybuffer',
                onload: r => r.status < 400 ? resolve(r.response) : reject(new Error('HTTP ' + r.status)),
                onerror: () => reject(new Error('network')), ontimeout: () => reject(new Error('timeout'))
            });
        });
    }

    /* ============================================================
     * 5. MEDIA ELEMENT HOOK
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
     * 6. BLOB URL HOOK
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
                            if (appState.autoDownload) {
                                const origRevoke = win.URL.revokeObjectURL;
                                win.URL.revokeObjectURL = function (u) {
                                    if (u === blobUrl) return;
                                    return origRevoke.call(this, u);
                                };
                            }
                        }
                    }
                } catch (e) {}
                return blobUrl;
            };
        } catch (e) { console.error('[VM] blobHook error:', e); }
    })();

    /* ============================================================
     * 7. OBFUSCATED URL DECODER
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
     * 8. HTML / TEXT SCANNER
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
            while ((m = mp4State.relUrlExtractRegex.exec(text)) !== null) {
                if (m[1] && addMp4Link(m[1], source + '-rel')) added++;
            }
        } catch (e) {}

        try {
            mp4State.relHlsExtractRegex.lastIndex = 0;
            let m;
            while ((m = mp4State.relHlsExtractRegex.exec(text)) !== null) {
                if (m[1] && addMp4Link(m[1], source + '-rel-hls')) added++;
            }
        } catch (e) {}

        try {
            const escMatches = text.match(mp4State.escapedUrlRegex);
            if (escMatches) for (const m of escMatches) {
                const cleaned = decodeHtmlEntities(m);
                if (addMp4Link(cleaned, source + ':escaped')) added++;
            }
        } catch (e) {}

        try {
            mp4State.confKeyRegex.lastIndex = 0;
            let cm;
            while ((cm = mp4State.confKeyRegex.exec(text)) !== null) {
                const cleaned = decodeHtmlEntities(cm[1]);
                if (addMp4Link(cleaned, source + ':conf')) added++;
            }
        } catch (e) {}

        added += decodeObfuscatedUrls(text);
        return added;
    }

    function scanPageHTML(source = 'html-scan') {
        if (!appState.htmlScanEnabled) return 0;
        let added = 0;

        try {
            const html = document.documentElement?.innerHTML;
            if (html) added += scanTextForMp4(html, source);
        } catch (e) {}

        try {
            document.querySelectorAll('script:not([src])').forEach(s => {
                if (s.textContent) added += scanTextForMp4(s.textContent, source + ':script');
            });
        } catch (e) {}

        try {
            document.querySelectorAll('[data-src], [data-url], [data-video], [data-mp4], [data-file], [data-href], [data-link]').forEach(el => {
                ['data-src', 'data-url', 'data-video', 'data-mp4', 'data-file', 'data-href', 'data-link'].forEach(attr => {
                    const v = el.getAttribute(attr);
                    if (v && (mp4State.regex.test(v) || mp4State.hlsRegex.test(v))) {
                        if (addMp4Link(v, source + ':data-attr')) added++;
                    }
                });
            });
        } catch (e) {}

        try {
            document.querySelectorAll('meta[content], link[href]').forEach(el => {
                const v = el.getAttribute('content') || el.getAttribute('href');
                if (v && (mp4State.regex.test(v) || mp4State.hlsRegex.test(v))) {
                    if (addMp4Link(v, source + ':meta')) added++;
                }
            });
        } catch (e) {}

        try {
            const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_COMMENT);
            let node;
            while ((node = walker.nextNode())) {
                if (node.nodeValue) added += scanTextForMp4(node.nodeValue, source + ':comment');
            }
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
     * 9. NETWORK HOOKS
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
                            const isTextLike = ct.includes('text/html') || ct.includes('text/plain') ||
                                              ct.includes('application/json') || ct.includes('javascript') ||
                                              ct.includes('text/javascript') || ct.includes('mpegurl');
                            if (isTextLike) {
                                response.clone().text().then(txt => {
                                    if (txt.length < 5000000) scanTextForMp4(txt, 'fetch-response');
                                }).catch(() => {});
                            }
                        } catch (e) {}
                    }).catch(() => {});
                }
                return promise;
            };
        }

        const OrigXHR = win.XMLHttpRequest;
        function PatchedXHR() {
            const xhr = new OrigXHR();
            const origOpen = xhr.open;
            const origSend = xhr.send;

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
                                if (typeof xhr.responseText === 'string' && xhr.responseText.length < 5000000) {
                                    scanTextForMp4(xhr.responseText, 'xhr-response');
                                }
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
     * 10. DOM OBSERVER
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
                for (const m of muts) {
                    m.addedNodes.forEach(scan);
                    if (m.type === 'attributes') scan(m.target);
                }
            });
            obs.observe(document.documentElement, {
                childList: true, subtree: true,
                attributes: true, attributeFilter: ['src', 'href', 'data-src']
            });
            scan(document.documentElement);
            setTimeout(() => scanPageHTML('initial-scan'), 500);
        };
        if (document.documentElement) start();
        else document.addEventListener('DOMContentLoaded', start);
    })();

    /* ============================================================
     * 11. AUTO-RETRY SCAN
     * ============================================================ */
    (function startAutoRetryScan() {
        if (!appState.autoRetryScan) return;
        const delays = [500, 1000, 2000, 3000, 5000, 8000, 12000, 20000];
        delays.forEach((d, i) => {
            setTimeout(() => {
                const added = scanPageHTML(`auto-retry-${i}`);
                if (added > 0 && appState.showToast) {
                    notify({ Title: '🔄 Auto-retry', Content: `Lần ${i + 1}: +${added} link`, Duration: 2, _force: true });
                }
            }, d);
        });
    })();

    /* ============================================================
     * 12. PERIODIC HTML SCANNER
     * ============================================================ */
    (function startPeriodicHTMLScan() {
        const run = () => { if (appState.htmlScanEnabled) scanPageHTML('periodic-scan'); };
        setTimeout(run, 1000);
        setInterval(run, Math.max(1000, appState.htmlScanInterval));
    })();

    /* ============================================================
     * 13. THEMES
     * ============================================================ */
    const Themes = {
        Default: { '--rf-text':'#f0f0f0','--rf-element-bg':'#232323','--rf-element-hover':'#2b2b2b','--rf-element-stroke':'#343434','--rf-secondary-bg':'#181818','--rf-secondary-stroke':'#2a2a2a','--rf-tab-text':'#cbd5e1','--rf-tab-text-selected':'#111827','--rf-input-bg':'#141414','--rf-input-stroke':'#3f3f46','--rf-placeholder':'#94a3b8', bg:'#191919', topbar:'#222222', rail:'#2d2d2d', accent:'#3b82f6' },
        Light: { '--rf-text':'#1e293b','--rf-element-bg':'#f8fafc','--rf-element-hover':'#f1f5f9','--rf-element-stroke':'#e2e8f0','--rf-secondary-bg':'#f1f5f9','--rf-secondary-stroke':'#cbd5e1','--rf-tab-text':'#334155','--rf-tab-text-selected':'#ffffff','--rf-input-bg':'#ffffff','--rf-input-stroke':'#cbd5e1','--rf-placeholder':'#64748b', bg:'#ffffff', topbar:'#f1f5f9', rail:'#e2e8f0', accent:'#0284c7' },
        Neon: { '--rf-text':'#e0f7ff','--rf-element-bg':'#111827','--rf-element-hover':'#182438','--rf-element-stroke':'#1f2d44','--rf-secondary-bg':'#0d1424','--rf-secondary-stroke':'#1e293b','--rf-tab-text':'#94a3b8','--rf-tab-text-selected':'#06101c','--rf-input-bg':'#080c16','--rf-input-stroke':'#233552','--rf-placeholder':'#64748b', bg:'#0a0e1a', topbar:'#111827', rail:'#152033', accent:'#00d4ff' }
    };
    let currentThemeName = appState.theme || 'Neon';
    function computeOpacityFromTransparency(pct) { const clamped = Math.max(0, Math.min(96, Number(pct) || 0)); return Math.max(0.04, Number((1 - clamped / 100).toFixed(2))); }
    function applyVisualCustomization() {
        const root = document.documentElement.style;
        const palette = Themes[currentThemeName] || Themes.Neon;
        Object.entries(palette).forEach(([k, v]) => { if (!['bg','topbar','rail','accent'].includes(k)) root.setProperty(k, v); });
        root.setProperty('--rf-bg', appState.colors.bg);
        root.setProperty('--rf-topbar', appState.colors.topbar);
        root.setProperty('--rf-rail-bg', appState.colors.rail);
        root.setProperty('--rf-accent', appState.colors.accent);
        root.setProperty('--rf-opacity', String(computeOpacityFromTransparency(appState.transparencyPct)));
        root.setProperty('--rf-bubble-size', `${Math.max(10, Math.min(64, Number(appState.bubbleSize) || 10))}px`);
    }
    function applyTheme(name) {
        const palette = Themes[name] || Themes.Neon;
        currentThemeName = name; appState.theme = name;
        appState.colors = { bg: palette.bg, topbar: palette.topbar, rail: palette.rail, accent: palette.accent };
        safeSetValue('theme', name); safeSetValue('colors', appState.colors);
        applyVisualCustomization();
    }

    /* ============================================================
     * 14. NOTIFY + STATUS + SOUND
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
     * 15. RAYFIELD CSS
     * ============================================================ */
    function injectCSS(cssText) {
        if (document.getElementById('rf-vm-style')) return;
        const s = document.createElement('style'); s.id = 'rf-vm-style'; s.textContent = cssText;
        (document.head || document.documentElement || document.body).appendChild(s);
    }
    function injectRayfieldStyles() {
        injectCSS(`:root{--rf-opacity:0.96;--rf-bubble-size:10px;--rf-bg:#0a0e1a;--rf-topbar:#111827;--rf-rail-bg:#152033;--rf-accent:#00d4ff}.rf-window,.rf-window *,.rf-icon,.rf-icon *,.rf-notifications,.rf-notifications *{box-sizing:border-box;font-family:-apple-system,'Segoe UI',Roboto,'Helvetica Neue',sans-serif;-webkit-font-smoothing:antialiased}#rf-logo.rf-icon{position:fixed;width:var(--rf-bubble-size,10px);height:var(--rf-bubble-size,10px);min-width:10px;min-height:10px;border-radius:50%;background:var(--rf-accent,#00d4ff);color:#06101c;display:flex;align-items:center;justify-content:center;font-size:calc(var(--rf-bubble-size,10px) * 0.42);font-weight:900;cursor:grab;z-index:2147483645;box-shadow:0 0 10px rgba(0,0,0,0.45);user-select:none;opacity:var(--rf-opacity,0.96);transition:width 0.16s ease,height 0.16s ease,font-size 0.16s ease,opacity 0.16s ease,background 0.2s ease}#rf-logo.rf-icon::before{content:'';position:absolute;inset:-3px;border-radius:50%;border:1.5px solid var(--rf-accent,#00d4ff);animation:rf-pulse-ring 2.2s ease-out infinite;pointer-events:none}@keyframes rf-pulse-ring{0%{transform:scale(1);opacity:0.7}100%{transform:scale(1.75);opacity:0}}#rf-logo.rf-icon:hover{filter:brightness(1.15)}#rf-logo.rf-icon:active{cursor:grabbing}#rf-logo.rf-icon.rf-hidden-all{display:none!important}.rf-window{position:fixed;width:510px;height:540px;min-width:310px;min-height:240px;max-width:calc(100vw - 16px);max-height:calc(100vh - 20px);background:var(--rf-bg);border-radius:10px;border:1px solid var(--rf-element-stroke);box-shadow:0 18px 60px rgba(0,0,0,0.72);display:none;flex-direction:column;overflow:hidden;z-index:2147483646;opacity:var(--rf-opacity,0.96);transform:scale(0.95) translateY(14px);user-select:none;color:var(--rf-text);transition:opacity 0.22s ease,transform 0.28s cubic-bezier(0.22,1,0.36,1)}.rf-window.rf-open{display:flex;transform:scale(1) translateY(0)}.rf-window.rf-hidden{display:none!important}.rf-window.rf-maximized{left:10px!important;top:10px!important;width:calc(100vw - 20px)!important;height:calc(100vh - 20px)!important}.rf-window.rf-minimised{height:46px!important;min-height:46px!important}.rf-window.rf-minimised .rf-tablist,.rf-window.rf-minimised .rf-elements,.rf-window.rf-minimised .rf-resize-handle{display:none!important}.rf-loading{position:absolute;inset:0;background:var(--rf-bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;z-index:25;transition:opacity 0.4s ease}.rf-loading.rf-fade{opacity:0;pointer-events:none}.rf-spinner{width:30px;height:30px;border-radius:50%;border:3px solid rgba(255,255,255,0.15);border-top-color:var(--rf-accent);animation:rf-spin 0.8s linear infinite}@keyframes rf-spin{to{transform:rotate(360deg)}}.rf-topbar{height:46px;min-height:46px;background:var(--rf-topbar);display:flex;align-items:center;justify-content:space-between;padding:0 12px;cursor:grab;border-bottom:1px solid var(--rf-element-stroke)}.rf-topbar:active{cursor:grabbing}.rf-title-wrap{display:flex;align-items:center;gap:8px;min-width:0}.rf-mini-badge{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 5px;border-radius:6px;background:var(--rf-accent);color:#06101c;font-weight:900;font-size:11px;flex-shrink:0}.rf-title{font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rf-topbar-buttons{display:flex;gap:4px;flex-shrink:0}.rf-topbar-btn{width:28px;height:28px;border:1px solid transparent;background:rgba(255,255,255,0.05);color:var(--rf-text);cursor:pointer;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;transition:all 0.18s ease}.rf-topbar-btn:hover{background:rgba(255,255,255,0.14);border-color:var(--rf-element-stroke)}.rf-tablist{position:relative;display:flex;gap:6px;padding:8px 12px;background:var(--rf-rail-bg);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;scroll-behavior:smooth;border-bottom:1px solid var(--rf-element-stroke);flex-shrink:0}.rf-tablist::-webkit-scrollbar{display:none}.rf-tab-btn{padding:6px 12px;height:30px;border-radius:7px;background:rgba(255,255,255,0.05);color:var(--rf-tab-text);border:1px solid var(--rf-element-stroke);cursor:pointer;font-size:12px;font-weight:600;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;flex-shrink:0;transition:all 0.2s ease}.rf-tab-btn:hover{transform:translateY(-1px);border-color:var(--rf-accent)}.rf-tab-btn.rf-active{background:var(--rf-accent);color:var(--rf-tab-text-selected);border-color:transparent;box-shadow:0 3px 12px rgba(0,0,0,0.28)}.rf-elements{flex:1;overflow-y:auto;overflow-x:hidden;padding:10px 12px 14px;display:flex;flex-direction:column;gap:7px}.rf-elements::-webkit-scrollbar{width:6px}.rf-elements::-webkit-scrollbar-thumb{background:var(--rf-element-stroke);border-radius:3px}.rf-page{display:none;flex-direction:column;gap:7px}.rf-page.rf-active{display:flex;animation:rf-tab-slide-left 0.26s cubic-bezier(0.22,1,0.36,1)}@keyframes rf-tab-slide-left{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:translateX(0)}}.rf-page.rf-active > .rf-anim-item{opacity:0;transform:translateY(10px);animation:rf-elem-slide-up 0.28s cubic-bezier(0.22,1,0.36,1) forwards;animation-delay:calc(var(--rf-idx,0) * 32ms)}@keyframes rf-elem-slide-up{to{opacity:1;transform:translateY(0)}}.rf-section{padding:3px 2px 1px;font-weight:700;font-size:12px;display:flex;align-items:center;gap:7px;color:var(--rf-text);opacity:0.92}.rf-section::before{content:'';width:3px;height:13px;background:var(--rf-accent);border-radius:2px}.rf-element{position:relative;overflow:hidden;background:var(--rf-element-bg);border:1px solid var(--rf-element-stroke);border-radius:7px;padding:8px 11px;font-size:12.5px;transition:background 0.18s ease,border-color 0.18s ease,transform 0.14s ease}.rf-ripple{position:absolute;border-radius:50%;background:rgba(255,255,255,0.28);transform:scale(0);animation:rf-ripple-anim 0.55s linear;pointer-events:none}@keyframes rf-ripple-anim{to{transform:scale(2.4);opacity:0}}.rf-button{cursor:pointer;display:flex;align-items:center;justify-content:center;font-weight:700;min-height:35px}.rf-button:hover{background:var(--rf-element-hover);border-color:var(--rf-accent);transform:translateY(-1px)}.rf-button:active{transform:scale(0.985)}.rf-btn-accent{background:var(--rf-accent);color:#06101c;border-color:transparent}.rf-btn-orange{background:linear-gradient(135deg,#f97316,#ea580c);border-color:transparent;color:#ffffff}.rf-btn-violet{background:linear-gradient(135deg,#8b5cf6,#7c3aed);border-color:transparent;color:#ffffff}.rf-btn-teal{background:linear-gradient(135deg,#14b8a6,#0d9488);border-color:transparent;color:#ffffff}.rf-btn-sky{background:linear-gradient(135deg,#0ea5e9,#0284c7);border-color:transparent;color:#ffffff}.rf-btn-blue{background:linear-gradient(135deg,#3b82f6,#2563eb);border-color:transparent;color:#ffffff}.rf-btn-amber{background:linear-gradient(135deg,#f59e0b,#d97706);border-color:transparent;color:#111827}.rf-toggle{cursor:pointer;display:flex;align-items:center;justify-content:space-between;min-height:35px}.rf-toggle:hover{background:var(--rf-element-hover)}.rf-toggle-switch{width:38px;height:20px;border-radius:10px;background:rgba(15,23,42,0.75);border:1px solid #64748b;position:relative;transition:all 0.25s ease;flex-shrink:0}.rf-toggle-dot{position:absolute;top:50%;left:2px;transform:translateY(-50%) scale(1);width:12px;height:12px;border-radius:50%;background:#94a3b8;transition:left 0.3s cubic-bezier(0.34,1.56,0.64,1),transform 0.25s ease,background 0.2s ease}.rf-toggle.rf-on .rf-toggle-switch{border-color:var(--rf-accent);box-shadow:0 0 14px var(--rf-accent)}.rf-toggle.rf-on .rf-toggle-dot{left:22px;transform:translateY(-50%) scale(1.12);background:var(--rf-accent)}.rf-slider-row{display:flex;flex-direction:column;gap:5px}.rf-slider-top{display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:600}.rf-range{width:100%;accent-color:var(--rf-accent);cursor:pointer;transition:transform 0.16s ease}.rf-range:active{transform:scaleY(1.15)}.rf-dropdown{display:flex;flex-direction:column;gap:6px}.rf-dropdown-header{display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-weight:600;font-size:12px}.rf-dropdown-badge{padding:2px 8px;border-radius:5px;background:var(--rf-secondary-bg);border:1px solid var(--rf-element-stroke);color:var(--rf-accent);font-size:11px}.rf-dropdown-list{display:none;flex-direction:column;gap:4px;padding-top:4px;border-top:1px solid var(--rf-element-stroke)}.rf-dropdown.rf-open .rf-dropdown-list{display:flex;animation:rf-elem-slide-up 0.2s ease}.rf-dropdown-opt{padding:6px 8px;border-radius:5px;background:var(--rf-secondary-bg);cursor:pointer;font-size:12px;display:flex;justify-content:space-between}.rf-dropdown-opt:hover{border:1px solid var(--rf-accent)}.rf-dropdown-opt.rf-selected{color:var(--rf-accent);font-weight:700}.rf-textarea,.rf-input-box,.rf-inline-input{width:100%;background:var(--rf-input-bg);border:1px solid var(--rf-input-stroke);border-radius:6px;padding:7px 9px;color:var(--rf-text);font-size:12px;line-height:1.4;outline:none;user-select:text}.rf-textarea{min-height:68px;resize:vertical}.rf-textarea:focus,.rf-input-box:focus,.rf-inline-input:focus{border-color:var(--rf-accent)}.rf-paragraph-box{background:var(--rf-secondary-bg);border:1px solid var(--rf-secondary-stroke);border-radius:7px;padding:9px 11px;font-size:12px;line-height:1.5;white-space:pre-line}.rf-paragraph-title{font-weight:700;margin-bottom:4px;color:var(--rf-accent)}.rf-status-bar{padding:7px 12px;background:var(--rf-secondary-bg);border-top:1px solid var(--rf-element-stroke);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px}#vm-status{color:#34d399;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rf-resize-handle{position:absolute;right:2px;bottom:2px;width:14px;height:14px;cursor:nwse-resize;display:flex;align-items:flex-end;justify-content:flex-end;padding:2px;opacity:0.65;z-index:5}.rf-resize-handle::after{content:'◢';font-size:10px;color:var(--rf-accent);line-height:1}.rf-window.rf-size-locked .rf-resize-handle,.rf-window.rf-maximized .rf-resize-handle{display:none!important}.rf-notifications{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center;z-index:2147483647;pointer-events:none}.rf-notification{background:var(--rf-bg);border-radius:8px;padding:10px 14px;min-width:260px;max-width:370px;color:var(--rf-text);box-shadow:0 12px 32px rgba(0,0,0,0.6);display:flex;gap:10px;align-items:flex-start;opacity:0;transform:translateY(16px) scale(0.95);transition:all 0.35s ease;pointer-events:auto;position:relative;overflow:hidden;border:1px solid var(--rf-element-stroke)}.rf-notification.rf-show{opacity:1;transform:translateY(0) scale(1)}.rf-notification.rf-hide{opacity:0;transform:translateY(-10px) scale(0.92)}.rf-notification-title{font-weight:700;font-size:12px;margin-bottom:2px}.rf-notification-content{font-size:11.5px;opacity:0.88;white-space:pre-line}.rf-notification-progress{position:absolute;bottom:0;left:0;height:2px;background:var(--rf-accent)}`);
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
     * 16. UI (Rayfield)
     * ============================================================ */
    let refreshMp4UI = () => {};
    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
    }

    function createToolkitUI() {
        if (!document.body) return;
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
            logo = document.createElement('div'); logo.id = 'rf-logo'; logo.className = 'rf-icon'; logo.textContent = 'VM';
            logo.title = 'VM Tool - MP4 Catcher v1.4 (Click mở/ẩn)';
            const savedPos = safeGetValue('logo_pos', null);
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
                if (moved) safeSetValue('logo_pos', { x: logo.offsetLeft, y: logo.offsetTop });
                else {
                    const isOpen = winEl && winEl.classList.contains('rf-open') && !winEl.classList.contains('rf-hidden');
                    setWindowOpen(!isOpen);
                }
            });
            document.body.appendChild(logo);
        }

        if (!winEl) {
            winEl = document.createElement('div'); winEl.id = 'vm-tool-window'; winEl.className = 'rf-window';
            const initW = Math.max(310, Math.min(win.innerWidth - 16, Number(appState.winSize?.width) || 510));
            const initH = Math.max(240, Math.min(win.innerHeight - 20, Number(appState.winSize?.height) || 540));
            winEl.style.width = initW + 'px'; winEl.style.height = initH + 'px';
            if (appState.lockSize) winEl.classList.add('rf-size-locked');
            const savedPos = safeGetValue('win_pos', null);
            const wl = savedPos && typeof savedPos.left === 'number' ? Math.max(8, Math.min(win.innerWidth - 140, savedPos.left)) : Math.max(10, Math.round(win.innerWidth / 2 - initW / 2));
            const wt = savedPos && typeof savedPos.top === 'number' ? Math.max(8, Math.min(win.innerHeight - 100, savedPos.top)) : Math.max(10, Math.round(win.innerHeight / 2 - initH / 2));
            winEl.style.left = wl + 'px'; winEl.style.top = wt + 'px';

            winEl.innerHTML = `
                <div class="rf-loading" id="rf-splash"><div class="rf-spinner"></div><div style="font-weight:700;font-size:13px;">VM Tool</div><div style="font-size:11px;opacity:0.7;">MP4 Catcher • Rayfield UI • v1.4</div></div>
                <div class="rf-topbar" id="aut-header">
                    <div class="rf-title-wrap"><span class="rf-mini-badge">VM</span><div class="rf-title" id="rf-win-title">VM Tool - MP4 Catcher</div></div>
                    <div class="rf-topbar-buttons">
                        <button class="rf-topbar-btn" data-act="theme" title="Đổi theme">🎨</button>
                        <button class="rf-topbar-btn" data-act="max" id="aut-maximize" title="Phóng to / Khôi phục">⬜</button>
                        <button class="rf-topbar-btn" data-act="min" id="aut-minimize" title="Thu gọn">−</button>
                        <button class="rf-topbar-btn" data-act="close" id="aut-close" title="Ẩn">&times;</button>
                    </div>
                </div>
                <div class="rf-tablist" id="rf-tablist"></div>
                <div class="rf-elements" id="rf-elements"></div>
                <div class="rf-resize-handle" id="rf-resize-handle"></div>
                <div class="rf-status-bar"><span id="vm-status">Sẵn sàng</span><span id="vm-count" style="font-weight:700;opacity:0.85;">0 link</span></div>
            `;
            document.body.appendChild(winEl);
            setTimeout(() => {
                const splash = document.getElementById('rf-splash');
                if (splash) { splash.classList.add('rf-fade'); setTimeout(() => splash.remove(), 420); }
            }, 500);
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
                        if (flag) { appState.flags[flag] = stateVal; safeSetValue('flags', appState.flags); }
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
                        if (flag) { appState.flags[flag] = v; safeSetValue('flags', appState.flags); }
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
                        item.innerHTML = `<span>${opt}</span><span>${selectedList.includes(opt) ? '✓' : ''}</span>`;
                        item.addEventListener('click', () => {
                            selectedList = [opt]; badge.textContent = opt;
                            Array.from(listEl.children).forEach((ch, i) => {
                                const active = opts[i] === opt;
                                ch.classList.toggle('rf-selected', active); ch.lastChild.textContent = active ? '✓' : '';
                            });
                            box.classList.remove('rf-open');
                            if (flag) { appState.flags[flag] = selectedList; safeSetValue('flags', appState.flags); }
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
                        if (flag) { appState.flags[flag] = inp.value; safeSetValue('flags', appState.flags); }
                        if (typeof cfg.Callback === 'function') { try { cfg.Callback(inp.value); } catch (e) {} }
                    });
                    wrap.appendChild(lbl); wrap.appendChild(inp);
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

        (function makeDraggable() {
            const handle = winEl.querySelector('#aut-header');
            let sx = 0, sy = 0, ox = 0, oy = 0, drag = false;
            handle.addEventListener('mousedown', (e) => {
                if (e.target.closest('.rf-topbar-btn')) return;
                drag = true; sx = e.clientX; sy = e.clientY;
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
                if (drag) safeSetValue('win_pos', { left: winEl.offsetLeft, top: winEl.offsetTop });
                drag = false;
            });
        })();

        (function makeResizable() {
            const handle = winEl.querySelector('#rf-resize-handle');
            if (!handle) return;
            let sx = 0, sy = 0, ow = 0, oh = 0, resize = false;
            handle.addEventListener('mousedown', (e) => {
                if (winEl.classList.contains('rf-size-locked') || winEl.classList.contains('rf-maximized')) return;
                resize = true; sx = e.clientX; sy = e.clientY;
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
                    safeSetValue('winSize', appState.winSize);
                }
                resize = false;
            });
        })();

        /* ============ TABS ============ */
        const Main = createTab('Main');
        const LinksTab = createTab('Links');
        const Tools = createTab('Tools');
        const Settings = createTab('Settings');
        const About = createTab('About');

        Main.CreateSection('Trạng thái');
        Main.CreateParagraph({ Title: '🎬 MP4 Catcher v1.4', Content: 'Bắt link .mp4 + .m3u8 từ:\n• fetch/XHR + response body\n• <video>/<source> + JS gán src\n• blob URL\n• HTML innerHTML + script + comment\n• data-* attributes\n• Base64/Hex obfuscated URL\n\n🎁 Mới: Gom nhóm theo chất lượng (480p/720p/1080p)' });

        Main.CreateButton({
            Name: '🔔 Bật/Tắt thông báo nổi',
            ClassName: 'rf-btn-violet',
            Callback: () => {
                appState.showToast = !appState.showToast;
                safeSetValue('showToast', appState.showToast);
                const status = document.getElementById('vm-status');
                if (status) status.innerText = `Thông báo nổi: ${appState.showToast ? 'BẬT' : 'TẮT'}`;
                notify({ Title: 'Thông báo nổi', Content: appState.showToast ? '✅ Đã BẬT' : '🔕 Đã TẮT', Duration: 2, _force: true });
            }
        });
        Main.CreateButton({
            Name: '🔍 Quét HTML trang',
            ClassName: 'rf-btn-orange',
            Callback: () => {
                const count = scanPageHTML('manual-scan');
                showStatus(`Quét HTML xong — thêm ${count} link mới`);
            }
        });
        Main.CreateButton({
            Name: '🔍 Quét <video>/<source>',
            Callback: () => {
                let count = 0;
                document.querySelectorAll('video, source').forEach(el => {
                    if (el.src && addMp4Link(el.src, 'manual-video')) count++;
                    if (el.currentSrc && addMp4Link(el.currentSrc, 'manual-video-current')) count++;
                });
                showStatus(`Quét video xong — thêm ${count} link mới`);
            }
        });
        Main.CreateButton({
            Name: '⬇️ Tải tất cả',
            ClassName: 'rf-btn-accent',
            Callback: () => {
                if (mp4State.links.length === 0) { showStatus('Chưa có link nào!', true); return; }
                mp4State.links.forEach(x => downloadMp4(x.url, x.name));
                playDoneSound();
                showStatus(`Đã gửi ${mp4State.links.length} link tải xuống`);
            }
        });
        Main.CreateButton({
            Name: '🧹 Xóa danh sách',
            Callback: () => { mp4State.links = []; mp4State.seenUrls.clear(); refreshMp4UI(); showStatus('Đã xóa danh sách'); }
        });

        LinksTab.CreateSection('Danh sách link (gom theo chất lượng)');
        const listWrap = document.createElement('div');
        listWrap.id = 'mp4-list-wrap';
        listWrap.className = 'rf-anim-item';
        listWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
        document.getElementById('rf-page-links')?.appendChild(listWrap);

        refreshMp4UI = () => {
            const wrap = document.getElementById('mp4-list-wrap');
            if (!wrap) return;

            if (mp4State.links.length === 0) {
                wrap.innerHTML = '<div class="rf-paragraph-box" style="text-align:center;color:#666;">Chưa bắt được link nào</div>';
            } else {
                const groups = getQualityGroups();
                wrap.innerHTML = groups.map((g, gi) => {
                    const variantHtml = g.variants.map((v, vi) => {
                        const idx = mp4State.links.findIndex(x => x.url === v.url);
                        const isHls = v.type === 'hls';
                        const icon = isHls ? '🎞️' : (v.quality === 'Unknown' ? '🎬' : '🎥');
                        const qLabel = v.quality || 'Unknown';
                        const isBest = vi === 0 && g.variants.length > 1;
                        return `
                            <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;background:var(--rf-secondary-bg);border-radius:5px;border:1px solid var(--rf-secondary-stroke);margin-top:3px;">
                                <span style="font-size:11px;color:${isBest ? '#fbbf24' : '#94a3b8'};font-weight:${isBest ? '700' : '400'};">
                                    ${icon} ${qLabel}${isBest ? ' ★' : ''}
                                </span>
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
                            ${g.variants.length > 1 ? `
                                <div style="margin-top:4px;padding-top:4px;border-top:1px dashed var(--rf-element-stroke);">
                                    <div style="font-size:10px;color:#94a3b8;font-weight:600;margin-bottom:2px;">📊 Chọn chất lượng:</div>
                                    ${variantHtml}
                                </div>
                            ` : `<div style="margin-top:4px;">${variantHtml}</div>`}
                            ${g.variants.length > 1 ? `
                                <button class="rf-dropdown-badge" data-dl-all-group="${gi}" style="cursor:pointer;margin-top:4px;background:var(--rf-accent);color:#06101c;border:none;padding:5px 10px;font-weight:700;">⬇ Tải tất cả ${g.variants.length} bản</button>
                            ` : ''}
                        </div>
                    `;
                }).join('');

                wrap.querySelectorAll('button[data-mp4-idx]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const it = mp4State.links[+btn.dataset.mp4Idx];
                        if (it) downloadMp4(it.url, it.name);
                    });
                });

                wrap.querySelectorAll('button[data-dl-all-group]').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const gi = +btn.dataset.dlAllGroup;
                        const g = getQualityGroups()[gi];
                        if (g) {
                            g.variants.forEach(v => downloadMp4(v.url, v.name));
                            playDoneSound();
                            showStatus(`Đã gửi ${g.variants.length} bản của "${g.title}"`);
                        }
                    });
                });
            }

            const cnt = document.getElementById('vm-count');
            if (cnt) {
                const groups = getQualityGroups();
                cnt.textContent = `${mp4State.links.length} link • ${groups.length} nhóm`;
            }
        };

        Tools.CreateSection('Công cụ');
        Tools.CreateButton({
            Name: '📋 Copy tất cả URL',
            Callback: async () => {
                if (mp4State.links.length === 0) { showStatus('Chưa có link nào', true); return; }
                const text = mp4State.links.map(x => x.url).join('\n');
                try { await navigator.clipboard.writeText(text); showStatus(`Đã copy ${mp4State.links.length} URL`); }
                catch (e) { showStatus('Copy thất bại', true); }
            }
        });
        Tools.CreateButton({
            Name: '📥 Tải link từ clipboard',
            Callback: async () => {
                try {
                    const text = await navigator.clipboard.readText();
                    const count = scanTextForMp4(text, 'clipboard');
                    showStatus(`Đã thêm ${count} link từ clipboard`);
                } catch (e) { showStatus('Không đọc được clipboard', true); }
            }
        });
        Tools.CreateButton({
            Name: '🔊 Test âm thanh',
            Callback: () => { playDoneSound(); showStatus('Đã phát âm thanh'); }
        });

        Settings.CreateSection('Cấu hình bắt MP4');
        Settings.CreateToggle({
            Name: '🚀 Tự động tải khi bắt được',
            CurrentValue: appState.autoDownload, Flag: 'autoDownload',
            Callback: (v) => { appState.autoDownload = v; safeSetValue('autoDownload', v); }
        });
        Settings.CreateToggle({
            Name: '🔐 Chỉ bắt link có token',
            CurrentValue: appState.requireToken, Flag: 'requireToken',
            Callback: (v) => { appState.requireToken = v; safeSetValue('requireToken', v); }
        });
        Settings.CreateToggle({
            Name: '🔔 Hiện thông báo nổi khi quét (mặc định TẮT)',
            CurrentValue: appState.showToast, Flag: 'showToast',
            Callback: (v) => { appState.showToast = v; safeSetValue('showToast', v); }
        });
        Settings.CreateToggle({
            Name: '📊 Gom link theo chất lượng',
            CurrentValue: appState.groupByQuality, Flag: 'groupByQuality',
            Callback: (v) => { appState.groupByQuality = v; safeSetValue('groupByQuality', v); refreshMp4UI(); }
        });
        Settings.CreateToggle({
            Name: '🔇 Silent mode (tắt cả thông báo lỗi)',
            CurrentValue: appState.silent, Flag: 'silent',
            Callback: (v) => { appState.silent = v; safeSetValue('silent', v); }
        });
        Settings.CreateToggle({
            Name: '🔔 Âm thanh khi tải xong',
            CurrentValue: appState.soundOnDone, Flag: 'soundOnDone',
            Callback: (v) => { appState.soundOnDone = v; safeSetValue('soundOnDone', v); }
        });

        Settings.CreateSection('🆕 Web đen Mode');
        Settings.CreateToggle({
            Name: '🎥 Hook video.src setter',
            CurrentValue: appState.mediaHookEnabled, Flag: 'mediaHookEnabled',
            Callback: (v) => { appState.mediaHookEnabled = v; safeSetValue('mediaHookEnabled', v); }
        });
        Settings.CreateToggle({
            Name: '🫧 Hook URL.createObjectURL (blob)',
            CurrentValue: appState.blobHookEnabled, Flag: 'blobHookEnabled',
            Callback: (v) => { appState.blobHookEnabled = v; safeSetValue('blobHookEnabled', v); }
        });
        Settings.CreateToggle({
            Name: '🎞️ HLS Downloader (.m3u8 → .ts)',
            CurrentValue: appState.hlsEnabled, Flag: 'hlsEnabled',
            Callback: (v) => { appState.hlsEnabled = v; safeSetValue('hlsEnabled', v); }
        });
        Settings.CreateToggle({
            Name: '🔓 Decode Base64/Hex URL',
            CurrentValue: appState.decodeObfuscated, Flag: 'decodeObfuscated',
            Callback: (v) => { appState.decodeObfuscated = v; safeSetValue('decodeObfuscated', v); }
        });
        Settings.CreateToggle({
            Name: '📨 Gửi Referer + Origin',
            CurrentValue: appState.sendReferer, Flag: 'sendReferer',
            Callback: (v) => { appState.sendReferer = v; safeSetValue('sendReferer', v); }
        });

        Settings.CreateSection('HTML Scanner');
        Settings.CreateToggle({
            Name: '🌐 Bật quét HTML định kỳ',
            CurrentValue: appState.htmlScanEnabled, Flag: 'htmlScanEnabled',
            Callback: (v) => { appState.htmlScanEnabled = v; safeSetValue('htmlScanEnabled', v); }
        });
        Settings.CreateToggle({
            Name: '📡 Quét response body',
            CurrentValue: appState.responseScanEnabled, Flag: 'responseScanEnabled',
            Callback: (v) => { appState.responseScanEnabled = v; safeSetValue('responseScanEnabled', v); }
        });
        Settings.CreateToggle({
            Name: '🔄 Auto-retry scan (8 lần)',
            CurrentValue: appState.autoRetryScan, Flag: 'autoRetryScan',
            Callback: (v) => { appState.autoRetryScan = v; safeSetValue('autoRetryScan', v); }
        });
        Settings.CreateSlider({
            Name: '⏱ Chu kỳ quét HTML', Range: [1000, 15000], Increment: 500, Suffix: 'ms',
            CurrentValue: appState.htmlScanInterval, Flag: 'htmlScanInterval',
            Callback: (v) => { appState.htmlScanInterval = v; safeSetValue('htmlScanInterval', v); }
        });

        Settings.CreateSection('Giao diện');
        Settings.CreateSlider({
            Name: '📐 Kích thước bong bóng', Range: [10, 64], Increment: 1, Suffix: 'px',
            CurrentValue: appState.bubbleSize, Flag: 'bubbleSize',
            Callback: (v) => { appState.bubbleSize = v; safeSetValue('bubbleSize', v); document.documentElement.style.setProperty('--rf-bubble-size', v + 'px'); }
        });
        Settings.CreateSlider({
            Name: '🎨 Độ trong suốt', Range: [0, 80], Increment: 1, Suffix: '%',
            CurrentValue: appState.transparencyPct, Flag: 'transparencyPct',
            Callback: (v) => { appState.transparencyPct = v; safeSetValue('transparencyPct', v); document.documentElement.style.setProperty('--rf-opacity', String(computeOpacityFromTransparency(v))); }
        });
        Settings.CreateDropdown({
            Name: '🎭 Theme', Options: Object.keys(Themes),
            CurrentOption: [appState.theme], Flag: 'theme',
            Callback: (sel) => applyTheme(sel[0])
        });

        About.CreateSection('Thông tin');
        About.CreateParagraph({
            Title: 'VM Tool - MP4 Catcher v1.4.0',
            Content: 'Phiên bản: 1.4.0\nUI: Rayfield\n\n🆕 v1.4:\n• Nút tải theo chất lượng (gom nhóm 480p/720p/1080p)\n• Nút tắt/bật thông báo nổi (mặc định TẮT)\n• Nút "Tải tất cả bản" cho mỗi nhóm\n• Parse chất lượng từ URL (720p, 1080p, alt=1, alt=2...)\n• Health Check có thêm Quality groups\n\nCũ (v1.3):\n• Media/Blob/HLS hooks\n• Decode Base64/Hex\n• Referer + Origin\n• Auto-retry 8 lần\n• Conf key regex'
        });
        About.CreateButton({
            Name: '🩺 Health Check',
            Callback: () => {
                const report = {
                    'Links caught': mp4State.links.length,
                    'Quality groups': getQualityGroups().length,
                    'Show toast': appState.showToast,
                    'Group by quality': appState.groupByQuality,
                    'Auto-download': appState.autoDownload,
                    'Require token': appState.requireToken,
                    'Media Hook': appState.mediaHookEnabled,
                    'Blob Hook': appState.blobHookEnabled,
                    'HLS': appState.hlsEnabled,
                    'Decode Obfuscated': appState.decodeObfuscated,
                    'Referer': appState.sendReferer,
                    'HTML Scan': appState.htmlScanEnabled,
                    'Response Scan': appState.responseScanEnabled,
                    'Auto-retry': appState.autoRetryScan,
                    'GM_download': typeof _gmDownload === 'function',
                    'GM_xmlhttpRequest': typeof _gmRequest === 'function'
                };
                const lines = Object.entries(report).map(([k, v]) => `• ${k}: ${v}`).join('\n');
                notify({ Title: '🩺 Health Check', Content: lines, Duration: 10, _force: true });
            }
        });

        setTimeout(() => {
            if (!allHidden) winEl.classList.add('rf-open');
            refreshMp4UI();
        }, 300);
    }

    /* ============================================================
     * 17. BOOT
     * ============================================================ */
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', createToolkitUI);
    } else {
        createToolkitUI();
    }
})();
