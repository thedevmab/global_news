import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { listCampaigns, listSubscribers } from "@/server/newsletter/service";
import { NewsletterManager } from "@/components/admin/NewsletterManager";

export const metadata = { title: "Newsletter" };

export default async function AdminNewsletterPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/newsletter");
  try {
    requirePermission(user, "newsletter:manage");
  } catch {
    redirect("/admin");
  }

  const [subscribers, campaigns] = await Promise.all([
    listSubscribers(user),
    listCampaigns(user),
  ]);

  return (
    <NewsletterManager
      subscribers={subscribers.map((s) => ({
        id: s.id,
        email: s.email,
        name: s.name,
        status: s.status,
        createdAt: s.createdAt.toISOString(),
      }))}
      campaigns={campaigns.map((c) => ({
        id: c.id,
        subject: c.subject,
        status: c.status,
        createdByName: c.createdBy.name,
        recipientCount: c._count.recipients,
        createdAt: c.createdAt.toISOString(),
        sentAt: c.sentAt?.toISOString() ?? null,
      }))}
      sendingEnabled={process.env.NEWSLETTER_SENDING_ENABLED === "true"}
    />
  );
}
