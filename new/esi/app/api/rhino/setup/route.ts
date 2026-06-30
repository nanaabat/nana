import { getCurrentUser, getSession } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";

function buildSetupScript(appUrl: string, accessToken: string): string {
  return `# Esi → OOO for Rhino setup (generated)
$dir = Join-Path $env:USERPROFILE ".esi"
New-Item -ItemType Directory -Force -Path $dir | Out-Null
@'
{
  "appUrl": "${appUrl}",
  "accessToken": "${accessToken}"
}
'@ | Set-Content -Path (Join-Path $dir "config.json") -Encoding UTF8
Write-Host "OOO for Rhino authorized. Open Rhino and run OooConnect."
`;
}

function buildConfigJson(appUrl: string, accessToken: string): string {
  return JSON.stringify({ appUrl, accessToken }, null, 2);
}

/** Handoff credentials for Rhino connector (~/.esi/config.json). */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in first" });
  }

  const session = await getSession();
  const token = session?.access_token;
  if (!token) {
    return jsonError(request, 401, { code: "no_session", message: "No session token" });
  }

  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const url = new URL(request.url);
  const download = url.searchParams.get("download");

  if (download === "config") {
    return new Response(buildConfigJson(appUrl, token), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="config.json"',
      },
    });
  }

  if (download === "script") {
    return new Response(buildSetupScript(appUrl, token), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="esi-rhino-setup.ps1"',
      },
    });
  }

  return jsonOk(request, {
    app_url: appUrl,
    access_token: token,
    config_path: "~/.esi/config.json",
    plugin_docs: "ooo/connectors/ooo-for-rhino/README.md",
    download_config_url: "/api/rhino/setup?download=config",
    download_script_url: "/api/rhino/setup?download=script",
  });
}
