import { createFileRoute, Link } from "@tanstack/react-router";
import { GraduationCap, Users, BookOpen, CalendarCheck, Plus, AlertTriangle } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell, Panel } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { attendanceRate, useDB } from "@/lib/store";

const QUICK = {
  admin: [["/students", "Add student"], ["/attendance", "Mark attendance"], ["/announcements", "New announcement"], ["/accounts", "Create account"]],
  faculty: [["/attendance", "Mark attendance"], ["/announcements", "New announcement"]],
  student: [["/attendance", "My attendance"], ["/courses", "My courses"]],
} as const;

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Smart Campus Management" },
      { name: "description", content: "Students, faculty, courses, attendance and announcements in one campus dashboard." },
      { property: "og:title", content: "Smart Campus Management" },
      { property: "og:description", content: "Students, faculty, courses, attendance and announcements in one campus dashboard." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const students = useDB((d) => d.students);
  const faculty = useDB((d) => d.faculty);
  const courses = useDB((d) => d.courses);
  const attendance = useDB((d) => d.attendance);
  const announcements = useDB((d) => d.announcements);
  const dashboardStats = useDB((d) => d.dashboardStats);
  const serviceErrors = useDB((d) => d.serviceErrors);
  const role = useDB((d) => d.user?.role) ?? "student";
  const isStudent = role === "student";

  const totalStudents = dashboardStats?.summary?.totalStudents ?? students.length;
  const totalFaculty = dashboardStats?.summary?.totalFaculty ?? faculty.length;
  const totalCourses = dashboardStats?.summary?.totalCourses ?? courses.length;
  const overallRate = dashboardStats?.summary?.attendanceRate ?? attendanceRate(attendance);

  const stats = [
    { label: "Students", value: totalStudents, icon: GraduationCap },
    { label: "Faculty", value: totalFaculty, icon: Users },
    { label: "Courses", value: totalCourses, icon: BookOpen },
    { label: "Attendance", value: `${overallRate}%`, icon: CalendarCheck },
  ].filter((s) => !isStudent || s.label === "Courses" || s.label === "Attendance").map((s) => isStudent ? { ...s, label: `My ${s.label.toLowerCase()}` } : s);

  const fallbackByDate = Object.entries(
    attendance.reduce<Record<string, typeof attendance>>((m, a) => ((m[a.date] ??= []).push(a), m), {}),
  ).sort(([a], [b]) => a.localeCompare(b)).slice(-7).map(([date, l]) => ({ date: date.slice(5), rate: attendanceRate(l) }));

  const byDate = dashboardStats?.attendanceTrend?.length ? dashboardStats.attendanceTrend : fallbackByDate;

  const fallbackEnroll = ["Computer Science", "Electronics", "Mechanical", "Business"].map((d) => ({ dept: d.split(" ")[0], students: students.filter((s) => s.department === d).length }));
  const enroll = dashboardStats?.enrollmentByDepartment?.length
    ? dashboardStats.enrollmentByDepartment.map((d) => ({ dept: String(d.dept || "").split(" ")[0], students: d.students }))
    : fallbackEnroll;

  const recentAnnouncements = dashboardStats?.recentAnnouncements?.length ? dashboardStats.recentAnnouncements : announcements.slice(0, 4);
  const recentRegistrations = dashboardStats?.recentRegistrations?.length
    ? dashboardStats.recentRegistrations
    : [...students].sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))).slice(0, 5);

  const degradedServices = Object.entries(dashboardStats?.serviceStatus ?? {})
    .filter(([, st]) => st !== "ok")
    .map(([name]) => name);
  const errorEntries = Object.entries(serviceErrors);

  const tip = { contentStyle: { borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)" } };

  return (
    <AppShell title="Dashboard">
      {(errorEntries.length > 0 || degradedServices.length > 0) && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            Some microservices are currently degraded ({[...errorEntries.map(([k]) => k), ...degradedServices].join(", ")}). Showing cached or partial data.
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-center gap-4 rounded-xl border bg-card p-5 shadow-card">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Icon className="h-6 w-6" /></div>
            <div><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-bold">{value}</p></div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {QUICK[role].map(([to, l]) => (
          <Button key={to} variant="outline" size="sm" asChild><Link to={to}><Plus className="h-4 w-4" />{l}</Link></Button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Attendance trend (%)">
          <div className="h-64"><ResponsiveContainer><LineChart data={byDate}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="date" fontSize={12} /><YAxis domain={[0, 100]} fontSize={12} /><Tooltip {...tip} /><Line type="monotone" dataKey="rate" stroke="var(--chart-1)" strokeWidth={2.5} /></LineChart></ResponsiveContainer></div>
        </Panel>
        {!isStudent && <Panel title="Enrollment by department">
          <div className="h-64"><ResponsiveContainer><BarChart data={enroll}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="dept" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip {...tip} /><Bar dataKey="students" fill="var(--chart-2)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Panel>}
        <Panel title="Recent announcements">
          <ul className="space-y-3">
            {recentAnnouncements.slice(0, 4).map((a) => (
              <li key={a.id} className="rounded-lg bg-muted p-3">
                <div className="flex justify-between gap-2"><p className="font-medium">{a.title}</p><span className="shrink-0 text-xs text-muted-foreground">{a.date}</span></div>
                <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{a.content}</p>
              </li>
            ))}
            {!recentAnnouncements.length && <p className="text-sm text-muted-foreground">No announcements yet.</p>}
          </ul>
        </Panel>
        {!isStudent && <Panel title="Recent registrations">
          <ul className="divide-y">
            {recentRegistrations.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <div><p className="font-medium">{s.name}</p><p className="text-muted-foreground">{s.department}</p></div>
                <span className="text-muted-foreground">{s.createdAt}</span>
              </li>
            ))}
          </ul>
        </Panel>}
      </div>
    </AppShell>
  );
}
