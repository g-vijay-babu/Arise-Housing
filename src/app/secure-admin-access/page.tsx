import AdminPortalClient from "@/components/AdminPortalClient";

export const metadata = {
  title: "Administrator Secure Access — ARISE GLOBAL PROPERTIES",
  robots: { index: false, follow: false },
};

export default function SecureAdminAccessPage() {
  return <AdminPortalClient portalType="ADMIN" />;
}
