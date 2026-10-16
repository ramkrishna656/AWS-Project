import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, Panel } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { createAccount, deleteAccount } from "@/lib/accounts.functions";
import { refresh, useDB, type Role } from "@/lib/store";

export const Route = createFileRoute("/accounts")({
  head: () => ({ meta: [{ title: "Accounts — Smart Campus" }, { name: "description", content: "Create logins for administrators, faculty and students." }, { property: "og:title", content: "Accounts — Smart Campus" }, { property: "og:description", content: "Create logins for administrators, faculty and students." }] }),
  component: () => <AppShell title="Accounts" allow={["admin"]}><Accounts /></AppShell>,
});

type Account = { id: string; name: string; email: string; role: Role | "none" };
const sel = "h-9 w-full rounded-md border border-input bg-card px-3 text-sm";
const blank = { fullName: "", email: "", password: "", role: "student" as Role, recordId: "" };

function Accounts() {
  const students = useDB((d) => d.students);
  const faculty = useDB((d) => d.faculty);
  const me = useDB((d) => d.user?.id);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [form, setForm] = useState<typeof blank | null>(null);
  const [busy, setBusy] = useState(false);
  const create = useServerFn(createAccount);
  const remove = useServerFn(deleteAccount);

  const load = useCallback(async () => {
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email").order("created_at"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    setAccounts((profiles ?? []).map((p) => ({ id: p.id, name: p.full_name, email: p.email, role: roles?.find((r) => r.user_id === p.id)?.role ?? "none" })));
  }, []);
  useEffect(() => { void load(); }, [load]);

  const unlinked = form?.role === "faculty" ? faculty.filter((f) => !f.userId) : students.filter((s) => !s.userId);

  async function submit() {
    if (!form) return;
    if (!form.fullName.trim() || !/^\S+@\S+\.\S+$/.test(form.email)) { toast.error("Enter a name and valid email"); return; }
    if (form.password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    if (form.role !== "admin" && !form.recordId) { toast.error(`Pick the ${form.role} record this login belongs to`); return; }
    setBusy(true);
    try {
      await create({ data: { ...form, recordId: form.role === "admin" ? undefined : form.recordId } });
      toast.success("Account created — share the email and password with the user");
      setForm(null);
      await Promise.all([load(), refresh()]);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  function pickRecord(id: string) {
    const rec = [...students, ...faculty].find((r) => r.id === id);
    setForm((f) => f && ({ ...f, recordId: id, fullName: f.fullName || rec?.name || "", email: f.email || rec?.email || "" }));
  }

  return (
    <Panel>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Everyone who can sign in. Faculty and students are linked to their records.</p>
        <Button onClick={() => setForm({ ...blank })}><Plus className="h-4 w-4" />New account</Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Role</th><th /></tr></thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id} className="border-b last:border-0">
                <td className="px-3 py-3">{a.name || "—"}</td><td className="px-3 py-3">{a.email}</td>
                <td className="px-3 py-3"><span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium capitalize text-accent-foreground">{a.role}</span></td>
                <td className="px-3 py-2 text-right">{a.id !== me && (
                  <Button size="icon" variant="ghost" aria-label="Remove account" onClick={async () => {
                    if (!confirm(`Remove ${a.email}'s login?`)) return;
                    try { await remove({ data: { userId: a.id } }); toast.success("Account removed"); await Promise.all([load(), refresh()]); } catch (e) { toast.error((e as Error).message); }
                  }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                )}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>New account</DialogTitle></DialogHeader>
          {form && (
            <div className="grid gap-4">
              <div><Label className="mb-1.5 block">Role</Label>
                <select className={sel} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role, recordId: "" })}>
                  <option value="student">Student</option><option value="faculty">Faculty</option><option value="admin">Administrator</option>
                </select>
              </div>
              {form.role !== "admin" && (
                <div><Label className="mb-1.5 block">{form.role === "faculty" ? "Faculty record" : "Student record"}</Label>
                  <select className={sel} value={form.recordId} onChange={(e) => pickRecord(e.target.value)}>
                    <option value="">Select…</option>
                    {unlinked.map((r) => <option key={r.id} value={r.id}>{r.name} — {r.email}</option>)}
                  </select>
                  {!unlinked.length && <p className="mt-1 text-xs text-muted-foreground">Everyone here already has a login. Add the record first.</p>}
                </div>
              )}
              <div><Label className="mb-1.5 block">Full name</Label><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
              <div><Label className="mb-1.5 block">Login email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label className="mb-1.5 block">Temporary password</Label><Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" /></div>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setForm(null)}>Cancel</Button><Button onClick={submit} disabled={busy}>{busy ? "Creating…" : "Create account"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
