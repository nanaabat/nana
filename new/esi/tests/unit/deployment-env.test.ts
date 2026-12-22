import { afterEach, describe, expect, it, vi } from "vitest";

describe("deploymentEnvironment", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("keeps Vercel preview and production values", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const preview = await import("@/lib/config/deployment-env");
    expect(preview.deploymentEnvironment()).toBe("preview");
    expect(preview.isPreviewDeployment()).toBe(true);

    vi.resetModules();
    vi.stubEnv("VERCEL_ENV", "production");
    const production = await import("@/lib/config/deployment-env");
    expect(production.isProductionDeployment()).toBe(true);
  });

  it("treats a Cloudflare Worker production build as production", async () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("WORKER_ENV", "production");
    vi.stubEnv("NODE_ENV", "production");
    const { isProductionDeployment, isPreviewDeployment } = await import(
      "@/lib/config/deployment-env"
    );
    expect(isProductionDeployment()).toBe(true);
    expect(isPreviewDeployment()).toBe(false);
  });

  it("treats WORKER_ENV=preview as preview even when NODE_ENV is production", async () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("WORKER_ENV", "preview");
    vi.stubEnv("NODE_ENV", "production");
    const { isPreviewDeployment, isProductionDeployment } = await import(
      "@/lib/config/deployment-env"
    );
    expect(isPreviewDeployment()).toBe(true);
    expect(isProductionDeployment()).toBe(false);
  });
});
