import { historyIndex, summarizeHistoryCoverage } from "../lib/history/index.mjs";

export default function HistoryIndexPanel() {
  const summary = summarizeHistoryCoverage(historyIndex);
  return <section className="history-index"><div className="section-heading"><div><p className="eyebrow">2017–2026 資料索引</p><h2>十年資料逐年標示，不用現行題庫冒充歷屆試卷</h2></div><span className="law-verified">10年均已建立資料狀態</span></div><div className="history-summary"><span>官方實際試卷 {summary.verifiedPastPaperYears} 年</span><span>官方公開參考題 {summary.referenceBankYears} 年</span><span>無可驗證公開卷 {summary.unavailableYears} 年</span></div><div className="history-grid">{historyIndex.map((entry) => <article key={entry.year}><strong>{entry.year}</strong><span>{entry.availability === "current-reference-bank" ? "官方公開參考題" : "尚無可驗證公開試卷"}</span><p>{entry.note}</p><a href={entry.sourceUrl} target="_blank" rel="noreferrer">查看官方入口</a></article>)}</div></section>;
}

