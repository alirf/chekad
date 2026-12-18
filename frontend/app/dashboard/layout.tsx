import type { Metadata } from "next";
import { StudentPortalShell } from "../../components/student-portal-shell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function StudentDashboardLayout({ children }: { children: React.ReactNode }) {
  return <StudentPortalShell>{children}</StudentPortalShell>;
}
