import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  buildDoudCampusUsageView,
  CAMPUS_USAGE_WINDOW_DAYS,
  type CampusUsageParts,
  type DoudCampusUsageSummary,
} from "@/lib/doud-campus/usage-view";

function asRecord(row: unknown): Record<string, unknown> {
  return row && typeof row === "object" ? (row as Record<string, unknown>) : {};
}

function text(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  if (value == null) return null;
  const out = String(value).trim();
  return out || null;
}

async function readRows(
  query: PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
): Promise<Record<string, unknown>[]> {
  try {
    const { data, error } = await query;
    if (error || !data) return [];
    return data.map(asRecord);
  } catch {
    return [];
  }
}

function emptySummary(): DoudCampusUsageSummary {
  return buildDoudCampusUsageView({
    linked: [],
    unlinked: 0,
    events: [],
    pages: [],
    moments: [],
    seals: [],
    projects: [],
    gosMoments: [],
    ii1Posts: [],
    ii1Likes: [],
    ii1Saves: [],
    ii1Impressions: [],
    ii1Signals: [],
    ii1Lines: [],
    ii1LineLoves: [],
    meetHours: [],
    geometry: [],
    cas: [],
  });
}

/** Usage only. Signup emails are used to count Meet Doud, then dropped. */
export async function fetchDoudCampusUsage(): Promise<DoudCampusUsageSummary> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return emptySummary();

  const signups = await readRows(
    admin
      .from("doud_campus_signups")
      .select("user_id, email, created_at")
      .order("created_at", { ascending: true })
      .limit(5000),
  );

  const linked: CampusUsageParts["linked"] = [];
  const emails = new Set<string>();
  let unlinked = 0;
  for (const row of signups) {
    const email = text(row, "email")?.toLowerCase() ?? "";
    if (email) emails.add(email);
    const userId = text(row, "user_id");
    if (!userId) {
      unlinked += 1;
      continue;
    }
    linked.push({ userId, createdAt: text(row, "created_at") ?? "" });
  }

  const userIds = [...new Set(linked.map((row) => row.userId))];
  if (!userIds.length) {
    const meetHours = await meetHoursFor(admin, emails);
    return buildDoudCampusUsageView({
      ...blankParts(),
      linked,
      unlinked,
      meetHours,
    });
  }

  const since = new Date(Date.now() - CAMPUS_USAGE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const [
    events,
    pages,
    moments,
    seals,
    projects,
    gosMoments,
    ii1Posts,
    ii1Likes,
    ii1Saves,
    ii1Impressions,
    ii1Signals,
    ii1Lines,
    ii1LineLoves,
    geometry,
    cas,
    meetHours,
  ] = await Promise.all([
    readRows(
      admin
        .from("analytics_events")
        .select("user_id, event, connector, props, created_at")
        .in("user_id", userIds)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(8000),
    ),
    readRows(
      admin
        .from("app_page_views")
        .select("user_id, surface, path, created_at")
        .in("user_id", userIds)
        .gte("created_at", since)
        .limit(8000),
    ),
    readRows(
      admin
        .from("ooo_moments")
        .select("owner_id, command, vault_id, recorded_at")
        .in("owner_id", userIds)
        .order("recorded_at", { ascending: false })
        .limit(8000),
    ),
    readRows(
      admin
        .from("ooo_echo_seals")
        .select("owner_id, sealed_at")
        .in("owner_id", userIds)
        .limit(4000),
    ),
    readRows(admin.from("projects").select("owner_id").in("owner_id", userIds).limit(4000)),
    readRows(admin.from("gos_moments").select("created_by").in("created_by", userIds).limit(4000)),
    readRows(admin.from("esi_profile_moments").select("user_id").in("user_id", userIds).limit(4000)),
    readRows(admin.from("esi_profile_likes").select("user_id").in("user_id", userIds).limit(4000)),
    readRows(admin.from("esi_profile_saves").select("user_id").in("user_id", userIds).limit(4000)),
    readRows(
      admin.from("esi_moment_impressions").select("viewer_user_id").in("viewer_user_id", userIds).limit(4000),
    ),
    readRows(
      admin
        .from("esi_feed_viewer_signals")
        .select("viewer_user_id, signal")
        .in("viewer_user_id", userIds)
        .limit(4000),
    ),
    readRows(admin.from("esi_ii1_lines").select("user_id").in("user_id", userIds).limit(4000)),
    readRows(admin.from("esi_ii1_line_loves").select("user_id").in("user_id", userIds).limit(4000)),
    readRows(
      admin
        .from("doud_campus_geometry_builds")
        .select("user_id, kind, host, command, content_hash, byte_size, vault_id, captured_at")
        .in("user_id", userIds)
        .order("captured_at", { ascending: false })
        .limit(200),
    ),
    readRows(
      admin
        .from("cas_objects")
        .select("owner_user_id, blob_hash, byte_size, created_at")
        .in("owner_user_id", userIds)
        .order("created_at", { ascending: false })
        .limit(2000),
    ),
    meetHoursFor(admin, emails),
  ]);

  const parts: CampusUsageParts = {
    linked,
    unlinked,
    events: events.map((row) => {
      const props = asRecord(row.props);
      return {
        userId: text(row, "user_id") ?? "",
        event: text(row, "event") ?? "",
        connector: text(row, "connector"),
        createdAt: text(row, "created_at") ?? "",
        command: typeof props.command === "string" ? props.command : null,
        path: typeof props.path === "string" ? props.path : null,
        hostModel: typeof props.host_model_id === "string" ? props.host_model_id : null,
      };
    }),
    pages: pages.map((row) => ({
      userId: text(row, "user_id") ?? "",
      surface: text(row, "surface") ?? "",
      path: text(row, "path") ?? "",
      createdAt: text(row, "created_at") ?? "",
    })),
    moments: moments.map((row) => ({
      userId: text(row, "owner_id") ?? "",
      command: text(row, "command"),
      vaultId: text(row, "vault_id") ?? "",
      recordedAt: text(row, "recorded_at") ?? "",
    })),
    seals: seals.map((row) => ({
      userId: text(row, "owner_id") ?? "",
      at: text(row, "sealed_at") ?? "",
    })),
    projects: projects.map((row) => ({ userId: text(row, "owner_id") ?? "" })),
    gosMoments: gosMoments.map((row) => ({ userId: text(row, "created_by") ?? "" })),
    ii1Posts: ii1Posts.map((row) => ({ userId: text(row, "user_id") ?? "" })),
    ii1Likes: ii1Likes.map((row) => ({ userId: text(row, "user_id") ?? "" })),
    ii1Saves: ii1Saves.map((row) => ({ userId: text(row, "user_id") ?? "" })),
    ii1Impressions: ii1Impressions.map((row) => ({ userId: text(row, "viewer_user_id") ?? "" })),
    ii1Signals: ii1Signals.map((row) => ({
      userId: text(row, "viewer_user_id") ?? "",
      signal: text(row, "signal") ?? "",
    })),
    ii1Lines: ii1Lines.map((row) => ({ userId: text(row, "user_id") ?? "" })),
    ii1LineLoves: ii1LineLoves.map((row) => ({ userId: text(row, "user_id") ?? "" })),
    meetHours,
    geometry: geometry.map((row) => ({
      userId: text(row, "user_id") ?? "",
      kind: text(row, "kind") ?? "",
      host: text(row, "host"),
      command: text(row, "command"),
      hash: text(row, "content_hash"),
      bytes: typeof row.byte_size === "number" ? row.byte_size : null,
      vaultRef: text(row, "vault_id"),
      at: text(row, "captured_at") ?? "",
    })),
    cas: cas.map((row) => ({
      userId: text(row, "owner_user_id") ?? "",
      hash: text(row, "blob_hash"),
      bytes: typeof row.byte_size === "number" ? row.byte_size : 0,
      at: text(row, "created_at") ?? "",
    })),
  };

  return buildDoudCampusUsageView(parts);
}

function blankParts(): Omit<CampusUsageParts, "linked" | "unlinked" | "meetHours"> {
  return {
    events: [],
    pages: [],
    moments: [],
    seals: [],
    projects: [],
    gosMoments: [],
    ii1Posts: [],
    ii1Likes: [],
    ii1Saves: [],
    ii1Impressions: [],
    ii1Signals: [],
    ii1Lines: [],
    ii1LineLoves: [],
    geometry: [],
    cas: [],
  };
}

async function meetHoursFor(
  admin: NonNullable<ReturnType<typeof createSupabaseServiceRoleClient>>,
  emails: Set<string>,
): Promise<string[]> {
  if (!emails.size) return [];
  const rows = await readRows(
    admin
      .from("doud_meet_bookings")
      .select("email, starts_at, status")
      .eq("status", "confirmed")
      .limit(2000),
  );
  const hours: string[] = [];
  for (const row of rows) {
    const email = text(row, "email")?.toLowerCase() ?? "";
    if (!emails.has(email)) continue;
    const starts = text(row, "starts_at");
    if (starts) hours.push(starts);
  }
  return hours;
}
