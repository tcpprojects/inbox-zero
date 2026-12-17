import { describe, expect, it } from "vitest";
import {
  combineDateAndTime,
  getDefaultCustomSnooze,
  getGmailSnoozePresets,
} from "./snooze-presets";

describe("getGmailSnoozePresets", () => {
  it("matches Gmail Android on Wednesday evening (Tomorrow, This weekend, Next week)", () => {
    const wedEvening = new Date(2026, 11, 16, 21, 46, 0);
    const presets = getGmailSnoozePresets(wedEvening);
    expect(presets.map((p) => p.label)).toEqual([
      "Tomorrow",
      "This weekend",
      "Next week",
    ]);
    expect(presets[0].until.getDate()).toBe(17);
    expect(presets[0].until.getHours()).toBe(8);
    expect(presets[1].until.getDate()).toBe(19);
    expect(presets[2].until.getDate()).toBe(21);
  });

  it("shows Later today, Tomorrow, Next week on Wednesday morning", () => {
    const wedMorning = new Date(2026, 11, 16, 10, 0, 0);
    const presets = getGmailSnoozePresets(wedMorning);
    expect(presets.map((p) => p.label)).toEqual([
      "Later today",
      "Tomorrow",
      "Next week",
    ]);
    expect(presets[0].until.getDate()).toBe(16);
    expect(presets[0].until.getHours()).toBe(18);
  });

  it("never produces duplicate or past timestamps for any day/time", () => {
    for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
      for (const hour of [0, 7, 12, 16, 17, 21, 23]) {
        const now = new Date(2026, 11, 14 + dayOffset, hour, 30, 0);
        const presets = getGmailSnoozePresets(now);
        expect(presets).toHaveLength(3);
        const times = presets.map((p) => p.until.getTime());
        expect(new Set(times).size).toBe(3);
        for (const time of times) {
          expect(time).toBeGreaterThan(now.getTime());
        }
        expect(times[0]).toBeLessThan(times[1]);
        expect(times[1]).toBeLessThan(times[2]);
      }
    }
  });
});

describe("combineDateAndTime & getDefaultCustomSnooze", () => {
  it("combines local date and HH:MM cleanly", () => {
    const base = new Date(2026, 11, 17, 0, 0, 0);
    const combined = combineDateAndTime(base, "14:30");
    expect(combined).not.toBeNull();
    expect(combined?.getFullYear()).toBe(2026);
    expect(combined?.getMonth()).toBe(11);
    expect(combined?.getDate()).toBe(17);
    expect(combined?.getHours()).toBe(14);
    expect(combined?.getMinutes()).toBe(30);
  });

  it("defaults custom snooze to tomorrow morning in the evening", () => {
    const wedEvening = new Date(2026, 11, 16, 21, 46, 0);
    const def = getDefaultCustomSnooze(wedEvening);
    expect(def.date.getDate()).toBe(17);
    expect(def.timeValue).toBe("08:00");
  });
});
