"use client";

import { useMemo, useState } from "react";
import {
  WEEKDAY_LABELS,
  WEEKDAY_ORDER,
  WEEKDAY_SHORT,
  TEST_WINDOW_CUSTOM_HOURS,
  buildTestWindowOptions,
  formatHourLabel,
  formatTestWindow,
  testHoursMonthLabel,
  testWindowKey,
  type TestWindow,
} from "@/lib/beta/join-beta-program";

type Props = {
  value: TestWindow[];
  onChange: (next: TestWindow[]) => void;
  disabled?: boolean;
};

function sortWindows(windows: TestWindow[]): TestWindow[] {
  return [...windows].sort((a, b) => a.weekday - b.weekday || a.hour - b.hour);
}

export function TestHoursPicker({ value, onChange, disabled = false }: Props) {
  const options = useMemo(() => buildTestWindowOptions(), []);
  const selectedKeys = useMemo(() => new Set(value.map(testWindowKey)), [value]);
  const monthLabel = useMemo(() => testHoursMonthLabel(), []);

  const [customDay, setCustomDay] = useState<(typeof WEEKDAY_ORDER)[number]>(1);
  const [customHour, setCustomHour] = useState(10);

  const customHours = useMemo(() => {
    const hours: number[] = [];
    for (let h = TEST_WINDOW_CUSTOM_HOURS.min; h <= TEST_WINDOW_CUSTOM_HOURS.max; h++) {
      hours.push(h);
    }
    return hours;
  }, []);

  function toggleWindow(w: TestWindow) {
    if (disabled) return;
    const key = testWindowKey(w);
    if (selectedKeys.has(key)) {
      onChange(value.filter((x) => testWindowKey(x) !== key));
      return;
    }
    onChange(sortWindows([...value, w]));
  }

  function flipDay(delta: -1 | 1) {
    const idx = WEEKDAY_ORDER.indexOf(customDay);
    const next = WEEKDAY_ORDER[(idx + delta + WEEKDAY_ORDER.length) % WEEKDAY_ORDER.length]!;
    setCustomDay(next);
  }

  function addCustom() {
    if (disabled) return;
    const w: TestWindow = { weekday: customDay, hour: customHour };
    if (selectedKeys.has(testWindowKey(w))) return;
    onChange(sortWindows([...value, w]));
  }

  return (
    <div className="esi-test-hours">
      {WEEKDAY_ORDER.map((weekday) => (
        <div key={weekday} className="esi-join-beta__day">
          <p className="esi-beta-scheduler__day-label">{WEEKDAY_LABELS[weekday]}</p>
          <ul className="esi-beta-scheduler__slots">
            {options
              .filter((w) => w.weekday === weekday)
              .map((w) => {
                const selected = selectedKeys.has(testWindowKey(w));
                return (
                  <li key={testWindowKey(w)}>
                    <button
                      type="button"
                      className={`esi-beta-scheduler__slot esi-beta-scheduler__slot--time-only ${
                        selected ? "is-selected" : ""
                      }`}
                      aria-pressed={selected}
                      disabled={disabled}
                      onClick={() => toggleWindow(w)}
                    >
                      {formatHourLabel(w.hour)}
                    </button>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}

      <div className="esi-test-hours__custom">
        <p className="esi-test-hours__custom-title">Add your own time</p>
        <p className="esi-test-hours__month" aria-live="polite">
          {monthLabel}
          <span className="esi-test-hours__month-note"> · set for you</span>
        </p>
        <div className="esi-test-hours__custom-row">
          <div className="esi-test-hours__day-flip" role="group" aria-label="Pick a day">
            <button
              type="button"
              className="esi-test-hours__flip-btn"
              disabled={disabled}
              aria-label="Previous day"
              onClick={() => flipDay(-1)}
            >
              ‹
            </button>
            <span className="esi-test-hours__day-value">{WEEKDAY_LABELS[customDay]}</span>
            <button
              type="button"
              className="esi-test-hours__flip-btn"
              disabled={disabled}
              aria-label="Next day"
              onClick={() => flipDay(1)}
            >
              ›
            </button>
          </div>
          <label className="esi-test-hours__time-pick">
            <span className="esi-careers-field__label">Time (ET)</span>
            <select
              className="esi-careers-field__input"
              value={customHour}
              disabled={disabled}
              onChange={(e) => setCustomHour(Number(e.target.value))}
            >
              {customHours.map((h) => (
                <option key={h} value={h}>
                  {formatHourLabel(h)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="esi-test-hours__add"
            disabled={disabled || selectedKeys.has(testWindowKey({ weekday: customDay, hour: customHour }))}
            onClick={addCustom}
          >
            Add {WEEKDAY_SHORT[customDay]} {formatHourLabel(customHour)}
          </button>
        </div>
      </div>

      {value.length > 0 ? (
        <p className="esi-beta-program__hint">
          Selected: {value.map(formatTestWindow).join("; ")}
        </p>
      ) : null}
    </div>
  );
}
