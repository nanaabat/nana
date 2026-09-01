import { describe, expect, it } from "vitest";
import { parseSheetThreadInput, ECHO_SHEET_THREAD_COPY } from "@/lib/vault/sheet-thread";

describe("sheet-thread (Echo optional)", () => {
  it("defaults to no thread", () => {
    expect(parseSheetThreadInput({})).toEqual({ attach: false });
    expect(parseSheetThreadInput({ sheet_key: "a.3dm" })).toEqual({ attach: false });
  });

  it("parses existing thread_id", () => {
    expect(parseSheetThreadInput({ thread_id: "abc" })).toEqual({
      attach: true,
      thread_id: "abc",
    });
  });

  it("parses new thread_title", () => {
    expect(parseSheetThreadInput({ thread_title: "Cushioning" })).toEqual({
      attach: true,
      thread_title: "Cushioning",
    });
  });

  it("honors attach_thread false", () => {
    expect(
      parseSheetThreadInput({ thread_title: "Cushioning", attach_thread: false })
    ).toEqual({ attach: false });
  });

  it("documents thread is not Crit Line", () => {
    expect(ECHO_SHEET_THREAD_COPY.notLine).toMatch(/Crit Line/i);
    expect(ECHO_SHEET_THREAD_COPY.optional).toMatch(/optional/i);
  });
});
