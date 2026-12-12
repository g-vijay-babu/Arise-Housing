import AdminPortalClient from "@/components/portals/AdminPortalClient";

export const metadata = {
  title: "Super Administrator Secure Access — ARISE GLOBAL PROPERTIES",
  robots: { index: false, follow: false },
};

export default function SecureSuperAdminAccessPage() {
  return <AdminPortalClient portalType="SUPER_ADMIN" />;
}
