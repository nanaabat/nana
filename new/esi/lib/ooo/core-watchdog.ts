import { isDoudDeployment, oooCoreUrlForSite } from "@/lib/config/doud-domain-env";
import {
  OOO_MAIN_CORE_HOST,
  OOO_MAIN_CORE_URL,
  OOO_TEST_CORE_HOST,
  OOO_TEST_CORE_URL,
  type OooCoreTier,
} from "@/lib/config/ooo-hosts";
import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import {
  createOpsTodo,
  findOpenOpsTodoBySourceRef,
  updateOpsTodo,
  type OpsHostEnv,
} from "@/lib/db/ops-todos";
import {
  sendOooCoreDownAlert,
  sendOooCoreRecoveredAlert,
} from "@/lib/email/send-ooo-core-alert";

export type CoreHealthStatus = "up" | "down";

export type CoreProbeResult = {
  tier: OooCoreTier;
  endpoint: string;
  ok: boolean;
  statusCode: number | null;
  latencyMs: number;
  error: string | null;
};

function sourceRef(tier: OooCoreTier): string {
  return `ooo_core_down:${tier}`;
}

function hostEnvForTier(tier: OooCoreTier): OpsHostEnv {
  return tier === "main" ? "tryesi" : "esi_test";
}

export function coreEndpointForTier(tier: OooCoreTier): string {
  if (isDoudDeployment()) return oooCoreUrlForSite(tier);
  return tier === "main" ? OOO_MAIN_CORE_URL : OOO_TEST_CORE_URL;
}

/** Fast health probe (keep-alive + outage detection). */
export async function probeOooCoreHealth(
  tier: OooCoreTier,
  timeoutMs = 2500,
): Promise<CoreProbeResult> {
  const endpoint = coreEndpointForTier(tier);
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${endpoint.replace(/\/$/, "")}/health`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
      headers: { "X-Request-Id": crypto.randomUUID() },
    });
    const latencyMs = Date.now() - started;
    let diskOk = true;
    if (res.ok) {
      try {
        const body = (await res.json()) as { disk_writable?: boolean; status?: string };
        if (body.disk_writable === false || body.status === "degraded") {
          diskOk = false;
        }
      } catch {
        // Non-JSON health still counts as up for older binaries.
      }
    }
    const ok = res.ok && diskOk;
    return {
      tier,
      endpoint,
      ok,
      statusCode: res.status,
      latencyMs,
      error: ok ? null : diskOk ? `http_${res.status}` : "disk_not_writable",
    };
  } catch (err) {
    return {
      tier,
      endpoint,
      ok: false,
      statusCode: null,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "fetch_failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Transition handler: pages ESI team + Ops To-do on down, closes on recover.
 * Deduped by open ops todo source_ref so Rhino clients cannot spam.
 */
export async function reportOooCoreStatus(input: {
  tier: OooCoreTier;
  status: CoreHealthStatus;
  endpoint?: string;
  detail?: string | null;
  source?: string;
  reporterUserId?: string | null;
}): Promise<{ changed: boolean; todoId: string | null }> {
  const endpoint = (input.endpoint || coreEndpointForTier(input.tier)).replace(/\/$/, "");
  const ref = sourceRef(input.tier);
  const open = await findOpenOpsTodoBySourceRef(ref);

  if (input.status === "down") {
    if (open) {
      return { changed: false, todoId: open.id };
    }

    const todo = await createOpsTodo({
      title: `Bug: OOO Core down (${input.tier})`,
      category: "issues",
      notes:
        `endpoint=${endpoint}\n` +
        `detail=${input.detail?.trim() || "unreachable"}\n` +
        `source=${input.source || "watchdog"}\n` +
        `Geometry stays in CAD; History pauses until Core recovers. Keep Render warm; investigate deploy/outage.`,
      hostEnv: hostEnvForTier(input.tier),
      source: "agent",
      sourceRef: ref,
      createdBy: "ooo-core-watchdog",
    });

    // Dedup relies on the open ops todo. If create failed, skip email or every
    // cron/Rhino report will page again (inbox flood).
    if (!todo) {
      console.error(
        `[ooo-core-watchdog] down (${input.tier}) but ops todo create failed; skipping email`,
      );
      return { changed: false, todoId: null };
    }

    await sendOooCoreDownAlert({
      tier: input.tier,
      endpoint,
      detail: input.detail,
      source: input.source,
    });

    if (input.reporterUserId) {
      try {
        await insertAnalyticsEventAdmin({
          user_id: input.reporterUserId,
          event: "core.unreachable",
          connector: input.source?.startsWith("rhino") ? "rhino" : "system",
          props: {
            tier: input.tier,
            endpoint,
            detail: input.detail ?? "",
            source: input.source ?? "watchdog",
          },
        });
      } catch {
        // analytics must not block paging
      }
    }

    return { changed: true, todoId: todo.id };
  }

  // recovered
  if (!open) {
    return { changed: false, todoId: null };
  }

  await updateOpsTodo({
    id: open.id,
    patch: {
      status: "done",
      notes:
        `${open.notes || ""}\n\nRecovered at ${new Date().toISOString()} (source=${input.source || "watchdog"}).`.trim(),
    },
    updatedBy: "ooo-core-watchdog",
  });

  await sendOooCoreRecoveredAlert({
    tier: input.tier,
    endpoint,
    downtimeHint: "Open Ops issue marked done.",
  });

  if (input.reporterUserId) {
    try {
      await insertAnalyticsEventAdmin({
        user_id: input.reporterUserId,
        event: "core.recovered",
        connector: input.source?.startsWith("rhino") ? "rhino" : "system",
        props: {
          tier: input.tier,
          endpoint,
          source: input.source ?? "watchdog",
        },
      });
    } catch {
      // ignore
    }
  }

  return { changed: true, todoId: open.id };
}

export async function runOooCoreHealthCron(): Promise<{
  probes: CoreProbeResult[];
  transitions: Array<{ tier: OooCoreTier; status: CoreHealthStatus; changed: boolean }>;
}> {
  const probes = await Promise.all([
    probeOooCoreHealth("test"),
    probeOooCoreHealth("main"),
  ]);

  const transitions = [];
  for (const probe of probes) {
    const status: CoreHealthStatus = probe.ok ? "up" : "down";
    const result = await reportOooCoreStatus({
      tier: probe.tier,
      status,
      endpoint: probe.endpoint,
      detail: probe.ok
        ? `ok latency_ms=${probe.latencyMs}`
        : `${probe.error || "unreachable"} latency_ms=${probe.latencyMs}`,
      source: "cron",
    });
    transitions.push({ tier: probe.tier, status, changed: result.changed });
  }

  return { probes, transitions };
}

/** Map a Core URL to test/main when it matches primary hosts. */
export function tierFromCoreEndpoint(endpoint: string | null | undefined): OooCoreTier | null {
  if (!endpoint?.trim()) return null;
  try {
    const host = new URL(endpoint.trim()).hostname.toLowerCase();
    if (host === OOO_MAIN_CORE_HOST) return "main";
    if (host === OOO_TEST_CORE_HOST) return "test";
  } catch {
    return null;
  }
  return null;
}
