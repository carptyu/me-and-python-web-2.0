/**
 * 代送基因檢測：美國 RGI（Rare Genetics Inc.）與 Phenome 兩家實驗室的方案內容與可測基因清單。
 * 基因一律用英文原名顯示，不做中文翻譯；名稱以 RGI 的寫法為準，Phenome 的寫法對照見 PHENOME_NAME_ALIAS。
 *
 * 兩家用同一套台幣價格（2026-12-04 決定）：客人送哪家都付一樣的錢。
 * 兩家都能驗的組合顯示「Auto」，由本舍決定送處理較快的那家。
 *
 * RGI：2026-12-07 依使用者提供的 RGI 下單畫面截圖更新（Cltch 公開說明頁較舊，以下單畫面為準）。
 *   A／B 分型（例如 Yellow Belly A／B）合併成一項顯示，畫面上劃掉的項目不列入。
 *   RGI 全驗＝RGI 全部項目＋性別。
 * Phenome：2026-12-04 對照 https://phenome.com/product/ball-python/ 的 reptile_genetic_assay 設定核對：
 *   46 個基因＋性別（Phenome Full Panel）。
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
  /** 全驗（RGI 或 Phenome 全套），固定價 */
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

/** 兩家合起來全部可測的項目，，依等位基因群分組。其他清單都以這裡的名稱為準。 */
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
    genes: ['Mojave', 'Special', 'Special (Noco)', 'Bamboo', 'Phantom/Mystic', 'Lesser', 'Butter', 'Russo', 'Honey'],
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
      'Pinstripe', 'Banana', 'Stranger', 'NR Mandarin',
    ],
  },
  {
    id: 'recessive',
    name: '隱性基因',
    englishName: 'Recessive Genes',
    genes: [
      'Albino', 'Candy/Toffee', 'Lavender Albino', 'Ultramel', 'Clown', 'Cryptic', 'Piebald', 'Desert Ghost',
      'Genetic Stripe', 'Hypo', 'Sunset', 'TCR Sunset', 'Axanthic - VPI', 'Axanthic - TSK/Black', 'Axanthic - GCR/MJ',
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

/** RGI 能驗的全部項目（含性別），也就是 RGI 全驗的內容 */
export const RGI_TESTS: string[] = [
  'Het Red Axanthic', 'Acid', 'Albino', 'Asphalt', 'Axanthic - GCR/MJ', 'Axanthic - TSK/Black', 'Axanthic - VPI',
  'Bamboo', 'Banana', 'Barnhart Black Pastel', 'Blackhead', 'Black Pastel', 'Bongo', 'Butter', 'Candy/Toffee',
  'Champagne', 'Chocolate', 'Cinnamon', 'Clown', 'Cryptic', 'Cypress', 'Dark Matter', 'Desert Ghost', 'Disco',
  'Enchi', 'Fire', 'Genetic Stripe', 'GHI', 'Gravel', 'Hidden Gene Woma', 'Honey', 'Huffman',
  'Hurricane/Trick/Blitz', 'Hypo', 'Lace', 'Lavender Albino', 'Leopard', 'Lesser', 'Mojave', 'Monarch', 'Monsoon',
  'Orange Dream', 'Pastel', 'Phantom/Mystic', 'Piebald', 'Pinstripe', 'Puzzle', 'Rainbow', 'Red Stripe', 'Russo',
  'Spark', 'Special', 'Special (Noco)', 'Specter', 'Spider', 'Spotnose', 'Sunset', 'TCR Sunset', 'Ultramel',
  'Vanilla', 'Woma', 'Wookie', 'Yellowbelly', 'Zebra', 'Male/Female',
];

/** Phenome 能驗的全部項目（46 個基因＋性別），也就是 Phenome 全驗的內容 */
export const PHENOME_TESTS: string[] = [
  'Stranger', 'Male/Female', 'Albino', 'Asphalt', 'Bamboo', 'Bongo', 'Candy/Toffee', 'Champagne', 'Chocolate',
  'Clown', 'Cryptic', 'Cypress', 'Desert Ghost', 'Disco', 'Enchi', 'Fire', 'Genetic Stripe', 'GHI', 'Gravel',
  'Hurricane/Trick/Blitz', 'Het Red Axanthic', 'Hypo', 'Lace', 'Lavender Albino', 'Lesser', 'Mojave', 'Monarch',
  'Monsoon', 'NR Mandarin', 'Phantom/Mystic', 'Piebald', 'Puzzle', 'Rainbow', 'Russo', 'Spark', 'Special',
  'Specter', 'Spider', 'Spotnose', 'Sunset', 'Axanthic - TSK/Black', 'Ultramel', 'Vanilla', 'Axanthic - VPI',
  'Wookie', 'Yellowbelly', 'Zebra',
];

const RGI_SET = new Set(RGI_TESTS);
const PHENOME_SET = new Set(PHENOME_TESTS);

/** 這個項目哪幾家能驗 */
export function labsFor(gene: string): Lab[] {
  return (['rgi', 'phenome'] as const).filter(l => (l === 'rgi' ? RGI_SET : PHENOME_SET).has(gene));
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
