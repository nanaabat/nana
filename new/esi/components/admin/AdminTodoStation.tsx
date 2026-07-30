"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  OPS_TODO_CATEGORIES,
  isOpsStageCategory,
  type OpsTodoCategory,
  type OpsTodoStatus,
} from "@/lib/db/ops-todos";
import {
  OPS_PRODUCT_STAGES,
  centsToDollarInput,
  dollarsToCents,
  type OpsCompanyTargets,
  type OpsProductStageId,
} from "@/lib/db/ops-targets";
import type { OpsTodoFeedItem } from "@/lib/admin/ops-todo-types";
import {
  formatOpsTodoPeriodLabel,
  isOpsTodoUndated,
  normalizeAnchorDate,
  opsTodoPeriodRange,
  shiftOpsTodoAnchor,
  type OpsTodoPeriod,
} from "@/lib/admin/ops-todo-period";
import "@/app/admin-analytics.css";
import "@/app/admin-todo-station.css";
import "@/app/admin-calendar.css";

type Props = {
  adminEmail: string;
};

const PERIOD_VIEWS: OpsTodoPeriod[] = ["day", "week", "month"];

const STATUS_LABEL: Record<OpsTodoStatus, string> = {
  todo: "To do",
  doing: "Doing",
  done: "Done",
};

const STAGE_CAT_IDS = new Set(
  OPS_PRODUCT_STAGES.map((s) => s.category as OpsTodoCategory),
);

const WORK_CATEGORIES = OPS_TODO_CATEGORIES.filter((c) => !STAGE_CAT_IDS.has(c.id));

function parsePrepRef(ref: string | null): { bookingId: string; prepItemId: string } | null {
  if (!ref?.startsWith("prep:")) return null;
  const rest = ref.slice("prep:".length);
  const idx = rest.lastIndexOf(":");
  if (idx <= 0) return null;
  return { bookingId: rest.slice(0, idx), prepItemId: rest.slice(idx + 1) };
}

function TodoItemCard({
  item,
  busy,
  onStatus,
  onDelete,
}: {
  item: OpsTodoFeedItem;
  busy: boolean;
  onStatus: (item: OpsTodoFeedItem, status: OpsTodoStatus) => void;
  onDelete: (item: OpsTodoFeedItem) => void;
}) {
  return (
    <li
      className={`esi-todo-station__item is-${item.status}${
        item.origin === "projected" ? " is-projected" : ""
      }`}
    >
      <div className="esi-todo-station__item-main">
        <div className="esi-todo-station__badges">
          {item.kind_label ? (
            <span className="esi-todo-station__badge">{item.kind_label}</span>
          ) : null}
          {item.origin === "projected" ? (
            <span className="esi-todo-station__badge is-cal">Calendar</span>
          ) : null}
          {item.host_env ? (
            <span className="esi-todo-station__badge is-host">
              {item.host_env === "esi_test" ? "esi-test" : item.host_env}
            </span>
          ) : null}
        </div>
        <strong>{item.title}</strong>
        {item.due_on ? (
          <span className="esi-todo-station__due">Due {item.due_on}</span>
        ) : null}
        {item.notes ? (
          <p className="esi-todo-station__item-notes">{item.notes}</p>
        ) : null}
        {item.href ? (
          <a className="esi-todo-station__link" href={item.href}>
            Open linked view
          </a>
        ) : null}
      </div>
      <div className="esi-todo-station__item-actions">
        {item.origin === "stored" || parsePrepRef(item.source_ref) ? (
          <select
            className="esi-todo-station__status"
            value={item.status}
            disabled={busy}
            aria-label={`Status for ${item.title}`}
            onChange={(e) => onStatus(item, e.target.value as OpsTodoStatus)}
          >
            {(Object.keys(STATUS_LABEL) as OpsTodoStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        ) : (
          <span className="esi-todo-station__due">Read-only</span>
        )}
        {item.origin === "stored" ? (
          <button
            type="button"
            className="esi-todo-station__delete"
            disabled={busy}
            onClick={() => onDelete(item)}
          >
            Delete
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function AdminTodoStation({ adminEmail }: Props) {
  const [todos, setTodos] = useState<OpsTodoFeedItem[]>([]);
  const [targets, setTargets] = useState<OpsCompanyTargets | null>(null);
  const [includeDone, setIncludeDone] = useState(false);
  const [period, setPeriod] = useState<OpsTodoPeriod>("day");
  const [anchor, setAnchor] = useState(() => normalizeAnchorDate());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<OpsTodoCategory>("mvp_today");
  const [notes, setNotes] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [timeEt, setTimeEt] = useState("09:00");
  const [stageTrio, setStageTrio] = useState(true);
  const [recordIssueCare, setRecordIssueCare] = useState(false);
  const [expandedStage, setExpandedStage] = useState<OpsProductStageId>("mvp");
  const [fundingTarget, setFundingTarget] = useState("0");
  const [fundingRaised, setFundingRaised] = useState("0");
  const [incomeTarget, setIncomeTarget] = useState("0");
  const [incomeCurrent, setIncomeCurrent] = useState("0");
  const [customersTarget, setCustomersTarget] = useState("0");
  const [customersCurrent, setCustomersCurrent] = useState("0");

  const periodRange = useMemo(() => opsTodoPeriodRange(period, anchor), [period, anchor]);
  const periodLabel = useMemo(
    () => formatOpsTodoPeriodLabel(period, periodRange),
    [period, periodRange],
  );

  const applyTargets = useCallback((t: OpsCompanyTargets) => {
    setTargets(t);
    setExpandedStage(t.current_stage);
    setFundingTarget(centsToDollarInput(t.funding_target_cents));
    setFundingRaised(centsToDollarInput(t.funding_raised_cents));
    setIncomeTarget(centsToDollarInput(t.monthly_income_target_cents));
    setIncomeCurrent(centsToDollarInput(t.monthly_income_current_cents));
    setCustomersTarget(String(t.customers_target));
    setCustomersCurrent(String(t.customers_current));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams();
      if (includeDone) q.set("include_done", "1");
      q.set("period", period);
      q.set("anchor", anchor);
      const res = await fetch(`/api/admin/ops-todos?${q}`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Could not load todos");
        setTodos([]);
        return;
      }
      setTodos((data.todos as OpsTodoFeedItem[]) ?? []);
      if (data.targets) applyTargets(data.targets as OpsCompanyTargets);
    } catch {
      setError("Network error loading todos");
    } finally {
      setLoading(false);
    }
  }, [includeDone, period, anchor, applyTargets]);

  useEffect(() => {
    void load();
  }, [load]);

  const { datedTodos, undatedTodos } = useMemo(() => {
    const dated: OpsTodoFeedItem[] = [];
    const undated: OpsTodoFeedItem[] = [];
    for (const t of todos) {
      if (isOpsTodoUndated(t)) undated.push(t);
      else dated.push(t);
    }
    return { datedTodos: dated, undatedTodos: undated };
  }, [todos]);

  const byCategory = useMemo(() => {
    const map = new Map<OpsTodoCategory, OpsTodoFeedItem[]>();
    for (const c of OPS_TODO_CATEGORIES) map.set(c.id, []);
    for (const t of datedTodos) {
      const list = map.get(t.category) ?? [];
      list.push(t);
      map.set(t.category, list);
    }
    return map;
  }, [datedTodos]);

  async function createTodo(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const useTrio = stageTrio && isOpsStageCategory(category);
      const res = await fetch("/api/admin/ops-todos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          title: title.trim(),
          category: useTrio ? category : category,
          notes: notes.trim() || null,
          due_on: dueOn || null,
          time_et: dueOn ? timeEt || "09:00" : null,
          stage_trio: useTrio,
          mvp_trio: useTrio && category === "mvp_today",
          sync_calendar: Boolean(dueOn),
          record_issue_care: !useTrio && category === "issues" && recordIssueCare,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Could not create todo");
        return;
      }
      setTitle("");
      setNotes("");
      setDueOn("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(item: OpsTodoFeedItem, status: OpsTodoStatus) {
    if (item.origin === "projected") {
      const prep = parsePrepRef(item.source_ref);
      if (prep && (status === "done" || status === "todo")) {
        setBusy(true);
        setError(null);
        try {
          const res = await fetch("/api/admin/ops-todos", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "toggle_prep",
              booking_id: prep.bookingId,
              prep_item_id: prep.prepItemId,
              prep_done: status === "done",
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            setError(data.message || "Could not update prep");
            return;
          }
          await load();
        } finally {
          setBusy(false);
        }
        return;
      }
      setError("Open this item in calendar or Issue Care to change it.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/ops-todos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", id: item.id, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Could not update");
        return;
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function removeTodo(item: OpsTodoFeedItem) {
    if (item.origin !== "stored") return;
    if (!confirm("Delete this todo?")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/ops-todos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: item.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "Could not delete");
        return;
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function saveTargets(extra?: { current_stage?: OpsProductStageId }) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/ops-todos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_targets",
          current_stage: extra?.current_stage ?? targets?.current_stage ?? "mvp",
          funding_target_cents: dollarsToCents(fundingTarget),
          funding_raised_cents: dollarsToCents(fundingRaised),
          monthly_income_target_cents: dollarsToCents(incomeTarget),
          monthly_income_current_cents: dollarsToCents(incomeCurrent),
          customers_target: Math.max(0, Math.round(Number(customersTarget) || 0)),
          customers_current: Math.max(0, Math.round(Number(customersCurrent) || 0)),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Could not save targets");
        return;
      }
      if (data.targets) applyTargets(data.targets as OpsCompanyTargets);
    } finally {
      setBusy(false);
    }
  }

  async function setCurrentStage(stage: OpsProductStageId) {
    setExpandedStage(stage);
    const stageMeta = OPS_PRODUCT_STAGES.find((s) => s.id === stage);
    if (stageMeta) setCategory(stageMeta.category);
    await saveTargets({ current_stage: stage });
  }

  const openCount = datedTodos.filter((t) => t.status !== "done").length;
  const undatedOpen = undatedTodos.filter((t) => t.status !== "done").length;
  const currentStageId = targets?.current_stage ?? "mvp";

  return (
    <div className="esi-todo-station">
      <header className="esi-todo-station__header">
        <div>
          <p className="esi-admin__eyebrow">Ops · Daily work</p>
          <h2 className="esi-admin__panel-title">To-do station</h2>
          <p className="esi-admin__lede">
            Aggregates calendar meetings and prep, Issue Care opens, and manual todos. Product
            stages (MVP, Beta, Final ready) track per-host checks. Set funding, monthly income,
            and customer targets below. Dated todos sync to the in-house calendar. Scope the feed
            by day, week, or month (America/New_York).
          </p>
        </div>
        <div className="esi-todo-station__header-actions">
          <label className="esi-todo-station__toggle">
            <input
              type="checkbox"
              checked={includeDone}
              onChange={(e) => setIncludeDone(e.target.checked)}
            />
            Show done
          </label>
          <button
            type="button"
            className="esi-admin__refresh"
            disabled={busy || loading}
            onClick={() => void load()}
          >
            Refresh
          </button>
          <span className="esi-admin__whoami" title={adminEmail}>
            <span className="esi-admin__whoami-dot" aria-hidden />
            {adminEmail}
          </span>
        </div>
      </header>

      <div className="esi-todo-station__period" aria-label="Todo period">
        <div className="esi-admin-cal__toolbar-row">
          <div className="esi-admin-cal__nav">
            <button
              type="button"
              className="esi-admin__refresh"
              onClick={() => setAnchor((a) => shiftOpsTodoAnchor(period, a, -1))}
            >
              ←
            </button>
            <button
              type="button"
              className="esi-admin__refresh"
              onClick={() => setAnchor(normalizeAnchorDate())}
            >
              Today
            </button>
            <button
              type="button"
              className="esi-admin__refresh"
              onClick={() => setAnchor((a) => shiftOpsTodoAnchor(period, a, 1))}
            >
              →
            </button>
            <strong className="esi-admin-cal__cursor-label">{periodLabel}</strong>
          </div>
        </div>
        <div className="esi-admin-cal__toolbar-row" role="tablist" aria-label="Period view">
          {PERIOD_VIEWS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={period === id}
              className={`esi-admin-cal__chip${period === id ? " is-active" : ""}`}
              onClick={() => setPeriod(id)}
            >
              {id[0]!.toUpperCase() + id.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <section className="esi-todo-station__targets" aria-label="Company targets">
        <div className="esi-todo-station__targets-head">
          <h3 className="esi-todo-station__targets-title">Company targets</h3>
          <button
            type="button"
            className="esi-admin__refresh"
            disabled={busy}
            onClick={() => void saveTargets()}
          >
            Save targets
          </button>
        </div>
        <div className="esi-todo-station__targets-grid">
          <label>
            Funding target ($)
            <input
              className="esi-todo-station__input"
              value={fundingTarget}
              onChange={(e) => setFundingTarget(e.target.value)}
              inputMode="decimal"
            />
          </label>
          <label>
            Funding raised ($)
            <input
              className="esi-todo-station__input"
              value={fundingRaised}
              onChange={(e) => setFundingRaised(e.target.value)}
              inputMode="decimal"
            />
          </label>
          <label>
            Monthly income target ($)
            <input
              className="esi-todo-station__input"
              value={incomeTarget}
              onChange={(e) => setIncomeTarget(e.target.value)}
              inputMode="decimal"
            />
          </label>
          <label>
            Monthly income current ($)
            <input
              className="esi-todo-station__input"
              value={incomeCurrent}
              onChange={(e) => setIncomeCurrent(e.target.value)}
              inputMode="decimal"
            />
          </label>
          <label>
            Customers target
            <input
              className="esi-todo-station__input"
              value={customersTarget}
              onChange={(e) => setCustomersTarget(e.target.value)}
              inputMode="numeric"
            />
          </label>
          <label>
            Customers current
            <input
              className="esi-todo-station__input"
              value={customersCurrent}
              onChange={(e) => setCustomersCurrent(e.target.value)}
              inputMode="numeric"
            />
          </label>
        </div>
      </section>

      <p className="esi-admin-cal__count">
        {openCount} open in period · {datedTodos.length} dated shown · {undatedOpen} undated open
        · current stage{" "}
        <strong>
          {OPS_PRODUCT_STAGES.find((s) => s.id === currentStageId)?.label ?? "MVP"}
        </strong>
      </p>

      <form className="esi-todo-station__compose" onSubmit={(e) => void createTodo(e)}>
        <input
          className="esi-todo-station__input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a todo…"
          maxLength={300}
          required
        />
        <select
          className="esi-todo-station__select"
          value={category}
          onChange={(e) => {
            const next = e.target.value as OpsTodoCategory;
            setCategory(next);
            if (isOpsStageCategory(next)) setStageTrio(true);
          }}
          aria-label="Category"
        >
          {OPS_TODO_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <input
          className="esi-todo-station__date"
          type="date"
          value={dueOn}
          onChange={(e) => setDueOn(e.target.value)}
          aria-label="Due date (syncs to calendar)"
        />
        <input
          className="esi-todo-station__time"
          type="time"
          value={timeEt}
          onChange={(e) => setTimeEt(e.target.value)}
          aria-label="Time ET"
          disabled={!dueOn}
        />
        <button type="submit" className="esi-admin__refresh" disabled={busy || !title.trim()}>
          Add
        </button>
        <label className="esi-todo-station__toggle esi-todo-station__compose-flag">
          <input
            type="checkbox"
            checked={stageTrio}
            disabled={!isOpsStageCategory(category)}
            onChange={(e) => setStageTrio(e.target.checked)}
          />
          ×3 hosts (esi-test / p4x2q8 / tryesi)
        </label>
        <label className="esi-todo-station__toggle esi-todo-station__compose-flag">
          <input
            type="checkbox"
            checked={recordIssueCare}
            disabled={stageTrio || category !== "issues"}
            onChange={(e) => setRecordIssueCare(e.target.checked)}
          />
          Also log Issue Care
        </label>
        <textarea
          className="esi-todo-station__notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional notes"
          rows={2}
        />
      </form>

      {error ? (
        <p className="esi-admin__error" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="esi-admin__lede">Loading todos…</p>
      ) : (
        <>
          <section className="esi-todo-station__stages" aria-label="Product stages">
            <h3 className="esi-todo-station__section-title">Product stages</h3>
            <p className="esi-admin__lede">
              Set the stage you are on. That panel stays open wider; others stay collapsed until
              you open them.
            </p>
            <div className="esi-todo-station__stage-list">
              {OPS_PRODUCT_STAGES.map((stage) => {
                const items = byCategory.get(stage.category) ?? [];
                const open = items.filter((i) => i.status !== "done").length;
                const isCurrent = currentStageId === stage.id;
                const isOpen = expandedStage === stage.id || isCurrent;
                return (
                  <div
                    key={stage.id}
                    className={`esi-todo-station__stage${isCurrent ? " is-current" : ""}${
                      isOpen ? " is-open" : ""
                    }`}
                  >
                    <button
                      type="button"
                      className="esi-todo-station__stage-toggle"
                      aria-expanded={isOpen}
                      onClick={() => {
                        if (isOpen && expandedStage === stage.id && !isCurrent) {
                          setExpandedStage(currentStageId);
                          return;
                        }
                        setExpandedStage(stage.id);
                      }}
                    >
                      <span>
                        {stage.label}
                        {isCurrent ? " · current" : ""}
                      </span>
                      <span>
                        {open} open
                      </span>
                    </button>
                    {isOpen ? (
                      <div className="esi-todo-station__stage-body">
                        <div className="esi-todo-station__stage-actions">
                          {!isCurrent ? (
                            <button
                              type="button"
                              className="esi-admin__refresh"
                              disabled={busy}
                              onClick={() => void setCurrentStage(stage.id)}
                            >
                              Set as current stage
                            </button>
                          ) : (
                            <span className="esi-todo-station__due">This is the active stage</span>
                          )}
                        </div>
                        {!items.length ? (
                          <p className="esi-todo-station__empty">Nothing here</p>
                        ) : (
                          <ul className="esi-todo-station__list">
                            {items.map((item) => (
                              <TodoItemCard
                                key={item.id}
                                item={item}
                                busy={busy}
                                onStatus={(it, s) => void setStatus(it, s)}
                                onDelete={(it) => void removeTodo(it)}
                              />
                            ))}
                          </ul>
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          <div className="esi-todo-station__grid">
            {WORK_CATEGORIES.map((cat) => {
              const items = byCategory.get(cat.id) ?? [];
              return (
                <section key={cat.id} className="esi-todo-station__col">
                  <h3 className="esi-todo-station__col-title">
                    {cat.label}
                    <span>{items.filter((i) => i.status !== "done").length}</span>
                  </h3>
                  {!items.length ? (
                    <p className="esi-todo-station__empty">Nothing here</p>
                  ) : (
                    <ul className="esi-todo-station__list">
                      {items.map((item) => (
                        <TodoItemCard
                          key={item.id}
                          item={item}
                          busy={busy}
                          onStatus={(it, s) => void setStatus(it, s)}
                          onDelete={(it) => void removeTodo(it)}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

          <section className="esi-todo-station__undated" aria-label="Undated todos">
            <h3 className="esi-todo-station__section-title">
              Undated
              <span className="esi-todo-station__undated-count">{undatedOpen} open</span>
            </h3>
            <p className="esi-admin__lede">
              Items with no due date or start time stay visible in every period.
            </p>
            {!undatedTodos.length ? (
              <p className="esi-todo-station__empty">No undated items</p>
            ) : (
              <ul className="esi-todo-station__list">
                {undatedTodos.map((item) => (
                  <TodoItemCard
                    key={item.id}
                    item={item}
                    busy={busy}
                    onStatus={(it, s) => void setStatus(it, s)}
                    onDelete={(it) => void removeTodo(it)}
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
