import { ContactStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requirePermission, type AuthUser } from "@/lib/rbac";
import { NotFoundError } from "@/lib/errors";
import { writeAudit } from "@/server/audit";

export const contactStatusSchema = z.nativeEnum(ContactStatus);

export const contactUpdateSchema = z
  .object({
    status: contactStatusSchema.optional(),
    isRead: z.boolean().optional(),
  })
  .refine((v) => v.status !== undefined || v.isRead !== undefined, {
    message: "Provide status or isRead",
  });

export type ContactSummaryCounts = {
  total: number;
  newCount: number;
  readCount: number;
  repliedCount: number;
  archivedCount: number;
  unreadCount: number;
};

export type ContactMessageDto = {
  id: string;
  fullName: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: ContactStatus;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
};

function serializeMessage(m: {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: ContactStatus;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}): ContactMessageDto {
  return {
    id: m.id,
    fullName: m.name,
    name: m.name,
    email: m.email,
    phone: m.phone,
    subject: m.subject,
    message: m.message,
    status: m.status,
    isRead: m.isRead,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

export async function getContactMessageSummary(
  user: AuthUser,
): Promise<ContactSummaryCounts> {
  requirePermission(user, "contact:manage");
  const groups = await prisma.contactMessage.groupBy({
    by: ["status", "isRead"],
    _count: { _all: true },
  });

  const summary: ContactSummaryCounts = {
    total: 0,
    newCount: 0,
    readCount: 0,
    repliedCount: 0,
    archivedCount: 0,
    unreadCount: 0,
  };

  for (const g of groups) {
    const count = g._count._all;
    summary.total += count;
    if (!g.isRead) summary.unreadCount += count;
    if (g.status === ContactStatus.NEW) summary.newCount += count;
    else if (g.status === ContactStatus.READ) summary.readCount += count;
    else if (g.status === ContactStatus.REPLIED) summary.repliedCount += count;
    else if (g.status === ContactStatus.ARCHIVED) summary.archivedCount += count;
  }

  return summary;
}

export async function listMessages(
  user: AuthUser,
  statusOrOpts?:
    | ContactStatus
    | {
        status?: ContactStatus | "UNREAD";
        q?: string;
        sort?: "newest" | "oldest";
        page?: number;
        pageSize?: number;
      },
  legacyPage = 1,
) {
  requirePermission(user, "contact:manage");

  const opts =
    typeof statusOrOpts === "string" || statusOrOpts === undefined
      ? { status: statusOrOpts, page: legacyPage }
      : statusOrOpts;

  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, opts.pageSize ?? 20));
  const sortOrder: Prisma.SortOrder = opts.sort === "oldest" ? "asc" : "desc";
  const q = (opts.q ?? "").trim();

  const where: Prisma.ContactMessageWhereInput = {
    ...(opts.status === "UNREAD"
      ? { isRead: false }
      : opts.status
        ? { status: opts.status }
        : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { subject: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, rawItems, summary] = await Promise.all([
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        subject: true,
        message: true,
        status: true,
        isRead: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [{ createdAt: sortOrder }, { id: sortOrder }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    getContactMessageSummary(user),
  ]);

  return {
    items: rawItems,
    dtos: rawItems.map(serializeMessage),
    summary,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getMessageById(
  user: AuthUser,
  id: string,
): Promise<ContactMessageDto> {
  requirePermission(user, "contact:manage");
  const item = await prisma.contactMessage.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      subject: true,
      message: true,
      status: true,
      isRead: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!item) throw new NotFoundError("Message not found");
  return serializeMessage(item);
}

export async function updateMessage(
  user: AuthUser,
  id: string,
  input: { status?: ContactStatus; isRead?: boolean },
): Promise<ContactMessageDto> {
  requirePermission(user, "contact:manage");
  const parsed = contactUpdateSchema.parse(input);
  const existing = await prisma.contactMessage.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Message not found");

  let nextStatus = parsed.status ?? existing.status;
  let nextIsRead = parsed.isRead ?? existing.isRead;

  if (parsed.status !== undefined && parsed.isRead === undefined) {
    nextIsRead = parsed.status !== ContactStatus.NEW;
  } else if (parsed.isRead !== undefined && parsed.status === undefined) {
    if (parsed.isRead && existing.status === ContactStatus.NEW) {
      nextStatus = ContactStatus.READ;
    } else if (!parsed.isRead && existing.status === ContactStatus.READ) {
      nextStatus = ContactStatus.NEW;
    }
  }

  const updated = await prisma.contactMessage.update({
    where: { id },
    data: { status: nextStatus, isRead: nextIsRead },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      subject: true,
      message: true,
      status: true,
      isRead: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  await writeAudit({
    actorId: user.id,
    action: "contact.update_status",
    entityType: "ContactMessage",
    entityId: id,
    metadata: { status: nextStatus, isRead: nextIsRead },
  });

  return serializeMessage(updated);
}

export async function updateMessageStatus(
  user: AuthUser,
  id: string,
  status: ContactStatus,
) {
  return updateMessage(user, id, { status });
}

export async function deleteMessage(user: AuthUser, id: string) {
  requirePermission(user, "contact:manage");
  const existing = await prisma.contactMessage.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError("Message not found");

  await prisma.contactMessage.delete({ where: { id } });
  await writeAudit({
    actorId: user.id,
    action: "contact.delete",
    entityType: "ContactMessage",
    entityId: id,
  });
}
