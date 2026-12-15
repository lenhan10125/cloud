// ==UserScript==
// @name         VM Loader — Short URL
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  Loader siêu ngắn — fetch tool_VM.js từ server rồi chạy
// @author       Orichiin (adapted)
// @match        *://*/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_download
// @grant        unsafeWindow
// @connect      oriciin.cloud
// ==/UserScript==

(function () {
    'use strict';

    /* ============================================================
     * CẤU HÌNH — CHỈ CẦN SỬA 1 DÒNG NÀY
     * ============================================================ */
    const TOOL_URL = 'https://oriciin.cloud/store/a/beta/a/txt/tool_VM.js';

    /* ============================================================
     * SESSION TAG để bust cache
     * ============================================================ */
    const SESSION_TAG = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const FINAL_URL = TOOL_URL + (TOOL_URL.includes('?') ? '&' : '?') + 's=' + SESSION_TAG;

    const win = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || window;

    /* ============================================================
     * CORNER LOADER — hiệu ứng chữ "VM" góc dưới phải
     * ============================================================ */
    function injectCornerCSS() {
        if (document.getElementById('vm-corner-style')) return;
        const s = document.createElement('style');
        s.id = 'vm-corner-style';
        s.textContent = `
            #vm-corner{position:fixed;right:18px;bottom:18px;z-index:2147483647;display:flex;align-items:flex-end;gap:6px;background:transparent;pointer-events:none;user-select:none;font-family:'SF Mono','JetBrains Mono','Fira Code',Consolas,monospace;-webkit-font-smoothing:antialiased;opacity:0;transform-origin:right bottom;transition:opacity .35s ease}
            #vm-corner.vm-in{opacity:1}
            #vm-corner.vm-out{opacity:0;transform:scale(.35) translate(8px,8px);transition:opacity .55s ease,transform .55s cubic-bezier(.55,0,.68,.19)}
            #vm-corner .vm-mark{font-size:30px;font-weight:900;letter-spacing:-1px;line-height:1;background:linear-gradient(135deg,#67e8f9 0%,#00d4ff 45%,#0ea5e9 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 6px rgba(0,212,255,.85)) drop-shadow(0 0 14px rgba(0,212,255,.45));animation:vm-mark-breathe 1.6s ease-in-out infinite}
            @keyframes vm-mark-breathe{0%,100%{filter:drop-shadow(0 0 6px rgba(0,212,255,.85)) drop-shadow(0 0 14px rgba(0,212,255,.45))}50%{filter:drop-shadow(0 0 10px rgba(0,212,255,1)) drop-shadow(0 0 22px rgba(0,212,255,.75))}}
            #vm-corner .vm-tag{font-size:11px;font-weight:700;letter-spacing:4.5px;line-height:1;color:#94a3b8;padding-bottom:3px;text-shadow:0 0 6px rgba(0,212,255,.35);opacity:.9}
            #vm-corner .vm-cursor{display:inline-block;width:6px;height:14px;background:#00d4ff;margin-left:3px;margin-bottom:4px;box-shadow:0 0 6px #00d4ff,0 0 12px rgba(0,212,255,.7);animation:vm-cursor-blink .85s steps(2,end) infinite}
            @keyframes vm-cursor-blink{0%,49%{opacity:1}50%,100%{opacity:0}}
            #vm-corner .vm-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#00d4ff;box-shadow:0 0 8px #00d4ff,0 0 16px rgba(0,212,255,.7);margin-bottom:4px;animation:vm-dot-pulse 1.1s ease-in-out infinite}
            @keyframes vm-dot-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.5);opacity:.55}}
            #vm-corner.vm-error .vm-mark{background:linear-gradient(135deg,#fda4af,#fb7185,#f43f5e);-webkit-background-clip:text;background-clip:text;filter:drop-shadow(0 0 6px rgba(251,113,133,.85)) drop-shadow(0 0 14px rgba(251,113,133,.5));animation:none}
            #vm-corner.vm-error .vm-tag{color:#fda4af}
            #vm-corner.vm-error .vm-dot,#vm-corner.vm-error .vm-cursor{background:#fb7185;box-shadow:0 0 8px #fb7185}
        `;
        (document.head || document.documentElement).appendChild(s);
    }

    function createCorner() {
        let el = document.getElementById('vm-corner');
        if (el) return el;
        injectCornerCSS();
        el = document.createElement('div');
        el.id = 'vm-corner';
        el.innerHTML = `<span class="vm-mark">VM</span><span class="vm-tag">LOADING</span><span class="vm-cursor"></span><span class="vm-dot"></span>`;
        (document.body || document.documentElement).appendChild(el);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('vm-in')));
        return el;
    }

    function setErrorState(el, msg) {
        if (!el) return;
        el.classList.add('vm-error');
        const tag = el.querySelector('.vm-tag');
        if (tag) tag.textContent = 'LỖI';
        const c = el.querySelector('.vm-cursor'); if (c) c.style.display = 'none';
        const d = el.querySelector('.vm-dot'); if (d) d.style.display = 'none';
        el.title = msg || 'Lỗi tải script';
    }

    function removeCorner(el, delay = 700) {
        if (!el) return Promise.resolve();
        return new Promise((resolve) => {
            el.classList.add('vm-out');
            setTimeout(() => { el.remove(); resolve(); }, delay);
        });
    }

    /* ============================================================
     * FETCH — luôn no-store
     * ============================================================ */
    function fetchText(url) {
        const NO_CACHE = { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0', 'Pragma': 'no-cache', 'Expires': '0' };
        return new Promise((resolve, reject) => {
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({
                    method: 'GET', url, headers: NO_CACHE,
                    onload: (res) => {
                        if (res.status >= 200 && res.status < 400) resolve(res.responseText || '');
                        else reject(new Error('HTTP ' + res.status));
                    },
                    onerror: () => reject(new Error('Lỗi mạng — không kết nối được host')),
                    ontimeout: () => reject(new Error('Hết thời gian chờ'))
                });
                return;
            }
            fetch(url, { cache: 'no-store', headers: NO_CACHE })
                .then(r => r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status)))
                .then(resolve).catch(reject);
        });
    }

    /* ============================================================
     * EXECUTE tool_VM.js
     * ============================================================ */
    function executeTool(code) {
        // Truyền các API của Tampermonkey vào scope của tool
        const runner = new Function(
            'unsafeWindow', 'GM_xmlhttpRequest', 'GM_addStyle',
            'GM_getValue', 'GM_setValue', 'GM_download',
            code
        );
        runner(
            win,
            typeof GM_xmlhttpRequest !== 'undefined' ? GM_xmlhttpRequest : undefined,
            typeof GM_addStyle !== 'undefined' ? GM_addStyle : undefined,
            typeof GM_getValue !== 'undefined' ? GM_getValue : undefined,
            typeof GM_setValue !== 'undefined' ? GM_setValue : undefined,
            typeof GM_download !== 'undefined' ? GM_download : undefined
        );
    }

    /* ============================================================
     * MAIN FLOW
     * ============================================================ */
    async function main() {
        const corner = createCorner();
        try {
            const code = await fetchText(FINAL_URL);
            if (!code || !code.trim()) throw new Error('tool_VM.js rỗng');

            // Giữ hiệu ứng 1 nhịp cho đẹp mắt
            await new Promise(r => setTimeout(r, 650));

            // Chữ nhỏ + mờ dần rồi biến mất
            await removeCorner(corner, 700);

            // Chạy tool
            setTimeout(() => {
                try {
                    executeTool(code);
                    try {
                        sessionStorage.setItem('vm_loaded_at', new Date().toISOString());
                        sessionStorage.setItem('vm_session', SESSION_TAG);
                    } catch (e) {}
                } catch (execErr) {
                    console.error('[VM] Lỗi thực thi tool_VM.js:', execErr);
                    const errEl = createCorner();
                    setErrorState(errEl, execErr.message || String(execErr));
                }
            }, 100);

        } catch (err) {
            console.error('[VM] Fetch error:', err);
            setErrorState(corner, (err && err.message) || String(err));
            setTimeout(() => removeCorner(corner, 700), 4000);
        }
    }

    /* ============================================================
     * START
     * ============================================================ */
    if (document.body) main();
    else if (document.documentElement) {
        main();
        const t = setInterval(() => {
            if (document.body) {
                clearInterval(t);
                const el = document.getElementById('vm-corner');
                if (el && el.parentElement === document.documentElement) {
                    try { document.body.appendChild(el); } catch (e) {}
                }
            }
        }, 40);
    } else {
        document.addEventListener('DOMContentLoaded', main, { once: true });
    }

})();