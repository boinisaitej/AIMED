import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n/provider";
import { ThemeProvider } from "@/lib/theme/provider";
import { AuthProvider } from "@/lib/auth/provider";
import { HospitalStoreProvider } from "@/lib/store/hospital-store";
import { PatientStoreProvider } from "@/lib/store/patient-store";
import { BillingStoreProvider } from "@/lib/store/billing-store";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AI Hospital Navigation Assistant — Patient Journey Platform",
  description:
    "Understand your reports, get diet & medication guidance, and navigate the hospital — in your language, by voice.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider>
          <I18nProvider>
            <AuthProvider>
              <HospitalStoreProvider>
                <PatientStoreProvider>
                  <BillingStoreProvider>{children}</BillingStoreProvider>
                </PatientStoreProvider>
              </HospitalStoreProvider>
            </AuthProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
