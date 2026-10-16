import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Role = "admin" | "faculty" | "student";
export type Student = { id: string; userId: string; name: string; email: string; rollNo: string; department: string; year: string; createdAt: string };
export type Faculty = { id: string; userId: string; name: string; email: string; employeeId: string; department: string; designation: string };
export type Course = { id: string; code: string; name: string; department: string; credits: string; facultyId: string };
export type AttendanceStatus = "Present" | "Absent" | "Late";
export type Attendance = { id: string; studentId: string; courseId: string; date: string; status: AttendanceStatus };
export type Announcement = { id: string; title: string; content: string; category: string; date: string; author: string };
export type User = { id: string; name: string; email: string; role: Role | null; phone: string };

export type DB = {
  ready: boolean;
  user: User | null;
  students: Student[];
  faculty: Faculty[];
  courses: Course[];
  attendance: Attendance[];
  announcements: Announcement[];
};
export type Collection = "students" | "faculty" | "courses" | "attendance" | "announcements";

const empty: DB = { ready: false, user: null, students: [], faculty: [], courses: [], attendance: [], announcements: [] };
let db: DB = empty;
const listeners = new Set<() => void>();
const set = (patch: Partial<DB>) => { db = { ...db, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

export function useDB<T>(sel: (d: DB) => T): T {
  return useSyncExternalStore(subscribe, () => sel(db), () => sel(empty));
}

const camel = (k: string) => k.replace(/_(\w)/g, (_, c: string) => c.toUpperCase());
const snake = (k: string) => k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
function fromRow<T>(row: Record<string, unknown>): T {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [camel(k), v == null ? "" : String(v)])) as T;
}
function toRow(item: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(item).filter(([k]) => k !== "id" && k !== "userId").map(([k, v]) => [snake(k), v === "" ? null : v]),
  );
}

const ORDER: Record<Collection, string> = { students: "name", faculty: "name", courses: "code", attendance: "date", announcements: "date" };

async function loadTable(k: Collection) {
  const { data, error } = await supabase.from(k).select("*").order(ORDER[k], { ascending: k === "students" || k === "faculty" || k === "courses" });
  if (error) throw error;
  set({ [k]: (data ?? []).map((r) => fromRow(r as Record<string, unknown>)) } as Partial<DB>);
}

export async function refresh() {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) { set({ ...empty, ready: true }); return; }
  const [{ data: profile }, { data: roles }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", auth.user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", auth.user.id),
  ]);
  const rank: Role[] = ["admin", "faculty", "student"];
  const role = rank.find((r) => roles?.some((x) => x.role === r)) ?? null;
  set({ user: { id: auth.user.id, name: profile?.full_name || auth.user.email || "", email: profile?.email || auth.user.email || "", phone: profile?.phone ?? "", role } });
  await Promise.all((["students", "faculty", "courses", "attendance", "announcements"] as Collection[]).map(loadTable));
  set({ ready: true });
}

let started = false;
export function startAuthSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  void refresh();
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(() => void refresh(), 0);
  });
}

function fail(error: { message: string; code?: string } | null) {
  if (!error) return;
  if (error.code === "23505") throw new Error("Attendance already marked for this student, course and date");
  if (error.code === "42501") throw new Error("You don't have permission to do that");
  throw new Error(error.message);
}

export const api = {
  async login(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message === "Invalid login credentials" ? "Invalid email or password" : error.message);
  },
  async logout() { await supabase.auth.signOut(); },
  async updateProfile(u: User) {
    const { error } = await supabase.from("profiles").update({ full_name: u.name, phone: u.phone }).eq("id", u.id);
    fail(error);
    await refresh();
  },
  async create<K extends Collection>(k: K, item: Omit<DB[K][number], "id">) {
    if (k === "attendance") assertUniqueAttendance(db, item as Attendance);
    const { error } = await supabase.from(k).insert(toRow(item as Record<string, unknown>) as never);
    fail(error);
    await loadTable(k);
  },
  async update<K extends Collection>(k: K, id: string, item: Partial<DB[K][number]>) {
    const { error } = await supabase.from(k).update(toRow(item as Record<string, unknown>) as never).eq("id" as never, id as never);
    fail(error);
    await loadTable(k);
  },
  async remove(k: Collection, id: string) {
    const { error } = await supabase.from(k).delete().eq("id" as never, id as never);
    fail(error);
    await loadTable(k);
  },
};

/** Who can change what. The database enforces the same rules. */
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
