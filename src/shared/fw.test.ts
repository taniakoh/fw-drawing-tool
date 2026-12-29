import { afterEach, describe, expect, it } from "vitest";
import { copyOfFw, emptyFw, localDay } from "./fw";

const tz = process.env.TZ;
afterEach(() => { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; });

describe("Today's date", () => {
  it("is the day on the clock here, not in UTC: 7:30am in Singapore is already that day", () => {
    process.env.TZ = "Asia/Singapore";
    const early = new Date("2026-12-29T07:30:00+08:00");
    expect(early.toISOString().slice(0, 10)).toBe("2026-12-28");
    expect(localDay(early)).toBe("2026-12-29");
    expect(localDay(new Date("2027-01-01T00:05:00+08:00"))).toBe("2027-01-01");
  });
});

describe("A duplicate", () => {
  it("leaves the D/O No. and required-by behind, is dated today, and keeps the rest", () => {
    const old = { ...emptyFw("2026-09-16"), doNo: "09/0974", customer: "Altech", requestor: "Terrence", requiredBy: "2026-09-28", requiredTime: "11:00", slings: [{ description: "Tag in red", quantity: "2 sets" }] };
    expect(copyOfFw(old, "2026-12-29")).toEqual({ ...old, date: "2026-12-29", doNo: "", requiredBy: "", requiredTime: "" });
    expect(old.doNo).toBe("09/0974");
  });
});
