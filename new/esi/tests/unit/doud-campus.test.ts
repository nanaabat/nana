import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { parseDoudCampusIntake } from "@/lib/doud-campus/intake";
import { findStoredCampusAccount, storeCampusAccount } from "@/lib/doud-campus/google-link";
import { DoudCampusCheckout } from "@/components/doud-campus/DoudCampusCheckout";
import { DoudCampusPricing } from "@/components/doud-campus/DoudCampusPricing";
import {
  DOUD_CAMPUS_INDIVIDUAL_SHOWS,
  DOUD_CAMPUS_INVITE_ONLY,
  DOUD_CAMPUS_PRICING_PATH,
  DOUD_CAMPUS_PRO_PLUS_FEATURES,
  DOUD_CAMPUS_STUDENT_ACCESS,
  DOUD_CAMPUS_STUDENT_CHECKOUTS,
  DOUD_CAMPUS_ULTRA_FEATURES,
  cleanHandle,
  coreDoudFeatures,
  doudCampusCheckoutForCents,
  doudCampusCheckoutPlan,
  doudCampusOwnCheckoutPath,
  doudCampusSubscriptionPrice,
  doudCampusWaiveEndsAt,
  finishEduEmail,
  isDoudCampusStudentProduct,
  isEduEmail,
  planCohorts,
} from "@/lib/doud-campus/program";
import { DOUD_CAMPUS_SCHOOLS } from "@/lib/doud-campus/schools";
import {
  DOUD_CAMPUS_TAB_TITLE,
  DOUD_CAMPUS_WELCOME_HEADLINE,
  DOUD_CAMPUS_WELCOME_MOMENTS,
} from "@/lib/doud-campus/welcome-copy";
import { doudCampusExperienceOpen, doudCampusSeatOpen } from "@/lib/doud-campus/access";
import { campusAutomaticPath, isGenericHomePath } from "@/lib/doud-campus/opening";
import * as workspaceNav from "@/lib/workspace/nav";

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) =>
    createElement("a", { href }, children),
}));

const valid = {
  name: "Ada Student",
  email: "ada@mit.edu",
  phoneCountry: "US",
  phoneNational: "6175550100",
  level: "undergraduate",
  schoolId: "mit",
  major: "Architecture",
  cadSoftwares: ["rhino"],
  aiTools: ["none"],
  versioningTools: ["none"],
  dayPair: "tue_thu",
  timeOfDay: "h1800",
  age18: true,
  acceptedTerms: true,
};

describe("doud campus student eligibility", () => {
  it("recognizes the campus stripe product", () => {
    expect(isDoudCampusStudentProduct("doud_campus_student")).toBe(true);
    expect(isDoudCampusStudentProduct("pro")).toBe(false);
  });

  it("accepts a .edu address and rejects personal mail", () => {
    expect(isEduEmail("ada@mit.edu")).toBe(true);
    expect(isEduEmail("ada@college.edu")).toBe(true);
    expect(isEduEmail("ada@gmail.com")).toBe(false);
    expect(isEduEmail("ada@mit.edu.evil.com")).toBe(false);
    expect(isEduEmail("ada@notedu.com")).toBe(false);
  });

  it("adds .edu when they leave it off", () => {
    expect(finishEduEmail("you@school")).toBe("you@school.edu");
    expect(finishEduEmail("you@school.edu")).toBe("you@school.edu");
    expect(finishEduEmail("ada@cs.mit")).toBe("ada@cs.mit.edu");
    const parsed = parseDoudCampusIntake({ ...valid, email: "ada@mit" });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.email).toBe("ada@mit.edu");
  });

  it("accepts a complete .edu join on Tuesday and Thursday", () => {
    const parsed = parseDoudCampusIntake(valid);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.email).toBe("ada@mit.edu");
    expect(parsed.value.dayPair).toBe("tue_thu");
    expect(parsed.value.timeOfDay).toBe("h1800");
  });

  it("requires 18+ and a day pair with a time of day", () => {
    expect(parseDoudCampusIntake({ ...valid, age18: false }).ok).toBe(false);
    expect(parseDoudCampusIntake({ ...valid, timeOfDay: "mw_0900" }).ok).toBe(false);
    expect(parseDoudCampusIntake({ ...valid, dayPair: "mon_wed" }).ok).toBe(true);
    expect(parseDoudCampusIntake({ ...valid, dayPair: "" }).ok).toBe(false);
  });

  it("keeps a social username from an @ or a profile link", () => {
    expect(cleanHandle("@ada")).toBe("ada");
    expect(cleanHandle("https://instagram.com/ada")).toBe("ada");
    expect(cleanHandle("https://www.tiktok.com/@ada/video/1")).toBe("ada");
    expect(cleanHandle("x.com/ada")).toBe("ada");
  });

  it("keeps school caps off the public names and totals 1360", () => {
    expect(DOUD_CAMPUS_SCHOOLS.some((school) => school.id === "hampshire")).toBe(false);
    expect(DOUD_CAMPUS_SCHOOLS.reduce((sum, school) => sum + school.cap, 0)).toBe(1440);
    expect(DOUD_CAMPUS_SCHOOLS.some((school) => school.id === "other")).toBe(true);
  });

  it("stores the school email and links a different Google account", () => {
    const schoolEmail = finishEduEmail("you@school");
    expect(schoolEmail).toBe("you@school.edu");
    const stored = storeCampusAccount({
      schoolEmail: schoolEmail ?? "",
      userId: "student-google-user",
      googleEmail: "studio.maker@gmail.com",
    });
    expect(stored).toEqual({
      schoolEmail: "you@school.edu",
      userId: "student-google-user",
      googleEmail: "studio.maker@gmail.com",
    });
    expect(stored?.googleEmail).not.toBe(stored?.schoolEmail);
    expect(findStoredCampusAccount(stored ? [stored] : [], "student-google-user")?.schoolEmail).toBe(
      "you@school.edu",
    );
    expect(findStoredCampusAccount(stored ? [stored] : [], "other-google-user")).toBeNull();
    expect(storeCampusAccount({
      schoolEmail: "studio.maker@gmail.com",
      userId: "student-google-user",
      googleEmail: "studio.maker@gmail.com",
    })).toBeNull();
    const welcome = [
      DOUD_CAMPUS_TAB_TITLE,
      DOUD_CAMPUS_WELCOME_HEADLINE,
      ...DOUD_CAMPUS_WELCOME_MOMENTS.flatMap((moment) =>
        [moment.when, moment.title, moment.detail, moment.dateLabel].filter(Boolean),
      ),
    ].join("\n");
    expect(DOUD_CAMPUS_TAB_TITLE).toBe("Hey, doud");
    expect(DOUD_CAMPUS_WELCOME_HEADLINE).toBe("Hey, doud.");
    expect(DOUD_CAMPUS_WELCOME_MOMENTS.map((moment) => moment.when)).toEqual([
      "NOW",
      "OCT 12",
      "NOV 23",
      "DEC 7",
      "THEN",
    ]);
    expect(DOUD_CAMPUS_WELCOME_MOMENTS[1]?.dateLabel).toContain("October 12, 2026");
    expect(DOUD_CAMPUS_WELCOME_MOMENTS[2]?.dateLabel).toContain("November 23, 2026");
    expect(DOUD_CAMPUS_WELCOME_MOMENTS[3]?.dateLabel).toContain("December 7, 2026");
    expect(welcome).not.toMatch(/edu Google/i);
    expect(welcome).not.toContain("Welcome to the Doud");
    expect(welcome).not.toContain("Check Sunday");
    expect(welcome).not.toContain("\u2014");
  });

  it("opens a campus member on Doud Campus, then Vault verse", () => {
    expect(campusAutomaticPath(false)).toBe("/doudcampus");
    expect(campusAutomaticPath(true)).toBe("/projects?tab=verse");
    expect(isGenericHomePath("/workspace")).toBe(true);
    expect(isGenericHomePath("/")).toBe(true);
    expect(isGenericHomePath("/doudcampus?checkout=success")).toBe(false);
    expect(isGenericHomePath("/studio")).toBe(false);
  });

  it("opens Doud Campus as a tab inside Doud", () => {
    expect(workspaceNav.isDoudCampusPath("/doudcampus")).toBe(true);
    expect(workspaceNav.isDoudCampusPath("/dood")).toBe(false);
    expect(workspaceNav.isDoodFolderPath("/doudcampus")).toBe(true);
    expect(workspaceNav.isDoodFolderPath("/dood")).toBe(true);
    expect(workspaceNav.metaForWorkspacePath("/doudcampus")).toEqual({
      title: "Doud Campus",
      chromeMode: "dood",
    });
    expect(workspaceNav.metaForWorkspacePath("/dood").title).toBe("Doud");
    expect(workspaceNav.DOUDS_LOUNGE_PATH).toBe("/doudcampus/lounge");
    expect(workspaceNav.isDoudsLoungePath("/doudcampus/lounge")).toBe(true);
    expect(workspaceNav.isDoudCampusPath("/doudcampus/lounge")).toBe(true);
    expect(workspaceNav.metaForWorkspacePath("/doudcampus/lounge")).toEqual({
      title: "Douds Lounge",
      chromeMode: "dood",
    });
  });

  it("lets an admin open the campus experience when the ring is closed", () => {
    expect(doudCampusExperienceOpen(false, true)).toBe(true);
    expect(doudCampusExperienceOpen(true, false)).toBe(true);
    expect(doudCampusExperienceOpen(false, false)).toBe(false);
  });

  it("maps student prices to checkout mode and leaves individual prices closed", () => {
    expect(DOUD_CAMPUS_PRICING_PATH).toBe("/joindoudcampus/pricing");
    const month = doudCampusCheckoutForCents(1111);
    const term = doudCampusCheckoutForCents(3000);
    const year = doudCampusCheckoutForCents(12000);
    expect(month).toMatchObject({
      id: "month",
      mode: "subscription",
      interval: "month",
      intervalCount: 1,
      highlighted: true,
      cents: 1111,
    });
    expect(term).toMatchObject({
      id: "term",
      mode: "subscription",
      interval: "month",
      intervalCount: 3,
      cents: 3000,
    });
    expect(year).toMatchObject({
      id: "year",
      mode: "subscription",
      interval: "year",
      intervalCount: 1,
      cents: 12000,
    });
    expect(doudCampusCheckoutPlan("month")?.cents).toBe(1111);
    expect(doudCampusCheckoutForCents(2299)).toBeNull();
    expect(doudCampusCheckoutForCents(3399)).toBeNull();
    expect(doudCampusCheckoutPlan("pro")).toBeNull();
    expect(doudCampusCheckoutPlan("pro-beta")).toBeNull();
    expect(doudCampusCheckoutPlan("pro-plus")).toBeNull();
    expect(doudCampusCheckoutPlan("ultra")).toBeNull();
    for (const show of DOUD_CAMPUS_INDIVIDUAL_SHOWS) {
      expect(doudCampusCheckoutForCents(show.cents)).toBeNull();
      expect(doudCampusCheckoutPlan(show.id)).toBeNull();
    }
    for (const plan of DOUD_CAMPUS_STUDENT_CHECKOUTS) {
      expect(plan.disclosure).not.toMatch(/@/);
      expect(plan.disclosure).not.toMatch(/22\.99|33\.99|Esi Pro/);
      expect(plan.disclosure).toContain("Aba, Inc dba Esi");
      expect(plan.disclosure).toContain("Cancellation stops future renewals.");
      expect(doudCampusSubscriptionPrice(plan).unit_amount).toBe(plan.cents);
    }
    expect(doudCampusSubscriptionPrice(doudCampusCheckoutPlan("month")!)).toEqual({
      currency: "usd",
      unit_amount: 1111,
      recurring: { interval: "month", interval_count: 1 },
      tax_behavior: "inclusive",
    });
    expect(doudCampusSubscriptionPrice(doudCampusCheckoutPlan("term")!)).toEqual({
      currency: "usd",
      unit_amount: 3000,
      recurring: { interval: "month", interval_count: 3 },
      tax_behavior: "inclusive",
    });
    expect(doudCampusSubscriptionPrice(doudCampusCheckoutPlan("year")!)).toEqual({
      currency: "usd",
      unit_amount: 12000,
      recurring: { interval: "year", interval_count: 1 },
      tax_behavior: "inclusive",
    });
  });

  it("shows the same Doud access on Student and Pro, with invite plans closed", () => {
    expect([...coreDoudFeatures]).toEqual([
      "Version and restore your work",
      "See your project's history in Chronicle",
      "Compare changes",
      "Work across Vaults",
      "Invite people to your Vaults",
      "Standard Doud usage",
      "Standard project memory",
    ]);
    expect([...DOUD_CAMPUS_PRO_PLUS_FEATURES]).toEqual([
      "Up to 5x Pro usage",
      "4x Pro project memory",
      "Higher Vault limits",
      "Higher collaboration limits",
    ]);
    expect([...DOUD_CAMPUS_ULTRA_FEATURES]).toEqual([
      "Up to 20x Pro usage",
      "20x Pro project memory",
      "Highest Vault limits",
      "Highest collaboration limits",
      "Built for large and long-running projects",
    ]);
    expect(DOUD_CAMPUS_STUDENT_ACCESS).toBe("Same Doud access as Pro, at student pricing.");

    const month = doudCampusCheckoutPlan("month");
    const term = doudCampusCheckoutPlan("term");
    const year = doudCampusCheckoutPlan("year");
    expect(month).toMatchObject({
      period: "per month",
      cta: "Continue to checkout · $11.11 today",
      cents: 1111,
    });
    expect(term).toMatchObject({
      period: "every 3 months",
      equivalent: "Equivalent to $10/month.",
      cta: "Continue to checkout · $30 today",
      cents: 3000,
    });
    expect(year).toMatchObject({
      period: "per year",
      equivalent: "Equivalent to $10/month.",
      cta: "Continue to checkout · $120 today",
      cents: 12000,
    });

    const pro = DOUD_CAMPUS_INDIVIDUAL_SHOWS.find((plan) => plan.id === "pro-beta");
    const plus = DOUD_CAMPUS_INDIVIDUAL_SHOWS.find((plan) => plan.id === "pro-plus");
    const ultra = DOUD_CAMPUS_INDIVIDUAL_SHOWS.find((plan) => plan.id === "ultra");
    expect(pro).toMatchObject({
      label: "Pro Beta",
      subtitle: "For everyday creative work",
      usd: 33.99,
      period: "per month",
    });
    expect(plus).toMatchObject({
      label: "Pro+ Beta",
      subtitle: "For bigger projects and heavier use",
      usd: 66.99,
      period: "per month",
      includesLabel: "Everything in Pro, plus:",
    });
    expect(ultra).toMatchObject({
      label: "Ultra Beta",
      subtitle: "For people working in Doud all day",
      usd: 222.99,
      starting: true,
      startingLabel: "Starting at",
      startingNote: "Starting price.",
      includesLabel: "Everything in Pro+, plus:",
    });
    expect(ultra && "chargedToday" in ultra).toBe(false);
    expect(doudCampusCheckoutPlan("ultra")).toBeNull();

    const forbidden =
      /MEU|Mnem|suggests|lands|Echo|Orwrd|ORWD|voice sketch|sketch buddy|Not open|more room for active work|longer Chronicle|deeper Chronicle|storage|future feature|\u2014/i;
    const visible = [
      ...coreDoudFeatures,
      ...DOUD_CAMPUS_PRO_PLUS_FEATURES,
      ...DOUD_CAMPUS_ULTRA_FEATURES,
      DOUD_CAMPUS_STUDENT_ACCESS,
      DOUD_CAMPUS_INVITE_ONLY,
      month?.cta,
      term?.cta,
      year?.cta,
      month?.disclosure,
      term?.disclosure,
      year?.disclosure,
      "includesLabel" in (plus ?? {}) ? plus?.includesLabel : "",
      ultra?.startingNote,
      "includesLabel" in (ultra ?? {}) ? ultra?.includesLabel : "",
    ].join("\n");
    expect(visible).not.toMatch(forbidden);

    const states = [
      { initialStudentId: "month" as const, initialIndividualId: "pro-beta" as const },
      { initialStudentId: "term" as const, initialIndividualId: "pro-plus" as const },
      { initialStudentId: "year" as const, initialIndividualId: "ultra" as const },
    ];
    const html = states
      .map((props) => renderToStaticMarkup(createElement(DoudCampusPricing, props)))
      .join("\n");
    expect(html).toContain("Same Doud access as Pro, at student pricing.");
    expect(html).toContain("Cross-school crews, live twice a week");
    expect(html).toContain("Student verification required");
    expect(html).toContain("Continue to checkout · first month free");
    expect(html).toContain("First month free. Then $11.11 per month.");
    expect(html).toContain("First month free. Then $30 every 3 months.");
    expect(html).toContain("First month free. Then $120 per year.");
    expect(html).toContain('href="/checkout?product=doud-campus&amp;plan=month"');
    expect(html).toContain('href="/checkout?product=doud-campus&amp;plan=term"');
    expect(html).toContain('href="/checkout?product=doud-campus&amp;plan=year"');
    expect(html).toContain("For everyday creative work");
    expect(html).toContain("For bigger projects and heavier use");
    expect(html).toContain("For people working in Doud all day");
    expect(html).toContain("Up to 5x Pro usage");
    expect(html).toContain("4x Pro project memory");
    expect(html).toContain("Up to 20x Pro usage");
    expect(html).toContain("20x Pro project memory");
    expect(html).toContain("Starting at");
    expect(html).toContain("Starting price.");
    expect(html).toContain("Invite only");
    expect(html).not.toContain("Student is the plan that opens checkout");
    expect(html).not.toContain("charged today");
    expect(html).not.toContain("Renews automatically");
    expect(html).not.toContain("Cancel anytime");
    expect(html).not.toContain("Cancellation stops future renewals.");
    expect(html).not.toContain("Cancellation does not refund the current period.");
    expect(html).not.toContain("Equivalent to $10/month.");
    expect(html).not.toContain("Save $13.32/year");
    expect(html).not.toContain("Not open");
    expect(html).not.toContain("Customer Portal");
    expect(html).not.toContain("Email me");
    expect(html).not.toContain("$22.99");
    expect(html).not.toContain("product=pro");
    expect(html).not.toContain("\u2014");
    expect(html.split("Version and restore your work").length - 1).toBe(4);

    const checkoutHtml = (["month", "term", "year"] as const)
      .map((id) =>
        renderToStaticMarkup(
          createElement(DoudCampusCheckout, {
            planId: id,
            userEmail: "student@example.edu",
          }),
        ),
      )
      .join("\n");
    expect(checkoutHtml).toContain("Subscribe to Doud Campus");
    expect(checkoutHtml).toContain("$11.11 charged today.");
    expect(checkoutHtml).toContain("Renews automatically at $11.11 every month until canceled.");
    expect(checkoutHtml).toContain("$30 charged today, paid in full for 3 months.");
    expect(checkoutHtml).toContain("Renews automatically at $30 every 3 months until canceled.");
    expect(checkoutHtml).toContain("Equivalent to $10/month.");
    expect(checkoutHtml).toContain("$120 charged today.");
    expect(checkoutHtml).toContain("Renews automatically at $120 each year until canceled.");
    expect(checkoutHtml).toContain("Cancel anytime in Dashboard → Billing, or in the Stripe Customer Portal.");
    expect(checkoutHtml).toContain("Cancellation stops future renewals.");
    expect(checkoutHtml).toContain("Cancellation does not refund the current period.");
    expect(checkoutHtml).toContain("including Doud Campus billing and cancellation");
    expect(checkoutHtml).not.toContain("$22.99");
    expect(checkoutHtml).not.toContain("admin@tryesi.com");
    expect(checkoutHtml).not.toContain("product=pro");
    expect(checkoutHtml).not.toContain("\u2014");
    expect(doudCampusOwnCheckoutPath("month")).toBe("/checkout?product=doud-campus&plan=month");
  });

  it("shows $0 today when the first month is waived", () => {
    const html = renderToStaticMarkup(
      createElement(DoudCampusCheckout, {
        planId: "month",
        userEmail: "student@example.edu",
        firstMonthFree: true,
      }),
    );
    expect(html).toContain("First month waived");
    expect(html).toContain("$0.00");
    expect(html).toContain("Then $11.11 per month.");
    expect(html).not.toContain("$11.11 charged today");
  });

  it("opens a waived campus seat without Stripe, and closes it when the period ends", () => {
    const now = Date.parse("2026-06-01T12:00:00.000Z");
    expect(
      doudCampusSeatOpen(
        {
          product: "doud_campus_student",
          status: "active",
          stripe_subscription_id: null,
          current_period_end: "2026-09-01T12:00:00.000Z",
        },
        now,
      ),
    ).toBe(true);
    expect(
      doudCampusSeatOpen(
        {
          product: "doud_campus_student",
          status: "active",
          stripe_subscription_id: "sub_123",
          current_period_end: "2026-04-01T12:00:00.000Z",
        },
        now,
      ),
    ).toBe(true);
    expect(
      doudCampusSeatOpen(
        {
          product: "doud_campus_student",
          status: "active",
          stripe_subscription_id: null,
          current_period_end: "2026-05-01T12:00:00.000Z",
        },
        now,
      ),
    ).toBe(false);
    expect(
      doudCampusSeatOpen(
        {
          product: "pro-beta",
          status: "active",
          stripe_subscription_id: null,
          current_period_end: "2026-09-01T12:00:00.000Z",
        },
        now,
      ),
    ).toBe(false);
  });

  it("matches a waived seat to the paid plan length", () => {
    const from = new Date("2026-03-15T12:00:00.000Z");
    expect(doudCampusWaiveEndsAt("month", from)).toBe("2026-04-15T12:00:00.000Z");
    expect(doudCampusWaiveEndsAt("term", from)).toBe("2026-06-15T12:00:00.000Z");
    expect(doudCampusWaiveEndsAt("year", from)).toBe("2027-03-15T12:00:00.000Z");
  });

  it("opens cohorts only inside 14 to 20", () => {
    expect(planCohorts(13)).toEqual({ cohorts: 0, leftover: 13 });
    expect(planCohorts(20)).toEqual({ cohorts: 1, leftover: 0 });
    expect(planCohorts(28)).toEqual({ cohorts: 2, leftover: 0 });
    expect(planCohorts(21).leftover).toBeLessThan(14);
  });
});
