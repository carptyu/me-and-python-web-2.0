/**
 * 代送基因檢測：美國 RGI（Rare Genetics Inc.）與 Phenome 兩家實驗室的方案內容與可測基因清單。
 * 基因一律用英文原名顯示，不做中文翻譯；名稱以 RGI 的寫法為準，Phenome 的寫法對照見 PHENOME_NAME_ALIAS。
 *
 * 兩家用同一套台幣價格（2026-12-04 決定）：客人送哪家都付一樣的錢。
 * 兩家都能驗的組合顯示「Auto」，由本舍決定送處理較快的那家。
 *
 * RGI：2026-12-05 對照 https://cltch.io/help/genetic-testing/ 核對（RGI 現在透過 Cltch 接單）。
 *   59 項檢測（Butter / Lesser 算一項）＋性別。美金價：性別 US$25、單一基因 US$34、2 項 US$48、3 項 US$64、4 項以上 US$80（第 5 項起每項 +US$13）。
 *   頁面上已經沒有 50 Morph Panel、迷你套組、隱性套組；Honey、Furrow、Banana、TCR Sunset 也不在清單上，已移除。
 *   Butter 與 Lesser 在 RGI 是同一個檢測（Butter / Lesser）。
 * Phenome：2026-12-04 對照 https://phenome.com/product/ball-python/ 的 reptile_genetic_assay 設定核對：
 *   46 個基因＋性別（Full Panel US$125，選 19 項以上自動用全套價）、1–10 項 US$35–85。
 *   本站的「全驗」就是 Phenome Full Panel。2026-09 曾經下架，當時的舊資料在 archive/phenome-2026-09/。
 */

export type Lab = 'rgi' | 'phenome';

export const LAB_NAME: Record<Lab, string> = { rgi: 'RGI', phenome: 'Phenome' };

export type GeneGroup = {
  id: string;
  name: string;
  englishName: string;
  /** 基因英文名，同時當作唯一 id */
  genes: string[];
};

/** 台幣報價（兩家同價） */
export const GENETIC_TEST_PRICING = {
  /** 自選基因：第一個基因 */
  singleFirst: 1500,
  /** 自選基因：同一片蛇蛻加測，每個 */
  singleAdditional: 600,
  /** 全驗（Phenome Full Panel），固定價 */
  multiPanel: 4500,
} as const;

/** 自選 n 個基因的價格 */
export function singleTestPrice(count: number): number {
  if (count <= 0) return 0;
  return GENETIC_TEST_PRICING.singleFirst + GENETIC_TEST_PRICING.singleAdditional * (count - 1);
}

/**
 * 開幕優惠：每個計費單位折 NT$100。
 * 自選基因＝每個基因各折；全驗＝折一次。
 * 活動結束時把 active 改成 false，價格與標示會自動回到原價。
 */
export const OPENING_PROMO = {
  active: true,
  name: '開幕優惠',
  perItem: 100,
} as const;

/** units 個計費單位可折的金額 */
export function promoDiscount(units: number): number {
  return OPENING_PROMO.active && units > 0 ? OPENING_PROMO.perItem * units : 0;
}

/** 兩家合起來全部可測的項目（63 個基因＋性別），依等位基因群分組。其他清單都以這裡的名稱為準。 */
export const ALL_GENE_GROUPS: GeneGroup[] = [
  {
    id: 'super-stripe',
    name: '超級直線群',
    englishName: 'Yellow Belly Complex',
    genes: ['Yellowbelly', 'Asphalt', 'Gravel', 'Spark', 'Specter'],
  },
  {
    id: 'ball8',
    name: 'Ball 8 群',
    englishName: 'Ball 8 Allele Group',
    genes: ['Black Pastel', 'Barnhart Black Pastel', 'Cinnamon', 'Enchi', 'Huffman', 'Het Red Axanthic'],
  },
  {
    id: 'bel',
    name: '藍眼白化群',
    englishName: 'Blue Eyed Lucy Complex',
    genes: ['Mojave', 'Special', 'Special (Noco)', 'Bamboo', 'Phantom/Mystic', 'Lesser', 'Butter', 'Russo'],
  },
  {
    id: 'blel',
    name: '黑眼白化群',
    englishName: 'Black-Eyed Lucy Allele Group',
    genes: ['Fire', 'Disco', 'Vanilla'],
  },
  {
    id: 'spider',
    name: '蜘蛛群',
    englishName: 'Spider Complex',
    genes: ['Blackhead', 'Bongo', 'Champagne', 'Chocolate', 'Cypress', 'Hidden Gene Woma', 'Spider', 'Spotnose', 'Woma', 'Wookie'],
  },
  {
    id: 'dominant',
    name: '其他顯性基因',
    englishName: 'Other Dominant Genes',
    genes: [
      'Acid', 'Red Stripe', 'Leopard', 'Orange Dream', 'Hurricane/Trick/Blitz', 'Pastel', 'GHI', 'Lace',
      'Pinstripe', 'Stranger', 'NR Mandarin',
    ],
  },
  {
    id: 'recessive',
    name: '隱性基因',
    englishName: 'Recessive Genes',
    genes: [
      'Albino', 'Candy/Toffee', 'Lavender Albino', 'Ultramel', 'Clown', 'Cryptic', 'Piebald', 'Desert Ghost',
      'Genetic Stripe', 'Hypo', 'Sunset', 'Axanthic - VPI', 'Axanthic - TSK/Black', 'Axanthic - GCR/MJ',
      'Puzzle', 'Monsoon', 'Dark Matter', 'Monarch', 'Zebra', 'Rainbow',
    ],
  },
  {
    id: 'sex',
    name: '性別鑑定',
    englishName: 'Sex',
    genes: ['Male/Female'],
  },
];

/* ---------- 兩家實驗室的涵蓋範圍 ---------- */

/** 只有 RGI 能驗（17 個） */
export const RGI_ONLY: string[] = [
  'Black Pastel', 'Barnhart Black Pastel', 'Cinnamon', 'Huffman', 'Special (Noco)', 'Butter', 'Blackhead',
  'Hidden Gene Woma', 'Woma', 'Acid', 'Red Stripe', 'Leopard', 'Orange Dream', 'Pastel', 'Pinstripe',
  'Axanthic - GCR/MJ', 'Dark Matter',
];

/** 只有 Phenome 能驗（3 個） */
export const PHENOME_ONLY: string[] = ['Stranger', 'NR Mandarin', 'Monsoon'];

const RGI_ONLY_SET = new Set(RGI_ONLY);
const PHENOME_ONLY_SET = new Set(PHENOME_ONLY);

/** 這個項目哪幾家能驗 */
export function labsFor(gene: string): Lab[] {
  if (RGI_ONLY_SET.has(gene)) return ['rgi'];
  if (PHENOME_ONLY_SET.has(gene)) return ['phenome'];
  return ['rgi', 'phenome'];
}

/** Phenome 官網寫法不同的項目（本站名稱 → Phenome 名稱），向 Phenome 下單時對照用 */
export const PHENOME_NAME_ALIAS: Record<string, string> = {
  'Yellowbelly': 'Yellow Belly',
  'Het Red Axanthic': 'HRA',
  'Special': 'Special(Baker Line)',
  'Phantom/Mystic': 'Phantom',
  'Hurricane/Trick/Blitz': 'Hurricane/Blitz/Trick',
  'Candy/Toffee': 'Candy',
  'Axanthic - VPI': 'VPI Axanthic',
  'Axanthic - TSK/Black': 'TSK Axanthic',
};

/** 全驗＝Phenome Full Panel：Phenome 能驗的全部項目（46 個基因＋性別） */
export const PHENOME_FULL_PANEL_COVERAGE: string[] = ALL_GENE_GROUPS
  .flatMap(g => g.genes)
  .filter(g => !RGI_ONLY_SET.has(g));
