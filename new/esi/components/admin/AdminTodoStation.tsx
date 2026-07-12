"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  OPS_TODO_CATEGORIES,
  type OpsTodoCategory,
  type OpsTodoRow,
  type OpsTodoStatus,
} from "@/lib/db/ops-todos";
import "@/app/admin-analytics.css";
import "@/app/admin-todo-station.css";

type Props = {
  adminEmail: string;
};

const STATUS_LABEL: Record<OpsTodoStatus, string> = {
  todo: "To do",
  doing: "Doing",
  done: "Done",
};

export function AdminTodoStation({ adminEmail }: Props) {
  const [todos, setTodos] = useState<OpsTodoRow[]>([]);
  const [includeDone, setIncludeDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<OpsTodoCategory>("mvp_today");
  const [notes, setNotes] = useState("");
  const [dueOn, setDueOn] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams();
      if (includeDone) q.set("include_done", "1");
      const res = await fetch(`/api/admin/ops-todos?${q}`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Could not load todos");
        setTodos([]);
        return;
      }
      setTodos((data.todos as OpsTodoRow[]) ?? []);
    } catch {
      setError("Network error loading todos");
    } finally {
      setLoading(false);
    }
  }, [includeDone]);

  useEffect(() => {
    void load();
  }, [load]);

  const byCategory = useMemo(() => {
    const map = new Map<OpsTodoCategory, OpsTodoRow[]>();
    for (const c of OPS_TODO_CATEGORIES) map.set(c.id, []);
    for (const t of todos) {
      const list = map.get(t.category) ?? [];
      list.push(t);
      map.set(t.category, list);
    }
    return map;
  }, [todos]);

  async function createTodo(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/ops-todos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          title: title.trim(),
          category,
          notes: notes.trim() || null,
          due_on: dueOn || null,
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

  async function setStatus(id: string, status: OpsTodoStatus) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/ops-todos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", id, status }),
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

  async function removeTodo(id: string) {
    if (!confirm("Delete this todo?")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/ops-todos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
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

  const openCount = todos.filter((t) => t.status !== "done").length;

  return (
    <div className="esi-todo-station">
      <header className="esi-todo-station__header">
        <div>
          <p className="esi-admin__eyebrow">Ops · Daily work</p>
          <h2 className="esi-admin__panel-title">To-do station</h2>
          <p className="esi-admin__lede">
            Track meetings prep, ops, engineering, MVP today, people/testers, issues, and anything
            else — separate from calendars.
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

      <p className="esi-admin-cal__count">
        {openCount} open · {todos.length} shown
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
          onChange={(e) => setCategory(e.target.value as OpsTodoCategory)}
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
          aria-label="Due date"
        />
        <button type="submit" className="esi-admin__refresh" disabled={busy || !title.trim()}>
          Add
        </button>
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
        <div className="esi-todo-station__grid">
          {OPS_TODO_CATEGORIES.map((cat) => {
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
                      <li
                        key={item.id}
                        className={`esi-todo-station__item is-${item.status}`}
                      >
                        <div className="esi-todo-station__item-main">
                          <strong>{item.title}</strong>
                          {item.due_on ? (
                            <span className="esi-todo-station__due">Due {item.due_on}</span>
                          ) : null}
                          {item.notes ? (
                            <p className="esi-todo-station__item-notes">{item.notes}</p>
                          ) : null}
                        </div>
                        <div className="esi-todo-station__item-actions">
                          <select
                            className="esi-todo-station__status"
                            value={item.status}
                            disabled={busy}
                            aria-label={`Status for ${item.title}`}
                            onChange={(e) =>
                              void setStatus(item.id, e.target.value as OpsTodoStatus)
                            }
                          >
                            {(Object.keys(STATUS_LABEL) as OpsTodoStatus[]).map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABEL[s]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="esi-todo-station__delete"
                            disabled={busy}
                            onClick={() => void removeTodo(item.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
