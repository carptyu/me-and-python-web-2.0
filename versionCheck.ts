/**
 * 網站更新後，讓還開著舊版的分頁自動換成新版。
 *
 * 客人常把網頁丟在背景（iPhone Safari、Messenger 內建瀏覽器），切回來時不會重新載入，
 * 會一直跑舊程式（例如舊版的送件編號邏輯）。所以分頁切回前景時，比對網頁裡的版本號和
 * 伺服器上的 /version.json，不一樣就重新整理。填到一半的資料都存在這台裝置，重新整理不會不見。
 */

/** 兩次檢查至少隔多久，避免切來切去一直打伺服器 */
const MIN_INTERVAL_MS = 60 * 1000;

let lastCheck = 0;
let reloading = false;

async function check(): Promise<void> {
    if (reloading || document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (now - lastCheck < MIN_INTERVAL_MS) return;
    lastCheck = now;
    try {
        const res = await fetch(`/version.json?t=${now}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const latest = typeof data?.build === 'string' ? data.build : '';
        if (latest && latest !== __BUILD_ID__) {
            reloading = true;
            window.location.reload();
        }
    } catch {
        /* 網路不通就下次再說 */
    }
}

export function startVersionCheck(): void {
    if (import.meta.env.DEV) return;
    // 剛打開的頁面就是最新版，從現在起算間隔
    lastCheck = Date.now();
    document.addEventListener('visibilitychange', () => void check());
    window.addEventListener('focus', () => void check());
    // 從瀏覽器的上一頁快取回來（整頁凍結的舊版）也要檢查
    window.addEventListener('pageshow', e => {
        if (e.persisted) {
            lastCheck = 0;
            void check();
        }
    });
}
