import { z } from "zod";
import { ContactStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { getSiteUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { escapeHtml } from "@/lib/security/html";
import { rateLimit } from "@/lib/security/rate-limit";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { AppError, ValidationError } from "@/lib/errors";

export function sanitizePlainText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

const PHONE_REGEX = /^[+()0-9\s.-]{7,25}$/;

export const contactSubmissionSchema = z
  .object({
    fullName: z.string().optional(),
    name: z.string().optional(),
    email: z.string().trim().email("Please enter a valid email address.").max(254),
    phone: z
      .string()
      .trim()
      .max(25, "Phone number is too long.")
      .optional()
      .or(z.literal("")),
    subject: z
      .string()
      .trim()
      .min(3, "Subject must be at least 3 characters.")
      .max(200, "Subject must be under 200 characters."),
    message: z
      .string()
      .trim()
      .min(10, "Message must be at least 10 characters.")
      .max(5000, "Message must be under 5000 characters."),
    website: z.string().max(200).optional(),
    turnstileToken: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    const resolvedName = sanitizePlainText(val.fullName || val.name || "");
    if (resolvedName.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["name"],
        message: "Full name must be at least 2 characters.",
      });
    } else if (resolvedName.length > 120) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["name"],
        message: "Full name must be under 120 characters.",
      });
    }

    if (val.phone && val.phone.trim() !== "") {
      const cleanPhone = val.phone.trim();
      const digits = cleanPhone.replace(/\D/g, "");
      if (!PHONE_REGEX.test(cleanPhone) || digits.length < 7) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["phone"],
          message: "Please enter a valid phone number.",
        });
      }
    }
  });

export class DuplicateContactError extends AppError {
  constructor() {
    super(
      "This message was already submitted recently. Please wait before sending again.",
      409,
      "DUPLICATE_SUBMISSION",
    );
  }
}

export async function submitContactMessage(opts: {
  input: unknown;
  ipAddress?: string | null;
}): Promise<{ id: string; spamIgnored?: boolean }> {
  const parsed = contactSubmissionSchema.safeParse(opts.input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new ValidationError(
      first?.message || "Please check all required contact fields.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const data = parsed.data;
  if (data.website && data.website.trim().length > 0) {
    // Honeypot caught spam bot silently without polluting database
    return { id: "ignored", spamIgnored: true };
  }

  const ip = opts.ipAddress || "unknown";
  await rateLimit({
    key: `contact:${ip}`,
    limit: 10,
    windowMs: 60 * 60 * 1000,
  });

  const captcha = await verifyTurnstile(data.turnstileToken, ip);
  if (!captcha.ok) {
    throw new ValidationError(captcha.error || "Verification failed");
  }

  const cleanName = sanitizePlainText(data.fullName || data.name || "");
  const cleanEmail = sanitizePlainText(data.email).toLowerCase();
  const cleanPhone = data.phone ? sanitizePlainText(data.phone) || null : null;
  const cleanSubject = sanitizePlainText(data.subject);
  const cleanMessage = sanitizePlainText(data.message);

  if (cleanName.length < 2 || cleanSubject.length < 3 || cleanMessage.length < 10) {
    throw new ValidationError("Please provide valid non-empty details.");
  }

  // Duplicate guard within 2 minutes
  const twoMinsAgo = new Date(Date.now() - 2 * 60 * 1000);
  const recent = await prisma.contactMessage.findFirst({
    where: {
      email: cleanEmail,
      subject: cleanSubject,
      createdAt: { gte: twoMinsAgo },
    },
    select: { id: true, message: true },
  });
  if (recent && recent.message === cleanMessage) {
    throw new DuplicateContactError();
  }

  const row = await prisma.contactMessage.create({
    data: {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      subject: cleanSubject,
      message: cleanMessage,
      status: ContactStatus.NEW,
      isRead: false,
      ipAddress: ip === "unknown" ? null : ip,
    },
    select: { id: true, name: true, email: true, phone: true, subject: true, message: true },
  });

  const forward = process.env.CONTACT_FORWARD_EMAIL?.trim();
  if (forward) {
    const dashboardUrl = `${getSiteUrl()}/admin/messages`;
    try {
      await sendEmail({
        to: forward,
        subject: `[GVN Contact] ${row.subject}`,
        html: [
          `<p><strong>From:</strong> ${escapeHtml(row.name)} &lt;${escapeHtml(row.email)}&gt;</p>`,
          row.phone ? `<p><strong>Phone:</strong> ${escapeHtml(row.phone)}</p>` : "",
          `<p><strong>Subject:</strong> ${escapeHtml(row.subject)}</p>`,
          `<p>${escapeHtml(row.message).replace(/\n/g, "<br/>")}</p>`,
          `<p><a href="${escapeHtml(dashboardUrl)}">View in Admin Dashboard</a></p>`,
        ]
          .filter(Boolean)
          .join(""),
        text: `From: ${row.name} <${row.email}>\n${row.phone ? `Phone: ${row.phone}\n` : ""}Subject: ${row.subject}\n\n${row.message}\n\nManage: ${dashboardUrl}`,
      });
    } catch (notifyErr) {
      logger.warn("contact.notification_failed", {
        messageId: row.id,
        error: notifyErr instanceof Error ? notifyErr.message : String(notifyErr),
      });
    }
  }

  return { id: row.id };
}
