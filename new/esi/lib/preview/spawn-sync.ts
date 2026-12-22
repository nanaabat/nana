/**
 * child_process.spawnSync is available on Vercel Node and in local Next.
 * Cloudflare Workers cannot spawn host binaries. Callers treat a failed
 * spawn as "adapter unavailable" instead of crashing the isolate.
 */

export type SpawnSyncResult = {
  status: number | null;
  stdout: string;
  stderr: string;
  error?: Error;
};

type SpawnSyncOptions = {
  cwd?: string;
  encoding?: BufferEncoding;
  windowsHide?: boolean;
  timeout?: number;
  maxBuffer?: number;
};

export function spawnSyncSafe(
  command: string,
  args: string[],
  options: SpawnSyncOptions = {},
): SpawnSyncResult {
  try {
    // Dynamic require keeps the Worker bundle from failing at import time
    // when the runtime stubs or omits child_process.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const childProcess = require("node:child_process") as typeof import("node:child_process");
    if (typeof childProcess.spawnSync !== "function") {
      return {
        status: 1,
        stdout: "",
        stderr: "child_process.spawnSync is unavailable in this runtime",
      };
    }
    const result = childProcess.spawnSync(command, args, {
      cwd: options.cwd,
      encoding: options.encoding ?? "utf8",
      windowsHide: options.windowsHide,
      timeout: options.timeout,
      maxBuffer: options.maxBuffer,
    });
    return {
      status: result.status,
      stdout: String(result.stdout || ""),
      stderr: String(result.stderr || ""),
      error: result.error,
    };
  } catch (error) {
    return {
      status: 1,
      stdout: "",
      stderr: error instanceof Error ? error.message : String(error),
      error: error instanceof Error ? error : undefined,
    };
  }
}
