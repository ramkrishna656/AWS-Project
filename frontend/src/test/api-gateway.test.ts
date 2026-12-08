import { describe, expect, it, vi, beforeEach } from "vitest";
import apiClient, { apiService } from "@/services/api";

describe("Frontend API Gateway Integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("routes accounts and profile calls to /accounts endpoints", async () => {
    const getSpy = vi.spyOn(apiClient, "get").mockResolvedValue({ success: true, data: [] });
    const postSpy = vi.spyOn(apiClient, "post").mockResolvedValue({ success: true, data: { id: "1" } });
    const putSpy = vi.spyOn(apiClient, "put").mockResolvedValue({ success: true, data: { id: "1" } });
    const delSpy = vi.spyOn(apiClient, "delete").mockResolvedValue({ success: true });

    await apiService.accounts.getAll();
    expect(getSpy).toHaveBeenCalledWith("/accounts");

    await apiService.users.create({ email: "a@campus.edu" });
    expect(postSpy).toHaveBeenCalledWith("/accounts", { email: "a@campus.edu" });

    await apiService.users.updateProfile({ name: "Test" });
    expect(putSpy).toHaveBeenCalledWith("/accounts/profile", { name: "Test" });

    await apiService.accounts.remove("u1");
    expect(delSpy).toHaveBeenCalledWith("/accounts/u1");
  });

  it("routes dashboard, students, faculty, courses, attendance, and announcements through gateway paths", async () => {
    const getSpy = vi.spyOn(apiClient, "get").mockResolvedValue({ success: true, data: {} });

    await apiService.dashboard.getStats();
    await apiService.students.getAll({ department: "CS" });
    await apiService.faculty.getAssignments("f1");
    await apiService.courses.getAll({});
    await apiService.attendance.getPercentage({ courseId: "c1" });
    await apiService.announcements.getAll({});
    await apiService.gateway.getServicesHealth();

    expect(getSpy).toHaveBeenCalledWith("/dashboard/stats", { params: undefined });
    expect(getSpy).toHaveBeenCalledWith("/students", { params: { department: "CS" } });
    expect(getSpy).toHaveBeenCalledWith("/faculty/f1/assignments");
    expect(getSpy).toHaveBeenCalledWith("/courses", { params: {} });
    expect(getSpy).toHaveBeenCalledWith("/attendance/percentage", { params: { courseId: "c1" } });
    expect(getSpy).toHaveBeenCalledWith("/announcements", { params: {} });
    expect(getSpy).toHaveBeenCalledWith("/health/services");
  });
});
