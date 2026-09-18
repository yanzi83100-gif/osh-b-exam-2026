"use client";

import { skillFormulaDefinitions } from "../lib/skill/formulas.mjs";
import { buildSkillSolutionModel } from "../lib/skill/presentation.mjs";
import { skillDomainOptions, skillProblemTypeOptions } from "../lib/skill/selection.mjs";
import { skillSourceRegistry } from "../lib/skill/source-registry.mjs";

type SourceRef = { sourceId?: string; title?: string; url?: string; locator?: string };
type FormulaCard = {
  title: string;
  expression: string;
  variableUnits: Record<string, string>;
  variables: Record<string, number>;
  precision: number;
  tolerance: number;
};
type Verification = { method: string; detail: string; result: string };
type SkillSolutionSection = {
  key: "formulaCard" | "solutionSteps" | "verification" | "quickTip" | "lossWarning" | "officialSources";
  heading: string;
  title?: string;
  expression?: string;
  variables?: Array<{ key: string; value: number; unit: string }>;
  answer?: string;
  steps?: Array<{ label: string; detail: string }>;
  method?: string;
  detail?: string;
  result?: string;
  text?: string;
  sources?: Array<{ title: string; url?: string; locator: string }>;
};
export type SkillSolutionQuestion = {
  id: string;
  answerDisplay?: string;
  formulaKey?: string;
  formulaCard?: FormulaCard;
  solutionSteps?: Array<{ label: string; detail: string }>;
  verification?: Verification;
  quickTip?: string;
  lossWarning?: string;
  sourceRefs?: SourceRef[];
  sourceTitle?: string;
  sourceUrl?: string;
  sourceVersion?: string;
  versionNote?: string;
  skillDomain?: string;
  problemType?: string;
};

const skillDomainLabels = Object.fromEntries(skillDomainOptions) as Record<string, string>;
const skillProblemTypeLabels = Object.fromEntries(skillProblemTypeOptions) as Record<string, string>;
const skillPresentation = {
  domains: skillDomainLabels,
  problemTypes: skillProblemTypeLabels,
  resultUnits: Object.fromEntries(Object.values(skillFormulaDefinitions).map((definition) => [definition.key, definition.resultUnit])),
  sources: skillSourceRegistry,
};

export function getSkillResultUnit(question: SkillSolutionQuestion) {
  return question.formulaKey ? skillFormulaDefinitions[question.formulaKey]?.resultUnit ?? "" : "";
}

export function getSkillAnswerText(question: SkillSolutionQuestion) {
  return `${question.answerDisplay ?? "—"}${getSkillResultUnit(question)}`;
}

export function getSkillDomainLabel(value?: string) {
  return value ? skillDomainLabels[value] ?? value : "未分類領域";
}

export function getSkillProblemTypeLabel(value?: string) {
  return value ? skillProblemTypeLabels[value] ?? value : "未分類題型";
}

export default function SkillSolutionPanel({ question, defaultOpen = false }: { question: SkillSolutionQuestion; defaultOpen?: boolean }) {
  const model = buildSkillSolutionModel(question, skillPresentation) as {
    summary: { label: string; detail: string };
    sections: SkillSolutionSection[];
  };

  return <details className="skill-solution-panel" open={defaultOpen}>
    <summary>
      <span>{model.summary.label}</span>
      <small>{model.summary.detail}</small>
    </summary>
    <div className="skill-solution-body">
      {model.sections.map((section) => {
        if (section.key === "formulaCard") return <section className="skill-solution-section skill-formula-card" key={section.key}>
          <h4>{section.heading}</h4>
          <strong>{section.title}</strong>
          <code>{section.expression}</code>
          <dl>{section.variables?.map((variable) => <div key={variable.key}>
            <dt>{variable.key}</dt><dd>{variable.value}{variable.unit}</dd>
          </div>)}</dl>
          <p className="skill-final-answer"><span>標準答案</span><b>{section.answer}</b></p>
        </section>;
        if (section.key === "solutionSteps") return <section className="skill-solution-section skill-solution-steps" key={section.key}>
          <h4>{section.heading}</h4>
          <ol>{section.steps?.map((step, index) => <li key={`${step.label}-${index}`}>
            <strong>{step.label}</strong><p>{step.detail}</p>
          </li>)}</ol>
        </section>;
        if (section.key === "verification") return <section className="skill-solution-section skill-verification" key={section.key}>
          <h4>{section.heading}</h4>
          <strong>{section.method}</strong>
          <p>{section.detail}</p>
          <small>{section.result}</small>
        </section>;
        if (section.key === "quickTip") return <section className="skill-solution-section skill-quick-tip" key={section.key}>
          <h4>{section.heading}</h4><p>{section.text}</p>
        </section>;
        if (section.key === "lossWarning") return <section className="skill-solution-section skill-loss-warning" key={section.key}>
          <h4>{section.heading}</h4><p>{section.text}</p>
        </section>;
        return <section className="skill-solution-section skill-official-sources" key={section.key}>
          <h4>{section.heading}</h4>
          <ul>{section.sources?.map((source, index) => <li key={`${source.title}-${source.locator}-${index}`}>
            {source.url
              ? <a href={source.url} target="_blank" rel="noreferrer"><span>{source.title}</span><small>{source.locator}</small></a>
              : <div className="skill-source-line"><span>{source.title}</span><small>{source.locator}</small></div>}
          </li>)}</ul>
        </section>;
      })}
    </div>
  </details>;
}
