/* ============================================================
 * ORICIIN LOADER v1.1 — session-based, no-cache
 * Splash UZ-ORICIIN → fade out → fetch tool.js (fresh) → run
 * ============================================================ */
(function () {
    'use strict';

    // ===== CACHE-BUST theo phiên (mỗi lần reload = URL khác) =====
    const SESSION_TAG = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const TOOL_URL = 'https://oriciin.cloud/store/a/beta/a/txt/tool.js?s=' + SESSION_TAG;

    const win = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || window;

    const _gmRequest = (typeof GM_xmlhttpRequest !== 'undefined') ? GM_xmlhttpRequest : undefined;
    const _gmAddStyle = (typeof GM_addStyle !== 'undefined') ? GM_addStyle : undefined;
    const _gmGet = (typeof GM_getValue !== 'undefined') ? GM_getValue : undefined;
    const _gmSet = (typeof GM_setValue !== 'undefined') ? GM_setValue : undefined;

    // ============================================================
    // 1. CSS SPLASH (Rayfield-style)
    // ============================================================
    function injectSplashCSS() {
        if (document.getElementById('uz-loader-style')) return;
        const style = document.createElement('style');
        style.id = 'uz-loader-style';
        style.textContent = `
            #uz-loader {
                position: fixed; inset: 0; z-index: 2147483647;
                background: radial-gradient(ellipse at center, #0d1424 0%, #05070e 70%, #020306 100%);
                display: flex; flex-direction: column; align-items: center; justify-content: center;
                gap: 26px; opacity: 0; transition: opacity .5s ease;
                font-family: -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
                overflow: hidden; pointer-events: all; user-select: none;
            }
            #uz-loader.uz-visible { opacity: 1; }
            #uz-loader.uz-fadeout {
                opacity: 0; pointer-events: none;
                transition: opacity .75s cubic-bezier(.22,1,.36,1);
            }
            #uz-loader::before {
                content: ''; position: absolute; inset: -40px;
                background-image:
                    linear-gradient(rgba(0,212,255,.06) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(0,212,255,.06) 1px, transparent 1px);
                background-size: 40px 40px;
                animation: uz-grid-move 14s linear infinite; pointer-events: none;
            }
            @keyframes uz-grid-move { from{transform:translate(0,0)} to{transform:translate(40px,40px)} }
            #uz-loader::after {
                content: ''; position: absolute;
                width: 480px; height: 480px; border-radius: 50%;
                background: radial-gradient(circle, rgba(0,212,255,.25) 0%, rgba(0,212,255,.08) 40%, transparent 72%);
                filter: blur(46px);
                animation: uz-glow-pulse 3.2s ease-in-out infinite; pointer-events: none;
            }
            @keyframes uz-glow-pulse {
                0%,100% { transform: scale(1); opacity: .75; }
                50%     { transform: scale(1.18); opacity: 1; }
            }
            .uz-logo-wrap {
                position: relative; z-index: 2;
                display: flex; flex-direction: column; align-items: center; gap: 4px;
                opacity: 0; transform: scale(.72);
                animation: uz-logo-in 1.05s cubic-bezier(.34,1.56,.64,1) .12s forwards;
            }
            @keyframes uz-logo-in { to { opacity: 1; transform: scale(1); } }
            .uz-logo-main {
                font-size: 78px; font-weight: 900; letter-spacing: 8px;
                color: #00d4ff; line-height: 1;
                text-shadow: 0 0 12px rgba(0,212,255,.95), 0 0 28px rgba(0,212,255,.65), 0 0 62px rgba(0,212,255,.40);
                animation: uz-text-pulse 2.1s ease-in-out infinite;
            }
            @keyframes uz-text-pulse {
                0%,100% { text-shadow: 0 0 12px rgba(0,212,255,.95), 0 0 28px rgba(0,212,255,.65), 0 0 62px rgba(0,212,255,.40); }
                50%     { text-shadow: 0 0 18px rgba(0,212,255,1),   0 0 44px rgba(0,212,255,.95), 0 0 95px rgba(0,212,255,.70); }
            }
            .uz-logo-divider {
                display: flex; align-items: center; gap: 10px;
                margin-top: 1px; margin-bottom: 2px;
            }
            .uz-logo-divider .uz-line {
                width: 0; height: 1.6px;
                background: linear-gradient(90deg, transparent, #00d4ff, transparent);
                animation: uz-line-grow .9s ease .65s forwards;
            }
            @keyframes uz-line-grow { to { width: 76px; } }
            .uz-logo-divider .uz-dot {
                width: 7px; height: 7px; border-radius: 50%;
                background: #00d4ff;
                box-shadow: 0 0 12px #00d4ff, 0 0 24px rgba(0,212,255,.7);
                opacity: 0; animation: uz-fade-in .4s ease .9s forwards;
            }
            @keyframes uz-fade-in { to { opacity: 1; } }
            .uz-logo-sub {
                font-size: 14px; font-weight: 700; letter-spacing: 9px;
                color: #94a3b8; padding-left: 9px;
                opacity: 0; animation: uz-fade-in .55s ease .55s forwards;
            }
            .uz-spinner {
                position: relative; z-index: 2;
                width: 34px; height: 34px; border-radius: 50%;
                border: 3px solid rgba(0,212,255,.15);
                border-top-color: #00d4ff; border-right-color: #00d4ff;
                opacity: 0;
                animation: uz-spin .85s linear infinite, uz-fade-in .5s ease 1s forwards;
            }
            @keyframes uz-spin { to { transform: rotate(360deg); } }
            .uz-load-text {
                position: relative; z-index: 2;
                font-size: 11.5px; color: #64748b;
                letter-spacing: 3px; text-transform: uppercase;
                opacity: 0; animation: uz-fade-in .5s ease 1.1s forwards;
            }
            .uz-load-text .uz-dots::after {
                content: ''; animation: uz-dots-anim 1.5s steps(4,end) infinite;
            }
            @keyframes uz-dots-anim {
                0%{content:''} 25%{content:'.'} 50%{content:'..'} 75%{content:'...'} 100%{content:''}
            }
            .uz-error {
                position: relative; z-index: 2;
                color: #fb7185; font-size: 12.5px; line-height: 1.55;
                max-width: 460px; padding: 14px 18px; text-align: center;
                background: rgba(251,113,133,.08);
                border: 1px solid rgba(251,113,133,.4);
                border-radius: 9px; word-break: break-word;
                animation: uz-fade-in .4s ease forwards;
            }
            .uz-error b { color: #fda4af; }
            .uz-error code {
                background: rgba(0,0,0,.4); padding: 1px 6px;
                border-radius: 4px; font-size: 11px;
            }
            #uz-loader.uz-fadeout .uz-logo-wrap {
                animation: uz-logo-out .8s cubic-bezier(.22,1,.36,1) forwards;
            }
            @keyframes uz-logo-out {
                0%   { opacity: 1; transform: scale(1)    translateY(0);    filter: blur(0); }
                100% { opacity: 0; transform: scale(1.18) translateY(-24px); filter: blur(9px); }
            }
            #uz-loader.uz-fadeout .uz-spinner,
            #uz-loader.uz-fadeout .uz-load-text {
                opacity: 0; transition: opacity .35s ease;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    // ============================================================
    // 2. SPLASH HELPERS
    // ============================================================
    function createSplash() {
        let el = document.getElementById('uz-loader');
        if (el) return el;
        injectSplashCSS();
        el = document.createElement('div');
        el.id = 'uz-loader';
        el.innerHTML = `
            <div class="uz-logo-wrap">
                <div class="uz-logo-main">UZ</div>
                <div class="uz-logo-divider">
                    <div class="uz-line"></div>
                    <div class="uz-dot"></div>
                    <div class="uz-line"></div>
                </div>
                <div class="uz-logo-sub">ORICIIN</div>
            </div>
            <div class="uz-spinner"></div>
            <div class="uz-load-text">Đang tải script<span class="uz-dots"></span></div>
        `;
        (document.body || document.documentElement).appendChild(el);
        requestAnimationFrame(() => {
            requestAnimationFrame(() => el.classList.add('uz-visible'));
        });
        return el;
    }

    function showSplashError(loaderEl, msg) {
        if (!loaderEl) return;
        const spinner = loaderEl.querySelector('.uz-spinner');
        const loadText = loaderEl.querySelector('.uz-load-text');
        if (spinner) spinner.style.display = 'none';
        if (loadText) loadText.style.display = 'none';
        loaderEl.querySelectorAll('.uz-error').forEach(n => n.remove());
        const err = document.createElement('div');
        err.className = 'uz-error';
        err.innerHTML = msg;
        loaderEl.appendChild(err);
    }

    function removeSplash(loaderEl, delay = 850) {
        if (!loaderEl) return Promise.resolve();
        return new Promise((resolve) => {
            loaderEl.classList.add('uz-fadeout');
            setTimeout(() => { loaderEl.remove(); resolve(); }, delay);
        });
    }

    // ============================================================
    // 3. FETCH (luôn no-store — session-based)
    // ============================================================
    function fetchText(url) {
        const NO_CACHE = {
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            'Pragma': 'no-cache',
            'Expires': '0'
        };
        return new Promise((resolve, reject) => {
            if (_gmRequest) {
                _gmRequest({
                    method: 'GET',
                    url: url,
                    headers: NO_CACHE,
                    onload: (res) => {
                        if (res.status >= 200 && res.status < 400) resolve(res.responseText || '');
                        else reject(new Error('HTTP ' + res.status));
                    },
                    onerror: () => reject(new Error('Lỗi mạng không kết nối được host')),
                    ontimeout: () => reject(new Error('Hết thời gian chờ'))
                });
                return;
            }
            fetch(url, { cache: 'no-store', headers: NO_CACHE })
                .then(r => r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status)))
                .then(resolve)
                .catch(reject);
        });
    }

    // ============================================================
    // 4. THỰC THI tool.js
    // ============================================================
    function executeToolScript(code) {
        const runner = new Function(
            'unsafeWindow', 'GM_xmlhttpRequest', 'GM_addStyle', 'GM_getValue', 'GM_setValue',
            code
        );
        runner(win, _gmRequest, _gmAddStyle, _gmGet, _gmSet);
    }

    // ============================================================
    // 5. MAIN FLOW
    // ============================================================
    async function main() {
        const loader = createSplash();
        try {
            const code = await fetchText(TOOL_URL);
            if (!code || !code.trim()) throw new Error('tool.js rỗng hoặc không có nội dung');

            await new Promise(r => setTimeout(r, 1400));
            await removeSplash(loader, 850);

            setTimeout(() => {
                try {
                    executeToolScript(code);
                    // Ghi nhận phiên đã nạp (debug)
                    try {
                        sessionStorage.setItem('oriciin_loaded_at', new Date().toISOString());
                        sessionStorage.setItem('oriciin_session', SESSION_TAG);
                    } catch (e) {}
                } catch (execErr) {
                    console.error('[ORICIIN Loader] Lỗi thực thi tool.js:', execErr);
                    const errLoader = createSplash();
                    showSplashError(errLoader,
                        `❌ <b>Không thực thi được tool.js</b><br><br>${execErr.message || execErr}`);
                }
            }, 120);

        } catch (err) {
            console.error('[ORICIIN Loader] Fetch error:', err);
            showSplashError(loader,
                `❌ <b>Không tải được tool.js</b><br><br>` +
                `URL: <code>${TOOL_URL}</code><br><br>` +
                `Chi tiết: ${err && err.message ? err.message : err}`);
        }
    }

    // ============================================================
    // 6. START
    // ============================================================
    if (document.body) main();
    else if (document.documentElement) {
        main();
        const t = setInterval(() => {
            if (document.body) {
                clearInterval(t);
                const el = document.getElementById('uz-loader');
                if (el && el.parentElement === document.documentElement) {
                    try { document.body.appendChild(el); } catch (e) {}
                }
            }
        }, 40);
    } else {
        document.addEventListener('DOMContentLoaded', main, { once: true });
    }

})();