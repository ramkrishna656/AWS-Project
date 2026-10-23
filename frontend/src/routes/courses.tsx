import { createFileRoute } from "@tanstack/react-router";
import { CrudPage, DEPARTMENTS } from "@/components/CrudPage";
import { PERMISSIONS, useDB } from "@/lib/store";

export const Route = createFileRoute("/courses")({
  head: () => ({ meta: [{ title: "Courses — Smart Campus" }, { name: "description", content: "Create and manage courses." }, { property: "og:title", content: "Courses — Smart Campus" }, { property: "og:description", content: "Create and manage courses." }] }),
  component: Courses,
});

function Courses() {
  const faculty = useDB((d) => d.faculty);
  const canEdit = useDB((d) => PERMISSIONS.manageRecords(d.user?.role ?? null));
  return (
    <CrudPage canEdit={canEdit} title="Courses" noun="Course" collection="courses" fields={[
      { key: "code", label: "Code" },
      { key: "name", label: "Course name" },
      { key: "department", label: "Department", type: "select", options: DEPARTMENTS },
      { key: "credits", label: "Credits", type: "number" },
      { key: "facultyId", label: "Faculty", type: "select", options: faculty.map((f) => ({ value: f.id, label: f.name })) },
    ]} />
  );
}
