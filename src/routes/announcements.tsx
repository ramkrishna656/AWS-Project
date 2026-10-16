import { createFileRoute } from "@tanstack/react-router";
import { CrudPage } from "@/components/CrudPage";

export const Route = createFileRoute("/announcements")({
  head: () => ({ meta: [{ title: "Announcements — Smart Campus" }, { name: "description", content: "Publish campus announcements." }, { property: "og:title", content: "Announcements — Smart Campus" }, { property: "og:description", content: "Publish campus announcements." }] }),
  component: () => (
    <CrudPage title="Announcements" noun="Announcement" collection="announcements" fields={[
      { key: "title", label: "Title" },
      { key: "category", label: "Category", type: "select", options: ["Academic", "Event", "General", "Urgent"].map((v) => ({ value: v, label: v })) },
      { key: "date", label: "Published", type: "date" },
      { key: "author", label: "Author" },
      { key: "content", label: "Content", type: "textarea", inTable: false },
    ]} />
  ),
});
