import { createFileRoute } from "@tanstack/react-router";
import { CrudPage, DEPARTMENTS } from "@/components/CrudPage";

export const Route = createFileRoute("/faculty")({
  head: () => ({ meta: [{ title: "Faculty — Smart Campus" }, { name: "description", content: "Manage faculty members." }, { property: "og:title", content: "Faculty — Smart Campus" }, { property: "og:description", content: "Manage faculty members." }] }),
  component: () => (
    <CrudPage title="Faculty" noun="Faculty member" collection="faculty" fields={[
      { key: "name", label: "Name" },
      { key: "employeeId", label: "Employee ID" },
      { key: "email", label: "Email", type: "email" },
      { key: "department", label: "Department", type: "select", options: DEPARTMENTS },
      { key: "designation", label: "Designation", type: "select", options: ["Professor", "Associate Professor", "Assistant Professor", "Lecturer"].map((v) => ({ value: v, label: v })) },
    ]} />
  ),
});
