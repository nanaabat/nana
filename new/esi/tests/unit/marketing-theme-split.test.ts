import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("light still pages versus dark films", () => {
  it("shows the real Doud recordings on the sneak peek page", () => {
    const page = read("components/landing-aba/SneakPeekFilms.tsx");
    const clips = read("components/landing-aba/doud-clips.ts");
    expect(clips).toContain("/doud-clips/doud-blender-sketch.mp4");
    expect(clips).toContain("/doud-clips/doud-freecad-sketch.mp4");
    expect(clips).toContain("/doud-clips/doud-hey-doud-build-it.mp4");
    expect(clips).toContain("/doud-clips/doud-inkscape-sketch.mp4");
    expect(clips).toContain("/doud-clips/doud-pearl-matte-backdrop.mp4");
    expect(page).not.toContain("DOUD_CLIPS.hey");
    expect(page).toContain("DOUD_CLIPS.blender");
    expect(page).toContain("DOUD_CLIPS.fits");
    expect(page).not.toContain("DOUD_CLIPS.freecad");
    expect(page).not.toContain("DOUD_CLIPS.inkscape");
    expect(page).not.toContain("DOUD_CLIPS.mascot");
    expect(page).not.toContain("Simulated");
    expect(page).not.toContain("Scripted demo");
    expect(page).not.toContain("Test backdrop");
    expect(page).not.toContain("Real recordings");
    expect(page).toContain("<JoinDouds />");
    expect(page).toContain("Doud fits in.");
    expect(page).toContain("Pearl on dark, matte on light.");
    expect(page.indexOf("DOUD_CLIPS.blender")).toBeLessThan(page.indexOf("DOUD_CLIPS.fits"));
    expect(page).toContain('href="/waitlist"');
    expect(page).toContain("join douds");
    expect(page).not.toContain("Wanna sneak a peek?");
    expect(page).not.toContain("PlayQueueForm");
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
