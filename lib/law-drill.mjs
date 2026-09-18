const OVERALL = "https://www.osha.gov.tw/48110/48713/207079/207115/207278/post";
const MANAGEMENT = "https://www.osha.gov.tw/48110/48713/48735/207062/post";
const BULLYING = "https://www.osha.gov.tw/48110/48207/206868/206871/206925/post";
const VIOLENCE = "https://www.osha.gov.tw/48110/48417/48419/210092/post";
const letters = ["A", "B", "C", "D"];

function question(number, { prompt, options, answer, explanation, sourceUrl = OVERALL, multiple = false }) {
  return {
    id: `LAW-2026-${String(number).padStart(2, "0")}`,
    stage: "stable",
    exam: "academic",
    type: multiple ? "multiple" : "single",
    category: "2026新法高優先專練",
    points: multiple ? 2 : 1,
    prompt,
    options: options.map((text, index) => ({ id: letters[index], text })),
    answer,
    explanation,
    explanationStatus: "full",
    sourceTitle: "勞動部職業安全衛生署：2026新修職安法專區",
    sourceUrl,
    sourceGrade: "A",
    sourceVersion: "2026-08-19 現行／分期施行版",
    versionNote: "依職安署2026公告自編之高優先方向題，非保密原題",
    verifiedAt: "2026-08-19",
    lawReviewStatus: "reviewed-2026",
    status: "verified",
  };
}

export const lawDrillQuestions = [
  question(1, { prompt: "2026年新修職業安全衛生法核心條文自何日起正式施行？", options: ["2026年1月1日", "2026年7月1日", "2027年1月1日", "2027年7月1日"], answer: ["B"], explanation: "行政院定自2026年7月1日施行；作答時須與提供緩衝期的附屬法規條文分開判斷。" }),
  question(2, { prompt: "本次職業安全衛生法修法的條文規模為何？", options: ["修正10條、無新增", "修正20條、其中新增2條", "修正25條、其中新增6條", "全法重新制定"], answer: ["C"], explanation: "職安署整體說明載明共修正25條，其中包含新增6條，不是全法重新制定。" }),
  question(3, { prompt: "2026年職安法修法的兩大核心主軸為何？（複選）", options: ["工安預防全面化", "職場霸凌法制化", "取消承攬管理", "縮小工作者適用範圍"], answer: ["A", "B"], multiple: true, explanation: "官方說明明列工安預防全面化及職場霸凌法制化兩大主軸；其餘選項與修法方向相反。" }),
  question(4, { prompt: "新修法對工程業主安全衛生責任的方向，何者正確？", options: ["只在驗收後負責", "納入交付承攬責任體系，並在各工程階段負管理責任", "完全由末級承攬人負責", "只須購買保險"], answer: ["B"], explanation: "新制把工程業主納入交付承攬責任體系，強調從規劃設計等各階段源頭消除或降低施工風險。" }),
  question(5, { prompt: "2026新法對工作場所或設備出租、出借者新增何種重點責任？", options: ["危害告知", "代付全部工資", "替承租人招募人員", "免除設備維護"], answer: ["A"], explanation: "新制增列工作場所、設備出租或出借者的危害告知責任，不能只靠承租或借用方自行發現。" }),
  question(6, { prompt: "下列哪些對象的防災職責在2026修法說明中被特別強化？（複選）", options: ["特定機械操作人員", "自營作業者", "與工作無關的路人", "純粹網路購物消費者"], answer: ["A", "B"], multiple: true, explanation: "職安署說明明列特定機械操作人員及自營作業者等防災職責；其他兩者不是此處規範對象。" }),
  question(7, { prompt: "配合2026新修職安法，已完成修增訂的相關子法共有幾部？", options: ["6部", "8部", "11部", "25部"], answer: ["C"], explanation: "職安署公告配套子法共11部，包括修正7部、新訂4部，應與母法修正25條區分。" }),
  question(8, { prompt: "依職安署施行規劃，哪些屬2026年7月1日立即上路的核心事項？（複選）", options: ["攸關勞工生命安全的核心條文", "職場霸凌防治", "所有緩衝條文一律同日生效", "2028年階段條文提前生效"], answer: ["A", "B"], multiple: true, explanation: "核心生命安全與職場霸凌防治自2026年7月1日施行；技術性或內部管理變更另設緩衝期。" }),
  question(9, { prompt: "依2026年7月1日施行之職業安全衛生管理辦法第12條之1，風險評估應在何時實施？", options: ["勞工從事工作前", "事故發生後", "年度結束後", "勞檢通知後"], answer: ["A"], sourceUrl: MANAGEMENT, explanation: "第12條之1要求雇主使勞工從事工作前實施風險評估，並非等事故或勞檢通知後才辦理。" }),
  question(10, { prompt: "第12條之1所稱工作前風險評估，明列應評估哪些項目？（複選）", options: ["工作場所內建築物", "機械與設備", "與工作無關的私人投資", "員工休閒嗜好"], answer: ["A", "B"], multiple: true, sourceUrl: MANAGEMENT, explanation: "官方指導原則說明應就工作場所內建築物、機械、設備等實施風險評估；私人投資與休閒嗜好不屬此列。" }),
  question(11, { prompt: "雇主訂定職業安全衛生管理計畫時，應依哪些因素？（複選）", options: ["事業單位規模", "事業性質", "風險評估結果", "主管個人偏好"], answer: ["A", "B", "C"], multiple: true, sourceUrl: MANAGEMENT, explanation: "管理計畫應依事業單位規模、性質及風險評估結果訂定，不能用主管個人偏好取代風險基礎。" }),
  question(12, { prompt: "職場霸凌防治新制在2026年7月1日上路時，勞動部公告幾項主要子法？", options: ["1項", "2項", "4項", "11項"], answer: ["B"], sourceUrl: BULLYING, explanation: "勞動部公告職場霸凌防治措施準則，以及最高負責人事件申訴處理辦法，共兩項主要子法。" }),
  question(13, { prompt: "事業單位最高負責人涉有職場霸凌行為時，由何者受理申訴及調查？", options: ["同一最高負責人自行處理", "地方主管機關", "任一承攬人", "設備供應商"], answer: ["B"], sourceUrl: BULLYING, explanation: "新訂處理辦法建立最高負責人涉案時由地方主管機關受理申訴及調查的外部處理機制。" }),
  question(14, { prompt: "顧客、公眾或第三人對工作者施加暴力，現行法規判斷何者正確？", options: ["一律只依職場霸凌專章", "仍屬職安法第6條第2項第3款及設施規則第324條之3預防範圍", "不屬職安法規範", "僅由勞工自行處理"], answer: ["B"], sourceUrl: VIOLENCE, explanation: "新制需分流：職場內部霸凌依專章；顧客、公眾或第三人暴力仍依不法侵害預防規定處理。" }),
  question(15, { prompt: "職業安全衛生教育訓練規則第3至5條所附三張附表，何時施行？", options: ["2026年7月1日", "2027年1月1日", "2027年7月1日", "2028年7月1日"], answer: ["B"], explanation: "教育訓練規則本體於2026年7月1日施行，但第3至5條的三張附表延至2027年1月1日。" }),
  question(16, { prompt: "營造安全衛生設施標準第11條之2的施行日為何？", options: ["2026年7月1日", "2027年1月1日", "2027年7月1日", "2028年1月1日"], answer: ["C"], explanation: "該標準多數修正已施行，但第11條之2另設緩衝，定於2027年7月1日施行。" }),
  question(17, { prompt: "工程安全設計及整體工程統合管理辦法的指定條文如何施行？", options: ["全部2026年7月同日施行", "分2027年7月及2028年7月兩階段施行", "只有2028年1月一次施行", "尚無施行規劃"], answer: ["B"], explanation: "指定條文依工程階段及調適需求，分別於2027年7月1日與2028年7月1日兩階段施行。" }),
  question(18, { prompt: "職業安全衛生設施規則第21條之3、第57條及第185條之1至之4，何時施行？", options: ["2026年7月1日", "2027年1月1日", "2027年7月1日", "2028年7月1日"], answer: ["B"], explanation: "職安署緩衝表將這些指定設施規則條文列為2027年1月1日施行，不能概括成2026年7月。" }),
  question(19, { prompt: "新訂勞工健康服務專業機構管理規則何時全部施行？", options: ["2026年7月1日", "2027年1月1日", "2027年7月1日", "2028年1月1日"], answer: ["B"], explanation: "該新訂規則全部條文設緩衝至2027年1月1日施行，與健康保護規則的分期日期不同。" }),
  question(20, { prompt: "勞工健康保護規則部分緩衝條文分別在哪兩個日期施行？（複選）", options: ["2026年1月1日", "2027年7月1日", "2028年1月1日", "2028年7月1日"], answer: ["B", "C"], multiple: true, explanation: "部分指定條文於2027年7月1日施行，其餘公告指定條文於2028年1月1日施行。" }),
];
