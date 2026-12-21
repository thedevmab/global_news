import { redirect } from "next/navigation";
import { ContactStatus } from "@prisma/client";
import { MessagesInbox } from "@/components/admin/MessagesInbox";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { listMessages } from "@/server/messages/service";

export const metadata = { title: "Contact Messages" };

export default async function AdminContactMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; sort?: string; page?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/messages");
  try {
    requirePermission(user, "contact:manage");
  } catch {
    redirect("/admin");
  }

  const sp = await searchParams;
  const status =
    sp.status && Object.values(ContactStatus).includes(sp.status as ContactStatus)
      ? (sp.status as ContactStatus)
      : undefined;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const sort = sp.sort === "oldest" ? "oldest" : "newest";

  const data = await listMessages(user, {
    status,
    q: sp.q,
    sort,
    page,
    pageSize: 20,
  });

  return (
    <MessagesInbox
      initialItems={data.dtos}
      initialSummary={data.summary}
      initialTotal={data.total}
      initialPage={data.page}
      initialTotalPages={data.totalPages}
    />
  );
}
