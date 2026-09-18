/**
 * Build the learner-visible skill solution contract used by both the online
 * React panel and the generated offline artifact.
 *
 * Keep this function self-contained: build-offline serializes it into the
 * single-file runtime so the two delivery modes cannot drift independently.
 */
export function buildSkillSolutionModel(question, presentation) {
  const card = question?.formulaCard ?? {};
  const domain = presentation?.domains?.[question?.skillDomain]
    ?? question?.skillDomain
    ?? "未分類領域";
  const problemType = presentation?.problemTypes?.[question?.problemType]
    ?? question?.problemType
    ?? "未分類題型";
  const resultUnit = presentation?.resultUnits?.[question?.formulaKey] ?? "";
  const variables = Object.entries(card.variables ?? {}).map(([key, value]) => ({
    key,
    value,
    unit: card.variableUnits?.[key] ?? "",
  }));
  const sources = (question?.sourceRefs ?? []).map((reference) => {
    const canonical = presentation?.sources?.[reference?.sourceId] ?? {};
    return {
      title: canonical.title
        ?? reference?.title
        ?? question?.sourceTitle
        ?? reference?.sourceId
        ?? "官方來源",
      url: canonical.url ?? reference?.url ?? question?.sourceUrl,
      locator: reference?.locator ?? "來源頁面",
    };
  });

  return {
    summary: {
      label: "查看術科完整解析",
      detail: `${domain} · ${problemType}`,
    },
    sections: [
      {
        key: "formulaCard",
        heading: "公式卡",
        title: card.title ?? "",
        expression: card.expression ?? "",
        variables,
        answer: `${question?.answerDisplay ?? "—"}${resultUnit}`,
      },
      {
        key: "solutionSteps",
        heading: "解題步驟",
        steps: (question?.solutionSteps ?? []).map((step) => ({
          label: step.label ?? "",
          detail: step.detail ?? "",
        })),
      },
      {
        key: "verification",
        heading: "驗算",
        method: question?.verification?.method ?? "",
        detail: question?.verification?.detail ?? "",
        result: question?.verification?.result ?? "",
      },
      {
        key: "quickTip",
        heading: "快解提示",
        text: question?.quickTip ?? "",
      },
      {
        key: "lossWarning",
        heading: "失分警報",
        text: question?.lossWarning ?? "",
      },
      {
        key: "officialSources",
        heading: "官方依據",
        sources,
      },
    ],
  };
}
