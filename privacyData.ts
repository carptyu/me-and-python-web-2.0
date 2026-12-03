// 迷蟒 Me&Python 隱私權政策（/privacy 頁面內容）。
// 依台灣個人資料保護法與歐盟 GDPR 的告知事項撰寫。網站加了新的第三方服務（統計、廣告、嵌入內容）
// 或交易流程收集的資料有變動時，這裡要跟著改，並更新 PRIVACY_VERSION。

import type { TermsSection } from './importTermsData';

export const PRIVACY_VERSION = '2026-12-03';

export const PRIVACY_INTRO =
    '迷蟒 Me&Python（以下稱「我們」）重視你的隱私。本政策說明你瀏覽本網站，以及透過 Instagram、Facebook、LINE 向我們詢問或下單時，我們會收集哪些個人資料、如何使用、保存多久，以及你可以行使的權利。';

export const PRIVACY_SECTIONS: TermsSection[] = [
    {
        id: 'browsing',
        no: '一',
        title: '瀏覽網站時',
        intro: '本網站沒有會員、登入或填寫個資的表單，瀏覽時不需要提供任何個人資料。',
        items: [
            { lead: '不使用 Cookie', text: '本網站不設置任何 Cookie，也沒有使用 Google Analytics、Meta Pixel 或其他廣告追蹤工具，因此不會跨網站追蹤你。' },
            { lead: '匿名流量統計', text: '我們使用 Vercel Web Analytics 與 Speed Insights 了解網站使用情形與載入速度。收集的內容為瀏覽的頁面、來源網址、國家地區、裝置與瀏覽器類型等彙總數據；不使用 Cookie，不會保存你的 IP 位址，也無法用來辨識你是誰。' },
            { lead: '主機紀錄', text: '網站由 Vercel 代管。和所有網站一樣，伺服器在傳送網頁時會短暫處理你的 IP 位址等連線資訊，僅用於傳送網頁、維護安全與排除故障。' },
            { lead: '字型與圖片', text: '網站使用的字型與圖片都由本站自己的伺服器提供，不會因此把你的連線資訊傳給 Google 或其他第三方。' },
        ],
    },
    {
        id: 'contact',
        no: '二',
        title: '詢問、下單與服務時',
        intro: '當你透過 Instagram、Facebook 或 LINE 私訊我們，或委託代購、基因檢測服務時，我們會收集完成服務所需的資料：',
        items: [
            { lead: '聯絡資料', text: '你在社群平台的帳號名稱與對話內容。' },
            { lead: '交易與寄送資料', text: '姓名、電話、收件地址、付款資訊（例如轉帳帳號末五碼），以及訂單內容。' },
            { lead: '服務相關資料', text: '代購個體的需求、基因檢測送檢的個體資料，以及辦理進口文件時依法需要的資料。' },
        ],
    },
    {
        id: 'purpose',
        no: '三',
        title: '使用目的與法律依據',
        items: [
            { text: '回覆詢問、報價、處理訂單、安排運送與售後服務（履行契約或依你的要求於締約前採取的步驟）。' },
            { text: '保存交易與會計紀錄、配合 CITES、檢疫等主管機關要求（法定義務）。' },
            { text: '處理爭議、防止詐騙與維護網站安全（正當利益）。' },
            { lead: '我們不會出售你的個人資料，也不會用於本政策以外的用途。' },
        ],
    },
    {
        id: 'sharing',
        no: '四',
        title: '提供給誰',
        intro: '只在完成服務所需的範圍內，提供給下列對象：',
        items: [
            { lead: '物流業者', text: '寄送個體或物品時，提供收件人姓名、電話與地址。' },
            { lead: '海外原廠與運輸代理', text: '代購時，提供完成交易與運輸所需的資料；這些對象可能位於美國、歐洲等台灣以外的地區。' },
            { lead: '檢測機構', text: '基因檢測代送時，提供送檢所需的個體資料。' },
            { lead: '主管機關', text: '依法律規定或主管機關要求時。' },
            { lead: '社群平台', text: '你在 Instagram、Facebook、LINE 上與我們的對話，同時適用該平台自己的隱私權政策。' },
        ],
    },
    {
        id: 'retention',
        no: '五',
        title: '保存期間',
        items: [
            { text: '交易相關紀錄依稅務與會計法規保存（台灣規定至少 5 年），期滿後刪除。' },
            { text: '沒有成立交易的詢問資料，在不再需要時刪除。' },
        ],
    },
    {
        id: 'rights',
        no: '六',
        title: '你的權利',
        intro: '你可以隨時聯絡我們，對自己的個人資料行使下列權利，我們會盡快處理：',
        items: [
            { text: '查詢、閱覽或索取副本。' },
            { text: '補充或更正。' },
            { text: '請求停止收集、處理或利用，或請求刪除（法律要求保存的除外）。' },
            { text: '若你位於歐盟或歐洲經濟區，另可請求限制處理、資料可攜，並可向所在地的資料保護主管機關申訴。' },
        ],
    },
    {
        id: 'changes',
        no: '七',
        title: '政策更新與聯絡方式',
        items: [
            { text: '本政策更新時會修改頁面上方的版本日期，重大變更會在網站上公告。' },
            { lead: '聯絡我們', text: '對本政策或你的個人資料有任何問題，請透過 Instagram 或 Facebook 私訊迷蟒 Me&Python。' },
        ],
    },
];
