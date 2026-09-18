import bank22200 from "../data/official/22200-A15.json" with { type: "json" };
import bank90006 from "../data/official/90006-A18.json" with { type: "json" };
import bank90007 from "../data/official/90007-A17.json" with { type: "json" };
import bank90008 from "../data/official/90008-A16.json" with { type: "json" };
import bank90009 from "../data/official/90009-A11.json" with { type: "json" };
import academicExplanationRecords22200Wi01 from "../data/explanations/22200-wi01.json" with { type: "json" };
import academicExplanationRecords22200Wi02 from "../data/explanations/22200-wi02.json" with { type: "json" };
import academicExplanationRecords22200Wi03 from "../data/explanations/22200-wi03.json" with { type: "json" };
import academicExplanationRecords90006 from "../data/explanations/90006.json" with { type: "json" };
import academicExplanationRecords90007 from "../data/explanations/90007.json" with { type: "json" };
import academicExplanationRecords90008 from "../data/explanations/90008.json" with { type: "json" };
import academicExplanationRecords90009 from "../data/explanations/90009.json" with { type: "json" };
import { applyAcademicExplanations } from "./explanations/index.mjs";
import { academicSourceRegistry } from "./explanations/source-registry.mjs";
import { conflictScreeningPattern } from "./law-conflicts.mjs";
import { lawDrillQuestions } from "./law-drill.mjs";
import { skillFormulaQuestions } from "./skill-bank.mjs";

const GUIDE_URL = "https://skill.tcte.edu.tw/doc/YR115/115Skill_reg_20260801.pdf";
const LAW_URL = "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060001";
const STATS_URL = "https://osha-performance.osha.gov.tw/common/Download.ashx?id=36&t=download";

const common = {
  status: "verified",
  verifiedAt: "2026-08-18",
};

export const verifiedQuestions = [
  {
    ...common,
    id: "A-001",
    stage: "beginner",
    exam: "academic",
    type: "single",
    category: "檢定規則",
    points: 1,
    prompt: "依115年度全國技術士技能檢定簡章，乙級學科測試的題數與配分何者正確？",
    options: [
      { id: "A", text: "單選80題，每題1.25分" },
      { id: "B", text: "單選60題，每題1分；複選20題，每題2分" },
      { id: "C", text: "單選50題；複選25題" },
      { id: "D", text: "單選100題，每題1分" },
    ],
    answer: ["B"],
    explanation: "乙級學科採單選60題、每題1分，複選20題、每題2分；複選須全對才給分，答錯不倒扣。",
    sourceTitle: "115年度全國技術士技能檢定簡章，第63頁",
    sourceUrl: GUIDE_URL,
    versionNote: "115.08版",
  },
  {
    ...common,
    id: "A-002",
    stage: "beginner",
    exam: "academic",
    type: "single",
    category: "檢定規則",
    points: 1,
    prompt: "職業安全衛生管理乙級自哪一年起，學科與術科全面改採電腦測試？",
    options: [
      { id: "A", text: "民國107年" },
      { id: "B", text: "民國109年" },
      { id: "C", text: "民國110年" },
      { id: "D", text: "民國112年" },
    ],
    answer: ["C"],
    explanation: "簡章明定職業安全衛生管理乙級自110年起，學術科測試全面改採電腦測試。",
    sourceTitle: "115年度全國技術士技能檢定簡章，第63頁",
    sourceUrl: GUIDE_URL,
    versionNote: "115.08版",
  },
  {
    ...common,
    id: "A-003",
    stage: "beginner",
    exam: "academic",
    type: "single",
    category: "職安法總則",
    points: 1,
    prompt: "依現行職業安全衛生法第4條，本法原則上適用範圍為何？",
    options: [
      { id: "A", text: "僅適用製造業" },
      { id: "B", text: "僅適用營造業" },
      { id: "C", text: "僅適用僱用30人以上事業" },
      { id: "D", text: "適用於各業，但主管機關得依規模、性質及風險指定部分規定" },
    ],
    answer: ["D"],
    explanation: "第4條以適用各業為原則，並保留中央主管機關依事業規模、性質及風險指定部分規定的權限。",
    sourceTitle: "職業安全衛生法第4條",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-004",
    stage: "beginner",
    exam: "academic",
    type: "single",
    category: "立即危險",
    points: 1,
    prompt: "工作場所有立即發生危險之虞時，雇主或工作場所負責人首先應如何處置？",
    options: [
      { id: "A", text: "先完成書面報告再停工" },
      { id: "B", text: "立即停止作業，並使勞工退避至安全場所" },
      { id: "C", text: "只要發給個人防護具即可繼續" },
      { id: "D", text: "等待勞動檢查機構到場決定" },
    ],
    answer: ["B"],
    explanation: "第18條要求立即停工與退避，不能等待書面程序或外部檢查後才處置。",
    sourceTitle: "職業安全衛生法第18條",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-005",
    stage: "beginner",
    exam: "academic",
    type: "single",
    category: "特殊危害作業",
    points: 1,
    prompt: "依職業安全衛生法第19條，在高溫場所工作之勞工，每日工作時間不得超過幾小時？",
    options: [
      { id: "A", text: "4小時" },
      { id: "B", text: "6小時" },
      { id: "C", text: "8小時" },
      { id: "D", text: "10小時" },
    ],
    answer: ["B"],
    explanation: "現行第19條規定高溫場所每日工作時間不得超過6小時，並應於工作時間中予以適當休息。",
    sourceTitle: "職業安全衛生法第19條",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-006",
    stage: "beginner",
    exam: "academic",
    type: "single",
    category: "勞工健康保護",
    points: 1,
    prompt: "事業單位勞工人數達多少人以上時，應置勞工健康服務人員或委託專業機構辦理健康服務？",
    options: [
      { id: "A", text: "30人" },
      { id: "B", text: "50人" },
      { id: "C", text: "100人" },
      { id: "D", text: "300人" },
    ],
    answer: ["B"],
    explanation: "職業安全衛生法第22條的法定門檻為50人以上。",
    sourceTitle: "職業安全衛生法第22條",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-007",
    stage: "stable",
    exam: "academic",
    type: "single",
    category: "危險性機械設備",
    points: 1,
    prompt: "雇主對中央主管機關指定具有危險性之機械或設備，何時得以使用？",
    options: [
      { id: "A", text: "購買後即可使用" },
      { id: "B", text: "操作人員口頭確認後" },
      { id: "C", text: "經勞動檢查機構或指定代行檢查機構檢查合格後" },
      { id: "D", text: "投保責任險後即可" },
    ],
    answer: ["C"],
    explanation: "第16條規定，指定危險性機械或設備非經檢查合格不得使用；超過規定期間亦須再檢查合格。",
    sourceTitle: "職業安全衛生法第16條",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-008",
    stage: "stable",
    exam: "academic",
    type: "single",
    category: "安全衛生工作守則",
    points: 1,
    prompt: "安全衛生工作守則依法應由雇主如何辦理？",
    options: [
      { id: "A", text: "雇主自行訂定後放在公司內部即可" },
      { id: "B", text: "會同勞工代表訂定，報勞動檢查機構備查後公告實施" },
      { id: "C", text: "交由工會訂定，不需備查" },
      { id: "D", text: "僅在發生職災後才需訂定" },
    ],
    answer: ["B"],
    explanation: "第34條包含三個連續要件：會同勞工代表、報勞動檢查機構備查、公告實施。",
    sourceTitle: "職業安全衛生法第34條",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-009",
    stage: "stable",
    exam: "academic",
    type: "single",
    category: "職災通報",
    points: 1,
    prompt: "勞動場所發生職業安全衛生法第37條第2項所列職業災害時，雇主應於多久內通報勞動檢查機構？",
    options: [
      { id: "A", text: "2小時" },
      { id: "B", text: "4小時" },
      { id: "C", text: "8小時" },
      { id: "D", text: "24小時" },
    ],
    answer: ["C"],
    explanation: "法定通報期限為8小時內。這是高頻數字題，須與其他申報或報備期限區分。",
    sourceTitle: "職業安全衛生法第37條第2項",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-010",
    stage: "stable",
    exam: "academic",
    type: "multiple",
    category: "職災通報",
    points: 2,
    prompt: "下列哪些職業災害屬職業安全衛生法第37條第2項的8小時內通報範圍？（複選）",
    options: [
      { id: "A", text: "發生死亡災害" },
      { id: "B", text: "罹災人數3人以上" },
      { id: "C", text: "罹災1人以上且需住院治療" },
      { id: "D", text: "其他經中央主管機關指定公告之災害" },
    ],
    answer: ["A", "B", "C", "D"],
    explanation: "四項均為現行第37條第2項明列的通報類型；複選題必須四項全選才得分。",
    sourceTitle: "職業安全衛生法第37條第2項",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-011",
    stage: "stable",
    exam: "academic",
    type: "multiple",
    category: "勞工申訴",
    points: 2,
    prompt: "依職業安全衛生法第39條，工作者發現哪些情形得提出申訴？（複選）",
    options: [
      { id: "A", text: "事業單位違反本法或有關安全衛生規定" },
      { id: "B", text: "疑似罹患職業病" },
      { id: "C", text: "身體或精神遭受侵害" },
      { id: "D", text: "單純不喜歡排班但無安全衛生事項" },
    ],
    answer: ["A", "B", "C"],
    explanation: "第39條明列違反安全衛生規定、疑似職業病、身體或精神遭受侵害三種情形。",
    sourceTitle: "職業安全衛生法第39條",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-012",
    stage: "stable",
    exam: "academic",
    type: "multiple",
    category: "健康危害預防",
    points: 2,
    prompt: "下列哪些屬職業安全衛生法第6條第2項要求雇主規劃及採取措施的事項？（複選）",
    options: [
      { id: "A", text: "重複性作業促發肌肉骨骼疾病之預防" },
      { id: "B", text: "異常工作負荷促發疾病之預防" },
      { id: "C", text: "執行職務遭受身體或精神不法侵害之預防" },
      { id: "D", text: "避難、急救、休息等保護勞工身心健康事項" },
    ],
    answer: ["A", "B", "C", "D"],
    explanation: "四項均屬第6條第2項的健康保護與預防事項。",
    sourceTitle: "職業安全衛生法第6條第2項",
    sourceUrl: LAW_URL,
    versionNote: "115/08/18查核現行條文",
  },
  {
    ...common,
    id: "S-001",
    stage: "beginner",
    exam: "skill",
    type: "numeric",
    category: "職災統計計算",
    points: 10,
    prompt: "某事業單位一年失能傷害次數為5人次，總經歷工時為2,500,000小時。失能傷害頻率 FR 為多少？請輸入數值。",
    numericAnswer: 2,
    tolerance: 0.01,
    unit: "",
    answerDisplay: "2.00",
    explanation: "FR＝失能傷害次數×1,000,000÷總經歷工時＝5×1,000,000÷2,500,000＝2.00。",
    sourceTitle: "勞動部職安署：近三年度各行業總合傷害指數附註",
    sourceUrl: STATS_URL,
    versionNote: "114/03/05製表，115/08/18查核公式",
  },
  {
    ...common,
    id: "S-002",
    stage: "beginner",
    exam: "skill",
    type: "numeric",
    category: "職災統計計算",
    points: 10,
    prompt: "某事業單位一年總損失工作日數120日，總經歷工時2,500,000小時。失能傷害嚴重率 SR 為多少？請輸入數值。",
    numericAnswer: 48,
    tolerance: 0.01,
    unit: "",
    answerDisplay: "48.00",
    explanation: "SR＝總損失工作日數×1,000,000÷總經歷工時＝120×1,000,000÷2,500,000＝48.00。",
    sourceTitle: "勞動部職安署：近三年度各行業總合傷害指數附註",
    sourceUrl: STATS_URL,
    versionNote: "114/03/05製表，115/08/18查核公式",
  },
  {
    ...common,
    id: "S-003",
    stage: "stable",
    exam: "skill",
    type: "numeric",
    category: "職災統計計算",
    points: 10,
    prompt: "已知失能傷害頻率 FR＝2.00，失能傷害嚴重率 SR＝48.00，總合傷害指數為多少？答案取至小數點後2位。",
    numericAnswer: 0.31,
    tolerance: 0.005,
    unit: "",
    answerDisplay: "0.31",
    explanation: "總合傷害指數＝√(FR×SR÷1,000)＝√(2×48÷1,000)＝√0.096＝0.3098，取至小數點後2位為0.31。",
    sourceTitle: "勞動部職安署：近三年度各行業總合傷害指數附註",
    sourceUrl: STATS_URL,
    versionNote: "114/03/05製表，115/08/18查核公式",
  },
  {
    ...common,
    id: "A-013",
    stage: "beginner",
    exam: "academic",
    type: "multiple",
    category: "名詞定義",
    points: 2,
    prompt: "依職業安全衛生法第2條，下列哪些人屬本法所稱「工作者」？（複選）",
    options: [
      { id: "A", text: "勞工" },
      { id: "B", text: "自營作業者" },
      { id: "C", text: "其他受工作場所負責人指揮或監督從事勞動之人員" },
      { id: "D", text: "與工作場所完全無關的路人" },
    ],
    answer: ["A", "B", "C"],
    explanation: "「工作者」包含勞工、自營作業者，以及其他受工作場所負責人指揮或監督從事勞動之人員。",
    sourceTitle: "職業安全衛生法第2條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-014",
    stage: "beginner",
    exam: "academic",
    type: "single",
    category: "主管機關",
    points: 1,
    prompt: "職業安全衛生法所稱中央主管機關為何？",
    options: [
      { id: "A", text: "內政部" },
      { id: "B", text: "勞動部" },
      { id: "C", text: "衛生福利部" },
      { id: "D", text: "經濟部" },
    ],
    answer: ["B"],
    explanation: "第3條規定，中央主管機關為勞動部；直轄市為直轄市政府，縣市為縣市政府。",
    sourceTitle: "職業安全衛生法第3條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-015",
    stage: "stable",
    exam: "academic",
    type: "multiple",
    category: "源頭風險評估",
    points: 2,
    prompt: "依職業安全衛生法第5條，哪些階段依法應實施風險評估？（複選）",
    options: [
      { id: "A", text: "設計階段" },
      { id: "B", text: "製造或輸入階段" },
      { id: "C", text: "施工規劃階段" },
      { id: "D", text: "發生職災後才開始" },
    ],
    answer: ["A", "B", "C"],
    explanation: "第5條要求物件之設計、製造或輸入者及工程設計或施工者，在設計、製造、輸入或施工規劃階段實施風險評估。",
    sourceTitle: "職業安全衛生法第5條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-016",
    stage: "stable",
    exam: "academic",
    type: "single",
    category: "機械安全標示",
    points: 1,
    prompt: "指定機械、設備或器具符合安全標準，且不屬型式驗證產品時，製造者或輸入者還應如何辦理？",
    options: [
      { id: "A", text: "只保留公司內部紀錄" },
      { id: "B", text: "登錄指定資訊申報網站，並在產品明顯處張貼安全標示" },
      { id: "C", text: "直接張貼型式驗證合格標章" },
      { id: "D", text: "交由使用者自行申報" },
    ],
    answer: ["B"],
    explanation: "第7條要求完成資訊登錄及張貼安全標示；型式驗證產品則依第8條及第9條辦理。",
    sourceTitle: "職業安全衛生法第7條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-017",
    stage: "stable",
    exam: "academic",
    type: "single",
    category: "型式驗證",
    points: 1,
    prompt: "公告列入型式驗證的機械、設備或器具，在何種條件下才得產製運出廠場或輸入？",
    options: [
      { id: "A", text: "雇主自行檢查即可" },
      { id: "B", text: "經認可驗證機構型式驗證合格並張貼合格標章" },
      { id: "C", text: "有操作說明書即可" },
      { id: "D", text: "投保產品責任險即可" },
    ],
    answer: ["B"],
    explanation: "第8條的核心要件是「認可驗證機構驗證合格」及「張貼合格標章」。",
    sourceTitle: "職業安全衛生法第8條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-018",
    stage: "stable",
    exam: "academic",
    type: "multiple",
    category: "化學品通識",
    points: 2,
    prompt: "雇主對具有危害性之化學品，依法應辦理哪些事項？（複選）",
    options: [
      { id: "A", text: "予以標示" },
      { id: "B", text: "製備清單" },
      { id: "C", text: "揭示安全資料表" },
      { id: "D", text: "採取必要通識措施" },
    ],
    answer: ["A", "B", "C", "D"],
    explanation: "第10條明列標示、清單、安全資料表與通識措施四項義務。",
    sourceTitle: "職業安全衛生法第10條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-019",
    stage: "stable",
    exam: "academic",
    type: "multiple",
    category: "化學品分級管理",
    points: 2,
    prompt: "雇主評估危害性化學品風險等級時，依法應考量哪些情形？（複選）",
    options: [
      { id: "A", text: "健康危害" },
      { id: "B", text: "散布狀況" },
      { id: "C", text: "使用量" },
      { id: "D", text: "包裝顏色是否美觀" },
    ],
    answer: ["A", "B", "C"],
    explanation: "第11條以健康危害、散布狀況及使用量作為風險分級管理的法定考量。",
    sourceTitle: "職業安全衛生法第11條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-020",
    stage: "stable",
    exam: "academic",
    type: "single",
    category: "容許暴露標準",
    points: 1,
    prompt: "對中央主管機關定有容許暴露標準之作業場所，雇主應確保勞工危害暴露如何？",
    options: [
      { id: "A", text: "不得高於標準值的兩倍" },
      { id: "B", text: "低於標準值" },
      { id: "C", text: "只要配戴口罩即可不受標準限制" },
      { id: "D", text: "由勞工自行決定" },
    ],
    answer: ["B"],
    explanation: "第12條直接規定雇主應確保勞工之危害暴露低於標準值。",
    sourceTitle: "職業安全衛生法第12條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-021",
    stage: "stable",
    exam: "academic",
    type: "multiple",
    category: "作業環境監測",
    points: 2,
    prompt: "雇主對指定作業場所之監測計畫及監測結果，依法應如何辦理？（複選）",
    options: [
      { id: "A", text: "公開揭示" },
      { id: "B", text: "通報中央主管機關" },
      { id: "C", text: "永久保密" },
      { id: "D", text: "僅口頭告知一名主管即可" },
    ],
    answer: ["A", "B"],
    explanation: "第12條要求監測計畫及監測結果公開揭示並通報中央主管機關。",
    sourceTitle: "職業安全衛生法第12條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-022",
    stage: "stable",
    exam: "academic",
    type: "single",
    category: "新化學物質",
    points: 1,
    prompt: "對公告化學物質清單以外的新化學物質，原則上在何種程序完成前不得製造或輸入？",
    options: [
      { id: "A", text: "只要完成公司內部命名" },
      { id: "B", text: "繳交化學物質安全評估報告並經核准登記" },
      { id: "C", text: "取得消防設備檢查紀錄" },
      { id: "D", text: "取得產品廣告許可" },
    ],
    answer: ["B"],
    explanation: "第13條規定，未繳交安全評估報告並經核准登記前，原則上不得製造或輸入含該新物質之化學品。",
    sourceTitle: "職業安全衛生法第13條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
  {
    ...common,
    id: "A-023",
    stage: "stable",
    exam: "academic",
    type: "single",
    category: "管制性化學品",
    points: 1,
    prompt: "對中央主管機關指定之管制性化學品，何種情況下得例外製造、輸入、供應或供工作者處置、使用？",
    options: [
      { id: "A", text: "只要數量很少" },
      { id: "B", text: "經中央主管機關許可" },
      { id: "C", text: "只要工作者書面同意" },
      { id: "D", text: "夜間作業即可" },
    ],
    answer: ["B"],
    explanation: "第14條以禁止為原則；經中央主管機關許可者，才屬法定例外。",
    sourceTitle: "職業安全衛生法第14條",
    sourceUrl: LAW_URL,
    versionNote: "114/12/19修正，115/08/18查核現行條文",
  },
];

const officialBankSources = [
  {
    data: bank22200,
    subjectCode: "22200",
    version: "A15",
    sourceUrl: "https://owinform.wdasec.gov.tw/owInform/DLowFile/222002A15.pdf",
    verifiedAt: "2026-04-12",
  },
  {
    data: bank90006,
    subjectCode: "90006",
    version: "A18",
    sourceUrl: "https://owinform.wdasec.gov.tw/owInform/DLowFile/900060A18.pdf",
    verifiedAt: "2026-07-31",
  },
  {
    data: bank90007,
    subjectCode: "90007",
    version: "A17",
    sourceUrl: "https://owinform.wdasec.gov.tw/owInform/DLowFile/900070A17.pdf",
    verifiedAt: "2026-07-31",
  },
  {
    data: bank90008,
    subjectCode: "90008",
    version: "A16",
    sourceUrl: "https://owinform.wdasec.gov.tw/owInform/DLowFile/900080A16.pdf",
    verifiedAt: "2026-07-31",
  },
  {
    data: bank90009,
    subjectCode: "90009",
    version: "A11",
    sourceUrl: "https://owinform.wdasec.gov.tw/owInform/DLowFile/900090A11.pdf",
    verifiedAt: "2026-07-31",
  },
];

const chapterTitles = new Map([
  ["wi01", "職業安全衛生相關法規"],
  ["wi02", "職業安全衛生計畫及管理"],
  ["wi03", "專業課程"],
]);

export const officialAcademicSourceInventory = getOfficialAcademicSourceInventory(officialBankSources);

function transformOfficialQuestion(source, question) {
  const answer = Array.isArray(question.answer) ? question.answer : [question.answer];
  const isDeleted = /^\s*\(本題刪題\)/u.test(question.stem);
  const searchableText = [question.stem, ...Object.values(question.options)].join(" ");
  const lawReviewStatus = source.subjectCode === "22200" && conflictScreeningPattern.test(searchableText)
    ? "pending-2026"
    : "screened-no-keyword-hit";
  const category = source.subjectCode === "22200"
    ? (chapterTitles.get(question.chapter) ?? source.data.categoryName)
    : source.data.categoryName.replace("共同科目", "");

  return {
    id: `OFF-${source.subjectCode}-${question.id}`,
    sourceQuestionNo: question.no,
    subjectCode: source.subjectCode,
    sourceChapter: question.chapter,
    stage: "must-pass",
    exam: "academic",
    type: question.kind === "multi" ? "multiple" : "single",
    category,
    points: question.kind === "multi" ? 2 : 1,
    prompt: question.stem,
    options: Object.entries(question.options).map(([id, text]) => ({ id, text })),
    answer,
    sourceAnswer: [...answer],
    sourceStatus: isDeleted ? "deleted" : "active",
    gradingStatus: isDeleted ? "excluded-source-deleted" : "gradable",
    gradable: !isDeleted,
    lawReviewStatus,
    explanation: isDeleted
      ? `官方公開題庫 ${source.version} 已標示本題刪題；公布答案 ${answer.join("、")} 僅保留為歷史紀錄，不供現行練習計分。逐項現行規定解析尚未完成。`
      : `官方公開題庫 ${source.version} 公布答案為 ${answer.join("、")}。本題目前保留官方答案供計分，逐項法規解析尚未完成；遇修法衝突時以最新公告為準。`,
    explanationStatus: "official-answer-only",
    sourceGrade: "B",
    sourceTitle: `${source.data.categoryName}學科測試參考資料（${source.version}）`,
    sourceUrl: source.sourceUrl,
    sourceVersion: source.version,
    versionNote: `${source.version} 官方公開題庫答案`,
    verifiedAt: source.verifiedAt,
    status: "verified",
  };
}

const academicExplanationRecords = [
  ...academicExplanationRecords22200Wi01,
  ...academicExplanationRecords22200Wi02,
  ...academicExplanationRecords22200Wi03,
  ...academicExplanationRecords90006,
  ...academicExplanationRecords90007,
  ...academicExplanationRecords90008,
  ...academicExplanationRecords90009,
];

const rawOfficialAcademicQuestions = officialBankSources.flatMap((source) =>
  source.data.questions
    .filter((question) => !question.images?.length && !Object.values(question.optionImages ?? {}).flat().length)
    .map((question) => transformOfficialQuestion(source, question)),
);

function getOfficialAcademicSourceInventory(sources) {
  const inventory = {};
  let total = 0;
  let nonRenderable = 0;

  for (const source of sources) {
    for (const question of source.data.questions) {
      total += 1;
      const key = source.subjectCode === "22200" ? `${source.subjectCode}-${question.chapter}` : source.subjectCode;
      increment(inventory, key);
      if (question.images?.length || Object.values(question.optionImages ?? {}).flat().length) {
        nonRenderable += 1;
      }
    }
  }

  return { total, inventory, nonRenderable, renderableTotal: total - nonRenderable };
}

export const officialAcademicQuestions = applyAcademicExplanations(
  rawOfficialAcademicQuestions,
  academicExplanationRecords,
  academicSourceRegistry,
);

/**
 * Calculates academic explanation completion in a single pass over questions.
 * Chapter inventory is keyed from the immutable source chapter, never a UI label.
 *
 * @param {Array<object>} questions
 */
export function getAcademicExplanationCoverage(questions) {
  const report = {
    total: 0,
    fullV2: 0,
    officialAnswerOnly: 0,
    incomplete: 0,
    inventory: {},
    subjects: {},
    chapters: {},
    status: {},
    conflicts: {},
    sourceStatuses: {},
    gradingStatuses: {},
  };

  for (const question of questions) {
    report.total += 1;
    const isFull = question?.explanationStatus === "full-v2";
    if (isFull) report.fullV2 += 1;
    else report.incomplete += 1;
    if (question?.explanationStatus === "official-answer-only") report.officialAnswerOnly += 1;

    increment(report.status, question?.explanationStatus ?? "missing");
    increment(report.conflicts, question?.lawReviewStatus ?? "unclassified");
    increment(report.sourceStatuses, question?.sourceStatus ?? "unclassified");
    increment(report.gradingStatuses, question?.gradingStatus ?? "unclassified");

    const subjectCode = question?.subjectCode ?? "unclassified";
    incrementCoverage(report.subjects, subjectCode, isFull);

    const chapterKey = subjectCode === "22200" && question?.sourceChapter
      ? `${subjectCode}-${question.sourceChapter}`
      : null;
    if (chapterKey) {
      increment(report.inventory, chapterKey);
      incrementCoverage(report.chapters, chapterKey, isFull);
    } else {
      increment(report.inventory, subjectCode);
    }
  }

  return report;
}

function increment(counts, key) {
  counts[key] = (counts[key] ?? 0) + 1;
}

function incrementCoverage(counts, key, isFull) {
  const coverage = counts[key] ?? { total: 0, fullV2: 0, incomplete: 0 };
  coverage.total += 1;
  if (isFull) coverage.fullV2 += 1;
  else coverage.incomplete += 1;
  counts[key] = coverage;
}

export const academicExplanationSummary = {
  ...getAcademicExplanationCoverage(officialAcademicQuestions),
  sourceInventory: officialAcademicSourceInventory,
};

export const skillPracticeQuestions = [
  ...verifiedQuestions.filter((question) => question.exam === "skill"),
  ...skillFormulaQuestions,
];

const skillRecalculableCount = skillPracticeQuestions.filter((question) => (
  typeof question.formulaKey === "string" && question.formulaKey.length > 0 &&
  question.formulaCard && typeof question.formulaCard === "object" &&
  Array.isArray(question.solutionSteps) && question.solutionSteps.length > 0 &&
  question.verification && typeof question.verification === "object" &&
  typeof question.quickTip === "string" && question.quickTip.trim().length > 0 &&
  typeof question.lossWarning === "string" && question.lossWarning.trim().length > 0
)).length;

export const currentLawQuestions = lawDrillQuestions;
export const allQuestions = [...verifiedQuestions, ...lawDrillQuestions, ...officialAcademicQuestions, ...skillFormulaQuestions];

export const questionBankSummary = {
  target: 1000,
  verified: allQuestions.length,
  officialAcademic: officialAcademicQuestions.length,
  fullyExplained: academicExplanationSummary.fullV2,
  academicTarget: 600,
  skillTarget: 400,
  skillVerified: skillPracticeQuestions.length,
  skillRecalculable: skillRecalculableCount,
  lawReviewPending: officialAcademicQuestions.filter((question) => question.lawReviewStatus === "pending-2026").length,
  currentLawDrill: lawDrillQuestions.length,
  verifiedAt: "2026-08-19",
};
