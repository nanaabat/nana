import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getProjectWatchSubscription,
  upsertProjectWatchSubscription,
} from "@/lib/db/projects";
import type { WatchLevel } from "@/types/project";

const LEVELS: WatchLevel[] = ["participating", "all", "ignore", "custom"];

function parseLevel(raw: unknown): WatchLevel | null {
  if (typeof raw !== "string") return null;
  return LEVELS.includes(raw as WatchLevel) ? (raw as WatchLevel) : null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  try {
    const row = await getProjectWatchSubscription(id, user.id);
    if (!row) {
      return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    }
    return NextResponse.json({
      level: row.level,
      custom_events: row.custom_events,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load watch settings" }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  let body: { level?: unknown; custom_events?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const level = parseLevel(body.level);
  if (!level) {
    return NextResponse.json({ error: "Invalid watch level" }, { status: 400 });
  }

  const custom_events =
    level === "custom" && Array.isArray(body.custom_events)
      ? body.custom_events
      : undefined;

  try {
    const row = await upsertProjectWatchSubscription(id, user.id, {
      level,
      custom_events,
    });
    if (!row) {
      return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    }
    return NextResponse.json({
      level: row.level,
      custom_events: row.custom_events,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to save watch settings";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
