import {
  User,
  Stethoscope,
  Headset,
  FlaskConical,
  Pill,
  Building2,
  ShieldCheck,
  LayoutDashboard,
  Calendar,
  Users,
  Activity,
  FileText,
  Apple,
  Mic,
  ListOrdered,
  ClipboardList,
  BarChart3,
  Hospital,
  CircleUser,
  Bell,
  Navigation,
  Receipt,
  Wallet,
  type LucideIcon,
} from "lucide-react";

// Roles we expose as one-click demo logins (subset of the DB app_role enum).
export type Role =
  | "patient"
  | "doctor"
  | "receptionist"
  | "lab_technician"
  | "pharmacist"
  | "billing_executive"
  | "hospital_admin"
  | "super_admin";

export type DemoAccount = {
  id: string;
  role: Role;
  name: string;
  email: string;
  detail: string; // specialty / counter / scope
  hospital: string;
};

export type NavItem = {
  href: string;
  icon: LucideIcon;
  label: string;
  /** if set, sidebar uses the localized t.nav[key] instead of `label` */
  i18nKey?: string;
};

export const ROLE_META: Record<
  Role,
  { label: string; icon: LucideIcon; color: string; tagline: string }
> = {
  patient: { label: "Patient", icon: User, color: "bg-blue-100 text-blue-700", tagline: "Understand your health" },
  doctor: { label: "Doctor", icon: Stethoscope, color: "bg-emerald-100 text-emerald-700", tagline: "Treat, not paperwork" },
  receptionist: { label: "Receptionist", icon: Headset, color: "bg-violet-100 text-violet-700", tagline: "Guide every patient" },
  lab_technician: { label: "Lab Technician", icon: FlaskConical, color: "bg-amber-100 text-amber-700", tagline: "Process & report tests" },
  pharmacist: { label: "Pharmacist", icon: Pill, color: "bg-rose-100 text-rose-700", tagline: "Dispense safely" },
  billing_executive: { label: "Billing Executive", icon: Receipt, color: "bg-teal-100 text-teal-700", tagline: "Bill & collect with clarity" },
  hospital_admin: { label: "Hospital Admin", icon: Building2, color: "bg-cyan-100 text-cyan-700", tagline: "Run the hospital" },
  super_admin: { label: "Super Admin", icon: ShieldCheck, color: "bg-slate-200 text-slate-800", tagline: "Manage the platform" },
};

// One-click demo accounts shown on the login page.
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { id: "pt-1", role: "patient", name: "Ravi Kumar", email: "ravi.patient@demo.med", detail: "Diabetes • Age 52", hospital: "Apollo Gachibowli" },
  { id: "dr-1", role: "doctor", name: "Dr. Ananya Sharma", email: "ananya.doctor@demo.med", detail: "Cardiologist", hospital: "Apollo Gachibowli" },
  { id: "rc-1", role: "receptionist", name: "Priya Reddy", email: "priya.reception@demo.med", detail: "Reception A", hospital: "Apollo Gachibowli" },
  { id: "lt-1", role: "lab_technician", name: "Suresh Babu", email: "suresh.lab@demo.med", detail: "Blood & Biochemistry", hospital: "Apollo Gachibowli" },
  { id: "ph-1", role: "pharmacist", name: "Meena Iyer", email: "meena.pharmacy@demo.med", detail: "Ground-floor Pharmacy", hospital: "Apollo Gachibowli" },
  { id: "be-1", role: "billing_executive", name: "Anil Kapoor", email: "anil.billing@demo.med", detail: "Billing Counter 2", hospital: "Apollo Gachibowli" },
  { id: "ha-1", role: "hospital_admin", name: "Vikram Rao", email: "vikram.admin@demo.med", detail: "Apollo Gachibowli", hospital: "Apollo Gachibowli" },
  { id: "sa-1", role: "super_admin", name: "Platform Owner", email: "owner@demo.med", detail: "All hospitals", hospital: "Navigation Assistant Network" },
];

// Per-role sidebar navigation. Each role sees a DIFFERENT set of features.
export const ROLE_NAV: Record<Role, NavItem[]> = {
  patient: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard", i18nKey: "dashboard" },
    { href: "/dashboard/symptom-analyzer", icon: Stethoscope, label: "Symptom Checker", i18nKey: "symptomChecker" },
    { href: "/dashboard/reports", icon: FileText, label: "Report Explainer", i18nKey: "reports" },
    { href: "/dashboard/diet-plan", icon: Apple, label: "Diet & Nutrition", i18nKey: "dietPlan" },
    { href: "/dashboard/medication", icon: Pill, label: "Medications", i18nKey: "medication" },
    { href: "/dashboard/timeline", icon: Activity, label: "Health Timeline", i18nKey: "timeline" },
    { href: "/dashboard/appointments", icon: Calendar, label: "Appointments", i18nKey: "appointments" },
    { href: "/dashboard/billing", icon: Receipt, label: "Billing & Payments", i18nKey: "billing" },
    { href: "/dashboard/labs", icon: FlaskConical, label: "Find Labs", i18nKey: "labs" },
    { href: "/dashboard/navigate", icon: Navigation, label: "Navigate", i18nKey: "navigate" },
    { href: "/dashboard/hospitals-near", icon: Hospital, label: "Find Hospitals", i18nKey: "hospitals" },
    { href: "/dashboard/assistant", icon: Mic, label: "AI Assistant", i18nKey: "assistant" },
    { href: "/dashboard/family", icon: Users, label: "Family", i18nKey: "family" },
    { href: "/dashboard/notifications", icon: Bell, label: "Notifications", i18nKey: "notifications" },
    { href: "/dashboard/profile", icon: CircleUser, label: "Profile", i18nKey: "profile" },
  ],
  doctor: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Today" },
    { href: "/dashboard/patients", icon: Users, label: "My Patients" },
    { href: "/dashboard/appointments", icon: Calendar, label: "Schedule" },
    { href: "/dashboard/assistant", icon: Mic, label: "AI Assistant" },
  ],
  receptionist: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Front Desk" },
    { href: "/dashboard/queue", icon: ListOrdered, label: "Live Queue" },
    { href: "/dashboard/patients", icon: Users, label: "Patients" },
    { href: "/dashboard/appointments", icon: Calendar, label: "Appointments" },
    { href: "/dashboard/billing", icon: Receipt, label: "Billing" },
    { href: "/dashboard/assistant", icon: Mic, label: "AI Help" },
  ],
  lab_technician: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Worklist" },
    { href: "/dashboard/lab-worklist", icon: FlaskConical, label: "Sample Worklist" },
    { href: "/dashboard/assistant", icon: Mic, label: "AI Assistant" },
  ],
  pharmacist: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Dispensing" },
    { href: "/dashboard/pharmacy-queue", icon: ClipboardList, label: "Prescriptions" },
    { href: "/dashboard/medication", icon: Pill, label: "Medicine Info" },
    { href: "/dashboard/assistant", icon: Mic, label: "AI Assistant" },
  ],
  billing_executive: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Billing Desk" },
    { href: "/dashboard/billing", icon: Receipt, label: "Bills & Payments" },
    { href: "/dashboard/assistant", icon: Mic, label: "AI Assistant" },
  ],
  hospital_admin: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Overview" },
    { href: "/dashboard/manage-doctors", icon: Stethoscope, label: "Doctors" },
    { href: "/dashboard/manage-labs", icon: FlaskConical, label: "Labs & Depts" },
    { href: "/dashboard/manage-pharmacy", icon: Pill, label: "Pharmacy" },
    { href: "/dashboard/billing", icon: Wallet, label: "Billing & Revenue" },
    { href: "/dashboard/analytics", icon: BarChart3, label: "Analytics" },
    { href: "/dashboard/assistant", icon: Mic, label: "AI Insights" },
  ],
  super_admin: [
    { href: "/dashboard", icon: LayoutDashboard, label: "Network" },
    { href: "/dashboard/hospitals", icon: Hospital, label: "Hospitals" },
    { href: "/dashboard/analytics", icon: BarChart3, label: "Global Analytics" },
  ],
};
