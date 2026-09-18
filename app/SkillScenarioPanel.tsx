type ScenarioQuestion = { plainExplanation?: string; scoringPoints?: Array<{ label: string; answer: string; points: number }>; sourceRefs?: Array<{ title?: string; url?: string; locator?: string }>; versionNote?: string };

export default function SkillScenarioPanel({ question }: { question: ScenarioQuestion }) {
  return <div className="scenario-solution"><section><h3>新手白話說明</h3><p>{question.plainExplanation}</p></section><section><h3>正式配分答案</h3><ol>{question.scoringPoints?.map((point) => <li key={point.label}><div><strong>{point.label}</strong><b>{point.points}分</b></div><p>{point.answer}</p></li>)}</ol></section><section><h3>官方依據</h3><ul>{question.sourceRefs?.map((ref, index) => <li key={`${ref.title}-${index}`}>{ref.url ? <a href={ref.url} target="_blank" rel="noreferrer">{ref.title} · {ref.locator}</a> : <span>{ref.title} · {ref.locator}</span>}</li>)}</ul><small>{question.versionNote}</small></section></div>;
}

