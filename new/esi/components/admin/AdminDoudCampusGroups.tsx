"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "./AdminDoudCampusGroups.module.css";

type GroupMember = { email: string; userId: string | null };
type CampusGroup = {
  id: string;
  slug: string;
  name: string;
  members: GroupMember[];
};

export function AdminDoudCampusGroups() {
  const [groups, setGroups] = useState<CampusGroup[]>([]);
  const [name, setName] = useState("");
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/doud-campus/groups", { credentials: "include" });
    const data = (await res.json().catch(() => ({}))) as { groups?: CampusGroup[]; message?: string };
    if (!res.ok) {
      setStatus(data.message || "Could not load groups");
      return;
    }
    setGroups(data.groups ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createGroup() {
    const clean = name.trim();
    if (!clean || busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/doud-campus/groups", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", name: clean }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || "Could not create group");
      setName("");
      await load();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not create group");
    } finally {
      setBusy(false);
    }
  }

  async function addMember(groupId: string) {
    const email = (emails[groupId] || "").trim();
    if (!email || busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/doud-campus/groups", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_member", groupId, email }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || "Could not add member");
      setEmails((prev) => ({ ...prev, [groupId]: "" }));
      await load();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not add member");
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(groupId: string, email: string) {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/doud-campus/groups", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove_member", groupId, email }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message || "Could not remove member");
      await load();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not remove member");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.desk} aria-labelledby="doud-groups-title">
      <h3 id="doud-groups-title">Douds Lounge groups</h3>
      <p>
        Each group gets a chain in Douds Lounge. Only people in the group can open it. Staff and admin
        can open every group chain, and the campus chain #douds. Team Chain stays staff and admin only.
      </p>
      <form
        className={styles.row}
        onSubmit={(e) => {
          e.preventDefault();
          void createGroup();
        }}
      >
        <label>
          <span className="sr-only">New group name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group name"
            maxLength={80}
          />
        </label>
        <button type="submit" disabled={busy || name.trim().length < 2}>
          Add group
        </button>
      </form>
      {status ? <p className={styles.status}>{status}</p> : null}
      {groups.length === 0 ? <p>No groups yet. Add one, then put douds in it.</p> : null}
      <ul className={styles.list}>
        {groups.map((group) => (
          <li key={group.id} className={styles.card}>
            <strong>
              #{group.slug} <span className={styles.nameNote}>{group.name}</span>
            </strong>
            <ul className={styles.members}>
              {group.members.map((member) => (
                <li key={member.email}>
                  <span className={styles.memberEmail}>{member.email}</span>
                  <button type="button" disabled={busy} onClick={() => void removeMember(group.id, member.email)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <form
              className={styles.row}
              onSubmit={(e) => {
                e.preventDefault();
                void addMember(group.id);
              }}
            >
              <label>
                <span className="sr-only">Email for {group.name}</span>
                <input
                  type="email"
                  value={emails[group.id] || ""}
                  onChange={(e) => setEmails((prev) => ({ ...prev, [group.id]: e.target.value }))}
                  placeholder="doud@school.edu"
                />
              </label>
              <button type="submit" disabled={busy}>
                Add
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
