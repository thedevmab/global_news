"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { KeyRound, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { Role, UserStatus } from "@prisma/client";
import {
  userCreateAction,
  userDeleteAction,
  userUpdateAction,
} from "@/server/admin/actions";
import { AdminTable } from "@/components/admin/AdminTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  lastLoginAt: string | null;
};

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  VISITOR: "Public visitor — no CMS access.",
  CONTRIBUTOR: "Create and edit own drafts, upload media, submit for review.",
  EDITOR:
    "Edit any article, approve/return reviews, manage categories, tags, media & authors.",
  PUBLISHER:
    "Full editorial access including publishing, scheduling, homepage layout & breaking news.",
  ADMIN:
    "Full CMS access including user management, ads, newsletter, messages, settings & audit log.",
  SUPER_ADMIN:
    "Platform owner with full access including managing Admins and Super Admins.",
};

export function UsersManager({
  users,
  actorId,
  actorRole,
}: {
  users: UserRow[];
  actorId: string;
  actorRole: Role;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("EDITOR");
  const [roleDrafts, setRoleDrafts] = useState<Record<string, Role>>({});
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const creatableRoles: Role[] =
    actorRole === "SUPER_ADMIN"
      ? ["CONTRIBUTOR", "EDITOR", "PUBLISHER", "ADMIN", "SUPER_ADMIN"]
      : ["CONTRIBUTOR", "EDITOR", "PUBLISHER", "ADMIN"];

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await userCreateAction({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setName("");
      setEmail("");
      setPassword("");
      setMessage(
        `Account created with ${role.replaceAll("_", " ")} access. They can sign in at /login.`,
      );
      router.refresh();
    });
  }

  function handleRoleSave(u: UserRow) {
    const nextRole = roleDrafts[u.id] ?? u.role;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await userUpdateAction(u.id, { role: nextRole });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(
        `Updated ${u.name}'s role to ${nextRole.replaceAll("_", " ")}.`,
      );
      router.refresh();
    });
  }

  function handlePasswordSave(u: UserRow) {
    if (!resetPassword) {
      setError("Enter a new password first.");
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await userUpdateAction(u.id, { password: resetPassword });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setResetUserId(null);
      setResetPassword("");
      setMessage(`Updated password for ${u.name}.`);
      router.refresh();
    });
  }

  function handleToggleSuspend(u: UserRow) {
    const nextStatus =
      u.status === "SUSPENDED" ? UserStatus.ACTIVE : UserStatus.SUSPENDED;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await userUpdateAction(u.id, { status: nextStatus });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(
        nextStatus === UserStatus.SUSPENDED
          ? `Suspended ${u.name}.`
          : `Reactivated ${u.name}.`,
      );
      router.refresh();
    });
  }

  function handleDelete(u: UserRow) {
    if (!window.confirm(`Remove staff account "${u.name}" (${u.email})?`)) {
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await userDeleteAction(u.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(`Removed ${u.name}.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold">Users &amp; Access</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create staff accounts for Admins, Editors, Publishers, and Contributors
          and manage their CMS access.
        </p>
      </div>

      {error ? (
        <p
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
          role="status"
        >
          {message}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="space-y-4 rounded-md border border-border bg-background p-4">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            <UserPlus className="h-4 w-4 text-gvn-red" aria-hidden />
            <h2>Grant staff access (Create user)</h2>
          </div>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="user-name">Full name</Label>
              <Input
                id="user-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Abebe Bikila"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-email">Email address</Label>
              <Input
                id="user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-password">Password</Label>
              <Input
                id="user-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 10 chars, letters & numbers"
                minLength={10}
                required
              />
              <p className="text-[11px] text-muted-foreground">
                At least 10 characters, including both letters and numbers.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="user-role">Role</Label>
              <select
                id="user-role"
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="flex h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              >
                {creatableRoles.map((r) => (
                  <option key={r} value={r}>
                    {r.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground">
                {ROLE_DESCRIPTIONS[role]}
              </p>
            </div>
            <Button
              type="submit"
              disabled={pending}
              className="min-h-10 sm:col-span-2 sm:w-fit"
            >
              {pending ? "Creating…" : "Create user & grant access"}
            </Button>
          </form>
        </section>

        <aside className="space-y-2.5 rounded-md border border-border bg-background p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-gvn-navy dark:text-white" aria-hidden />
            <h2>Role permissions guide</h2>
          </div>
          <ul className="space-y-2 text-xs">
            {creatableRoles.map((r) => (
              <li key={r} className="rounded border border-border/70 bg-muted/20 p-2">
                <p className="font-semibold text-foreground">
                  {r.replaceAll("_", " ")}
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  {ROLE_DESCRIPTIONS[r]}
                </p>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* Mobile cards */}
      <ul className="space-y-3 md:hidden">
        {users.map((u) => {
          const roleOptions =
            u.role === "SUPER_ADMIN" && actorRole === "SUPER_ADMIN"
              ? creatableRoles
              : creatableRoles.filter((r) => r !== "SUPER_ADMIN");
          const roleLocked =
            actorRole !== "SUPER_ADMIN" && u.role === "SUPER_ADMIN";
          const currentRole = roleDrafts[u.id] ?? u.role;

          return (
            <li
              key={u.id}
              className="space-y-3 rounded-md border border-border bg-background p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{u.name}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {u.email}
                  </p>
                </div>
                <Badge
                  variant={u.status === "ACTIVE" ? "success" : "warning"}
                  className="shrink-0"
                >
                  {u.status}
                </Badge>
              </div>

              <p className="text-xs text-muted-foreground">
                Last login{" "}
                {u.lastLoginAt
                  ? format(new Date(u.lastLoginAt), "MMM d, yyyy HH:mm")
                  : "never"}
              </p>

              <div className="grid grid-cols-[1fr_auto] gap-2">
                <select
                  value={currentRole}
                  disabled={roleLocked || pending}
                  onChange={(e) =>
                    setRoleDrafts((prev) => ({
                      ...prev,
                      [u.id]: e.target.value as Role,
                    }))
                  }
                  className="h-10 min-w-0 rounded-md border border-border bg-background px-3 text-sm"
                >
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {r.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-10 px-4"
                  disabled={roleLocked || pending || currentRole === u.role}
                  onClick={() => handleRoleSave(u)}
                >
                  Save
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => {
                    setResetUserId(resetUserId === u.id ? null : u.id);
                    setResetPassword("");
                  }}
                >
                  <KeyRound className="mr-1 h-3.5 w-3.5" aria-hidden />
                  Password
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={pending || u.id === actorId}
                  onClick={() => handleToggleSuspend(u)}
                >
                  {u.status === "SUSPENDED" ? "Unsuspend" : "Suspend"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={pending || u.id === actorId}
                  onClick={() => handleDelete(u)}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden />
                  Delete
                </Button>
              </div>

              {resetUserId === u.id ? (
                <div className="flex gap-2 border-t border-border pt-2">
                  <Input
                    type="password"
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="New password (min 10 chars, letter+number)"
                    className="h-9 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={pending}
                    onClick={() => handlePasswordSave(u)}
                  >
                    Update
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
        {users.length === 0 ? (
          <li className="rounded-md border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No users found.
          </li>
        ) : null}
      </ul>

      {/* Desktop table */}
      <div className="hidden md:block">
        <AdminTable>
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Status</th>
              <th>Last login</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const roleOptions =
                u.role === "SUPER_ADMIN" && actorRole === "SUPER_ADMIN"
                  ? creatableRoles
                  : creatableRoles.filter((r) => r !== "SUPER_ADMIN");
              const roleLocked =
                actorRole !== "SUPER_ADMIN" && u.role === "SUPER_ADMIN";
              const currentRole = roleDrafts[u.id] ?? u.role;

              return (
                <tr key={u.id}>
                  <td>
                    <p className="font-medium">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                    {resetUserId === u.id ? (
                      <div className="mt-2 flex items-center gap-1.5">
                        <Input
                          type="password"
                          value={resetPassword}
                          onChange={(e) => setResetPassword(e.target.value)}
                          placeholder="New password (10+ chars, A-Z & 0-9)"
                          className="h-8 w-56 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={pending}
                          onClick={() => handlePasswordSave(u)}
                        >
                          Save
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setResetUserId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={currentRole}
                        disabled={roleLocked || pending}
                        onChange={(e) =>
                          setRoleDrafts((prev) => ({
                            ...prev,
                            [u.id]: e.target.value as Role,
                          }))
                        }
                        className="h-8 rounded border border-border bg-background px-2 text-xs"
                      >
                        {roleOptions.map((r) => (
                          <option key={r} value={r}>
                            {r.replaceAll("_", " ")}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={roleLocked || pending || currentRole === u.role}
                        onClick={() => handleRoleSave(u)}
                      >
                        Save
                      </Button>
                    </div>
                  </td>
                  <td>
                    <Badge
                      variant={u.status === "ACTIVE" ? "success" : "warning"}
                    >
                      {u.status}
                    </Badge>
                  </td>
                  <td className="text-xs text-muted-foreground">
                    {u.lastLoginAt
                      ? format(new Date(u.lastLoginAt), "yyyy-MM-dd HH:mm")
                      : "—"}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => {
                          setResetUserId(resetUserId === u.id ? null : u.id);
                          setResetPassword("");
                        }}
                      >
                        Password
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={pending || u.id === actorId}
                        onClick={() => handleToggleSuspend(u)}
                      >
                        {u.status === "SUSPENDED" ? "Unsuspend" : "Suspend"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={pending || u.id === actorId}
                        onClick={() => handleDelete(u)}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} className="admin-table-empty">
                  No users found.
                </td>
              </tr>
            ) : null}
          </tbody>
        </AdminTable>
      </div>
    </div>
  );
}
