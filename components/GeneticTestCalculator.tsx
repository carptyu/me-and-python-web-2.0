import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BadgePercent, Check, ChevronDown, Copy, Plus, Table2, Trash2, X } from 'lucide-react';
import {
    ALL_GENE_GROUPS,
    MULTI_PANEL_COVERAGE,
    RECESSIVE_PANEL_COVERAGE,
    MINI_PANEL_GROUPS,
    PHENOME_FULL_PANEL_COVERAGE,
    PHENOME_RECESSIVE_COVERAGE,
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

type PlanId = 'single' | 'multi' | 'recessive' | 'mini';
/** 兩家都能驗＝auto，由本舍送較快的那家 */
type Route = Lab | 'auto';

type Snake = {
    id: string;
    note: string;
    known: string;
    plan: PlanId;
    genes: string[];
    miniGroups: string[];
    /** 全驗、隱性全套要用哪一家的套組（兩家內容不同） */
    panelLab: Lab;
};

type Quote = { original: number; discount: number; total: number };
type Line = Quote & { route: Route; label: string };

const twd = (n: number) => `NT$${Math.round(n).toLocaleString('en-US')}`;
const num = (n: number) => Math.round(n).toLocaleString('en-US');

const PLAN_NAME: Record<PlanId, string> = { single: '自選', multi: '全驗', recessive: '隱性全套', mini: '迷你套組' };

const COVERAGE: Record<'multi' | 'recessive', Record<Lab, Set<string>>> = {
    multi: { rgi: new Set(MULTI_PANEL_COVERAGE), phenome: new Set(PHENOME_FULL_PANEL_COVERAGE) },
    recessive: { rgi: new Set(RECESSIVE_PANEL_COVERAGE), phenome: new Set(PHENOME_RECESSIVE_COVERAGE) },
};
const PANEL_PRICE: Record<'multi' | 'recessive', number> = { multi: P.multiPanel, recessive: P.recessivePanel };

/** 套組名稱，例如「全驗 50 項」「全驗 46 項＋性別」 */
const panelLabel = (plan: 'multi' | 'recessive', lab: Lab) => {
    const cov = COVERAGE[plan][lab];
    const sex = cov.has('Male/Female');
    return `${PLAN_NAME[plan]} ${cov.size - (sex ? 1 : 0)} 項${sex ? '＋性別' : ''}`;
};

const MINI_BY_GROUP = new Map(MINI_PANEL_GROUPS.map(m => [m.groupId, new Set(m.genes)]));
const MINI_GROUP_OF = new Map<string, string>();
MINI_PANEL_GROUPS.forEach(m => m.genes.forEach(g => MINI_GROUP_OF.set(g, m.groupId)));
const GROUP_NAME = new Map(ALL_GENE_GROUPS.map(g => [g.id, g.name]));

/* ---------- 價格 ---------- */

const singleQuote = (n: number): Quote => {
    const original = singleTestPrice(n);
    return { original, discount: promoDiscount(n), total: original - promoDiscount(n) };
};
const panelQuote = (price: number): Quote => ({ original: price, discount: promoDiscount(1), total: price - promoDiscount(1) });
const miniQuote = (k: number): Quote => {
    const original = P.miniPanelPerGroup * k;
    return { original, discount: promoDiscount(k), total: original - promoDiscount(k) };
};

/**
 * 一隻要送哪裡、各多少錢。
 * 自選：兩家都能驗＝Auto；只有一家能全包＝送那家；都包不了＝拆兩家，兩家都能驗的跟 RGI 那份一起送。
 */
function linesFor(s: Snake): Line[] {
    if (s.plan === 'single') {
        if (s.genes.length === 0) return [];
        const rgiOnly = s.genes.filter(g => !labsFor(g).includes('phenome'));
        const phOnly = s.genes.filter(g => !labsFor(g).includes('rgi'));
        const line = (route: Route, genes: string[]): Line => ({ route, label: genes.join('、'), ...singleQuote(genes.length) });
        if (rgiOnly.length === 0 && phOnly.length === 0) return [line('auto', s.genes)];
        if (phOnly.length === 0) return [line('rgi', s.genes)];
        if (rgiOnly.length === 0) return [line('phenome', s.genes)];
        return [line('rgi', s.genes.filter(g => !phOnly.includes(g))), line('phenome', phOnly)];
    }
    if (s.plan === 'mini') {
        if (s.miniGroups.length === 0) return [];
        const names = s.miniGroups.map(id => GROUP_NAME.get(id)).join('、');
        return [{ route: 'rgi', label: `迷你套組：${names}`, ...miniQuote(s.miniGroups.length) }];
    }
    return [{ route: s.panelLab, label: panelLabel(s.plan, s.panelLab), ...panelQuote(PANEL_PRICE[s.plan]) }];
}

type Suggestion = { plan: Exclude<PlanId, 'single'>; lab: Lab; groups: string[]; price: number; label: string };

/** 自選的基因能被哪個套組完整涵蓋、而且最便宜；沒有就回 null */
function cheapestPanelFor(genes: string[]): Suggestion | null {
    if (genes.length === 0) return null;
    const options: Suggestion[] = [];
    (['recessive', 'multi'] as const).forEach(plan =>
        (['rgi', 'phenome'] as const).forEach(lab => {
            if (genes.every(g => COVERAGE[plan][lab].has(g))) {
                options.push({ plan, lab, groups: [], price: panelQuote(PANEL_PRICE[plan]).total, label: panelLabel(plan, lab) });
            }
        }),
    );
    const miniGroups = genes.map(g => MINI_GROUP_OF.get(g));
    if (miniGroups.every((g): g is string => !!g)) {
        const groups = Array.from(new Set(miniGroups));
        options.push({ plan: 'mini', lab: 'rgi', groups, price: miniQuote(groups.length).total, label: `迷你套組 ${groups.length} 群` });
    }
    if (options.length === 0) return null;
    return options.reduce((best, o) => (o.price < best.price ? o : best));
}

/* ---------- 編號：YYMMDD-NN ---------- */

const todayPrefix = () => {
    const d = new Date();
    return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
};

/** 今天的下一個編號：今天已有的最大序號 + 1 */
function nextId(snakes: Snake[]): string {
    const prefix = todayPrefix();
    const max = snakes
        .filter(s => s.id.startsWith(`${prefix}-`))
        .reduce((m, s) => Math.max(m, Number(s.id.slice(prefix.length + 1)) || 0), 0);
    return `${prefix}-${String(max + 1).padStart(2, '0')}`;
}

const newSnake = (snakes: Snake[]): Snake => ({
    id: nextId(snakes),
    note: '',
    known: '',
    plan: 'single',
    genes: [],
    miniGroups: [],
    panelLab: 'rgi',
});

/* ---------- 暫存在這台裝置，重新整理不會不見 ---------- */

const STORAGE_KEY = 'genetic-test-snakes-v1';

function loadSnakes(): Snake[] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(s => typeof s?.id === 'string')) return parsed;
    } catch {
        /* 讀不到就從頭開始 */
    }
    return [newSnake([])];
}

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
    const { plan, genes, miniGroups, panelLab } = snake;

    const toggleGene = (g: string) => onChange({ genes: genes.includes(g) ? genes.filter(x => x !== g) : [...genes, g] });
    const toggleMini = (id: string) =>
        onChange({ miniGroups: miniGroups.includes(id) ? miniGroups.filter(x => x !== id) : [...miniGroups, id] });

    const suggestion = useMemo(() => (plan === 'single' ? cheapestPanelFor(genes) : null), [plan, genes]);
    const showSuggestion = suggestion && singleQuote(genes.length).total >= suggestion.price;

    const chipState = (g: string, groupId: string): ChipState => {
        if (plan === 'single') return genes.includes(g) ? 'selected' : 'available';
        if (plan === 'mini') {
            const cov = MINI_BY_GROUP.get(groupId);
            if (!cov || !cov.has(g)) return 'excluded';
            return miniGroups.includes(groupId) ? 'selected' : 'available';
        }
        return COVERAGE[plan][panelLab].has(g) ? 'selected' : 'excluded';
    };

    const groupMeta = (group: GeneGroup) => {
        if (plan === 'single') {
            const k = group.genes.filter(g => genes.includes(g)).length;
            return k > 0 ? `已選 ${k}` : '';
        }
        if (plan === 'mini') return MINI_BY_GROUP.has(group.id) ? `整群 ${twd(miniQuote(1).total)}` : '';
        const cov = COVERAGE[plan][panelLab];
        const k = group.genes.filter(g => cov.has(g)).length;
        return k === 0 ? '不在方案內' : `驗 ${k}／${group.genes.length}`;
    };

    const hint =
        plan === 'single'
            ? `${twd(singleQuote(1).total)} 起，第 2 個起每個 +${twd(P.singleAdditional - promoDiscount(1))}`
            : plan === 'mini'
                ? `只有 RGI・每群 ${twd(miniQuote(1).total)}・點群名整群選`
                : `固定價 ${twd(panelQuote(PANEL_PRICE[plan]).total)}・灰色劃掉的不在方案內`;

    const split = lines.length > 1;

    return (
        <div className="border-t border-concrete-200 bg-concrete-50 px-3 py-4 md:px-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                    className={inputClass}
                    value={snake.note}
                    onChange={e => onChange({ note: e.target.value })}
                    placeholder="備註名（選填）"
                    aria-label="備註名"
                />
                <input
                    className={inputClass}
                    value={snake.known}
                    onChange={e => onChange({ known: e.target.value })}
                    placeholder="已知基因（選填）"
                    aria-label="已知基因"
                />
            </div>

            {/* 方案 */}
            <div className="flex bg-concrete-200/60 rounded-lg p-1 gap-1" role="tablist">
                {(Object.keys(PLAN_NAME) as PlanId[]).map(id => (
                    <button
                        key={id}
                        role="tab"
                        aria-selected={plan === id}
                        onClick={() => onChange({ plan: id })}
                        className={`flex-1 text-[13px] py-2 rounded-md transition-colors ${plan === id ? 'bg-white text-concrete-900 font-bold shadow-sm' : 'text-zinc-600'
                            }`}
                    >
                        {id === 'recessive' ? '隱性' : id === 'mini' ? '迷你' : PLAN_NAME[id]}
                    </button>
                ))}
            </div>

            {(plan === 'multi' || plan === 'recessive') && (
                <div className="grid grid-cols-2 gap-2">
                    {(['rgi', 'phenome'] as const).map(lab => (
                        <button
                            key={lab}
                            onClick={() => onChange({ panelLab: lab })}
                            aria-pressed={panelLab === lab}
                            className={`text-left rounded-lg border px-3 py-2 transition-colors ${panelLab === lab ? 'border-urban-green bg-white ring-1 ring-urban-green' : 'border-concrete-200 bg-white'
                                }`}
                        >
                            <span className={`block text-xs font-bold ${lab === 'rgi' ? 'text-blue-700' : 'text-violet-700'}`}>{LAB_NAME[lab]}</span>
                            <span className="block text-[13px] text-concrete-900">{panelLabel(plan, lab).replace(`${PLAN_NAME[plan]} `, '')}</span>
                        </button>
                    ))}
                </div>
            )}

            <p className="text-xs text-zinc-600">{hint}</p>

            {showSuggestion && suggestion && (
                <div className="flex items-center gap-3 rounded-lg border border-urban-green/25 bg-urban-green/10 px-3 py-2.5">
                    <p className="text-[13px] text-concrete-900 flex-1">
                        改用{suggestion.label}（{LAB_NAME[suggestion.lab]}）只要 {twd(suggestion.price)}
                    </p>
                    <button
                        onClick={() =>
                            onChange({ plan: suggestion.plan, panelLab: suggestion.lab, ...(suggestion.plan === 'mini' ? { miniGroups: suggestion.groups } : {}) })
                        }
                        className="text-xs font-bold text-urban-green underline whitespace-nowrap"
                    >
                        切換
                    </button>
                </div>
            )}

            {/* 基因表 */}
            <div className="space-y-4">
                {ALL_GENE_GROUPS.map(group => {
                    const miniAvailable = plan === 'mini' && MINI_BY_GROUP.has(group.id);
                    const miniOn = miniGroups.includes(group.id);
                    const meta = groupMeta(group);
                    const title = (
                        <>
                            <span className="text-sm font-bold text-concrete-900">{group.name}</span>
                            <span className="hidden sm:inline text-xs text-concrete-400 ml-1.5">{group.englishName}</span>
                        </>
                    );
                    return (
                        <div key={group.id}>
                            <div className="flex items-center justify-between gap-2 mb-2">
                                {miniAvailable ? (
                                    <button onClick={() => toggleMini(group.id)} aria-pressed={miniOn} className="flex items-center gap-2 text-left">
                                        <span
                                            className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${miniOn ? 'bg-urban-green border-urban-green text-white' : 'bg-white border-concrete-300'
                                                }`}
                                        >
                                            {miniOn && <Check size={11} strokeWidth={3} />}
                                        </span>
                                        <span>{title}</span>
                                    </button>
                                ) : (
                                    <p>{title}</p>
                                )}
                                {meta && <span className="text-[11px] text-concrete-400 whitespace-nowrap">{meta}</span>}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {group.genes.map(gene => {
                                    const state = chipState(gene, group.id);
                                    const only = onlyLab(gene);
                                    const content = (
                                        <>
                                            {gene === 'Male/Female' ? 'Male / Female' : gene}
                                            {only && <OnlyTag lab={only} on={state === 'selected'} />}
                                        </>
                                    );
                                    const cls = chipClass(state, only);
                                    if (plan === 'single') {
                                        return (
                                            <button key={gene} onClick={() => toggleGene(gene)} aria-pressed={state === 'selected'} className={cls}>
                                                {content}
                                            </button>
                                        );
                                    }
                                    if (plan === 'mini' && state !== 'excluded') {
                                        return (
                                            <button key={gene} onClick={() => toggleMini(group.id)} aria-pressed={state === 'selected'} className={cls}>
                                                {content}
                                            </button>
                                        );
                                    }
                                    return (
                                        <span key={gene} className={cls}>
                                            {content}
                                        </span>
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

const formatDate = () => {
    const d = new Date();
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
};

type Row = { snake: Snake; lines: Line[] };

function buildText(rows: Row[], total: number, discount: number): string {
    const out = [`【基因檢測送件】${formatDate()}・${rows.length} 隻`];
    rows.forEach(({ snake, lines }) => {
        lines.forEach(l => out.push(`${snake.id}｜${routeName(l.route)}｜${l.label}｜${twd(l.total)}`));
        const extra = [snake.note.trim() && `備註：${snake.note.trim()}`, snake.known.trim() && `已知：${snake.known.trim()}`].filter(Boolean);
        if (extra.length) out.push(`　${extra.join('｜')}`);
    });
    out.push(`合計 ${twd(total)}${discount > 0 ? `（已含${OPENING_PROMO.name} −${twd(discount)}）` : ''}`);
    if (rows.some(r => r.lines.some(l => l.route === 'auto'))) out.push('Auto＝兩家都能驗，由本舍送較快的');
    return out.join('\n');
}

const SummarySheet: React.FC<{ rows: Row[]; total: number; discount: number; onClose: () => void }> = ({ rows, total, discount, onClose }) => {
    const [copied, setCopied] = useState(false);
    const text = buildText(rows, total, discount);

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
                        送件表 <span className="text-xs font-normal text-concrete-400 ml-1">{formatDate()}</span>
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
                            {rows.map(({ snake, lines }) =>
                                lines.map((l, i) => (
                                    <tr key={`${snake.id}-${i}`} className="border-t border-concrete-200 align-top">
                                        <td className="py-2 pr-2 font-bold tabular-nums whitespace-nowrap">{i === 0 ? snake.id : ''}</td>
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
    const [sheet, setSheet] = useState(false);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(snakes));
        } catch {
            /* 存不了就算了，只是重新整理會清空 */
        }
    }, [snakes]);

    const update = (id: string, patch: Partial<Snake>) => setSnakes(list => list.map(s => (s.id === id ? { ...s, ...patch } : s)));
    const add = () => {
        const s = newSnake(snakes);
        setSnakes([...snakes, s]);
        setOpenId(s.id);
    };
    const remove = (id: string) => {
        const next = snakes.filter(s => s.id !== id);
        setSnakes(next.length ? next : [newSnake([])]);
        if (openId === id) setOpenId(null);
    };

    const rows: Row[] = snakes.map(snake => ({ snake, lines: linesFor(snake) }));
    const filled = rows.filter(r => r.lines.length > 0);
    const total = filled.reduce((sum, r) => sum + r.lines.reduce((t, l) => t + l.total, 0), 0);
    const discount = filled.reduce((sum, r) => sum + r.lines.reduce((t, l) => t + l.discount, 0), 0);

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
                {rows.map(({ snake, lines }) => {
                    const open = openId === snake.id;
                    const sum = lines.reduce((t, l) => t + l.total, 0);
                    const summary =
                        snake.plan === 'single' ? snake.genes.join('、') : lines[0]?.label ?? '';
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
                                    <span className="block font-bold tabular-nums text-concrete-900 text-[15px] leading-tight">{snake.id}</span>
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
                        onClick={() => setSheet(true)}
                        disabled={filled.length === 0}
                        className="flex items-center gap-2 bg-concrete-900 text-white px-5 py-3 rounded-lg text-sm font-medium hover:bg-concrete-800 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                        <Table2 size={16} />
                        產生送件表
                    </button>
                </div>
            </div>

            {sheet && <SummarySheet rows={filled} total={total} discount={discount} onClose={() => setSheet(false)} />}
        </div>
    );
};

export default GeneticTestCalculator;
