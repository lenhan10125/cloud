/* ============================================================
 * ORICIIN LOADER v1.2 — corner-text-only, transparent, stylized
 * Chỉ chữ ở góc dưới, nền trong suốt, chữ nhỏ dần rồi mất
 * ============================================================ */
(function () {
    'use strict';

    const SESSION_TAG = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const TOOL_URL = 'https://oriciin.cloud/store/a/beta/a/txt/tool.js?s=' + SESSION_TAG;

    const win = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || window;
    const _gmRequest  = (typeof GM_xmlhttpRequest !== 'undefined') ? GM_xmlhttpRequest : undefined;
    const _gmAddStyle = (typeof GM_addStyle !== 'undefined') ? GM_addStyle : undefined;
    const _gmGet      = (typeof GM_getValue !== 'undefined') ? GM_getValue : undefined;
    const _gmSet      = (typeof GM_setValue !== 'undefined') ? GM_setValue : undefined;

    // ============================================================
    // 1. CSS — chỉ chữ, trong suốt, cách điệu, góc dưới phải
    // ============================================================
    function injectCSS() {
        if (document.getElementById('uz-corner-style')) return;
        const style = document.createElement('style');
        style.id = 'uz-corner-style';
        style.textContent = `
            #uz-corner {
                position: fixed;
                right: 18px;
                bottom: 18px;
                z-index: 2147483647;
                display: flex;
                align-items: flex-end;
                gap: 6px;
                background: transparent;
                pointer-events: none;
                user-select: none;
                font-family: 'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas, monospace;
                -webkit-font-smoothing: antialiased;
                opacity: 0;
                transform-origin: right bottom;
                transition: opacity .35s ease;
            }
            #uz-corner.uz-in { opacity: 1; }
            #uz-corner.uz-out {
                opacity: 0;
                transform: scale(.35) translate(8px, 8px);
                transition:
                    opacity .55s ease,
                    transform .55s cubic-bezier(.55, 0, .68, .19);
            }

            /* Chữ chính "UZ" — gradient cyan, viền glow, kiểu logo */
            #uz-corner .uz-mark {
                font-size: 30px;
                font-weight: 900;
                letter-spacing: -1px;
                line-height: 1;
                background: linear-gradient(135deg, #67e8f9 0%, #00d4ff 45%, #0ea5e9 100%);
                -webkit-background-clip: text;
                background-clip: text;
                color: transparent;
                filter: drop-shadow(0 0 6px rgba(0, 212, 255, .85))
                        drop-shadow(0 0 14px rgba(0, 212, 255, .45));
                animation: uz-mark-breathe 1.6s ease-in-out infinite;
            }
            @keyframes uz-mark-breathe {
                0%, 100% { filter: drop-shadow(0 0 6px rgba(0,212,255,.85)) drop-shadow(0 0 14px rgba(0,212,255,.45)); }
                50%      { filter: drop-shadow(0 0 10px rgba(0,212,255,1))  drop-shadow(0 0 22px rgba(0,212,255,.75)); }
            }

            /* Chữ phụ "ORICIIN" — chữ mảnh, giãn chữ, kiểu tag */
            #uz-corner .uz-tag {
                font-size: 11px;
                font-weight: 700;
                letter-spacing: 4.5px;
                line-height: 1;
                color: #94a3b8;
                padding-bottom: 3px;
                text-shadow: 0 0 6px rgba(0, 212, 255, .35);
                opacity: .9;
            }

            /* Dấu nháy / con trỏ đang "gõ" */
            #uz-corner .uz-cursor {
                display: inline-block;
                width: 6px;
                height: 14px;
                background: #00d4ff;
                margin-left: 3px;
                margin-bottom: 4px;
                box-shadow: 0 0 6px #00d4ff, 0 0 12px rgba(0, 212, 255, .7);
                animation: uz-cursor-blink .85s steps(2, end) infinite;
            }
            @keyframes uz-cursor-blink {
                0%, 49%   { opacity: 1; }
                50%, 100% { opacity: 0; }
            }

            /* Vòng sáng mini khi đang load (chấm tròn pulse) */
            #uz-corner .uz-dot {
                display: inline-block;
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #00d4ff;
                box-shadow: 0 0 8px #00d4ff, 0 0 16px rgba(0, 212, 255, .7);
                margin-bottom: 4px;
                animation: uz-dot-pulse 1.1s ease-in-out infinite;
            }
            @keyframes uz-dot-pulse {
                0%, 100% { transform: scale(1);   opacity: 1; }
                50%      { transform: scale(1.5); opacity: .55; }
            }

            /* Trạng thái lỗi: đổi màu, vẫn chỉ chữ */
            #uz-corner.uz-error .uz-mark {
                background: linear-gradient(135deg, #fda4af, #fb7185, #f43f5e);
                -webkit-background-clip: text;
                background-clip: text;
                filter: drop-shadow(0 0 6px rgba(251, 113, 133, .85))
                        drop-shadow(0 0 14px rgba(251, 113, 133, .5));
                animation: none;
            }
            #uz-corner.uz-error .uz-tag { color: #fda4af; }
            #uz-corner.uz-error .uz-dot,
            #uz-corner.uz-error .uz-cursor { background: #fb7185; box-shadow: 0 0 8px #fb7185; }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    // ============================================================
    // 2. TẠO / ĐIỀU KHIỂN CORNER LOADER
    // ============================================================
    function createCorner() {
        let el = document.getElementById('uz-corner');
        if (el) return el;
        injectCSS();
        el = document.createElement('div');
        el.id = 'uz-corner';
        el.innerHTML = `
            <span class="uz-mark">UZ</span>
            <span class="uz-tag">ORICIIN</span>
            <span class="uz-cursor"></span>
            <span class="uz-dot"></span>
        `;
        (document.body || document.documentElement).appendChild(el);
        requestAnimationFrame(() => {
            requestAnimationFrame(() => el.classList.add('uz-in'));
        });
        return el;
    }

    function setErrorState(el, msg) {
        if (!el) return;
        el.classList.add('uz-error');
        const tag = el.querySelector('.uz-tag');
        if (tag) tag.textContent = 'LỖI';
        const cursor = el.querySelector('.uz-cursor');
        if (cursor) cursor.style.display = 'none';
        const dot = el.querySelector('.uz-dot');
        if (dot) dot.style.display = 'none';
        el.title = msg || 'Lỗi tải script';
    }

    function removeCorner(el, delay = 700) {
        if (!el) return Promise.resolve();
        return new Promise((resolve) => {
            // Bước 1: chữ co nhỏ dần + mờ đi (đúng yêu cầu "chữ nhỏ lại")
            el.classList.add('uz-out');
            setTimeout(() => { el.remove(); resolve(); }, delay);
        });
    }

    // ============================================================
    // 3. FETCH — luôn no-store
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
    // 4. CHẠY TOOL.JS
    // ============================================================
    function executeTool(code) {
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
        const corner = createCorner();

        try {
            // 1) Tải tool.js (song song với hiệu ứng chữ ở góc)
            const code = await fetchText(TOOL_URL);
            if (!code || !code.trim()) throw new Error('tool.js rỗng');

            // 2) Giữ hiệu ứng chữ 1 nhịp ngắn cho đẹp mắt
            await new Promise(r => setTimeout(r, 650));

            // 3) Chữ nhỏ lại + mờ dần rồi biến mất
            await removeCorner(corner, 700);

            // 4) Nhịp nhỏ rồi chạy tool
            setTimeout(() => {
                try {
                    executeTool(code);
                    try {
                        sessionStorage.setItem('oriciin_session', SESSION_TAG);
                        sessionStorage.setItem('oriciin_loaded_at', new Date().toISOString());
                    } catch (e) {}
                } catch (execErr) {
                    console.error('[ORICIIN] Lỗi thực thi tool.js:', execErr);
                    const errEl = createCorner();
                    setErrorState(errEl, execErr.message || String(execErr));
                    errEl.title = execErr.message || String(execErr);
                }
            }, 100);

        } catch (err) {
            console.error('[ORICIIN] Fetch error:', err);
            setErrorState(corner, (err && err.message) || String(err));
            // Không tự ẩn ngay → user thấy trạng thái lỗi ở góc ~4s rồi mới ẩn
            setTimeout(() => removeCorner(corner, 700), 4000);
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
                const el = document.getElementById('uz-corner');
                if (el && el.parentElement === document.documentElement) {
                    try { document.body.appendChild(el); } catch (e) {}
                }
            }
        }, 40);
    } else {
        document.addEventListener('DOMContentLoaded', main, { once: true });
    }

})();