import { prisma } from "@/lib/db";
import { requirePermission, type AuthUser } from "@/lib/rbac";
import { ValidationError, ForbiddenError } from "@/lib/errors";
import { getStorage } from "@/lib/storage";
import { invalidate, tags } from "@/server/cache";
import sharp from "sharp";
import FileType from "file-type";

export const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const VARIANTS = [
  { label: "small", width: 480 },
  { label: "medium", width: 960 },
  { label: "large", width: 1600 },
] as const;

async function transformImageToWebp(
  buffer: Buffer,
  options?: { width?: number; quality?: number },
) {
  const quality = options?.quality ?? 82;
  const width = options?.width;

  try {
    let p = sharp(buffer, { failOn: "none" }).rotate();
    if (width) {
      p = p.resize({ width, withoutEnlargement: true });
    }
    return await p
      .toColorspace("srgb")
      .webp({ quality })
      .toBuffer({ resolveWithObject: true });
  } catch {
    try {
      let p = sharp(buffer, { failOn: "none" });
      if (width) {
        p = p.resize({ width, withoutEnlargement: true });
      }
      return await p
        .toColorspace("srgb")
        .webp({ quality })
        .toBuffer({ resolveWithObject: true });
    } catch {
      let p = sharp(buffer, { failOn: "none" });
      if (width) {
        p = p.resize({ width, withoutEnlargement: true });
      }
      return await p.webp({ quality }).toBuffer({ resolveWithObject: true });
    }
  }
}

export async function uploadImage(
  user: AuthUser,
  file: { buffer: Buffer; originalName: string },
  meta?: { altText?: string; caption?: string; credit?: string },
) {
  requirePermission(user, "media:upload");
  if (file.buffer.byteLength > MAX_BYTES) {
    throw new ValidationError("Image exceeds 5MB limit");
  }
  const detected = await FileType.fromBuffer(file.buffer);
  if (!detected || !ALLOWED.has(detected.mime)) {
    throw new ValidationError("Invalid image type. Use JPG, PNG, or WebP.");
  }

  const storage = getStorage();
  const processed = await transformImageToWebp(file.buffer, { quality: 82 });

  const original = await storage.put({
    buffer: processed.data,
    extension: "webp",
    contentType: "image/webp",
  });

  const media = await prisma.media.create({
    data: {
      kind: "IMAGE",
      originalName: file.originalName,
      mimeType: "image/webp",
      sizeBytes: processed.data.byteLength,
      storageKey: original.storageKey,
      width: processed.info.width,
      height: processed.info.height,
      altText: meta?.altText || null,
      caption: meta?.caption || null,
      credit: meta?.credit || null,
      uploadedById: user.id,
    },
  });

  for (const v of VARIANTS) {
    const out = await transformImageToWebp(file.buffer, {
      width: v.width,
      quality: 80,
    });
    const stored = await storage.put({
      buffer: out.data,
      extension: "webp",
      contentType: "image/webp",
    });
    await prisma.mediaVariant.create({
      data: {
        mediaId: media.id,
        label: v.label,
        width: out.info.width || v.width,
        height: out.info.height || 0,
        storageKey: stored.storageKey,
        sizeBytes: out.data.byteLength,
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "media.upload",
      entityType: "Media",
      entityId: media.id,
    },
  });

  invalidate(tags.articles, tags.homepage);
  return media;
}

export async function listMedia(
  user: AuthUser,
  opts?: { page?: number; pageSize?: number; q?: string },
) {
  requirePermission(user, "media:upload");
  const page = Math.max(1, opts?.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, opts?.pageSize ?? 24));
  const where = {
    deletedAt: null,
    ...(opts?.q
      ? {
          OR: [
            {
              originalName: {
                contains: opts.q,
                mode: "insensitive" as const,
              },
            },
            {
              altText: { contains: opts.q, mode: "insensitive" as const },
            },
          ],
        }
      : {}),
  };
  const [total, items] = await Promise.all([
    prisma.media.count({ where }),
    prisma.media.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { variants: true, uploadedBy: { select: { name: true } } },
    }),
  ]);
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function updateMediaMeta(
  user: AuthUser,
  id: string,
  input: { altText?: string | null; caption?: string | null; credit?: string | null },
) {
  requirePermission(user, "media:manage");
  const updated = await prisma.media.update({
    where: { id },
    data: {
      altText: input.altText,
      caption: input.caption,
      credit: input.credit,
    },
  });
  invalidate(tags.articles, tags.homepage);
  return updated;
}

export async function deleteMedia(user: AuthUser, mediaId: string) {
  requirePermission(user, "media:manage");
  const used = await prisma.articleMedia.findFirst({
    where: {
      mediaId,
      article: { status: "PUBLISHED", deletedAt: null },
    },
  });
  if (used) {
    throw new ForbiddenError("Cannot delete media used by published articles");
  }
  const featured = await prisma.article.findFirst({
    where: {
      featuredMediaId: mediaId,
      status: "PUBLISHED",
      deletedAt: null,
    },
  });
  if (featured) {
    throw new ForbiddenError("Cannot delete featured image of published article");
  }

  const media = await prisma.media.findUnique({
    where: { id: mediaId },
    include: { variants: true },
  });
  if (!media) return;

  const storage = getStorage();
  await storage.delete(media.storageKey);
  for (const v of media.variants) {
    await storage.delete(v.storageKey);
  }
  await prisma.media.update({
    where: { id: mediaId },
    data: { deletedAt: new Date() },
  });
  invalidate(tags.articles, tags.homepage);
}
