import { apiService } from "@/services/api";

/** Public: tells the login page whether first-time setup is still needed. */
export async function needsSetup() {
  try {
    const res = await apiService.auth.getSetupStatus();
    return { needsSetup: Boolean(res.data?.needsSetup ?? res.needsSetup) };
  } catch (err) {
    console.warn("Failed to check setup status:", err);
    return { needsSetup: false };
  }
}

/** Public, but only works while no administrator exists yet. */
export async function createFirstAdmin({ data }: { data: { fullName: string; email: string; password: string } }) {
  const res = await apiService.auth.setupAdmin({
    fullName: data.fullName,
    name: data.fullName,
    email: data.email,
    password: data.password,
  });
  return { ok: true, data: res.data || res };
}

/** Admin only: create a login for an admin, faculty member or student. */
export async function createAccount({ data }: { data: { fullName: string; email: string; password: string; role: "admin" | "faculty" | "student"; recordId?: string } }) {
  const res = await apiService.users.create({
    fullName: data.fullName,
    name: data.fullName,
    email: data.email,
    password: data.password,
    role: data.role,
    recordId: data.recordId,
  });
  return { ok: true, data: res.data || res };
}

/** Admin only: remove a login (the student/faculty record stays). */
export async function deleteAccount({ data }: { data: { userId: string } }) {
  const res = await apiService.users.remove(data.userId);
  return { ok: true, data: res.data || res };
}
