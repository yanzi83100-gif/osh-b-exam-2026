"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  academicExplanationSummary,
  getSkillDrawSummaryFromSummary,
  isSkillCombinationAvailableFromSummary,
  questionBankSummary,
  skillFormulaCatalog,
} from "../lib/client-bank-summary.mjs";
import {
  loadAcademicPracticeQuestions,
  loadCurrentLawQuestions,
  loadOfficialAcademicQuestions,
  loadPredictionQuestions,
  loadSkillPracticeQuestions,
  loadSkillScenarioQuestions,
  loadWrongReviewQuestionBank,
} from "../lib/client-question-loader.mjs";
import { advanceBeginnerGate, evaluateBeginnerGate, getScoreOutcome, gradeAnswers, reconcileWrongIds, selectFormalAcademicExam, selectQuestions, selectWrongReviewQuestions, shuffleQuestions, tickTimer } from "../lib/exam-logic.mjs";
import { lawConflictMatrix } from "../lib/law-conflicts.mjs";
import { countCompleteExplanations, filterReviewItems, getExplanationCompletion } from "../lib/review-presentation.mjs";
import { skillFormulaDefinitions } from "../lib/skill/formulas.mjs";
import { selectSkillQuestions, skillDomainOptions, skillProblemTypeOptions } from "../lib/skill/selection.mjs";
import ExplanationPanel from "./ExplanationPanel";
import SkillSolutionPanel, { getSkillAnswerText, getSkillDomainLabel, getSkillProblemTypeLabel } from "./SkillSolutionPanel";
import SkillBeginnerExplanation from "./SkillBeginnerExplanation";
import { canRevealBeginnerFeedback, confirmBeginnerAnswer } from "../lib/beginner-instant-feedback.mjs";
import SkillScenarioPanel from "./SkillScenarioPanel";
import HistoryIndexPanel from "./HistoryIndexPanel";

type Stage = "beginner" | "stable" | "must-pass";
type ExamType = "academic" | "skill" | "scenario";
type View = "home" | "exam" | "result";
type ReviewFilter = "all" | "wrong" | "conflict" | "full";
type SkillDomainFilter = "all" | typeof skillDomainOptions[number][0];
type SkillProblemTypeFilter = "all" | typeof skillProblemTypeOptions[number][0];
type Option = { id: string; text: string };
type SourceRef = { sourceId?: string; title?: string; url?: string; locator?: string; grade?: string };
type Question = {
  id: string; stage: Stage; exam: ExamType; type: "single" | "multiple" | "numeric" | "scenario";
  category: string; points: number; prompt: string; options?: Option[]; answer?: string[];
  answerDisplay?: string; explanation: string; sourceTitle: string; sourceUrl: string;
  versionNote: string; verifiedAt: string; sourceGrade?: "A" | "B";
  sourceVersion?: string; explanationStatus?: "full" | "full-v2" | "official-answer-only";
  lawReviewStatus?: string; gradingStatus?: string; gradable?: boolean;
  gradingMode?: "historical-official" | "current-2026";
  formulaKey?: string; skillDomain?: string; problemType?: string;
  scoringPoints?: Array<{ label: string; answer: string; points: number }>; plainExplanation?: string;
  numericAnswer?: number; tolerance?: number;
  formulaCard?: { title: string; expression: string; variableUnits: Record<string, string>; variables: Record<string, number>; precision: number; tolerance: number };
  solutionSteps?: Array<{ label: string; detail: string }>;
  verification?: { method: string; detail: string; result: string };
  quickTip?: string; lossWarning?: string;
  sourceRefs?: SourceRef[];
  explanationParts?: {
    correctReason?: string; optionReasons?: Record<string, string>; keyPoint?: string; examTip?: string;
    conflictNote?: string; conflictAdjudication?: string; sourceRefs?: SourceRef[];
    historicalGrading?: { basisDate: string; basisSourceRef: SourceRef; currentLawDate: string; currentLawSourceRef: SourceRef };
  };
};
type Result = { earned: number; total: number; percentage: number; correct: number; incorrect: number };
type SavedProgress = { best: number; attempts: number; lastScore: number; wrongIds: string[]; beginnerPassScores: number[] };

const stageCopy: Record<Stage, { index: string; title: string; goal: string; body: string }> = {
  beginner: { index: "01", title: "新手村", goal: "四輪打底", body: "每題確認後立即顯示正確答案與解析，先看懂再反覆練熟。" },
  stable: { index: "02", title: "穩定期", goal: "穩定 85 分", body: "混合單選、複選與術科計算，針對常錯法條與數字反覆補強。" },
  "must-pass": { index: "03", title: "必考取期", goal: "衝刺 90+", body: "全真計時與跨章整合，壓縮猶豫時間，建立考場容錯空間。" },
};
const initialProgress: SavedProgress = { best: 0, attempts: 0, lastScore: 0, wrongIds: [], beginnerPassScores: [] };
const safetyTargets: Record<Stage, number> = { beginner: 75, stable: 85, "must-pass": 90 };
function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}
function answerText(question: Question) {
  return question.type === "numeric" ? question.answerDisplay ?? "—" : (question.answer ?? []).join("、");
}

export default function ExamApp() {
  const [view, setView] = useState<View>("home");
  const [stage, setStage] = useState<Stage>("beginner");
  const [examType, setExamType] = useState<ExamType>("academic");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[] | string>>({});
  const [flags, setFlags] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(100 * 60);
  const [result, setResult] = useState<Result | null>(null);
  const [progress, setProgress] = useState<SavedProgress>(initialProgress);
  const [navOpen, setNavOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [catalogDomainFilter, setCatalogDomainFilter] = useState<SkillDomainFilter>("all");
  const [catalogProblemTypeFilter, setCatalogProblemTypeFilter] = useState<SkillProblemTypeFilter>("all");
  const [reviewSkillDomain, setReviewSkillDomain] = useState<SkillDomainFilter>("all");
  const [reviewSkillProblemType, setReviewSkillProblemType] = useState<SkillProblemTypeFilter>("all");
  const [loadingLabel, setLoadingLabel] = useState("");
  const [loadError, setLoadError] = useState("");
  const [confirmedIds, setConfirmedIds] = useState<string[]>([]);
  const [sessionLabel, setSessionLabel] = useState("");
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    let savedProgress: SavedProgress | null = null;
    try {
      const saved = window.localStorage.getItem("osh-b-progress-v1");
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SavedProgress>;
        savedProgress = { ...initialProgress, ...parsed, wrongIds: parsed.wrongIds ?? [], beginnerPassScores: parsed.beginnerPassScores ?? [] };
      }
    } catch { savedProgress = initialProgress; }
    if (!savedProgress) return;
    const timer = window.setTimeout(() => setProgress(savedProgress as SavedProgress), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const answeredCount = useMemo(() => questions.filter((question) => {
    const value = answers[question.id];
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
  }).length, [answers, questions]);
  const beginnerGate = evaluateBeginnerGate(progress.beginnerPassScores);
  const reviewItems = useMemo(() => questions.map((question, index) => ({
    question,
    index,
    correct: (gradeAnswers([question], answers) as Result).correct === 1,
  })), [answers, questions]);
  const filteredReviewItems = useMemo(() => {
    const statusItems = filterReviewItems(reviewItems, reviewFilter) as typeof reviewItems;
    if (examType !== "skill") return statusItems;
    return statusItems.filter(({ question }) => (
      (reviewSkillDomain === "all" || question.skillDomain === reviewSkillDomain)
      && (reviewSkillProblemType === "all" || question.problemType === reviewSkillProblemType)
    ));
  }, [examType, reviewFilter, reviewItems, reviewSkillDomain, reviewSkillProblemType]);
  const filteredFormulaCatalog = useMemo(() => skillFormulaCatalog.filter((item) => {
    const definition = skillFormulaDefinitions[item.key];
    return (catalogDomainFilter === "all" || definition.domain === catalogDomainFilter)
      && (catalogProblemTypeFilter === "all" || definition.problemType === catalogProblemTypeFilter);
  }), [catalogDomainFilter, catalogProblemTypeFilter]);
  const skillStageSummaries = useMemo(() => Object.fromEntries(
    (["beginner", "stable", "must-pass"] as Stage[]).map((skillStage) => [
      skillStage,
      getSkillDrawSummaryFromSummary({
        stage: skillStage,
        domain: catalogDomainFilter,
        problemType: catalogProblemTypeFilter,
      }),
    ]),
  ) as Record<Stage, { availableCount: number; drawCount: number; enabled: boolean }>, [catalogDomainFilter, catalogProblemTypeFilter]);
  const selectedSkillPool = skillStageSummaries["must-pass"];
  const isLoading = loadingLabel.length > 0;

  const changeCatalogDomain = (nextDomain: SkillDomainFilter) => {
    setCatalogDomainFilter(nextDomain);
    if (!isSkillCombinationAvailableFromSummary({
      domain: nextDomain,
      problemType: catalogProblemTypeFilter,
    })) setCatalogProblemTypeFilter("all");
  };

  const changeCatalogProblemType = (nextProblemType: SkillProblemTypeFilter) => {
    setCatalogProblemTypeFilter(nextProblemType);
    if (!isSkillCombinationAvailableFromSummary({
      domain: catalogDomainFilter,
      problemType: nextProblemType,
    })) setCatalogDomainFilter("all");
  };

  const startExam = async (nextStage: Stage, nextExam: "academic" | "skill") => {
    setLoadError("");
    setLoadingLabel(nextExam === "academic" ? "正在載入學科題庫…" : "正在載入術科題庫…");
    try {
      let selected: Question[];
      if (nextExam === "academic" && nextStage === "must-pass") {
        const officialAcademicQuestions = await loadOfficialAcademicQuestions();
        selected = selectFormalAcademicExam(officialAcademicQuestions, { gradingMode: "historical-official" }) as Question[];
      } else if (nextExam === "academic") {
        const academicPracticeQuestions = await loadAcademicPracticeQuestions();
        selected = selectQuestions(academicPracticeQuestions, {
          stage: "must-pass",
          exam: "academic",
          limit: nextStage === "beginner" ? 20 : 40,
          gradingMode: "historical-official",
        }) as Question[];
      } else {
        const skillPracticeQuestions = await loadSkillPracticeQuestions();
        selected = selectSkillQuestions(skillPracticeQuestions, {
          stage: nextStage,
          domain: catalogDomainFilter,
          problemType: catalogProblemTypeFilter,
        }) as Question[];
        if (selected.length === 0) return;
      }
      setStage(nextStage); setExamType(nextExam); setSessionLabel(""); setQuestions(selected); setAnswers({}); setFlags([]); setConfirmedIds([]);
      setCurrent(0); setResult(null); setNavOpen(false); setReviewFilter("all"); setReviewSkillDomain("all"); setReviewSkillProblemType("all"); autoSubmittedRef.current = false;
      setSecondsLeft(100 * 60); setView("exam");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setLoadError(error instanceof Error ? `題庫載入失敗：${error.message}` : "題庫載入失敗，請稍後再試。");
    } finally {
      setLoadingLabel("");
    }
  };

  const startWrongReview = async () => {
    setLoadError(""); setLoadingLabel("正在載入錯題題庫…");
    try {
      const wrongReviewBank = await loadWrongReviewQuestionBank(progress.wrongIds);
      const selected = selectWrongReviewQuestions(wrongReviewBank, progress.wrongIds) as Question[];
      if (selected.length === 0) return;
      setExamType("academic"); setSessionLabel("錯題重練"); setQuestions(selected); setAnswers({}); setFlags([]); setConfirmedIds([]); setCurrent(0); setResult(null); setNavOpen(false); setReviewFilter("all"); autoSubmittedRef.current = false;
      setSecondsLeft(100 * 60); setView("exam"); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setLoadError(error instanceof Error ? `題庫載入失敗：${error.message}` : "題庫載入失敗，請稍後再試。");
    } finally { setLoadingLabel(""); }
  };

  const startLawDrill = async () => {
    setLoadError(""); setLoadingLabel("正在載入法規專練…");
    try {
      const currentLawQuestions = await loadCurrentLawQuestions();
      const selected = shuffleQuestions(currentLawQuestions.map((question) => ({ ...question, gradingMode: "current-2026" }))) as Question[];
      setStage("stable"); setExamType("academic"); setSessionLabel("2026新法20題專練"); setQuestions(selected); setAnswers({}); setFlags([]); setConfirmedIds([]); setCurrent(0); setResult(null); setNavOpen(false); setReviewFilter("all"); autoSubmittedRef.current = false;
      setSecondsLeft(100 * 60); setView("exam"); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setLoadError(error instanceof Error ? `題庫載入失敗：${error.message}` : "題庫載入失敗，請稍後再試。");
    } finally { setLoadingLabel(""); }
  };

  const startPredictionDrill = async () => {
    setLoadError(""); setLoadingLabel("正在載入2026猜題…");
    try {
      const selected = shuffleQuestions(await loadPredictionQuestions()) as Question[];
      setStage("must-pass"); setExamType("academic"); setSessionLabel("2026猜題100題"); setQuestions(selected); setAnswers({}); setFlags([]); setConfirmedIds([]); setCurrent(0); setResult(null); setNavOpen(false); setReviewFilter("all"); autoSubmittedRef.current = false;
      setSecondsLeft(100 * 60); setView("exam"); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) { setLoadError(error instanceof Error ? `猜題載入失敗：${error.message}` : "猜題載入失敗。"); }
    finally { setLoadingLabel(""); }
  };

  const startScenarioDrill = async () => {
    setLoadError(""); setLoadingLabel("正在載入術科情境題…");
    try {
      const selected = (shuffleQuestions(await loadSkillScenarioQuestions()) as Question[]).slice(0, 20);
      setStage("beginner"); setExamType("scenario"); setSessionLabel("術科非計算情境題"); setQuestions(selected); setAnswers({}); setFlags([]); setConfirmedIds([]); setCurrent(0); setResult(null); setNavOpen(false); autoSubmittedRef.current = false;
      setSecondsLeft(100 * 60); setView("exam"); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) { setLoadError(error instanceof Error ? `情境題載入失敗：${error.message}` : "情境題載入失敗。"); }
    finally { setLoadingLabel(""); }
  };

  const chooseOption = (question: Question, optionId: string) => setAnswers((existing) => {
    if (confirmedIds.includes(question.id)) return existing;
    if (question.type === "single") return { ...existing, [question.id]: [optionId] };
    const selected = Array.isArray(existing[question.id]) ? existing[question.id] as string[] : [];
    const next = selected.includes(optionId) ? selected.filter((id) => id !== optionId) : [...selected, optionId];
    return { ...existing, [question.id]: next };
  });

  const toggleFlag = (id: string) => setFlags((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);

  const submit = useCallback(() => {
    const graded = gradeAnswers(questions, answers) as Result;
    setResult(graded);
    const wrongIds = questions.filter((question) => (gradeAnswers([question], answers) as Result).correct === 0).map((question) => question.id);
    const attemptedIds = questions.map((question) => question.id);
    const gate = stage === "beginner" && examType === "academic"
      ? advanceBeginnerGate(progress.beginnerPassScores, graded.percentage)
      : { scores: progress.beginnerPassScores };
    const next = { best: Math.max(progress.best, graded.percentage), attempts: progress.attempts + 1, lastScore: graded.percentage, wrongIds: reconcileWrongIds(progress.wrongIds, attemptedIds, wrongIds), beginnerPassScores: gate.scores };
    setProgress(next);
    try { window.localStorage.setItem("osh-b-progress-v1", JSON.stringify(next)); } catch { /* storage may be disabled */ }
    setView("result"); window.scrollTo({ top: 0, behavior: "smooth" });
  }, [answers, examType, progress, questions, stage]);

  useEffect(() => {
    if (view !== "exam") return;
    const timer = window.setInterval(() => setSecondsLeft((value) => tickTimer(value).seconds), 1000);
    return () => window.clearInterval(timer);
  }, [view]);

  useEffect(() => {
    if (view === "exam" && examType !== "scenario" && secondsLeft === 0 && questions.length > 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      submit();
    }
  }, [examType, questions.length, secondsLeft, submit, view]);

  const resetHome = () => { setView("home"); setQuestions([]); setResult(null); window.scrollTo({ top: 0, behavior: "smooth" }); };

  if (view === "exam" && questions.length > 0) {
    const question = questions[current];
    const selected = answers[question.id];
    const beginnerRevealed = canRevealBeginnerFeedback({ stage, confirmedIds, questionId: question.id });
    const hasAnswer = Array.isArray(selected) ? selected.length > 0 : String(selected ?? "").trim().length > 0;
    const isQuestionCorrect = beginnerRevealed && question.type !== "scenario" ? (gradeAnswers([question], answers) as Result).correct === 1 : false;
    return <main className="exam-shell">
      <header className="exam-header">
        <div className="brand compact"><span className="brand-mark">安</span><div><strong>職安乙級模擬測驗</strong><span>非官方模擬系統</span></div></div>
        <div className={`timer ${secondsLeft < 600 ? "urgent" : ""}`} aria-label="剩餘時間"><span>剩餘時間</span><strong>{formatTime(secondsLeft)}</strong></div>
      </header>
      <div className="exam-statusbar"><span>{sessionLabel || `${stageCopy[stage].title} · ${examType === "academic" ? "學科" : examType === "scenario" ? "術科情境" : "術科計算"}`}</span><span>已答 {answeredCount} / {questions.length}</span><span>第 {current + 1} 題</span></div>
      <button className="nav-toggle" onClick={() => setNavOpen((open) => !open)} aria-expanded={navOpen} aria-controls="question-navigation">{navOpen ? "收起題號" : `開啟題號一覽（${answeredCount}/${questions.length}）`}</button>
      <div className="exam-layout">
        <aside id="question-navigation" className={`question-nav ${navOpen ? "open" : ""}`} aria-label="題號選擇">
          <div className="nav-heading"><strong>題目一覽</strong><span>點擊跳題</span></div>
          <div className="number-grid">{questions.map((item, index) => {
            const value = answers[item.id]; const answered = Array.isArray(value) ? value.length > 0 : Boolean(value);
            return <button key={item.id} className={`${index === current ? "current" : ""} ${answered ? "answered" : ""} ${flags.includes(item.id) ? "flagged" : ""}`} onClick={() => { setCurrent(index); setNavOpen(false); }} aria-label={`前往第${index + 1}題`}>{index + 1}</button>;
          })}</div>
          <div className="legend"><span><i className="legend-current" />目前</span><span><i className="legend-answered" />已答</span><span><i className="legend-flagged" />標記</span></div>
          <button className="submit nav-submit" onClick={examType === "scenario" ? resetHome : submit}>{examType === "scenario" ? "結束情境練習" : "交卷評分"}</button>
        </aside>
        <section className="question-card">
          <div className="question-meta"><span className="category">{question.category}</span><span>{question.type === "multiple" ? "複選題" : question.type === "numeric" ? "計算題" : question.type === "scenario" ? "情境申論" : "單選題"}</span><span>{question.points} 分</span></div>
          <h1>{question.prompt}</h1>
          {question.type === "multiple" && <p className="multiple-note">本題有兩個以上正確答案，必須全部選對才得分。</p>}
          {question.type === "scenario" ? <label className="scenario-answer"><span>先用自己的話寫出判斷與理由</span><textarea disabled={beginnerRevealed} value={typeof selected === "string" ? selected : ""} onChange={(event) => setAnswers((existing) => confirmedIds.includes(question.id) ? existing : ({ ...existing, [question.id]: event.target.value }))} placeholder="先作答，再按確認本題查看配分答案" aria-label="情境作答" /></label> : question.type === "numeric" ? <label className="numeric-answer"><span>計算結果</span><input inputMode="decimal" disabled={beginnerRevealed} value={typeof selected === "string" ? selected : ""} onChange={(event) => setAnswers((existing) => confirmedIds.includes(question.id) ? existing : ({ ...existing, [question.id]: event.target.value }))} placeholder="請輸入數值" aria-label="計算答案" /></label> :
            <div className="options">{(question.options ?? []).map((option) => {
              const isSelected = Array.isArray(selected) && selected.includes(option.id);
              return <button key={option.id} disabled={beginnerRevealed} className={isSelected ? "selected" : ""} onClick={() => chooseOption(question, option.id)}><span className="option-letter">{option.id}</span><span>{option.text}</span><span className="option-check">✓</span></button>;
            })}</div>}
          {stage === "beginner" ? <button className="confirm-answer" disabled={!hasAnswer || beginnerRevealed} onClick={() => setConfirmedIds((items) => confirmBeginnerAnswer(items, question.id, selected))}>{beginnerRevealed ? "本題已確認" : "確認本題"}</button> : null}
          {beginnerRevealed ? <div className={`instant-feedback ${question.type === "scenario" || isQuestionCorrect ? "correct" : "wrong"}`}><strong>{question.type === "scenario" ? "請依配分點自行核對" : isQuestionCorrect ? "✓ 答對了" : "× 這題需要再看一次"}</strong>{question.type === "scenario" ? <SkillScenarioPanel question={question} /> : <><span>正確答案：{question.formulaKey ? getSkillAnswerText(question) : answerText(question)}</span>{question.formulaKey ? <SkillBeginnerExplanation question={question} /> : <ExplanationPanel question={question} defaultOpen />}</>}</div> : null}
          <div className="question-actions">
            <button className="secondary" onClick={() => toggleFlag(question.id)}>{flags.includes(question.id) ? "取消標記" : "⚑ 標記本題"}</button>
            <div><button className="secondary" onClick={() => setCurrent((value) => Math.max(0, value - 1))} disabled={current === 0}>上一題</button>
              {current < questions.length - 1 ? <button className="primary" onClick={() => setCurrent((value) => value + 1)}>下一題</button> : <button className="submit" onClick={examType === "scenario" ? resetHome : submit}>{examType === "scenario" ? "完成練習" : "交卷評分"}</button>}
            </div>
          </div>
        </section>
      </div>
    </main>;
  }

  if (view === "result" && result) {
    const outcome = getScoreOutcome(result.percentage, safetyTargets[stage]);
    const resultTitle = outcome.safetyPass
      ? "達到本階段安全分數"
      : outcome.officialPass
        ? "已過官方及格線，尚未達安全分數"
        : "未達官方及格線，立即訂正";
    const fullExplanationCount = countCompleteExplanations(questions);
    return <main className="result-shell">
    <header className="topbar"><div className="brand compact"><span className="brand-mark">安</span><div><strong>2026 職安乙級必考取訓練系統</strong><span>非官方模擬系統</span></div></div><button className="ghost" onClick={resetHome}>返回首頁</button></header>
    <section className="score-hero">
      <div className={`score-ring ${outcome.safetyPass ? "pass" : "risk"}`}><strong>{result.percentage}</strong><span>分</span></div>
      <div><p className="eyebrow">本次測驗結果</p><h1>{resultTitle}</h1><div className="score-thresholds"><span className={outcome.officialPass ? "met" : ""}>官方及格 60</span><span className={outcome.safetyPass ? "met" : ""}>安全目標 {outcome.safetyTarget}</span>{stage === "beginner" && examType === "academic" && <span className={beginnerGate.passed ? "met" : ""}>新手輪次 {beginnerGate.completedRounds}/4{beginnerGate.nextTarget ? ` · 下一輪 ${beginnerGate.nextTarget}` : " · 已合格"}</span>}</div><p>答對 {result.correct} 題、答錯 {result.incorrect} 題；加權得分 {result.earned} / {result.total}。</p></div>
      <div className="score-actions"><button className="primary" disabled={isLoading} onClick={() => startExam(stage, examType === "skill" ? "skill" : "academic")}>再練一輪</button><button className="secondary" onClick={resetHome}>選擇其他階段</button></div>
    </section>
    <section className="review-section">
      <div className="section-heading"><div><p className="eyebrow">逐題訂正</p><h2>正確答案、算法與官方依據</h2></div><div className="review-summary"><span>官方答案 {questions.length} 題</span><span>完整解析 {fullExplanationCount} 題</span></div></div>
      <div className="review-toolbar" aria-label="逐題訂正篩選">
        <div className="review-filters">{([
          ["all", "全部"], ["wrong", "答錯"], ["conflict", "修法題"], ["full", "解析完整"],
        ] as Array<[ReviewFilter, string]>).map(([value, label]) => <button key={value} type="button" className={reviewFilter === value ? "active" : ""} aria-pressed={reviewFilter === value} onClick={() => setReviewFilter(value)}>{label}</button>)}</div>
        <span>顯示 {filteredReviewItems.length} / {questions.length} 題</span>
      </div>
      {examType === "skill" ? <div className="skill-filter-controls result-skill-filters" aria-label="術科結果領域與題型篩選">
        <label><span>領域</span><select value={reviewSkillDomain} onChange={(event) => setReviewSkillDomain(event.target.value as SkillDomainFilter)}><option value="all">全部領域</option>{skillDomainOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label><span>題型</span><select value={reviewSkillProblemType} onChange={(event) => setReviewSkillProblemType(event.target.value as SkillProblemTypeFilter)}><option value="all">全部題型</option>{skillProblemTypeOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div> : null}
      <div className="review-list">{filteredReviewItems.map(({ question, index, correct }) => {
        const completion = getExplanationCompletion(question);
        return <article className={`review-card ${correct ? "correct" : "wrong"}`} key={question.id}><div className="review-number">{index + 1}</div><div className="review-content"><div className="review-state">{correct ? "✓ 答對" : "× 答錯"} · {question.category}<span className="source-grade">來源 {question.sourceGrade ?? "A"}</span><span className={completion.complete ? "explanation-ready" : "explanation-pending"}>{completion.label}</span>{question.formulaKey ? <><span className="skill-tag">{getSkillDomainLabel(question.skillDomain)}</span><span className="skill-tag">{getSkillProblemTypeLabel(question.problemType)}</span></> : null}</div><h3>{question.prompt}</h3><p><strong>正確答案：</strong>{question.formulaKey ? getSkillAnswerText(question) : answerText(question)}</p>{question.formulaKey ? <SkillSolutionPanel question={question} /> : <ExplanationPanel question={question} defaultOpen={false} />}<small>{question.versionNote} · 查核日 {question.verifiedAt}</small></div></article>;
      })}</div>
      {filteredReviewItems.length === 0 ? <p className="review-empty">目前沒有符合此篩選的題目。</p> : null}
    </section>
  </main>;
  }

  return <main className="home-shell">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">安</span><div><strong>2026 職安乙級必考取訓練系統</strong><span>職類代號 22200 · 非官方模擬系統</span></div></div>
      <div className="header-badges"><span className="verified-pill">新增資料查核至 2026.08.24</span><span className="status-dot">五大缺口整合版</span></div>
    </header>
    <section className="hero">
      <div className="hero-copy"><p className="eyebrow">115年度 · 學科／術科電腦化測驗模擬</p><p className="hero-lead">依技能檢定作答節奏訓練；官方公開題、歷史答案、2026新法與自編預測題分開標示。</p>
        <div className="hero-actions"><a className="secondary large download-link" href="/law-updates.html">職安修法內容與日期</a><button className="primary large" disabled={isLoading} onClick={() => startExam("beginner", "academic")}>開始新手訓練</button><button className="secondary large" disabled={isLoading} onClick={() => startExam("must-pass", "academic")}>80 題全真模擬</button><a className="secondary large download-link" href="/osh-b-offline.html">手機離線版（Safari 開啟）</a><a className="secondary large download-link" href="/osh-b-offline.html" download>下載單機版 HTML</a></div>
        <p className="official-note">正式學科規格：單選60題＋複選20題｜100分鐘｜滿分100分｜官方及格 60｜複選全對才給分。</p>
        {loadingLabel ? <p className="official-note" role="status" aria-live="polite">{loadingLabel}</p> : null}
        {loadError ? <p className="official-note" role="alert">{loadError}</p> : null}
      </div>
      <div className="readiness-card"><div className="readiness-head"><div><span>你的目前安全分數</span><strong>{progress.best || "—"}<small>{progress.best ? " 分" : " 尚未測驗"}</small></strong></div><div className="target-badge">目標 90+</div></div><div className="meter"><i style={{ width: `${progress.best}%` }} /></div>
        <div className="readiness-stats"><div><strong>{progress.attempts}</strong><span>完成測驗</span></div><div><strong>{progress.wrongIds.length}</strong><span>待補錯題</span></div><div><strong>{progress.lastScore || "—"}</strong><span>最近分數</span></div></div>
        <div className="gate-row"><div><strong>新手學科 {beginnerGate.completedRounds}/4 輪</strong><span>{beginnerGate.passed ? "四輪門檻已完成" : `下一輪需達 ${beginnerGate.nextTarget} 分`}</span></div><button onClick={startWrongReview} disabled={isLoading || progress.wrongIds.length === 0}>錯題重練</button></div>
        <div className="exam-date"><span className="calendar-icon">日</span><div><strong>第三梯報名期間</strong><span>2026.08.27－09.07</span></div></div>
      </div>
    </section>
    <section className="dashboard-band" aria-label="解析完成度"><div><span>官方學科參考題</span><strong>{academicExplanationSummary.total}<small> 題</small></strong></div><div><span>完整解析題</span><strong>{academicExplanationSummary.fullV2}<small> 題</small></strong></div><div><span>待補解析</span><strong>{academicExplanationSummary.incomplete}<small> 題</small></strong></div><div><span>修法題</span><strong>{academicExplanationSummary.conflicts["reviewed-conflict"] ?? 0}<small> 題 · 已複核</small></strong></div><div><span>術科已驗證</span><strong>{questionBankSummary.skillVerified}<small> 題 · 擴充中</small></strong></div><div><span>計分門檻</span><strong>60<small> 官方及格 · 安全目標 75–90</small></strong></div></section>
    <section className="stages-section">
      <div className="section-heading"><div><p className="eyebrow">三階段訓練路徑</p></div><div className="round-targets"><span>R1 75</span><span>R2 80</span><span>R3 85</span><span>R4 85+</span></div></div>
      <div className="skill-filter-controls" aria-label="術科練習篩選">
        <label><span>領域</span><select value={catalogDomainFilter} onChange={(event) => changeCatalogDomain(event.target.value as SkillDomainFilter)}><option value="all">全部領域</option>{skillDomainOptions.map(([value, label]) => <option key={value} value={value} disabled={!isSkillCombinationAvailableFromSummary({ domain: value, problemType: catalogProblemTypeFilter })}>{label}</option>)}</select></label>
        <label><span>題型</span><select value={catalogProblemTypeFilter} onChange={(event) => changeCatalogProblemType(event.target.value as SkillProblemTypeFilter)}><option value="all">全部題型</option>{skillProblemTypeOptions.map(([value, label]) => <option key={value} value={value} disabled={!isSkillCombinationAvailableFromSummary({ domain: catalogDomainFilter, problemType: value })}>{label}</option>)}</select></label>
        <span>目前題池 {selectedSkillPool.availableCount} 題 · 必考取期本輪抽 {selectedSkillPool.drawCount} 題</span>
      </div>
      <div className="stage-grid">{(Object.keys(stageCopy) as Stage[]).map((key) => { const item = stageCopy[key]; const academicCount = key === "beginner" ? 20 : key === "stable" ? 40 : 80; const skillSummary = skillStageSummaries[key]; return <article className={`stage-card ${key}`} key={key}><div className="stage-number">{item.index}</div><div className="stage-title"><span>{item.goal}</span><h3>{item.title}</h3></div><p>{item.body}</p><div className="stage-features"><span>✓ 學科 {academicCount} 題</span><span>✓ 官方答案與解析狀態分級</span><span>✓ {key === "beginner" ? "觀念熟悉與錯題保留" : key === "stable" ? "跨章混合題" : "正式 80 題與倒數計時"}</span>{key === "beginner" && <span className="gate-status">目前 {beginnerGate.completedRounds}/4 輪 · {beginnerGate.nextTarget ? `下一輪 ${beginnerGate.nextTarget} 分` : "已合格"}</span>}</div><div className="stage-actions"><button disabled={isLoading} onClick={() => startExam(key, "academic")}>{key === "must-pass" ? "80 題學科模擬" : "學科訓練"}</button><button disabled={isLoading || !skillSummary.enabled} onClick={() => startExam(key, "skill")}>術科計算（{skillSummary.drawCount} 題）</button></div></article>; })}</div>
    </section>
    <section className="completion-modes"><div className="section-heading"><div><p className="eyebrow">五大缺口專區</p><h2>歷史答案、新法、術科情境與2026猜題分開練</h2></div></div><div className="completion-grid"><article><strong>2026猜題100題</strong><p>修法高優先20題＋公開題核心能力80題；每題標示依據與信心，不保證命中。</p><button className="primary" disabled={isLoading} onClick={startPredictionDrill}>開始100題猜題</button></article><article><strong>術科非計算100題</strong><p>十個領域各10題，先自己作答，再依四個配分點核對。</p><button className="primary" disabled={isLoading} onClick={startScenarioDrill}>開始20題情境練習</button></article><article><strong>法規雙軌</strong><p>官方舊題依原公布答案；2026新法另開專練，不靜默改答案。</p><button className="primary" disabled={isLoading} onClick={startLawDrill}>2026新法20題</button></article></div></section>
    <HistoryIndexPanel />
    <section className="law-section">
      <div className="section-heading"><div><p className="eyebrow">2026 法規衝突雷達</p><h2>先分清已施行與緩衝條文</h2><p className="section-intro">264題修法衝突已重新分類：官方考古／參考題保留原公布答案；現行規定另列修改提醒。6題官方刪題維持不計分，其餘不得把舊答案冒充2026現行答案。</p></div><div className="law-actions"><span className="law-verified">新增資料查核 2026.08.24</span><button className="primary" disabled={isLoading} onClick={startLawDrill}>2026 新法 20 題專練</button></div></div>
      <div className="law-grid">{lawConflictMatrix.map((item) => <article className={`law-card ${item.status}`} key={item.id}>
        <div className="law-card-head"><span>{item.effectiveDate} {item.status === "current" ? "已施行" : "尚未施行"}</span><strong>{item.title}</strong></div>
        <dl><div><dt>考試判斷</dt><dd>{item.examDecision}</dd></div><div><dt>舊教材風險</dt><dd>{item.oldMaterialRisk}</dd></div></dl>
        <a href={item.sourceUrl} target="_blank" rel="noreferrer">職安署官方依據 ↗</a>
      </article>)}</div>
    </section>
    <section className="formula-section">
      <div className="section-heading"><div><p className="eyebrow">術科算法庫</p><h2>{questionBankSummary.skillRecalculable} 題可重算的公式練習</h2><p className="section-intro">術科已驗證 {questionBankSummary.skillVerified} 題；其中 {questionBankSummary.skillRecalculable} 題具完整公式契約、可由顯示題值重算，另 {questionBankSummary.skillVerified - questionBankSummary.skillRecalculable} 題既有練習不列入可重算數。新增領域涵蓋混合暴露、噪音劑量、WBGT、稀釋通風、局部排氣、風險矩陣與濃度換算；皆為依公開公式自編的同型練習，不冒充保密術科原題。</p></div><span className="law-verified">目前顯示 {filteredFormulaCatalog.length} / {skillFormulaCatalog.length} 組公式</span></div>
      <div className="formula-grid">{filteredFormulaCatalog.map((item, index) => <article className="formula-card" key={item.key}><span>{String(index + 1).padStart(2, "0")}</span><h3>{item.title}</h3><code>{item.formula}</code><p>{item.check}</p></article>)}</div>
    </section>
    <section className="source-section"><div><p className="eyebrow">答案不是猜測</p><h2>每題都有查核履歷</h2><p>正式題庫只接受法規資料庫、勞動部、職安署與技能檢定中心等可追溯來源。遇到修法衝突時，會標出現行條文與舊制差異。</p></div><div className="source-flow"><span><b>1</b>建立題目</span><i>→</i><span><b>2</b>核對法規</span><i>→</i><span><b>3</b>計算複驗</span><i>→</i><span><b>4</b>進入題庫</span></div></section>
    <footer><p>本系統為個人備考使用之非官方模擬工具，不代表勞動部或技能檢定中心。</p><p>已接入官方公開學科題庫版本；逐題法規解析、2026 衝突矩陣與術科題型持續擴充。</p></footer>
  </main>;
}
