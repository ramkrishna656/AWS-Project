import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AppShell, Panel } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, useDB, type User } from "@/lib/store";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "Profile — Smart Campus" }, { name: "description", content: "Your profile and settings." }, { property: "og:title", content: "Profile — Smart Campus" }, { property: "og:description", content: "Your profile and settings." }] }),
  component: () => <AppShell title="Profile & settings"><ProfileForm /></AppShell>,
});

function ProfileForm() {
  const user = useDB((d) => d.user)!;
  const [form, setForm] = useState<User>(user);
  const fields: [keyof User, string][] = [["name", "Full name"], ["email", "Email"], ["phone", "Phone"], ["role", "Role"]];
  return (
    <div className="grid max-w-3xl gap-4">
      <Panel title="Profile">
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(([k, l]) => (
            <div key={k}><Label htmlFor={k} className="mb-1.5 block">{l}</Label><Input id={k} disabled={k === "role"} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
          ))}
        </div>
        <Button className="mt-5" onClick={() => { if (!form.name.trim()) { toast.error("Name is required"); return; } api.updateProfile(form); toast.success("Profile saved"); }}>Save changes</Button>
      </Panel>
      <Panel title="Session & data">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { api.reset(); toast.success("Sample data restored"); }}>Reset sample data</Button>
          <Button variant="destructive" onClick={() => api.logout()}>Log out</Button>
        </div>
      </Panel>
    </div>
  );
}
