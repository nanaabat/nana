/**
 * Structured API failure logs for booking and other critical routes.
 * Appears in Vercel/runtime logs as JSON for easy filtering.
 */
export function logApiFailure(input: {
  route: string;
  requestId?: string;
  err: unknown;
  method?: string;
  path?: string;
  code?: string;
  extra?: Record<string, unknown>;
}): void {
  const message =
    input.err instanceof Error
      ? input.err.message
      : typeof input.err === "string"
        ? input.err
        : "unknown_error";

  const payload = {
    level: "error",
    kind: "api_failure",
    route: input.route,
    request_id: input.requestId ?? null,
    method: input.method ?? null,
    path: input.path ?? null,
    code: input.code ?? null,
    message: message.slice(0, 500),
    ...(input.extra ?? {}),
  };

  console.error(JSON.stringify(payload));
}

/** Soft booking outcomes we still want visible in logs (not always 5xx). */
export function logBookingEvent(input: {
  route: string;
  event: string;
  requestId?: string;
  code?: string;
  extra?: Record<string, unknown>;
}): void {
  console.info(
    JSON.stringify({
      level: "info",
      kind: "booking_event",
      route: input.route,
      event: input.event,
      request_id: input.requestId ?? null,
      code: input.code ?? null,
      ...(input.extra ?? {}),
    }),
  );
}
