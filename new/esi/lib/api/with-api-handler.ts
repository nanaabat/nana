import { NextResponse } from "next/server";
import { getOrCreateRequestId, jsonError } from "@/lib/api/http-error";
import { logApiFailure } from "@/lib/api/log-api-failure";

type RouteContext = { params?: Promise<Record<string, string>> };

type ApiHandler = (
  request: Request,
  context: RouteContext,
) => Promise<Response> | Response;

/**
 * Wrap a route so unexpected throws always return JSON (never HTML 500 bodies
 * that make clients report a false "Network error").
 */
export function withApiHandler(
  routeName: string,
  handler: ApiHandler,
): (request: Request, context?: RouteContext) => Promise<Response> {
  return async (request: Request, context: RouteContext = {}) => {
    const requestId = getOrCreateRequestId(request);
    try {
      const response = await handler(request, context);
      if (!response.headers.has("X-Request-Id")) {
        const headers = new Headers(response.headers);
        headers.set("X-Request-Id", requestId);
        return new NextResponse(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      }
      return response;
    } catch (err) {
      logApiFailure({
        route: routeName,
        requestId,
        err,
        method: request.method,
        path: safePath(request),
      });
      return jsonError(request, 500, {
        code: "server_error",
        message:
          err instanceof Error && err.message.trim()
            ? err.message.slice(0, 200)
            : "Unexpected server error",
        details: { route: routeName },
      });
    }
  };
}

function safePath(request: Request): string {
  try {
    return new URL(request.url).pathname;
  } catch {
    return "(unknown)";
  }
}
