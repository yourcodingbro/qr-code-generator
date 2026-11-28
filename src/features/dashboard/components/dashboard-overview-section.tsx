import { getDashboardOverview } from "@/features/dashboard/queries";

import { DashboardOverviewView } from "./dashboard-overview";

/**
 * Request-time: getDashboardOverview() -> requireUser() -> connection() + session cookies,
 * then the RLS-scoped get_dashboard_qr_codes RPC. Render inside <Suspense>.
 */
export async function DashboardOverviewSection() {
  const overview = await getDashboardOverview();
  return <DashboardOverviewView overview={overview} now={new Date()} />;
}
