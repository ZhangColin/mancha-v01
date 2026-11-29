"use client";

import { useMemo, useState } from "react";
import {
  ACCEPTANCE_ATTESTATION_VERSION,
  ACCEPTANCE_CHECK_LABELS,
  ACCEPTANCE_RUN_CHECKLISTS,
  ACCEPTANCE_RUN_LABELS,
  MOBILE_FULL_FLOW_TARGET,
  OFFLINE_WEAK_NETWORK_TARGET,
  REWARD_VIDEO_TARGETS,
  acceptanceRunOutcome,
  type AcceptanceLedgerResponse,
  type AcceptanceRunRecord,
  type AcceptanceRunType,
} from "../acceptance-run-contract";
import { summarizeAcceptanceRuns } from "../acceptance-gate";

type Props = {
  records: AcceptanceRunRecord[];
  ledgerState: "loading" | "connected" | "unavailable";
  onRecordsChange: (records: AcceptanceRunRecord[]) => void;
};

type RunDraft = {
  runType: AcceptanceRunType;
  targetId: string;
  testerId: string;
  deviceLabel: string;
  viewportWidth: number | null;
  checks: Record<string, boolean>;
  notes: string;
};

function emptyChecks(runType: AcceptanceRunType) {
  return Object.fromEntries(
    ACCEPTANCE_RUN_CHECKLISTS[runType].map((key) => [key, false]),
  );
}

function initialDraft(): RunDraft {
  return {
    runType: "mobile_full_flow",
    targetId: MOBILE_FULL_FLOW_TARGET,
    testerId: "",
    deviceLabel: "",
    viewportWidth: null,
    checks: emptyChecks("mobile_full_flow"),
    notes: "",
  };
}

function targetOptions(runType: AcceptanceRunType) {
  if (runType === "mobile_full_flow") return [MOBILE_FULL_FLOW_TARGET];
  if (runType === "reward_video_av") return [...REWARD_VIDEO_TARGETS];
  return [OFFLINE_WEAK_NETWORK_TARGET];
}

export default function AcceptanceRunPanel({ records, ledgerState, onRecordsChange }: Props) {
  const [draft, setDraft] = useState<RunDraft>(initialDraft);
  const [attested, setAttested] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const options = useMemo(
    () => targetOptions(draft.runType),
    [draft.runType],
  );
  const effectiveTargetId = options.includes(draft.targetId)
    ? draft.targetId
    : options[0] ?? "";

  const acceptanceSummary = useMemo(() => summarizeAcceptanceRuns(records), [records]);
  const outcome = acceptanceRunOutcome(draft.runType, draft.checks);
  const draftValid = Boolean(
    effectiveTargetId
    && draft.testerId.trim()
    && draft.deviceLabel.trim()
    && draft.viewportWidth !== null
    && draft.viewportWidth >= 360
    && draft.viewportWidth <= 430
    && (outcome === "passed" || draft.notes.trim().length >= 3),
  );

  function selectRunType(runType: AcceptanceRunType) {
    const nextOptions = targetOptions(runType);
    setDraft((current) => ({
      ...current,
      runType,
      targetId: nextOptions[0] ?? "",
      checks: emptyChecks(runType),
      notes: "",
    }));
    setAttested(false);
  }

  async function saveRun() {
    if (!draftValid || !attested || ledgerState !== "connected") return;
    setSaving(true);
    try {
      const response = await fetch("/api/acceptance-ledger", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          run: {
            ...draft,
            targetId: effectiveTargetId,
            runId: crypto.randomUUID(),
            viewportWidth: draft.viewportWidth,
          },
          attestation: {
            confirmed: true,
            version: ACCEPTANCE_ATTESTATION_VERSION,
          },
        }),
      });
      const payload = await response.json() as AcceptanceLedgerResponse & { error?: string };
      if (!response.ok || !payload.records) throw new Error(payload.error ?? "save failed");
      onRecordsChange(payload.records);
      setNotice(`人工验收运行已追加：${ACCEPTANCE_RUN_LABELS[draft.runType]} · ${outcome === "passed" ? "通过" : "失败"}。失败记录不会被隐藏或覆盖。`);
      setDraft((current) => ({
        ...current,
        checks: emptyChecks(current.runType),
        notes: "",
      }));
      setAttested(false);
    } catch {
      setNotice("验收运行未写入项目台账；当前表单不能作为验收证据，请检查字段或服务后重试。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="qa-playtest-panel qa-acceptance-panel">
      <div className="qa-panel-heading">
        <div>
          <span>跨项人工验收</span>
          <h2>真机/窄屏、音画边界与弱网恢复</h2>
        </div>
        <strong>{records.length} 条不可变记录</strong>
      </div>
      <div className={`qa-ledger-state is-${ledgerState === "connected" ? "connected" : ledgerState === "loading" ? "loading" : "local_fallback"}`}>
        {notice || (ledgerState === "connected"
          ? `项目跨项验收台账已连接 · ${records.length}/200 条不可变记录`
          : ledgerState === "loading"
            ? "正在连接项目跨项验收台账"
            : "项目跨项验收台账不可用；本页不会把未保存内容计作验收证据")}
      </div>
      <div className="qa-acceptance-summary">
        <article>
          <span>窄屏全流程通过</span>
          <strong>{acceptanceSummary.mobileFullFlowPassed ? "1/1" : "0/1"}</strong>
          <small>须由真人在 360–430 px 完整操作</small>
        </article>
        <article>
          <span>奖励视频音画通过</span>
          <strong>{acceptanceSummary.rewardVideoPassedTargets.length}/3</strong>
          <small>三段都要独立检查画面与声音边界</small>
        </article>
        <article>
          <span>离线/弱网通过</span>
          <strong>{acceptanceSummary.offlineWeakNetworkPassed ? "1/1" : "0/1"}</strong>
          <small>必须包含真实断网与恢复重试</small>
        </article>
      </div>
      <div className="qa-acceptance-form">
        <label>
          验收类型
          <select
            value={draft.runType}
            onChange={(event) => selectRunType(event.target.value as AcceptanceRunType)}
          >
            {Object.entries(ACCEPTANCE_RUN_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          验收对象
          <select
            value={effectiveTargetId}
            onChange={(event) => setDraft((current) => ({ ...current, targetId: event.target.value }))}
          >
            {options.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label>
          测试者标识
          <input
            value={draft.testerId}
            onChange={(event) => setDraft((current) => ({ ...current, testerId: event.target.value }))}
            placeholder="填写内部匿名标识，不填姓名或联系方式"
          />
        </label>
        <label>
          设备/浏览器说明
          <input
            value={draft.deviceLabel}
            onChange={(event) => setDraft((current) => ({ ...current, deviceLabel: event.target.value }))}
            placeholder="例如 iPhone 15 Safari，或 Chrome 等效窄屏"
          />
        </label>
        <label>
          实际视口宽度（CSS px）
          <input
            type="number"
            min="360"
            max="430"
            step="1"
            value={draft.viewportWidth ?? ""}
            onChange={(event) => setDraft((current) => ({
              ...current,
              viewportWidth: event.target.value === "" ? null : Number(event.target.value),
            }))}
            placeholder="360–430"
          />
        </label>
      </div>
      <fieldset className="qa-acceptance-checklist">
        <legend>{ACCEPTANCE_RUN_LABELS[draft.runType]}检查项</legend>
        {ACCEPTANCE_RUN_CHECKLISTS[draft.runType].map((key) => (
          <label key={key} className="qa-check-row">
            <input
              type="checkbox"
              checked={draft.checks[key] === true}
              onChange={(event) => setDraft((current) => ({
                ...current,
                checks: { ...current.checks, [key]: event.target.checked },
              }))}
            />
            <span>{ACCEPTANCE_CHECK_LABELS[key]}</span>
          </label>
        ))}
      </fieldset>
      <label className="qa-acceptance-notes">
        观察与失败说明
        <textarea
          rows={3}
          maxLength={1000}
          value={draft.notes}
          onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
          placeholder={outcome === "failed" ? "存在未通过项时必须说明复现现象（至少 3 个字）" : "可选：记录机型、网络限制方式与观察结果"}
        />
      </label>
      <label className="qa-playtest-attestation">
        <input
          type="checkbox"
          checked={attested}
          onChange={(event) => setAttested(event.target.checked)}
        />
        <span>我确认这是由真实人员手工执行的本次验收，不是自动化、演示或合成记录；未勾选项代表实际未通过。</span>
      </label>
      <div className="qa-review-actions">
        <button
          type="button"
          className="primary-button"
          disabled={!draftValid || !attested || ledgerState !== "connected" || saving}
          onClick={saveRun}
        >
          {saving ? "正在追加项目验收记录…" : `追加${outcome === "passed" ? "通过" : "失败"}记录到项目台账`}
        </button>
      </div>
      <p>台账只允许追加，不提供覆盖或删除；它证明人工验收发生过，但不会修改《星火仓》生产审核、游戏素材发行权或公开发布门禁。</p>
      {records.length > 0 && (
        <div className="qa-acceptance-history" aria-label="最近跨项人工验收记录">
          {records.slice(0, 6).map((record) => (
            <article key={record.runId} className={`is-${record.outcome}`}>
              <strong>{record.outcome === "passed" ? "通过" : "失败"} · {ACCEPTANCE_RUN_LABELS[record.runType]}</strong>
              <span>{record.targetId} · {record.viewportWidth}px · {record.deviceLabel}</span>
              <small>{record.testerId} · {new Date(record.createdAt).toLocaleString("zh-CN")}</small>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
