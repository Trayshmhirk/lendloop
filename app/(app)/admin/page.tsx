import type { Metadata } from "next";
import { AdminGate } from "./admin-gate";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return <AdminGate />;
}
