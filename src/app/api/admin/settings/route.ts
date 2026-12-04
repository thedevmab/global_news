import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { updateSiteSettings } from "@/server/settings/service";
import { isAppError } from "@/lib/errors";

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const data = await updateSiteSettings(session.user, body);
    revalidatePath("/admin/settings");
    revalidatePath("/", "layout");
    revalidatePath("/am", "layout");
    return NextResponse.json(data);
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json({ error: "Update failed" }, { status: 400 });
  }
}
