import { useSyncExternalStore } from "react";
import { apiService } from "@/services/api";

export type Role = "admin" | "faculty" | "student";
export type Student = { id: string; userId: string; name: string; email: string; rollNo: string; department: string; year: string; createdAt: string };
export type Faculty = { id: string; userId: string; name: string; email: string; employeeId: string; department: string; designation: string };
export type Course = { id: string; code: string; name: string; department: string; credits: string; facultyId: string };
export type AttendanceStatus = "Present" | "Absent" | "Late";
export type Attendance = { id: string; studentId: string; courseId: string; date: string; status: AttendanceStatus };
export type Announcement = { id: string; title: string; content: string; category: string; date: string; author: string };
export type User = { id: string; name: string; email: string; role: Role | null; phone: string };

export type DashboardStats = {
  summary: {
    totalStudents: number;
    totalFaculty: number;
    totalCourses: number;
    totalEnrollments?: number;
    attendanceRate: number;
  };
  attendanceTrend: { date: string; fullDate?: string; rate: number; total?: number }[];
  enrollmentByDepartment: { dept: string; students: number }[];
  recentAnnouncements: Announcement[];
  recentRegistrations: { id: string; name: string; department: string; createdAt: string }[];
  serviceStatus?: Record<string, string>;
};

export type DB = {
  ready: boolean;
  loading: boolean;
  user: User | null;
  students: Student[];
  faculty: Faculty[];
  courses: Course[];
  attendance: Attendance[];
  announcements: Announcement[];
  dashboardStats: DashboardStats | null;
  serviceErrors: Record<string, string>;
};
export type Collection = "students" | "faculty" | "courses" | "attendance" | "announcements";

const empty: DB = {
  ready: false,
  loading: false,
  user: null,
  students: [],
  faculty: [],
  courses: [],
  attendance: [],
  announcements: [],
  dashboardStats: null,
  serviceErrors: {},
};
let db: DB = empty;
const listeners = new Set<() => void>();
const set = (patch: Partial<DB>) => { db = { ...db, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

export function useDB<T>(sel: (d: DB) => T): T {
  return useSyncExternalStore(subscribe, () => sel(db), () => sel(empty));
}

async function loadTable(k: Collection) {
  try {
    let list: unknown[] = [];
    if (k === "students") {
      const res = await apiService.students.getAll({ limit: 500 });
      list = res.data ?? [];
    } else if (k === "faculty") {
      const res = await apiService.faculty.getAll({ limit: 500 });
      list = res.data ?? [];
    } else if (k === "courses") {
      const res = await apiService.courses.getAll({ limit: 500 });
      list = res.data ?? [];
    } else if (k === "attendance") {
      const res = await apiService.attendance.getAll({ limit: 1000 });
      list = res.data ?? [];
    } else if (k === "announcements") {
      const res = await apiService.announcements.getAll({ limit: 100 });
      list = res.data ?? [];
    }
    const nextErrors = { ...db.serviceErrors };
    delete nextErrors[k];
    set({ [k]: list, serviceErrors: nextErrors } as Partial<DB>);
  } catch (err) {
    const message = (err as Error).message || `Failed to load ${k}`;
    console.warn(`Failed to load ${k}:`, message);
    set({ serviceErrors: { ...db.serviceErrors, [k]: message } });
  }
}

export async function loadDashboardStats() {
  try {
    const res = await apiService.dashboard.getStats();
    const nextErrors = { ...db.serviceErrors };
    delete nextErrors["dashboard"];
    set({ dashboardStats: res.data ?? null, serviceErrors: nextErrors });
  } catch (err) {
    const message = (err as Error).message || "Dashboard service unavailable";
    console.warn("Failed to load dashboard stats:", message);
    set({ serviceErrors: { ...db.serviceErrors, dashboard: message } });
  }
}

export async function refresh() {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  if (!token) {
    set({ ...empty, ready: true, loading: false });
    return;
  }

  set({ loading: true });
  try {
    const userProfile = await apiService.auth.getMe();
    set({
      user: {
        id: userProfile.id,
        name: userProfile.name,
        email: userProfile.email,
        phone: userProfile.phone || "",
        role: userProfile.role as Role,
      },
    });

    const tablesToLoad: Collection[] =
      userProfile.role === "student"
        ? ["courses", "attendance", "announcements"]
        : ["students", "faculty", "courses", "attendance", "announcements"];

    await Promise.all([...tablesToLoad.map(loadTable), loadDashboardStats()]);
  } catch (err) {
    console.warn("Failed to refresh session:", err);
    if (typeof window !== "undefined") {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
    set({ ...empty, ready: true, loading: false });
    return;
  }
  set({ ready: true, loading: false });
}

let started = false;
export function startAuthSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  void refresh();
  window.addEventListener("storage", (e) => {
    if (e.key === "token") void refresh();
  });
}

export const api = {
  async login(email: string, password: string) {
    await apiService.auth.login(email.trim(), password);
    await refresh();
  },
  async logout() {
    await apiService.auth.logout();
    set({ ...empty, ready: true });
  },
  async updateProfile(u: User) {
    await apiService.accounts.updateProfile({ name: u.name, phone: u.phone });
    await refresh();
  },
  async create<K extends Collection>(k: K, item: Omit<DB[K][number], "id">) {
    if (k === "attendance") {
      assertUniqueAttendance(db, item as Attendance);
      await apiService.attendance.mark(item as Record<string, unknown>);
    } else if (k === "students") {
      await apiService.students.create(item);
    } else if (k === "faculty") {
      await apiService.faculty.create(item);
    } else if (k === "courses") {
      await apiService.courses.create(item);
    } else if (k === "announcements") {
      await apiService.announcements.create(item);
    }
    await Promise.all([loadTable(k), loadDashboardStats()]);
  },
  async update<K extends Collection>(k: K, id: string, item: Partial<DB[K][number]>) {
    if (k === "attendance") {
      await apiService.attendance.update(id, item as Record<string, unknown>);
    } else if (k === "students") {
      await apiService.students.update(id, item);
    } else if (k === "faculty") {
      await apiService.faculty.update(id, item);
    } else if (k === "courses") {
      await apiService.courses.update(id, item);
    } else if (k === "announcements") {
      await apiService.announcements.update(id, item);
    }
    await Promise.all([loadTable(k), loadDashboardStats()]);
  },
  async remove(k: Collection, id: string) {
    if (k === "attendance") {
      await apiService.attendance.remove(id);
    } else if (k === "students") {
      await apiService.students.remove(id);
    } else if (k === "faculty") {
      await apiService.faculty.remove(id);
    } else if (k === "courses") {
      await apiService.courses.remove(id);
    } else if (k === "announcements") {
      await apiService.announcements.remove(id);
    }
    await Promise.all([loadTable(k), loadDashboardStats()]);
  },
};

/** Who can change what. The backend enforces the exact same rules. */
export const PERMISSIONS = {
  manageRecords: (r: Role | null) => r === "admin",
  manageAttendance: (r: Role | null) => r === "admin" || r === "faculty",
  manageAnnouncements: (r: Role | null) => r === "admin" || r === "faculty",
  viewStudents: (r: Role | null) => r === "admin" || r === "faculty",
  viewFaculty: (r: Role | null) => r === "admin" || r === "faculty",
  manageAccounts: (r: Role | null) => r === "admin",
};

export function assertUniqueAttendance(d: Pick<DB, "attendance">, a: Pick<Attendance, "studentId" | "courseId" | "date">, ignoreId?: string) {
  if (d.attendance.some((x) => x.id !== ignoreId && x.studentId === a.studentId && x.courseId === a.courseId && x.date === a.date))
    throw new Error("Attendance already marked for this student, course and date");
}

export function attendanceRate(list: Pick<Attendance, "status">[]) {
  if (!list.length) return 0;
  const score = list.reduce((s, a) => s + (a.status === "Present" ? 1 : a.status === "Late" ? 0.5 : 0), 0);
  return Math.round((score / list.length) * 100);
}
