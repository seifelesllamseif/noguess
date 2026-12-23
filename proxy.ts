import { NextResponse, type NextRequest } from "next/server";
import { isOwnPage } from "./lib/own.ts";

// The API starts programs and writes files, so only this app's own page may call it.
export function proxy(req: NextRequest) {
  return isOwnPage(req.headers.get("host"), req.headers.get("origin"))
    ? NextResponse.next()
    : NextResponse.json({ error: "Only this app's own page can do that." }, { status: 403 });
}

export const config = { matcher: "/api/:path*" };
