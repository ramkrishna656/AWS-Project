import { useSyncExternalStore } from "react";

export type Student = { id: string; name: string; email: string; rollNo: string; department: string; year: string; createdAt: string };
export type Faculty = { id: string; name: string; email: string; employeeId: string; department: string; designation: string };
export type Course = { id: string; code: string; name: string; department: string; credits: string; facultyId: string };
export type AttendanceStatus = "Present" | "Absent" | "Late";
export type Attendance = { id: string; studentId: string; courseId: string; date: string; status: AttendanceStatus };
export type Announcement = { id: string; title: string; content: string; category: string; date: string; author: string };
export type User = { name: string; email: string; role: string; phone: string };

export type DB = {
  user: User | null;
  students: Student[];
  faculty: Faculty[];
  courses: Course[];
  attendance: Attendance[];
  announcements: Announcement[];
};
export type Collection = "students" | "faculty" | "courses" | "attendance" | "announcements";

const KEY = "smart-campus-db-v1";
export const DEMO = { email: "admin@campus.edu", password: "admin123" };
const uid = () => Math.random().toString(36).slice(2, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

function seed(): DB {
  const depts: string[] = ["Computer Science", "Electronics", "Mechanical", "Business"];
  const names = ["Aarav Sharma", "Priya Nair", "Rohan Das", "Ananya Iyer", "Vikram Rao", "Sneha Patel", "Kabir Mehta", "Isha Gupta", "Arjun Reddy", "Meera Joshi", "Dev Malhotra", "Tara Sen"];
  const students: Student[] = names.map((n, i) => ({
    id: uid(), name: n, email: n.split(" ")[0]!.toLowerCase() + "@campus.edu", rollNo: `SC${2400 + i}`,
    department: depts[i % 4]!, year: String((i % 4) + 1), createdAt: daysAgo(i * 3),
  }));
  const faculty: Faculty[] = [
    ["Dr. Kavita Rao", "Professor"], ["Dr. Sameer Khan", "Associate Professor"], ["Prof. Leela Menon", "Assistant Professor"], ["Dr. Rajiv Bose", "Professor"],
  ].map(([n, d], i) => ({ id: uid(), name: n!, email: n!.split(" ")[1]!.toLowerCase() + "@campus.edu", employeeId: `EMP${100 + i}`, department: depts[i]!, designation: d! }));
  const courses: Course[] = [
    ["CS101", "Data Structures"], ["EC201", "Digital Circuits"], ["ME110", "Thermodynamics"], ["BA150", "Marketing Basics"], ["CS210", "Web Development"],
  ].map(([c, n], i) => ({ id: uid(), code: c!, name: n!, department: depts[i % 4]!, credits: String(3 + (i % 2)), facultyId: faculty[i % 4]!.id }));
  const statuses: AttendanceStatus[] = ["Present", "Present", "Present", "Late", "Absent"];
  const attendance: Attendance[] = [];
  for (let d = 0; d < 6; d++)
    students.slice(0, 8).forEach((s, i) => attendance.push({ id: uid(), studentId: s.id, courseId: courses[i % 5]!.id, date: daysAgo(d), status: statuses[(i + d) % 5]! }));
  const announcements: Announcement[] = [
    { id: uid(), title: "Mid-term exams schedule released", content: "Mid-term exams begin next Monday. Check the notice board for timings.", category: "Academic", date: daysAgo(1), author: "Exam Cell" },
    { id: uid(), title: "Annual Tech Fest registrations open", content: "Register your teams for hackathon, robotics and quiz events.", category: "Event", date: daysAgo(3), author: "Student Council" },
    { id: uid(), title: "Library hours extended", content: "The central library will stay open until 10 PM during exams.", category: "General", date: daysAgo(5), author: "Librarian" },
  ];
  return { user: null, students, faculty, courses, attendance, announcements };
}

let db: DB | null = null;
const listeners = new Set<() => void>();
function load(): DB {
  if (db) return db;
  if (typeof window === "undefined") return (db = seed());
  try { const raw = localStorage.getItem(KEY); db = raw ? JSON.parse(raw) : seed(); } catch { db = seed(); }
  return db!;
}
function commit(next: DB) {
  db = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

export function useDB<T>(sel: (d: DB) => T): T {
  return useSyncExternalStore(subscribe, () => sel(load()), () => sel(load()));
}

export const api = {
  login(email: string, password: string) {
    if (email.trim().toLowerCase() !== DEMO.email || password !== DEMO.password) throw new Error("Invalid email or password");
    commit({ ...load(), user: load().user ?? { name: "Campus Admin", email: DEMO.email, role: "Administrator", phone: "+91 98765 43210" } });
  },
  logout() { commit({ ...load(), user: null }); },
  updateProfile(u: User) { commit({ ...load(), user: u }); },
  create<K extends Collection>(k: K, item: Omit<DB[K][number], "id">) {
    const d = load();
    if (k === "attendance") assertUniqueAttendance(d, item as Attendance);
    commit({ ...d, [k]: [{ ...item, id: uid() }, ...d[k]] });
  },
  update<K extends Collection>(k: K, id: string, item: Partial<DB[K][number]>) {
    const d = load();
    const list = d[k] as { id: string }[];
    const merged = { ...list.find((x) => x.id === id), ...item } as Attendance;
    if (k === "attendance") assertUniqueAttendance(d, merged, id);
    commit({ ...d, [k]: list.map((x) => (x.id === id ? { ...x, ...item } : x)) });
  },
  remove(k: Collection, id: string) {
    const d = load();
    commit({ ...d, [k]: (d[k] as { id: string }[]).filter((x) => x.id !== id) });
  },
  reset() { commit({ ...seed(), user: load().user }); },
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
