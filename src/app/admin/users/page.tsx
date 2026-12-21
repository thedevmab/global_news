import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/rbac";
import { listUsers } from "@/server/users/service";
import { UsersManager } from "@/components/admin/UsersManager";

export const metadata = { title: "Users" };

export default async function UsersAdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/users");
  try {
    requirePermission(user, "user:manage");
  } catch {
    redirect("/admin");
  }

  const users = await listUsers(user);

  return (
    <UsersManager
      users={users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      }))}
      actorId={user.id}
      actorRole={user.role}
    />
  );
}
