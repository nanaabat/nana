import { NextResponse } from "next/server";
import type { OOOModuleId } from "@/lib/ooo/module-ids";

export type ApiErrorBody = {
  error: string;
  /** Stable machine-readable code (do not rename casually). */
  code: string;
  /** OOO module this route belongs to, when applicable. */
  module?: OOOModuleId;
  request_id: string;
  details?: unknown;
};

export function getOrCreateRequestId(request: Request): string {
  const incoming = request.headers.get("x-request-id")?.trim();
  if (incoming) return incoming.slice(0, 128);
  return crypto.randomUUID();
}

export function jsonError(
  request: Request,
  status: number,
  input: {
    code: string;
    message: string;
    module?: OOOModuleId;
    details?: unknown;
  }
): NextResponse<ApiErrorBody> {
  const request_id = getOrCreateRequestId(request);
  return NextResponse.json(
    {
      error: input.message,
      code: input.code,
      ...(input.module ? { module: input.module } : {}),
      request_id,
      ...(input.details !== undefined ? { details: input.details } : {}),
    },
    {
      status,
      headers: {
        "X-Request-Id": request_id,
        "Content-Type": "application/json",
      },
    }
  );
}

export function jsonOk<T>(request: Request, body: T, init?: { status?: number }): NextResponse<T> {
  const request_id = getOrCreateRequestId(request);
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: {
      "X-Request-Id": request_id,
    },
  });
}

/** Use when a capability is disabled for this tenant/deployment. */
export function jsonForbiddenModule(
  request: Request,
  module: OOOModuleId,
  code = "ooo_module_disabled"
): NextResponse<ApiErrorBody> {
  return jsonError(request, 403, {
    code,
    message: `This capability is not enabled for your organization (${module}).`,
    module,
  });
}
