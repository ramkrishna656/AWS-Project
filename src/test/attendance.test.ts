import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
const { assertUniqueAttendance, attendanceRate, PERMISSIONS } = await import("@/lib/store");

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

describe("role permissions", () => {
  it("only admins manage student, faculty and course records", () => {
    expect(PERMISSIONS.manageRecords("admin")).toBe(true);
    expect(PERMISSIONS.manageRecords("faculty")).toBe(false);
    expect(PERMISSIONS.manageRecords("student")).toBe(false);
  });
  it("faculty can mark attendance and post announcements, students cannot", () => {
    expect(PERMISSIONS.manageAttendance("faculty")).toBe(true);
    expect(PERMISSIONS.manageAnnouncements("faculty")).toBe(true);
    expect(PERMISSIONS.manageAttendance("student")).toBe(false);
    expect(PERMISSIONS.manageAnnouncements("student")).toBe(false);
  });
  it("students cannot open the student or faculty lists", () => {
    expect(PERMISSIONS.viewStudents("student")).toBe(false);
    expect(PERMISSIONS.viewFaculty("student")).toBe(false);
  });
  it("only admins create accounts", () => {
    expect(PERMISSIONS.manageAccounts("admin")).toBe(true);
    expect(PERMISSIONS.manageAccounts("faculty")).toBe(false);
  });
});
