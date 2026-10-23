import { useMemo, useState, type ReactNode } from "react";
import { Plus, Search, Pencil, Trash2, Eye, ArrowUpDown, Inbox } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { AppShell, Panel } from "@/components/AppShell";
import { api, useDB, type Collection, type Role } from "@/lib/store";

export type Field = {
  key: string;
  label: string;
  type?: "text" | "email" | "number" | "date" | "textarea" | "select";
  options?: { value: string; label: string }[];
  required?: boolean;
  inTable?: boolean;
  inForm?: boolean;
  render?: (row: Record<string, string>) => ReactNode;
};

const PAGE = 8;

export function CrudPage({ title, collection, noun, fields, canEdit, allow }: { title: string; collection: Exclude<Collection, "attendance">; noun: string; fields: Field[]; canEdit: boolean; allow?: Role[] | undefined }) {
  const rows = useDB((d) => d[collection]) as unknown as Record<string, string>[];
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: fields[0]!.key, dir: 1 });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Record<string, string> | null>(null);
  const [viewing, setViewing] = useState<Record<string, string> | null>(null);
  const [deleting, setDeleting] = useState<Record<string, string> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const cols = fields.filter((f) => f.inTable !== false);
  const formFields = fields.filter((f) => f.inForm !== false);

  const filtered = useMemo(() => {
    const s = q.toLowerCase();
    return rows
      .filter((r) => !s || fields.some((f) => String(r[f.key] ?? "").toLowerCase().includes(s)))
      .sort((a, b) => String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? ""), undefined, { numeric: true }) * sort.dir);
  }, [rows, q, sort, fields]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const cur = Math.min(page, pages);
  const visible = filtered.slice((cur - 1) * PAGE, cur * PAGE);

  const display = (f: Field, r: Record<string, string>) => f.render ? f.render(r) : f.options ? f.options.find((o) => o.value === r[f.key])?.label ?? "—" : r[f.key] || "—";

  const [busy, setBusy] = useState(false);
  async function save() {
    if (!editing) return;
    const errs: Record<string, string> = {};
    formFields.forEach((f) => {
      const v = (editing[f.key] ?? "").trim();
      if (f.required !== false && !v) errs[f.key] = `${f.label} is required`;
      else if (f.type === "email" && v && !/^\S+@\S+\.\S+$/.test(v)) errs[f.key] = "Enter a valid email";
    });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const { id, ...data } = editing;
    setBusy(true);
    try {
      if (id) await api.update(collection, id, data); else await api.create(collection, data as never);
      toast.success(`${noun} ${id ? "updated" : "added"}`);
      setEditing(null);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <AppShell title={title} allow={allow} actions={canEdit && <Button onClick={() => { setErrors({}); setEditing({}); }}><Plus className="h-4 w-4" /><span className="hidden sm:inline">Add {noun}</span></Button>}>
      <Panel>
        <div className="relative mb-4 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder={`Search ${title.toLowerCase()}…`} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        {visible.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-muted-foreground"><Inbox className="mb-3 h-10 w-10" />No {title.toLowerCase()} found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  {cols.map((f) => (
                    <th key={f.key} className="px-3 py-2 font-medium">
                      <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort((s) => ({ key: f.key, dir: s.key === f.key ? (-s.dir as 1 | -1) : 1 }))}>
                        {f.label}<ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r["id"]} className="border-b last:border-0 hover:bg-muted/50">
                    {cols.map((f) => <td key={f.key} className="max-w-xs truncate px-3 py-3">{display(f, r)}</td>)}
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <Button size="icon" variant="ghost" aria-label="View" onClick={() => setViewing(r)}><Eye className="h-4 w-4" /></Button>
                      {canEdit && <>
                        <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setErrors({}); setEditing({ ...r }); }}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => setDeleting(r)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>{filtered.length} total</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={cur <= 1} onClick={() => setPage(cur - 1)}>Prev</Button>
            <span>{cur} / {pages}</span>
            <Button size="sm" variant="outline" disabled={cur >= pages} onClick={() => setPage(cur + 1)}>Next</Button>
          </div>
        </div>
      </Panel>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.["id"] ? "Edit" : "Add"} {noun}</DialogTitle></DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            {formFields.map((f) => (
              <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
                <Label htmlFor={f.key} className="mb-1.5 block">{f.label}</Label>
                {f.type === "textarea" ? (
                  <Textarea id={f.key} rows={4} value={editing?.[f.key] ?? ""} onChange={(e) => setEditing({ ...editing!, [f.key]: e.target.value })} />
                ) : f.type === "select" ? (
                  <select id={f.key} className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm" value={editing?.[f.key] ?? ""} onChange={(e) => setEditing({ ...editing!, [f.key]: e.target.value })}>
                    <option value="">Select…</option>
                    {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : (
                  <Input id={f.key} type={f.type ?? "text"} value={editing?.[f.key] ?? ""} onChange={(e) => setEditing({ ...editing!, [f.key]: e.target.value })} />
                )}
                {errors[f.key] && <p className="mt-1 text-xs text-destructive">{errors[f.key]}</p>}
              </div>
            ))}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{noun} details</DialogTitle></DialogHeader>
          <dl className="grid gap-3">
            {viewing && fields.map((f) => (
              <div key={f.key}><dt className="text-xs uppercase tracking-wide text-muted-foreground">{f.label}</dt><dd className="whitespace-pre-wrap">{display(f, viewing)}</dd></div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this {noun.toLowerCase()}?</AlertDialogTitle>
            <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={async () => { try { await api.remove(collection, deleting!["id"]!); toast.success(`${noun} deleted`); } catch (e) { toast.error((e as Error).message); } setDeleting(null); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

export const DEPARTMENTS = ["Computer Science", "Electronics", "Mechanical", "Business"].map((d) => ({ value: d, label: d }));
