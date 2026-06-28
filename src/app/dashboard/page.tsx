"use client";

import { useAuth } from "@/lib/auth/provider";
import { PatientHome } from "@/components/dashboards/patient-home";
import { DoctorHome } from "@/components/dashboards/doctor-home";
import { ReceptionHome } from "@/components/dashboards/reception-home";
import { LabHome } from "@/components/dashboards/lab-home";
import { PharmacyHome } from "@/components/dashboards/pharmacy-home";
import { AdminHome } from "@/components/dashboards/admin-home";
import { SuperAdminHome } from "@/components/dashboards/superadmin-home";

// The dashboard home renders a COMPLETELY different experience per role.
export default function DashboardHome() {
  const { user } = useAuth();
  switch (user?.role) {
    case "doctor":
      return <DoctorHome />;
    case "receptionist":
      return <ReceptionHome />;
    case "lab_technician":
      return <LabHome />;
    case "pharmacist":
      return <PharmacyHome />;
    case "hospital_admin":
      return <AdminHome />;
    case "super_admin":
      return <SuperAdminHome />;
    default:
      return <PatientHome />;
  }
}
