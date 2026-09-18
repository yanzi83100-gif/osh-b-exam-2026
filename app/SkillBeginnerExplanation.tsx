import { buildSkillBeginnerExplanation } from "../lib/skill/beginner-explanation.mjs";
import { buildSkillVisualModel } from "../lib/skill/visual-model.mjs";
import SkillDiagram from "./SkillDiagram";
import SkillSolutionPanel, { type SkillSolutionQuestion } from "./SkillSolutionPanel";

export default function SkillBeginnerExplanation({ question }: { question: SkillSolutionQuestion }) {
  const explanation = buildSkillBeginnerExplanation(question); const visual = buildSkillVisualModel(question);
  return <div className="skill-beginner-explanation"><section><h3>先用白話看懂</h3><p>{explanation.plainMeaning}</p><p className="beginner-analogy">生活比喻：{explanation.analogy}</p></section><section><h3>看圖理解</h3><SkillDiagram model={visual} /></section><section><h3>正式考試算法</h3><SkillSolutionPanel question={question} defaultOpen /></section><details><summary>我還是看不懂</summary><ol>{explanation.slowSteps.map((step: { label: string; detail: string }, index: number) => <li key={`${step.label}-${index}`}><strong>{step.label}</strong><p>{step.detail}</p></li>)}</ol></details></div>;
}

