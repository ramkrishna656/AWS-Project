import { describe, expect, it } from "vitest";
import { assertUniqueAttendance, attendanceRate } from "@/lib/store";

const rec = { id: "a", studentId: "s1", courseId: "c1", date: "2026-10-16", status: "Present" as const };

describe("attendance rules", () => {
  it("blocks a duplicate for the same student, course and date", () => {
    expect(() => assertUniqueAttendance({ attendance: [rec] }, rec)).toThrow();
  });
  it("allows the same student on a different date", () => {
    expect(() => assertUniqueAttendance({ attendance: [rec] }, { ...rec, date: "2026-10-17" })).not.toThrow();
  });
  it("calculates percentage with late as half", () => {
    expect(attendanceRate([{ status: "Present" }, { status: "Late" }, { status: "Absent" }, { status: "Present" }])).toBe(63);
  });
});
