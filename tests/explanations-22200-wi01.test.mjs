import assert from "node:assert/strict";
import test from "node:test";

import authoredRecords from "../data/explanations/22200-wi01.json" with { type: "json" };
import officialBank from "../data/official/22200-A15.json" with { type: "json" };
import { validateFullExplanation } from "../lib/explanations/schema.mjs";
import { academicSourceRegistry } from "../lib/explanations/source-registry.mjs";
import { officialAcademicQuestions } from "../lib/questions.mjs";

const chapter = officialAcademicQuestions.filter(
  (question) => question.subjectCode === "22200" && question.sourceChapter === "wi01",
);
const recordsById = new Map(authoredRecords.map((record) => [record.questionId, record]));

test("batch 8 completes all 375 chapter-one questions in source order", () => {
  assert.equal(chapter.length, 375);
  assert.equal(authoredRecords.length, 375);
  assert.deepEqual(
    authoredRecords.map((record) => record.questionId),
    chapter.map((question) => question.id),
  );

  for (const [index, record] of authoredRecords.entries()) {
    const validation = validateFullExplanation(chapter[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
  }
});

test("complete chapter does not duplicate authored explanation fields", () => {
  const fields = authoredRecords.flatMap((record) => [
    [record.questionId, "correctReason", record.correctReason],
    ...Object.entries(record.optionReasons).map(([optionId, reason]) => [
      record.questionId,
      `optionReasons.${optionId}`,
      reason,
    ]),
    [record.questionId, "keyPoint", record.keyPoint],
    [record.questionId, "examTip", record.examTip],
  ]);
  const ownersByText = new Map();

  for (const [questionId, field, value] of fields) {
    const normalized = value.trim().replace(/\s+/g, " ");
    const priorOwner = ownersByText.get(normalized);
    assert.equal(
      priorOwner,
      undefined,
      `${questionId} ${field} duplicates ${priorOwner ?? "another explanation field"}`,
    );
    ownersByText.set(normalized, `${questionId} ${field}`);
  }
});

test("batch 8 resolves every pending-law hit and current-law option conflict", () => {
  const authored = chapter;
  const pending = authored.filter((question) => question.lawReviewStatus === "pending-2026");

  assert.deepEqual(
    pending.map((question) => question.id),
    [],
    `pending review in authored range:\n${pending.map((question) => question.id).join("\n")}`,
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(authored, (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])),
    { "screened-no-keyword-hit": 296, "reviewed-conflict": 35, "reviewed-no-conflict": 44 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(authored, (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])),
    { gradable: 343, "excluded-no-valid-option": 31, "excluded-source-deleted": 1 },
  );

  for (const question of authored.filter((item) => item.lawReviewStatus === "reviewed-conflict")) {
    if (question.gradingStatus === "gradable") {
      assert.match(question.explanationParts.historicalGrading.basisDate, /^20\d{2}-\d{2}-\d{2}$/, question.id);
      assert.match(question.explanationParts.historicalGrading.currentLawDate, /^20\d{2}-\d{2}-\d{2}$/, question.id);
    } else {
      assert.match(question.gradingStatus, /^excluded-/, question.id);
    }
    assert.match(question.explanationParts.conflictNote, /\b20\d{2}-\d{2}-\d{2}\b/, question.id);
  }
  for (const question of authored.filter((item) => item.lawReviewStatus === "reviewed-no-conflict")) {
    if (question.sourceStatus === "deleted") {
      assert.equal(question.gradingStatus, "excluded-source-deleted", question.id);
      assert.equal(question.gradable, false, question.id);
    } else {
      assert.equal(question.gradingStatus, "gradable", question.id);
      assert.equal(question.gradable, true, question.id);
    }
  }
});

test("complete chapter source locators resolve to registered authorities", () => {
  for (const record of authoredRecords) {
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    for (const ref of record.sourceRefs) {
      assert.ok(academicSourceRegistry[ref.sourceId], `${record.questionId} unknown source ${ref.sourceId}`);
      assert.ok(ref.locator.trim().length >= 3, `${record.questionId} empty locator for ${ref.sourceId}`);
    }
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary locator`);
  }
});

test("batch 8 registers exact operative primary-source versions", () => {
  assert.equal(academicSourceRegistry["high-altitude-work-standard"].version, "2014-06-25（修正條文自2014-07-03施行）");
  assert.equal(academicSourceRegistry["abnormal-pressure-standard"].version, "2014-06-25（修正條文自2014-07-03施行）");
  assert.equal(academicSourceRegistry["workplace-environment-monitoring-rules"].version, "2026-06-12（第6條第1項第2款、第2項、第3項、附表一第2款第42目、附表二第3款第3目、第4目、第9目、第10目、第15目至第18目、第20目、第4款第9目至第11目、第10條第1項至第3項、附表四、第11條第2項、第13條、第16條及第21條自2027-01-01施行）");
  assert.deepEqual(academicSourceRegistry["workplace-environment-monitoring-rules-2016-11-02"], {
    title: "勞工作業環境監測實施辦法（2016-11-02版本）",
    url: "https://law.moj.gov.tw/LawClass/LawOldVer.aspx?lnndate=20161102&lser=001&pcode=N0060033",
    grade: "A",
    primaryOfficial: true,
    version: "2016-11-02（2026-08-20仍適用於2027-01-01始施行之替代條文）",
    checkedAt: "2026-08-20",
  });
  assert.equal(academicSourceRegistry["permissible-exposure-standard"].version, "2025-04-11（部分附表項目自2027-01-01施行）");
  assert.equal(academicSourceRegistry["osha-training-rules"].version, "2026-06-25（2026-07-01施行）");
  assert.equal(academicSourceRegistry["maternity-health-protection-rules"].version, "2024-05-31");
  assert.equal(academicSourceRegistry["labor-health-protection-rules-2021-12-22"].version, "2021-12-22（第2條附表一、第16條至第18條及附表九沿用至2027-12-31）");
});

test("batch 8 preserves exact actors, thresholds, formulas, units, and category locators", () => {
  const expectedLocators = new Map([
    ["OFF-22200-09185daa8b", "第7條（工作台面、半徑1公尺內接鄰地區、鄰近地區照度比1：1/5：1/20）"],
    ["OFF-22200-0bbf7fb6f2", "第3條第1項第1款（未設平台、護欄而採必要安全措施：高度2公尺以上）"],
    ["OFF-22200-308e987e83", "第3條第2項第1款（露天場所以站立位置半徑3公尺內最低地面或水面計算）"],
    ["OFF-22200-66be1a0063", "第18條（氣閘室加壓速率每分鐘每平方公分0.8公斤以下）"],
    ["OFF-22200-f2585f3c69", "第43條第1項（正常上浮速率每分鐘不得超過9.1公尺即30英尺）"],
    ["OFF-22200-3680de3f12", "第8條第1項第2款（特定粉塵每6個月監測粉塵濃度1次以上，適用至2026-12-31）"],
    ["OFF-22200-b7c09c6bba", "第12條第3項（採樣或測定後45日內將監測結果通報中央主管機關）"],
    ["OFF-22200-ab1a5d79f8", "第3條第3項附表（容許濃度100以上未滿1,000之變量係數1.25）"],
    ["OFF-22200-3971dbb68a", "第3條第2項、第3項附表（短時間值＝8小時值×變量係數；200×1.25＝250 ppm）"],
    ["OFF-22200-e3195b90bb", "第59條第4款、第61條（5個月喪葬費、40個月死亡補償、遺屬順位及2年時效）"],
    ["OFF-22200-e517664f0e", "第29條第1款至第4款（工作用階梯寬56公分、斜度60度、級面15公分及扶手）"],
    ["OFF-22200-c3d0d24d41", "第230條第1項第1款至第4款（合梯構造、材質、75度及防滑梯面）"],
    ["OFF-22200-e1a3f438d1", "第2條之1第1項第1款、第2款（第一類100人、第二類300人設管理單位）"],
    ["OFF-22200-527643ca6e", "第11條第1項第2款至第5款（委員會之主管、職安衛及醫護成員）"],
    ["OFF-22200-9b3acdea45", "第14條第1項第1款、第6款、第9款、第13款（小型鍋爐、高空工作車、爆破及潛水作業）"],
    ["OFF-22200-ba35b9c532", "第2條附表一（2027-12-31前有效之特別危害健康作業：苯、游離輻射、正己烷）"],
    ["OFF-22200-fd48fd751f", "第21條第1項第1款至第4款（護蓋強度、防移動、後軸載重2倍及柵距3公分）"],
    ["OFF-22200-c596d14405", "第5條第1項附表二、第3項、第12條第1項附表四、第15條第2項（圖式黑色白底、100毫升、SDS 16項及更新紀錄3年）"],
    ["OFF-22200-5e7b509ace", "第2條第2項第8款、第4條、第7條、第30條（乾性油密閉場所、濃度確認、二氧化碳滅火器及輸氣管面罩1小時）"],
    ["OFF-22200-951da85e88", "第2條第2項第12款、第8條、第13條、第21條（乾冰場所、冷藏室例外、壓氣施工調查適用地層及監視人員）"],
    ["OFF-22200-348a0e0cbc", "第29條之6第2項第8款、第10款、第11款（進入許可之防護救援設備、進入人員姓名及監視簽名）"],
    ["OFF-22200-19a83ba8f4", "第68條第1款至第4款（吊掛鋼索斷線10%、直徑減少7%、變形腐蝕及扭結之禁用情形）"],
    ["OFF-22200-b32c06ce9c", "第2條第1款（產品監督之場所及取樣檢驗、產銷紀錄、安全規格一致性）"],
    ["OFF-22200-11679cb03b", "第9條（科學研發、產品與製程研發另繳指定資料）"],
    ["OFF-22200-e09700eaf3", "第2條第1款、第2款、第4款、第11款（40公斤門檻及列舉重體力作業）"],
    ["OFF-22200-c0af35b633", "第26條（異常反應早期掌握之溫度計、流量計、壓力計等計測裝置）"],
    ["OFF-22200-b30a6de2a0", "第15條第1款至第3款（局部排氣氣罩、短管少彎及排氣機位置）"],
    ["OFF-22200-2103ddf14a", "第4條第1項第1款至第3款（每連續2小時之20、25、35分鐘休息級距）"],
  ]);
  for (const [questionId, locator] of expectedLocators) {
    assert.equal(recordsById.get(questionId)?.sourceRefs[0]?.locator, locator, questionId);
  }
});

test("batch 8 adjudicates all four former pending hits and excludes every non-unique current-law item", () => {
  const expected = new Map([
    ["OFF-22200-9b3acdea45", ["reviewed-no-conflict", "gradable"]],
    ["OFF-22200-5431dfcc6f", ["reviewed-no-conflict", "gradable"]],
    ["OFF-22200-ba35b9c532", ["reviewed-no-conflict", "gradable"]],
    ["OFF-22200-146a95056b", ["reviewed-conflict", "excluded-no-valid-option"]],
    ["OFF-22200-355d3883dd", ["reviewed-no-conflict", "gradable"]],
    ["OFF-22200-d94e54e181", ["reviewed-conflict", "excluded-no-valid-option"]],
    ["OFF-22200-a75e795e8b", ["reviewed-conflict", "excluded-no-valid-option"]],
    ["OFF-22200-21bf3a16ab", ["reviewed-conflict", "excluded-no-valid-option"]],
  ]);
  for (const [questionId, [review, grading]] of expected) {
    const question = chapter.find((item) => item.id === questionId);
    assert.equal(question?.lawReviewStatus, review, questionId);
    assert.equal(question?.gradingStatus, grading, questionId);
    assert.match(question?.explanationParts.conflictNote ?? "", /2026-08-20/, questionId);
  }
  assert.match(recordsById.get("OFF-22200-146a95056b")?.correctReason ?? "", /10以上.*20以上.*B、C、D.*不唯一/);
  assert.match(recordsById.get("OFF-22200-355d3883dd")?.correctReason ?? "", /2026-08-20.*每年.*D.*每6個月.*2027-01-01/);
  assert.match(recordsById.get("OFF-22200-d94e54e181")?.correctReason ?? "", /委託.*10日前.*A、B均錯.*無唯一/);
  assert.match(recordsById.get("OFF-22200-a75e795e8b")?.correctReason ?? "", /勞工代表.*10日.*45日.*10年.*全錯/);
});

test("batch 8 separates operative monitoring rules from provisions deferred to 2027", () => {
  const operativeSourceId = "workplace-environment-monitoring-rules-2016-11-02";
  for (const questionId of [
    "OFF-22200-d661d8fe1a",
    "OFF-22200-3680de3f12",
    "OFF-22200-355d3883dd",
    "OFF-22200-761f5bafef",
    "OFF-22200-99f7f6b82e",
    "OFF-22200-d94e54e181",
    "OFF-22200-a75e795e8b",
  ]) {
    assert.ok(recordsById.get(questionId)?.sourceRefs.some((ref) => ref.sourceId === operativeSourceId), questionId);
  }

  assert.equal(recordsById.get("OFF-22200-d661d8fe1a")?.sourceRefs[0]?.locator, "第7條第1項第2款、第8條第1項第1款、第6款（坑內、高溫及鉛作業之監測義務）");
  assert.equal(recordsById.get("OFF-22200-355d3883dd")?.sourceRefs[0]?.locator, "第8條第1項第6款（鉛作業每年監測鉛濃度1次以上，適用至2026-12-31）");
  assert.equal(recordsById.get("OFF-22200-99f7f6b82e")?.sourceRefs[0]?.locator, "第12條第2項、附表四（重鉻酸鹽監測紀錄保存30年）");

  for (const questionId of ["OFF-22200-3680de3f12", "OFF-22200-761f5bafef"]) {
    const record = recordsById.get(questionId);
    const authoredText = [record.correctReason, ...Object.values(record.optionReasons), record.keyPoint, record.examTip].join(" ");
    assert.match(authoredText, /2027-01-01.*3個月/, questionId);
    assert.doesNotMatch(authoredText, /現行.*3個月|達容許濃度時縮短為三個月/, questionId);
  }

  assert.equal(recordsById.get("OFF-22200-b8f68baf4f")?.sourceRefs[0]?.locator, "第11條第1項第1款（乙級以上化學性因子監測人員得辦理二氧化碳監測）");
  assert.match(recordsById.get("OFF-22200-d94e54e181")?.sourceRefs.find((ref) => ref.sourceId === operativeSourceId)?.locator ?? "", /第12條第2項.*粉塵.*10年/);
  assert.match(recordsById.get("OFF-22200-a75e795e8b")?.sourceRefs.find((ref) => ref.sourceId === operativeSourceId)?.locator ?? "", /第12條第2項.*粉塵.*10年/);
  assert.match(recordsById.get("OFF-22200-b7c09c6bba")?.correctReason ?? "", /題幹沿用舊制.*完成監測結果報告.*但期限未變/);
  for (const questionId of ["OFF-22200-b7c09c6bba", "OFF-22200-a75e795e8b"]) {
    const record = recordsById.get(questionId);
    const authoredText = [...Object.values(record.optionReasons), record.keyPoint].join(" ");
    assert.match(authoredText, /監測結果.*45日.*通報|45日.*監測結果.*通報|45日.*通報.*監測結果/, questionId);
    assert.doesNotMatch(authoredText, /完成監測結果報告/, questionId);
  }
});

test("batch 8 distinguishes edge-opening protection from the work-platform fallback", () => {
  const record = recordsById.get("OFF-22200-21bf3a16ab");
  assert.match(record.correctReason, /第224條.*護欄.*護蓋.*安全帶.*第225條.*安全網.*工作台.*排除計分/);
  assert.match(record.optionReasons.B, /工作台.*困難.*不是.*邊緣.*開口/);
  assert.doesNotMatch([record.correctReason, record.optionReasons.B, record.keyPoint].join(" "), /護欄或護蓋難以設置時(?:可|應)?採安全網|邊緣開口困難時(?:可|應)?採安全網/);
  assert.equal(record.sourceRefs[0].locator, "第224條第1項、第2項、第225條第1項、第2項（邊緣開口之護欄護蓋與安全帶；工作台困難時之安全網）");
});

test("batch 8 preserves the inclusive seven-percent wire-rope boundary", () => {
  const record = recordsById.get("OFF-22200-19a83ba8f4");
  assert.match(record.keyPoint, /直徑減少達7%以上/);
  assert.doesNotMatch([record.correctReason, ...Object.values(record.optionReasons), record.keyPoint, record.examTip].join(" "), /逾7%|超過7%/);
});

test("batch 8 preserves malformed source wording and gives independent option reasons", () => {
  const raw308 = officialBank.questions.find((question) => question.no === 308 && question.chapter === "wi01");
  assert.match(raw308.stem, /視機能保護措施標準/);
  assert.match(recordsById.get("OFF-22200-09185daa8b")?.correctReason ?? "", /原文.*措施.*正式名稱.*設施/);

  for (const record of authoredRecords.slice(307, 375)) {
    const question = chapter.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
  }
});

test("batch 7 registers exact primary-source versions", () => {
  assert.equal(academicSourceRegistry["osha-facilities-rules"].version, "2026-06-30（第21-3條、第57條、第116條、第185-1條至第185-4條自2027-01-01施行）");
  assert.equal(academicSourceRegistry["high-pressure-gas-safety-rules"].version, "2022-09-14（第191-1條自2023-09-14施行）");
  assert.equal(academicSourceRegistry["lifting-equipment-safety-rules"].version, "2020-08-20");
  assert.equal(academicSourceRegistry["machinery-type-verification-rules"].version, "2014-11-28");
  assert.equal(academicSourceRegistry["machinery-info-registration-rules"].version, "2020-10-16");
  assert.equal(academicSourceRegistry["machinery-supervision-rules"].version, "2026-06-25（2026-07-01施行）");
  assert.deepEqual(academicSourceRegistry["machinery-supervision-rules-2014-12-22"], {
    title: "機械設備器具監督管理辦法（2014-12-22版本）",
    url: "https://law.moj.gov.tw/LawClass/LawOldVer.aspx?lnndate=20141222&lser=001&pcode=N0060063",
    grade: "A",
    version: "2014-12-22（沿用至2026-06-30）",
    checkedAt: "2026-08-20",
    primaryOfficial: true,
    evidenceDates: ["2014-12-22"],
  });
  assert.equal(academicSourceRegistry["hazardous-chemical-assessment-rules"].version, "2014-12-31（2015-01-01施行）");
  assert.equal(academicSourceRegistry["new-chemical-registration-rules"].version, "2025-08-08");
  assert.equal(academicSourceRegistry["controlled-chemicals-rules"].version, "2014-12-31（2015-01-01施行）");
  assert.equal(academicSourceRegistry["priority-chemicals-rules"].version, "2024-06-06");
  assert.equal(academicSourceRegistry["priority-chemicals-list-2022-02-14"].version, "2022-02-14");
  assert.equal(academicSourceRegistry["priority-chemicals-rules-2021-11-05"].version, "2021-11-05（第6條至第9條自2022-04-01施行；沿用至2024-06-05）");
  assert.equal(academicSourceRegistry["organic-solvent-rules"].version, "2025-05-14（附表一自2026-07-01施行；第12條第2項、第17條第2項至第5項、第18條自2027-07-01施行）");
  assert.equal(academicSourceRegistry["specific-chemical-rules"].version, "2021-09-16");
  assert.equal(academicSourceRegistry["lead-poisoning-rules"].version, "2024-06-13");
  assert.equal(academicSourceRegistry["dust-hazard-standard"].version, "2014-06-25（修正條文自2014-07-03施行）");
  assert.equal(academicSourceRegistry["tetraalkyl-lead-rules"].version, "2022-06-29");
  assert.equal(academicSourceRegistry["high-temperature-work-rest-standard"].version, "2014-07-01（修正條文自2014-07-03施行）");
  assert.equal(academicSourceRegistry["heavy-labor-protection-standard"].version, "2014-06-30（修正條文自2014-07-03施行）");
  assert.equal(academicSourceRegistry["precision-work-vision-standard"].version, "2014-06-30（修正條文自2014-07-03施行）");
});

test("batch 7 uses exact operative locators and preserves tested units, formulas, and categories", () => {
  const expectedLocators = new Map([
    ["OFF-22200-a6b34ab560", "第4條（健康危害評估依CNS 15030）"],
    ["OFF-22200-6cf9749bd3", "第6條（至少每3年重新執行評估）"],
    ["OFF-22200-583aed009c", "第6條（增加暴露風險之變更前或變更後3個月內重評）"],
    ["OFF-22200-234e8d6155", "第8條第1項、第2項第1款（100人以上；低於容許標準二分之一者至少每3年）"],
    ["OFF-22200-6fefc6a1ce", "第7條第1項附表四（一般物質1公噸以上為標準登記）；第2項附表五（特殊用途及聚合物1至未達10公噸為簡易或少量登記）"],
    ["OFF-22200-5fd00a5627", "第28條第1款（完成標準登記滿5年得納入公告清單）"],
    ["OFF-22200-3aef5c9eab", "第13條第1項（一般有效期限5年；必要時得縮短為3年）"],
    ["OFF-22200-5ce4c780e6", "第6條第1項第3款附表三（急毒性物質第1級臨界量5公噸）"],
    ["OFF-22200-06b95f79d3", "第7條第1款（準用第2條第6款之黏接塗敷作業：密閉設備或局部排氣裝置）"],
    ["OFF-22200-ec7c9aa57c", "第22條第7款（送入或吸出空氣總量為儲槽容積3倍，或以水灌滿後全部排出）"],
    ["OFF-22200-f11911bcaf", "第32條（軟焊作業整體換氣量每人每分鐘1.67立方公尺；60人為100.2立方公尺）"],
    ["OFF-22200-db10db5bc6", "第8條第2款至第4款、第6款（儲槽開口、接地、換氣及監視）"],
    ["OFF-22200-30abb70595", "第4條（輕工作、中度工作、重工作定義）"],
    ["OFF-22200-624a428a0c", "第4條（鏟、掘、推等全身運動為重工作）"],
    ["OFF-22200-129f5625a2", "第24條（輸氣管面罩連續使用每次不得超過1小時）"],
    ["OFF-22200-297fcc9d62", "第6條第1項、第2項（黑球溫度50度以上；測定於勞工工作位置）"],
    ["OFF-22200-75d6a1d4f0", "第3條第8款、第4條（顯微鏡半導體檢驗得酌減低於1,000米燭光）"],
  ]);
  for (const [questionId, locator] of expectedLocators) {
    assert.equal(recordsById.get(questionId)?.sourceRefs[0]?.locator, locator, questionId);
  }

  assert.match(recordsById.get("OFF-22200-583aed009c")?.correctReason ?? "", /變更前.*3個月內/);
  assert.match(recordsById.get("OFF-22200-78356b54d2")?.correctReason ?? "", /5年/);
  assert.match(recordsById.get("OFF-22200-f59171af48")?.correctReason ?? "", /2年/);
  assert.match(recordsById.get("OFF-22200-5fd00a5627")?.correctReason ?? "", /5年/);
  assert.match(recordsById.get("OFF-22200-fbd9697c20")?.correctReason ?? "", /100人以上.*6個月/);

  const question284 = recordsById.get("OFF-22200-ec7c9aa57c");
  assert.match(question284?.correctReason ?? "", /空氣總量.*儲槽容積3倍/);
  assert.doesNotMatch(JSON.stringify(question284), /每分鐘|每小時|每秒|換氣能力|換氣率|流量|速率/);
  assert.doesNotMatch(recordsById.get("OFF-22200-6cf9749bd3")?.correctReason ?? "", /第6條第1項/);
  assert.doesNotMatch(recordsById.get("OFF-22200-583aed009c")?.correctReason ?? "", /第6條第2項/);
  assert.doesNotMatch(recordsById.get("OFF-22200-f11911bcaf")?.correctReason ?? "", /第32條第1款/);
});

test("batch 7 excludes every non-unique item instead of broadening a statutory condition", () => {
  const expected = new Map([
    ["OFF-22200-6fefc6a1ce", "excluded-no-valid-option"],
    ["OFF-22200-3aef5c9eab", "excluded-no-valid-option"],
    ["OFF-22200-160571351d", "excluded-no-valid-option"],
    ["OFF-22200-744ec79e7a", "excluded-no-valid-option"],
    ["OFF-22200-3f4f75e55c", "excluded-no-valid-option"],
    ["OFF-22200-ceb5a8ffa3", "excluded-no-valid-option"],
    ["OFF-22200-97f2153136", "excluded-no-valid-option"],
    ["OFF-22200-a074c1fb3b", "excluded-no-valid-option"],
  ]);

  for (const [questionId, gradingStatus] of expected) {
    const question = chapter.find((item) => item.id === questionId);
    assert.equal(question?.lawReviewStatus, "reviewed-conflict", questionId);
    assert.equal(question?.gradingStatus, gradingStatus, questionId);
    assert.equal(question?.gradable, false, questionId);
    assert.match(question?.explanationParts.conflictNote ?? "", /2026-08-20/, questionId);
  }

  assert.match(recordsById.get("OFF-22200-6fefc6a1ce")?.correctReason ?? "", /附表四.*標準登記.*附表五.*簡易登記.*少量登記.*無唯一/);
  assert.match(recordsById.get("OFF-22200-744ec79e7a")?.correctReason ?? "", /氯氣.*硫化氫.*CAS 7783-06-4.*A、D.*無唯一/);
  assert.match(recordsById.get("OFF-22200-3aef5c9eab")?.correctReason ?? "", /5年.*3年.*無唯一/);
  assert.match(recordsById.get("OFF-22200-160571351d")?.correctReason ?? "", /A.*運作行為或用途.*D.*運作者主體.*均.*重新申請/);
  assert.match(recordsById.get("OFF-22200-3f4f75e55c")?.correctReason ?? "", /現行第11條.*新增.*第13條.*未列.*取消.*無.*唯一期限/);
  assert.match(recordsById.get("OFF-22200-ceb5a8ffa3")?.correctReason ?? "", /B.*10%.*5%.*A.*附表一工作別三.*A、B.*無唯一/);
  assert.equal(recordsById.get("OFF-22200-ceb5a8ffa3")?.sourceRefs[1]?.locator, "第2條附表一工作別三（濃度超標場所及列舉鉛作業）");
  assert.match(recordsById.get("OFF-22200-97f2153136")?.correctReason ?? "", /通風不充分.*題幹.*室內.*欠缺/);
  assert.match(recordsById.get("OFF-22200-a074c1fb3b")?.correctReason ?? "", /每日至少清掃1次.*B.*D.*同樣錯誤.*無唯一/);
});

test("batch 7 adjudicates the sole pending hit and preserves malformed official wording", () => {
  const question264 = chapter[263];
  assert.equal(question264.id, "OFF-22200-9d6c4c082d");
  assert.equal(question264.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question264.gradingStatus, "gradable");
  assert.equal(question264.gradable, true);
  assert.match(question264.explanationParts.conflictNote, /2026-08-20.*2025-08-08.*第5條.*答案B/);

  const question277 = chapter[276];
  assert.equal(question277.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question277.gradingStatus, "gradable");
  assert.match(question277.explanationParts.conflictNote, /2026-08-20.*2024-06-06.*第7條.*基本資料.*第8條.*每年4月至9月.*每年1月及7月.*答案A/);

  const raw283 = officialBank.questions.find((question) => question.no === 283 && question.chapter === "wi01");
  const raw295 = officialBank.questions.find((question) => question.no === 295 && question.chapter === "wi01");
  const raw307 = officialBank.questions.find((question) => question.no === 307 && question.chapter === "wi01");
  assert.equal(raw283.options.C, "只限整体換氣裝置");
  assert.match(recordsById.get(chapter[282].id)?.optionReasons.C ?? "", /原文「整体」.*整體/);
  assert.match(raw295.stem, /整體換器裝置/);
  assert.match(recordsById.get(chapter[294].id)?.correctReason ?? "", /原文「整體換器裝置」.*整體換氣裝置/);
  assert.match(raw307.stem, /視機能保護措施標準/);
  assert.match(recordsById.get(chapter[306].id)?.correctReason ?? "", /原文.*措施.*法規名稱.*設施/);
});

test("batch 7 explanations give independent reasons and both bank and primary locators", () => {
  for (const record of authoredRecords.slice(257, 307)) {
    const question = chapter.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing official-bank locator`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary locator`);
  }
});

test("batch 6 uses exact operative article, paragraph, item, and formula locators", () => {
  const expectedLocators = new Map([
    ["OFF-22200-36363f0eda", "第31條第1款、第2款"],
    ["OFF-22200-5e59a53b04", "第29條之1第1項、第2項第1款至第9款"],
    ["OFF-22200-aa0ee0e33d", "第29條之2第1款至第5款"],
    ["OFF-22200-87ce09fa68", "第29條之5第2項（專人確認、紀錄保存3年）"],
    ["OFF-22200-023c9ac495", "第29條之6第1項（進入許可簽署、進出紀錄保存3年）"],
    ["OFF-22200-8c54da371a", "第29條之6第2項第1款至第11款"],
    ["OFF-22200-8e4173eea0", "第29條之1第1項；第29條之6第1項、第2項第10款；第29條之7第1款、第2款（限有缺氧或中毒之虞）"],
    ["OFF-22200-153312f55b", "第18條第1款至第3款（儲存能力公式）"],
    ["OFF-22200-7cceeea6c3", "第71條第1款至第3款、第5款"],
    ["OFF-22200-dc0ba41d26", "第15條（固定式起重機過捲預防裝置）"],
    ["OFF-22200-03c8b35b08", "第67條第1項（馬鞍環安全係數5以上）"],
    ["OFF-22200-ae8703aa75", "第68條第2款（直徑減少達7%以上不得使用）"],
    ["OFF-22200-89fb201020", "第97條、第100條、第101條、第104條"],
    ["OFF-22200-7f9072a7cb", "第6條第1項第1款至第4款"],
    ["OFF-22200-aea53ebc69", "第39條第1項第1款至第5款（法定主體為驗證機構）"],
    ["OFF-22200-e9a06d4098", "第3條第1項（申報者為製造者或輸入者）"],
    ["OFF-22200-a4e348fd5e", "第4條第1項第1款至第3款、第2項"],
    ["OFF-22200-7b3380b7ba", "第21條第1項第1款至第4款"],
    ["OFF-22200-ce0d3a76b2", "第4條第1項、第2項（執行及受託單位）"],
    ["OFF-22200-d227920497", "第13條第1項第1款至第6款"],
    ["OFF-22200-33e128b7cf", "第16條（2026-07-01施行版本，已刪除警察協助規定）"],
    ["OFF-22200-8eb423d78b", "第2條第1款（暴露評估定義）"],
    ["OFF-22200-a1a3b9d5fb", "第2條第2款（分級管理定義）"],
  ]);

  for (const [questionId, locator] of expectedLocators) {
    assert.equal(recordsById.get(questionId)?.sourceRefs[0]?.locator, locator, questionId);
  }
});

test("batch 6 excludes Q215 because B and C omit the Article 29-7 trigger", () => {
  const question215 = chapter[214];
  const record215 = recordsById.get(question215.id);

  assert.equal(question215.lawReviewStatus, "reviewed-conflict");
  assert.equal(question215.gradingStatus, "excluded-no-valid-option");
  assert.equal(question215.gradable, false);
  assert.match(record215.correctReason, /第29條之1.*一般.*危害.*第29條之7.*缺氧或中毒之虞.*B、C.*省略.*D.*3年.*無唯一/);
  assert.match(record215.optionReasons.B, /題幹.*有危害勞工之虞.*缺氧或中毒之虞.*省略.*過度廣泛/);
  assert.match(record215.optionReasons.C, /缺氧或中毒之虞.*前提.*省略.*不能.*一般/);
  assert.match(record215.optionReasons.D, /1年.*3年.*錯誤/);
  assert.match(record215.conflictNote, /2026-08-20.*第29條之7.*缺氧或中毒之虞.*B、C.*省略.*D.*1年.*3年.*無唯一答案/);
});

test("batch 6 excludes Q216 rather than inventing support for the b/c taxonomy", () => {
  const question216 = chapter[215];
  const record216 = recordsById.get(question216.id);

  assert.equal(question216.lawReviewStatus, "reviewed-conflict");
  assert.equal(question216.gradingStatus, "excluded-no-valid-option");
  assert.equal(question216.gradable, false);
  assert.deepEqual(record216.sourceRefs.map((ref) => ref.sourceId), ["high-pressure-gas-safety-rules", "official-bank-22200-A15"]);
  assert.match(record216.sourceRefs[0].locator, /第2條至第6條.*編章節.*一般高壓氣體.*液化石油氣.*冷凍高壓氣體/);
  assert.match(record216.correctReason, /第2條至第6條.*未.*壓縮、液化、溶解.*未.*可燃、助燃、不燃.*官方答案B.*不能.*驗證/);
  assert.match(record216.optionReasons.A, /特定.*可燃.*毒性.*重疊.*完整分類/);
  assert.match(record216.optionReasons.B, /b、c.*法條.*沒有定義.*不能.*唯一/);
  assert.match(record216.optionReasons.D, /一般高壓氣體.*液化石油氣.*冷凍高壓氣體.*可燃性氣體.*錯置/);
  assert.match(record216.conflictNote, /2026-08-20.*權威.*技術來源.*未能.*b、c.*第2條至第6條.*不載.*官方B.*排除計分/);
});

test("batch 6 excludes Q219 after applying the container formula and resolving A/D overlap", () => {
  const question219 = chapter[218];
  const record219 = recordsById.get(question219.id);

  assert.equal(question219.lawReviewStatus, "reviewed-conflict");
  assert.equal(question219.gradingStatus, "excluded-no-valid-option");
  assert.equal(question219.gradable, false);
  assert.match(record219.sourceRefs[0].locator, /第7條至第9條.*第18條第2款、第3款.*第71條第3款/);
  assert.match(record219.correctReason, /容器.*W＝V₂\/C.*C值.*未提供.*0\.9.*比重.*儲存設備.*不能.*容器/);
  assert.match(record219.optionReasons.A, /第7條.*可移動式.*第71條第3款.*固定在車輛.*容器.*不能排除/);
  assert.match(record219.optionReasons.C, /W＝V₂\/C.*C值.*無法.*二分之一/);
  assert.match(record219.optionReasons.D, /第9條.*二分之一.*C值.*無法.*唯一/);
  assert.match(record219.conflictNote, /2026-08-20.*第18條第3款.*W＝V₂\/C.*0\.9.*第2款.*錯用.*A、D.*非唯一/);
});

test("batch 6 preserves malformed official text and excludes the actor-invalid Q237", () => {
  const raw209 = officialBank.questions.find((question) => question.no === 209 && question.chapter === "wi01");
  const raw233 = officialBank.questions.find((question) => question.no === 233 && question.chapter === "wi01");
  const raw237 = officialBank.questions.find((question) => question.no === 237 && question.chapter === "wi01");
  const question237 = chapter[236];

  assert.equal(raw209.options.D, "痙孿");
  assert.equal(chapter[208].options.find((option) => option.id === "D")?.text, "痙孿");
  assert.match(recordsById.get(chapter[208].id).optionReasons.D, /原文「痙孿」.*痙攣/);
  assert.equal(raw233.options.A, "安全位置");
  assert.equal(raw233.options.D, "安裝書明書");
  assert.equal(chapter[232].options.find((option) => option.id === "A")?.text, "安全位置");
  assert.equal(chapter[232].options.find((option) => option.id === "D")?.text, "安裝書明書");
  assert.match(recordsById.get(chapter[232].id).optionReasons.A, /原文「安全位置」.*安全裝置.*安裝位置/);
  assert.match(recordsById.get(chapter[232].id).optionReasons.D, /原文「安裝書明書」.*字誤.*說明書/);
  assert.match(raw237.stem, /報驗義務人/);
  assert.equal(question237.lawReviewStatus, "reviewed-conflict");
  assert.equal(question237.gradingStatus, "excluded-no-valid-option");
  assert.equal(question237.gradable, false);
  assert.match(question237.explanationParts.correctReason, /報驗義務人.*驗證機構.*四個選項.*無法成立|四個選項.*無法成立.*報驗義務人.*驗證機構/);
  assert.match(question237.explanationParts.conflictNote, /2026-08-20.*第39條.*驗證機構.*題幹.*報驗義務人.*無有效答案/);
});

test("batch 6 grades Q252 historically and separately records deletion of police assistance", () => {
  const question252 = chapter[251];
  const record252 = recordsById.get(question252.id);

  assert.equal(question252.lawReviewStatus, "reviewed-conflict");
  assert.equal(question252.gradingStatus, "gradable");
  assert.equal(question252.gradable, true);
  assert.ok(record252.sourceRefs.some((ref) => ref.sourceId === "machinery-supervision-rules-2014-12-22" && /第16條第3項/.test(ref.locator)));
  assert.match(record252.correctReason, /歷史答案C應計分.*2026-07-01.*刪除/);
  assert.equal(question252.explanationParts.historicalGrading.basisDate, "2014-12-22");
  assert.equal(question252.explanationParts.historicalGrading.currentLawDate, "2026-07-01");
});

test("batch 6 adjudicates Q231 as a keyword false positive without changing its answer", () => {
  const question231 = chapter[230];

  assert.equal(question231.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question231.gradingStatus, "gradable");
  assert.equal(question231.gradable, true);
  assert.match(question231.explanationParts.conflictNote, /2026-08-20.*2020-08-20.*禁止.*關鍵字.*答案B/);
});

test("batch 6 explanations give independent reasons and both bank and primary locators", () => {
  for (const record of authoredRecords.slice(207, 257)) {
    const question = chapter.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing official-bank locator`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary locator`);
  }
});

test("batch 5 registers exact current primary-source versions", () => {
  assert.equal(academicSourceRegistry["process-safety-periodic-rules"].version, "2020-07-17");
  assert.equal(
    academicSourceRegistry["construction-safety-standards"].version,
    "2026-06-30（第11-2條自2027-07-01施行）",
  );
  assert.equal(
    academicSourceRegistry["hazard-communication-rules"].url,
    "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060054",
  );
  assert.equal(
    academicSourceRegistry["hazard-communication-rules"].version,
    "2018-11-09（第12條附表四自2020-01-01施行）",
  );
  assert.deepEqual(academicSourceRegistry["hazard-communication-rules-2014-06-27"], {
    title: "危害性化學品標示及通識規則（2014-06-27版本）",
    url: "https://law.moj.gov.tw/LawClass/LawOldVer.aspx?lnndate=20140627&lser=001&pcode=N0060054",
    grade: "A",
    primaryOfficial: true,
    version: "2014-06-27",
    checkedAt: "2026-08-19",
  });
  assert.equal(
    academicSourceRegistry["oxygen-deficiency-rules"].url,
    "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060020",
  );
  assert.equal(academicSourceRegistry["oxygen-deficiency-rules"].version, "2014-06-26（修正條文自2014-07-03施行）");
});

test("batch 5 uses exact operative article, paragraph, item, and table locators", () => {
  const expectedLocators = new Map([
    ["OFF-22200-6d40457b60", "第4條第1項第2款及附表二；第4條第2項第5款、第7款、第9款及附表六、附表八、附表十"],
    ["OFF-22200-1ceb40ca39", "第5條第1款、第4款至第6款"],
    ["OFF-22200-57134d6dec", "第18條第1項第2款"],
    ["OFF-22200-9e530485db", "第20條第1款、第3款、第7款"],
    ["OFF-22200-39de7fa417", "第20條第3款"],
    ["OFF-22200-7ce51d07cf", "第22條第2款"],
    ["OFF-22200-5b97de8421", "第23條第3款"],
    ["OFF-22200-d84efe9c6d", "第40條第1款；第41條第1款至第6款"],
    ["OFF-22200-1daba8a2d1", "第59條第1款"],
    ["OFF-22200-7286cc1530", "第42條第3款、第4款；第48條第3款；第53條"],
    ["OFF-22200-91a7821b0b", "第59條第5款第1目附表（框式施工架：垂直9公尺、水平8公尺）"],
    ["OFF-22200-3f9c1427d7", "第62條之1第3款"],
    ["OFF-22200-c14db2b421", "第69條第1款至第5款"],
    ["OFF-22200-0018eafb72", "第71條、第74條第1款、第75條第1項"],
    ["OFF-22200-fb04bab460", "第138條第1款"],
    ["OFF-22200-b445037788", "第131條第7款、第136條第2款、第139條第2款"],
    ["OFF-22200-d8d7a9c684", "第149條第1項、第2項第1款"],
    ["OFF-22200-8634fe8da5", "第155條第1項第6款；第157條第2款、第6款、第7款、第11款"],
    ["OFF-22200-686429b10c", "第3條第2款、第4條第1款、第4款、第7款、第9條第1項第5款"],
    ["OFF-22200-633660ce97", "第4條第2款至第4款、第6款；第5條第1項"],
    ["OFF-22200-5901b2e337", "第2條第1款、第5條第1項附表一（易燃液體）"],
    ["OFF-22200-68164e0651", "第5條第1項附表一（急毒性物質第1級至第3級：骷髏與兩根交叉骨）"],
    ["OFF-22200-17d77dd866", "第2條第1款、第5條第1項附表一（氧化性氣體、液體、固體及金屬腐蝕物）"],
    ["OFF-22200-8a3d50e56c", "第5條第1項附表一（致癌物質：健康危害圖式）"],
    ["OFF-22200-f1226b9add", "第5條第1項第1款、第2款第1目至第6目"],
    ["OFF-22200-359035ef5e", "第5條第3項"],
    ["OFF-22200-e0380222fe", "第7條"],
    ["OFF-22200-77c069a2a8", "第5條第1項附表一（加壓氣體：氣體鋼瓶）；第7條"],
    ["OFF-22200-f2efb57dfb", "第8條第4款"],
    ["OFF-22200-355bd97ffe", "第12條第1項附表四；第17條第1項第2款"],
    ["OFF-22200-59d21bc16a", "第5條第1項第2款第6目"],
    ["OFF-22200-b3f67fc8d2", "第12條第1項附表四（安全資料表16項內容）"],
    ["OFF-22200-e9e486dd67", "第15條第1項"],
    ["OFF-22200-257b50a4b4", "第18條第1項"],
    ["OFF-22200-92b30fb34c", "第2條第2項第3款、第7款、第11款"],
    ["OFF-22200-68fb6bacb0", "第2條第2項第2款第5目、第13款；第4條、第27條"],
    ["OFF-22200-ebd015fb70", "第2條第2項第5款；第18條第1項第5款、第21條、第30條"],
    ["OFF-22200-a1f0fb124b", "第2條第2項第6款、第9款；第5條第2項、第29條"],
    ["OFF-22200-6c9efc5c53", "第2條第2項第1款、第4款、第6款、第10款"],
    ["OFF-22200-a17397b422", "第2條第2項第6款；第18條第1項第5款、第22條、第30條"],
    ["OFF-22200-a41d283758", "第3條第1款"],
    ["OFF-22200-49f56735ef", "第2條第2項第6款；第10條第1項第1款、第18條第1項第5款、第31條第1款"],
    ["OFF-22200-053a05a28a", "第16條第1項"],
    ["OFF-22200-a6a2c9d61b", "第16條第2項"],
    ["OFF-22200-c1a9cf6940", "第18條第1項第1款至第5款"],
    ["OFF-22200-b6a161a321", "第26條"],
    ["OFF-22200-67354bd35c", "第2條第2項第10款、第27條、第28條"],
    ["OFF-22200-89523b3912", "第2條第2項第3款、第5條第1項但書、第20條第1款、第30條"],
    ["OFF-22200-e247628bbd", "第4條、第5條、第25條、第27條"],
    ["OFF-22200-12aeab6049", "第30條"],
  ]);

  for (const [questionId, locator] of expectedLocators) {
    assert.equal(recordsById.get(questionId)?.sourceRefs[0]?.locator, locator, questionId);
  }
});

test("batch 5 preserves verified thresholds, symbols, retention periods, and actors", () => {
  const expectedPatterns = new Map([
    ["OFF-22200-57134d6dec", /34度/],
    ["OFF-22200-39de7fa417", /2\.5公尺/],
    ["OFF-22200-7ce51d07cf", /7公尺/],
    ["OFF-22200-5b97de8421", /2,?300公斤/],
    ["OFF-22200-91a7821b0b", /垂直.*9公尺/],
    ["OFF-22200-3f9c1427d7", /3公分/],
    ["OFF-22200-d8d7a9c684", /5公尺/],
    ["OFF-22200-359035ef5e", /100毫升/],
    ["OFF-22200-b3f67fc8d2", /16項/],
    ["OFF-22200-e9e486dd67", /3年/],
    ["OFF-22200-a41d283758", /18%/],
    ["OFF-22200-a6a2c9d61b", /保存3年/],
    ["OFF-22200-12aeab6049", /1小時/],
  ]);
  for (const [questionId, pattern] of expectedPatterns) {
    assert.match(recordsById.get(questionId)?.correctReason ?? "", pattern, questionId);
  }

  assert.match(recordsById.get("OFF-22200-68164e0651")?.correctReason ?? "", /骷髏.*急毒性|急毒性.*骷髏/);
  assert.match(recordsById.get("OFF-22200-8a3d50e56c")?.correctReason ?? "", /人形.*胸|胸.*人形/);
  assert.match(recordsById.get("OFF-22200-257b50a4b4")?.correctReason ?? "", /製造者、輸入者或供應者.*中央主管機關/);
});

test("batch 5 excludes Q158 when Annex 2 controls are confused with report contents", () => {
  const question158 = chapter[157];
  assert.equal(question158.lawReviewStatus, "reviewed-conflict");
  assert.equal(question158.gradingStatus, "excluded-no-valid-option");
  assert.equal(question158.gradable, false);
  assert.match(question158.explanationParts.correctReason, /附表二.*A、B、C、D.*均未列|A、B、C、D.*均未列.*附表二/);
  assert.match(question158.explanationParts.optionReasons.B, /附表十.*報告內容.*不是.*附表二/);
  assert.match(question158.explanationParts.optionReasons.C, /附表六.*報告內容.*不是.*附表二/);
  assert.match(question158.explanationParts.optionReasons.D, /附表八.*報告內容.*不是.*附表二/);
  assert.match(question158.explanationParts.conflictNote, /2026-08-19.*附表二.*B、C、D.*第4條第2項.*唯一/);
});

test("batch 5 excludes Q170, Q180, and Q191 without broadening actors or categories", () => {
  const question170 = chapter[169];
  assert.equal(question170.lawReviewStatus, "reviewed-conflict");
  assert.equal(question170.gradingStatus, "excluded-no-valid-option");
  assert.equal(question170.gradable, false);
  assert.match(question170.explanationParts.optionReasons.A, /非操作人員.*操作人員以外之勞工.*範圍.*較廣/);
  assert.match(question170.explanationParts.optionReasons.C, /危險性機械.*檢查合格證.*未要求/);
  assert.match(question170.explanationParts.conflictNote, /2026-08-19.*A.*C.*不只一個/);

  const question180 = chapter[179];
  assert.equal(question180.lawReviewStatus, "reviewed-conflict");
  assert.equal(question180.gradingStatus, "excluded-no-valid-option");
  assert.equal(question180.gradable, false);
  assert.match(question180.explanationParts.optionReasons.C, /氧化性氣體、液體.*固體.*物理性危害/);
  assert.match(question180.explanationParts.optionReasons.D, /金屬腐蝕物.*物理性危害.*腐蝕性物質.*未限定/);
  assert.match(question180.explanationParts.conflictNote, /2026-08-19.*C.*氧化性.*D.*金屬腐蝕.*無唯一/);

  const question173 = chapter[172];
  assert.equal(question173.lawReviewStatus, "reviewed-conflict");
  assert.equal(question173.gradingStatus, "excluded-no-valid-option");
  assert.equal(question173.gradable, false);
  assert.match(question173.explanationParts.optionReasons.A, /每隔5層.*不是.*每層/);
  assert.match(question173.explanationParts.optionReasons.C, /梁與梁之間.*應設置繫條/);
  assert.match(question173.explanationParts.optionReasons.D, /上移.*不是.*沉陷/);
  assert.match(question173.explanationParts.conflictNote, /2026-08-19.*A、C、D.*錯誤.*不只一個/);

  const question191 = chapter[190];
  assert.equal(question191.lawReviewStatus, "reviewed-conflict");
  assert.equal(question191.gradingStatus, "excluded-no-valid-option");
  assert.equal(question191.gradable, false);
  assert.match(question191.explanationParts.correctReason, /雇主.*製造者、輸入者或供應者.*D.*意圖/);
  assert.match(question191.explanationParts.optionReasons.D, /製造者、輸入者或供應者.*中央主管機關.*雇主.*不成立/);
  assert.match(question191.explanationParts.conflictNote, /2026-08-19.*雇主.*製造者、輸入者或供應者.*無有效答案/);
  assert.ok(
    recordsById.get("OFF-22200-257b50a4b4")?.sourceRefs.some(
      (ref) => ref.sourceId === "hazard-communication-rules-2014-06-27" && ref.locator === "第18條第1項",
    ),
  );
});

test("batch 5 explanations give independent reasons and both bank and primary locators", () => {
  for (const record of authoredRecords.slice(157, 207)) {
    const question = chapter.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing official-bank locator`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary locator`);
  }
});

test("batch 4 uses registered primary sources and exact statutory locators", () => {
  assert.equal(academicSourceRegistry["labor-health-protection-rules"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060022");
  assert.equal(
    academicSourceRegistry["labor-health-protection-rules-2021-12-22"].url,
    "https://law.moj.gov.tw/LawClass/LawOldVer.aspx?lnndate=20211222&lser=001&pcode=N0060022",
  );
  assert.equal(
    academicSourceRegistry["labor-health-protection-rules-2021-12-22"].version,
    "2021-12-22（第2條附表一、第16條至第18條及附表九沿用至2027-12-31）",
  );
  assert.equal(academicSourceRegistry["labor-health-protection-rules-2022-08-12"], undefined);
  assert.equal(academicSourceRegistry["maternity-health-protection-rules"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060065");
  assert.equal(academicSourceRegistry["dangerous-workplace-review-rules"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0070019");
  assert.equal(academicSourceRegistry["process-safety-periodic-rules"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060071");

  const expectedLocators = new Map([
    ["OFF-22200-f60bf9d140", "第47條"],
    ["OFF-22200-0412c080c8", "第69條第4款"],
    ["OFF-22200-acf2dd52f3", "第80條第1款至第6款（紀錄保存3年）"],
    ["OFF-22200-53a8884aad", "第84條第1項至第3項"],
    ["OFF-22200-1dd385b3a4", "第15條第2項"],
    ["OFF-22200-ef23d9b1bf", "第15條第4項"],
    ["OFF-22200-c7e0812d8e", "第14條第1項、第2項"],
    ["OFF-22200-624c34f354", "第2條第1款"],
    ["OFF-22200-a724f01e42", "第2條第2款"],
    ["OFF-22200-b7710a3ed2", "第10條第3款（2015-01-01施行時門檻即為血中鉛10 μg/dl以上）"],
    ["OFF-22200-1461412264", "第14條第1項"],
    ["OFF-22200-f7a1f9f19a", "第2條第3款"],
    ["OFF-22200-4c223462bb", "第2條第4款第1目至第5目"],
    ["OFF-22200-b4fafc5ade", "第4條第1項"],
    ["OFF-22200-2fbd8b9c32", "第4條第2項"],
    ["OFF-22200-1bc52dc9da", "第4條第1項"],
    ["OFF-22200-59a450a499", "第6條第1項第1款至第5款"],
    ["OFF-22200-906328dac5", "第8條第1項"],
    ["OFF-22200-e01399a478", "第15條第2項第1款附件九"],
    ["OFF-22200-b8c2139941", "第15條第3項"],
    ["OFF-22200-edc7241bdc", "第16條第1項"],
    ["OFF-22200-5193e3bba2", "第19條第2項"],
    ["OFF-22200-7aae1f01b1", "第20條第1項、第3項附件十六"],
    ["OFF-22200-2108bb12ab", "第2條第1款、第2款"],
    ["OFF-22200-11d0324617", "第3條第2項"],
  ]);
  for (const [questionId, locator] of expectedLocators) {
    assert.equal(recordsById.get(questionId).sourceRefs[0].locator, locator, questionId);
  }
});

test("batch 4 verifies tested hours, staffing, retention, area, span, and review periods", () => {
  const expectedPatterns = new Map([
    ["OFF-22200-acf2dd52f3", /3年/],
    ["OFF-22200-8d4c9406dd", /18小時/],
    ["OFF-22200-eb62f8bdcc", /18小時/],
    ["OFF-22200-9515c6cad8", /16小時/],
    ["OFF-22200-cabb73651c", /五分之一|1\/5/],
    ["OFF-22200-d638c92e87", /6,?000人/],
    ["OFF-22200-7a5641c471", /300人/],
    ["OFF-22200-ef23d9b1bf", /6名|6人/],
    ["OFF-22200-c7e0812d8e", /3年/],
    ["OFF-22200-a724f01e42", /1年|一年/],
    ["OFF-22200-f7a1f9f19a", /500平方公尺/],
    ["OFF-22200-4c223462bb", /75公尺/],
    ["OFF-22200-b4fafc5ade", /30日/],
    ["OFF-22200-2fbd8b9c32", /45日/],
    ["OFF-22200-906328dac5", /5年/],
    ["OFF-22200-b8c2139941", /45日/],
    ["OFF-22200-5193e3bba2", /30日/],
  ]);
  for (const [questionId, pattern] of expectedPatterns) {
    assert.match(recordsById.get(questionId).correctReason, pattern, questionId);
  }
});

test("batch 4 excludes Q142 because every option was true historically and remains true", () => {
  const question = chapter.find((item) => item.id === "OFF-22200-b7710a3ed2");
  assert.equal(question.lawReviewStatus, "reviewed-conflict");
  assert.equal(question.gradingStatus, "excluded-no-valid-option");
  assert.equal(question.gradable, false);
  assert.match(question.explanationParts.optionReasons.D, /10.*20|20.*10/);
  assert.match(question.explanationParts.conflictNote, /2014-12-30.*10.*歷史法.*現行法.*始終無唯一錯誤項/);
});

test("batch 4 excludes Q112 because the prompt does not exclude the five-worker Class D exception", () => {
  const question112 = chapter.find((item) => item.id === "OFF-22200-cb5ed3e33c");
  assert.equal(question112.lawReviewStatus, "reviewed-conflict");
  assert.equal(question112.gradingStatus, "excluded-no-valid-option");
  assert.match(question112.explanationParts.optionReasons.D, /第二類、第三類.*5人以下.*丁種/);
  assert.match(question112.explanationParts.conflictNote, /2026-08-19.*C與D均可能成立/);
});

test("batch 4 distinguishes Q126 employer training duty from training-unit retention", () => {
  const rawQuestion = officialBank.questions.find((question) => question.no === 126 && question.chapter === "wi01");
  const question = chapter.find((item) => item.id === "OFF-22200-8fe12cd8ed");
  const record = recordsById.get("OFF-22200-8fe12cd8ed");

  assert.equal(
    rawQuestion.stem,
    "依職業安全衛生教育訓練規則規定，雇主對新僱勞工或在職勞工於變更工作前，應使其接受適於各該工作必要之安全衛生教育訓練，並應將計畫、受訓人員名冊、簽到紀錄、課程內容等實施資料保存幾年？",
  );
  assert.match(record.correctReason, /第17條第1項.*雇主.*新僱.*變更工作.*接受/);
  assert.match(record.correctReason, /第31條第1項.*訓練單位.*第17條.*第18條.*保存3年/);
  assert.match(record.optionReasons.C, /訓練單位.*第17條.*第18條.*保存3年/);
  assert.match(record.keyPoint, /第17條.*雇主.*受訓.*第31條.*訓練單位.*保存.*3年/);
  assert.doesNotMatch(record.correctReason, /第31條[^。；]*雇主[^。；]*保存|第31條[^。；]*保存[^。；]*雇主/);
  assert.equal(
    record.sourceRefs[0].locator,
    "第17條第1項（雇主使新僱或變更工作勞工接受訓練）；第31條第1項（辦理第17條、第18條訓練之訓練單位保存實施資料3年）",
  );
  assert.equal(question.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question.gradingStatus, "gradable");
  assert.equal(question.gradable, true);
  assert.match(question.explanationParts.conflictNote, /2026-08-19.*第17條.*雇主.*第31條.*訓練單位.*題幹.*並應.*主體.*不精確.*只問年數.*3年.*答案C/);
});

test("batch 4 preserves Q128 option B and excludes the non-unique malformed option set", () => {
  const rawQuestion = officialBank.questions.find((question) => question.no === 128 && question.chapter === "wi01");
  const question = chapter.find((item) => item.id === "OFF-22200-9d08be3392");
  const record = recordsById.get(question.id);

  assert.equal(officialBank.sourceUrl, "https://owinform.wdasec.gov.tw/owInform/DLowFile/222002A15.pdf");
  assert.equal(officialBank.sourceHash, "ccbae28d371809df");
  assert.equal(rawQuestion.options.B, "職業之年齡");
  assert.equal(question.options.find((option) => option.id === "B").text, "職業之年齡");
  assert.match(record.optionReasons.B, /原文「職業之年齡」.*語意/);
  assert.match(record.optionReasons.B, /「職業之年齡」不是「勞工之年齡」/);
  assert.equal(record.sourceRefs[0].sourceId, "labor-health-protection-rules-2021-12-22");
  assert.equal(
    record.sourceRefs[0].locator,
    "第16條第1項、第17條第1項第1款至第3款、第18條第1項、第2項（現行至2027-12-31）",
  );
  assert.equal(question.lawReviewStatus, "reviewed-conflict");
  assert.equal(question.gradingStatus, "excluded-no-valid-option");
  assert.equal(question.gradable, false);
  assert.match(question.explanationParts.conflictNote, /2026-08-19.*B與D均可能成立.*2021-12-22版本.*第16條至第18條.*2027-12-31.*2028-01-01/);
});

test("batch 4 cites operative Article 16 Table 9 for Q136", () => {
  const record = recordsById.get("OFF-22200-9925c093e4");

  assert.equal(record.sourceRefs[0].sourceId, "labor-health-protection-rules-2021-12-22");
  assert.equal(record.sourceRefs[0].locator, "第16條第1項附表九（現行至2027-12-31）");
  assert.match(record.correctReason, /第16條附表九/);
  assert.doesNotMatch(`${record.correctReason}\n${record.examTip}\n${record.conflictNote}`, /舊第14條|附表八/);
});

test("batch 4 adjudicates Q137 under the health-rule transition", () => {
  const question = chapter.find((item) => item.id === "OFF-22200-5705c3f95e");

  assert.equal(question.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question.gradingStatus, "gradable");
  assert.equal(question.gradable, true);
  assert.equal(question.explanationParts.sourceRefs[0].sourceId, "labor-health-protection-rules-2021-12-22");
  assert.equal(question.explanationParts.sourceRefs[0].locator, "第16條第1項附表九（現行至2027-12-31）");
  assert.match(question.explanationParts.conflictNote, /2026-08-19.*舊第16條.*附表九.*2027-12-31.*新第16條.*2028-01-01.*答案D/);
});

test("batch 4 adjudicates Q138 under the health-rule transition", () => {
  const question = chapter.find((item) => item.id === "OFF-22200-4114c4b97b");

  assert.equal(question.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question.gradingStatus, "gradable");
  assert.equal(question.gradable, true);
  assert.equal(question.explanationParts.sourceRefs[0].sourceId, "labor-health-protection-rules-2021-12-22");
  assert.equal(question.explanationParts.sourceRefs[0].locator, "第16條第1項附表九（現行至2027-12-31）");
  assert.match(question.explanationParts.conflictNote, /2026-08-19.*舊第16條.*附表九.*2027-12-31.*新第16條.*2028-01-01.*答案B/);
});

test("batch 4 has no references to the nonexistent 2022-08-12 health-rules version", () => {
  for (const record of authoredRecords.slice(107, 157)) {
    assert.equal(
      record.sourceRefs.some((ref) => ref.sourceId === "labor-health-protection-rules-2022-08-12"),
      false,
      record.questionId,
    );
  }
});

test("batch 4 explanations give independent reasons and both bank and primary locators", () => {
  for (const record of authoredRecords.slice(107, 157)) {
    const question = chapter.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing official-bank locator`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary locator`);
  }
});

test("batch 3 uses exact current-law locators instead of fabricated item numbers", () => {
  assert.equal(recordsById.get("OFF-22200-47d0def3ba").sourceRefs[1].locator, "第4條");
  assert.match(recordsById.get("OFF-22200-17795d7cd9").optionReasons.C, /第4款/);
  assert.equal(recordsById.get("OFF-22200-17795d7cd9").sourceRefs[0].locator, "第29條第1項第1款、第2款、第4款");

  const question33 = recordsById.get("OFF-22200-5103099110");
  assert.match(question33.sourceRefs.find((ref) => ref.sourceId === "osha-training-rules")?.locator ?? "", /第12條第1項/);
  assert.equal(
    academicSourceRegistry["hazardous-machinery-inspection-rules"].url,
    "https://law.moj.gov.tw/LawClass/LawOldVer.aspx?lnndate=20161121&lser=001&pcode=N0060039",
  );
  assert.equal(
    academicSourceRegistry["hazardous-machinery-inspection-rules-future"]?.url ?? "",
    "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060039",
  );
  assert.match(
    question33.sourceRefs.find((ref) => ref.sourceId === "hazardous-machinery-inspection-rules-future")?.locator ?? "",
    /第3條.*第168條.*2026-12-23/,
  );

  assert.equal(recordsById.get("OFF-22200-0c45542260").sourceRefs[0].locator, "第3條（高壓、特高壓定義）");
  assert.equal(recordsById.get("OFF-22200-1c6e82dabe").sourceRefs[0].locator, "第3條（特高壓定義）");
  assert.equal(recordsById.get("OFF-22200-0251d96159").sourceRefs[0].locator, "第37條第2款、第4款、第5款");
  assert.equal(recordsById.get("OFF-22200-1704984927").sourceRefs[0].locator, "第37條第3款、第7款、第8款");
  assert.equal(recordsById.get("OFF-22200-6ae638279c").sourceRefs[0].locator, "第155條（40公斤以上條款）");
  assert.equal(recordsById.get("OFF-22200-b636ff9ace").sourceRefs[0].locator, "第155條（500公斤以上條款）");
  assert.equal(
    recordsById.get("OFF-22200-2deeeafba1").sourceRefs[0].locator,
    "第39條第1項至第5項（2026-07-01施行）",
  );

  assert.equal(
    academicSourceRegistry["osha-management-measures"].url,
    "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060027",
  );
  assert.equal(
    academicSourceRegistry["construction-safety-standards"].url,
    "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0060014",
  );
  assert.equal(recordsById.get("OFF-22200-63db0f569d").sourceRefs[0].locator, "第228條");
  assert.equal(recordsById.get("OFF-22200-ae00b0b682").sourceRefs[0].locator, "第190條第2款、第4款、第8款、第10款");
  assert.equal(recordsById.get("OFF-22200-f0e4e84b88").sourceRefs[0].locator, "第190條第2款");
  assert.equal(recordsById.get("OFF-22200-186cba54b0").sourceRefs[0].locator, "第243條第1款至第3款");
  assert.equal(recordsById.get("OFF-22200-08776a0d19").sourceRefs[0].locator, "第260條第1項第1款附表（超過66千伏至77千伏：60公分）");
  assert.equal(recordsById.get("OFF-22200-53c545184c").sourceRefs[0].locator, "第300條第1款第3目");
  assert.equal(recordsById.get("OFF-22200-555e25375f").sourceRefs[0].locator, "第300條第1款（衝擊性噪音峰值140分貝）");
  assert.equal(recordsById.get("OFF-22200-76d3dff67b").sourceRefs[0].locator, "第300條第4款");
  assert.equal(recordsById.get("OFF-22200-f5ba1f9eec").sourceRefs[0].locator, "第322條第10款");
  assert.equal(recordsById.get("OFF-22200-aa0a8d4d76").sourceRefs[0].locator, "第3條附表二（第二類事業，100人以上未滿300人）");
  assert.equal(recordsById.get("OFF-22200-ee308a17c0").sourceRefs[0].locator, "第39條");
  assert.equal(
    recordsById.get("OFF-22200-6c7c61b70d").sourceRefs[0].locator,
    "第26條、第39條、第43條、第63條（各設備檢查週期）",
  );
  assert.doesNotMatch(recordsById.get("OFF-22200-6c7c61b70d").optionReasons.C, /第45條之一/);
  assert.equal(recordsById.get("OFF-22200-4b281a26ad").sourceRefs[1].locator, "第42條第7款");
  assert.equal(
    academicSourceRegistry["osha-management-measures-2011-01-14"].url,
    "https://law.moj.gov.tw/LawClass/LawOldVer.aspx?lnndate=20110114&lser=001&pcode=N0060027",
  );
});

test("batch 3 adjudicates amendments separately from source deletion", () => {
  const question33 = chapter.find((question) => question.id === "OFF-22200-5103099110");
  assert.equal(question33.lawReviewStatus, "reviewed-conflict");
  assert.equal(question33.gradingStatus, "excluded-no-valid-option");
  assert.match(question33.explanationParts.correctReason, /斯達卡式.*1公噸|1公噸.*斯達卡式/);
  assert.match(question33.explanationParts.conflictNote, /2026-12-23.*塔式起重機|塔式起重機.*2026-12-23/);

  const question35 = chapter.find((question) => question.id === "OFF-22200-f290078acd");
  assert.equal(question35.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question35.gradingStatus, "excluded-source-deleted");
  assert.match(question35.explanationParts.correctReason, /現行.*B.*(?:仍|依然).*正確|B.*現行.*(?:仍|依然).*正確/);

  const question42 = chapter.find((question) => question.id === "OFF-22200-2deeeafba1");
  assert.equal(question42.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question42.gradingStatus, "gradable");
  assert.match(question42.explanationParts.conflictNote, /2026-07-01/);

  const question91 = chapter.find((question) => question.id === "OFF-22200-63116f8a09");
  assert.equal(question91.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question91.gradingStatus, "gradable");
  assert.match(question91.explanationParts.keyPoint, /附表二.*100人/);
  assert.match(question91.explanationParts.keyPoint, /5人以下.*丁種|丁種.*5人以下/);

  const question95 = chapter.find((question) => question.id === "OFF-22200-901bd63bce");
  assert.equal(question95.lawReviewStatus, "reviewed-no-conflict");
  assert.equal(question95.gradingStatus, "gradable");
  assert.equal(
    question95.explanationParts.sourceRefs.find((ref) => ref.sourceId === "osha-management-measures-2011-01-14")?.locator,
    "第7條（高考工業衛生、普考工業安全資格）",
  );

  const question75 = chapter.find((question) => question.id === "OFF-22200-186cba54b0");
  assert.equal(question75.lawReviewStatus, "reviewed-conflict");
  assert.equal(question75.gradingStatus, "excluded-no-valid-option");
  assert.match(question75.explanationParts.optionReasons.A, /臨時用電設備/);
  assert.match(question75.explanationParts.conflictNote, /臨時用電設備.*唯一|唯一.*臨時用電設備/);

  const question106 = chapter.find((question) => question.id === "OFF-22200-4b281a26ad");
  assert.equal(question106.lawReviewStatus, "reviewed-conflict");
  assert.equal(question106.gradingStatus, "excluded-no-valid-option");
  assert.match(question106.explanationParts.optionReasons.B, /未規定.*極富經驗之工程人員|極富經驗之工程人員.*未規定/);
  assert.match(question106.explanationParts.conflictNote, /第42條第7款.*未規定.*極富經驗之工程人員/);

  const question100 = chapter.find((question) => question.id === "OFF-22200-65ac96940d");
  assert.equal(question100.lawReviewStatus, "reviewed-conflict");
  assert.equal(question100.gradingStatus, "gradable");
  assert.equal(question100.explanationParts.historicalGrading.basisDate, "2016-02-19");
  assert.match(question100.explanationParts.conflictNote, /2020-09-24.*CNS 45001|CNS 45001.*2020-09-24/);
});

test("batch 3 explanations preserve statutory modal and liability scope", () => {
  const question39 = recordsById.get("OFF-22200-664ce2c3a5");
  assert.match(question39.correctReason, /得.*召開/);
  assert.doesNotMatch(question39.correctReason, /促進國家發展|應召開/);

  const question41 = recordsById.get("OFF-22200-161616367c");
  assert.match(question41.optionReasons.A, /第38條/);
  assert.doesNotMatch(question41.optionReasons.D, /第51條/);

  const question45 = recordsById.get("OFF-22200-35123c087c");
  assert.match(question45.optionReasons.B, /連帶.*職業災害補償/);
  assert.match(question45.optionReasons.B, /求償/);

  const question46 = recordsById.get("OFF-22200-b63d3294e3");
  assert.match(question46.correctReason, /中央.*部.*主管院/);
  assert.doesNotMatch(question46.correctReason, /總處|中央各院|、院/);

  assert.doesNotMatch(recordsById.get("OFF-22200-6ae638279c").correctReason, /第155條第1款/);
  assert.doesNotMatch(recordsById.get("OFF-22200-b636ff9ace").correctReason, /第155條第2款/);
});

test("batch 3 explanations preserve verified thresholds and independent option reasoning", () => {
  assert.match(recordsById.get("OFF-22200-63db0f569d").correctReason, /1\.5公尺/);
  assert.match(recordsById.get("OFF-22200-0114ba91b1").correctReason, /24伏特/);
  assert.match(recordsById.get("OFF-22200-65cad0a898").correctReason, /60公分/);
  assert.match(recordsById.get("OFF-22200-53c545184c").correctReason, /5分貝/);
  assert.match(recordsById.get("OFF-22200-555e25375f").correctReason, /140分貝/);
  assert.match(recordsById.get("OFF-22200-0b04b15ba0").correctReason, /二十分之一|1\/20/);
  assert.match(recordsById.get("OFF-22200-dd11c50cde").correctReason, /300米燭光/);
  assert.match(recordsById.get("OFF-22200-b25c12583c").correctReason, /未滿30人/);
  assert.match(recordsById.get("OFF-22200-c8f43cabb5").correctReason, /7人以上/);
  assert.match(recordsById.get("OFF-22200-1fe15684da").correctReason, /三分之一以上/);
  assert.match(recordsById.get("OFF-22200-fa70241d38").correctReason, /每3個月/);
  assert.match(recordsById.get("OFF-22200-5384669388").correctReason, /每週/);

  for (const record of authoredRecords.slice(67, 107)) {
    const question = chapter.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing official-bank locator`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing substantive locator`);
  }
});

test("all 375 chapter-one questions have valid full-v2 explanations", () => {
  assert.equal(chapter.length, 375);

  const incomplete = chapter.filter((question) => question.explanationStatus !== "full-v2");
  assert.deepEqual(
    incomplete.map((question) => question.id),
    [],
    `missing full-v2 explanations:\n${incomplete.map((question) => question.id).join("\n")}`,
  );

  for (const question of chapter) {
    const validation = validateFullExplanation(question, question.explanationParts, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
  }
});

test("chapter-one keyword hits are individually adjudicated before entering formal exams", () => {
  const pending = chapter.filter((question) => question.lawReviewStatus === "pending-2026");
  assert.deepEqual(
    pending.map((question) => question.id),
    [],
    `pending 2026 review:\n${pending.map((question) => question.id).join("\n")}`,
  );

  for (const question of chapter.filter((item) => item.lawReviewStatus === "reviewed-conflict")) {
    if (question.gradingStatus === "gradable") {
      assert.ok(question.explanationParts.historicalGrading, question.id);
    } else {
      assert.match(question.gradingStatus, /^excluded-/, question.id);
    }
    assert.match(question.explanationParts.conflictNote, /\b20\d{2}-\d{2}-\d{2}\b/, question.id);
  }
  for (const question of chapter.filter((item) => item.lawReviewStatus === "reviewed-no-conflict")) {
    if (question.sourceStatus === "deleted") {
      assert.equal(question.gradingStatus, "excluded-source-deleted", question.id);
      assert.equal(question.gradable, false, question.id);
    } else {
      assert.equal(question.gradingStatus, "gradable", question.id);
      assert.equal(question.gradable, true, question.id);
    }
  }
});
