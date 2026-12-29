import { AdSlotKey, AdType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission, type AuthUser } from "@/lib/rbac";
import { NotFoundError } from "@/lib/errors";
import { isSafePublicUrl } from "@/lib/security/html";
import { writeAudit } from "@/server/audit";
import { invalidate, tags } from "@/server/cache";
import { z } from "zod";

const PRIMARY_SLOT_META: { key: AdSlotKey; name: string; description: string }[] =
  [
    {
      key: "HEADER",
      name: "Below header",
      description: "Banner shown directly under the site header",
    },
    {
      key: "MIDDLE",
      name: "Middle of page",
      description: "Banner shown in the middle of home and article pages",
    },
    {
      key: "SIDEBAR",
      name: "Article sidebar",
      description: "Banner shown in the article page sidebar",
    },
    {
      key: "FOOTER",
      name: "Above footer",
      description: "Banner shown above the site footer",
    },
  ];

export async function ensurePrimaryAdSlots() {
  for (const slot of PRIMARY_SLOT_META) {
    await prisma.adSlot.upsert({
      where: { key: slot.key },
      update: { name: slot.name, description: slot.description },
      create: slot,
    });
  }
}

const mediaOrUrl = z
  .string()
  .trim()
  .refine((value) => value === "" || isSafePublicUrl(value), {
    message: "Image must be an http(s) URL or a same-origin path",
  });

const adSchema = z.object({
  slotId: z.string().uuid(),
  name: z.string().min(1).max(120),
  adType: z.nativeEnum(AdType).optional(),
  imageUrl: mediaOrUrl.optional().nullable().or(z.literal("")),
  destinationUrl: z
    .string()
    .trim()
    .refine((value) => value === "" || isSafePublicUrl(value), {
      message: "Destination must be an http(s) URL or a same-origin path",
    })
    .optional()
    .nullable()
    .or(z.literal("")),
  scriptHtml: z.string().max(10000).optional().nullable(),
  startsAt: z.coerce.date().optional().nullable(),
  endsAt: z.coerce.date().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function listAdSlots() {
  return prisma.adSlot.findMany({
    include: {
      advertisements: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { key: "asc" },
  });
}

export async function createAdvertisement(user: AuthUser, input: unknown) {
  requirePermission(user, "ad:manage");
  const data = adSchema.parse(input);
  const ad = await prisma.advertisement.create({
    data: {
      slotId: data.slotId,
      name: data.name,
      adType: data.adType ?? AdType.STANDARD,
      imageUrl: data.imageUrl || null,
      destinationUrl: data.destinationUrl || null,
      scriptHtml: data.scriptHtml ?? null,
      startsAt: data.startsAt ?? null,
      endsAt: data.endsAt ?? null,
      isActive: data.isActive ?? true,
    },
  });
  await writeAudit({
    actorId: user.id,
    action: "ad.create",
    entityType: "Advertisement",
    entityId: ad.id,
  });
  invalidate(tags.ads);
  return ad;
}

export async function updateAdvertisement(
  user: AuthUser,
  id: string,
  input: unknown,
) {
  requirePermission(user, "ad:manage");
  const existing = await prisma.advertisement.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Advertisement not found");
  const data = adSchema.partial().parse(input);
  const ad = await prisma.advertisement.update({
    where: { id },
    data: {
      ...data,
      imageUrl: data.imageUrl === "" ? null : data.imageUrl,
      destinationUrl:
        data.destinationUrl === "" ? null : data.destinationUrl,
    },
  });
  await writeAudit({
    actorId: user.id,
    action: "ad.update",
    entityType: "Advertisement",
    entityId: id,
  });
  invalidate(tags.ads);
  return ad;
}

export async function deleteAdvertisement(user: AuthUser, id: string) {
  requirePermission(user, "ad:manage");
  await prisma.advertisement.delete({ where: { id } });
  await writeAudit({
    actorId: user.id,
    action: "ad.delete",
    entityType: "Advertisement",
    entityId: id,
  });
  invalidate(tags.ads);
}
