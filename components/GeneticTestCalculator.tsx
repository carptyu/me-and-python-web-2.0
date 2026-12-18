import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, BadgePercent, Check, ChevronDown, Copy, Loader2, Plus, RotateCcw, Table2, Trash2, X } from 'lucide-react';
import {
    ALL_GENE_GROUPS,
    PHENOME_TESTS,
    RGI_TESTS,
    GENETIC_TEST_PRICING as P,
    LAB_NAME,
    Lab,
    OPENING_PROMO,
    labsFor,
    promoDiscount,
    singleTestPrice,
    GeneGroup,
} from '../geneticTestData';

/* ---------- 基本資料 ---------- */

/** 自選、全驗 RGI、全驗 Phenome */
type PlanId = 'single' | Lab;
/** 兩家都能驗＝auto，由本舍送較快的那家 */
type Route = Lab | 'auto';

type Snake = {
    /** 只在這台裝置用來分辨卡片 */
    id: string;
    /** 送件編號（YYMMDD-NN），按產生送件表時由伺服器發，全站不重複 */
    code?: string;
    /** 拿到編號時這張卡的內容；內容改過就不再沿用這個編號 */
    codeSig?: string;
    /** 拿到編號後每改一次就 +1：改回原本內容也不會拿回舊號（可能已經是另一隻蛇了） */
    rev?: number;
    note: string;
    known: string;
    plan: PlanId;
    /** 自選勾的基因；全驗時只用來記「這家全驗沒包含、要送另一家加驗」的那幾個 */
    genes: string[];
    /** 勾到超過全驗價、被自動換成全驗 */
    autoSwitched?: boolean;
};

type Quote = { original: number; discount: number; total: number };
type Line = Quote & { route: Route; label: string };

const twd = (n: number) => `NT$${Math.round(n).toLocaleString('en-US')}`;
const num = (n: number) => Math.round(n).toLocaleString('en-US');

const PLANS: PlanId[] = ['single', 'rgi', 'phenome'];
const PLAN_NAME: Record<PlanId, string> = { single: '自選', rgi: '全驗RGI', phenome: '全驗Phenome' };
const isFull = (plan: PlanId): plan is Lab => plan !== 'single';
const otherLab = (lab: Lab): Lab => (lab === 'rgi' ? 'phenome' : 'rgi');

/** 兩家的全驗內容（各自全部項目＋性別），兩家同價 */
const FULL: Record<Lab, Set<string>> = { rgi: new Set(RGI_TESTS), phenome: new Set(PHENOME_TESTS) };
const fullLabel = (lab: Lab) => `全驗 ${LAB_NAME[lab]} ${FULL[lab].size - 1} 項＋性別`;

/* ---------- 價格 ---------- */

const singleQuote = (n: number): Quote => {
    const original = singleTestPrice(n);
    return { original, discount: promoDiscount(n), total: original - promoDiscount(n) };
};
const fullQuote = (): Quote => ({ original: P.multiPanel, discount: promoDiscount(1), total: P.multiPanel - promoDiscount(1) });

/**
 * 一隻要送哪裡、各多少錢。
 * 自選：兩家都能驗＝Auto；只有一家能全包＝送那家；都包不了＝拆兩家，兩家都能驗的跟 RGI 那份一起送。
 * 全驗RGI／全驗Phenome：客人指定的那家全套（兩家同價）；
 *       另外勾了這家沒有、只有另一家能驗的，送另一家加驗。
 */
function linesFor(plan: PlanId, genes: string[]): Line[] {
    const line = (route: Route, gs: string[], prefix = ''): Line => ({ route, label: prefix + gs.join('、'), ...singleQuote(gs.length) });
    if (isFull(plan)) {
        const full: Line = { route: plan, label: fullLabel(plan), ...fullQuote() };
        const extra = genes.filter(g => !FULL[plan].has(g));
        return extra.length ? [full, line(otherLab(plan), extra, '加驗 ')] : [full];
    }
    if (genes.length === 0) return [];
    const rgiOnly = genes.filter(g => !labsFor(g).includes('phenome'));
    const phOnly = genes.filter(g => !labsFor(g).includes('rgi'));
    if (rgiOnly.length === 0 && phOnly.length === 0) return [line('auto', genes)];
    if (phOnly.length === 0) return [line('rgi', genes)];
    if (rgiOnly.length === 0) return [line('phenome', genes)];
    return [line('rgi', genes.filter(g => !phOnly.includes(g))), line('phenome', phOnly)];
}

const sumOf = (lines: Line[]) => lines.reduce((t, l) => t + l.total, 0);

/** 自動換全驗時挑哪家：加驗後總價較低的那家；一樣就挑項目多的 RGI */
const bestFull = (genes: string[]): Lab => (sumOf(linesFor('phenome', genes)) < sumOf(linesFor('rgi', genes)) ? 'phenome' : 'rgi');

/* ---------- 送件編號：按產生送件表時向伺服器取號（/api/gene-test-id），全站不重複 ---------- */

const localKey = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const newSnake = (): Snake => ({ id: localKey(), note: '', known: '', plan: 'single', genes: [] });

const CODE_PATTERN = /^\d{6}-\d{2,3}$/;

/** 卡片內容簽章：客人名稱＋備註＋已知＋方案＋基因。只要有一項改了，就是另一隻蛇、要另一個編號 */
const sigOf = (s: Snake, name: string) => JSON.stringify([s.rev ?? 0, name.trim(), s.note.trim(), s.known.trim(), s.plan, [...s.genes].sort()]);

/** 送給伺服器的指紋：卡片代號＋內容簽章做 SHA-256，伺服器看不到內容 */
async function fingerprint(s: Snake, name: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${s.id}|${sigOf(s, name)}`));
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 向伺服器取號：每張卡送一個指紋。同一天同一張卡內容沒改 → 伺服器回原本的號；
 * 內容改了或隔天 → 發新號。日期以伺服器（台北時間）為準，不看手機時鐘。失敗回 null，改用「待編號」。
 */
async function fetchCodes(cards: string[]): Promise<{ day: string; ids: string[] } | null> {
    try {
        const res = await fetch('/api/gene-test-id', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ cards }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        const ids: unknown = data?.ids;
        const day: unknown = data?.day;
        if (typeof day !== 'string' || !/^\d{6}$/.test(day)) return null;
        if (!Array.isArray(ids) || ids.length !== cards.length || !ids.every(i => typeof i === 'string' && CODE_PATTERN.test(i) && i.startsWith(`${day}-`)))
            return null;
        return { day, ids: ids as string[] };
    } catch {
        return null;
    }
}

/** 台北時間今天的 YYMMDD（只用來決定卡片標題要不要顯示編號，送件表一律以伺服器為準） */
const taipeiToday = () => {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: '2-digit', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const get = (t: string) => parts.find(p => p.type === t)?.value ?? '';
    return `${get('year')}${get('month')}${get('day')}`;
};

const PENDING = '待編號';
/** 只有內容跟拿號時一樣，才用這個編號 */
const validCode = (s: Snake, name: string) => (s.code && s.codeSig === sigOf(s, name) ? s.code : undefined);

/* ---------- 暫存在這台裝置，重新整理不會不見 ---------- */

const STORAGE_KEY = 'genetic-test-snakes-v2';
const NAME_KEY = 'genetic-test-customer-name';
/** 客人名稱最多幾個字 */
const NAME_MAX = 40;

function loadSnakes(): Snake[] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(s => typeof s?.id === 'string')) {
            // 舊版有隱性全套、迷你套組，已經拿掉，一律退回自選；舊版「全驗」換成較划算的那家全驗
            return parsed.map(s => {
                const genes: string[] = Array.isArray(s.genes) ? s.genes.filter((g: unknown) => typeof g === 'string' && ALL_GENES.has(g)) : [];
                const plan: PlanId = s.plan === 'rgi' || s.plan === 'phenome' ? s.plan : s.plan === 'multi' ? bestFull(genes) : 'single';
                return {
                id: s.id,
                code: typeof s.code === 'string' && CODE_PATTERN.test(s.code) ? s.code : undefined,
                codeSig: typeof s.codeSig === 'string' ? s.codeSig : undefined,
                rev: Number.isInteger(s.rev) && s.rev >= 0 ? s.rev : 0,
                note: s.note ?? '',
                known: s.known ?? '',
                plan,
                genes,
                };
            });
        }
    } catch {
        /* 讀不到就從頭開始 */
    }
    return [newSnake()];
}

function loadName(): string {
    try {
        return (localStorage.getItem(NAME_KEY) ?? '').slice(0, NAME_MAX);
    } catch {
        return '';
    }
}

const ALL_GENES = new Set(ALL_GENE_GROUPS.flatMap(g => g.genes));

/* ---------- 小元件 ---------- */

const ROUTE_STYLE: Record<Route, string> = {
    auto: 'bg-urban-green text-white border-urban-green',
    rgi: 'bg-blue-50 text-blue-700 border-blue-200',
    phenome: 'bg-violet-50 text-violet-700 border-violet-200',
};
const routeName = (r: Route) => (r === 'auto' ? 'Auto' : LAB_NAME[r]);

const RouteBadge: React.FC<{ route: Route; short?: boolean }> = ({ route, short }) => (
    <span className={`inline-block text-[10px] font-bold leading-none border rounded px-1.5 py-1 whitespace-nowrap ${ROUTE_STYLE[route]}`}>
        {short && route === 'phenome' ? 'PH' : routeName(route)}
    </span>
);

/** 只有某一家能驗的框線：RGI 藍色實線、Phenome 紫色虛線，另加小標，色弱也分得出來 */
const onlyLab = (gene: string): Lab | null => {
    const labs = labsFor(gene);
    return labs.length === 1 ? labs[0] : null;
};

type ChipState = 'selected' | 'available' | 'excluded';

const chipClass = (state: ChipState, only: Lab | null) => {
    const base = 'inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border transition-colors';
    const tone =
        state === 'selected'
            ? 'bg-urban-green text-white'
            : state === 'excluded'
                ? 'bg-concrete-100 text-concrete-400 line-through decoration-concrete-300'
                : 'bg-white text-concrete-800';
    const border =
        only === 'rgi'
            ? `border-2 px-2 py-[5px] ${state === 'excluded' ? 'border-blue-200' : 'border-blue-600'}`
            : only === 'phenome'
                ? `border-2 border-dashed px-2 py-[5px] ${state === 'excluded' ? 'border-violet-200' : 'border-violet-600'}`
                : state === 'selected'
                    ? 'border-urban-green'
                    : 'border-concrete-200';
    return `${base} ${tone} ${border}`;
};

const OnlyTag: React.FC<{ lab: Lab; on: boolean }> = ({ lab, on }) => (
    <span
        className={`text-[9px] font-bold rounded px-1 leading-[14px] no-underline ${on ? 'bg-white' : lab === 'rgi' ? 'bg-blue-50' : 'bg-violet-50'
            } ${lab === 'rgi' ? 'text-blue-700' : 'text-violet-700'}`}
    >
        {lab === 'rgi' ? 'RGI' : 'PH'}
    </span>
);

const inputClass =
    'w-full rounded-lg border border-concrete-200 bg-white px-3 py-2.5 text-base md:text-sm text-concrete-900 placeholder:text-concrete-400 focus:outline-none focus:border-urban-green';

/* ---------- 一隻的編輯區 ---------- */

const SnakeEditor: React.FC<{
    snake: Snake;
    lines: Line[];
    onChange: (patch: Partial<Snake>) => void;
    onRemove?: () => void;
}> = ({ snake, lines, onChange, onRemove }) => {
    const { plan, genes } = snake;

    /** 勾完如果全驗不比較貴，就自動換成全驗 */
    const toggleGene = (g: string) => {
        const next = genes.includes(g) ? genes.filter(x => x !== g) : [...genes, g];
        const best = bestFull(next);
        if (plan === 'single' && next.length > genes.length && sumOf(linesFor(best, next)) <= sumOf(linesFor('single', next))) {
            onChange({ genes: next, plan: best, autoSwitched: true });
            return;
        }
        onChange({ genes: next });
    };

    const chipState = (g: string): ChipState => {
        if (isFull(plan) && FULL[plan].has(g)) return 'selected';
        return genes.includes(g) ? 'selected' : 'available';
    };

    const groupMeta = (group: GeneGroup) => {
        const k = group.genes.filter(g => chipState(g) === 'selected').length;
        return k > 0 ? `已選 ${k}` : '';
    };

    const hint =
        plan === 'single'
            ? `${twd(singleQuote(1).total)} 起，第 2 個起每個 +${twd(P.singleAdditional - promoDiscount(1))}；勾到超過全驗價會自動換成全驗`
            : `${LAB_NAME[plan]} 全套固定 ${twd(fullQuote().total)}，綠色都會驗。${LAB_NAME[otherLab(plan)]} 才有的項目可以另外勾，送 ${LAB_NAME[otherLab(plan)]} 加驗`;

    const split = plan === 'single' && lines.length > 1;

    return (
        <div className="border-t border-concrete-200 bg-concrete-50 px-3 py-4 md:px-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input className={inputClass} value={snake.note} onChange={e => onChange({ note: e.target.value })} placeholder="備註名（選填）" aria-label="備註名" />
                <input className={inputClass} value={snake.known} onChange={e => onChange({ known: e.target.value })} placeholder="已知基因（選填）" aria-label="已知基因" />
            </div>

            {/* 方案 */}
            <div className="flex bg-concrete-200/60 rounded-lg p-1 gap-1" role="tablist">
                {PLANS.map(id => (
                    <button
                        key={id}
                        role="tab"
                        aria-selected={plan === id}
                        onClick={() => onChange({ plan: id, autoSwitched: false })}
                        className={`flex-auto px-2 text-[13px] py-2 rounded-md transition-colors whitespace-nowrap ${plan === id ? 'bg-white text-concrete-900 font-bold shadow-sm' : 'text-zinc-600'}`}
                    >
                        {PLAN_NAME[id]}
                    </button>
                ))}
            </div>

            {snake.autoSwitched && isFull(plan) ? (
                <div className="flex items-center gap-3 rounded-lg border border-urban-green/25 bg-urban-green/10 px-3 py-2.5">
                    <p className="text-[13px] text-concrete-900 flex-1">勾的金額已達全驗價，自動換成{PLAN_NAME[plan]}，多驗不加錢。</p>
                    <button
                        onClick={() => onChange({ plan: 'single', autoSwitched: false })}
                        className="flex items-center gap-1 text-xs text-concrete-900 underline whitespace-nowrap"
                    >
                        <RotateCcw size={12} />
                        改回自選
                    </button>
                </div>
            ) : (
                <p className="text-xs text-zinc-600">{hint}</p>
            )}

            {/* 基因表 */}
            <div className="space-y-4">
                {ALL_GENE_GROUPS.map(group => {
                    const meta = groupMeta(group);
                    return (
                        <div key={group.id}>
                            <div className="flex items-center justify-between gap-2 mb-2">
                                <p>
                                    <span className="text-sm font-bold text-concrete-900">{group.name}</span>
                                    <span className="hidden sm:inline text-xs text-concrete-400 ml-1.5">{group.englishName}</span>
                                </p>
                                {meta && <span className="text-[11px] text-concrete-400 whitespace-nowrap">{meta}</span>}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {group.genes.map(gene => {
                                    const state = chipState(gene);
                                    const only = onlyLab(gene);
                                    const cls = chipClass(state, only);
                                    const content = (
                                        <>
                                            {gene === 'Male/Female' ? 'Male / Female' : gene}
                                            {only && <OnlyTag lab={only} on={state === 'selected'} />}
                                        </>
                                    );
                                    if (isFull(plan) && FULL[plan].has(gene)) {
                                        return (
                                            <span key={gene} className={cls}>
                                                {content}
                                            </span>
                                        );
                                    }
                                    return (
                                        <button key={gene} onClick={() => toggleGene(gene)} aria-pressed={state === 'selected'} className={cls}>
                                            {content}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* 送哪裡 */}
            {lines.length > 0 && (
                <div className={`rounded-lg border px-3 py-2.5 text-[13px] ${split ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-concrete-200 bg-white text-zinc-600'}`}>
                    {split ? (
                        <p className="flex gap-2">
                            <AlertTriangle size={15} className="flex-shrink-0 mt-0.5" />
                            <span>沒有一家能全部驗，要分兩家送。蛇蛻請準備大一點，我們會分成兩份寄。</span>
                        </p>
                    ) : isFull(plan) ? (
                        <p>
                            {`全驗送 ${LAB_NAME[plan]}${lines.length > 1 ? `，加驗的送 ${LAB_NAME[otherLab(plan)]}，蛇蛻請準備大一點` : ''}。`}
                        </p>
                    ) : lines[0].route === 'auto' ? (
                        <p>兩家都能驗：Auto，由本舍送較快的那家。</p>
                    ) : (
                        <p>這隻送 {LAB_NAME[lines[0].route as Lab]}。</p>
                    )}
                </div>
            )}

            {onRemove && (
                <button onClick={onRemove} className="flex items-center gap-1.5 text-xs text-concrete-400 hover:text-red-600">
                    <Trash2 size={13} />
                    刪除這隻
                </button>
            )}
        </div>
    );
};

/* ---------- 送件表 ---------- */

/** 送件表日期：有拿到號就用伺服器的日期（跟編號一致），不然用台北時間的今天 */
const formatDate = (day?: string) => {
    if (day) return `20${day.slice(0, 2)}/${day.slice(2, 4)}/${day.slice(4, 6)}`;
    return new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
};

type Row = { snake: Snake; lines: Line[]; code?: string };

function buildText(name: string, rows: Row[], total: number, discount: number, day?: string): string {
    const out = [`【基因檢測送件】${formatDate(day)}・${rows.length} 隻`, `客人：${name.trim()}`];
    rows.forEach(({ snake, lines, code }) => {
        lines.forEach(l => out.push(`${code ?? PENDING}｜${routeName(l.route)}｜${l.label}｜${twd(l.total)}`));
        const extra = [snake.note.trim() && `備註：${snake.note.trim()}`, snake.known.trim() && `已知：${snake.known.trim()}`].filter(Boolean);
        if (extra.length) out.push(`　${extra.join('｜')}`);
    });
    out.push(`合計 ${twd(total)}${discount > 0 ? `（已含${OPENING_PROMO.name} −${twd(discount)}）` : ''}`);
    if (rows.some(r => r.lines.some(l => l.route === 'auto'))) out.push('Auto＝兩家都能驗，由本舍送較快的');
    if (rows.some(r => !r.code)) out.push(`${PENDING}＝編號暫時取不到，由本舍收到後補上`);
    return out.join('\n');
}

const SummarySheet: React.FC<{ name: string; rows: Row[]; total: number; discount: number; day?: string; onClose: () => void }> = ({
    name,
    day,
    rows,
    total,
    discount,
    onClose,
}) => {
    const [copied, setCopied] = useState(false);
    const text = buildText(name, rows, total, discount, day);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [onClose]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-label="送件表">
            <button className="absolute inset-0 bg-black/40" onClick={onClose} aria-label="關閉" />
            <div className="relative bg-white w-full md:max-w-lg max-h-[90dvh] rounded-t-2xl md:rounded-2xl flex flex-col">
                <div className="flex items-center justify-between px-4 py-3 border-b border-concrete-200">
                    <p className="font-bold text-concrete-900">
                        送件表 <span className="text-xs font-normal text-concrete-400 ml-1">{formatDate(day)}・{name.trim()}</span>
                    </p>
                    <button onClick={onClose} className="p-1 text-concrete-400 hover:text-concrete-900" aria-label="關閉">
                        <X size={20} />
                    </button>
                </div>
                <div className="overflow-y-auto px-4 py-3 space-y-4">
                    <table className="w-full text-[13px]">
                        <thead>
                            <tr className="text-[11px] text-concrete-400 text-left">
                                <th className="font-medium py-1.5 pr-2">編號</th>
                                <th className="font-medium py-1.5 pr-2">實驗室</th>
                                <th className="font-medium py-1.5 pr-2">項目</th>
                                <th className="font-medium py-1.5 text-right">金額</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(({ snake, lines, code }) =>
                                lines.map((l, i) => (
                                    <tr key={`${snake.id}-${i}`} className="border-t border-concrete-200 align-top">
                                        <td className="py-2 pr-2 font-bold tabular-nums whitespace-nowrap">{i === 0 ? (code ?? PENDING) : ''}</td>
                                        <td className="py-2 pr-2">
                                            <RouteBadge route={l.route} />
                                        </td>
                                        <td className="py-2 pr-2 text-concrete-900 leading-snug">
                                            {l.label}
                                            {i === lines.length - 1 && (snake.note.trim() || snake.known.trim()) && (
                                                <span className="block text-[11px] text-concrete-400 mt-0.5">
                                                    {[snake.note.trim(), snake.known.trim() && `已知 ${snake.known.trim()}`].filter(Boolean).join('・')}
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-2 text-right font-bold tabular-nums">{num(l.total)}</td>
                                    </tr>
                                )),
                            )}
                        </tbody>
                    </table>
                    <div className="flex items-baseline justify-between border-t border-concrete-200 pt-3">
                        <span className="text-xs text-zinc-600">合計 {rows.length} 隻</span>
                        <span className="text-2xl font-bold text-urban-green">{twd(total)}</span>
                    </div>
                    <pre className="bg-concrete-900 text-concrete-100 rounded-lg p-3 text-[11px] leading-relaxed whitespace-pre-wrap break-words font-mono">{text}</pre>
                </div>
                <div className="px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    <button
                        onClick={copy}
                        className="w-full flex items-center justify-center gap-2 bg-concrete-900 text-white py-3 rounded-lg text-sm font-medium hover:bg-concrete-800 transition-colors"
                    >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                        {copied ? '已複製，可直接私訊貼上' : '一鍵複製'}
                    </button>
                </div>
            </div>
        </div>
    );
};

/* ---------- 主元件 ---------- */

const GeneticTestCalculator: React.FC = () => {
    const [snakes, setSnakes] = useState<Snake[]>(loadSnakes);
    const [openId, setOpenId] = useState<string | null>(() => snakes[0]?.id ?? null);
    /** 送件表：伺服器日期＋這次拿到的編號（卡片代號 → 編號）；null＝沒開 */
    /** 送件表：按下去那一刻的內容＋伺服器日期＋編號；取號中又改了卡片也不會混進來。null＝沒開 */
    const [sheet, setSheet] = useState<{ day?: string; name: string; rows: Row[]; total: number; discount: number } | null>(null);
    const [name, setName] = useState(loadName);
    const [nameError, setNameError] = useState(false);
    const [busy, setBusy] = useState(false);
    const nameRef = useRef<HTMLInputElement>(null);
    /** 正在取號就不再送第二次（連點兩下） */
    const inFlight = useRef(false);

    useEffect(() => {
        try {
            localStorage.setItem(NAME_KEY, name);
        } catch {
            /* 存不了沒關係 */
        }
    }, [name]);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(snakes));
        } catch {
            /* 存不了就算了，只是重新整理會清空 */
        }
    }, [snakes]);

    /** 改卡片：已經拿過號的卡一改就作廢舊號，下次送件拿新號 */
    const update = (id: string, patch: Partial<Snake>) =>
        setSnakes(list =>
            list.map(s => {
                if (s.id !== id) return s;
                const next = { ...s, ...patch };
                return s.code ? { ...next, code: undefined, codeSig: undefined, rev: (s.rev ?? 0) + 1 } : next;
            }),
        );
    const add = () => {
        const s = newSnake();
        setSnakes([...snakes, s]);
        setOpenId(s.id);
    };
    const remove = (id: string) => {
        const next = snakes.filter(s => s.id !== id);
        setSnakes(next.length ? next : [newSnake()]);
        if (openId === id) setOpenId(null);
    };

    const rows: Row[] = snakes.map(snake => ({ snake, lines: linesFor(snake.plan, snake.genes) }));
    const filled = rows.filter(r => r.lines.length > 0);
    const total = filled.reduce((sum, r) => sum + r.lines.reduce((t, l) => t + l.total, 0), 0);
    const discount = filled.reduce((sum, r) => sum + r.lines.reduce((t, l) => t + l.discount, 0), 0);

    /** 產生送件表：先確認有填名稱，再幫還沒有編號的取號 */
    const generate = async () => {
        if (!name.trim()) {
            setNameError(true);
            nameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            nameRef.current?.focus({ preventScroll: true });
            return;
        }
        if (inFlight.current) return;
        inFlight.current = true;
        setBusy(true);
        try {
            // 每次都把所有卡片送去伺服器：內容沒改、同一天 → 拿回原本的號；改過或隔天 → 新號
            const snapshot = filled;
            const sentName = name;
            const cards = snapshot.map(r => r.snake);
            const fps = await Promise.all(cards.map(c => fingerprint(c, sentName)));
            const got = await fetchCodes(fps);
            const codes = new Map<string, string>();
            if (got) cards.forEach((c, i) => codes.set(c.id, got.ids[i]));
            const sigs = new Map(cards.map(c => [c.id, sigOf(c, sentName)]));
            // 只把號碼存回「取號期間沒被改過」的卡；取不到號就清掉舊號
            setSnakes(list =>
                list.map(s =>
                    sigs.has(s.id) && sigOf(s, sentName) === sigs.get(s.id)
                        ? { ...s, code: codes.get(s.id), codeSig: codes.has(s.id) ? sigs.get(s.id) : undefined }
                        : s,
                ),
            );
            setSheet({
                day: got?.day,
                name: sentName,
                rows: snapshot.map(r => ({ ...r, code: codes.get(r.snake.id) })),
                total,
                discount,
            });
        } finally {
            inFlight.current = false;
            setBusy(false);
        }
    };

    return (
        <div>
            {OPENING_PROMO.active && (
                <div className="mb-4 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                    <BadgePercent size={18} className="text-amber-800 flex-shrink-0" />
                    <p className="text-sm text-amber-900">
                        <span className="font-bold">{OPENING_PROMO.name}</span>：每個檢測項目折 {twd(OPENING_PROMO.perItem)}，下方已是優惠價。
                    </p>
                </div>
            )}

            <div className="mb-4">
                <label htmlFor="gene-test-name" className="block text-sm font-bold text-concrete-900 mb-1.5">
                    你的名稱 <span className="text-red-600 font-normal text-xs">必填</span>
                </label>
                <input
                    id="gene-test-name"
                    ref={nameRef}
                    className={`${inputClass} ${nameError && !name.trim() ? 'border-red-400 focus:border-red-500' : ''}`}
                    value={name}
                    maxLength={NAME_MAX}
                    autoComplete="nickname"
                    onChange={e => {
                        setName(e.target.value);
                        if (e.target.value.trim()) setNameError(false);
                    }}
                    placeholder="IG、FB 或 LINE 的帳號名稱"
                    aria-invalid={nameError && !name.trim()}
                    aria-describedby="gene-test-name-hint"
                />
                <p id="gene-test-name-hint" className={`text-xs mt-1.5 ${nameError && !name.trim() ? 'text-red-600' : 'text-zinc-600'}`}>
                    {nameError && !name.trim() ? '請先填名稱，我們才知道是誰送的。' : '填你私訊我們用的帳號名稱，我們才找得到你。'}
                </p>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-600 mb-3">
                <span className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded border-2 border-blue-600 bg-white" />
                    只有 RGI
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded border-2 border-dashed border-violet-600 bg-white" />
                    只有 Phenome
                </span>
                <span className="flex items-center gap-1.5">
                    <RouteBadge route="auto" />
                    兩家都能驗
                </span>
            </div>

            <div className="space-y-2.5">
                {rows.map(({ snake, lines }, index) => {
                    const open = openId === snake.id;
                    const sum = lines.reduce((t, l) => t + l.total, 0);
                    const summary = snake.plan === 'single' ? snake.genes.join('、') : lines.map(l => l.label).join('＋');
                    return (
                        <div
                            key={snake.id}
                            className={`rounded-xl border bg-white overflow-hidden ${open ? 'border-urban-green ring-1 ring-urban-green' : 'border-concrete-200'}`}
                        >
                            <button
                                onClick={() => setOpenId(open ? null : snake.id)}
                                aria-expanded={open}
                                className="w-full flex items-center gap-2 px-3 py-2.5 md:px-4 text-left"
                            >
                                <span className="flex-1 min-w-0">
                                    <span className="block font-bold tabular-nums text-concrete-900 text-[15px] leading-tight">{(validCode(snake, name)?.startsWith(`${taipeiToday()}-`) && snake.code) || `第 ${index + 1} 隻`}</span>
                                    <span className="block text-xs text-zinc-600 truncate mt-0.5">
                                        {summary || <span className="text-concrete-400">尚未選擇</span>}
                                        {snake.note.trim() && <span className="text-concrete-400">・{snake.note.trim()}</span>}
                                    </span>
                                </span>
                                {lines.map((l, i) => (
                                    <RouteBadge key={i} route={l.route} short={lines.length > 1} />
                                ))}
                                {sum > 0 && <span className="font-bold text-urban-green text-sm tabular-nums">{twd(sum).replace('NT', '')}</span>}
                                <ChevronDown size={16} className={`text-concrete-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                            </button>
                            {!open && lines.length > 1 && (
                                <p className="flex items-center gap-1.5 border-t border-concrete-200 px-3 py-2 text-[11px] text-amber-800 bg-amber-50/60">
                                    <AlertTriangle size={12} />
                                    要分兩家送，蛇蛻請準備大一點
                                </p>
                            )}
                            {open && (
                                <SnakeEditor
                                    snake={snake}
                                    lines={lines}
                                    onChange={patch => update(snake.id, patch)}
                                    onRemove={snakes.length > 1 || lines.length > 0 ? () => remove(snake.id) : undefined}
                                />
                            )}
                        </div>
                    );
                })}

                <button
                    onClick={add}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-concrete-200 py-3 text-sm text-zinc-600 hover:border-urban-green hover:text-urban-green transition-colors"
                >
                    <Plus size={16} />
                    新增一隻
                </button>
            </div>

            {/* 合計（滑動時固定在畫面下方） */}
            <div className="sticky bottom-0 z-10 -mx-6 md:mx-0 mt-4 border-t border-concrete-200 bg-white/95 backdrop-blur px-6 md:px-0 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="flex items-center gap-3">
                    <div className="flex-1">
                        <p className="text-xs text-zinc-600">共 {filled.length} 隻</p>
                        <p className="text-xl font-bold text-urban-green tabular-nums">{twd(total)}</p>
                    </div>
                    <button
                        onClick={generate}
                        disabled={filled.length === 0 || busy}
                        className="flex items-center gap-2 bg-concrete-900 text-white px-5 py-3 rounded-lg text-sm font-medium hover:bg-concrete-800 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                        {busy ? <Loader2 size={16} className="animate-spin" /> : <Table2 size={16} />}
                        {busy ? '取號中' : '產生送件表'}
                    </button>
                </div>
            </div>

            {sheet && (
                <SummarySheet
                    name={sheet.name}
                    rows={sheet.rows}
                    total={sheet.total}
                    discount={sheet.discount}
                    day={sheet.day}
                    onClose={() => setSheet(null)}
                />
            )}
        </div>
    );
};

export default GeneticTestCalculator;
