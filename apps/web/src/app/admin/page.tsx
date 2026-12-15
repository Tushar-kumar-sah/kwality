import React from "react";
import { redirect } from "next/navigation";
import { getFullDatabaseState } from "@kwality/shared/prisma";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { getServerAdminSession } from "@/lib/adminServerAuth";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const db = await getFullDatabaseState();
  return <AdminDashboardClient initialDb={db} adminLabel={session.sub} />;
}
