/**
 * 基因檢測送件編號：POST /api/gene-test-id  body: {"cards": ["<64 碼 hex>", ...]}
 * 回傳 {"day": "261218", "ids": ["261218-01", "261218-02"]}
 *
 * 每張卡片送一個「指紋」：前端把（卡片代號、客人名稱、備註、已知、方案、基因）做 SHA-256。
 * 同一天、同一個指紋 → 回同一個編號（重按、重開頁面都不會換號，也不會多用掉號碼）；
 * 內容改了、或隔天再送 → 指紋對不到 → 發新號。編號一律由伺服器決定，前端不能沿用舊號。
 *
 * 只存計數與雜湊，不存任何客人資料：
 *   gt:id:YYMMDD             當天已發出幾個編號（3 天後自動過期）
 *   gt:fp:YYMMDD:<雜湊>       指紋（再加鹽雜湊一次）→ 編號，2 天後自動過期
 *   gt:rl:<雜湊>:<小時>       同一個來源這小時取了幾次號，用來限流（1 小時後自動過期）
 *     來源 IP 先加鹽做 SHA-256 再取前 16 碼，不存原始 IP。
 *
 * 資料存在 Upstash Redis（Vercel → Storage → Upstash Redis 連到這個專案即可，環境變數會自動帶入）。
 * 沒設定時回 503，前端會改用「待編號」讓客人照樣能複製送件表。
 */

export const config = { runtime: 'edge' };

/** 一次最多取幾個號 */
const MAX_COUNT = 20;
/** 同一來源每小時最多按幾次產生送件表（重按會回原號，所以放寬一點） */
const MAX_REQUESTS_PER_HOUR = 60;
/** 同一來源每小時最多拿幾個「新」號 */
const MAX_IDS_PER_HOUR = 60;
/** 全站一天最多發幾個號，超過就停（防止被灌爆） */
const MAX_IDS_PER_DAY = 999;

const ALLOWED_HOSTS = ['meandpython.com', 'www.meandpython.com'];
/** Vercel 預覽網址（本專案） */
const PREVIEW_HOST = /^me-and-python-web-20-[a-z0-9-]+-carps-projects-7b7e00fb\.vercel\.app$/;

type Env = { url?: string; token?: string; salt?: string };

/**
 * 找 Upstash 的 REST 網址與 token。Vercel 整合會依「Custom Prefix」幫變數加前綴
 * （預設 STORAGE → STORAGE_KV_REST_API_URL…），所以先找常見名稱，再找任何以這些字尾結尾的變數。
 * 只用 REST 網址（https://），不用 redis:// 開頭的連線字串。
 */
const URL_NAMES = ['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL'];
const TOKEN_NAMES = ['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN'];

function pick(env: Record<string, string | undefined>, names: string[], valid: (v: string) => boolean): string | undefined {
    for (const n of names) {
        const v = env[n];
        if (v && valid(v)) return v;
    }
    for (const n of names) {
        const key = Object.keys(env).sort().find(k => k.endsWith(`_${n}`) && !!env[k] && valid(env[k]!));
        if (key) return env[key];
    }
    return undefined;
}

export const readEnv = (source?: Record<string, string | undefined>): Env => {
    const env: Record<string, string | undefined> =
        source ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
    const url = pick(env, URL_NAMES, v => v.startsWith('https://'));
    const token = pick(env, TOKEN_NAMES, v => v.length > 0);
    return { url, token, salt: env.GENE_TEST_IP_SALT || token };
};

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {
        status,
        headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
            ...extra,
        },
    });

/** 只接受本站（正式站、本專案的預覽網址、本機開發）發出的請求 */
export function originAllowed(origin: string | null): boolean {
    if (!origin) return false;
    let host: string;
    let protocol: string;
    try {
        const u = new URL(origin);
        host = u.hostname;
        protocol = u.protocol;
    } catch {
        return false;
    }
    if (protocol === 'https:' && (ALLOWED_HOSTS.includes(host) || PREVIEW_HOST.test(host))) return true;
    return protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1');
}

/** 台北時間的 YYMMDD 與小時，編號日期以台北為準 */
export function taipeiStamp(now: Date): { day: string; hour: string } {
    const t = new Date(now.getTime() + 8 * 3600 * 1000);
    const p = (n: number) => String(n).padStart(2, '0');
    const day = `${String(t.getUTCFullYear()).slice(2)}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}`;
    return { day, hour: `${day}${p(t.getUTCHours())}` };
}

async function saltedHash(salt: string, value: string, bytes: number): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${value}`));
    return Array.from(new Uint8Array(digest).slice(0, bytes), b => b.toString(16).padStart(2, '0')).join('');
}

function sourceKey(req: Request, salt: string): Promise<string> {
    const ip = (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown').trim().slice(0, 64);
    return saltedHash(salt, ip, 8);
}

const FINGERPRINT = /^[0-9a-f]{64}$/;

/**
 * 一次原子地處理所有指紋：已經有號的照舊回傳，沒有的才從當天計數器往後拿。
 * KEYS = 每張卡的 gt:fp:… ；ARGV = 當天計數器、每日上限、這個來源這小時的新號計數、每小時新號上限。
 * 只有「新發的號」算進限流，同一張卡重按不會用掉額度。
 * 回傳每張卡的號碼；{'-1'}＝這小時拿太多新號，{'0'}＝今天的號發完了（都不會發出任何號）。
 */
const ASSIGN_SCRIPT = `
local vals = {}
local missing = 0
for i, k in ipairs(KEYS) do
  local v = redis.call('GET', k)
  if v then vals[i] = v else vals[i] = false; missing = missing + 1 end
end
if missing == 0 then return vals end
local used = redis.call('INCRBY', ARGV[3], missing)
redis.call('EXPIRE', ARGV[3], 3600)
if used > tonumber(ARGV[4]) then
  redis.call('DECRBY', ARGV[3], missing)
  return {'-1'}
end
local cur = tonumber(redis.call('GET', ARGV[1]) or '0')
if cur + missing > tonumber(ARGV[2]) then
  redis.call('DECRBY', ARGV[3], missing)
  return {'0'}
end
for i, k in ipairs(KEYS) do
  if not vals[i] then
    vals[i] = tostring(redis.call('INCR', ARGV[1]))
    redis.call('SET', k, vals[i], 'EX', 172800)
  end
end
redis.call('EXPIRE', ARGV[1], 259200)
return vals`;

/** Upstash REST 的 pipeline：一次送多個指令，依序執行 */
async function redis(env: Required<Pick<Env, 'url' | 'token'>>, commands: (string | number)[][]): Promise<unknown[]> {
    const res = await fetch(`${env.url.replace(/\/$/, '')}/pipeline`, {
        method: 'POST',
        headers: { authorization: `Bearer ${env.token}`, 'content-type': 'application/json' },
        body: JSON.stringify(commands),
    });
    if (!res.ok) throw new Error(`redis ${res.status}`);
    const out = (await res.json()) as { result?: unknown; error?: string }[];
    return out.map(r => {
        if (r.error) throw new Error('redis command failed');
        return r.result;
    });
}

export default async function handler(req: Request): Promise<Response> {
    const origin = req.headers.get('origin');
    const cors: Record<string, string> = originAllowed(origin) ? { 'access-control-allow-origin': origin!, vary: 'Origin' } : {};

    if (req.method === 'OPTIONS') {
        if (!cors['access-control-allow-origin']) return json(403, { error: 'forbidden' });
        return new Response(null, {
            status: 204,
            headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' },
        });
    }
    if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, { allow: 'POST' });
    if (!cors['access-control-allow-origin']) return json(403, { error: 'forbidden' });
    if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return json(415, { error: 'unsupported_media_type' }, cors);

    // 只收很小的 JSON：{"cards": [1–20 個 64 碼 hex 指紋]}，其他欄位一律不收
    const raw = await req.text();
    if (raw.length > 1600) return json(413, { error: 'too_large' }, cors);
    let cards: string[];
    try {
        const body = JSON.parse(raw);
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => k !== 'cards')) throw new Error();
        cards = body.cards;
    } catch {
        return json(400, { error: 'bad_request' }, cors);
    }
    if (
        !Array.isArray(cards) ||
        cards.length < 1 ||
        cards.length > MAX_COUNT ||
        !cards.every(c => typeof c === 'string' && FINGERPRINT.test(c)) ||
        new Set(cards).size !== cards.length
    )
        return json(400, { error: 'bad_cards' }, cors);
    const count = cards.length;

    const env = readEnv();
    if (!env.url || !env.token || !env.salt) return json(503, { error: 'not_configured' }, cors);
    const store = { url: env.url, token: env.token };

    try {
        const { day, hour } = taipeiStamp(new Date());
        const who = await sourceKey(req, env.salt);
        const reqKey = `gt:rl:${who}:${hour}:n`;
        const idsKey = `gt:rl:${who}:${hour}:ids`;
        const [requests] = (await redis(store, [
            ['INCR', reqKey],
            ['EXPIRE', reqKey, 3600],
        ])).map(Number);
        if (requests > MAX_REQUESTS_PER_HOUR) return json(429, { error: 'rate_limited' }, { ...cors, 'retry-after': '3600' });

        // 用腳本原子處理：同時有人取號也不會拿到同一個號；同一張卡同一天重送拿回原本的號
        const fpKeys = await Promise.all(cards.map(async c => `gt:fp:${day}:${await saltedHash(env.salt!, c, 16)}`));
        const [out] = await redis(store, [
            ['EVAL', ASSIGN_SCRIPT, fpKeys.length, ...fpKeys, `gt:id:${day}`, MAX_IDS_PER_DAY, idsKey, MAX_IDS_PER_HOUR],
        ]);
        const nums = Array.isArray(out) ? out.map(Number) : [];
        if (nums.length === 1 && nums[0] === -1) return json(429, { error: 'rate_limited' }, { ...cors, 'retry-after': '3600' });
        if (nums.length === 1 && nums[0] === 0) return json(503, { error: 'daily_limit' }, cors);
        if (nums.length !== count || nums.some(n => !Number.isInteger(n) || n < 1)) return json(502, { error: 'upstream' }, cors);

        const result = nums.map(n => `${day}-${String(n).padStart(2, '0')}`);
        return json(200, { day, ids: result }, cors);
    } catch {
        return json(502, { error: 'upstream' }, cors);
    }
}
