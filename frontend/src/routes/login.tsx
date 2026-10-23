import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { School, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, startAuthSync, useDB } from "@/lib/store";
import { createFirstAdmin, needsSetup } from "@/lib/accounts.functions";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — Smart Campus" }, { name: "description", content: "Sign in to the Smart Campus portal for administrators, faculty and students." }, { property: "og:title", content: "Sign in — Smart Campus" }, { property: "og:description", content: "Sign in to the Smart Campus portal." }] }),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const user = useDB((d) => d.user);
  const [setup, setSetup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { startAuthSync(); needsSetup().then((r) => setSetup(r.needsSetup)).catch(() => {}); }, []);
  useEffect(() => { if (user) navigate({ to: "/", replace: true }); }, [user, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (setup && !name.trim()) return setError("Enter your name");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email");
    if (password.length < (setup ? 8 : 6)) return setError(`Password must be at least ${setup ? 8 : 6} characters`);
    setLoading(true);
    try {
      if (setup) {
        await createFirstAdmin({ data: { fullName: name, email, password } });
        toast.success("Administrator account created");
      }
      await api.login(email, password);
    } catch (err) { setError((err as Error).message); setLoading(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-sidebar p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-2xl bg-card p-8 shadow-card">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground"><School className="h-6 w-6" /></div>
          <h1 className="text-2xl font-bold">Smart Campus</h1>
          <p className="text-sm text-muted-foreground">{setup ? "Create the first administrator account" : "Sign in as administrator, faculty or student"}</p>
        </div>
        {setup && <div><Label htmlFor="name" className="mb-1.5 block">Full name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} /></div>}
        <div><Label htmlFor="email" className="mb-1.5 block">Email</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><Label htmlFor="pw" className="mb-1.5 block">Password</Label><Input id="pw" type="password" autoComplete={setup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={loading}>{loading && <Loader2 className="h-4 w-4 animate-spin" />}{setup ? "Create admin & sign in" : "Sign in"}</Button>
        {!setup && <p className="text-center text-xs text-muted-foreground">Accounts are created by your campus administrator.</p>}
      </form>
    </div>
  );
}
