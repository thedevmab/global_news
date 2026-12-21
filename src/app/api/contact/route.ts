import { NextResponse } from "next/server";
import { isAppError, ValidationError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { submitContactMessage } from "@/server/contact/service";

function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function POST(req: Request) {
  try {
    let json: unknown;
    try {
      json = await req.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          ok: false,
          message: "Invalid request payload. Please try again.",
          error: "Invalid JSON",
          code: "INVALID_REQUEST",
        },
        { status: 400 },
      );
    }

    const result = await submitContactMessage({
      input: json,
      ipAddress: clientIp(req),
    });

    return NextResponse.json(
      {
        success: true,
        ok: true,
        message:
          "Your message has been submitted successfully. Our team will get back to you soon.",
        data: { id: result.id },
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json(
        {
          success: false,
          ok: false,
          message: err.message,
          error: err.message,
          code: err.code,
          errors: err.details,
        },
        { status: err.statusCode },
      );
    }
    if (isAppError(err)) {
      return NextResponse.json(
        {
          success: false,
          ok: false,
          message: err.message,
          error: err.message,
          code: err.code,
        },
        { status: err.statusCode },
      );
    }
    logger.error("contact.submission_failed", {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      {
        success: false,
        ok: false,
        message: "Unable to submit your message. Please try again.",
        error: "Unable to submit your message. Please try again.",
        code: "CONTACT_SUBMISSION_FAILED",
      },
      { status: 500 },
    );
  }
}
