"use client";

import Link from "next/link";

export default function AdminSidebar() {
  return (
    <nav>
      <Link href="/admin/dashboard">Dashboard</Link>
      <Link href="/admin/jobs">Jobs</Link>
      <Link href="/admin/jobs/reports">Reported Jobs</Link>
      <Link href="/admin/users">Users</Link>
      <Link href="/admin/categories">Categories</Link>
      <Link href="/admin/settings">Settings</Link>
    </nav>
  );
}
