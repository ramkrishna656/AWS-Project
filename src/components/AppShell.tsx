import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { LayoutDashboard, GraduationCap, Users, BookOpen, CalendarCheck, Megaphone, UserCircle, KeyRound, LogOut, Menu, X, School } from "lucide-react";
import { api, startAuthSync, useDB, type Role } from "@/lib/store";

const ALL: Role[] = ["admin", "faculty", "student"];
const STAFF: Role[] = ["admin", "faculty"];
const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ALL },
  { to: "/students", label: "Students", icon: GraduationCap, roles: STAFF },
  { to: "/faculty", label: "Faculty", icon: Users, roles: STAFF },
  { to: "/courses", label: "Courses", icon: BookOpen, roles: ALL },
  { to: "/attendance", label: "Attendance", icon: CalendarCheck, roles: ALL },
  { to: "/announcements", label: "Announcements", icon: Megaphone, roles: ALL },
  { to: "/accounts", label: "Accounts", icon: KeyRound, roles: ["admin"] as Role[] },
  { to: "/profile", label: "Profile", icon: UserCircle, roles: ALL },
] as const;
const ROLE_LABEL: Record<Role, string> = { admin: "Administrator", faculty: "Faculty", student: "Student" };

export function AppShell({ title, actions, children, allow = ALL }: { title: string; actions?: ReactNode; children: ReactNode; allow?: Role[] | undefined }) {
  const user = useDB((d) => d.user);
  const loaded = useDB((d) => d.ready);
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => { startAuthSync(); setReady(true); }, []);
  useEffect(() => { if (ready && loaded && !user) navigate({ to: "/login", replace: true }); }, [ready, loaded, user, navigate]);
  if (!ready || !loaded || !user) return <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">Loading…</div>;
  const role = user.role;
  if (!role) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center">
      <p className="font-semibold">Your account has no role yet.</p>
      <p className="text-sm text-muted-foreground">Ask a campus administrator to set up your access.</p>
      <button className="text-sm text-primary underline" onClick={() => api.logout()}>Log out</button>
    </div>
  );
  const allowed = allow.includes(role);

  const sidebar = (
    <aside className="flex h-full w-64 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-5 py-5 text-sidebar-accent-foreground">
        <School className="h-7 w-7 text-sidebar-primary" />
        <div><span className="block text-lg font-bold leading-tight">Smart Campus</span><span className="text-xs text-sidebar-foreground">{ROLE_LABEL[role]} portal</span></div>
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {nav.filter((n) => n.roles.includes(role)).map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} onClick={() => setOpen(false)} activeOptions={{ exact: to === "/" }}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}>
            <Icon className="h-4 w-4" />{label}
          </Link>
        ))}
      </nav>
      <button onClick={() => api.logout()} className="m-3 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-sidebar-accent">
        <LogOut className="h-4 w-4" />Log out
      </button>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <div className="sticky top-0 hidden h-screen lg:block">{sidebar}</div>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {sidebar}
          <button aria-label="Close menu" className="flex-1 bg-foreground/40" onClick={() => setOpen(false)}><X className="ml-auto mr-4 mt-4 h-6 w-6 text-background" /></button>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-card/90 px-4 py-3 backdrop-blur md:px-8">
          <button aria-label="Open menu" className="lg:hidden" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <h1 className="text-lg font-semibold md:text-xl">{title}</h1>
          <div className="ml-auto flex items-center gap-3">
            {allowed && actions}
            <Link to="/profile" className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {user.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}
            </Link>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8">{allowed ? children : (
          <div className="rounded-xl border bg-card p-10 text-center shadow-card"><p className="font-semibold">You don't have access to this page.</p><Link to="/" className="mt-3 inline-block text-sm text-primary underline">Back to dashboard</Link></div>
        )}</main>
      </div>
    </div>
  );
}

export function Panel({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border bg-card p-5 shadow-card ${className}`}>
      {title && <h2 className="mb-4 font-semibold">{title}</h2>}
      {children}
    </section>
  );
}
