import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { shouldHardNavIi1PhoneTab } from "@/lib/nav/hard-navigate";
import {
  isPhonePagerShellPath,
  phonePagerRootId,
  phonePagerTabIdFromPath,
  phoneTabShellHref,
  phonePagerTabIdFromSearch,
} from "@/lib/nav/phone-tabs";

describe("shouldHardNavIi1PhoneTab", () => {
  it("hard-navs phone tabs off public profile and vault /u routes", () => {
    expect(shouldHardNavIi1PhoneTab("/u/maya")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/u/maya/chinatown")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/u/maya/vaults/abc-123")).toBe(true);
  });

  it("soft-navs between exact phone pager roots for keep-alive", () => {
    expect(shouldHardNavIi1PhoneTab("/explore", "/explore/line")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore/line", "/explore/profile")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore", "/explore/search")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore/search", "/explore/discover")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore/discover", "/explore")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore/discover", "/explore/search")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore")).toBe(false);
    expect(shouldHardNavIi1PhoneTab(null)).toBe(false);
  });

  it("hard-navs out of the phone shell for Create and Insights", () => {
    expect(shouldHardNavIi1PhoneTab("/explore", "/explore/create")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/explore/profile", "/explore/insights")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/explore/line", "/explore/create")).toBe(true);
  });

  it("hard-navs nested Search routes and non-pager hops", () => {
    expect(shouldHardNavIi1PhoneTab("/explore/search/foo")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/dashboard", "/explore/search")).toBe(true);
  });
});

describe("phonePagerRootId / phonePagerTabIdFromPath", () => {
  it("classifies How /explore/discover as explore, not Here home", () => {
    expect(phonePagerRootId("/explore")).toBe("home");
    expect(phonePagerRootId("/explore/discover")).toBe("explore");
    expect(phonePagerRootId("/explore/discover/")).toBe("explore");
    expect(phonePagerTabIdFromPath("/explore/discover")).toBe("explore");
    expect(phonePagerTabIdFromPath("/explore")).toBe("home");
  });

  it("keeps nested profile under profile; nested is not an exact root", () => {
    expect(phonePagerRootId("/explore/profile/settings")).toBe(null);
    expect(phonePagerTabIdFromPath("/explore/profile/settings")).toBe("profile");
  });

  it("treats only the five tab rooms as the pager shell", () => {
    expect(isPhonePagerShellPath("/explore")).toBe(true);
    expect(isPhonePagerShellPath("/explore/profile")).toBe(true);
    expect(isPhonePagerShellPath("/explore/create")).toBe(false);
    expect(isPhonePagerShellPath("/explore/profile/settings")).toBe(false);
  });

  it("uses Line-style shell hrefs (/explore?tab=) for dock taps", () => {
    expect(phoneTabShellHref("home")).toBe("/explore");
    expect(phoneTabShellHref("profile")).toBe("/explore?tab=mine");
    expect(phoneTabShellHref("messages")).toBe("/explore?tab=line");
    expect(phoneTabShellHref("search")).toBe("/explore?tab=pine");
    expect(phoneTabShellHref("explore")).toBe("/explore?tab=dine");
    expect(phonePagerTabIdFromSearch("?tab=line")).toBe("messages");
    expect(phonePagerTabIdFromSearch("tab=chronicle")).toBe("explore");
    expect(phonePagerTabIdFromSearch("tab=pine")).toBe("search");
    expect(phonePagerTabIdFromSearch("tab=dine")).toBe("explore");
    expect(phonePagerTabIdFromSearch("tab=wine")).toBe("home");
    expect(phonePagerTabIdFromSearch("tab=ours")).toBe("search");
    expect(phonePagerTabIdFromSearch("tab=how")).toBe("explore");
    expect(phonePagerTabIdFromSearch("tab=here")).toBe("home");
    expect(phonePagerTabIdFromSearch("tab=then")).toBe("explore");
    expect(phonePagerTabIdFromSearch("tab=now")).toBe("home");
    expect(phonePagerTabIdFromSearch("tab=mine")).toBe("profile");
    expect(phonePagerTabIdFromSearch("tab=search")).toBe("search");
  });
});

describe("II.I phone tab shell", () => {
  it("soft-navs pager roots and hard-navs when required", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toContain("shouldHardNavIi1PhoneTab(pathname, tab.href)");
    expect(src).toContain("switchPhonePagerTab");
    expect(src).toContain("onHardNavClick(tab.href, e)");
    expect(src).not.toMatch(/router\.push\(tab\.href\)/);
    expect(src).not.toMatch(/router\.replace\(next\)/);
  });

  it("does not swipe-navigate when the touch starts on a floating dock", () => {
    const src = readFileSync(join(process.cwd(), "lib/ui/phone-page-swipe.ts"), "utf8");
    expect(src).toContain(".ii1-line-dock");
    expect(src).toContain(".ii1-search-dock");
  });

  it("passes search target to hard-nav swipe check", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toContain("shouldHardNavIi1PhoneTab");
    expect(src).toMatch(/shouldHardNavIi1PhoneTab\(pathname, href\)/);
  });

  it("keeps phone pager panels alive across soft hops and freezes on leave", () => {
    const gate = readFileSync(join(process.cwd(), "components/explore/ExploreShellGate.tsx"), "utf8");
    const keep = readFileSync(join(process.cwd(), "components/feed/Ii1PhoneTabKeepAlive.tsx"), "utf8");
    expect(gate).toContain("Ii1PhoneTabKeepAlive");
    expect(keep).toContain("ii1-phone-keepalive");
    expect(keep).toContain("ClientPanel");
    expect(keep).toContain("phonePagerTabIdFromPath");
    expect(keep).toContain("setPhonePagerDisplayTab");
    expect(keep).not.toMatch(/router\.replace\(/);
    expect(keep).not.toContain("warmDoneRef");
    expect(keep).toContain("askedTabId");
    expect(keep).toContain("notePhonePagerTabCached");
    expect(keep).toContain("prefetchExploreTabData");
    expect(keep).toContain("scheduleExploreTabIdle");
    expect(keep).toContain("isPhonePagerShellPath");
    expect(keep).toContain("inert");
  });

  it("pins phone chrome to the active tab, not hidden keep-alive rooms", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toContain("data-ii1-tab={resolved}");
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).toContain('.ii1-app[data-ii1-tab="search"]');
    expect(css).toContain(".ii1-phone-keepalive__panel.is-active .ii1-profile-posts");
    expect(css).not.toMatch(/\.ii1-app:has\(\.ii1-search\) \.ii1-phone-top/);
  });

  it("keeps phone bottom tabs stationary (not a draggable dock)", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toContain('className="ii1-phone-tabs"');
    expect(src).not.toContain("useDraggableDock");
    expect(src).not.toContain("ii1-phone-tabs--locked");
    expect(src).not.toContain("ii1-phone-tabs-pos");
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).not.toContain(".ii1-phone-tabs--locked");
    expect(css).toMatch(/\.ii1-phone-tabs\s*\{[^}]*position:\s*fixed/);
    expect(css).toMatch(/\.ii1-phone-tabs\s*\{[^}]*translate3d\(-50%,\s*0,\s*0\)/);
  });

  it("switches tabs like Line dock: /explore?tab= only, no path hops", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    const ui = readFileSync(join(process.cwd(), "lib/nav/phone-pager-ui.ts"), "utf8");
    const tabs = readFileSync(join(process.cwd(), "lib/nav/phone-tabs.ts"), "utf8");
    expect(src).toContain("switchPhonePagerTab");
    expect(src).toContain("phoneTabShellHref");
    expect(src).toContain("usePhonePagerUi");
    expect(ui).toContain("replacePhonePagerTabUrl");
    expect(ui).toContain("phoneTabShellHref");
    expect(ui).toContain("history.replaceState");
    expect(ui).toMatch(/switchPhonePagerTab\(id: Ii1PhonePagerTabId\)/);
    expect(tabs).toContain('`/explore?tab=${q}`');
    expect(tabs).toContain("phoneTabShellHref");
  });
});
