import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("light still pages versus dark films", () => {
  it("keeps the Sneak Peek time-travel clip on dark only", () => {
    const stage = read("components/marketing/SneakPeekStage.tsx");
    const page = read("app/sneak-peek/page.tsx");
    const dark = stage.slice(stage.indexOf("function SneakPeekDark"), stage.indexOf("function SneakPeekStill"));
    const still = stage.slice(stage.indexOf("function SneakPeekStill"));

    expect(page).toContain('h.get("x-esi-theme") === "dark"');
    expect(dark).toContain('<TransparentDoudClip kind="travel" framed />');
    expect(dark).toContain("See what is possible when physical creation moves with time");
    expect(still).toContain("Wanna sneak a peek?");
    expect(still).toContain("You have to.");
    expect(still).toContain('ctaLabel="Continue"');
    expect(still).toContain("/landing/doud-campus-douding.png");
    expect(still).not.toContain("Get in line");
    expect(still).not.toContain("Get in Line");
    expect(still).not.toContain("TransparentDoudClip");
    expect(still).not.toContain("doud-time-travel");
    expect(stage).toContain('if (live !== "dark") return <SneakPeekStill');
    expect(dark).toContain("<PlayConnect");
    expect(still).toContain('ctaLabel="Continue"');
    expect(read("components/time-machine-game/PlaySignup.tsx")).toContain("TIME_TRAVEL_ENTER_PATH");
    expect(read("lib/time-machine-game/verified-account-email.ts")).toContain('"/time-travel/play/enter"');
    expect(read("app/time-travel/play/challenges/page.tsx")).toContain("<ChallengeSelect />");
    expect(read("app/time-travel/play/run/page.tsx")).toContain("<CompetitivePlay />");
    expect(read("app/time-travel/play/enter/route.ts")).toContain("ensureVerifiedPlayerForEmail");
  });

  it("keeps Becoming Doud's dial on dark and the chair still on light", () => {
    const stage = read("components/marketing/BecomingDoudStage.tsx");
    const dark = stage.slice(
      stage.indexOf("function BecomingDoudDark"),
      stage.indexOf("function BecomingDoudStill"),
    );
    const still = stage.slice(stage.indexOf("function BecomingDoudStill"));

    expect(dark).toContain('<DoudMachine clip="forward" tapeIndex={4} />');
    expect(still).toContain("/landing/doud-campus-chair.png");
    expect(still).toContain("Early access. One line, no checkout.");
    expect(still).not.toContain("DoudMachine");
    expect(stage).toContain('if (live !== "dark") return <BecomingDoudStill');
  });

  it("keeps Doud't Click films on dark and the still trap on light", () => {
    const stage = read("components/marketing/DoudtClickStage.tsx");
    const still = stage.slice(stage.indexOf("function DoudtClickStill"), stage.indexOf("function DoudtClickDark"));
    const dark = stage.slice(stage.indexOf("function DoudtClickDark"), stage.indexOf("export function DoudtClickStage"));

    expect(still).toContain("/landing/doud-campus-douding.png");
    expect(still).toContain("Doud&apos;t click.");
    expect(still).not.toContain("DoudFilm");
    expect(still).not.toContain("DoudMachine");
    expect(dark).toContain("<DoudFilm");
    expect(dark).toContain("<DoudMachine");
    expect(stage).toContain("if (live !== \"dark\") return <DoudtClickStill />");
  });

  it("asks Time Travel players if they are ready and reloads the player store", () => {
    const join = read("components/time-machine-game/PlayerJoin.tsx");
    const sql = read("supabase/migrations/20261104190000_tm_game_players.sql");
    expect(join).toContain("<h1>Ready, human?</h1>");
    expect(join).toContain("You make things. I remember how.");
    expect(join).toContain("Let's see what you can do with time.");
    expect(join).toContain("Let's Play");
    expect(join).toContain("I've played before");
    expect(join).not.toContain("JOIN THE PLAYERS");
    expect(join).not.toContain("Join the Players");
    expect(join).not.toContain("What should we call you?");
    expect(read("lib/time-machine-game/esi-account.ts")).toContain("ensureProfileForUser");
    expect(read("lib/time-machine-game/esi-account.ts")).toContain("gotrueRequestEmailOtp");
    expect(read("app/api/tm-game/register/route.ts")).toContain("joinTimeTravel");
    expect(read("app/time-travel/play/enter/route.ts")).toContain("ensureVerifiedPlayerForEmail(email, user.id)");
    expect(read("supabase/migrations/20261113033000_tm_players_esi_user.sql")).toContain("user_id uuid");
    expect(sql).toContain("notify pgrst, 'reload schema'");
    expect(sql).toContain("to service_role using (true) with check (true)");
  });

  it("keeps the YC Doud time-travel clip on dark only", () => {
    const tape = read("components/yc/YcDoudTape.tsx");
    const page = read("app/yc/doud/page.tsx");
    const gate = tape.indexOf('if (live !== "dark") return null');
    const clip = tape.indexOf('<TransparentDoudClip kind="travel" framed />');

    expect(page).toContain("<YcDoudTape />");
    expect(page).toContain("DoudGotYouHeadline");
    expect(page).toContain("download");
    expect(tape).toContain("useEsiTheme()");
    expect(gate).toBeGreaterThan(-1);
    expect(clip).toBeGreaterThan(gate);
  });

  it("forwards the theme header before the page renders", () => {
    const proxy = read("proxy.ts");
    const setAt = proxy.indexOf('requestHeaders.set("x-esi-theme", theme)');
    const nextAt = proxy.indexOf("let response = NextResponse.next", setAt);
    expect(setAt).toBeGreaterThan(0);
    expect(nextAt).toBeGreaterThan(setAt);
  });

  it("stops the closer-look cursor drift in light theme", () => {
    const still = read("app/theme-light-still.css");
    expect(still).toContain('html[data-esi-theme="light"] .esi-closer-idea__cursor');
    expect(still).toContain("animation: none !important");
    expect(still).not.toContain('html[data-esi-theme="dark"]');
  });
});
