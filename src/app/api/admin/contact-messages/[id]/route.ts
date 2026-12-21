import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { isAppError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { logger } from "@/lib/logger";
import {
  contactUpdateSchema,
  deleteMessage,
  getMessageById,
  updateMessage,
} from "@/server/messages/service";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };
const uuidSchema = z.string().uuid();

async function authorize() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { success: false, message: "Authentication required.", code: "UNAUTHORIZED" },
        { status: 401, headers: NO_STORE },
      ),
    };
  }
  if (!hasPermission(user.role, "contact:manage")) {
    return {
      error: NextResponse.json(
        { success: false, message: "Insufficient permissions.", code: "FORBIDDEN" },
        { status: 403, headers: NO_STORE },
      ),
    };
  }
  return { user };
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const authRes = await authorize();
    if ("error" in authRes) return authRes.error;

    const { id } = await ctx.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid message ID.", code: "INVALID_ID" },
        { status: 400, headers: NO_STORE },
      );
    }

    const item = await getMessageById(authRes.user, id);
    return NextResponse.json({ success: true, data: item }, { headers: NO_STORE });
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { success: false, message: err.message, code: err.code },
        { status: err.statusCode, headers: NO_STORE },
      );
    }
    logger.error("admin.contact_get_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { success: false, message: "Unable to load message.", code: "CONTACT_GET_FAILED" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const authRes = await authorize();
    if ("error" in authRes) return authRes.error;

    const { id } = await ctx.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid message ID.", code: "INVALID_ID" },
        { status: 400, headers: NO_STORE },
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON payload.", code: "INVALID_REQUEST" },
        { status: 400, headers: NO_STORE },
      );
    }

    const parsed = contactUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Invalid update payload.",
          code: "VALIDATION_ERROR",
        },
        { status: 422, headers: NO_STORE },
      );
    }

    const updated = await updateMessage(authRes.user, id, parsed.data);
    return NextResponse.json({ success: true, data: updated }, { headers: NO_STORE });
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { success: false, message: err.message, code: err.code },
        { status: err.statusCode, headers: NO_STORE },
      );
    }
    logger.error("admin.contact_patch_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { success: false, message: "Unable to update message.", code: "CONTACT_UPDATE_FAILED" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const authRes = await authorize();
    if ("error" in authRes) return authRes.error;

    const { id } = await ctx.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { success: false, message: "Invalid message ID.", code: "INVALID_ID" },
        { status: 400, headers: NO_STORE },
      );
    }

    await deleteMessage(authRes.user, id);
    return NextResponse.json(
      { success: true, message: "Contact message deleted." },
      { headers: NO_STORE },
    );
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { success: false, message: err.message, code: err.code },
        { status: err.statusCode, headers: NO_STORE },
      );
    }
    logger.error("admin.contact_delete_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { success: false, message: "Unable to delete message.", code: "CONTACT_DELETE_FAILED" },
      { status: 500, headers: NO_STORE },
    );
  }
}
