/**
 * Hosting environment for checks that used to read Vercel only.
 * Vercel still sets VERCEL_ENV. Cloudflare Workers do not, so production
 * and preview fall back to WORKER_ENV / CF_ENV, then NODE_ENV.
 */

export type DeploymentEnvironment = "production" | "preview" | "development";

function clean(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function deploymentEnvironment(): DeploymentEnvironment {
  const vercel = clean(process.env.VERCEL_ENV);
  if (vercel === "production" || vercel === "preview" || vercel === "development") {
    return vercel;
  }

  const worker = clean(process.env.WORKER_ENV) || clean(process.env.CF_ENV);
  if (worker === "production" || worker === "preview" || worker === "development") {
    return worker;
  }

  if (process.env.NODE_ENV === "production") return "production";
  return "development";
}

export function isPreviewDeployment(): boolean {
  return deploymentEnvironment() === "preview";
}

export function isProductionDeployment(): boolean {
  return deploymentEnvironment() === "production";
}
