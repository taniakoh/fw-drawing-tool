import { describe, expect, it } from "vitest";
import { parseRoute, pathOf } from "./route";

describe("FW addresses", () => {
  it("reads each screen from its address", () => {
    expect(parseRoute("/")).toEqual({ kind: "list" });
    expect(parseRoute("/fw/new")).toEqual({ kind: "new" });
    expect(parseRoute("/fw/42")).toEqual({ kind: "fw", id: 42 });
    expect(parseRoute("/fw/42/")).toEqual({ kind: "fw", id: 42 });
    expect(parseRoute("/parts")).toEqual({ kind: "parts" });
  });

  it("shows the list for addresses that aren't an FW", () => {
    for (const p of ["/fw", "/fw/abc", "/fw/0", "/fw/-3", "/fw/1.5", "/other", "/fw/99999999999999999999"]) {
      expect(parseRoute(p)).toEqual({ kind: "list" });
    }
  });

  it("writes the address back the same way", () => {
    for (const p of ["/", "/fw/new", "/fw/7", "/parts"]) expect(pathOf(parseRoute(p))).toBe(p);
  });
});
