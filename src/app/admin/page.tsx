import type { Metadata } from "next";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

const isStaticPreviewBuild = process.env.GITHUB_ACTIONS === "true";

export const metadata: Metadata = {
  title: "Painel do Chapeiro • Falcão Burguer",
  description: "Gerenciamento ao vivo de pedidos e estoque do Falcão Burguer.",
};

export default async function AdminPage() {
  if (isStaticPreviewBuild) {
    return <AdminDashboard initialAuthenticated={false} />;
  }

  const authenticated = await isAdminAuthenticated();
  return <AdminDashboard initialAuthenticated={authenticated} />;
}
