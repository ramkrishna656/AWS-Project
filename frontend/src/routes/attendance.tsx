import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Panel } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, attendanceRate, PERMISSIONS, useDB, type AttendanceStatus } from "@/lib/store";

export const Route = createFileRoute("/attendance")({
  head: () => ({ meta: [{ title: "Attendance — Smart Campus" }, { name: "description", content: "Mark and track attendance." }, { property: "og:title", content: "Attendance — Smart Campus" }, { property: "og:description", content: "Mark and track attendance." }] }),
  component: AttendancePage,
});

const STATUSES: AttendanceStatus[] = ["Present", "Absent", "Late"];
const badge: Record<AttendanceStatus, string> = { Present: "bg-success/15 text-success", Absent: "bg-destructive/15 text-destructive", Late: "bg-warning/20 text-foreground" };
const sel = "h-9 w-full rounded-md border border-input bg-card px-3 text-sm";

function AttendancePage() {
  const user = useDB((d) => d.user);
  const students = useDB((d) => d.students);
  const courses = useDB((d) => d.courses);
  const records = useDB((d) => d.attendance);
  const canMark = useDB((d) => PERMISSIONS.manageAttendance(d.user?.role ?? null));
  const [form, setForm] = useState({ courseId: "", studentId: "", date: new Date().toISOString().slice(0, 10), status: "Present" as AttendanceStatus });
  const [filter, setFilter] = useState("");

  const name = (id: string) => students.find((s) => s.id === id)?.name ?? (user?.role === "student" ? user.name : "Unknown");
  const course = (id: string) => courses.find((c) => c.id === id)?.code ?? "—";
  const list = records.filter((r) => !filter || r.studentId === filter).sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  async function mark() {
    if (!form.courseId || !form.studentId || !form.date) { toast.error("Select course, student and date"); return; }
    try { await api.create("attendance", form); toast.success("Attendance marked"); } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <AppShell title="Attendance">
      <div className="grid gap-4 lg:grid-cols-3">
        {canMark && <Panel title="Mark attendance">
          <div className="space-y-3">
            <div><Label className="mb-1.5 block">Course</Label><select className={sel} value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}><option value="">Select…</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}</select></div>
            <div><Label className="mb-1.5 block">Student</Label><select className={sel} value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}><option value="">Select…</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div><Label className="mb-1.5 block">Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-2">
              {STATUSES.map((s) => <Button key={s} type="button" variant={form.status === s ? "default" : "outline"} onClick={() => setForm({ ...form, status: s })}>{s}</Button>)}
            </div>
            <Button className="w-full" onClick={mark}>Save attendance</Button>
          </div>
        </Panel>}

        <Panel title={canMark ? "History" : "My attendance"} className={canMark ? "lg:col-span-2" : "lg:col-span-3"}>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            {canMark && <select className={`${sel} max-w-xs`} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All students</option>{students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>}
            <span className="text-sm text-muted-foreground">Attendance rate: <b className="text-foreground">{attendanceRate(list)}%</b> · {list.length} records</span>
          </div>
          <div className="max-h-[520px] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card"><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-2">Date</th><th className="px-3 py-2">Student</th><th className="px-3 py-2">Course</th><th className="px-3 py-2">Status</th><th /></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="px-3 py-2">{r.date}</td><td className="px-3 py-2">{name(r.studentId)}</td><td className="px-3 py-2">{course(r.courseId)}</td>
                    <td className="px-3 py-2">
                      {!canMark ? <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge[r.status]}`}>{r.status}</span> : <select aria-label="Status" className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge[r.status]}`} value={r.status} onChange={async (e) => { try { await api.update("attendance", r.id, { status: e.target.value as AttendanceStatus }); toast.success("Updated"); } catch (err) { toast.error((err as Error).message); } }}>
                        {STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>}
                    </td>
                    <td className="px-3 py-2 text-right">{canMark && <Button size="icon" variant="ghost" aria-label="Delete" onClick={async () => { try { await api.remove("attendance", r.id); toast.success("Record deleted"); } catch (err) { toast.error((err as Error).message); } }}><Trash2 className="h-4 w-4 text-destructive" /></Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <p className="py-10 text-center text-muted-foreground">No records</p>}
          </div>
        </Panel>
      </div>
    </AppShell>
  );
}
