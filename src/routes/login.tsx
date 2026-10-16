import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { School, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, DEMO } from "@/lib/store";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — Smart Campus" }, { name: "description", content: "Sign in to the Smart Campus admin portal." }, { property: "og:title", content: "Sign in — Smart Campus" }, { property: "og:description", content: "Sign in to the Smart Campus admin portal." }] }),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(DEMO.email);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email");
    if (password.length < 6) return setError("Password must be at least 6 characters");
    setLoading(true);
    await new Promise((r) => setTimeout(r, 400));
    try { api.login(email, password); navigate({ to: "/" }); } catch (err) { setError((err as Error).message); setLoading(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-sidebar p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-2xl bg-card p-8 shadow-card">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground"><School className="h-6 w-6" /></div>
          <h1 className="text-2xl font-bold">Smart Campus</h1>
          <p className="text-sm text-muted-foreground">Sign in to the admin portal</p>
        </div>
        <div><Label htmlFor="email" className="mb-1.5 block">Email</Label><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><Label htmlFor="pw" className="mb-1.5 block">Password</Label><Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={loading}>{loading && <Loader2 className="h-4 w-4 animate-spin" />}Sign in</Button>
        <p className="text-center text-xs text-muted-foreground">Demo: {DEMO.email} / {DEMO.password}</p>
      </form>
    </div>
  );
}
