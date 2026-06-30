"use client";

import { useState } from "react";
import { ActivityHeatmap } from "@/components/activity/ActivityHeatmap";
import type { PublicPulseSummary } from "@/types/profile";

type PublicPulseStripProps = {
  pulse: PublicPulseSummary;
  handle: string;
  pulseNote?: string;
  isOwner?: boolean;
  pulsePublic?: boolean;
  onSave?: (patch: { pulsePublic?: boolean; pulseNote?: string }) => void;
};

export function PublicPulseStrip({
  pulse,
  handle,
  pulseNote = "",
  isOwner = false,
  pulsePublic = true,
  onSave,
}: PublicPulseStripProps) {
  const [editing, setEditing] = useState(false);
  const [draftNote, setDraftNote] = useState(pulseNote);
  const [draftPublic, setDraftPublic] = useState(pulsePublic);

  const lede =
    draftNote.trim() ||
    (pulse.currentStreakDays > 0
      ? `${pulse.currentStreakDays} day streak · ${pulse.activeDays} active days`
      : `${pulse.activeDays} active days on the timeline`);

  function save() {
    onSave?.({ pulsePublic: draftPublic, pulseNote: draftNote.trim() });
    setEditing(false);
  }

  return (
    <section className="esi-public-pulse" aria-label="Designer pulse">
      <div className="esi-public-pulse__head">
        <div>
          <p className="esi-public-pulse__eyebrow">Pulse</p>
          {editing ? (
            <label className="esi-public-pulse__edit-note">
              <span>Public pulse line</span>
              <input
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="e.g. Building in public — 4 active days this season"
                maxLength={200}
              />
            </label>
          ) : (
            <p className="esi-public-pulse__lede">{lede}</p>
          )}
        </div>
        <dl className="esi-public-pulse__stats">
          <div>
            <dt>Streak</dt>
            <dd>{pulse.currentStreakDays}d</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{pulse.longestStreakDays}d</dd>
          </div>
          <div>
            <dt>Active</dt>
            <dd>{pulse.activeDays}</dd>
          </div>
        </dl>
        {isOwner ? (
          <div className="esi-public-pulse__owner-actions">
            {editing ? (
              <>
                <button type="button" className="esi-public-profile__edit-btn" onClick={save}>
                  Save pulse
                </button>
                <button
                  type="button"
                  className="esi-public-profile__edit-btn esi-public-profile__edit-btn--ghost"
                  onClick={() => {
                    setDraftNote(pulseNote);
                    setDraftPublic(pulsePublic);
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button type="button" className="esi-public-profile__edit-btn" onClick={() => setEditing(true)}>
                Edit pulse
              </button>
            )}
          </div>
        ) : null}
      </div>

      <ActivityHeatmap
        days={pulse.days}
        ariaLabel={`Activity pulse for @${handle}`}
        variant="esi"
      />

      {isOwner && (editing || onSave) ? (
        <label className="esi-public-pulse__toggle">
          <input
            type="checkbox"
            checked={draftPublic}
            disabled={!editing}
            onChange={(e) => setDraftPublic(e.target.checked)}
          />
          <span>Show pulse on public profile</span>
        </label>
      ) : null}
    </section>
  );
}
