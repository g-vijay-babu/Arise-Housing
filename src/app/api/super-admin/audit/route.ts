import { NextResponse, type NextRequest } from "next/server";
import { requirePrivilegedPortal } from "@/lib/auth/guards";
import { getAdminAuditLogs, getSecurityEvents } from "@/lib/store/platform-store";

export async function GET(req: NextRequest) {
  const auth = await requirePrivilegedPortal(req, "SUPER_ADMIN");
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    adminAccessAuditLogs: getAdminAuditLogs(),
    securityEvents: getSecurityEvents(),
  });
}
