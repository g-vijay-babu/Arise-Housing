import AdminPortalClient from "@/components/AdminPortalClient";

export const metadata = {
  title: "Super Administrator Secure Access — ARISE GLOBAL PROPERTIES",
  robots: { index: false, follow: false },
};

export default function SecureSuperAdminAccessPage() {
  return <AdminPortalClient portalType="SUPER_ADMIN" />;
}
