import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/CrudPage";
import { PERMISSIONS, useDB } from "@/lib/store";

export const Route = createFileRoute("/announcements")({
  head: () => ({ meta: [{ title: "Announcements — Smart Campus" }, { name: "description", content: "Publish campus announcements." }, { property: "og:title", content: "Announcements — Smart Campus" }, { property: "og:description", content: "Publish campus announcements." }] }),
  component: AnnouncementsPage,
});

function AnnouncementsPage() {
  const canEdit = useDB((d) => PERMISSIONS.manageAnnouncements(d.user?.role ?? null));
  return (
    <CrudPage canEdit={canEdit} title="Announcements" noun="Announcement" collection="announcements" fields={[
      { key: "title", label: "Title" },
      { key: "category", label: "Category", type: "select", options: ["Academic", "Event", "General", "Urgent"].map((v) => ({ value: v, label: v })) },
      { key: "date", label: "Published", type: "date", required: false },
      { key: "author", label: "Author", required: false },
      { key: "content", label: "Content", type: "textarea", inTable: false },
    ]} />
  );
}
