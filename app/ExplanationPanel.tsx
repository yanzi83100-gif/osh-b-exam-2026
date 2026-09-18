"use client";

import { getExplanationViewModel } from "../lib/review-presentation.mjs";

type SourceRef = {
  sourceId?: string;
  title?: string;
  url?: string;
  locator?: string;
  grade?: string;
};

type ExplanationQuestion = {
  id: string;
  explanation?: string;
  explanationStatus?: string;
  sourceTitle?: string;
  sourceUrl?: string;
  sourceVersion?: string;
  sourceGrade?: string;
  versionNote?: string;
  gradingMode?: "historical-official" | "current-2026";
  options?: Array<{ id: string; text: string }>;
  sourceRefs?: SourceRef[];
  explanationParts?: {
    correctReason?: string;
    optionReasons?: Record<string, string>;
    keyPoint?: string;
    examTip?: string;
    conflictNote?: string;
    conflictAdjudication?: string;
    sourceRefs?: SourceRef[];
    historicalGrading?: {
      basisDate: string;
      basisSourceRef: SourceRef;
      currentLawDate: string;
      currentLawSourceRef: SourceRef;
    };
  };
};

export default function ExplanationPanel({
  question,
  defaultOpen = false,
}: {
  question: ExplanationQuestion;
  defaultOpen?: boolean;
}) {
  const model = getExplanationViewModel(question);

  return <details className="explanation-panel" open={defaultOpen}>
    <summary>
      <span>查看結構化解析</span>
      <small>{model.completion.detail}</small>
    </summary>
    <div className="explanation-sections">
      {question.gradingMode ? <section className="explanation-block grading-basis">
        <h4>本題計分標準</h4>
        <p>{question.gradingMode === "historical-official" ? "依官方原公布答案計分；若法規已修改，現行差異另列於下方。" : "依2026現行法規答案計分。"}</p>
      </section> : null}
      <section className="explanation-block correct-reason">
        <h4>正解理由</h4>
        <p>{model.correctReason}</p>
      </section>

      <section className="explanation-block option-judgments">
        <h4>選項逐項判讀</h4>
        {model.options.length > 0
          ? <ol>{model.options.map((option: { id: string; text: string; reason: string }) => <li key={option.id}>
              <div><b>{option.id}</b><strong>{option.text}</strong></div>
              <p>{option.reason}</p>
            </li>)}</ol>
          : <p>本題為計算題或未提供選項，請依正解理由核對作答。</p>}
      </section>

      {model.conflict ? <section className="explanation-block conflict-comparison" aria-label="修法衝突判讀">
        <h4>修法衝突判讀</h4>
        <div className="conflict-columns">
          <div>
            <strong>舊答案標準{model.conflict.basisDate ? `（${model.conflict.basisDate}）` : ""}</strong>
            <p>{model.conflict.oldStandard}</p>
            {model.conflict.basisSource ? <SourceLine source={model.conflict.basisSource} /> : null}
          </div>
          <div>
            <strong>新法修改{model.conflict.currentLawDate ? `（${model.conflict.currentLawDate}）` : ""}</strong>
            <p>{model.conflict.newLawChange}</p>
            {model.conflict.currentLawSource ? <SourceLine source={model.conflict.currentLawSource} /> : null}
          </div>
        </div>
      </section> : null}

      <section className="explanation-block official-sources">
        <h4>官方依據</h4>
        <ul>{model.sources.map((source: SourceRef, index: number) => <li key={`${source.sourceId ?? source.title}-${source.locator}-${index}`}>
          <SourceLine source={source} />
        </li>)}</ul>
      </section>

      <section className="explanation-block key-point">
        <h4>核心考點</h4>
        <p>{model.keyPoint}</p>
      </section>

      <section className="explanation-block exam-tip">
        <h4>應考提示</h4>
        <p>{model.examTip}</p>
      </section>
    </div>
  </details>;
}

function SourceLine({ source }: { source: SourceRef }) {
  const title = source.title ?? source.sourceId ?? "官方來源";
  const content = <><span>{title}</span><small>{source.locator ?? "來源頁面"}</small></>;

  return source.url
    ? <a href={source.url} target="_blank" rel="noreferrer">{content}<span aria-hidden="true">↗</span></a>
    : <div className="source-line">{content}</div>;
}
