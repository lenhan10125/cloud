// ==UserScript==
// @name         Azota & Myaloha Ultimate Toolkit V16.1.0 (Full Rayfield + SmartFill V12.8 + QoL)
// @namespace    http://tampermonkey.net/
// @version      16.1.0
// @description  Full Rayfield UI + Smart Fill V12.8.0 + Silent/Sound/Progress/Skip/Highlight/Settings + Corner Loader UZ-ORICIIN
// @author       Orichiin
// @match        *://*.azota.vn/*
// @match        *://azota.vn/*
// @match        *://*.myaloha.vn/*
// @match        *://myaloha.vn/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function() {
    'use strict';
    const win = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || globalThis.window;
    const SP = 'rayfield_azt_v16_';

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
        hexEncode: safeGetValue('hexEncode', true), autoSubmit: safeGetValue('autoSubmit', false),
        stealthEnabled: safeGetValue('stealthEnabled', true), draftAnswers: safeGetValue('draftAnswers', ''),
        theme: safeGetValue('theme', 'Neon'), bubbleSize: safeGetValue('bubbleSize', 10),
        lockSize: safeGetValue('lockSize', false), transparencyPct: safeGetValue('transparencyPct', 4),
        remoteUrl: safeGetValue('remoteUrl', 'https://oriciin.cloud/wiki/toolkit/XXXX.js'),
        autoLoadRemote: safeGetValue('autoLoadRemote', false), gasWebhookUrl: safeGetValue('gasWebhookUrl', ''),
        gasAutoSync: safeGetValue('gasAutoSync', false), flags: safeGetValue('flags', {}) || {},
        colors: { bg:'#0a0e1a', topbar:'#111827', rail:'#152033', accent:'#00d4ff', ...(safeGetValue('colors', {}) || {}) },
        winSize: safeGetValue('winSize', { width: 510, height: 540 }),
        silentFill: safeGetValue('silentFill', false), soundOnDone: safeGetValue('soundOnDone', true),
        progressBar: safeGetValue('progressBar', true), delayMs: safeGetValue('delayMs', 120),
        randomDelay: safeGetValue('randomDelay', true), skipFilled: safeGetValue('skipFilled', false),
        highlightCurrent: safeGetValue('highlightCurrent', true), autoScroll: safeGetValue('autoScroll', true)
    };

    // ============ CORNER LOADER ============
    function injectCornerCSS() {
        if (document.getElementById('uz-corner-style')) return;
        const s = document.createElement('style'); s.id = 'uz-corner-style';
        s.textContent = `#uz-corner{position:fixed!important;right:18px!important;bottom:18px!important;z-index:2147483647!important;display:flex!important;align-items:flex-end!important;gap:6px!important;background:transparent!important;padding:0!important;border:none!important;pointer-events:none!important;font-family:'SF Mono','JetBrains Mono','Fira Code',Consolas,monospace!important;-webkit-font-smoothing:antialiased;opacity:0;transform-origin:right bottom;transition:opacity .35s ease;margin:0!important;box-shadow:none!important}#uz-corner,#uz-corner *{user-select:none!important;-webkit-user-select:none!important;pointer-events:none!important}#uz-corner.uz-in{opacity:1}#uz-corner.uz-out{opacity:0;transform:scale(.35) translate(8px,8px);transition:opacity .55s ease,transform .55s cubic-bezier(.55,0,.68,.19)}#uz-corner .uz-mark{font-size:30px;font-weight:900;letter-spacing:-1px;line-height:1;background:linear-gradient(135deg,#67e8f9 0%,#00d4ff 45%,#0ea5e9 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 6px rgba(0,212,255,.85)) drop-shadow(0 0 14px rgba(0,212,255,.45));animation:uz-mark-breathe 1.6s ease-in-out infinite}@keyframes uz-mark-breathe{0%,100%{filter:drop-shadow(0 0 6px rgba(0,212,255,.85)) drop-shadow(0 0 14px rgba(0,212,255,.45))}50%{filter:drop-shadow(0 0 10px rgba(0,212,255,1)) drop-shadow(0 0 22px rgba(0,212,255,.75))}}#uz-corner .uz-tag{font-size:11px;font-weight:700;letter-spacing:4.5px;line-height:1;color:#94a3b8;padding-bottom:3px;text-shadow:0 0 6px rgba(0,212,255,.35);opacity:.9}#uz-corner .uz-cursor{display:inline-block;width:6px;height:14px;background:#00d4ff;margin-left:3px;margin-bottom:4px;box-shadow:0 0 6px #00d4ff,0 0 12px rgba(0,212,255,.7);animation:uz-cursor-blink .85s steps(2,end) infinite}@keyframes uz-cursor-blink{0%,49%{opacity:1}50%,100%{opacity:0}}#uz-corner .uz-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#00d4ff;box-shadow:0 0 8px #00d4ff,0 0 16px rgba(0,212,255,.7);margin-bottom:4px;animation:uz-dot-pulse 1.1s ease-in-out infinite}@keyframes uz-dot-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.5);opacity:.55}}`;
        (document.head || document.documentElement).appendChild(s);
    }
    function createCornerLoader() {
        let el = document.getElementById('uz-corner');
        if (el) return el;
        injectCornerCSS();
        el = document.createElement('div'); el.id = 'uz-corner';
        el.innerHTML = `<span class="uz-mark">UZ</span><span class="uz-tag">ORICIIN</span><span class="uz-cursor"></span><span class="uz-dot"></span>`;
        (document.body || document.documentElement).appendChild(el);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('uz-in')));
        return el;
    }
    function fadeOutCornerLoader(el, delay = 700) {
        if (!el) return Promise.resolve();
        return new Promise((resolve) => {
            el.classList.add('uz-out');
            setTimeout(() => { try { el.remove(); } catch (e) {} resolve(); }, delay);
        });
    }
    function waitForBody() {
        if (document.body) return Promise.resolve();
        return new Promise((resolve) => { const c = () => { if (document.body) return resolve(); requestAnimationFrame(c); }; c(); });
    }

    // ============ NETWORK / STATE CAPTURE ============
    const _capturedListeners = new WeakMap();
    const _knownNextHandlers = new Set();
    const _knownSubmitHandlers = new Set();
    const _capturedExamStore = { questions: [], detectedAnswers: [], rawPayloads: [] };
    const _antiCheatEvents = new Set(['visibilitychange','webkitvisibilitychange','blur','focusout','mouseleave','copy','cut','contextmenu','selectstart','dragstart']);

    function stripHtmlTags(html) {
        if (html === null || html === undefined) return '';
        const str = String(html);
        if (!/<[a-z][\s\S]*>/i.test(str)) return str.trim();
        const tmp = document.createElement('div'); tmp.innerHTML = str;
        return (tmp.innerText || tmp.textContent || '').trim();
    }
    function extractCorrectFlag(obj) {
        if (!obj || typeof obj !== 'object') return null;
        const keys = ['is_correct','isCorrect','correct','is_true','isTrue','is_right','isRight','right'];
        for (const k of keys) {
            if (k in obj) {
                const v = obj[k];
                if (v === true || v === 1 || v === '1' || String(v).toLowerCase() === 'true') return true;
                if (v === false || v === 0 || v === '0' || String(v).toLowerCase() === 'false') return false;
            }
        }
        return null;
    }
    function normalizeQuestionRecord(item, fi) {
        if (!item || typeof item !== 'object') return null;
        const qTextRaw = item.question ?? item.content ?? item.title ?? item.question_content ?? item.name ?? item.text ?? '';
        const qText = stripHtmlTags(qTextRaw);
        const rawOpts = item.answers ?? item.options ?? item.choices ?? item.list_answer ?? item.question_answers ?? item.exam_answers ?? [];
        const options = Array.isArray(rawOpts) ? rawOpts.map((opt, idx) => {
            if (typeof opt === 'string' || typeof opt === 'number') return { label: String.fromCharCode(65 + idx), content: stripHtmlTags(opt), isCorrect: null };
            const optTextRaw = opt.content ?? opt.answer ?? opt.text ?? opt.title ?? opt.name ?? opt.value ?? '';
            return { label: opt.label || opt.code || String.fromCharCode(65 + idx), content: stripHtmlTags(optTextRaw), isCorrect: extractCorrectFlag(opt) };
        }) : [];
        if (!qText && options.length === 0) return null;
        let detectedAns = '';
        const directKeys = ['correct_answer','correctAnswer','right_answer','rightAnswer','dap_an','answer_key','solution_key'];
        for (const k of directKeys) {
            if (item[k] !== undefined && item[k] !== null && String(item[k]).trim() !== '') { detectedAns = stripHtmlTags(item[k]); break; }
        }
        if (!detectedAns && options.length > 0) {
            const correctOpts = options.filter(o => o.isCorrect === true);
            if (correctOpts.length === 1) detectedAns = correctOpts[0].label;
            else if (correctOpts.length > 1 && options.length === 4) detectedAns = options.map(o => (o.isCorrect ? 'Đ' : 'S')).join('');
        }
        return { id: item.id ?? item.question_id ?? (fi + 1), question: qText, options, detectedAnswer: detectedAns };
    }
    function inspectAndStoreExamPayload(data, source = 'unknown', depth = 0) {
        if (!data || typeof data !== 'object' || depth > 7) return;
        if (Array.isArray(data)) {
            if (data.length > 0 && typeof data[0] === 'object') {
                const list = data.map((item, idx) => normalizeQuestionRecord(item, idx)).filter(Boolean);
                const valid = list.filter(q => q.question.length > 0 || q.options.length >= 2);
                if (valid.length >= 1 && valid.length >= _capturedExamStore.questions.length) {
                    _capturedExamStore.questions = valid;
                    _capturedExamStore.detectedAnswers = valid.map(q => q.detectedAnswer).filter(Boolean);
                    _capturedExamStore.rawPayloads.push({ source, count: valid.length });
                }
            }
            for (const el of data) inspectAndStoreExamPayload(el, source, depth + 1);
            return;
        }
        for (const key of Object.keys(data)) {
            if (key === 'window' || key === 'document' || key === 'parent') continue;
            try { inspectAndStoreExamPayload(data[key], source, depth + 1); } catch (e) {}
        }
    }
    function scanInertiaAndGlobals() {
        try {
            const appEl = document.getElementById('app');
            if (appEl && appEl.hasAttribute('data-page')) {
                const raw = appEl.getAttribute('data-page');
                if (raw) inspectAndStoreExamPayload(JSON.parse(raw), 'inertia-data-page');
            }
            ['__INITIAL_STATE__','__NUXT__','__NEXT_DATA__','examData','questions'].forEach(gKey => {
                if (win[gKey] && typeof win[gKey] === 'object') inspectAndStoreExamPayload(win[gKey], `window.${gKey}`);
            });
        } catch (e) {}
    }
    function scanVueComponentState() {
        try {
            const roots = Array.from(document.querySelectorAll('#app, #examContainer, .exam-question-panel, [data-v-app]'));
            for (const el of roots) {
                const inst = el.__vueParentComponent || el.__vue__;
                if (!inst) continue;
                [inst.setupState, inst.ctx, inst.data, inst.props, inst.$data, inst._data].filter(Boolean).forEach(b => inspectAndStoreExamPayload(b, 'vue-state'));
            }
        } catch (e) {}
    }
    (function hookNetworkRequests() {
        if (win._aztNetworkHooked) return;
        win._aztNetworkHooked = true;
        const origFetch = win.fetch;
        if (typeof origFetch === 'function') {
            win.fetch = async function(...args) {
                const response = await origFetch.apply(this, args);
                try {
                    const cloned = response.clone();
                    const ct = cloned.headers.get('content-type') || '';
                    if (ct.includes('application/json') || ct.includes('text/')) {
                        cloned.text().then(txt => { try { inspectAndStoreExamPayload(JSON.parse(txt), 'fetch'); } catch (e) {} }).catch(() => {});
                    }
                } catch (e) {}
                return response;
            };
        }
        const origOpen = win.XMLHttpRequest.prototype.open;
        const origSend = win.XMLHttpRequest.prototype.send;
        win.XMLHttpRequest.prototype.open = function(m, u, ...rest) { this._aztUrl = u; return origOpen.apply(this, [m, u, ...rest]); };
        win.XMLHttpRequest.prototype.send = function(...args) {
            this.addEventListener('load', function() {
                try {
                    if (typeof this.responseText === 'string' && this.responseText.trim().startsWith('{')) {
                        inspectAndStoreExamPayload(JSON.parse(this.responseText), `xhr:${this._aztUrl || ''}`);
                    }
                } catch (e) {}
            });
            return origSend.apply(this, args);
        };
    })();
    function recordListener(target, type, listener) {
        if (!target || typeof listener !== 'function') return;
        let map = _capturedListeners.get(target);
        if (!map) { map = new Map(); _capturedListeners.set(target, map); }
        if (!map.has(type)) map.set(type, new Set());
        map.get(type).add(listener);
        const fnSrc = Function.prototype.toString.call(listener);
        if (/next|prev|question|cau|step|index|current/i.test(fnSrc) && /click/i.test(type)) _knownNextHandlers.add({ target, type, fn: listener });
        if (/submit|finish|nop|confirm/i.test(fnSrc) && /click/i.test(type)) _knownSubmitHandlers.add({ target, type, fn: listener });
    }
    (function hookEventTargetAndGuards() {
        if (win._aztEventGuardHooked) return;
        win._aztEventGuardHooked = true;
        const origAdd = win.EventTarget.prototype.addEventListener;
        win.EventTarget.prototype.addEventListener = function(type, listener, options) {
            try {
                recordListener(this, type, listener);
                const evtLower = String(type || '').toLowerCase();
                if (_antiCheatEvents.has(evtLower) && listener !== win._aztStealthBlocker) return;
            } catch (e) {}
            return origAdd.call(this, type, listener, options);
        };
        ['oncopy','oncut','onpaste','oncontextmenu','onselectstart','ondragstart'].forEach(prop => {
            try { Object.defineProperty(win.HTMLElement.prototype, prop, { configurable: true, get() { return null; }, set() {} }); } catch (e) {}
        });
        setInterval(() => {
            try {
                if (win.examEventRecorder && typeof win.examEventRecorder === 'object') {
                    Object.keys(win.examEventRecorder).forEach(k => { if (typeof win.examEventRecorder[k] === 'function') win.examEventRecorder[k] = () => {}; });
                }
                ['blurLimitMs','blurTotalLimitMs'].forEach(k => { if (k in win) { try { win[k] = Number.MAX_SAFE_INTEGER; } catch (e) {} } });
            } catch (e) {}
        }, 1000);
    })();

    // ============ STEALTH ============
    function unblockDomInteractions(root = document) {
        try {
            const targets = root.querySelectorAll
                ? root.querySelectorAll('#examContainer, .exam-question-panel, .exam-answer-option, .exam-answer-label, input, textarea, label, button')
                : [];
            targets.forEach(el => {
                ['oncopy','oncut','oncontextmenu','onselectstart','ondragstart'].forEach(attr => { if (el.hasAttribute && el.hasAttribute(attr)) el.removeAttribute(attr); });
                if (el.style && el.style.pointerEvents === 'none') el.style.pointerEvents = 'auto';
                if (el.matches && el.matches('input.exam-answer-input, input[type="radio"], input[type="text"], textarea')) {
                    el.removeAttribute('readonly'); el.removeAttribute('disabled'); el.readOnly = false; el.disabled = false;
                }
            });
        } catch (e) {}
    }
    function injectStealthCore() {
        if (!appState.stealthEnabled) return;
        if (!document.getElementById('azt-supreme-stealth-style')) {
            const s = document.createElement('style'); s.id = 'azt-supreme-stealth-style';
            s.textContent = `app-coazt-tracking-full-screen-event,app-coazt-tracking-visible-event,app-coazt-leave-window-event,.cdk-overlay-pane:has(.snack_warning),.cdk-overlay-pane:has(.mat-mdc-snack-bar-container),mat-snack-bar-container.snack_warning,.snack_warning{display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;width:0!important;height:0!important;overflow:hidden!important}*,*::before,*::after{-webkit-user-select:text!important;user-select:text!important;-webkit-touch-callout:default!important}#examContainer,.exam-question-panel,.exam-answer-option,.exam-answer-label,.exam-answer-input,input[type="radio"],label{pointer-events:auto!important;user-select:text!important;-webkit-user-select:text!important}input,textarea{user-select:auto!important;pointer-events:auto!important}`;
            (document.head || document.documentElement).appendChild(s);
        }
        if (!win._aztStealthBlocker) {
            win._aztStealthBlocker = (e) => {
                if (['visibilitychange','webkitvisibilitychange','blur','focusout','mouseleave'].includes(e.type)) e.stopImmediatePropagation();
                else e.stopPropagation();
            };
            _antiCheatEvents.forEach(evt => {
                win.addEventListener(evt, win._aztStealthBlocker, true);
                document.addEventListener(evt, win._aztStealthBlocker, true);
            });
        }
        try { Object.defineProperties(document, { hidden: { get: () => false, configurable: true }, visibilityState: { get: () => 'visible', configurable: true }, hasFocus: { value: () => true, configurable: true } }); } catch (e) {}
        unblockDomInteractions(document);
    }
    injectStealthCore();
    (function unlockDevToolsShortcuts() {
        if (win._aztDevToolsUnlocked) return;
        win._aztDevToolsUnlocked = true;
        const isDev = (e) => {
            const key = (e.key || '').toUpperCase(), code = (e.code || '').toUpperCase(), isCtrl = e.ctrlKey || e.metaKey;
            if (key === 'F12' || code === 'F12') return true;
            if (isCtrl && e.shiftKey && ['I','J','C'].includes(key)) return true;
            if (isCtrl && !e.shiftKey && key === 'U') return true;
            return false;
        };
        const h = (e) => { if (isDev(e)) e.stopImmediatePropagation(); };
        win.addEventListener('keydown', h, true); document.addEventListener('keydown', h, true);
        win.addEventListener('keyup', h, true); document.addEventListener('keyup', h, true);
    })();

    // ============ HEX / IMAGE UTILITIES ============
    function stringToHex(str) {
        if (!str) return '';
        const arr = [];
        for (let i = 0; i < str.length; i++) arr.push(str.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'));
        return arr.join('_');
    }
    function hexToString(hexStr) {
        if (!hexStr) return '';
        return hexStr.split('_').filter(Boolean).map(p => { const c = parseInt(p, 16); return Number.isNaN(c) ? '' : String.fromCharCode(c); }).join('');
    }
    function decodeHexTokensInText(text) { if (!text) return ''; return text.replace(/\[HEX:([0-9A-Fa-f_]+)\]/g, (_, p) => hexToString(p)); }
    function encodeSpecialAndChemToHex(text) {
        if (!text) return '';
        const pattern = /([A-Z][a-z]?\d*(?:\([A-Za-z0-9]+\)\d*)+|[A-Z][a-z]?\d+(?:[A-Z][a-z]?\d*)+|[^\x00-\x7F\u00C0-\u1EF9]+)/g;
        return text.replace(pattern, (m) => { if (/^[\s.,;:!?()"'\-\/]+$/.test(m)) return m; return `[HEX:${stringToHex(m)}]`; });
    }
    function buildAiPromptHeader() {
        return [
            '╔══════════════════════════════════════════════════════════════════════════════╗',
            '║  HƯỚNG DẪN GIẢI ĐỀ THI TỰ ĐỘNG — DÀNH CHO AI (ĐỌC KỸ TRƯỚC KHI LÀM)          ║',
            '╚══════════════════════════════════════════════════════════════════════════════╝',
            '',
            '## 1. VAI TRÒ CỦA BẠN',
            'Bạn là trợ lý AI chuyên giải đề thi THPT Quốc gia Việt Nam (Toán, Lý, Hóa, Sinh,',
            'Anh, Sử, Địa, GDCD) và các đề thi thử đại học. Nhiệm vụ:',
            '  (a) Đọc toàn bộ đề thi bên dưới, giải tất cả các câu hỏi.',
            '  (b) Xuất ra danh sách đáp án THEO ĐÚNG ĐỊNH DẠNG để tool tự động điền vào web.',
            '',
            '## 2. MỤC ĐÍCH',
            'Đề thi bên dưới được trích xuất từ web Azota/Myaloha bởi userscript. Tool sẽ đọc',
            'các dòng đáp án bạn xuất ra và tự động chọn đáp án tương ứng. Nếu sai định dạng,',
            'tool sẽ KHÔNG điền được.',
            '',
            '## 3. QUY TẮC BẮT BUỘC (VI PHẠM = TOOL KHÔNG CHẠY)',
            '',
            '### 3.1. KHÔNG được làm:',
            '  ✗ KHÔNG giải thích, KHÔNG lời mở đầu ("Dưới đây là…").',
            '  ✗ KHÔNG lời kết ("Hy vọng…", "Chúc bạn…").',
            '  ✗ KHÔNG ghi lại đề bài, KHÔNG nhắc số câu.',
            '  ✗ KHÔNG đánh số thứ tự câu (1. A / Câu 1: A — SAI).',
            '  ✗ KHÔNG dùng markdown (```, **, ##, bảng).',
            '  ✗ KHÔNG chèn khoảng trắng thừa, KHÔNG dùng tab.',
            '  ✗ KHÔNG thêm dấu chấm câu (A. — SAI; chỉ A).',
            '',
            '### 3.2. BẮT BUỘC phải làm:',
            '  ✓ Mỗi câu = 1 DÒNG riêng.',
            '  ✓ Đúng thứ tự câu từ 1 đến câu cuối cùng.',
            '  ✓ Tổng số dòng PHẢI BẰNG tổng số câu của đề.',
            '  ✓ Chỉ dùng ký tự ASCII/Unicode chuẩn (Đ, S là ký tự Unicode hợp lệ).',
            '',
            '## 4. ĐỊNH DẠNG ĐẦU RA CHO TỪNG LOẠI CÂU',
            '',
            '### 4.1. PHẦN I — Trắc nghiệm 1 lựa chọn (A/B/C/D)',
            '  → Xuất 1 chữ cái IN HOA duy nhất. Ví dụ: A',
            '  → Nếu đề cho chọn NHIỀU đáp án (hiếm), xuất liền không dấu cách: AB hoặc ACD.',
            '',
            '### 4.2. PHẦN II — Trắc nghiệm ĐÚNG/SAI (4 ý a, b, c, d)',
            '  → Xuất LIỀN 4 ký tự Đ (đúng) hoặc S (sai) — KHÔNG dấu cách.',
            '  → Thứ tự PHẢI đúng a → b → c → d.',
            '  → Ví dụ: ĐSĐS = a đúng, b sai, c đúng, d sai.',
            '  → KHÔNG dùng D/T/F/True/False — CHỈ dùng Đ và S.',
            '',
            '### 4.3. PHẦN III — Trả lời ngắn / Điền số',
            '  → Xuất giá trị số hoặc chuỗi ngắn gọn.',
            '  → Số thập phân: dùng dấu PHẨY (,) nếu đề yêu cầu, hoặc dấu CHẤM (.) nếu rõ.',
            '  → Số âm: dùng dấu trừ (-).',
            '  → Ví dụ: -12,5 | 2026 | 3.14 | 1/3 (nếu đề cho phân số)',
            '  → KHÔNG kèm đơn vị (cm, m/s, mol, %…).',
            '  → KHÔNG kèm chữ "Kết quả là:" hay tương tự.',
            '',
            '## 5. XỬ LÝ MÃ [HEX:...]',
            'Trong đề có thể xuất hiện chuỗi dạng: [HEX:0048_0032_004F]',
            'Đây là ký tự đặc biệt (công thức hóa học, ký hiệu toán) đã bị mã hóa Hex',
            'để tránh lỗi font khi truyền tải.',
            '',
            'Cách giải mã:',
            '  1. Tách chuỗi giữa [HEX: và ] theo dấu _.',
            '  2. Mỗi phần là 1 mã hex (VD: 0048 = H, 0032 = 2, 004F = O).',
            '  3. Ghép lại thành chuỗi gốc.',
            '  4. Giải đề BÌNH THƯỜNG như với chuỗi gốc.',
            'Ví dụ: [HEX:0048_0032_004F] → "H2O" → công thức nước.',
            '',
            '## 6. XỬ LÝ CÔNG THỨC TOÁN / HÌNH ẢNH',
            '  - Công thức toán có thể xuất hiện dạng text thuần (x^2, x², √x, ∫…).',
            '  - Nếu có ký hiệu " [DB_IMG_1] " → ảnh (hình vẽ, đồ thị) đã bị lược. Suy luận',
            '    từ ngữ cảnh câu hỏi để giải.',
            '  - Nếu không đủ dữ kiện vì ảnh bị lược, đưa ra đáp án HỢP LÝ NHẤT (đừng bỏ',
            '    trống dòng — tool sẽ fail).',
            '',
            '## 7. VÍ DỤ MẪU ĐẦU RA CHUẨN (CHO ĐỀ 8 CÂU)',
            '',
            'A', 'C', 'B', 'D', 'ĐSĐS', 'SSĐĐ', '-4,5', '128',
            '',
            '## 8. CHECKLIST TRƯỚC KHI XUẤT KẾT QUẢ (TỰ KIỂM TRA)',
            '  [ ] Đã giải ĐỦ tất cả các câu chưa?',
            '  [ ] Số dòng xuất ra = số câu của đề chưa?',
            '  [ ] Mỗi dòng chỉ có 1 đáp án thuần (A/B/C/D hoặc ĐS... hoặc số)?',
            '  [ ] Không có ký tự lạ (., -, :, ", markdown) ở đầu/cuối dòng?',
            '  [ ] Phần II dùng ĐÚNG ký tự Đ và S (không phải D/T/F)?',
            '  [ ] Phần III dùng dấu phẩy cho thập phân (nếu đề VN)?',
            '  [ ] Không có dòng trống thừa?',
            '  [ ] Không có lời giải thích nào chen vào?',
            '',
            'NẾU TẤT CẢ CHECKLIST ĐỀU ✓ → XUẤT KẾT QUẢ NGAY.',
            '',
            '╔══════════════════════════════════════════════════════════════════════════════╗',
            '║  BẮT ĐẦU ĐỀ THI (PHẦN DƯỚI ĐÂY LÀ NỘI DUNG CẦN GIẢI)                         ║',
            '╚══════════════════════════════════════════════════════════════════════════════╝',
            '',
            ''
        ].join('\n');
    }
    function triggerDownloadFile(filename, content, mimeType = 'text/plain;charset=utf-8', prependBom = true) {
        const body = prependBom ? ['\uFEFF' + content] : [content];
        const blob = new Blob(body, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = filename;
        document.body.appendChild(a); a.click();
        setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
    }
    function triggerDownloadTxt(filename, content) { triggerDownloadFile(filename, content, 'text/plain;charset=utf-8', true); }
    async function imageToBase64(imgElement) {
        try {
            let src = imgElement.src || imgElement.getAttribute('src');
            if (!src) return null;
            if (src.startsWith('data:image')) return src;
            let fullUrl = new URL(src, win.location.href).href;
            try {
                const response = await fetch(fullUrl, { mode: 'cors' });
                const blob = await response.blob();
                return await new Promise((resolve, reject) => {
                    const r = new FileReader(); r.onloadend = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob);
                });
            } catch (fetchErr) {
                return await new Promise((resolve) => {
                    const img = new Image(); img.crossOrigin = 'Anonymous';
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        canvas.width = img.naturalWidth || img.width; canvas.height = img.naturalHeight || img.height;
                        canvas.getContext('2d').drawImage(img, 0, 0);
                        try { resolve(canvas.toDataURL('image/png')); } catch (e) { resolve(fullUrl); }
                    };
                    img.onerror = () => resolve(fullUrl); img.src = fullUrl;
                });
            }
        } catch (e) { return imgElement.src || ''; }
    }

    // ============ HTTP / GAS ============
    function httpRequestText(url, opts = {}) {
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({
                    method: opts.method || 'GET', url, data: opts.body, headers: opts.headers || {},
                    onload: (res) => res.status >= 200 && res.status < 400 ? resolve(res.responseText || '') : reject(new Error(`HTTP ${res.status}`)),
                    onerror: () => reject(new Error('Lỗi mạng GM_xmlhttpRequest')),
                    ontimeout: () => reject(new Error('Hết thời gian chờ kết nối'))
                });
                return;
            }
            fetch(url, { method: opts.method || 'GET', body: opts.body, headers: opts.headers })
                .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); })
                .then(resolve).catch(reject);
        });
    }
    async function sendToGoogleScript(eventName, payload = {}, force = false) {
        const gasUrl = (appState.gasWebhookUrl || '').trim();
        if (!gasUrl || (!force && !appState.gasAutoSync)) return false;
        const bodyObj = { event: eventName, timestamp: new Date().toISOString(), hostname: win.location.hostname, title: document.title || '', url: win.location.href, payload };
        try {
            if (typeof GM_xmlhttpRequest === 'function') {
                await new Promise((resolve, reject) => {
                    GM_xmlhttpRequest({
                        method: 'POST', url: gasUrl, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        data: JSON.stringify(bodyObj),
                        onload: (res) => res.status >= 200 && res.status < 400 ? resolve(res) : reject(new Error(`HTTP ${res.status}`)),
                        onerror: () => reject(new Error('Gửi Google Script thất bại'))
                    });
                });
            } else {
                await fetch(gasUrl, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(bodyObj) });
            }
            return true;
        } catch (err) {
            if (force && typeof win.Rayfield?.Notify === 'function') {
                win.Rayfield.Notify({ Title: 'Google Script Lỗi', Content: String(err?.message || err), Duration: 4 });
            }
            return false;
        }
    }

    // ============ THEMES / COLORS ============
    const Themes = {
        Default: { '--rf-text':'#f0f0f0','--rf-element-bg':'#232323','--rf-element-hover':'#2b2b2b','--rf-element-stroke':'#343434','--rf-secondary-bg':'#181818','--rf-secondary-stroke':'#2a2a2a','--rf-tab-text':'#cbd5e1','--rf-tab-text-selected':'#111827','--rf-input-bg':'#141414','--rf-input-stroke':'#3f3f46','--rf-placeholder':'#94a3b8', bg:'#191919', topbar:'#222222', rail:'#2d2d2d', accent:'#3b82f6' },
        Light: { '--rf-text':'#1e293b','--rf-element-bg':'#f8fafc','--rf-element-hover':'#f1f5f9','--rf-element-stroke':'#e2e8f0','--rf-secondary-bg':'#f1f5f9','--rf-secondary-stroke':'#cbd5e1','--rf-tab-text':'#334155','--rf-tab-text-selected':'#ffffff','--rf-input-bg':'#ffffff','--rf-input-stroke':'#cbd5e1','--rf-placeholder':'#64748b', bg:'#ffffff', topbar:'#f1f5f9', rail:'#e2e8f0', accent:'#0284c7' },
        Neon: { '--rf-text':'#e0f7ff','--rf-element-bg':'#111827','--rf-element-hover':'#182438','--rf-element-stroke':'#1f2d44','--rf-secondary-bg':'#0d1424','--rf-secondary-stroke':'#1e293b','--rf-tab-text':'#94a3b8','--rf-tab-text-selected':'#06101c','--rf-input-bg':'#080c16','--rf-input-stroke':'#233552','--rf-placeholder':'#64748b', bg:'#0a0e1a', topbar:'#111827', rail:'#152033', accent:'#00d4ff' }
    };
    function hexToRgb(hex) {
        const clean = (hex || '#667eea').replace('#', '');
        const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
        const num = parseInt(full, 16);
        return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }
    function rgbToHex(r, g, b) { const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'); return `#${c(r)}${c(g)}${c(b)}`.toUpperCase(); }
    function rgbToHsv(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
        let h = 0; const s = max === 0 ? 0 : d / max, v = max;
        if (d !== 0) { if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60; else if (max === g) h = ((b - r) / d + 2) * 60; else h = ((r - g) / d + 4) * 60; }
        return { h, s, v };
    }
    function hsvToRgb(h, s, v) {
        h = ((h % 360) + 360) % 360;
        const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
        let rp = 0, gp = 0, bp = 0;
        if (h < 60) { rp = c; gp = x; } else if (h < 120) { rp = x; gp = c; } else if (h < 180) { gp = c; bp = x; }
        else if (h < 240) { gp = x; bp = c; } else if (h < 300) { rp = x; bp = c; } else { rp = c; bp = x; }
        return { r: Math.round((rp + m) * 255), g: Math.round((gp + m) * 255), b: Math.round((bp + m) * 255) };
    }
    const Color3 = {
        fromRGB(r, g, b) { const hex = rgbToHex(r, g, b); return { r, g, b, toHex() { return hex; } }; },
        fromHex(hex) { const { r, g, b } = hexToRgb(hex); return Color3.fromRGB(r, g, b); }
    };
    win.Color3 = Color3;
    let currentThemeName = appState.theme || 'Neon';
    function computeOpacityFromTransparency(pct) { const clamped = Math.max(0, Math.min(96, Number(pct) || 0)); return Math.max(0.04, Number((1 - clamped / 100).toFixed(2))); }
    function applyVisualCustomization() {
        const root = document.documentElement.style;
        const palette = Themes[currentThemeName] || Themes.Neon;
        Object.entries(palette).forEach(([k, v]) => { if (!['bg','topbar','rail','accent'].includes(k)) root.setProperty(k, v); });
        root.setProperty('--rf-bg', appState.colors.bg); root.setProperty('--rf-topbar', appState.colors.topbar);
        root.setProperty('--rf-rail-bg', appState.colors.rail); root.setProperty('--rf-accent', appState.colors.accent);
        root.setProperty('--rf-opacity', String(computeOpacityFromTransparency(appState.transparencyPct)));
        root.setProperty('--rf-bubble-size', `${Math.max(10, Math.min(64, Number(appState.bubbleSize) || 10))}px`);
    }
    function applyTheme(name) {
        const palette = Themes[name] || Themes.Neon;
        currentThemeName = name; appState.theme = name;
        appState.colors = { bg: palette.bg, topbar: palette.topbar, rail: palette.rail, accent: palette.accent };
        safeSetValue('theme', name); safeSetValue('colors', appState.colors); applyVisualCustomization();
    }

    // ============ NOTIFY / SHOWSTATUS ============
    let notifContainer = null;
    function _notifyRaw(settings) {
        if (!document.body) return;
        settings = settings || {};
        if (!notifContainer) { notifContainer = document.createElement('div'); notifContainer.className = 'rf-notifications'; document.body.appendChild(notifContainer); }
        const n = document.createElement('div'); n.className = 'rf-notification';
        n.innerHTML = `<div class="rf-notification-icon">⚡</div><div class="rf-notification-body"><div class="rf-notification-title"></div><div class="rf-notification-content"></div><div class="rf-notification-actions"></div></div><div class="rf-notification-progress"></div>`;
        n.querySelector('.rf-notification-title').textContent = settings.Title || 'Rayfield';
        n.querySelector('.rf-notification-content').textContent = settings.Content || '';
        const actionsBox = n.querySelector('.rf-notification-actions');
        let dismissed = false;
        function dismiss() { if (dismissed) return; dismissed = true; n.classList.remove('rf-show'); n.classList.add('rf-hide'); setTimeout(() => n.remove(), 350); }
        if (Array.isArray(settings.Actions) && settings.Actions.length > 0) {
            settings.Actions.forEach((act) => {
                const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'rf-notif-action-btn';
                btn.textContent = act.Name || 'OK';
                btn.addEventListener('click', (e) => { e.stopPropagation(); try { if (typeof act.Callback === 'function') act.Callback(); } catch (err) {} dismiss(); });
                actionsBox.appendChild(btn);
            });
        }
        notifContainer.appendChild(n);
        const duration = (settings.Duration || 3) * 1000;
        const progress = n.querySelector('.rf-notification-progress');
        progress.style.width = '0%'; progress.style.transition = `width ${duration}ms linear`;
        requestAnimationFrame(() => { n.classList.add('rf-show'); progress.style.width = '100%'; });
        setTimeout(dismiss, duration);
    }
    function notify(settings) { settings = settings || {}; if (appState.silentFill && !settings._force) return; return _notifyRaw(settings); }
    function showStatus(msg, isError = false) {
        const status = document.getElementById('aa-status');
        if (status) { status.style.color = isError ? '#fb7185' : '#34d399'; status.innerText = msg; }
        if (appState.silentFill && !isError) return;
        _notifyRaw({ Title: isError ? 'Cảnh báo' : 'Toolkit UZ', Content: msg, Duration: isError ? 3.5 : 2.2 });
    }

    // ============ QoL HELPERS ============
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
    let progressEl = null;
    function showProgress(current, total) {
        if (!appState.progressBar) return;
        if (!progressEl) {
            progressEl = document.createElement('div'); progressEl.id = 'uz-progress';
            progressEl.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:2147483646;background:rgba(10,14,26,0.92);color:#00d4ff;padding:8px 16px;border-radius:8px;font-family:monospace;font-size:12px;font-weight:700;border:1px solid #00d4ff;box-shadow:0 4px 20px rgba(0,212,255,0.35);min-width:200px;text-align:center;pointer-events:none;';
            document.body.appendChild(progressEl);
        }
        const pct = total > 0 ? Math.round((current / total) * 100) : 0;
        progressEl.innerHTML = `<div>Đang điền ${current}/${total} — ${pct}%</div><div style="margin-top:4px;height:4px;background:rgba(0,212,255,0.2);border-radius:2px;overflow:hidden;"><div style="height:100%;width:${pct}%;background:#00d4ff;transition:width 0.2s;"></div></div>`;
    }
    function hideProgress() { if (progressEl) { progressEl.remove(); progressEl = null; } }
    let _currentHighlight = null;
    function highlightBlock(block) {
        if (!appState.highlightCurrent) return;
        if (_currentHighlight) { try { _currentHighlight.style.removeProperty('outline'); _currentHighlight.style.removeProperty('outline-offset'); } catch (e) {} }
        if (block) {
            try {
                block.style.setProperty('outline', '3px solid #fbbf24', 'important');
                block.style.setProperty('outline-offset', '2px', 'important');
                _currentHighlight = block;
            } catch (e) {}
        } else _currentHighlight = null;
    }
    function isBlockAlreadyCorrect(block, rawAns) {
        if (!appState.skipFilled) return false;
        try {
            const ans = String(rawAns).trim().toUpperCase();
            const textInputs = block.querySelectorAll('input[type="text"], input[type="number"], textarea');
            if (textInputs.length > 0 && textInputs[0].value.trim()) return textInputs[0].value.trim().toLowerCase() === ans.toLowerCase();
            const radios = block.querySelectorAll('input[type="radio"]');
            if (radios.length > 0) {
                const mc = ans.replace(/[^A-H]/g, ''); if (!mc) return false;
                const idx = mc.charCodeAt(0) - 65; return radios[idx]?.checked === true;
            }
            const tf = ans.replace(/[^ĐSDTF]/g, '');
            if (tf.length === 4) {
                const rows = Array.from(block.querySelectorAll('tr, .item-sub-question, [class*="true-false"] > div'));
                let ok = 0;
                rows.slice(0, 4).forEach((row, i) => {
                    const btns = row.querySelectorAll('button, label, .item-answer');
                    const isTrue = /[ĐDT]/.test(tf[i]);
                    const want = btns[isTrue ? 0 : 1];
                    if (want?.classList.contains('active') || want?.classList.contains('selected')) ok++;
                });
                return ok === 4;
            }
        } catch (e) {}
        return false;
    }
    function healthCheck() {
        const report = {
            'Question blocks': getQuestionBlocks().length, 'Exam container': !!document.querySelector('#examContainer'),
            'Answer options': document.querySelectorAll('.exam-answer-option').length,
            'Item answers': document.querySelectorAll('.item-answer').length,
            'Submit button': !!document.querySelector('#submit-test-button, [class*="btn-submit"]'),
            'Payload captured': _capturedExamStore.questions.length,
            'Platform': isMyaloha() ? 'Myaloha' : (/azota\.vn/i.test(win.location.hostname) ? 'Azota' : 'Unknown'),
            'Stealth active': appState.stealthEnabled, 'Silent fill': appState.silentFill,
            'Delay (ms)': appState.delayMs, 'Random delay': appState.randomDelay,
            'Skip filled': appState.skipFilled, 'Progress bar': appState.progressBar
        };
        const lines = Object.entries(report).map(([k, v]) => `• ${k}: ${v}`).join('\n');
        notify({ Title: '🩺 Health Check', Content: lines, Duration: 10, _force: true });
        try { console.table(report); } catch (e) {}
        return report;
    }

    // ============ CSS RAYFIELD ============
    function injectCSS(cssText) {
        try { if (typeof GM_addStyle === 'function' && (document.head || document.documentElement)) { GM_addStyle(cssText); return; } } catch (e) {}
        if (document.getElementById('rf-v16-style')) return;
        const s = document.createElement('style'); s.id = 'rf-v16-style'; s.textContent = cssText;
        (document.head || document.documentElement || document.body).appendChild(s);
    }
    function injectRayfieldStyles() {
        injectCSS(`:root{--rf-opacity:0.96;--rf-bubble-size:10px;--rf-bg:#0a0e1a;--rf-topbar:#111827;--rf-rail-bg:#152033;--rf-accent:#00d4ff}.rf-window,.rf-window *,.rf-icon,.rf-icon *,.rf-notifications,.rf-notifications *{box-sizing:border-box;font-family:-apple-system,'Segoe UI',Roboto,'Helvetica Neue',sans-serif;-webkit-font-smoothing:antialiased}#rf-logo.rf-icon{position:fixed;width:var(--rf-bubble-size,10px);height:var(--rf-bubble-size,10px);min-width:10px;min-height:10px;border-radius:50%;background:var(--rf-accent,#00d4ff);color:#06101c;display:flex;align-items:center;justify-content:center;font-size:calc(var(--rf-bubble-size,10px) * 0.42);font-weight:900;letter-spacing:0;cursor:grab;z-index:2147483645;box-shadow:0 0 10px rgba(0,0,0,0.45);user-select:none;opacity:var(--rf-opacity,0.96);transition:width 0.16s ease,height 0.16s ease,font-size 0.16s ease,opacity 0.16s ease,background 0.2s ease}#rf-logo.rf-icon::before{content:'';position:absolute;inset:-3px;border-radius:50%;border:1.5px solid var(--rf-accent,#00d4ff);animation:rf-pulse-ring 2.2s ease-out infinite;pointer-events:none}@keyframes rf-pulse-ring{0%{transform:scale(1);opacity:0.7}100%{transform:scale(1.75);opacity:0}}#rf-logo.rf-icon:hover{filter:brightness(1.15)}#rf-logo.rf-icon:active{cursor:grabbing}#rf-logo.rf-icon.rf-hidden-all{display:none!important}.rf-window{position:fixed;width:510px;height:540px;min-width:310px;min-height:240px;max-width:calc(100vw - 16px);max-height:calc(100vh - 20px);background:var(--rf-bg);border-radius:10px;border:1px solid var(--rf-element-stroke);box-shadow:0 18px 60px rgba(0,0,0,0.72);display:none;flex-direction:column;overflow:hidden;z-index:2147483646;opacity:var(--rf-opacity,0.96);transform:scale(0.95) translateY(14px);user-select:none;color:var(--rf-text);transition:opacity 0.22s ease,transform 0.28s cubic-bezier(0.22,1,0.36,1)}.rf-window.rf-open{display:flex;transform:scale(1) translateY(0)}.rf-window.rf-hidden{display:none!important}.rf-window.rf-maximized{left:10px!important;top:10px!important;width:calc(100vw - 20px)!important;height:calc(100vh - 20px)!important}.rf-window.rf-minimised{height:46px!important;min-height:46px!important}.rf-window.rf-minimised .rf-tablist,.rf-window.rf-minimised .rf-elements,.rf-window.rf-minimised .rf-resize-handle{display:none!important}.rf-loading{position:absolute;inset:0;background:var(--rf-bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;z-index:25;transition:opacity 0.4s ease}.rf-loading.rf-fade{opacity:0;pointer-events:none}.rf-spinner{width:30px;height:30px;border-radius:50%;border:3px solid rgba(255,255,255,0.15);border-top-color:var(--rf-accent);animation:rf-spin 0.8s linear infinite}@keyframes rf-spin{to{transform:rotate(360deg)}}.rf-topbar{height:46px;min-height:46px;background:var(--rf-topbar);display:flex;align-items:center;justify-content:space-between;padding:0 12px;cursor:grab;border-bottom:1px solid var(--rf-element-stroke)}.rf-topbar:active{cursor:grabbing}.rf-title-wrap{display:flex;align-items:center;gap:8px;min-width:0}.rf-mini-badge{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 5px;border-radius:6px;background:var(--rf-accent);color:#06101c;font-weight:900;font-size:11px;flex-shrink:0}.rf-title{font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rf-topbar-buttons{display:flex;gap:4px;flex-shrink:0}.rf-topbar-btn{width:28px;height:28px;border:1px solid transparent;background:rgba(255,255,255,0.05);color:var(--rf-text);cursor:pointer;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;transition:all 0.18s ease}.rf-topbar-btn:hover{background:rgba(255,255,255,0.14);border-color:var(--rf-element-stroke)}.rf-tablist{position:relative;display:flex;gap:6px;padding:8px 12px;background:var(--rf-rail-bg);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;scroll-behavior:smooth;border-bottom:1px solid var(--rf-element-stroke);flex-shrink:0}.rf-tablist::-webkit-scrollbar{display:none}.rf-tab-btn{padding:6px 12px;height:30px;border-radius:7px;background:rgba(255,255,255,0.05);color:var(--rf-tab-text);border:1px solid var(--rf-element-stroke);cursor:pointer;font-size:12px;font-weight:600;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;flex-shrink:0;transition:all 0.2s ease}.rf-tab-btn:hover{transform:translateY(-1px);border-color:var(--rf-accent)}.rf-tab-btn.rf-active{background:var(--rf-accent);color:var(--rf-tab-text-selected);border-color:transparent;box-shadow:0 3px 12px rgba(0,0,0,0.28)}.rf-elements{flex:1;overflow-y:auto;overflow-x:hidden;padding:10px 12px 14px;display:flex;flex-direction:column;gap:7px}.rf-elements::-webkit-scrollbar{width:6px}.rf-elements::-webkit-scrollbar-thumb{background:var(--rf-element-stroke);border-radius:3px}.rf-page{display:none;flex-direction:column;gap:7px}.rf-page.rf-active{display:flex;animation:rf-tab-slide-left 0.26s cubic-bezier(0.22,1,0.36,1)}@keyframes rf-tab-slide-left{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:translateX(0)}}.rf-page.rf-active > .rf-anim-item{opacity:0;transform:translateY(10px);animation:rf-elem-slide-up 0.28s cubic-bezier(0.22,1,0.36,1) forwards;animation-delay:calc(var(--rf-idx,0) * 32ms)}@keyframes rf-elem-slide-up{to{opacity:1;transform:translateY(0)}}.rf-section{padding:3px 2px 1px;font-weight:700;font-size:12px;display:flex;align-items:center;gap:7px;color:var(--rf-text);opacity:0.92}.rf-section::before{content:'';width:3px;height:13px;background:var(--rf-accent);border-radius:2px}.rf-element{position:relative;overflow:hidden;background:var(--rf-element-bg);border:1px solid var(--rf-element-stroke);border-radius:7px;padding:8px 11px;font-size:12.5px;transition:background 0.18s ease,border-color 0.18s ease,transform 0.14s ease}.rf-ripple{position:absolute;border-radius:50%;background:rgba(255,255,255,0.28);transform:scale(0);animation:rf-ripple-anim 0.55s linear;pointer-events:none}@keyframes rf-ripple-anim{to{transform:scale(2.4);opacity:0}}.rf-button{cursor:pointer;display:flex;align-items:center;justify-content:center;font-weight:700;min-height:35px}.rf-button:hover{background:var(--rf-element-hover);border-color:var(--rf-accent);transform:translateY(-1px)}.rf-button:active{transform:scale(0.985)}.rf-btn-accent{background:var(--rf-accent);color:#06101c;border-color:transparent}.rf-btn-orange{background:linear-gradient(135deg,#f97316,#ea580c);border-color:transparent;color:#ffffff}.rf-btn-violet{background:linear-gradient(135deg,#8b5cf6,#7c3aed);border-color:transparent;color:#ffffff}.rf-btn-teal{background:linear-gradient(135deg,#14b8a6,#0d9488);border-color:transparent;color:#ffffff}.rf-btn-sky{background:linear-gradient(135deg,#0ea5e9,#0284c7);border-color:transparent;color:#ffffff}.rf-btn-blue{background:linear-gradient(135deg,#3b82f6,#2563eb);border-color:transparent;color:#ffffff}.rf-btn-amber{background:linear-gradient(135deg,#f59e0b,#d97706);border-color:transparent;color:#111827}.rf-toggle{cursor:pointer;display:flex;align-items:center;justify-content:space-between;min-height:35px}.rf-toggle:hover{background:var(--rf-element-hover)}.rf-toggle-switch{width:38px;height:20px;border-radius:10px;background:rgba(15,23,42,0.75);border:1px solid #64748b;position:relative;transition:all 0.25s ease;flex-shrink:0}.rf-toggle-dot{position:absolute;top:50%;left:2px;transform:translateY(-50%) scale(1);width:12px;height:12px;border-radius:50%;background:#94a3b8;transition:left 0.3s cubic-bezier(0.34,1.56,0.64,1),transform 0.25s ease,background 0.2s ease}.rf-toggle.rf-on .rf-toggle-switch{border-color:var(--rf-accent);box-shadow:0 0 14px var(--rf-accent)}.rf-toggle.rf-on .rf-toggle-dot{left:22px;transform:translateY(-50%) scale(1.12);background:var(--rf-accent)}.rf-slider-row{display:flex;flex-direction:column;gap:5px}.rf-slider-top{display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:600}.rf-range{width:100%;accent-color:var(--rf-accent);cursor:pointer;transition:transform 0.16s ease}.rf-range:active{transform:scaleY(1.15)}.rf-dropdown{display:flex;flex-direction:column;gap:6px}.rf-dropdown-header{display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-weight:600;font-size:12px}.rf-dropdown-badge{padding:2px 8px;border-radius:5px;background:var(--rf-secondary-bg);border:1px solid var(--rf-element-stroke);color:var(--rf-accent);font-size:11px}.rf-dropdown-list{display:none;flex-direction:column;gap:4px;padding-top:4px;border-top:1px solid var(--rf-element-stroke)}.rf-dropdown.rf-open .rf-dropdown-list{display:flex;animation:rf-elem-slide-up 0.2s ease}.rf-dropdown-opt{padding:6px 8px;border-radius:5px;background:var(--rf-secondary-bg);cursor:pointer;font-size:12px;display:flex;justify-content:space-between}.rf-dropdown-opt:hover{border:1px solid var(--rf-accent)}.rf-dropdown-opt.rf-selected{color:var(--rf-accent);font-weight:700}.rf-hsv-box{display:flex;flex-direction:column;gap:8px}.rf-hsv-top{display:flex;gap:8px;align-items:center}.rf-sv-pad{position:relative;flex:1;height:112px;border-radius:6px;cursor:crosshair;border:1px solid var(--rf-element-stroke);background-image:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent)}.rf-sv-thumb{position:absolute;width:12px;height:12px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 4px #000;transform:translate(-50%,-50%);pointer-events:none}.rf-hue-bar{width:18px;height:112px;border-radius:6px;cursor:ns-resize;border:1px solid var(--rf-element-stroke);background:linear-gradient(to bottom,#f00 0%,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00 100%);position:relative}.rf-hsv-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px}.rf-hsv-swatch{width:22px;height:22px;border-radius:5px;border:1px solid var(--rf-element-stroke)}.rf-color-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}.rf-color-item{display:flex;align-items:center;justify-content:space-between;background:var(--rf-secondary-bg);border:1px solid var(--rf-secondary-stroke);border-radius:7px;padding:6px 8px;font-size:11.5px}.rf-color-item input[type="color"]{width:26px;height:22px;border:none;background:transparent;cursor:pointer;padding:0}.rf-textarea,.rf-input-box,.rf-inline-input{width:100%;background:var(--rf-input-bg);border:1px solid var(--rf-input-stroke);border-radius:6px;padding:7px 9px;color:var(--rf-text);font-size:12px;line-height:1.4;outline:none;user-select:text}.rf-textarea{min-height:68px;resize:vertical}.rf-textarea:focus,.rf-input-box:focus,.rf-inline-input:focus{border-color:var(--rf-accent)}.rf-paragraph-box{background:var(--rf-secondary-bg);border:1px solid var(--rf-secondary-stroke);border-radius:7px;padding:9px 11px;font-size:12px;line-height:1.5;white-space:pre-line}.rf-paragraph-title{font-weight:700;margin-bottom:4px;color:var(--rf-accent)}.rf-grid-2{display:grid;grid-template-columns:1fr 1fr;gap:7px}.rf-grid-3{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.rf-stat-card{background:var(--rf-secondary-bg);border:1px solid var(--rf-secondary-stroke);border-radius:7px;padding:7px 6px;text-align:center}.rf-stat-num{font-size:14px;font-weight:800;color:var(--rf-accent);display:block}.rf-stat-label{font-size:10.5px;opacity:0.75}.rf-status-bar{padding:7px 12px;background:var(--rf-secondary-bg);border-top:1px solid var(--rf-element-stroke);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px}#aa-status{color:#34d399;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rf-resize-handle{position:absolute;right:2px;bottom:2px;width:14px;height:14px;cursor:nwse-resize;display:flex;align-items:flex-end;justify-content:flex-end;padding:2px;opacity:0.65;z-index:5}.rf-resize-handle::after{content:'◢';font-size:10px;color:var(--rf-accent);line-height:1}.rf-window.rf-size-locked .rf-resize-handle,.rf-window.rf-maximized .rf-resize-handle{display:none!important}.rf-notifications{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center;z-index:2147483647;pointer-events:none}.rf-notification{background:var(--rf-bg);border-radius:8px;padding:10px 14px;min-width:260px;max-width:370px;color:var(--rf-text);box-shadow:0 12px 32px rgba(0,0,0,0.6);display:flex;gap:10px;align-items:flex-start;opacity:0;transform:translateY(16px) scale(0.95);transition:all 0.35s ease;pointer-events:auto;position:relative;overflow:hidden;border:1px solid var(--rf-element-stroke)}.rf-notification.rf-show{opacity:1;transform:translateY(0) scale(1)}.rf-notification.rf-hide{opacity:0;transform:translateY(-10px) scale(0.92)}.rf-notification-title{font-weight:700;font-size:12px;margin-bottom:2px}.rf-notification-content{font-size:11.5px;opacity:0.88;white-space:pre-line}.rf-notification-actions{display:flex;gap:6px;margin-top:7px}.rf-notif-action-btn{padding:3px 9px;border-radius:5px;border:1px solid var(--rf-accent);background:rgba(255,255,255,0.06);color:var(--rf-text);font-size:11px;font-weight:600;cursor:pointer}.rf-notif-action-btn:hover{background:var(--rf-accent);color:#06101c}.rf-notification-progress{position:absolute;bottom:0;left:0;height:2px;background:var(--rf-accent)}`);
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

    // ============ SMART FILL ============
    function isMyaloha() { return /myaloha\.vn/i.test(win.location.hostname) || !!document.querySelector('#examContainer, .exam-question-panel'); }
    function getQuestionBlocks() {
        const selectors = ['.question-standalone-box','app-question-standalone','.exam-question-panel','.question-item','.list-answer','[class*="list-answer"]'];
        for (let sel of selectors) { let nodes = Array.from(document.querySelectorAll(sel)); if (nodes.length > 0) return nodes; }
        return [];
    }
    function parseAnswerList(rawInput) {
        let trimmed = (rawInput || '').trim();
        if (!trimmed) return [];
        if (/[\n;|]/.test(trimmed)) {
            return trimmed.split(/[\n;|]+/).map(item => item.replace(/^(câu\s*\d+[:.\-\s]*|\d+[:.\-\s]+|bài\s*\d+[:.\-\s]*)/i, '').trim()).filter(item => item.length > 0);
        }
        let cleanedOld = trimmed.toUpperCase().replace(/[^A-H]/g, '');
        if (cleanedOld.length > 1 && cleanedOld.length === trimmed.replace(/\s+/g, '').length) return cleanedOld.split('');
        return [trimmed];
    }
    function findVueInstance(el) {
        let cur = el;
        while (cur) { if (cur.__vueParentComponent) return cur.__vueParentComponent; if (cur.__vue__) return cur.__vue__; cur = cur.parentElement; }
        return null;
    }
    function invokeVueChoiceHandlers(el, radioEl) {
        const inst = findVueInstance(el);
        const candidates = [inst && inst.ctx, inst && inst.proxy, inst && inst.setupState, inst && inst.props].filter(Boolean);
        const val = radioEl ? radioEl.value : el.getAttribute('value');
        for (const obj of candidates) {
            for (const key of Object.keys(obj)) {
                if (/^on(Update:modelValue|Change|Input|Select)/.test(key) && typeof obj[key] === 'function' && val !== undefined) {
                    try { obj[key](val); } catch (e) {}
                }
            }
        }
    }
    function triggerRealOptionSelection(optContainer) {
        if (!optContainer) return false;
        unblockDomInteractions(optContainer.parentElement || document);
        const radio = optContainer.querySelector('input[type="radio"]');
        const label = optContainer.querySelector('label') || (optContainer.tagName === 'LABEL' ? optContainer : null);
        const clickTarget = label || radio || optContainer;
        try { clickTarget.scrollIntoView({ behavior: 'instant', block: 'nearest' }); } catch (e) {}
        const opts = { bubbles: true, cancelable: true, composed: true, view: win };
        ['pointerdown','mousedown','mouseup','pointerup','click'].forEach(type => clickTarget.dispatchEvent(new win.MouseEvent(type, opts)));
        if (radio) {
            if (!radio.checked) {
                const desc = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'checked');
                if (desc && desc.set) desc.set.call(radio, true); else radio.checked = true;
            }
            radio.dispatchEvent(new win.Event('input', { bubbles: true, composed: true }));
            radio.dispatchEvent(new win.Event('change', { bubbles: true, composed: true }));
        }
        invokeVueChoiceHandlers(optContainer, radio);
        let walk = optContainer;
        while (walk) {
            const lMap = _capturedListeners.get(walk);
            if (lMap) {
                ['change','click'].forEach(evtName => {
                    const set = lMap.get(evtName);
                    if (set) {
                        set.forEach(fn => {
                            try {
                                const fakeEvent = new win.Event(evtName, { bubbles: true, cancelable: true });
                                Object.defineProperty(fakeEvent, 'target', { value: radio || clickTarget, enumerable: true });
                                Object.defineProperty(fakeEvent, 'currentTarget', { value: walk, enumerable: true });
                                fn.call(walk, fakeEvent);
                            } catch (e) {}
                        });
                    }
                });
            }
            walk = walk.parentElement;
        }
        return true;
    }
    function setAngularInputValue(inputEl, val) {
        inputEl.removeAttribute('readonly'); inputEl.removeAttribute('disabled');
        inputEl.readOnly = false; inputEl.disabled = false;
        inputEl.focus({ preventScroll: true });
        let nativeInputValueSetter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set;
        if (nativeInputValueSetter) nativeInputValueSetter.call(inputEl, val); else inputEl.value = val;
        inputEl.dispatchEvent(new win.Event('input', { bubbles: true }));
        inputEl.dispatchEvent(new win.Event('change', { bubbles: true }));
    }
    function fillSingleQuestion(block, rawAns) {
        if (!block || !rawAns) return false;
        unblockDomInteractions(block);
        let ans = String(rawAns).trim();
        let textInputs = Array.from(block.querySelectorAll('input[type="text"], input[type="number"], input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), textarea'));
        if (textInputs.length > 0) {
            if (textInputs.length > 1 && ans.length === textInputs.length && !ans.includes(',') && !ans.includes('.')) {
                textInputs.forEach((inp, idx) => setAngularInputValue(inp, ans[idx]));
            } else setAngularInputValue(textInputs[0], ans);
            return true;
        }
        let tfMatch = ans.toUpperCase().replace(/\s+/g, '');
        if (/^[ĐSDTF]{4}$/.test(tfMatch)) {
            let subRows = Array.from(block.querySelectorAll('tr, .item-sub-question, .sub-question-item, [class*="true-false"] > div, .list-answer > div'));
            let validRows = subRows.filter(row => row.querySelectorAll('button, label, .item-answer, input[type="radio"]').length === 2);
            if (validRows.length === 4) {
                let subCount = 0;
                validRows.forEach((row, idx) => {
                    let char = tfMatch[idx]; let isTrue = (char === 'Đ' || char === 'D' || char === 'T');
                    let pairBtns = Array.from(row.querySelectorAll('button, label, .item-answer, input[type="radio"]'));
                    if (pairBtns.length === 2) {
                        let targetBtn = pairBtns.find(b => {
                            let t = (b.innerText || b.textContent || '').trim().toLowerCase();
                            return isTrue ? (t === 'đúng' || t === 'đ' || t === 'true') : (t === 'sai' || t === 's' || t === 'false');
                        }) || pairBtns[isTrue ? 0 : 1];
                        if (targetBtn) { triggerRealOptionSelection(targetBtn); subCount++; }
                    }
                });
                return subCount > 0;
            } else {
                let allTfBtns = Array.from(block.querySelectorAll('button, label, .item-answer')).filter(el => {
                    let t = (el.innerText || el.textContent || '').trim().toLowerCase();
                    return ['đúng','sai','đ','s'].includes(t);
                });
                if (allTfBtns.length === 8) {
                    for (let i = 0; i < 4; i++) {
                        let isTrue = (tfMatch[i] === 'Đ' || tfMatch[i] === 'D' || tfMatch[i] === 'T');
                        let btn = allTfBtns[i * 2 + (isTrue ? 0 : 1)];
                        if (btn) triggerRealOptionSelection(btn);
                    }
                    return true;
                }
            }
        }
        let mcChar = ans.toUpperCase().replace(/[^A-H]/g, '');
        if (mcChar.length >= 1) {
            let idx = mcChar.charCodeAt(0) - 65;
            let alohaOpts = Array.from(block.querySelectorAll('.exam-answer-option'));
            if (alohaOpts.length > 0 && alohaOpts[idx]) return triggerRealOptionSelection(alohaOpts[idx]);
            let options = Array.from(block.querySelectorAll('.item-answer, [class*="item-answer"], label'));
            if (options[idx]) return triggerRealOptionSelection(options[idx]);
        }
        let targetLower = ans.toLowerCase();
        let optionContainers = Array.from(block.querySelectorAll('.exam-answer-option, .item-answer, [class*="item-answer"]'));
        for (let opt of optionContainers) {
            let fullText = (opt.innerText || opt.textContent || '').trim().toLowerCase();
            let contentEl = opt.querySelector('.answer-content, .mt-\\[2px\\]');
            let contentText = contentEl ? (contentEl.innerText || contentEl.textContent || '').trim().toLowerCase() : fullText;
            if (contentText === targetLower || fullText === targetLower || fullText.startsWith(targetLower + '.') || fullText.startsWith(targetLower + ' ')) {
                return triggerRealOptionSelection(opt);
            }
        }
        return false;
    }
    function triggerNextQuestionAction() {
        const nextSelectors = ['a.next-question','button.next-question','[class*="next-question"]','[data-action*="next"]','[aria-label*="next" i]','[aria-label*="tiếp" i]'];
        for (const sel of nextSelectors) {
            const el = Array.from(document.querySelectorAll(sel)).find(n => { const st = win.getComputedStyle(n); return st.display !== 'none' && st.visibility !== 'hidden' && !n.disabled; });
            if (el) { el.click(); return true; }
        }
        const textBtn = Array.from(document.querySelectorAll('button, a, div[role="button"]')).find(b => {
            const st = win.getComputedStyle(b);
            if (st.display === 'none' || st.visibility === 'hidden' || b.disabled) return false;
            const t = (b.innerText || b.textContent || '').trim().toLowerCase();
            return t === 'tiếp theo' || t === 'câu tiếp theo' || t === 'câu sau' || t === 'next';
        });
        if (textBtn) { textBtn.click(); return true; }
        for (const item of _knownNextHandlers) {
            try { item.fn.call(item.target, new win.MouseEvent('click', { bubbles: true })); return true; } catch (e) {}
        }
        return false;
    }
    async function fillAnswerListSmart(ansList) {
        let qBlocks = getQuestionBlocks();
        if (qBlocks.length === 0) { showStatus('Không tìm thấy câu hỏi trên trang!', true); return 0; }
        if (isMyaloha() && qBlocks.length === 1 && ansList.length > 1) {
            let count = 0, skipped = 0;
            for (let i = 0; i < ansList.length; i++) {
                const currentBlocks = getQuestionBlocks();
                const activeBlock = currentBlocks[0];
                if (!activeBlock) break;
                highlightBlock(activeBlock);
                if (appState.autoScroll) { try { activeBlock.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }
                if (isBlockAlreadyCorrect(activeBlock, ansList[i])) { skipped++; showProgress(i + 1, ansList.length); }
                else {
                    if (fillSingleQuestion(activeBlock, ansList[i])) count++;
                    showProgress(i + 1, ansList.length);
                    showStatus(`Đang điền Myaloha: ${i + 1}/${ansList.length} câu...`);
                    await new Promise(r => setTimeout(r, appState.delayMs));
                }
                if (i < ansList.length - 1) {
                    const moved = triggerNextQuestionAction();
                    if (moved) await new Promise(r => setTimeout(r, 120)); else break;
                }
            }
            highlightBlock(null); hideProgress(); playDoneSound();
            if (skipped > 0 && !appState.silentFill) showStatus(`Điền ${count} mới + bỏ qua ${skipped} đã đúng (Myaloha)`);
            return count;
        }
        const total = Math.min(qBlocks.length, ansList.length);
        let count = 0, skipped = 0;
        for (let i = 0; i < total; i++) {
            const block = qBlocks[i];
            highlightBlock(block);
            if (appState.autoScroll) { try { block.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }
            if (isBlockAlreadyCorrect(block, ansList[i])) { skipped++; showProgress(i + 1, total); await new Promise(r => setTimeout(r, 25)); continue; }
            if (fillSingleQuestion(block, ansList[i])) count++;
            showProgress(i + 1, total);
            const base = Math.max(0, Number(appState.delayMs) || 0);
            const delay = appState.randomDelay ? Math.round(base * (0.7 + Math.random() * 0.6)) : base;
            if (delay > 0) await new Promise(r => setTimeout(r, delay));
        }
        highlightBlock(null); hideProgress(); playDoneSound();
        if (skipped > 0 && !appState.silentFill) showStatus(`Điền ${count} câu mới + bỏ qua ${skipped} câu đã điền — tổng ${total}`);
        return count;
    }
    function executeSubmit() {
        let explicitSubmit = document.getElementById('submit-test-button');
        let submitBtn = explicitSubmit;
        if (!submitBtn) {
            let buttons = Array.from(document.querySelectorAll('button, a, div[role="button"], span'));
            submitBtn = buttons.find(b => {
                if (b.closest('#azota-ultimate-toolkit-box')) return false;
                let text = (b.innerText || b.textContent || '').trim().toLowerCase();
                return text.includes('nộp bài') || text.includes('nop bai') || text.includes('hoàn thành');
            });
        }
        if (submitBtn) {
            submitBtn.click();
            setTimeout(() => {
                let swalConfirm = document.querySelector('.swal2-container button.swal2-confirm');
                if (swalConfirm) { swalConfirm.click(); return; }
                let dialogConfirmBtn = document.querySelector('app-coazt-confirm-exam-dialog button.btn-primary, .cdk-overlay-container button.btn-primary');
                if (dialogConfirmBtn) { dialogConfirmBtn.click(); }
                else {
                    let confirmButtons = Array.from(document.querySelectorAll('button, div[role="button"], a'));
                    let confirmBtn = confirmButtons.find(b => {
                        if (b.closest('#azota-ultimate-toolkit-box')) return false;
                        let text = (b.innerText || b.textContent || '').trim().toLowerCase();
                        return text === 'đồng ý' || text === 'xác nhận' || text === 'nộp bài' || text === 'có';
                    });
                    if (confirmBtn) confirmBtn.click();
                }
            }, 500);
            return true;
        }
        for (const item of _knownSubmitHandlers) {
            try { item.fn.call(item.target, new win.MouseEvent('click', { bubbles: true })); return true; } catch (e) {}
        }
        showStatus('Không tìm thấy nút Nộp bài!', true);
        return false;
    }

    // ============ EXTRACTION ============
    function normalizeNodeMathAndChem(rootNode, useHex = false) {
        rootNode.querySelectorAll('mjx-container').forEach(mjx => {
            let mml = mjx.querySelector('mjx-assistive-mml');
            let mathText = (mml ? mml.textContent : mjx.textContent).trim();
            let span = document.createElement('span');
            span.textContent = useHex ? ` [HEX:${stringToHex(mathText)}] ` : ` ${mathText} `;
            mjx.replaceWith(span);
        });
        rootNode.querySelectorAll('.katex').forEach(ktx => {
            let mathml = ktx.querySelector('.katex-mathml');
            if (mathml) {
                let mathText = mathml.textContent.trim();
                let span = document.createElement('span');
                span.textContent = useHex ? ` [HEX:${stringToHex(mathText)}] ` : ` ${mathText} `;
                ktx.replaceWith(span);
            }
        });
        if (useHex) {
            rootNode.querySelectorAll('p, div, span, li, td, label').forEach(el => {
                if (el.querySelector('sub, sup')) {
                    let rawChem = el.textContent.trim();
                    if (rawChem.length > 0 && rawChem.length < 60 && /[A-Za-z0-9]/.test(rawChem)) el.textContent = `[HEX:${stringToHex(rawChem)}]`;
                }
            });
        }
    }
    function getCleanedTestContainer(removeMedia = false, useHex = false) {
        let mainContent = document.querySelector('app-answer-test') || document.querySelector('app-test-dashboard') || document.querySelector('#examContainer') || document.querySelector('student-layout') || document.body;
        if (!mainContent) return null;
        const clone = mainContent.cloneNode(true);
        const ignoreSelectors = ['nav','.top-bar','.side-nav','button','#azota-ultimate-toolkit-box','#azota-stealth-bubble','#uz-corner','#uz-corner-style','.cookie-consent','.logout-countdown','.monitor-screen','.monitor-screen-mobile','.sheet-screen-monitor','app-camera-monitor','[class*="monitor"]','[class*="camera"]','[class*="warning"]','[class*="cheat"]','script','style'];
        if (removeMedia) ignoreSelectors.push('video','canvas','img');
        ignoreSelectors.forEach(selector => clone.querySelectorAll(selector).forEach(el => el.remove()));
        normalizeNodeMathAndChem(clone, useHex);
        return clone;
    }
    function refreshCapturedSources() { scanInertiaAndGlobals(); scanVueComponentState(); return _capturedExamStore; }
    function formatCapturedQuestionsToText(useHex = false) {
        const store = refreshCapturedSources();
        if (!store.questions || store.questions.length === 0) return null;
        const lines = [];
        store.questions.forEach((q, idx) => {
            let qTitle = `Câu ${idx + 1}: ${q.question}`;
            if (useHex) qTitle = encodeSpecialAndChemToHex(qTitle);
            lines.push(qTitle);
            if (q.options && q.options.length > 0) {
                q.options.forEach(opt => {
                    let optLine = `${opt.label}. ${opt.content}`;
                    if (opt.isCorrect === true) optLine += ' [ĐÁP ÁN ĐÚNG]';
                    if (useHex) optLine = encodeSpecialAndChemToHex(optLine);
                    lines.push(optLine);
                });
            }
            if (q.detectedAnswer) lines.push(`=> Đáp án ghi nhận: ${q.detectedAnswer}`);
            lines.push('');
        });
        return lines.join('\n').trim();
    }
    function extractFormattedExamText() {
        const useHex = appState.hexEncode;
        const capturedText = formatCapturedQuestionsToText(useHex);
        const domBlocks = getQuestionBlocks();
        if (capturedText && _capturedExamStore.questions.length >= domBlocks.length) return { cleanText: capturedText, useHex, sourceCount: _capturedExamStore.questions.length };
        const clone = getCleanedTestContainer(true, useHex);
        if (!clone) return null;
        let cleanText = clone.innerText || clone.textContent || '';
        cleanText = cleanText.split('\n').map(line => { let trimmed = line.trim(); return useHex ? encodeSpecialAndChemToHex(trimmed) : trimmed; }).filter(line => line.length > 0).join('\n');
        return { cleanText, useHex, sourceCount: domBlocks.length };
    }
    async function copyTextToClipboard(text) {
        try { await navigator.clipboard.writeText(text); return true; }
        catch (err) {
            let textarea = document.createElement('textarea'); textarea.value = text;
            document.body.appendChild(textarea); textarea.select(); document.execCommand('copy'); textarea.remove();
            return true;
        }
    }
    async function quickExtractCopy() {
        const extracted = extractFormattedExamText();
        if (!extracted) { showStatus('Không tìm thấy nội dung đề!', true); return; }
        await copyTextToClipboard(extracted.cleanText);
        showStatus(`Đã copy ${extracted.sourceCount} câu${extracted.useHex ? ' (HEX)' : ''}!`);
    }
    function downloadExamWithPromptTxt() {
        const extracted = extractFormattedExamText();
        if (!extracted) { showStatus('Không tìm thấy nội dung đề để xuất .txt!', true); return; }
        const fullContent = buildAiPromptHeader() + extracted.cleanText;
        const baseTitle = (document.title || 'de-thi').replace(/\.(docx|pdf|doc|xlsx)$/i, '').replace(/[\\/:*?"<>|]+/g, '-').trim();
        triggerDownloadTxt(`${baseTitle}-prompt-ai.txt`, fullContent);
        showStatus(`Đã tải "${baseTitle}-prompt-ai.txt" (${extracted.sourceCount} câu)!`);
    }
    async function buildExamJsonDatabase() {
        const useHex = appState.hexEncode;
        const store = refreshCapturedSources();
        if (store.questions && store.questions.length > 0) {
            const dbRecords = store.questions.map((q, idx) => ({
                id: q.id || idx + 1, exam_title: document.title || 'exam',
                encoding: useHex ? 'HEX_UTF16' : 'PLAIN_UTF8',
                question_text: useHex ? encodeSpecialAndChemToHex(q.question) : q.question,
                options: (q.options || []).map(o => ({ label: o.label, content: useHex ? encodeSpecialAndChemToHex(o.content) : o.content, is_correct: o.isCorrect })),
                detected_answer: q.detectedAnswer || null
            }));
            return { jsonString: JSON.stringify(dbRecords, null, 2), count: dbRecords.length };
        }
        const qBlocks = getQuestionBlocks();
        if (qBlocks.length === 0) { showStatus('Không tìm thấy khối câu hỏi nào để xuất DB!', true); return null; }
        showStatus('Đang chuyển công thức (Hex) & mã hóa ảnh (Base64)...');
        const dbRecords = [];
        for (let i = 0; i < qBlocks.length; i++) {
            const cloneBlock = qBlocks[i].cloneNode(true);
            const imgNodes = Array.from(cloneBlock.querySelectorAll('img'));
            const base64Images = [];
            for (let j = 0; j < imgNodes.length; j++) {
                const b64 = await imageToBase64(imgNodes[j]);
                if (b64) {
                    base64Images.push({ image_index: j + 1, mime_type: b64.startsWith('data:') ? b64.substring(5, b64.indexOf(';')) : 'url', data: b64 });
                    const marker = document.createElement('span'); marker.textContent = ` [DB_IMG_${j + 1}] `;
                    imgNodes[j].replaceWith(marker);
                }
            }
            normalizeNodeMathAndChem(cloneBlock, useHex);
            const optionNodes = Array.from(cloneBlock.querySelectorAll('.exam-answer-option, .item-answer, [class*="item-answer"]'));
            const optionsData = optionNodes.map((opt, idx) => {
                let optText = (opt.innerText || opt.textContent || '').trim();
                if (useHex) optText = encodeSpecialAndChemToHex(optText);
                opt.remove();
                return { label: String.fromCharCode(65 + idx), content: optText };
            });
            let questionText = (cloneBlock.innerText || cloneBlock.textContent || '').split('\n').map(l => l.trim()).filter(l => l.length > 0).join('\n');
            if (useHex) questionText = encodeSpecialAndChemToHex(questionText);
            dbRecords.push({ id: i + 1, exam_title: document.title || 'exam', encoding: useHex ? 'HEX_UTF16' : 'PLAIN_UTF8', question_text: questionText, options: optionsData, media_database: base64Images });
        }
        return { jsonString: JSON.stringify(dbRecords, null, 2), count: dbRecords.length };
    }
    function refreshPageStats() {
        const listeners = _knownNextHandlers.size + _knownSubmitHandlers.size;
        const elL = document.getElementById('azt-stat-listeners'); if (elL) elL.textContent = String(listeners);
        const elQ = document.getElementById('azt-stat-questions'); if (elQ) elQ.textContent = String(getQuestionBlocks().length);
        const imgs = document.querySelectorAll('.exam-question-panel img').length;
        const maths = document.querySelectorAll('.exam-question-panel mjx-container, .exam-question-panel .katex').length;
        const elM = document.getElementById('azt-stat-media'); if (elM) elM.textContent = `${imgs}/${maths}`;
    }

    // ============ CREATE TOOLKIT UI ============
    function createToolkitUI() {
        if (!document.body) return;
        injectRayfieldStyles();
        applyVisualCustomization();
        let allHidden = false, minimisedFlag = false, maximizedFlag = false;
        let logo = document.getElementById('rf-logo');
        let winEl = document.getElementById('azota-ultimate-toolkit-box');
        function syncVisibilityState() {
            if (!logo || !winEl) return;
            if (allHidden) { logo.classList.add('rf-hidden-all'); winEl.classList.remove('rf-open'); winEl.classList.add('rf-hidden'); }
            else logo.classList.remove('rf-hidden-all');
        }
        function setWindowOpen(open) {
            if (!winEl) return;
            if (open) { allHidden = false; syncVisibilityState(); winEl.classList.remove('rf-hidden'); winEl.classList.add('rf-open'); refreshPageStats(); }
            else { winEl.classList.remove('rf-open'); winEl.classList.add('rf-hidden'); }
        }
        if (!logo) {
            logo = document.createElement('div'); logo.id = 'rf-logo'; logo.className = 'rf-icon'; logo.textContent = 'UZ';
            logo.title = 'Bong bóng UZ (Ctrl+N ẩn/hiện cả bong bóng & bảng | K ẩn/hiện bảng | Click mở/ẩn)';
            const savedLogoPos = safeGetValue('logo_pos', null);
            const sz = Number(appState.bubbleSize) || 10;
            const defaultX = Math.max(8, win.innerWidth - sz - 18), defaultY = Math.max(8, win.innerHeight - sz - 18);
            const initX = savedLogoPos && typeof savedLogoPos.x === 'number' ? Math.max(4, Math.min(win.innerWidth - sz - 4, savedLogoPos.x)) : defaultX;
            const initY = savedLogoPos && typeof savedLogoPos.y === 'number' ? Math.max(4, Math.min(win.innerHeight - sz - 4, savedLogoPos.y)) : defaultY;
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
        if (winEl) { syncVisibilityState(); return; }
        winEl = document.createElement('div'); winEl.id = 'azota-ultimate-toolkit-box'; winEl.className = 'rf-window';
        const initW = Math.max(310, Math.min(win.innerWidth - 16, Number(appState.winSize?.width) || 510));
        const initH = Math.max(240, Math.min(win.innerHeight - 20, Number(appState.winSize?.height) || 540));
        winEl.style.width = initW + 'px'; winEl.style.height = initH + 'px';
        if (appState.lockSize) winEl.classList.add('rf-size-locked');
        const savedWinPos = safeGetValue('win_pos', null);
        const winLeft = savedWinPos && typeof savedWinPos.left === 'number' ? Math.max(8, Math.min(win.innerWidth - 140, savedWinPos.left)) : Math.max(10, Math.round(win.innerWidth / 2 - initW / 2));
        const winTop = savedWinPos && typeof savedWinPos.top === 'number' ? Math.max(8, Math.min(win.innerHeight - 100, savedWinPos.top)) : Math.max(10, Math.round(win.innerHeight / 2 - initH / 2));
        winEl.style.left = winLeft + 'px'; winEl.style.top = winTop + 'px';

        winEl.innerHTML = `
            <div class="rf-loading" id="rf-splash"><div class="rf-spinner"></div><div class="rf-loading-title" id="rf-splash-title">UZ Toolkit</div><div class="rf-loading-subtitle" id="rf-splash-sub">Premium Edition • Rayfield V16.1.0 • SmartFill V12.8</div></div>
            <div class="rf-topbar" id="aut-header">
                <div class="rf-title-wrap"><span class="rf-mini-badge">UZ</span><div class="rf-title" id="rf-win-title">UZ Toolkit</div></div>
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
            <div class="rf-status-bar"><span id="aa-status">Sẵn sàng • K ẩn/hiện • Ctrl+N ẩn tất cả • Ctrl+Q copy nhanh</span><span id="azt-platform-tag" style="font-weight:700;opacity:0.85;">WEB</span></div>
        `;
        document.body.appendChild(winEl);
        setTimeout(() => {
            const splash = document.getElementById('rf-splash');
            if (splash) { splash.classList.add('rf-fade'); setTimeout(() => splash.remove(), 420); }
        }, 500);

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
                if (slug === 'stealth-dev') refreshPageStats();
            });
            isFirstTab = false;
            tabListEl.appendChild(btn); elementsContainer.appendChild(page);
            function registerAnim(el) { el.classList.add('rf-anim-item'); el.style.setProperty('--rf-idx', String(itemIdx++)); page.appendChild(el); return el; }
            return {
                CreateSection(title) { const sec = document.createElement('div'); sec.className = 'rf-section'; sec.textContent = title; return registerAnim(sec); },
                CreateLabel(text) { const lbl = document.createElement('div'); lbl.className = 'rf-element'; lbl.style.fontWeight = '700'; lbl.textContent = text; return registerAnim(lbl); },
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
                        catch (err) { notify({ Title: 'Lỗi thực thi', Content: String(err.message || err), Duration: 4, _force: true }); }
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
                        sendToGoogleScript('toggle_change', { flag: flag || cfg.Name, value: stateVal });
                    }
                    row.addEventListener('click', () => setState(!stateVal, true));
                    if (cfg.Id) row.id = cfg.Id;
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
                        sendToGoogleScript('input_change', { flag: flag || cfg.Name, value: inp.value });
                    });
                    wrap.appendChild(lbl); wrap.appendChild(inp);
                    return registerAnim(wrap);
                },
                CreateKeybind(cfg = {}) {
                    const flag = cfg.Flag;
                    let keyStr = String((flag && appState.flags[flag]) || cfg.CurrentKeybind || 'F').toUpperCase();
                    const row = document.createElement('div'); row.className = 'rf-element';
                    row.style.display = 'flex'; row.style.alignItems = 'center'; row.style.justifyContent = 'space-between';
                    const lbl = document.createElement('span'); lbl.style.fontWeight = '600'; lbl.textContent = cfg.Name || 'Keybind';
                    const badge = document.createElement('button'); badge.type = 'button'; badge.className = 'rf-dropdown-badge';
                    badge.style.cursor = 'pointer'; badge.textContent = keyStr;
                    let listening = false;
                    badge.addEventListener('click', () => { listening = true; badge.textContent = 'Nhấn phím...'; });
                    win.addEventListener('keydown', (e) => {
                        const active = document.activeElement;
                        const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
                        if (listening) {
                            e.preventDefault(); e.stopImmediatePropagation();
                            keyStr = (e.key || '').toUpperCase() || keyStr; badge.textContent = keyStr; listening = false;
                            if (flag) { appState.flags[flag] = keyStr; safeSetValue('flags', appState.flags); }
                            return;
                        }
                        if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;
                        if ((e.key || '').toUpperCase() === keyStr) { try { if (typeof cfg.Callback === 'function') cfg.Callback(keyStr); } catch (err) {} }
                    }, true);
                    row.appendChild(lbl); row.appendChild(badge);
                    return registerAnim(row);
                },
                CreateColorPicker(cfg = {}) {
                    const flag = cfg.Flag;
                    const initHex = (flag && appState.flags[flag]) || (cfg.Color && typeof cfg.Color.toHex === 'function' ? cfg.Color.toHex() : '#667EEA');
                    let rgb = hexToRgb(initHex); let hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
                    const box = document.createElement('div'); box.className = 'rf-element rf-hsv-box';
                    box.innerHTML = `<div class="rf-slider-top"><span class="rf-cp-title"></span><div style="display:flex;align-items:center;gap:6px;"><span class="rf-hsv-swatch"></span><span class="rf-cp-hex" style="font-family:monospace;font-size:11px;"></span></div></div><div class="rf-hsv-top"><div class="rf-sv-pad"><div class="rf-sv-thumb"></div></div><div class="rf-hue-bar"></div></div><div class="rf-hsv-meta"><span class="rf-cp-rgb"></span><span class="rf-cp-hsv" style="text-align:right;"></span></div>`;
                    box.querySelector('.rf-cp-title').textContent = cfg.Name || 'Color Picker';
                    const swatch = box.querySelector('.rf-hsv-swatch'), hexLbl = box.querySelector('.rf-cp-hex');
                    const rgbLbl = box.querySelector('.rf-cp-rgb'), hsvLbl = box.querySelector('.rf-cp-hsv');
                    const svPad = box.querySelector('.rf-sv-pad'), svThumb = box.querySelector('.rf-sv-thumb'), hueBar = box.querySelector('.rf-hue-bar');
                    function renderHsv(fireCb = false) {
                        const pureHue = hsvToRgb(hsv.h, 1, 1);
                        svPad.style.backgroundColor = rgbToHex(pureHue.r, pureHue.g, pureHue.b);
                        const curRgb = hsvToRgb(hsv.h, hsv.s, hsv.v); const curHex = rgbToHex(curRgb.r, curRgb.g, curRgb.b);
                        swatch.style.backgroundColor = curHex; hexLbl.textContent = curHex;
                        rgbLbl.textContent = `RGB: ${curRgb.r}, ${curRgb.g}, ${curRgb.b}`;
                        hsvLbl.textContent = `H:${Math.round(hsv.h)}° S:${Math.round(hsv.s * 100)}% V:${Math.round(hsv.v * 100)}%`;
                        svThumb.style.left = `${hsv.s * 100}%`; svThumb.style.top = `${(1 - hsv.v) * 100}%`;
                        if (flag) { appState.flags[flag] = curHex; safeSetValue('flags', appState.flags); }
                        if (fireCb && typeof cfg.Callback === 'function') { try { cfg.Callback(Color3.fromRGB(curRgb.r, curRgb.g, curRgb.b)); } catch (e) {} }
                    }
                    function pickSv(e) {
                        const rect = svPad.getBoundingClientRect();
                        hsv.s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        hsv.v = 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                        renderHsv(true);
                    }
                    function pickHue(e) {
                        const rect = hueBar.getBoundingClientRect();
                        hsv.h = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) * 360;
                        renderHsv(true);
                    }
                    let dragSv = false, dragHue = false;
                    svPad.addEventListener('mousedown', (e) => { dragSv = true; pickSv(e); e.preventDefault(); });
                    hueBar.addEventListener('mousedown', (e) => { dragHue = true; pickHue(e); e.preventDefault(); });
                    document.addEventListener('mousemove', (e) => { if (dragSv) pickSv(e); if (dragHue) pickHue(e); });
                    document.addEventListener('mouseup', () => { dragSv = false; dragHue = false; });
                    renderHsv(false);
                    return registerAnim(box);
                }
            };
        }

        const RayfieldAPI = {
            Notify: notify,
            CreateWindow(winCfg = {}) {
                if (winCfg.Name) { const tEl = document.getElementById('rf-win-title'); if (tEl) tEl.textContent = winCfg.Name; }
                if (winCfg.LoadingTitle) { const stEl = document.getElementById('rf-splash-title'); if (stEl) stEl.textContent = winCfg.LoadingTitle; }
                if (winCfg.LoadingSubtitle) { const ssEl = document.getElementById('rf-splash-sub'); if (ssEl) ssEl.textContent = winCfg.LoadingSubtitle; }
                return { CreateTab: createTab, LoadConfiguration() { showStatus('Đã tải cấu hình lưu trữ'); } };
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
        const SettingsTab = createTab('Cài đặt');
        const About = createTab('About');

        // ===== MAIN =====
        Main.CreateSection('Cơ bản');
        Main.CreateButton({
            Name: '📍 Lấy thông tin trang',
            Callback: () => {
                const info = { url: win.location.href, title: document.title };
                notify({ Title: 'Thông tin', Content: 'URL: ' + info.url + '\nTitle: ' + info.title + '\nPlatform: ' + (isMyaloha() ? 'Myaloha' : 'Azota') + '\nQuestions: ' + getQuestionBlocks().length, Duration: 6, _force: true });
                sendToGoogleScript('page_info', info);
            }
        });
        Main.CreateToggle({ Name: '🚀 Auto click', CurrentValue: false, Flag: 'auto_click', Callback: (v) => { if (v) notify({ Title: 'Auto Click', Content: 'Đã bật', Duration: 3, _force: true }); } });
        Main.CreateSlider({ Name: '⚡ Tốc độ', Range: [1, 100], Increment: 1, Suffix: 'x', CurrentValue: 10, Flag: 'speed', Callback: (v) => showStatus(`Tốc độ: ${v}x`) });
        Main.CreateDropdown({ Name: '🎯 Chế độ', Options: ['Nhanh', 'Chuẩn', 'Chậm', 'Tùy chỉnh'], CurrentOption: ['Chuẩn'], Flag: 'mode', Callback: (sel) => showStatus(`Chế độ: ${sel.join(', ')}`) });
        Main.CreateInput({ Name: '👤 Tên người dùng', PlaceholderText: 'Nhập tên...', Flag: 'username', Callback: (v) => showStatus(`Tên người dùng: ${v || '(trống)'}`) });

        // ===== AUTO FILL =====
        AutoFillTab.CreateSection('Nhập & Tự động điền đáp án (SmartFill V12.8)');
        const ansTaWrap = document.createElement('div');
        ansTaWrap.className = 'rf-element rf-anim-item';
        ansTaWrap.innerHTML = `<textarea id="aa-input" class="rf-textarea" placeholder="Nhập đáp án (mỗi câu 1 dòng hoặc cách bởi ;):&#10;• Trắc nghiệm: A hoặc ABCD...&#10;• Đúng/Sai: ĐSĐS (hoặc DSDS)&#10;• Trả lời ngắn: -12,5"></textarea>`;
        const autoFillPage = document.getElementById('rf-page-auto-fill');
        if (autoFillPage) autoFillPage.appendChild(ansTaWrap);
        AutoFillTab.CreateToggle({ Id: 'rf-toggle-autosubmit', Name: 'Tự động nộp bài ngay sau khi điền', CurrentValue: appState.autoSubmit, Callback: (v) => { appState.autoSubmit = v; safeSetValue('autoSubmit', v); } });
        AutoFillTab.CreateButton({
            Name: '🚀 Điền đáp án ngay', ClassName: 'rf-btn-accent',
            Callback: async () => {
                const rawAns = (document.getElementById('aa-input')?.value || '');
                const ansList = parseAnswerList(rawAns);
                if (ansList.length === 0) { showStatus('Vui lòng nhập chuỗi đáp án!', true); return; }
                const count = await fillAnswerListSmart(ansList);
                if (count === 0) return;
                showStatus(`Đã điền thành công ${count}/${ansList.length} đáp án!`);
                sendToGoogleScript('auto_fill', { answers: ansList, filledCount: count });
                if (appState.autoSubmit) setTimeout(() => executeSubmit(), 400);
            }
        });
        AutoFillTab.CreateButton({ Name: '⚡ Nộp bài ngay', ClassName: 'rf-btn-blue', Callback: () => executeSubmit() });
        AutoFillTab.CreateButton({ Name: '🧹 Xóa ô nhập', Callback: () => { const inp = document.getElementById('aa-input'); if (inp) inp.value = ''; showStatus('Đã xóa nội dung ô nhập đáp án'); } });
        AutoFillTab.CreateSection('Nạp từ file "đáp án đúng.txt"');
        const fileBox = document.createElement('div');
        fileBox.className = 'rf-element rf-anim-item';
        fileBox.style.display = 'flex'; fileBox.style.flexDirection = 'column'; fileBox.style.gap = '7px';
        fileBox.innerHTML = `<input type="file" id="aut-file-upload" accept=".txt" style="width:100%;font-size:11px;"><button type="button" id="aa-file-submit" class="rf-element rf-button rf-btn-amber">📥 Đọc "đáp án đúng.txt" & Nộp</button>`;
        if (autoFillPage) autoFillPage.appendChild(fileBox);

        // ===== TRÍCH XUẤT =====
        ExtractTab.CreateSection('Trích xuất payload & state');
        ExtractTab.CreateButton({
            Name: '🔍 Lấy toàn bộ đề & đáp án từ payload/state', ClassName: 'rf-btn-orange',
            Callback: async () => {
                const store = refreshCapturedSources();
                if (!store.questions || store.questions.length === 0) { showStatus('Chưa bắt được payload câu hỏi nào (hãy thử chuyển câu hoặc tải lại trang).', true); return; }
                const useHex = appState.hexEncode;
                const fullText = formatCapturedQuestionsToText(useHex);
                await copyTextToClipboard(fullText);
                if (store.detectedAnswers && store.detectedAnswers.length > 0) {
                    const inp = document.getElementById('aa-input');
                    if (inp) inp.value = store.detectedAnswers.join('\n');
                    showStatus(`Lấy được ${store.questions.length} câu & ${store.detectedAnswers.length} đáp án từ payload!`);
                } else showStatus(`Đã lấy trọn ${store.questions.length} câu + lựa chọn vào Clipboard (Server ẩn key)!`);
            }
        });
        ExtractTab.CreateSection('Tùy chọn mã hóa & Trích xuất');
        ExtractTab.CreateToggle({ Id: 'rf-toggle-hex', Name: 'Mã hóa công thức hóa / ký tự sang HEX', CurrentValue: appState.hexEncode, Callback: (v) => { appState.hexEncode = v; safeSetValue('hexEncode', v); } });
        ExtractTab.CreateButton({
            Name: '📋 Copy hết đề + ảnh (Clipboard)', ClassName: 'rf-btn-orange',
            Callback: async () => {
                const clone = getCleanedTestContainer(false, appState.hexEncode);
                if (!clone) return;
                const tempContainer = document.createElement('div'); tempContainer.appendChild(clone);
                tempContainer.querySelectorAll('img').forEach(img => {
                    if (img.src && !img.src.startsWith('http') && !img.src.startsWith('data:')) img.src = new URL(img.getAttribute('src'), win.location.href).href;
                    img.style.maxWidth = '100%'; img.style.height = 'auto'; img.style.display = 'block'; img.style.margin = '15px 0';
                });
                try {
                    const blob = new Blob([tempContainer.innerHTML], { type: 'text/html' });
                    await navigator.clipboard.write([new win.ClipboardItem({ 'text/html': blob })]);
                    showStatus('Đã copy toàn bộ đề + ảnh vào Clipboard!');
                } catch (err) {
                    document.body.appendChild(tempContainer);
                    const range = document.createRange(); range.selectNode(tempContainer);
                    win.getSelection().removeAllRanges(); win.getSelection().addRange(range);
                    document.execCommand('copy'); win.getSelection().removeAllRanges(); tempContainer.remove();
                    showStatus('Đã copy đề + ảnh (chế độ dự phòng)!');
                }
            }
        });
        ExtractTab.CreateButton({ Name: '📝 Copy nhanh Text / Hex (Ctrl + Q)', ClassName: 'rf-btn-violet', Callback: () => quickExtractCopy() });
        ExtractTab.CreateButton({ Name: '📥 Tải .TXT kèm Prompt AI', ClassName: 'rf-btn-teal', Callback: () => downloadExamWithPromptTxt() });
        ExtractTab.CreateButton({
            Name: '🗄️ Copy JSON DB', ClassName: 'rf-btn-sky',
            Callback: async () => {
                const built = await buildExamJsonDatabase();
                if (!built) return;
                try { await navigator.clipboard.writeText(built.jsonString); showStatus(`Đã copy ${built.count} câu JSON DB vào Clipboard!`); }
                catch (err) {
                    const ta = document.createElement('textarea'); ta.value = built.jsonString;
                    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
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
                const baseTitle = (document.title || 'exam-db').replace(/\.(docx|pdf|doc|xlsx)$/i, '').replace(/[\\/:*?"<>|]+/g, '-').trim();
                triggerDownloadFile(`${baseTitle}-db.json`, built.jsonString, 'application/json;charset=utf-8', false);
                showStatus(`Đã tải file "${baseTitle}-db.json" (${built.count} câu)`);
            }
        });

        // ===== STEALTH =====
        StealthTab.CreateSection('Thông số hệ thống & trang');
        const statsCard = document.createElement('div');
        statsCard.className = 'rf-grid-3 rf-anim-item';
        statsCard.innerHTML = `<div class="rf-stat-card"><span id="azt-stat-listeners" class="rf-stat-num">0</span><span class="rf-stat-label">Hooked FN</span></div><div class="rf-stat-card"><span id="azt-stat-questions" class="rf-stat-num">0</span><span class="rf-stat-label">Khối câu hỏi</span></div><div class="rf-stat-card"><span id="azt-stat-media" class="rf-stat-num">0/0</span><span class="rf-stat-label">Ảnh / Math</span></div>`;
        const stealthPage = document.getElementById('rf-page-stealth-dev');
        if (stealthPage) stealthPage.appendChild(statsCard);
        StealthTab.CreateToggle({ Id: 'rf-toggle-stealth', Name: 'Stealth, Anti-DevTools & Chặn cờ Storage', CurrentValue: appState.stealthEnabled, Callback: (v) => { appState.stealthEnabled = v; safeSetValue('stealthEnabled', v); if (v) injectStealthCore(); showStatus(v ? 'Đã bật Stealth & Anti-DevTools' : 'Đã tắt tạm thời Stealth & Anti-DevTools'); } });
        StealthTab.CreateButton({
            Name: '🧽 Dọn cờ Storage', ClassName: 'rf-btn-teal',
            Callback: () => {
                let removed = 0;
                [win.sessionStorage, win.localStorage].forEach(storage => {
                    if (!storage) return;
                    try {
                        const keys = [];
                        for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k && /devtool|debug/i.test(k)) keys.push(k); }
                        keys.forEach(k => { storage.removeItem(k); removed++; });
                    } catch (e) {}
                });
                showStatus(removed > 0 ? `Đã xóa ${removed} khóa devtool/debug` : 'Storage sạch, không có khóa devtool/debug');
            }
        });
        StealthTab.CreateButton({
            Name: '🧹 Ẩn cảnh báo', ClassName: 'rf-btn-violet',
            Callback: () => {
                let hiddenCount = 0;
                document.querySelectorAll('.cdk-overlay-pane, .swal2-container, [class*="modal"], [class*="warning"], [class*="overlay"]').forEach(el => {
                    if (el.closest('#azota-ultimate-toolkit-box') || el.id === 'rf-logo' || el.closest('.rf-notifications')) return;
                    const txt = (el.innerText || '').toLowerCase();
                    if (/cảnh báo|rời khỏi|màn hình|cheat|vi phạm|fullscreen/.test(txt)) { el.style.setProperty('display', 'none', 'important'); hiddenCount++; }
                });
                showStatus(hiddenCount > 0 ? `Đã ẩn ${hiddenCount} lớp phủ cảnh báo` : 'Không thấy lớp phủ cảnh báo nào');
            }
        });
        StealthTab.CreateButton({ Name: '🩺 Health Check (kiểm tra toàn bộ)', ClassName: 'rf-btn-sky', Callback: () => healthCheck() });
        StealthTab.CreateButton({ Name: '🔄 Cập nhật thông số trang', Callback: () => { refreshPageStats(); showStatus('Đã làm mới thông số trang'); } });

        // ===== STYLE =====
        StyleTab.CreateSection('Kích thước bong bóng & Cửa sổ');
        StyleTab.CreateSlider({ Name: 'Độ to/nhỏ bong bóng (mặc định 10px)', Range: [10, 64], Increment: 1, Suffix: 'px', CurrentValue: appState.bubbleSize, Callback: (v) => { appState.bubbleSize = v; safeSetValue('bubbleSize', v); applyVisualCustomization(); } });
        StyleTab.CreateToggle({ Id: 'rf-toggle-locksize', Name: 'Khóa kích thước cửa sổ (chặn kéo resize)', CurrentValue: appState.lockSize, Callback: (v) => { appState.lockSize = v; safeSetValue('lockSize', v); winEl.classList.toggle('rf-size-locked', v); showStatus(v ? 'Đã khóa kích thước cửa sổ' : 'Đã mở khóa kéo đổi kích thước'); } });
        StyleTab.CreateSection('Độ trong suốt (96% = gần như mất)');
        StyleTab.CreateSlider({ Name: 'Mức trong suốt (UI + Bong bóng)', Range: [0, 96], Increment: 1, Suffix: '%', CurrentValue: appState.transparencyPct, Callback: (v) => { appState.transparencyPct = v; safeSetValue('transparencyPct', v); applyVisualCustomization(); } });
        StyleTab.CreateSection('Tùy chỉnh màu từng phần');
        const colGrid = document.createElement('div');
        colGrid.className = 'rf-color-grid rf-anim-item';
        colGrid.innerHTML = `<div class="rf-color-item"><span>Nền chính</span><input type="color" id="rf-col-bg" value="${appState.colors.bg}"></div><div class="rf-color-item"><span>Topbar</span><input type="color" id="rf-col-topbar" value="${appState.colors.topbar}"></div><div class="rf-color-item"><span>Thanh ray</span><input type="color" id="rf-col-rail" value="${appState.colors.rail}"></div><div class="rf-color-item"><span>Điểm nhấn</span><input type="color" id="rf-col-accent" value="${appState.colors.accent}"></div>`;
        const stylePage = document.getElementById('rf-page-giao-dien-mau');
        if (stylePage) {
            stylePage.appendChild(colGrid);
            [['rf-col-bg','bg'],['rf-col-topbar','topbar'],['rf-col-rail','rail'],['rf-col-accent','accent']].forEach(([id, k]) => {
                const inp = document.getElementById(id);
                if (inp) inp.addEventListener('input', () => { appState.colors[k] = inp.value; safeSetValue('colors', appState.colors); applyVisualCustomization(); });
            });
        }
        StyleTab.CreateButton({
            Name: '↺ Khôi phục mặc định (Bong bóng 10px)',
            Callback: () => {
                appState.bubbleSize = 10; appState.transparencyPct = 4; appState.lockSize = false;
                appState.colors = { bg: Themes.Neon.bg, topbar: Themes.Neon.topbar, rail: Themes.Neon.rail, accent: Themes.Neon.accent };
                safeSetValue('bubbleSize', 10); safeSetValue('transparencyPct', 4); safeSetValue('lockSize', false); safeSetValue('colors', appState.colors);
                winEl.classList.remove('rf-size-locked'); applyVisualCustomization();
                showStatus('Đã khôi phục giao diện & bong bóng 10px');
            }
        });

        // ===== TOOLS =====
        Tools.CreateSection('Phím tắt');
        Tools.CreateKeybind({ Name: 'Kích hoạt tool', CurrentKeybind: 'F', Flag: 'hotkey', Callback: () => { notify({ Title: '🔥 Hotkey', Content: 'Bạn vừa kích hoạt tool!', Duration: 4, _force: true }); } });
        Tools.CreateSection('Màu sắc (HSV Picker)');
        Tools.CreateColorPicker({ Name: '🎨 Màu nổi bật', Color: Color3.fromRGB(102, 126, 234), Flag: 'accent_color', Callback: (c) => { appState.colors.accent = c.toHex(); safeSetValue('colors', appState.colors); applyVisualCustomization(); } });
        Tools.CreateButton({
            Name: '🔔 Test Notification',
            Callback: () => { notify({ Title: 'Test', Content: 'Thông báo có nút tương tác', Duration: 10, _force: true, Actions: [{ Name: 'OK', Callback: () => notify({ Title: 'Actions', Content: 'Bạn bấm OK', Duration: 2.5, _force: true }) }, { Name: 'Hủy', Callback: () => notify({ Title: 'Actions', Content: 'Bạn bấm Hủy', Duration: 2.5, _force: true }) }] }); }
        });
        Tools.CreateSection('Giải mã chuỗi [HEX:...]');
        const hexToolBox = document.createElement('div');
        hexToolBox.className = 'rf-element rf-anim-item';
        hexToolBox.style.display = 'flex'; hexToolBox.style.flexDirection = 'column'; hexToolBox.style.gap = '7px';
        hexToolBox.innerHTML = `<textarea id="azt-hex-tool-io" class="rf-textarea" style="min-height:58px;" placeholder="Dán chuỗi có [HEX:0048_0032_004F] vào đây..."></textarea><div class="rf-grid-2"><button type="button" id="azt-decode-hex-btn" class="rf-element rf-button rf-btn-teal">🔍 Giải mã ngay</button><button type="button" id="azt-copy-decoded-btn" class="rf-element rf-button">📋 Copy kết quả</button></div>`;
        const toolsPage = document.getElementById('rf-page-tools');
        if (toolsPage) toolsPage.appendChild(hexToolBox);
        Tools.CreateSection('Bản nháp đáp án');
        Tools.CreateButton({ Name: '💾 Lưu nháp đáp án', ClassName: 'rf-btn-sky', Callback: () => { const val = document.getElementById('aa-input')?.value || ''; appState.draftAnswers = val; safeSetValue('draftAnswers', val); showStatus('Đã lưu bản nháp đáp án'); } });
        Tools.CreateButton({
            Name: '📂 Khôi phục nháp',
            Callback: () => {
                const savedVal = safeGetValue('draftAnswers', '');
                const inp = document.getElementById('aa-input');
                if (savedVal && inp) { inp.value = savedVal; showStatus('Đã khôi phục bản nháp đáp án'); }
                else showStatus('Chưa có bản nháp nào được lưu', true);
            }
        });

        // ===== CLOUD =====
        CloudTab.CreateSection('Dynamic Remote Loader (oriciin.cloud)');
        const remoteBox = document.createElement('div');
        remoteBox.className = 'rf-element rf-anim-item';
        remoteBox.style.display = 'flex'; remoteBox.style.flexDirection = 'column'; remoteBox.style.gap = '6px';
        remoteBox.innerHTML = `<div style="font-size:11.5px;font-weight:600;">URL Remote Script (.js)</div><input type="text" id="rf-remote-url-input" class="rf-inline-input" value="${appState.remoteUrl}" placeholder="https://oriciin.cloud/wiki/toolkit/XXXX.js">`;
        const cloudPage = document.getElementById('rf-page-remote-gas');
        if (cloudPage) cloudPage.appendChild(remoteBox);
        CloudTab.CreateToggle({ Name: 'Tự động tải & chạy Remote Script khi mở trang', CurrentValue: appState.autoLoadRemote, Callback: (v) => { appState.autoLoadRemote = v; safeSetValue('autoLoadRemote', v); } });
        async function loadAndExecuteRemoteScript(urlOverride) {
            const targetUrl = (urlOverride || document.getElementById('rf-remote-url-input')?.value || appState.remoteUrl || '').trim();
            if (!targetUrl) { notify({ Title: 'Remote Loader', Content: 'Chưa có URL remote script.', Duration: 3.5, _force: true }); return; }
            appState.remoteUrl = targetUrl; safeSetValue('remoteUrl', targetUrl);
            if (targetUrl.includes('/XXXX.js')) { notify({ Title: 'Remote Loader', Content: 'Đang dùng URL mẫu (.../XXXX.js). Thay XXXX bằng mã script thật.', Duration: 4, _force: true }); return; }
            try {
                const code = await httpRequestText(targetUrl, { method: 'GET' });
                const runner = new Function('Rayfield', 'Color3', code);
                runner(RayfieldAPI, Color3);
                notify({ Title: 'Remote Loader', Content: 'Đã tải và thực thi script thành công!', Duration: 3.5, _force: true });
            } catch (err) { notify({ Title: 'Remote Loader Lỗi', Content: String(err?.message || err), Duration: 4.5, _force: true }); }
        }
        CloudTab.CreateButton({ Name: '🌐 Tải & Thực thi Remote Script ngay', ClassName: 'rf-btn-sky', Callback: () => loadAndExecuteRemoteScript() });
        CloudTab.CreateSection('Gửi dữ liệu về Google Apps Script');
        const gasBox = document.createElement('div');
        gasBox.className = 'rf-element rf-anim-item';
        gasBox.style.display = 'flex'; gasBox.style.flexDirection = 'column'; gasBox.style.gap = '6px';
        gasBox.innerHTML = `<div style="font-size:11.5px;font-weight:600;">Google Apps Script Web App URL</div><input type="text" id="rf-gas-url-input" class="rf-inline-input" value="${appState.gasWebhookUrl}" placeholder="https://script.google.com/macros/s/.../exec">`;
        if (cloudPage) cloudPage.appendChild(gasBox);
        CloudTab.CreateToggle({ Name: 'Tự động gửi dữ liệu/sự kiện về Google Script', CurrentValue: appState.gasAutoSync, Callback: (v) => { appState.gasAutoSync = v; safeSetValue('gasAutoSync', v); } });
        CloudTab.CreateButton({
            Name: '📤 Lưu URL & Gửi dữ liệu trang ngay', ClassName: 'rf-btn-accent',
            Callback: async () => {
                const gasUrl = (document.getElementById('rf-gas-url-input')?.value || '').trim();
                appState.gasWebhookUrl = gasUrl; safeSetValue('gasWebhookUrl', gasUrl);
                const ok = await sendToGoogleScript('manual_sync', { draftAnswers: document.getElementById('aa-input')?.value || '', flags: appState.flags }, true);
                if (ok) notify({ Title: 'Google Script', Content: 'Đã gửi gói dữ liệu sang Google Apps Script.', Duration: 3.5, _force: true });
            }
        });

        // ===== SETTINGS =====
        SettingsTab.CreateSection('🔇 Thông báo & Âm thanh');
        SettingsTab.CreateToggle({ Name: 'Chế độ Silent (tắt mọi thông báo khi điền)', CurrentValue: appState.silentFill, Callback: (v) => { appState.silentFill = v; safeSetValue('silentFill', v); } });
        SettingsTab.CreateToggle({ Name: '🔊 Bíp khi điền xong', CurrentValue: appState.soundOnDone, Callback: (v) => { appState.soundOnDone = v; safeSetValue('soundOnDone', v); } });
        SettingsTab.CreateToggle({ Name: '📊 Hiện thanh tiến độ (Progress bar)', CurrentValue: appState.progressBar, Callback: (v) => { appState.progressBar = v; safeSetValue('progressBar', v); } });
        SettingsTab.CreateSection('⏱️ Tốc độ điền');
        SettingsTab.CreateSlider({ Name: 'Delay giữa các câu', Range: [0, 1000], Increment: 10, Suffix: 'ms', CurrentValue: appState.delayMs, Callback: (v) => { appState.delayMs = v; safeSetValue('delayMs', v); } });
        SettingsTab.CreateToggle({ Name: '🎲 Random delay ±30% (giống người hơn)', CurrentValue: appState.randomDelay, Callback: (v) => { appState.randomDelay = v; safeSetValue('randomDelay', v); } });
        SettingsTab.CreateSection('🎯 Hành vi khi điền');
        SettingsTab.CreateToggle({ Name: '⏭️ Bỏ qua câu đã điền đúng', CurrentValue: appState.skipFilled, Callback: (v) => { appState.skipFilled = v; safeSetValue('skipFilled', v); } });
        SettingsTab.CreateToggle({ Name: '🟡 Highlight câu đang điền (viền vàng)', CurrentValue: appState.highlightCurrent, Callback: (v) => { appState.highlightCurrent = v; safeSetValue('highlightCurrent', v); } });
        SettingsTab.CreateToggle({ Name: '📜 Auto-scroll tới câu đang điền', CurrentValue: appState.autoScroll, Callback: (v) => { appState.autoScroll = v; safeSetValue('autoScroll', v); } });
        SettingsTab.CreateSection('🧪 Test');
        SettingsTab.CreateButton({ Name: '🔊 Test âm thanh', Callback: () => playDoneSound() });
        SettingsTab.CreateButton({
            Name: '📊 Test progress bar (3 giây)',
            Callback: async () => {
                const prev = appState.progressBar; appState.progressBar = true;
                for (let i = 1; i <= 10; i++) { showProgress(i, 10); await new Promise(r => setTimeout(r, 300)); }
                hideProgress(); appState.progressBar = prev;
            }
        });

        // ===== ABOUT =====
        About.CreateSection('Thông tin');
        About.CreateLabel('UZ Toolkit v16.1.0 (Rayfield Pro + SmartFill V12.8 + QoL)');
        About.CreateParagraph({
            Title: 'Mô tả',
            Content: 'Tool viết bằng Rayfield Web UI + SmartFill V12.8.0.\n\nTính năng mới V16.1.0:\n- 🔇 Silent mode (tắt thông báo khi điền)\n- 🔊 Sound alert khi xong\n- 📊 Progress bar nổi\n- ⏱️ Delay + Random delay (tránh detect)\n- ⏭️ Bỏ qua câu đã điền đúng\n- 🟡 Highlight câu đang điền\n- 📜 Auto-scroll\n- 🩺 Health Check\n- 📝 Prompt AI chi tiết 8 phần\n\nDùng bong bóng UZ để mở/đóng hoặc kéo thả.\nNhấn K ẩn/hiện bảng, Ctrl+N ẩn tất cả, Ctrl+Q copy nhanh, 🎨 đổi theme.'
        });

        // =========================================================
        // SỰ KIỆN PHỤ TRỢ
        // =========================================================
        const fileSubmitBtn = document.getElementById('aa-file-submit');
        if (fileSubmitBtn) {
            fileSubmitBtn.onclick = () => {
                const fileInput = document.getElementById('aut-file-upload');
                if (!fileInput || !fileInput.files || fileInput.files.length === 0) { showStatus('Chọn file tải lên trước đã!', true); return; }
                const file = fileInput.files[0];
                if (file.name !== 'đáp án đúng.txt') { showStatus('Sai file rồi, phải dùng chính xác "đáp án đúng.txt"', true); return; }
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
                if (!io || !io.value.trim()) { showStatus('Hãy nhập chuỗi chứa [HEX:...] trước', true); return; }
                io.value = decodeHexTokensInText(io.value);
                showStatus('Đã giải mã chuỗi HEX');
            };
        }
        const copyDecBtn = document.getElementById('azt-copy-decoded-btn');
        if (copyDecBtn) {
            copyDecBtn.onclick = async () => {
                const io = document.getElementById('azt-hex-tool-io');
                if (!io || !io.value.trim()) { showStatus('Không có nội dung để copy', true); return; }
                await copyTextToClipboard(io.value);
                showStatus('Đã copy kết quả giải mã');
            };
        }
        const ansInp = document.getElementById('aa-input');
        if (ansInp && appState.draftAnswers) ansInp.value = appState.draftAnswers;
        const platTag = document.getElementById('azt-platform-tag');
        if (platTag) platTag.textContent = /myaloha\.vn/i.test(win.location.hostname) ? 'MYALOHA' : (/azota\.vn/i.test(win.location.hostname) ? 'AZOTA' : 'WEB');

        // ===== HEADER DRAG =====
        const header = document.getElementById('aut-header');
        let isDragging = false, startX = 0, startY = 0, initialX = 0, initialY = 0;
        header.addEventListener('mousedown', (e) => {
            if (e.target.closest('button') || maximizedFlag) return;
            isDragging = true; startX = e.clientX; startY = e.clientY;
            const rect = winEl.getBoundingClientRect();
            initialX = rect.left; initialY = rect.top; e.preventDefault();
        });
        // ===== RESIZE =====
        const resizeHandle = document.getElementById('rf-resize-handle');
        let isResizing = false, rStartX = 0, rStartY = 0, resizeStartW = 0, resizeStartH = 0;
        resizeHandle.addEventListener('mousedown', (e) => {
            if (appState.lockSize || minimisedFlag || maximizedFlag) return;
            isResizing = true; rStartX = e.clientX; rStartY = e.clientY;
            const rect = winEl.getBoundingClientRect();
            resizeStartW = rect.width; resizeStartH = rect.height;
            e.preventDefault(); e.stopPropagation();
        });
        document.addEventListener('mousemove', (e) => {
            if (isDragging) {
                const maxLeft = Math.max(8, win.innerWidth - winEl.offsetWidth - 8);
                const maxTop = Math.max(8, win.innerHeight - winEl.offsetHeight - 8);
                winEl.style.left = Math.max(8, Math.min(maxLeft, initialX + (e.clientX - startX))) + 'px';
                winEl.style.top = Math.max(8, Math.min(maxTop, initialY + (e.clientY - startY))) + 'px';
            }
            if (isResizing) {
                const maxW = win.innerWidth - winEl.offsetLeft - 8;
                const maxH = win.innerHeight - winEl.offsetTop - 8;
                winEl.style.width = Math.round(Math.max(310, Math.min(maxW, resizeStartW + (e.clientX - rStartX)))) + 'px';
                winEl.style.height = Math.round(Math.max(240, Math.min(maxH, resizeStartH + (e.clientY - rStartY)))) + 'px';
            }
        });
        document.addEventListener('mouseup', () => {
            if (isDragging) { isDragging = false; const rect = winEl.getBoundingClientRect(); safeSetValue('win_pos', { left: Math.round(rect.left), top: Math.round(rect.top) }); }
            if (isResizing) { isResizing = false; const rect = winEl.getBoundingClientRect(); appState.winSize = { width: Math.round(rect.width), height: Math.round(rect.height) }; safeSetValue('winSize', appState.winSize); }
        });
        winEl.querySelector('[data-act="theme"]').onclick = () => {
            const order = ['Neon', 'Default', 'Light'];
            const next = order[(order.indexOf(currentThemeName) + 1) % order.length];
            applyTheme(next); showStatus(`Theme: ${next}`);
        };
        const maxBtn = document.getElementById('aut-maximize');
        maxBtn.onclick = () => { maximizedFlag = !maximizedFlag; winEl.classList.toggle('rf-maximized', maximizedFlag); maxBtn.textContent = maximizedFlag ? '❐' : '⬜'; };
        const minBtn = document.getElementById('aut-minimize');
        minBtn.onclick = () => { minimisedFlag = !minimisedFlag; winEl.classList.toggle('rf-minimised', minimisedFlag); minBtn.textContent = minimisedFlag ? '+' : '−'; };
        document.getElementById('aut-close').onclick = () => { setWindowOpen(false); };

        // ===== KEYBOARD =====
        if (!win._aztShortcutsBound) {
            win._aztShortcutsBound = true;
            win.addEventListener('keydown', (e) => {
                const isCtrl = e.ctrlKey || e.metaKey;
                const key = (e.key || '').toLowerCase();
                const active = document.activeElement;
                const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
                if (isTyping) return;
                if (isCtrl && key === 'q') { e.preventDefault(); e.stopImmediatePropagation(); quickExtractCopy(); }
                else if (isCtrl && key === 'n') { e.preventDefault(); e.stopImmediatePropagation(); allHidden = !allHidden; syncVisibilityState(); if (!allHidden) setWindowOpen(true); }
                else if (key === 'k' && !isCtrl) { e.preventDefault(); e.stopImmediatePropagation(); const isOpen = winEl.classList.contains('rf-open'); setWindowOpen(!isOpen); }
            }, true);
        }
    }

    // ============ BOOTSTRAP ============
    (async function bootstrap() {
        await waitForBody();
        const corner = createCornerLoader();
        await new Promise(r => setTimeout(r, 1400));
        await fadeOutCornerLoader(corner, 700);
        try { scanInertiaAndGlobals(); } catch (e) {}
        try { scanVueComponentState(); } catch (e) {}
        try { createToolkitUI(); } catch (e) {}
        win.setInterval(() => {
            try { injectStealthCore(); } catch (e) {}
            try { scanInertiaAndGlobals(); } catch (e) {}
            try { scanVueComponentState(); } catch (e) {}
            try { createToolkitUI(); } catch (e) {}
        }, 1500);
    })();

})();
