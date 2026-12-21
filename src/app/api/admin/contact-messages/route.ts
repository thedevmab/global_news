import { NextRequest, NextResponse } from "next/server";
import { ContactStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { isAppError } from "@/lib/errors";
import { hasPermission } from "@/lib/rbac";
import { logger } from "@/lib/logger";
import { listMessages } from "@/server/messages/service";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required.",
          code: "UNAUTHORIZED",
        },
        { status: 401, headers: NO_STORE },
      );
    }
    if (!hasPermission(user.role, "contact:manage")) {
      return NextResponse.json(
        {
          success: false,
          message: "Insufficient permissions.",
          code: "FORBIDDEN",
        },
        { status: 403, headers: NO_STORE },
      );
    }

    const sp = req.nextUrl.searchParams;
    const rawStatus = sp.get("status");
    let status: ContactStatus | "UNREAD" | undefined;
    if (rawStatus === "UNREAD") {
      status = "UNREAD";
    } else if (
      rawStatus &&
      Object.values(ContactStatus).includes(rawStatus as ContactStatus)
    ) {
      status = rawStatus as ContactStatus;
    }

    const sort = sp.get("sort") === "oldest" ? "oldest" : "newest";
    const q = sp.get("q") || undefined;
    const page = Number(sp.get("page") || "1") || 1;
    const pageSize = Number(sp.get("pageSize") || "20") || 20;

    const result = await listMessages(user, {
      status,
      q,
      sort,
      page,
      pageSize,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          items: result.dtos,
          summary: result.summary,
          total: result.total,
          page: result.page,
          pageSize: result.pageSize,
          totalPages: result.totalPages,
        },
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { success: false, message: err.message, code: err.code },
        { status: err.statusCode, headers: NO_STORE },
      );
    }
    logger.error("admin.contact_list_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      {
        success: false,
        message: "Unable to load contact messages.",
        code: "CONTACT_LIST_FAILED",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
