import { createFileRoute } from "@tanstack/react-router";
import { CrudPage, DEPARTMENTS } from "@/components/CrudPage";
import { PERMISSIONS, useDB } from "@/lib/store";

export const Route = createFileRoute("/students")({
  head: () => ({ meta: [{ title: "Students — Smart Campus" }, { name: "description", content: "Manage student records." }, { property: "og:title", content: "Students — Smart Campus" }, { property: "og:description", content: "Manage student records." }] }),
  component: StudentsPage,
});

function StudentsPage() {
  const canEdit = useDB((d) => PERMISSIONS.manageRecords(d.user?.role ?? null));
  return (
    <CrudPage canEdit={canEdit} allow={["admin", "faculty"]} title="Students" noun="Student" collection="students" fields={[
      { key: "name", label: "Name" },
      { key: "rollNo", label: "Roll No" },
      { key: "email", label: "Email", type: "email" },
      { key: "department", label: "Department", type: "select", options: DEPARTMENTS },
      { key: "year", label: "Year", type: "select", options: ["1", "2", "3", "4"].map((v) => ({ value: v, label: `Year ${v}` })) },
      { key: "createdAt", label: "Registered", type: "date", inForm: false },
    ]} />
  );
}
