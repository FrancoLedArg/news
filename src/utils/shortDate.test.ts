import { describe, expect, it } from "vitest";

import { shortDate } from "./shortDate";

// Noon in Argentina, which is three hours behind UTC all year.
const now = new Date("2026-12-20T15:00:00Z");

describe("shortDate", () => {
  it("shows today's hour", () => {
    expect(shortDate(new Date("2026-12-20T14:02:00Z"), now)).toBe("Hoy, 11:02");
  });

  it("shows yesterday's hour", () => {
    expect(shortDate(new Date("2026-12-19T22:40:00Z"), now)).toBe(
      "Ayer, 19:40",
    );
  });

  it("counts days in Argentina, where it is still yesterday after midnight UTC", () => {
    expect(shortDate(new Date("2026-12-20T02:30:00Z"), now)).toBe(
      "Ayer, 23:30",
    );
  });

  it("shows the day and month of an older date this year", () => {
    expect(shortDate(new Date("2026-12-15T12:00:00Z"), now)).toBe("15 dic");
    expect(shortDate(new Date("2026-03-02T12:00:00Z"), now)).toBe("2 mar");
  });

  it("adds the year to a date from another year", () => {
    expect(shortDate(new Date("2025-12-15T12:00:00Z"), now)).toBe(
      "15 dic 2025",
    );
  });

  it("can keep the hour of any date", () => {
    const keepHour = { alwaysHour: true };
    expect(shortDate(new Date("2026-12-20T14:02:00Z"), now, keepHour)).toBe(
      "Hoy, 11:02",
    );
    expect(shortDate(new Date("2026-12-09T13:40:00Z"), now, keepHour)).toBe(
      "9 dic, 10:40",
    );
    expect(shortDate(new Date("2025-12-09T13:40:00Z"), now, keepHour)).toBe(
      "9 dic 2025, 10:40",
    );
  });

  it("calls the last day of the year yesterday on New Year's Day", () => {
    expect(
      shortDate(
        new Date("2026-12-31T20:00:00Z"),
        new Date("2027-01-01T12:00:00Z"),
      ),
    ).toBe("Ayer, 17:00");
  });
});
