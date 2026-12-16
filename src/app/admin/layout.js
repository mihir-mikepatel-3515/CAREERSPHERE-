import AdminShell from "../components/admin/AdminShell";

export const metadata = {
  title: {
    default: "Admin Portal",
    template: "%s | Admin · CareerSphere",
  },
  description: "CareerSphere administration portal for jobs, users, categories, and platform settings.",
};

export const instant = false;

export default function AdminLayout({ children }) {
  return <AdminShell>{children}</AdminShell>;
}
