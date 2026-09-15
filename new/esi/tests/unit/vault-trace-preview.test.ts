import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VaultTracePreview } from "@/components/projects/VaultTracePreview";

vi.mock("@/lib/profile/avatar-url", () => ({
  sanitizeAvatarUrl: (url: string) => url.startsWith("data:") ? null : url.trim() || null,
}));
vi.mock("@/components/projects/VaultFaceMedia", () => ({
  VaultFaceMedia: ({ src, className }: { src: string; className: string }) =>
    createElement("img", { src, className, alt: "" }),
}));

const render = (overlay?: Record<string, unknown>) =>
  renderToStaticMarkup(createElement(VaultTracePreview, { overlay }));

describe("Vault Trace previews", () => {
  it("restores the saved original beneath an existing transparent drawing", () => {
    const html = render({ still_url: "/original-car.jpg", overlay_url: "/yellow-trace.png" });
    expect(html).toContain('aria-label="Trace over original post"');
    expect(html).toContain('src="/original-car.jpg" class="esi-vault-trace-sheet__still"');
    expect(html).toContain('src="/yellow-trace.png"');
    expect(html).toContain('class="esi-vault-trace-sheet__ink"');
    expect(html.indexOf('class="esi-vault-trace-sheet__original"'))
      .toBeLessThan(html.indexOf('class="esi-vault-trace-sheet__ink"'));
  });

  it("uses each trace's saved original, even when the vault contains multiple posts", () => {
    const first = render({ still_url: "/car.jpg", overlay_url: "/trace-one.png" });
    const second = render({ still_url: "/house.jpg", overlay_url: "/trace-two.png" });
    expect(first).not.toContain("/house.jpg");
    expect(second).toContain("/house.jpg");
    expect(second).not.toContain("/car.jpg");
  });

  it("keeps legacy drawings without an original visible", () => {
    const html = render({ overlay_url: "/legacy.png" });
    expect(html).toContain('aria-label="Trace drawing"');
    expect(html).toContain('src="/legacy.png"');
    expect(html).not.toContain('class="esi-vault-trace-sheet__original"');
  });

  it("does not add a preview to text-only or invalid trace metadata", () => {
    expect(render()).toBe("");
    expect(render({ still_url: "/original.jpg" })).toBe("");
    expect(render({ overlay_url: 42 })).toBe("");
    expect(render({ overlay_url: "data:image/png;base64,example" })).toBe("");
  });
});
