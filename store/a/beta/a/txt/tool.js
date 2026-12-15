// ==UserScript==
// @name         TOOL KIT RAYFIELD PRO
// @namespace    https://oriciin.cloud/
// @version      16.0.1
// @description  Toolkit V16.0.1: Full Rayfield Web UI, Bong bóng 10px, nút X ẩn không mất, Ctrl+N ẩn/hiện cả bong bóng & UI, resize + khóa size, độ trong suốt gần như mất, chọn màu từng phần, HSV Picker, Remote Loader & Google Apps Script Webhook.
// @author       Orichiin (V16.0.1)
// @match        *://*.azota.vn/*
// @match        *://azota.vn/*
// @match        *://*.myaloha.vn/*
// @match        *://myaloha.vn/*
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      oriciin.cloud
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      *
// ==/UserScript==

(function() {
    'use strict';

    const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const STORAGE_PREFIX = 'rayfield_azt_v16_';

    function safeGetValue(key, fallback) {
        try {
            if (typeof GM_getValue === 'function') {
                const val = GM_getValue(STORAGE_PREFIX + key);
                if (val !== undefined && val !== null) return val;
            }
        } catch (e) {}
        try {
            const raw = localStorage.getItem(STORAGE_PREFIX + key);
            if (raw !== null) return JSON.parse(raw);
        } catch (e) {}
        return fallback;
    }

    function safeSetValue(key, value) {
        try {
            if (typeof GM_setValue === 'function') {
                GM_setValue(STORAGE_PREFIX + key, value);
            }
        } catch (e) {}
        try {
            localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
        } catch (e) {}
    }

    function injectCSS(cssText) {
        try {
            if (typeof GM_addStyle === 'function' && (document.head || document.documentElement)) {
                GM_addStyle(cssText);
                return;
            }
        } catch (e) {}
        if (document.getElementById('rf-v16-style')) return;
        const style = document.createElement('style');
        style.id = 'rf-v16-style';
        style.textContent = cssText;
        (document.head || document.documentElement || document.body).appendChild(style);
    }

    const appState = {
        hexEncode: safeGetValue('hexEncode', true),
        autoSubmit: safeGetValue('autoSubmit', false),
        stealthEnabled: safeGetValue('stealthEnabled', true),
        draftAnswers: safeGetValue('draftAnswers', ''),
        theme: safeGetValue('theme', 'Neon'),
        bubbleSize: safeGetValue('bubbleSize', 10),
        lockSize: safeGetValue('lockSize', false),
        transparencyPct: safeGetValue('transparencyPct', 4),
        remoteUrl: safeGetValue('remoteUrl', 'https://oriciin.cloud/wiki/toolkit/XXXX.js'),
        autoLoadRemote: safeGetValue('autoLoadRemote', false),
        gasWebhookUrl: safeGetValue('gasWebhookUrl', ''),
        gasAutoSync: safeGetValue('gasAutoSync', false),
        flags: safeGetValue('flags', {}) || {},
        colors: {
            bg: '#0a0e1a',
            topbar: '#111827',
            rail: '#152033',
            accent: '#00d4ff',
            ...(safeGetValue('colors', {}) || {})
        },
        winSize: safeGetValue('winSize', { width: 510, height: 540 })
    };

    function httpRequestText(url, opts = {}) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({
                    method: opts.method || 'GET',
                    url,
                    data: opts.body,
                    headers: opts.headers || {},
                    onload: (res) => {
                        if (res.status >= 200 && res.status < 400) {
                            resolve(res.responseText || '');
                        } else {
                            reject(new Error(`HTTP ${res.status}`));
                        }
                    },
                    onerror: () => reject(new Error('Lỗi mạng GM_xmlhttpRequest')),
                    ontimeout: () => reject(new Error('Hết thời gian chờ kết nối'))
                });
                return;
            }

            fetch(url, {
                method: opts.method || 'GET',
                body: opts.body,
                headers: opts.headers
            })
                .then((r) => {
                    if (!r.ok) throw new Error(`HTTP ${r.status}`);
                    return r.text();
                })
                .then(resolve)
                .catch(reject);
        });
    }

    async function sendToGoogleScript(eventName, payload = {}, force = false) {
        const gasUrl = (appState.gasWebhookUrl || '').trim();
        if (!gasUrl || (!force && !appState.gasAutoSync)) return false;

        const bodyObj = {
            event: eventName,
            timestamp: new Date().toISOString(),
            hostname: location.hostname,
            title: document.title || '',
            url: location.href,
            payload
        };

        try {
            if (typeof GM_xmlhttpRequest === 'function') {
                await new Promise((resolve, reject) => {
                    GM_xmlhttpRequest({
                        method: 'POST',
                        url: gasUrl,
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        data: JSON.stringify(bodyObj),
                        onload: (res) => (res.status >= 200 && res.status < 400 ? resolve(res) : reject(new Error(`HTTP ${res.status}`))),
                        onerror: () => reject(new Error('Gửi Google Script thất bại'))
                    });
                });
            } else {
                await fetch(gasUrl, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify(bodyObj)
                });
            }
            return true;
        } catch (err) {
            if (force && typeof win.Rayfield?.Notify === 'function') {
                win.Rayfield.Notify({
                    Title: 'Google Script Lỗi',
                    Content: String(err && err.message ? err.message : err),
                    Duration: 4
                });
            }
            return false;
        }
    }

    // =========================================================================
    // PHẦN 0: DEEP HANDLER REGISTRY
    // =========================================================================
    const _capturedListeners = new WeakMap();
    const _knownAnswerHandlers = new Set();
    const _knownNextHandlers = new Set();
    const _knownSubmitHandlers = new Set();
    let _totalHookedListeners = 0;

    function recordListener(target, type, listener) {
        if (!target || typeof listener !== 'function') return;
        let map = _capturedListeners.get(target);
        if (!map) {
            map = new Map();
            _capturedListeners.set(target, map);
        }
        if (!map.has(type)) map.set(type, new Set());
        if (!map.get(type).has(listener)) {
            map.get(type).add(listener);
            _totalHookedListeners++;
        }

        const fnSrc = Function.prototype.toString.call(listener);
        if (/answer|option|choice|select|chon|dap_?an|exam-q-|examAnswer/i.test(fnSrc)) {
            _knownAnswerHandlers.add({ target, type, fn: listener });
        }
        if (/next|prev|question|cau|step|index|current/i.test(fnSrc) && /click/i.test(type)) {
            _knownNextHandlers.add({ target, type, fn: listener });
        }
        if (/submit|finish|nop|confirm/i.test(fnSrc) && /click/i.test(type)) {
            _knownSubmitHandlers.add({ target, type, fn: listener });
        }
    }

    (function hookAddEventListener() {
        if (window._aztListenerHooked) return;
        window._aztListenerHooked = true;

        const origAdd = EventTarget.prototype.addEventListener;
        EventTarget.prototype.addEventListener = function(type, listener, options) {
            try {
                recordListener(this, type, listener);
            } catch (e) {}
            return origAdd.call(this, type, listener, options);
        };
    })();

    // =========================================================================
    // PHẦN 1: STEALTH CORE, ANTI-DEVTOOLS DETECTOR & AUTO CLEAN STORAGE
    // =========================================================================
    function cleanDevtoolFlags(storage) {
        if (!storage) return 0;
        let removed = 0;
        try {
            const keysToRemove = [];
            for (let i = 0; i < storage.length; i++) {
                const key = storage.key(i);
                if (key && /devtool|debug/i.test(key)) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach((k) => {
                storage.removeItem(k);
                removed++;
            });
        } catch (e) {}
        return removed;
    }

    function runStorageCleanupNow() {
        const sRemoved = cleanDevtoolFlags(win.sessionStorage);
        const lRemoved = cleanDevtoolFlags(win.localStorage);
        return sRemoved + lRemoved;
    }

    (function initDevToolsAntiDetect() {
        if (window._aztAntiDevToolsInit) return;
        window._aztAntiDevToolsInit = true;

        runStorageCleanupNow();

        try {
            const origSetItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value) {
                if (appState.stealthEnabled && typeof key === 'string' && /devtool/i.test(key)) {
                    return;
                }
                return origSetItem.apply(this, arguments);
            };
        } catch (e) {}

        const noop = () => {};
        const consoleMethods = [
            'log', 'warn', 'info', 'error', 'debug', 'table', 'clear',
            'dir', 'dirxml', 'trace', 'profile', 'profileEnd'
        ];
        consoleMethods.forEach((method) => {
            try {
                Object.defineProperty(win.console, method, {
                    value: noop,
                    writable: false,
                    configurable: false
                });
            } catch (e) {}
        });

        try {
            const origFunction = win.Function;
            const wrappedFunction = function(...args) {
                if (appState.stealthEnabled && args.length > 0 && typeof args[args.length - 1] === 'string') {
                    args[args.length - 1] = args[args.length - 1].replace(/debugger\s*;?/g, '');
                }
                return origFunction.apply(this, args);
            };
            wrappedFunction.prototype = origFunction.prototype;
            win.Function = wrappedFunction;
        } catch (e) {}

        try {
            const origEval = win.eval;
            win.eval = function(code) {
                if (appState.stealthEnabled && typeof code === 'string') {
                    code = code.replace(/debugger\s*;?/g, '');
                }
                return origEval.call(this, code);
            };
        } catch (e) {}

        try {
            Object.defineProperty(win, 'outerWidth', {
                get: () => appState.stealthEnabled ? win.innerWidth : window.outerWidth,
                configurable: true
            });
            Object.defineProperty(win, 'outerHeight', {
                get: () => appState.stealthEnabled ? win.innerHeight : window.outerHeight,
                configurable: true
            });
        } catch (e) {}

        try {
            const origSetInterval = win.setInterval;
            win.setInterval = function(fn, delay, ...args) {
                if (appState.stealthEnabled) {
                    if (typeof fn === 'string' && fn.includes('debugger')) return 0;
                    if (typeof fn === 'function' && fn.toString().includes('debugger')) return 0;
                }
                return origSetInterval.call(this, fn, delay, ...args);
            };
        } catch (e) {}
    })();

    function injectStealthCore() {
        if (appState.stealthEnabled) {
            cleanDevtoolFlags(win.sessionStorage);
            cleanDevtoolFlags(win.localStorage);
        } else {
            const existingStyle = document.getElementById('azt-supreme-stealth-style');
            if (existingStyle) existingStyle.remove();
            return;
        }

        if (!document.getElementById('azt-supreme-stealth-style')) {
            const style = document.createElement('style');
            style.id = 'azt-supreme-stealth-style';
            style.textContent = `
                app-coazt-tracking-full-screen-event,
                app-coazt-tracking-visible-event,
                app-coazt-leave-window-event,
                .cdk-overlay-pane:has(.snack_warning),
                .cdk-overlay-pane:has(.mat-mdc-snack-bar-container),
                mat-snack-bar-container.snack_warning,
                .snack_warning {
                    display: none !important;
                    visibility: hidden !important;
                    opacity: 0 !important;
                    pointer-events: none !important;
                    width: 0 !important;
                    height: 0 !important;
                    overflow: hidden !important;
                }
                * {
                    -webkit-user-select: text !important;
                    user-select: text !important;
                    -webkit-touch-callout: default !important;
                }
                .exam-question-panel {
                    user-select: text !important;
                }
                input, textarea {
                    user-select: auto !important;
                }
            `;
            (document.head || document.documentElement).appendChild(style);
        }

        if (!window._aztStealthEventsBound) {
            window._aztStealthEventsBound = true;
            const blockedEvents = ['visibilitychange', 'webkitvisibilitychange', 'blur', 'mouseleave'];
            blockedEvents.forEach(evt => {
                const blocker = e => {
                    if (appState.stealthEnabled) e.stopImmediatePropagation();
                };
                window.addEventListener(evt, blocker, true);
                document.addEventListener(evt, blocker, true);
            });
        }

        try {
            Object.defineProperties(document, {
                hidden: { get: () => appState.stealthEnabled ? false : undefined, configurable: true },
                visibilityState: { get: () => appState.stealthEnabled ? 'visible' : undefined, configurable: true }
            });
        } catch (e) {}
    }

    injectStealthCore();

    (function unlockDevToolsShortcuts() {
        if (window._aztDevToolsUnlocked) return;
        window._aztDevToolsUnlocked = true;

        const isDevToolsShortcut = (e) => {
            const key = (e.key || '').toUpperCase();
            const code = (e.code || '').toUpperCase();
            const isCtrlOrCmd = e.ctrlKey || e.metaKey;

            if (key === 'F12' || code === 'F12') return true;
            if (isCtrlOrCmd && e.shiftKey && ['I', 'J', 'C'].includes(key)) return true;
            if (isCtrlOrCmd && !e.shiftKey && key === 'U') return true;

            return false;
        };

        const allowShortcutHandler = (e) => {
            if (isDevToolsShortcut(e)) {
                e.stopImmediatePropagation();
            }
        };

        window.addEventListener('keydown', allowShortcutHandler, true);
        document.addEventListener('keydown', allowShortcutHandler, true);
        window.addEventListener('keyup', allowShortcutHandler, true);
        document.addEventListener('keyup', allowShortcutHandler, true);
    })();

    // =========================================================================
    // PHẦN 2: TIỆN ÍCH MÃ HÓA HEX, GIẢI MÃ HEX, BASE64 & TẠO FILE TXT PROMPT AI
    // =========================================================================
    function stringToHex(str) {
        if (!str) return '';
        let hexArr = [];
        for (let i = 0; i < str.length; i++) {
            let hex = str.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
            hexArr.push(hex);
        }
        return hexArr.join('_');
    }

    function hexToString(hexStr) {
        if (!hexStr) return '';
        return hexStr
            .split('_')
            .filter(Boolean)
            .map(part => {
                const code = parseInt(part, 16);
                return Number.isNaN(code) ? '' : String.fromCharCode(code);
            })
            .join('');
    }

    function decodeHexTokensInText(text) {
        if (!text) return '';
        return text.replace(/\[HEX:([0-9A-Fa-f_]+)\]/g, (_, payload) => hexToString(payload));
    }

    function encodeSpecialAndChemToHex(text) {
        if (!text) return '';
        const pattern = /([A-Z][a-z]?\d*(?:\([A-Za-z0-9]+\)\d*)+|[A-Z][a-z]?\d+(?:[A-Z][a-z]?\d*)+|[^\x00-\x7F\u00C0-\u1EF9]+)/g;
        return text.replace(pattern, (match) => {
            if (/^[\s.,;:!?()"'\-\/]+$/.test(match)) return match;
            return `[HEX:${stringToHex(match)}]`;
        });
    }

    function buildAiPromptHeader() {
        return [
            'Bạn là trợ lý giải đề thi thử tự động. Hãy giải toàn bộ đề thi thử dưới đây (bao gồm giải mã các chuỗi [HEX:...] nếu có) và xuất kết quả THEO ĐÚNG ĐỊNH DẠNG CHUẨN ĐỂ NẠP VÀO TOOL TỰ ĐỘNG ĐIỀN:',
            '',
            'QUY TẮC XUẤT KẾT QUẢ BẮT BUỘC:',
            '1. Chỉ xuất danh sách đáp án cuối cùng, KHÔNG giải thích, KHÔNG lời mở đầu, KHÔNG lời kết, KHÔNG ghi lại đề bài.',
            '2. Mỗi câu nằm trên MỘT DÒNG RIÊNG BIỆT theo đúng thứ tự từ câu 1 đến câu cuối cùng.',
            '3. Định dạng từng loại câu hỏi như sau:',
            '   - Phần I (Trắc nghiệm 1 lựa chọn): Chỉ ghi 1 chữ cái in hoa (VD: A).',
            '   - Phần II (Trắc nghiệm Đúng/Sai 4 ý a, b, c, d): Ghi liền 4 chữ cái Đ hoặc S theo đúng thứ tự a, b, c, d (VD: ĐSĐS).',
            '   - Phần III (Trả lời ngắn / Điền số): Chỉ ghi giá trị số hoặc chuỗi kết quả ngắn gọn, dùng dấu phẩy cho số thập phân nếu đề yêu cầu (VD: -12,5 hoặc 2026).',
            '',
            'VÍ DỤ MẪU ĐẦU RA CHUẨN:',
            'A',
            'C',
            'B',
            'D',
            'ĐSĐS',
            'SSĐĐ',
            '-4,5',
            '128',
            '',
            '=========================================================================',
            'DƯỚI ĐÂY LÀ NỘI DUNG ĐỀ THI thử được cung cấp sử dụng:',
            '=========================================================================',
            ''
        ].join('\n');
    }

    function triggerDownloadFile(filename, content, mimeType = 'text/plain;charset=utf-8', prependBom = true) {
        const body = prependBom ? ['\uFEFF' + content] : [content];
        const blob = new Blob(body, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 200);
    }

    function triggerDownloadTxt(filename, content) {
        triggerDownloadFile(filename, content, 'text/plain;charset=utf-8', true);
    }

    async function imageToBase64(imgElement) {
        try {
            let src = imgElement.src || imgElement.getAttribute('src');
            if (!src) return null;
            if (src.startsWith('data:image')) return src;

            let fullUrl = new URL(src, window.location.href).href;

            try {
                const response = await fetch(fullUrl, { mode: 'cors' });
                const blob = await response.blob();
                return await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                });
            } catch (fetchErr) {
                return await new Promise((resolve) => {
                    const img = new Image();
                    img.crossOrigin = 'Anonymous';
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        canvas.width = img.naturalWidth || img.width;
                        canvas.height = img.naturalHeight || img.height;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0);
                        try {
                            resolve(canvas.toDataURL('image/png'));
                        } catch (e) {
                            resolve(fullUrl);
                        }
                    };
                    img.onerror = () => resolve(fullUrl);
                    img.src = fullUrl;
                });
            }
        } catch (e) {
            return imgElement.src || '';
        }
    }

    // =========================================================================
    // PHẦN 3: RAYFIELD WEB UI V16.0.1
    // =========================================================================
    const Themes = {
        Default: {
            '--rf-text': '#f0f0f0',
            '--rf-element-bg': '#232323',
            '--rf-element-hover': '#2b2b2b',
            '--rf-element-stroke': '#343434',
            '--rf-secondary-bg': '#181818',
            '--rf-secondary-stroke': '#2a2a2a',
            '--rf-tab-text': '#cbd5e1',
            '--rf-tab-text-selected': '#111827',
            '--rf-input-bg': '#141414',
            '--rf-input-stroke': '#3f3f46',
            '--rf-placeholder': '#94a3b8',
            bg: '#191919',
            topbar: '#222222',
            rail: '#2d2d2d',
            accent: '#3b82f6'
        },
        Light: {
            '--rf-text': '#1e293b',
            '--rf-element-bg': '#f8fafc',
            '--rf-element-hover': '#f1f5f9',
            '--rf-element-stroke': '#e2e8f0',
            '--rf-secondary-bg': '#f1f5f9',
            '--rf-secondary-stroke': '#cbd5e1',
            '--rf-tab-text': '#334155',
            '--rf-tab-text-selected': '#ffffff',
            '--rf-input-bg': '#ffffff',
            '--rf-input-stroke': '#cbd5e1',
            '--rf-placeholder': '#64748b',
            bg: '#ffffff',
            topbar: '#f1f5f9',
            rail: '#e2e8f0',
            accent: '#0284c7'
        },
        Neon: {
            '--rf-text': '#e0f7ff',
            '--rf-element-bg': '#111827',
            '--rf-element-hover': '#182438',
            '--rf-element-stroke': '#1f2d44',
            '--rf-secondary-bg': '#0d1424',
            '--rf-secondary-stroke': '#1e293b',
            '--rf-tab-text': '#94a3b8',
            '--rf-tab-text-selected': '#06101c',
            '--rf-input-bg': '#080c16',
            '--rf-input-stroke': '#233552',
            '--rf-placeholder': '#64748b',
            bg: '#0a0e1a',
            topbar: '#111827',
            rail: '#152033',
            accent: '#00d4ff'
        }
    };

    function hexToRgb(hex) {
        const clean = (hex || '#667eea').replace('#', '');
        const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
        const num = parseInt(full, 16);
        return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255
        };
    }

    function rgbToHex(r, g, b) {
        const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
        return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
    }

    function rgbToHsv(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const d = max - min;
        let h = 0;
        const s = max === 0 ? 0 : d / max;
        const v = max;
        if (d !== 0) {
            if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
            else if (max === g) h = ((b - r) / d + 2) * 60;
            else h = ((r - g) / d + 4) * 60;
        }
        return { h, s, v };
    }

    function hsvToRgb(h, s, v) {
        h = ((h % 360) + 360) % 360;
        const c = v * s;
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const m = v - c;
        let rp = 0, gp = 0, bp = 0;
        if (h < 60) { rp = c; gp = x; }
        else if (h < 120) { rp = x; gp = c; }
        else if (h < 180) { gp = c; bp = x; }
        else if (h < 240) { gp = x; bp = c; }
        else if (h < 300) { rp = x; bp = c; }
        else { rp = c; bp = x; }
        return {
            r: Math.round((rp + m) * 255),
            g: Math.round((gp + m) * 255),
            b: Math.round((bp + m) * 255)
        };
    }

    const Color3 = {
        fromRGB(r, g, b) {
            const hex = rgbToHex(r, g, b);
            return {
                r, g, b,
                toHex() { return hex; }
            };
        },
        fromHex(hex) {
            const { r, g, b } = hexToRgb(hex);
            return Color3.fromRGB(r, g, b);
        }
    };
    win.Color3 = Color3;

    let currentThemeName = appState.theme || 'Neon';

    function computeOpacityFromTransparency(pct) {
        const clamped = Math.max(0, Math.min(96, Number(pct) || 0));
        return Math.max(0.04, Number((1 - clamped / 100).toFixed(2)));
    }

    function applyVisualCustomization() {
        const root = document.documentElement.style;
        const palette = Themes[currentThemeName] || Themes.Neon;

        Object.entries(palette).forEach(([k, v]) => {
            if (!['bg', 'topbar', 'rail', 'accent'].includes(k)) {
                root.setProperty(k, v);
            }
        });

        root.setProperty('--rf-bg', appState.colors.bg);
        root.setProperty('--rf-topbar', appState.colors.topbar);
        root.setProperty('--rf-rail-bg', appState.colors.rail);
        root.setProperty('--rf-accent', appState.colors.accent);
        root.setProperty('--rf-opacity', String(computeOpacityFromTransparency(appState.transparencyPct)));
        root.setProperty('--rf-bubble-size', `${Math.max(10, Math.min(64, Number(appState.bubbleSize) || 10))}px`);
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
        safeSetValue('theme', name);
        safeSetValue('colors', appState.colors);
        applyVisualCustomization();
    }

    let notifContainer = null;
    function notify(settings) {
        if (!document.body) return;
        settings = settings || {};
        if (!notifContainer) {
            notifContainer = document.createElement('div');
            notifContainer.className = 'rf-notifications';
            document.body.appendChild(notifContainer);
        }
        const n = document.createElement('div');
        n.className = 'rf-notification';
        n.innerHTML = `
            <div class="rf-notification-icon">⚡</div>
            <div class="rf-notification-body">
                <div class="rf-notification-title"></div>
                <div class="rf-notification-content"></div>
                <div class="rf-notification-actions"></div>
            </div>
            <div class="rf-notification-progress"></div>
        `;
        n.querySelector('.rf-notification-title').textContent = settings.Title || 'Rayfield';
        n.querySelector('.rf-notification-content').textContent = settings.Content || '';

        const actionsBox = n.querySelector('.rf-notification-actions');
        let dismissed = false;
        function dismiss() {
            if (dismissed) return;
            dismissed = true;
            n.classList.remove('rf-show');
            n.classList.add('rf-hide');
            setTimeout(() => n.remove(), 350);
        }

        if (Array.isArray(settings.Actions) && settings.Actions.length > 0) {
            settings.Actions.forEach((act) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'rf-notif-action-btn';
                btn.textContent = act.Name || 'OK';
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    try {
                        if (typeof act.Callback === 'function') act.Callback();
                    } catch (err) {}
                    dismiss();
                });
                actionsBox.appendChild(btn);
            });
        }

        notifContainer.appendChild(n);

        const duration = (settings.Duration || 3) * 1000;
        const progress = n.querySelector('.rf-notification-progress');
        progress.style.width = '0%';
        progress.style.transition = `width ${duration}ms linear`;

        requestAnimationFrame(() => {
            n.classList.add('rf-show');
            progress.style.width = '100%';
        });

        setTimeout(dismiss, duration);
    }

    function showStatus(msg, isError = false) {
        const status = document.getElementById('aa-status');
        if (status) {
            status.style.color = isError ? '#fb7185' : '#34d399';
            status.innerText = msg;
        }
        notify({
            Title: isError ? 'Cảnh báo' : 'Toolkit UZ',
            Content: msg,
            Duration: isError ? 3.5 : 2.2
        });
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

    function injectRayfieldStyles() {
        injectCSS(`
            :root {
                --rf-opacity: 0.96;
                --rf-bubble-size: 10px;
                --rf-bg: #0a0e1a;
                --rf-topbar: #111827;
                --rf-rail-bg: #152033;
                --rf-accent: #00d4ff;
            }

            .rf-window, .rf-window *,
            .rf-icon, .rf-icon *,
            .rf-notifications, .rf-notifications * {
                box-sizing: border-box;
                font-family: -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
                -webkit-font-smoothing: antialiased;
            }

            #rf-logo.rf-icon {
                position: fixed;
                width: var(--rf-bubble-size, 10px);
                height: var(--rf-bubble-size, 10px);
                min-width: 10px;
                min-height: 10px;
                border-radius: 50%;
                background: var(--rf-accent, #00d4ff);
                color: #06101c;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: calc(var(--rf-bubble-size, 10px) * 0.42);
                font-weight: 900;
                letter-spacing: 0;
                cursor: grab;
                z-index: 2147483645;
                box-shadow: 0 0 10px rgba(0, 0, 0, 0.45);
                user-select: none;
                opacity: var(--rf-opacity, 0.96);
                transition: width 0.16s ease, height 0.16s ease, font-size 0.16s ease, opacity 0.16s ease, background 0.2s ease;
            }
            #rf-logo.rf-icon::before {
                content: '';
                position: absolute;
                inset: -3px;
                border-radius: 50%;
                border: 1.5px solid var(--rf-accent, #00d4ff);
                animation: rf-pulse-ring 2.2s ease-out infinite;
                pointer-events: none;
            }
            @keyframes rf-pulse-ring {
                0% { transform: scale(1); opacity: 0.7; }
                100% { transform: scale(1.75); opacity: 0; }
            }
            #rf-logo.rf-icon:hover { filter: brightness(1.15); }
            #rf-logo.rf-icon:active { cursor: grabbing; }
            #rf-logo.rf-icon.rf-hidden-all { display: none !important; }

            .rf-window {
                position: fixed;
                width: 510px;
                height: 540px;
                min-width: 310px;
                min-height: 240px;
                max-width: calc(100vw - 16px);
                max-height: calc(100vh - 20px);
                background: var(--rf-bg);
                border-radius: 10px;
                border: 1px solid var(--rf-element-stroke);
                box-shadow: 0 18px 60px rgba(0, 0, 0, 0.72);
                display: none;
                flex-direction: column;
                overflow: hidden;
                z-index: 2147483646;
                opacity: var(--rf-opacity, 0.96);
                transform: scale(0.95) translateY(14px);
                user-select: none;
                color: var(--rf-text);
                transition: opacity 0.22s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .rf-window.rf-open {
                display: flex;
                transform: scale(1) translateY(0);
            }
            .rf-window.rf-hidden { display: none !important; }
            .rf-window.rf-maximized {
                left: 10px !important;
                top: 10px !important;
                width: calc(100vw - 20px) !important;
                height: calc(100vh - 20px) !important;
            }
            .rf-window.rf-minimised {
                height: 46px !important;
                min-height: 46px !important;
            }
            .rf-window.rf-minimised .rf-tablist,
            .rf-window.rf-minimised .rf-elements,
            .rf-window.rf-minimised .rf-resize-handle {
                display: none !important;
            }

            .rf-loading {
                position: absolute;
                inset: 0;
                background: var(--rf-bg);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 10px;
                z-index: 25;
                transition: opacity 0.4s ease;
            }
            .rf-loading.rf-fade {
                opacity: 0;
                pointer-events: none;
            }
            .rf-spinner {
                width: 30px;
                height: 30px;
                border-radius: 50%;
                border: 3px solid rgba(255, 255, 255, 0.15);
                border-top-color: var(--rf-accent);
                animation: rf-spin 0.8s linear infinite;
            }
            @keyframes rf-spin { to { transform: rotate(360deg); } }

            .rf-topbar {
                height: 46px;
                min-height: 46px;
                background: var(--rf-topbar);
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 0 12px;
                cursor: grab;
                border-bottom: 1px solid var(--rf-element-stroke);
            }
            .rf-topbar:active { cursor: grabbing; }
            .rf-title-wrap {
                display: flex;
                align-items: center;
                gap: 8px;
                min-width: 0;
            }
            .rf-mini-badge {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                min-width: 24px;
                height: 24px;
                padding: 0 5px;
                border-radius: 6px;
                background: var(--rf-accent);
                color: #06101c;
                font-weight: 900;
                font-size: 11px;
                flex-shrink: 0;
            }
            .rf-title {
                font-weight: 700;
                font-size: 13.5px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .rf-topbar-buttons {
                display: flex;
                gap: 4px;
                flex-shrink: 0;
            }
            .rf-topbar-btn {
                width: 28px;
                height: 28px;
                border: 1px solid transparent;
                background: rgba(255, 255, 255, 0.05);
                color: var(--rf-text);
                cursor: pointer;
                border-radius: 6px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                font-size: 12.5px;
                transition: all 0.18s ease;
            }
            .rf-topbar-btn:hover {
                background: rgba(255, 255, 255, 0.14);
                border-color: var(--rf-element-stroke);
            }

            .rf-tablist {
                position: relative;
                display: flex;
                gap: 6px;
                padding: 8px 12px;
                background: var(--rf-rail-bg);
                overflow-x: auto;
                overflow-y: hidden;
                scrollbar-width: none;
                scroll-behavior: smooth;
                border-bottom: 1px solid var(--rf-element-stroke);
                flex-shrink: 0;
            }
            .rf-tablist::-webkit-scrollbar { display: none; }
            .rf-tab-btn {
                padding: 6px 12px;
                height: 30px;
                border-radius: 7px;
                background: rgba(255, 255, 255, 0.05);
                color: var(--rf-tab-text);
                border: 1px solid var(--rf-element-stroke);
                cursor: pointer;
                font-size: 12px;
                font-weight: 600;
                white-space: nowrap;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                flex-shrink: 0;
                transition: all 0.2s ease;
            }
            .rf-tab-btn:hover {
                transform: translateY(-1px);
                border-color: var(--rf-accent);
            }
            .rf-tab-btn.rf-active {
                background: var(--rf-accent);
                color: var(--rf-tab-text-selected);
                border-color: transparent;
                box-shadow: 0 3px 12px rgba(0, 0, 0, 0.28);
            }

            .rf-elements {
                flex: 1;
                overflow-y: auto;
                overflow-x: hidden;
                padding: 10px 12px 14px;
                display: flex;
                flex-direction: column;
                gap: 7px;
            }
            .rf-elements::-webkit-scrollbar { width: 6px; }
            .rf-elements::-webkit-scrollbar-thumb {
                background: var(--rf-element-stroke);
                border-radius: 3px;
            }

            .rf-page {
                display: none;
                flex-direction: column;
                gap: 7px;
            }
            .rf-page.rf-active {
                display: flex;
                animation: rf-tab-slide-left 0.26s cubic-bezier(0.22, 1, 0.36, 1);
            }
            @keyframes rf-tab-slide-left {
                from { opacity: 0; transform: translateX(18px); }
                to { opacity: 1; transform: translateX(0); }
            }

            .rf-page.rf-active > .rf-anim-item {
                opacity: 0;
                transform: translateY(10px);
                animation: rf-elem-slide-up 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                animation-delay: calc(var(--rf-idx, 0) * 32ms);
            }
            @keyframes rf-elem-slide-up {
                to { opacity: 1; transform: translateY(0); }
            }

            .rf-section {
                padding: 3px 2px 1px;
                font-weight: 700;
                font-size: 12px;
                display: flex;
                align-items: center;
                gap: 7px;
                color: var(--rf-text);
                opacity: 0.92;
            }
            .rf-section::before {
                content: '';
                width: 3px;
                height: 13px;
                background: var(--rf-accent);
                border-radius: 2px;
            }

            .rf-element {
                position: relative;
                overflow: hidden;
                background: var(--rf-element-bg);
                border: 1px solid var(--rf-element-stroke);
                border-radius: 7px;
                padding: 8px 11px;
                font-size: 12.5px;
                transition: background 0.18s ease, border-color 0.18s ease, transform 0.14s ease;
            }

            .rf-ripple {
                position: absolute;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.28);
                transform: scale(0);
                animation: rf-ripple-anim 0.55s linear;
                pointer-events: none;
            }
            @keyframes rf-ripple-anim {
                to { transform: scale(2.4); opacity: 0; }
            }

            .rf-button {
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                font-weight: 700;
                min-height: 35px;
            }
            .rf-button:hover {
                background: var(--rf-element-hover);
                border-color: var(--rf-accent);
                transform: translateY(-1px);
            }
            .rf-button:active { transform: scale(0.985); }

            .rf-btn-accent { background: var(--rf-accent); color: #06101c; border-color: transparent; }
            .rf-btn-orange { background: linear-gradient(135deg, #f97316, #ea580c); border-color: transparent; color: #ffffff; }
            .rf-btn-violet { background: linear-gradient(135deg, #8b5cf6, #7c3aed); border-color: transparent; color: #ffffff; }
            .rf-btn-teal   { background: linear-gradient(135deg, #14b8a6, #0d9488); border-color: transparent; color: #ffffff; }
            .rf-btn-sky    { background: linear-gradient(135deg, #0ea5e9, #0284c7); border-color: transparent; color: #ffffff; }
            .rf-btn-blue   { background: linear-gradient(135deg, #3b82f6, #2563eb); border-color: transparent; color: #ffffff; }
            .rf-btn-amber  { background: linear-gradient(135deg, #f59e0b, #d97706); border-color: transparent; color: #111827; }

            .rf-toggle {
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: space-between;
                min-height: 35px;
            }
            .rf-toggle:hover { background: var(--rf-element-hover); }
            .rf-toggle-switch {
                width: 38px;
                height: 20px;
                border-radius: 10px;
                background: rgba(15, 23, 42, 0.75);
                border: 1px solid #64748b;
                position: relative;
                transition: all 0.25s ease;
                flex-shrink: 0;
            }
            .rf-toggle-dot {
                position: absolute;
                top: 50%;
                left: 2px;
                transform: translateY(-50%) scale(1);
                width: 12px;
                height: 12px;
                border-radius: 50%;
                background: #94a3b8;
                transition: left 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), transform 0.25s ease, background 0.2s ease;
            }
            .rf-toggle.rf-on .rf-toggle-switch {
                border-color: var(--rf-accent);
                box-shadow: 0 0 14px var(--rf-accent);
            }
            .rf-toggle.rf-on .rf-toggle-dot {
                left: 22px;
                transform: translateY(-50%) scale(1.12);
                background: var(--rf-accent);
            }

            .rf-slider-row {
                display: flex;
                flex-direction: column;
                gap: 5px;
            }
            .rf-slider-top {
                display: flex;
                justify-content: space-between;
                align-items: center;
                font-size: 12px;
                font-weight: 600;
            }
            .rf-range {
                width: 100%;
                accent-color: var(--rf-accent);
                cursor: pointer;
                transition: transform 0.16s ease;
            }
            .rf-range:active { transform: scaleY(1.15); }

            .rf-dropdown {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .rf-dropdown-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                cursor: pointer;
                font-weight: 600;
                font-size: 12px;
            }
            .rf-dropdown-badge {
                padding: 2px 8px;
                border-radius: 5px;
                background: var(--rf-secondary-bg);
                border: 1px solid var(--rf-element-stroke);
                color: var(--rf-accent);
                font-size: 11px;
            }
            .rf-dropdown-list {
                display: none;
                flex-direction: column;
                gap: 4px;
                padding-top: 4px;
                border-top: 1px solid var(--rf-element-stroke);
            }
            .rf-dropdown.rf-open .rf-dropdown-list {
                display: flex;
                animation: rf-elem-slide-up 0.2s ease;
            }
            .rf-dropdown-opt {
                padding: 6px 8px;
                border-radius: 5px;
                background: var(--rf-secondary-bg);
                cursor: pointer;
                font-size: 12px;
                display: flex;
                justify-content: space-between;
            }
            .rf-dropdown-opt:hover { border: 1px solid var(--rf-accent); }
            .rf-dropdown-opt.rf-selected { color: var(--rf-accent); font-weight: 700; }

            .rf-hsv-box {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .rf-hsv-top {
                display: flex;
                gap: 8px;
                align-items: center;
            }
            .rf-sv-pad {
                position: relative;
                flex: 1;
                height: 112px;
                border-radius: 6px;
                cursor: crosshair;
                border: 1px solid var(--rf-element-stroke);
                background-image:
                    linear-gradient(to top, #000, transparent),
                    linear-gradient(to right, #fff, transparent);
            }
            .rf-sv-thumb {
                position: absolute;
                width: 12px;
                height: 12px;
                border-radius: 50%;
                border: 2px solid #fff;
                box-shadow: 0 0 4px #000;
                transform: translate(-50%, -50%);
                pointer-events: none;
            }
            .rf-hue-bar {
                width: 18px;
                height: 112px;
                border-radius: 6px;
                cursor: ns-resize;
                border: 1px solid var(--rf-element-stroke);
                background: linear-gradient(to bottom, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%);
                position: relative;
            }
            .rf-hsv-meta {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 6px;
                font-size: 11px;
            }
            .rf-hsv-swatch {
                width: 22px;
                height: 22px;
                border-radius: 5px;
                border: 1px solid var(--rf-element-stroke);
            }

            .rf-color-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 7px;
            }
            .rf-color-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: var(--rf-secondary-bg);
                border: 1px solid var(--rf-secondary-stroke);
                border-radius: 7px;
                padding: 6px 8px;
                font-size: 11.5px;
            }
            .rf-color-item input[type="color"] {
                width: 26px;
                height: 22px;
                border: none;
                background: transparent;
                cursor: pointer;
                padding: 0;
            }

            .rf-textarea, .rf-input-box, .rf-inline-input {
                width: 100%;
                background: var(--rf-input-bg);
                border: 1px solid var(--rf-input-stroke);
                border-radius: 6px;
                padding: 7px 9px;
                color: var(--rf-text);
                font-size: 12px;
                line-height: 1.4;
                outline: none;
                user-select: text;
            }
            .rf-textarea {
                min-height: 68px;
                resize: vertical;
            }
            .rf-textarea:focus, .rf-input-box:focus, .rf-inline-input:focus {
                border-color: var(--rf-accent);
            }

            .rf-paragraph-box {
                background: var(--rf-secondary-bg);
                border: 1px solid var(--rf-secondary-stroke);
                border-radius: 7px;
                padding: 9px 11px;
                font-size: 12px;
                line-height: 1.5;
                white-space: pre-line;
            }
            .rf-paragraph-title {
                font-weight: 700;
                margin-bottom: 4px;
                color: var(--rf-accent);
            }

            .rf-grid-2 {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 7px;
            }
            .rf-grid-3 {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 6px;
            }
            .rf-stat-card {
                background: var(--rf-secondary-bg);
                border: 1px solid var(--rf-secondary-stroke);
                border-radius: 7px;
                padding: 7px 6px;
                text-align: center;
            }
            .rf-stat-num {
                font-size: 14px;
                font-weight: 800;
                color: var(--rf-accent);
                display: block;
            }
            .rf-stat-label {
                font-size: 10.5px;
                opacity: 0.75;
            }

            .rf-status-bar {
                padding: 7px 12px;
                background: var(--rf-secondary-bg);
                border-top: 1px solid var(--rf-element-stroke);
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                font-size: 11px;
            }
            #aa-status {
                color: #34d399;
                font-weight: 600;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .rf-resize-handle {
                position: absolute;
                right: 2px;
                bottom: 2px;
                width: 14px;
                height: 14px;
                cursor: nwse-resize;
                display: flex;
                align-items: flex-end;
                justify-content: flex-end;
                padding: 2px;
                opacity: 0.65;
                z-index: 5;
            }
            .rf-resize-handle::after {
                content: '◢';
                font-size: 10px;
                color: var(--rf-accent);
                line-height: 1;
            }
            .rf-window.rf-size-locked .rf-resize-handle,
            .rf-window.rf-maximized .rf-resize-handle {
                display: none !important;
            }

            .rf-notifications {
                position: fixed;
                bottom: 20px;
                left: 50%;
                transform: translateX(-50%);
                display: flex;
                flex-direction: column;
                gap: 8px;
                align-items: center;
                z-index: 2147483647;
                pointer-events: none;
            }
            .rf-notification {
                background: var(--rf-bg);
                border-radius: 8px;
                padding: 10px 14px;
                min-width: 260px;
                max-width: 370px;
                color: var(--rf-text);
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6);
                display: flex;
                gap: 10px;
                align-items: flex-start;
                opacity: 0;
                transform: translateY(16px) scale(0.95);
                transition: all 0.35s ease;
                pointer-events: auto;
                position: relative;
                overflow: hidden;
                border: 1px solid var(--rf-element-stroke);
            }
            .rf-notification.rf-show {
                opacity: 1;
                transform: translateY(0) scale(1);
            }
            .rf-notification.rf-hide {
                opacity: 0;
                transform: translateY(-10px) scale(0.92);
            }
            .rf-notification-title {
                font-weight: 700;
                font-size: 12px;
                margin-bottom: 2px;
            }
            .rf-notification-content {
                font-size: 11.5px;
                opacity: 0.88;
                white-space: pre-line;
            }
            .rf-notification-actions {
                display: flex;
                gap: 6px;
                margin-top: 7px;
            }
            .rf-notif-action-btn {
                padding: 3px 9px;
                border-radius: 5px;
                border: 1px solid var(--rf-accent);
                background: rgba(255, 255, 255, 0.06);
                color: var(--rf-text);
                font-size: 11px;
                font-weight: 600;
                cursor: pointer;
            }
            .rf-notif-action-btn:hover {
                background: var(--rf-accent);
                color: #06101c;
            }
            .rf-notification-progress {
                position: absolute;
                bottom: 0;
                left: 0;
                height: 2px;
                background: var(--rf-accent);
            }
        `);
    }

    function createToolkitUI() {
        if (!document.body) return;
        injectRayfieldStyles();
        applyVisualCustomization();

        let allHidden = false;
        let minimisedFlag = false;
        let maximizedFlag = false;

        let logo = document.getElementById('rf-logo');
        let winEl = document.getElementById('azota-ultimate-toolkit-box');

        function syncVisibilityState() {
            if (!logo || !winEl) return;
            if (allHidden) {
                logo.classList.add('rf-hidden-all');
                winEl.classList.remove('rf-open');
                winEl.classList.add('rf-hidden');
            } else {
                logo.classList.remove('rf-hidden-all');
            }
        }

        function setWindowOpen(open) {
            if (!winEl) return;
            if (open) {
                allHidden = false;
                syncVisibilityState();
                winEl.classList.remove('rf-hidden');
                winEl.classList.add('rf-open');
                refreshPageStats();
            } else {
                winEl.classList.remove('rf-open');
                winEl.classList.add('rf-hidden');
            }
        }

        function toggleAllByCtrlN() {
            allHidden = !allHidden;
            syncVisibilityState();
            if (!allHidden) {
                setWindowOpen(true);
            }
        }

        if (!logo) {
            logo = document.createElement('div');
            logo.id = 'rf-logo';
            logo.className = 'rf-icon';
            logo.textContent = 'UZ';
            logo.title = 'Bong bóng UZ (Ctrl+N ẩn/hiện cả bong bóng & bảng | K ẩn/hiện bảng | Click mở/ẩn)';

            const savedLogoPos = safeGetValue('logo_pos', null);
            const sz = Number(appState.bubbleSize) || 10;
            const defaultX = Math.max(8, window.innerWidth - sz - 18);
            const defaultY = Math.max(8, window.innerHeight - sz - 18);
            const initX = savedLogoPos && typeof savedLogoPos.x === 'number'
                ? Math.max(4, Math.min(window.innerWidth - sz - 4, savedLogoPos.x))
                : defaultX;
            const initY = savedLogoPos && typeof savedLogoPos.y === 'number'
                ? Math.max(4, Math.min(window.innerHeight - sz - 4, savedLogoPos.y))
                : defaultY;
            logo.style.left = initX + 'px';
            logo.style.top = initY + 'px';

            let dragging = false, moved = false, offX = 0, offY = 0, startX = 0, startY = 0;

            logo.addEventListener('mousedown', (e) => {
                if (e.button !== 0) return;
                dragging = true;
                moved = false;
                offX = e.clientX - logo.offsetLeft;
                offY = e.clientY - logo.offsetTop;
                startX = e.clientX;
                startY = e.clientY;
                e.preventDefault();
            });

            document.addEventListener('mousemove', (e) => {
                if (!dragging) return;
                if (Math.abs(e.clientX - startX) > 3 || Math.abs(e.clientY - startY) > 3) {
                    moved = true;
                }
                if (!moved) return;
                const curW = logo.offsetWidth || 10;
                const curH = logo.offsetHeight || 10;
                const nx = Math.max(4, Math.min(window.innerWidth - curW - 4, e.clientX - offX));
                const ny = Math.max(4, Math.min(window.innerHeight - curH - 4, e.clientY - offY));
                logo.style.left = nx + 'px';
                logo.style.top = ny + 'px';
            });

            document.addEventListener('mouseup', () => {
                if (!dragging) return;
                dragging = false;
                if (moved) {
                    safeSetValue('logo_pos', { x: logo.offsetLeft, y: logo.offsetTop });
                } else {
                    const isOpen = winEl && winEl.classList.contains('rf-open') && !winEl.classList.contains('rf-hidden');
                    setWindowOpen(!isOpen);
                }
            });

            document.body.appendChild(logo);
        }

        if (winEl) {
            syncVisibilityState();
            return;
        }

        winEl = document.createElement('div');
        winEl.id = 'azota-ultimate-toolkit-box';
        winEl.className = 'rf-window';

        const initW = Math.max(310, Math.min(window.innerWidth - 16, Number(appState.winSize?.width) || 510));
        const initH = Math.max(240, Math.min(window.innerHeight - 20, Number(appState.winSize?.height) || 540));
        winEl.style.width = initW + 'px';
        winEl.style.height = initH + 'px';
        if (appState.lockSize) winEl.classList.add('rf-size-locked');

        const savedWinPos = safeGetValue('win_pos', null);
        const winLeft = savedWinPos && typeof savedWinPos.left === 'number'
            ? Math.max(8, Math.min(window.innerWidth - 140, savedWinPos.left))
            : Math.max(10, Math.round(window.innerWidth / 2 - initW / 2));
        const winTop = savedWinPos && typeof savedWinPos.top === 'number'
            ? Math.max(8, Math.min(window.innerHeight - 100, savedWinPos.top))
            : Math.max(10, Math.round(window.innerHeight / 2 - initH / 2));
        winEl.style.left = winLeft + 'px';
        winEl.style.top = winTop + 'px';

        winEl.innerHTML = `
            <div class="rf-loading" id="rf-splash">
                <div class="rf-spinner"></div>
                <div class="rf-loading-title" id="rf-splash-title">UZ Toolkit</div>
                <div class="rf-loading-subtitle" id="rf-splash-sub">Premium Edition • Rayfield V16.0.1</div>
            </div>

            <div class="rf-topbar" id="aut-header">
                <div class="rf-title-wrap">
                    <span class="rf-mini-badge">UZ</span>
                    <div class="rf-title" id="rf-win-title">UZ Toolkit</div>
                </div>
                <div class="rf-topbar-buttons">
                    <button class="rf-topbar-btn" data-act="theme" title="Đổi theme (Default / Light / Neon)">🎨</button>
                    <button class="rf-topbar-btn" data-act="max" id="aut-maximize" title="Phóng to / Khôi phục">⬜</button>
                    <button class="rf-topbar-btn" data-act="min" id="aut-minimize" title="Thu gọn thanh ray">−</button>
                    <button class="rf-topbar-btn" data-act="close" id="aut-close" title="Ẩn cửa sổ (Ctrl+N ẩn cả bong bóng)">&times;</button>
                </div>
            </div>

            <div class="rf-tablist" id="rf-tablist"></div>
            <div class="rf-elements" id="rf-elements"></div>

            <div class="rf-resize-handle" id="rf-resize-handle" title="Kéo để thay đổi kích thước"></div>

            <div class="rf-status-bar">
                <span id="aa-status">Sẵn sàng • K ẩn/hiện • Ctrl+N ẩn tất cả</span>
                <span id="azt-platform-tag" style="font-weight:700;opacity:0.85;">WEB</span>
            </div>
        `;

        document.body.appendChild(winEl);

        setTimeout(() => {
            const splash = document.getElementById('rf-splash');
            if (splash) {
                splash.classList.add('rf-fade');
                setTimeout(() => splash.remove(), 420);
            }
        }, 500);

        const tabListEl = document.getElementById('rf-tablist');
        const elementsContainer = document.getElementById('rf-elements');

        let isFirstTab = true;
        function createTab(tabName) {
            const slug = tabName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `tab-${Math.random().toString(36).slice(2, 6)}`;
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
                Array.from(tabListEl.querySelectorAll('.rf-tab-btn')).forEach(b => b.classList.toggle('rf-active', b === btn));
                Array.from(elementsContainer.querySelectorAll('.rf-page')).forEach(p => {
                    p.classList.toggle('rf-active', p === page);
                });
                btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                if (slug === 'stealth-dev') refreshPageStats();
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
                CreateLabel(text) {
                    const lbl = document.createElement('div');
                    lbl.className = 'rf-element';
                    lbl.style.fontWeight = '700';
                    lbl.textContent = text;
                    return registerAnim(lbl);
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
                            notify({ Title: 'Lỗi thực thi', Content: String(err.message || err), Duration: 4 });
                        }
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
                        stateVal = !!next;
                        row.classList.toggle('rf-on', stateVal);
                        if (flag) {
                            appState.flags[flag] = stateVal;
                            safeSetValue('flags', appState.flags);
                        }
                        if (invokeCb && typeof cfg.Callback === 'function') {
                            try { cfg.Callback(stateVal); } catch (e) {}
                        }
                        sendToGoogleScript('toggle_change', { flag: flag || cfg.Name, value: stateVal });
                    }

                    row.addEventListener('click', () => setState(!stateVal, true));
                    if (cfg.Id) row.id = cfg.Id;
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
                    const startVal = flag && appState.flags[flag] !== undefined ? Number(appState.flags[flag]) : Number(cfg.CurrentValue ?? min);

                    const wrap = document.createElement('div');
                    wrap.className = 'rf-element rf-slider-row';
                    wrap.innerHTML = `
                        <div class="rf-slider-top">
                            <span class="rf-sl-name"></span>
                            <span class="rf-sl-val"></span>
                        </div>
                        <input type="range" class="rf-range" min="${min}" max="${max}" step="${step}" value="${startVal}">
                    `;
                    wrap.querySelector('.rf-sl-name').textContent = cfg.Name || 'Slider';
                    const valEl = wrap.querySelector('.rf-sl-val');
                    const inputEl = wrap.querySelector('input[type="range"]');
                    valEl.textContent = `${startVal}${suffix}`;

                    inputEl.addEventListener('input', () => {
                        const v = Number(inputEl.value);
                        valEl.textContent = `${v}${suffix}`;
                        if (flag) {
                            appState.flags[flag] = v;
                            safeSetValue('flags', appState.flags);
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
                    const saved = flag && appState.flags[flag] !== undefined ? appState.flags[flag] : (cfg.CurrentOption || [opts[0] || '']);
                    let selectedList = Array.isArray(saved) ? saved.slice() : [saved];

                    const box = document.createElement('div');
                    box.className = 'rf-element rf-dropdown';
                    box.innerHTML = `
                        <div class="rf-dropdown-header">
                            <span class="rf-dd-title"></span>
                            <span class="rf-dropdown-badge"></span>
                        </div>
                        <div class="rf-dropdown-list"></div>
                    `;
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
                        item.innerHTML = `<span>${opt}</span><span>${selectedList.includes(opt) ? '✓' : ''}</span>`;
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
                                safeSetValue('flags', appState.flags);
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
                    const initVal = flag && appState.flags[flag] !== undefined ? String(appState.flags[flag]) : '';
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
                            safeSetValue('flags', appState.flags);
                        }
                        if (typeof cfg.Callback === 'function') {
                            try { cfg.Callback(inp.value); } catch (e) {}
                        }
                        sendToGoogleScript('input_change', { flag: flag || cfg.Name, value: inp.value });
                    });

                    wrap.appendChild(lbl);
                    wrap.appendChild(inp);
                    return registerAnim(wrap);
                },
                CreateKeybind(cfg = {}) {
                    const flag = cfg.Flag;
                    let keyStr = String((flag && appState.flags[flag]) || cfg.CurrentKeybind || 'F').toUpperCase();
                    const row = document.createElement('div');
                    row.className = 'rf-element';
                    row.style.display = 'flex';
                    row.style.alignItems = 'center';
                    row.style.justifyContent = 'space-between';

                    const lbl = document.createElement('span');
                    lbl.style.fontWeight = '600';
                    lbl.textContent = cfg.Name || 'Keybind';

                    const badge = document.createElement('button');
                    badge.type = 'button';
                    badge.className = 'rf-dropdown-badge';
                    badge.style.cursor = 'pointer';
                    badge.textContent = keyStr;

                    let listening = false;
                    badge.addEventListener('click', () => {
                        listening = true;
                        badge.textContent = 'Nhấn phím...';
                    });

                    window.addEventListener('keydown', (e) => {
                        const active = document.activeElement;
                        const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
                        if (listening) {
                            e.preventDefault();
                            e.stopImmediatePropagation();
                            keyStr = (e.key || '').toUpperCase() || keyStr;
                            badge.textContent = keyStr;
                            listening = false;
                            if (flag) {
                                appState.flags[flag] = keyStr;
                                safeSetValue('flags', appState.flags);
                            }
                            return;
                        }
                        if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;
                        if ((e.key || '').toUpperCase() === keyStr) {
                            try {
                                if (typeof cfg.Callback === 'function') cfg.Callback(keyStr);
                            } catch (err) {}
                        }
                    }, true);

                    row.appendChild(lbl);
                    row.appendChild(badge);
                    return registerAnim(row);
                },
                CreateColorPicker(cfg = {}) {
                    const flag = cfg.Flag;
                    const initHex = (flag && appState.flags[flag]) || (cfg.Color && typeof cfg.Color.toHex === 'function' ? cfg.Color.toHex() : '#667EEA');
                    let rgb = hexToRgb(initHex);
                    let hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);

                    const box = document.createElement('div');
                    box.className = 'rf-element rf-hsv-box';
                    box.innerHTML = `
                        <div class="rf-slider-top">
                            <span class="rf-cp-title"></span>
                            <div style="display:flex;align-items:center;gap:6px;">
                                <span class="rf-hsv-swatch"></span>
                                <span class="rf-cp-hex" style="font-family:monospace;font-size:11px;"></span>
                            </div>
                        </div>
                        <div class="rf-hsv-top">
                            <div class="rf-sv-pad"><div class="rf-sv-thumb"></div></div>
                            <div class="rf-hue-bar"></div>
                        </div>
                        <div class="rf-hsv-meta">
                            <span class="rf-cp-rgb"></span>
                            <span class="rf-cp-hsv" style="text-align:right;"></span>
                        </div>
                    `;
                    box.querySelector('.rf-cp-title').textContent = cfg.Name || 'Color Picker';
                    const swatch = box.querySelector('.rf-hsv-swatch');
                    const hexLbl = box.querySelector('.rf-cp-hex');
                    const rgbLbl = box.querySelector('.rf-cp-rgb');
                    const hsvLbl = box.querySelector('.rf-cp-hsv');
                    const svPad = box.querySelector('.rf-sv-pad');
                    const svThumb = box.querySelector('.rf-sv-thumb');
                    const hueBar = box.querySelector('.rf-hue-bar');

                    function renderHsv(fireCb = false) {
                        const pureHue = hsvToRgb(hsv.h, 1, 1);
                        svPad.style.backgroundColor = rgbToHex(pureHue.r, pureHue.g, pureHue.b);
                        const curRgb = hsvToRgb(hsv.h, hsv.s, hsv.v);
                        const curHex = rgbToHex(curRgb.r, curRgb.g, curRgb.b);

                        swatch.style.backgroundColor = curHex;
                        hexLbl.textContent = curHex;
                        rgbLbl.textContent = `RGB: ${curRgb.r}, ${curRgb.g}, ${curRgb.b}`;
                        hsvLbl.textContent = `H:${Math.round(hsv.h)}° S:${Math.round(hsv.s * 100)}% V:${Math.round(hsv.v * 100)}%`;

                        svThumb.style.left = `${hsv.s * 100}%`;
                        svThumb.style.top = `${(1 - hsv.v) * 100}%`;

                        if (flag) {
                            appState.flags[flag] = curHex;
                            safeSetValue('flags', appState.flags);
                        }
                        if (fireCb && typeof cfg.Callback === 'function') {
                            try { cfg.Callback(Color3.fromRGB(curRgb.r, curRgb.g, curRgb.b)); } catch (e) {}
                        }
                    }

                    function pickSv(e) {
                        const rect = svPad.getBoundingClientRect();
                        hsv.s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        hsv.v = 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                        renderHsv(true);
                    }

                    function pickHue(e) {
                        const rect = hueBar.getBoundingClientRect();
                        const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                        hsv.h = ratio * 360;
                        renderHsv(true);
                    }

                    let dragSv = false, dragHue = false;
                    svPad.addEventListener('mousedown', (e) => { dragSv = true; pickSv(e); e.preventDefault(); });
                    hueBar.addEventListener('mousedown', (e) => { dragHue = true; pickHue(e); e.preventDefault(); });
                    document.addEventListener('mousemove', (e) => {
                        if (dragSv) pickSv(e);
                        if (dragHue) pickHue(e);
                    });
                    document.addEventListener('mouseup', () => { dragSv = false; dragHue = false; });

                    renderHsv(false);
                    return registerAnim(box);
                }
            };
        }

        const RayfieldAPI = {
            Notify: notify,
            CreateWindow(winCfg = {}) {
                if (winCfg.Name) {
                    const tEl = document.getElementById('rf-win-title');
                    if (tEl) tEl.textContent = winCfg.Name;
                }
                if (winCfg.LoadingTitle) {
                    const stEl = document.getElementById('rf-splash-title');
                    if (stEl) stEl.textContent = winCfg.LoadingTitle;
                }
                if (winCfg.LoadingSubtitle) {
                    const ssEl = document.getElementById('rf-splash-sub');
                    if (ssEl) ssEl.textContent = winCfg.LoadingSubtitle;
                }
                return {
                    CreateTab: createTab,
                    LoadConfiguration() {
                        showStatus('Đã tải cấu hình lưu trữ');
                    }
                };
            }
        };
        win.Rayfield = RayfieldAPI;

        const Main = createTab('Main');
        const AutoFillTab = createTab('Auto Fill');
        const ExtractTab = createTab('Trích xuất');
        const StealthTab = createTab('Stealth & Dev');
        const StyleTab = createTab('Giao diện & Màu');
        const Tools = createTab('Tools');
        const CloudTab = createTab('Remote & GAS');
        const About = createTab('About');

        // ═════ MAIN ═════
        Main.CreateSection('Cơ bản');
        Main.CreateButton({
            Name: '📍 Lấy thông tin trang',
            Callback: () => {
                const info = { url: location.href, title: document.title };
                RayfieldAPI.Notify({
                    Title: 'Thông tin',
                    Content: 'URL: ' + info.url + '\nTitle: ' + info.title,
                    Duration: 6
                });
                sendToGoogleScript('page_info', info);
            }
        });

        Main.CreateToggle({
            Name: '🚀 Auto click',
            CurrentValue: false,
            Flag: 'auto_click',
            Callback: (v) => {
                if (v) RayfieldAPI.Notify({ Title: 'Auto Click', Content: 'Đã bật', Duration: 3 });
            }
        });

        Main.CreateSlider({
            Name: '⚡ Tốc độ',
            Range: [1, 100],
            Increment: 1,
            Suffix: 'x',
            CurrentValue: 10,
            Flag: 'speed',
            Callback: (v) => showStatus(`Tốc độ: ${v}x`)
        });

        Main.CreateDropdown({
            Name: '🎯 Chế độ',
            Options: ['Nhanh', 'Chuẩn', 'Chậm', 'Tùy chỉnh'],
            CurrentOption: ['Chuẩn'],
            Flag: 'mode',
            Callback: (sel) => showStatus(`Chế độ: ${sel.join(', ')}`)
        });

        Main.CreateInput({
            Name: '👤 Tên người dùng',
            PlaceholderText: 'Nhập tên...',
            Flag: 'username',
            Callback: (v) => showStatus(`Tên người dùng: ${v || '(trống)'}`)
        });

        // ═════ AUTO FILL ═════
        AutoFillTab.CreateSection('Nhập & Tự động điền đáp án');
        const ansTaWrap = document.createElement('div');
        ansTaWrap.className = 'rf-element rf-anim-item';
        ansTaWrap.innerHTML = `<textarea id="aa-input" class="rf-textarea" placeholder="Nhập đáp án (mỗi câu 1 dòng hoặc cách bởi ;):&#10;• Trắc nghiệm: A hoặc ABCD...&#10;• Đúng/Sai: ĐSĐS (hoặc DSDS)&#10;• Trả lời ngắn: -12,5"></textarea>`;
        const autoFillPage = document.getElementById('rf-page-auto-fill');
        if (autoFillPage) autoFillPage.appendChild(ansTaWrap);

        AutoFillTab.CreateToggle({
            Id: 'rf-toggle-autosubmit',
            Name: 'Tự động nộp bài ngay sau khi điền',
            CurrentValue: appState.autoSubmit,
            Callback: (v) => {
                appState.autoSubmit = v;
                safeSetValue('autoSubmit', v);
            }
        });

        AutoFillTab.CreateButton({
            Name: '🚀 Điền đáp án ngay',
            ClassName: 'rf-btn-accent',
            Callback: async () => {
                const rawAns = (document.getElementById('aa-input')?.value || '');
                const ansList = parseAnswerList(rawAns);
                if (ansList.length === 0) {
                    showStatus('Vui lòng nhập chuỗi đáp án!', true);
                    return;
                }
                const count = await fillAnswerListSmart(ansList);
                if (count === 0) return;
                showStatus(`Đã điền thành công ${count}/${ansList.length} đáp án!`);
                sendToGoogleScript('auto_fill', { answers: ansList, filledCount: count });
                if (appState.autoSubmit) {
                    setTimeout(() => executeSubmit(), 400);
                }
            }
        });

        AutoFillTab.CreateButton({
            Name: '⚡ Nộp bài ngay',
            ClassName: 'rf-btn-blue',
            Callback: () => executeSubmit()
        });

        AutoFillTab.CreateButton({
            Name: '🧹 Xóa ô nhập',
            Callback: () => {
                const inp = document.getElementById('aa-input');
                if (inp) inp.value = '';
                showStatus('Đã xóa nội dung ô nhập đáp án');
            }
        });

        AutoFillTab.CreateSection('Nạp từ file "đáp án đúng.txt"');
        const fileBox = document.createElement('div');
        fileBox.className = 'rf-element rf-anim-item';
        fileBox.style.display = 'flex';
        fileBox.style.flexDirection = 'column';
        fileBox.style.gap = '7px';
        fileBox.innerHTML = `
            <input type="file" id="aut-file-upload" accept=".txt" style="width:100%;font-size:11px;">
            <button type="button" id="aa-file-submit" class="rf-element rf-button rf-btn-amber">📥 Đọc "đáp án đúng.txt" & Nộp</button>
        `;
        if (autoFillPage) autoFillPage.appendChild(fileBox);

        // ═════ TRÍCH XUẤT ═════
        ExtractTab.CreateSection('Tùy chọn mã hóa & Trích xuất');
        ExtractTab.CreateToggle({
            Id: 'rf-toggle-hex',
            Name: 'Mã hóa công thức hóa / ký tự sang HEX',
            CurrentValue: appState.hexEncode,
            Callback: (v) => {
                appState.hexEncode = v;
                safeSetValue('hexEncode', v);
            }
        });

        ExtractTab.CreateButton({
            Name: '📋 Copy hết đề + ảnh (Clipboard)',
            ClassName: 'rf-btn-orange',
            Callback: async () => {
                const clone = getCleanedTestContainer(false, appState.hexEncode);
                if (!clone) return;
                const tempContainer = document.createElement('div');
                tempContainer.appendChild(clone);
                tempContainer.querySelectorAll('img').forEach(img => {
                    if (img.src && !img.src.startsWith('http') && !img.src.startsWith('data:')) {
                        img.src = new URL(img.getAttribute('src'), window.location.href).href;
                    }
                    img.style.maxWidth = '100%';
                    img.style.height = 'auto';
                    img.style.display = 'block';
                    img.style.margin = '15px 0';
                });
                try {
                    const blob = new Blob([tempContainer.innerHTML], { type: 'text/html' });
                    await navigator.clipboard.write([new ClipboardItem({ 'text/html': blob })]);
                    showStatus('Đã copy toàn bộ đề + ảnh vào Clipboard!');
                } catch (err) {
                    document.body.appendChild(tempContainer);
                    const range = document.createRange();
                    range.selectNode(tempContainer);
                    window.getSelection().removeAllRanges();
                    window.getSelection().addRange(range);
                    document.execCommand('copy');
                    window.getSelection().removeAllRanges();
                    tempContainer.remove();
                    showStatus('Đã copy đề + ảnh (chế độ dự phòng)!');
                }
            }
        });

        ExtractTab.CreateButton({
            Name: '📝 Copy nhanh Text / Hex (Ctrl + Q)',
            ClassName: 'rf-btn-violet',
            Callback: () => quickExtractCopy()
        });

        ExtractTab.CreateButton({
            Name: '📥 Tải .TXT kèm Prompt AI',
            ClassName: 'rf-btn-teal',
            Callback: () => downloadExamWithPromptTxt()
        });

        ExtractTab.CreateButton({
            Name: '🗄️ Copy JSON DB',
            ClassName: 'rf-btn-sky',
            Callback: async () => {
                const built = await buildExamJsonDatabase();
                if (!built) return;
                try {
                    await navigator.clipboard.writeText(built.jsonString);
                    showStatus(`Đã copy ${built.count} câu JSON DB vào Clipboard!`);
                } catch (err) {
                    const ta = document.createElement('textarea');
                    ta.value = built.jsonString;
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    ta.remove();
                    showStatus(`Đã xuất ${built.count} câu sang JSON Database!`);
                }
                sendToGoogleScript('export_json_db', { count: built.count, db: built.jsonString.slice(0, 20000) });
            }
        });

        ExtractTab.CreateButton({
            Name: '💾 Tải file .JSON',
            Callback: async () => {
                const built = await buildExamJsonDatabase();
                if (!built) return;
                const baseTitle = (document.title || 'exam-db')
                    .replace(/\.(docx|pdf|doc|xlsx)$/i, '')
                    .replace(/[\\/:*?"<>|]+/g, '-')
                    .trim();
                triggerDownloadFile(`${baseTitle}-db.json`, built.jsonString, 'application/json;charset=utf-8', false);
                showStatus(`Đã tải file "${baseTitle}-db.json" (${built.count} câu)`);
            }
        });

        // ═════ STEALTH & DEV ═════
        StealthTab.CreateSection('Thông số hệ thống & trang');
        const statsCard = document.createElement('div');
        statsCard.className = 'rf-grid-3 rf-anim-item';
        statsCard.innerHTML = `
            <div class="rf-stat-card"><span id="azt-stat-listeners" class="rf-stat-num">0</span><span class="rf-stat-label">Hooked FN</span></div>
            <div class="rf-stat-card"><span id="azt-stat-questions" class="rf-stat-num">0</span><span class="rf-stat-label">Khối câu hỏi</span></div>
            <div class="rf-stat-card"><span id="azt-stat-media" class="rf-stat-num">0/0</span><span class="rf-stat-label">Ảnh / Math</span></div>
        `;
        const stealthPage = document.getElementById('rf-page-stealth-dev');
        if (stealthPage) stealthPage.appendChild(statsCard);

        StealthTab.CreateToggle({
            Id: 'rf-toggle-stealth',
            Name: 'Stealth, Anti-DevTools & Chặn cờ Storage',
            CurrentValue: appState.stealthEnabled,
            Callback: (v) => {
                appState.stealthEnabled = v;
                safeSetValue('stealthEnabled', v);
                injectStealthCore();
                showStatus(v ? 'Đã bật Stealth & Anti-DevTools' : 'Đã tắt tạm thời Stealth & Anti-DevTools');
            }
        });

        StealthTab.CreateButton({
            Name: '🧽 Dọn cờ Storage',
            ClassName: 'rf-btn-teal',
            Callback: () => {
                const removed = runStorageCleanupNow();
                showStatus(removed > 0 ? `Đã xóa ${removed} khóa devtool/debug trong Storage` : 'Storage sạch, không có khóa devtool/debug');
            }
        });

        StealthTab.CreateButton({
            Name: '🧹 Ẩn cảnh báo',
            ClassName: 'rf-btn-violet',
            Callback: () => {
                let hiddenCount = 0;
                document.querySelectorAll('.cdk-overlay-pane, .swal2-container, [class*="modal"], [class*="warning"], [class*="overlay"]').forEach(el => {
                    if (el.closest('#azota-ultimate-toolkit-box') || el.id === 'rf-logo' || el.closest('.rf-notifications')) return;
                    const txt = (el.innerText || '').toLowerCase();
                    if (/cảnh báo|rời khỏi|màn hình|cheat|vi phạm|fullscreen/.test(txt)) {
                        el.style.setProperty('display', 'none', 'important');
                        hiddenCount++;
                    }
                });
                showStatus(hiddenCount > 0 ? `Đã ẩn ${hiddenCount} lớp phủ cảnh báo` : 'Không thấy lớp phủ cảnh báo nào');
            }
        });

        StealthTab.CreateButton({
            Name: '🔄 Cập nhật thông số trang',
            Callback: () => {
                refreshPageStats();
                showStatus('Đã làm mới thông số trang');
            }
        });

        // ═════ GIAO DIỆN & MÀU ═════
        StyleTab.CreateSection('Kích thước bong bóng & Cửa sổ');
        StyleTab.CreateSlider({
            Name: 'Độ to/nhỏ bong bóng (mặc định 10px)',
            Range: [10, 64],
            Increment: 1,
            Suffix: 'px',
            CurrentValue: appState.bubbleSize,
            Callback: (v) => {
                appState.bubbleSize = v;
                safeSetValue('bubbleSize', v);
                applyVisualCustomization();
            }
        });

        StyleTab.CreateToggle({
            Id: 'rf-toggle-locksize',
            Name: 'Khóa kích thước cửa sổ (chặn kéo resize)',
            CurrentValue: appState.lockSize,
            Callback: (v) => {
                appState.lockSize = v;
                safeSetValue('lockSize', v);
                winEl.classList.toggle('rf-size-locked', v);
                showStatus(v ? 'Đã khóa kích thước cửa sổ' : 'Đã mở khóa kéo đổi kích thước');
            }
        });

        StyleTab.CreateSection('Độ trong suốt (96% = gần như mất)');
        StyleTab.CreateSlider({
            Name: 'Mức trong suốt (UI + Bong bóng)',
            Range: [0, 96],
            Increment: 1,
            Suffix: '%',
            CurrentValue: appState.transparencyPct,
            Callback: (v) => {
                appState.transparencyPct = v;
                safeSetValue('transparencyPct', v);
                applyVisualCustomization();
            }
        });

        StyleTab.CreateSection('Tùy chỉnh màu từng phần');
        const colGrid = document.createElement('div');
        colGrid.className = 'rf-color-grid rf-anim-item';
        colGrid.innerHTML = `
            <div class="rf-color-item"><span>Nền chính</span><input type="color" id="rf-col-bg" value="${appState.colors.bg}"></div>
            <div class="rf-color-item"><span>Topbar</span><input type="color" id="rf-col-topbar" value="${appState.colors.topbar}"></div>
            <div class="rf-color-item"><span>Thanh ray</span><input type="color" id="rf-col-rail" value="${appState.colors.rail}"></div>
            <div class="rf-color-item"><span>Điểm nhấn</span><input type="color" id="rf-col-accent" value="${appState.colors.accent}"></div>
        `;
        const stylePage = document.getElementById('rf-page-giao-dien-mau');
        if (stylePage) {
            stylePage.appendChild(colGrid);
            [
                ['rf-col-bg', 'bg'],
                ['rf-col-topbar', 'topbar'],
                ['rf-col-rail', 'rail'],
                ['rf-col-accent', 'accent']
            ].forEach(([id, k]) => {
                const inp = document.getElementById(id);
                if (inp) {
                    inp.addEventListener('input', () => {
                        appState.colors[k] = inp.value;
                        safeSetValue('colors', appState.colors);
                        applyVisualCustomization();
                    });
                }
            });
        }

        StyleTab.CreateButton({
            Name: '↺ Khôi phục mặc định (Bong bóng 10px)',
            Callback: () => {
                appState.bubbleSize = 10;
                appState.transparencyPct = 4;
                appState.lockSize = false;
                appState.colors = {
                    bg: Themes.Neon.bg,
                    topbar: Themes.Neon.topbar,
                    rail: Themes.Neon.rail,
                    accent: Themes.Neon.accent
                };
                safeSetValue('bubbleSize', 10);
                safeSetValue('transparencyPct', 4);
                safeSetValue('lockSize', false);
                safeSetValue('colors', appState.colors);
                winEl.classList.remove('rf-size-locked');
                applyVisualCustomization();
                showStatus('Đã khôi phục giao diện & bong bóng 10px');
            }
        });

        // ═════ TOOLS ═════
        Tools.CreateSection('Phím tắt');
        Tools.CreateKeybind({
            Name: 'Kích hoạt tool',
            CurrentKeybind: 'F',
            Flag: 'hotkey',
            Callback: () => {
                RayfieldAPI.Notify({
                    Title: '🔥 Hotkey',
                    Content: 'Bạn vừa kích hoạt tool!',
                    Duration: 4
                });
            }
        });

        Tools.CreateSection('Màu sắc (HSV Picker)');
        Tools.CreateColorPicker({
            Name: '🎨 Màu nổi bật',
            Color: Color3.fromRGB(102, 126, 234),
            Flag: 'accent_color',
            Callback: (c) => {
                appState.colors.accent = c.toHex();
                safeSetValue('colors', appState.colors);
                applyVisualCustomization();
            }
        });

        Tools.CreateButton({
            Name: '🔔 Test Notification',
            Callback: () => {
                RayfieldAPI.Notify({
                    Title: 'Test',
                    Content: 'Thông báo có nút tương tác',
                    Duration: 10,
                    Actions: [
                        { Name: 'OK', Callback: () => RayfieldAPI.Notify({ Title: 'Actions', Content: 'Bạn bấm OK', Duration: 2.5 }) },
                        { Name: 'Hủy', Callback: () => RayfieldAPI.Notify({ Title: 'Actions', Content: 'Bạn bấm Hủy', Duration: 2.5 }) }
                    ]
                });
            }
        });

        Tools.CreateSection('Giải mã chuỗi [HEX:...]');
        const hexToolBox = document.createElement('div');
        hexToolBox.className = 'rf-element rf-anim-item';
        hexToolBox.style.display = 'flex';
        hexToolBox.style.flexDirection = 'column';
        hexToolBox.style.gap = '7px';
        hexToolBox.innerHTML = `
            <textarea id="azt-hex-tool-io" class="rf-textarea" style="min-height:58px;" placeholder="Dán chuỗi có [HEX:0048_0032_004F] vào đây..."></textarea>
            <div class="rf-grid-2">
                <button type="button" id="azt-decode-hex-btn" class="rf-element rf-button rf-btn-teal">🔍 Giải mã ngay</button>
                <button type="button" id="azt-copy-decoded-btn" class="rf-element rf-button">📋 Copy kết quả</button>
            </div>
        `;
        const toolsPage = document.getElementById('rf-page-tools');
        if (toolsPage) toolsPage.appendChild(hexToolBox);

        Tools.CreateSection('Bản nháp đáp án');
        Tools.CreateButton({
            Name: '💾 Lưu nháp đáp án',
            ClassName: 'rf-btn-sky',
            Callback: () => {
                const val = document.getElementById('aa-input')?.value || '';
                appState.draftAnswers = val;
                safeSetValue('draftAnswers', val);
                showStatus('Đã lưu bản nháp đáp án');
            }
        });
        Tools.CreateButton({
            Name: '📂 Khôi phục nháp',
            Callback: () => {
                const savedVal = safeGetValue('draftAnswers', '');
                const inp = document.getElementById('aa-input');
                if (savedVal && inp) {
                    inp.value = savedVal;
                    showStatus('Đã khôi phục bản nháp đáp án');
                } else {
                    showStatus('Chưa có bản nháp nào được lưu', true);
                }
            }
        });

        // ═════ REMOTE LOADER & GOOGLE APPS SCRIPT WEBHOOK ═════
        CloudTab.CreateSection('Dynamic Remote Loader (oriciin.cloud)');
        const remoteBox = document.createElement('div');
        remoteBox.className = 'rf-element rf-anim-item';
        remoteBox.style.display = 'flex';
        remoteBox.style.flexDirection = 'column';
        remoteBox.style.gap = '6px';
        remoteBox.innerHTML = `
            <div style="font-size:11.5px;font-weight:600;">URL Remote Script (.js)</div>
            <input type="text" id="rf-remote-url-input" class="rf-inline-input" value="${appState.remoteUrl}" placeholder="https://oriciin.cloud/wiki/toolkit/XXXX.js">
        `;
        const cloudPage = document.getElementById('rf-page-remote-gas');
        if (cloudPage) cloudPage.appendChild(remoteBox);

        CloudTab.CreateToggle({
            Name: 'Tự động tải & chạy Remote Script khi mở trang',
            CurrentValue: appState.autoLoadRemote,
            Callback: (v) => {
                appState.autoLoadRemote = v;
                safeSetValue('autoLoadRemote', v);
            }
        });

        async function loadAndExecuteRemoteScript(urlOverride) {
            const targetUrl = (urlOverride || document.getElementById('rf-remote-url-input')?.value || appState.remoteUrl || '').trim();
            if (!targetUrl) {
                RayfieldAPI.Notify({ Title: 'Remote Loader', Content: 'Chưa có URL remote script.', Duration: 3.5 });
                return;
            }
            appState.remoteUrl = targetUrl;
            safeSetValue('remoteUrl', targetUrl);

            if (targetUrl.includes('/XXXX.js')) {
                RayfieldAPI.Notify({
                    Title: 'Remote Loader',
                    Content: 'Đang dùng URL mẫu (.../XXXX.js). Thay XXXX bằng mã script thật khi sẵn sàng.',
                    Duration: 4
                });
                return;
            }

            try {
                const code = await httpRequestText(targetUrl, { method: 'GET' });
                const runner = new Function('Rayfield', 'Color3', code);
                runner(RayfieldAPI, Color3);
                RayfieldAPI.Notify({ Title: 'Remote Loader', Content: 'Đã tải và thực thi script thành công!', Duration: 3.5 });
            } catch (err) {
                RayfieldAPI.Notify({
                    Title: 'Remote Loader Lỗi',
                    Content: String(err && err.message ? err.message : err),
                    Duration: 4.5
                });
            }
        }

        CloudTab.CreateButton({
            Name: '🌐 Tải & Thực thi Remote Script ngay',
            ClassName: 'rf-btn-sky',
            Callback: () => loadAndExecuteRemoteScript()
        });

        CloudTab.CreateSection('Gửi dữ liệu về Google Apps Script');
        const gasBox = document.createElement('div');
        gasBox.className = 'rf-element rf-anim-item';
        gasBox.style.display = 'flex';
        gasBox.style.flexDirection = 'column';
        gasBox.style.gap = '6px';
        gasBox.innerHTML = `
            <div style="font-size:11.5px;font-weight:600;">Google Apps Script Web App URL</div>
            <input type="text" id="rf-gas-url-input" class="rf-inline-input" value="${appState.gasWebhookUrl}" placeholder="https://script.google.com/macros/s/.../exec">
        `;
        if (cloudPage) cloudPage.appendChild(gasBox);

        CloudTab.CreateToggle({
            Name: 'Tự động gửi dữ liệu/sự kiện về Google Script',
            CurrentValue: appState.gasAutoSync,
            Callback: (v) => {
                appState.gasAutoSync = v;
                safeSetValue('gasAutoSync', v);
            }
        });

        CloudTab.CreateButton({
            Name: '📤 Lưu URL & Gửi dữ liệu trang ngay',
            ClassName: 'rf-btn-accent',
            Callback: async () => {
                const gasUrl = (document.getElementById('rf-gas-url-input')?.value || '').trim();
                appState.gasWebhookUrl = gasUrl;
                safeSetValue('gasWebhookUrl', gasUrl);
                const ok = await sendToGoogleScript('manual_sync', {
                    draftAnswers: document.getElementById('aa-input')?.value || '',
                    flags: appState.flags
                }, true);
                if (ok) {
                    RayfieldAPI.Notify({
                        Title: 'Google Script',
                        Content: 'Đã gửi gói dữ liệu sang Google Apps Script.',
                        Duration: 3.5
                    });
                }
            }
        });

        // ═════ ABOUT ═════
        About.CreateSection('Thông tin');
        About.CreateLabel('UZ Toolkit v16.0.1 (Rayfield Pro)');
        About.CreateParagraph({
            Title: 'Mô tả',
            Content: 'Tool viết bằng Rayfield Web UI.\n\nDùng bong bóng UZ (mặc định 10px) để mở/đóng hoặc kéo thả.\nNhấn K để ẩn/hiện bảng, Ctrl+N để ẩn/hiện cả bong bóng & bảng, 🎨 để đổi theme.'
        });

        // ---------------------------------------------------------------------
        // SỰ KIỆN PHỤ TRỢ CHO FILE TXT, HEX TOOL, HEADER & PHÍM TẮT
        // ---------------------------------------------------------------------
        const fileSubmitBtn = document.getElementById('aa-file-submit');
        if (fileSubmitBtn) {
            fileSubmitBtn.onclick = () => {
                const fileInput = document.getElementById('aut-file-upload');
                if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
                    showStatus('Chọn file tải lên trước đã!', true);
                    return;
                }
                const file = fileInput.files[0];
                if (file.name !== 'đáp án đúng.txt') {
                    showStatus('Sai file rồi, phải dùng chính xác "đáp án đúng.txt"', true);
                    return;
                }
                const reader = new FileReader();
                reader.onload = async function(e) {
                    const answers = parseAnswerList(e.target.result);
                    const count = await fillAnswerListSmart(answers);
                    showStatus(`Điền được ${count} câu. Đang nộp bài...`);
                    sendToGoogleScript('file_autofill', { fileName: file.name, count });
                    setTimeout(() => executeSubmit(), 700);
                };
                reader.readAsText(file);
            };
        }

        const decodeHexBtn = document.getElementById('azt-decode-hex-btn');
        if (decodeHexBtn) {
            decodeHexBtn.onclick = () => {
                const io = document.getElementById('azt-hex-tool-io');
                if (!io || !io.value.trim()) {
                    showStatus('Hãy nhập chuỗi chứa [HEX:...] trước', true);
                    return;
                }
                io.value = decodeHexTokensInText(io.value);
                showStatus('Đã giải mã chuỗi HEX');
            };
        }

        const copyDecBtn = document.getElementById('azt-copy-decoded-btn');
        if (copyDecBtn) {
            copyDecBtn.onclick = async () => {
                const io = document.getElementById('azt-hex-tool-io');
                if (!io || !io.value.trim()) {
                    showStatus('Không có nội dung để copy', true);
                    return;
                }
                try {
                    await navigator.clipboard.writeText(io.value);
                    showStatus('Đã copy kết quả giải mã');
                } catch (e) {
                    io.select();
                    document.execCommand('copy');
                    showStatus('Đã copy kết quả giải mã');
                }
            };
        }

        const ansInp = document.getElementById('aa-input');
        if (ansInp && appState.draftAnswers) ansInp.value = appState.draftAnswers;

        const platTag = document.getElementById('azt-platform-tag');
        if (platTag) {
            platTag.textContent = /myaloha\.vn/i.test(location.hostname)
                ? 'MYALOHA'
                : (/azota\.vn/i.test(location.hostname) ? 'AZOTA' : 'WEB');
        }

        const header = document.getElementById('aut-header');
        let isDragging = false, startX = 0, startY = 0, initialX = 0, initialY = 0;

        header.addEventListener('mousedown', (e) => {
            if (e.target.closest('button') || maximizedFlag) return;
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            const rect = winEl.getBoundingClientRect();
            initialX = rect.left;
            initialY = rect.top;
            e.preventDefault();
        });

        // ===== RESIZE HANDLE (ĐÃ SỬA: resizeStartW/H thay vì initW/H) =====
        const resizeHandle = document.getElementById('rf-resize-handle');
        let isResizing = false, rStartX = 0, rStartY = 0, resizeStartW = 0, resizeStartH = 0;

        resizeHandle.addEventListener('mousedown', (e) => {
            if (appState.lockSize || minimisedFlag || maximizedFlag) return;
            isResizing = true;
            rStartX = e.clientX;
            rStartY = e.clientY;
            const rect = winEl.getBoundingClientRect();
            resizeStartW = rect.width;
            resizeStartH = rect.height;
            e.preventDefault();
            e.stopPropagation();
        });

        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                const maxLeft = Math.max(8, window.innerWidth - winEl.offsetWidth - 8);
                const maxTop = Math.max(8, window.innerHeight - winEl.offsetHeight - 8);
                const nx = Math.max(8, Math.min(maxLeft, initialX + (e.clientX - startX)));
                const ny = Math.max(8, Math.min(maxTop, initialY + (e.clientY - startY)));
                winEl.style.left = nx + 'px';
                winEl.style.top = ny + 'px';
            }
            if (isResizing) {
                const maxW = window.innerWidth - winEl.offsetLeft - 8;
                const maxH = window.innerHeight - winEl.offsetTop - 8;
                const nw = Math.max(310, Math.min(maxW, resizeStartW + (e.clientX - rStartX)));
                const nh = Math.max(240, Math.min(maxH, resizeStartH + (e.clientY - rStartY)));
                winEl.style.width = Math.round(nw) + 'px';
                winEl.style.height = Math.round(nh) + 'px';
            }
        });

        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                const rect = winEl.getBoundingClientRect();
                safeSetValue('win_pos', { left: Math.round(rect.left), top: Math.round(rect.top) });
            }
            if (isResizing) {
                isResizing = false;
                const rect = winEl.getBoundingClientRect();
                appState.winSize = { width: Math.round(rect.width), height: Math.round(rect.height) };
                safeSetValue('winSize', appState.winSize);
            }
        });

        winEl.querySelector('[data-act="theme"]').onclick = () => {
            const order = ['Neon', 'Default', 'Light'];
            const next = order[(order.indexOf(currentThemeName) + 1) % order.length];
            applyTheme(next);
            showStatus(`Theme: ${next}`);
        };

        const maxBtn = document.getElementById('aut-maximize');
        maxBtn.onclick = () => {
            maximizedFlag = !maximizedFlag;
            winEl.classList.toggle('rf-maximized', maximizedFlag);
            maxBtn.textContent = maximizedFlag ? '❐' : '⬜';
        };

        const minBtn = document.getElementById('aut-minimize');
        minBtn.onclick = () => {
            minimisedFlag = !minimisedFlag;
            winEl.classList.toggle('rf-minimised', minimisedFlag);
            minBtn.textContent = minimisedFlag ? '+' : '−';
        };

        document.getElementById('aut-close').onclick = () => {
            setWindowOpen(false);
        };

        function findVueInstance(el) {
            let cur = el;
            while (cur) {
                if (cur.__vueParentComponent) return cur.__vueParentComponent;
                if (cur.__vue__) return cur.__vue__;
                cur = cur.parentElement;
            }
            return null;
        }

        function invokeVueChoiceHandlers(el, radioEl) {
            const inst = findVueInstance(el);
            const candidates = [
                inst && inst.ctx,
                inst && inst.proxy,
                inst && inst.setupState,
                inst && inst.props
            ].filter(Boolean);

            const val = radioEl ? radioEl.value : el.getAttribute('value');

            for (const obj of candidates) {
                for (const key of Object.keys(obj)) {
                    if (/^on[A-Z]|select|choose|answer|option|change|input/i.test(key) && typeof obj[key] === 'function') {
                        try {
                            if (/^on(Update:modelValue|Change|Input|Select)/.test(key) && val !== undefined) {
                                obj[key](val);
                            }
                        } catch (e) {}
                    }
                }
            }

            let walk = el;
            while (walk) {
                const lMap = _capturedListeners.get(walk);
                if (lMap) {
                    ['change', 'click'].forEach(evtName => {
                        const set = lMap.get(evtName);
                        if (set) {
                            set.forEach(fn => {
                                try {
                                    const fakeEvent = new Event(evtName, { bubbles: true, cancelable: true });
                                    fn.call(walk, fakeEvent);
                                } catch (e) {}
                            });
                        }
                    });
                }
                walk = walk.parentElement;
            }
        }

        // ---------------------------------------------------------------------
        // HÀM ĐIỀN ĐÁP ÁN, NỘP BÀI, TRÍCH XUẤT, THỐNG KÊ
        // ---------------------------------------------------------------------
        function parseAnswerList(raw) {
            if (!raw) return [];
            return raw
                .split(/[\n;]+/)
                .map(s => s.trim())
                .filter(Boolean);
        }

        function findQuestionBlocks() {
            const selectors = [
                '.exam-question-panel',
                '.exam-question-item',
                '.question-item',
                '.question-content',
                '[class*="exam-question"]',
                '[class*="question-card"]'
            ];
            for (const sel of selectors) {
                try {
                    const els = document.querySelectorAll(sel);
                    if (els.length > 0) return Array.from(els);
                } catch (e) {}
            }
            return [];
        }

        function clickRadio(radio) {
            if (!radio) return;
            try { radio.scrollIntoView({ behavior: 'instant', block: 'center' }); } catch (e) {}
            try { radio.click(); } catch (e) {}
            radio.checked = true;
            try {
                radio.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
                radio.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
            } catch (e) {}
            invokeVueChoiceHandlers(radio.parentElement || radio, radio);
        }

        function isMultipleChoiceAnswer(ans) {
            return /^[A-Za-z]$/.test(String(ans || '').trim());
        }

        function isTrueFalseAnswer(ans) {
            const a = String(ans || '').trim().toUpperCase().replace(/\s+/g, '');
            return a.length >= 2 && a.length <= 4 && /^[ĐDSS]+$/.test(a) && /[ĐD]/.test(a);
        }

        function fillMultipleChoice(block, ans) {
            const target = String(ans).trim().toUpperCase();
            const radios = Array.from(block.querySelectorAll('input[type="radio"]'));
            if (radios.length === 0) return false;
            for (const r of radios) {
                const val = (r.value || '').trim().toUpperCase();
                const label = (r.closest('label')?.textContent || '').trim().toUpperCase();
                if (val === target ||
                    label === target ||
                    label.startsWith(target + '.') ||
                    label.startsWith(target + ' ') ||
                    label.startsWith(target + ')')) {
                    clickRadio(r);
                    return true;
                }
            }
            const idx = target.charCodeAt(0) - 65;
            if (idx >= 0 && idx < radios.length) {
                clickRadio(radios[idx]);
                return true;
            }
            return false;
        }

        function fillTrueFalse(block, ans) {
            const letters = String(ans).trim().toUpperCase().replace(/\s+/g, '').split('');
            const radios = Array.from(block.querySelectorAll('input[type="radio"]'));
            if (radios.length < letters.length * 2) return false;

            const groups = {};
            radios.forEach(r => {
                const name = r.name || ('__g_' + (r.getAttribute('value') || ''));
                if (!groups[name]) groups[name] = [];
                groups[name].push(r);
            });
            const keys = Object.keys(groups);
            const groupsArr = keys.map(k => groups[k]).filter(g => g.length >= 2);

            if (groupsArr.length < letters.length) {
                for (let i = 0; i < letters.length; i++) {
                    const isTrue = letters[i] === 'Đ' || letters[i] === 'D';
                    const t = radios[2 * i];
                    const f = radios[2 * i + 1];
                    if (!t || !f) continue;
                    const tLabel = ((t.value || '') + ' ' + (t.closest('label')?.textContent || '')).toUpperCase();
                    let target;
                    if (/TRUE|\bĐ\b|ĐÚNG|^D$/.test(tLabel)) {
                        target = isTrue ? t : f;
                    } else {
                        target = isTrue ? f : t;
                    }
                    clickRadio(target);
                }
                return true;
            }

            for (let i = 0; i < letters.length; i++) {
                const group = groupsArr[i];
                const isTrue = letters[i] === 'Đ' || letters[i] === 'D';
                const first = group[0];
                const firstLabel = ((first.value || '') + ' ' + (first.closest('label')?.textContent || '')).toUpperCase();
                let trueIdx = 0;
                if (/TRUE|\bĐ\b|ĐÚNG|^D$/.test(firstLabel)) trueIdx = 0;
                else if (/FALSE|SAI|^S$/.test(firstLabel)) trueIdx = 1;
                const target = isTrue ? group[trueIdx] : group[1 - trueIdx];
                if (target) clickRadio(target);
            }
            return true;
        }

        function fillShortAnswer(block, ans) {
            const inputs = block.querySelectorAll(
                'input[type="text"], input[type="number"], input:not([type]), textarea'
            );
            if (inputs.length === 0) return false;
            const inp = inputs[0];
            try {
                inp.focus();
                inp.value = ans;
                inp.dispatchEvent(new Event('input', { bubbles: true }));
                inp.dispatchEvent(new Event('change', { bubbles: true }));
                inp.dispatchEvent(new Event('blur', { bubbles: true }));
            } catch (e) {}
            return true;
        }

        function fillSingleQuestion(block, ans) {
            ans = String(ans || '').trim();
            if (!ans) return false;
            if (isTrueFalseAnswer(ans) && fillTrueFalse(block, ans)) return true;
            if (isMultipleChoiceAnswer(ans) && fillMultipleChoice(block, ans)) return true;
            return fillShortAnswer(block, ans);
        }

        async function fillAnswerListSmart(ansList) {
            const blocks = findQuestionBlocks();
            if (blocks.length === 0) {
                showStatus('Không tìm thấy câu hỏi nào trên trang!', true);
                return 0;
            }
            let count = 0;
            const limit = Math.min(ansList.length, blocks.length);
            for (let i = 0; i < limit; i++) {
                try {
                    const ok = fillSingleQuestion(blocks[i], ansList[i]);
                    if (ok) count++;
                } catch (e) {}
                await new Promise(r => setTimeout(r, 15));
            }
            return count;
        }

        function executeSubmit() {
            const candidates = Array.from(
                document.querySelectorAll('button, a, div[role="button"], .btn, [class*="submit"]')
            );
            for (const el of candidates) {
                if (el.closest('#azota-ultimate-toolkit-box') || el.closest('.rf-notifications')) continue;
                if (el.closest('#rf-logo')) continue;
                const txt = (el.textContent || '').trim().toLowerCase();
                if (/^(nộp bài|nộp|submit|hoàn thành|kết thúc)/i.test(txt) && txt.length < 60) {
                    try {
                        el.scrollIntoView({ behavior: 'instant', block: 'center' });
                        el.click();
                        showStatus('Đã bấm nút nộp bài');
                        return true;
                    } catch (e) {}
                }
            }
            showStatus('Không tìm thấy nút nộp bài', true);
            return false;
        }

        function getCleanedTestContainer(stripImages = false, useHex = false) {
            const blocks = findQuestionBlocks();
            if (blocks.length === 0) return null;
            const root = document.createElement('div');
            blocks.forEach((block) => {
                const clone = block.cloneNode(true);
                clone.querySelectorAll('button, .btn, [role="button"], script, style').forEach(el => {
                    const txt = (el.textContent || '').trim();
                    if (txt.length < 60 && /^(nộp|submit|next|prev|tiếp|trước|sau|quay lại|hoàn thành)/i.test(txt)) {
                        el.remove();
                    }
                });
                if (stripImages) {
                    clone.querySelectorAll('img').forEach(img => img.remove());
                }
                if (useHex) {
                    const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
                    const textNodes = [];
                    while (walker.nextNode()) textNodes.push(walker.currentNode);
                    textNodes.forEach(node => {
                        if (node.nodeValue && node.nodeValue.trim()) {
                            node.nodeValue = encodeSpecialAndChemToHex(node.nodeValue);
                        }
                    });
                }
                root.appendChild(clone);
            });
            return root;
        }

        async function quickExtractCopy() {
            const useHex = !!appState.hexEncode;
            const blocks = findQuestionBlocks();
            if (blocks.length === 0) {
                showStatus('Không tìm thấy câu hỏi', true);
                return;
            }
            const clone = getCleanedTestContainer(false, useHex);
            if (!clone) return;
            const text = (clone.innerText || clone.textContent || '').trim();
            const finalText = buildAiPromptHeader() + text;
            try {
                await navigator.clipboard.writeText(finalText);
                showStatus(`Đã copy ${blocks.length} câu vào Clipboard`);
            } catch (e) {
                const ta = document.createElement('textarea');
                ta.value = finalText;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
                showStatus(`Đã copy ${blocks.length} câu (dự phòng)`);
            }
            sendToGoogleScript('quick_extract', { count: blocks.length, hexEncoded: useHex });
        }

        function downloadExamWithPromptTxt() {
            const useHex = !!appState.hexEncode;
            const blocks = findQuestionBlocks();
            if (blocks.length === 0) {
                showStatus('Không tìm thấy câu hỏi', true);
                return;
            }
            const clone = getCleanedTestContainer(true, useHex);
            if (!clone) return;
            const bodyText = (clone.innerText || clone.textContent || '').trim();
            const finalContent = buildAiPromptHeader() + bodyText;
            const baseName = ((document.title || 'de-thi')
                .replace(/\.(docx|pdf|doc|xlsx)$/i, '')
                .replace(/[\\/:*?"<>|]+/g, '-')
                .trim()
                .slice(0, 60)) || 'de-thi';
            triggerDownloadTxt(`${baseName}-prompt-ai.txt`, finalContent);
            showStatus(`Đã tải "${baseName}-prompt-ai.txt" (${blocks.length} câu)`);
            sendToGoogleScript('download_txt', { count: blocks.length, filename: baseName });
        }

        async function buildExamJsonDatabase() {
            const blocks = findQuestionBlocks();
            if (blocks.length === 0) {
                showStatus('Không tìm thấy câu hỏi', true);
                return null;
            }
            const db = [];
            for (let i = 0; i < blocks.length; i++) {
                const block = blocks[i];
                const qTextEl = block.querySelector(
                    '.question-content, .question-text, [class*="question-title"], [class*="exam-q-title"]'
                );
                const qText = ((qTextEl?.innerText || block.innerText || '') + '').trim().slice(0, 3000);

                const radios = Array.from(block.querySelectorAll('input[type="radio"]'));
                const textInputs = Array.from(block.querySelectorAll(
                    'input[type="text"], input[type="number"], input:not([type]), textarea'
                ));

                const options = radios.map(r => ({
                    value: r.value || '',
                    label: (r.closest('label')?.textContent || r.value || '').trim().slice(0, 300)
                }));

                let type = 'short_answer';
                if (options.length > 0) {
                    type = (radios.length >= 8 || /^(true|false|đúng|sai)/i.test(options[0].label))
                        ? 'true_false'
                        : 'multiple_choice';
                }

                db.push({
                    index: i + 1,
                    type,
                    text: qText,
                    options,
                    inputCount: textInputs.length
                });
            }
            return {
                count: db.length,
                jsonString: JSON.stringify({
                    url: location.href,
                    title: document.title,
                    exportedAt: new Date().toISOString(),
                    version: '16.0.1',
                    questions: db
                }, null, 2)
            };
        }

        function refreshPageStats() {
            const listenersEl = document.getElementById('azt-stat-listeners');
            const questionsEl = document.getElementById('azt-stat-questions');
            const mediaEl = document.getElementById('azt-stat-media');

            if (listenersEl) listenersEl.textContent = String(_totalHookedListeners);

            let blocks = [];
            try { blocks = findQuestionBlocks(); } catch (e) {}
            if (questionsEl) questionsEl.textContent = String(blocks.length);

            if (mediaEl) {
                const imgs = document.querySelectorAll('img').length;
                const maths = document.querySelectorAll('.katex, .MathJax, [class*="math"]').length;
                mediaEl.textContent = `${imgs}/${maths}`;
            }
        }

        // ---------------------------------------------------------------------
        // PHÍM TẮT TOÀN CỤC: K (ẩn/hiện bảng), Ctrl+N (ẩn tất), Ctrl+Q (extract)
        // ---------------------------------------------------------------------
        window.addEventListener('keydown', (e) => {
            const active = document.activeElement;
            const typing = active && (
                active.tagName === 'INPUT' ||
                active.tagName === 'TEXTAREA' ||
                active.isContentEditable
            );

            // Ctrl + N: ẩn/hiện cả bong bóng & UI
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey &&
                (e.key === 'n' || e.key === 'N' || e.code === 'KeyN')) {
                e.preventDefault();
                e.stopPropagation();
                toggleAllByCtrlN();
                return;
            }

            // Ctrl + Q: extract nhanh
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey &&
                (e.key === 'q' || e.key === 'Q' || e.code === 'KeyQ')) {
                if (typing) return;
                e.preventDefault();
                e.stopPropagation();
                quickExtractCopy();
                return;
            }

            // K: ẩn/hiện bảng
            if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey &&
                (e.key === 'k' || e.key === 'K' || e.code === 'KeyK')) {
                if (!allHidden && winEl) {
                    const isOpen = winEl.classList.contains('rf-open') &&
                                   !winEl.classList.contains('rf-hidden');
                    setWindowOpen(!isOpen);
                }
            }
        }, true);

        // ---------------------------------------------------------------------
        // KHỞI ĐỘNG: thống kê lần đầu, auto load remote, refresh định kỳ
        // ---------------------------------------------------------------------
        setTimeout(() => {
            try { refreshPageStats(); } catch (e) {}
        }, 800);

        if (appState.autoLoadRemote && appState.remoteUrl &&
            !appState.remoteUrl.includes('/XXXX.js')) {
            setTimeout(() => {
                try { loadAndExecuteRemoteScript(); } catch (e) {}
            }, 1500);
        }

        setInterval(() => {
            try { refreshPageStats(); } catch (e) {}
        }, 5000);

        return true;
    }

    // -------------------------------------------------------------------------
    // KHỞI TẠO TOOLKIT (chờ DOM nếu cần)
    // -------------------------------------------------------------------------
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            try { createToolkitUI(); } catch (e) {}
        }, { once: true });
    } else {
        try { createToolkitUI(); } catch (e) {}
    }

    // Gửi tín hiệu khởi tạo về Google Script (nếu có cấu hình URL)
    setTimeout(() => {
        sendToGoogleScript('script_init', {
            version: '16.0.1',
            url: location.href,
            title: document.title,
            stealth: appState.stealthEnabled,
            host: location.hostname
        });
    }, 2000);

})();