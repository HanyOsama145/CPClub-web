import { AuthProvider } from "@/lib/AuthContext";
import { DialogProvider } from "@/lib/DialogContext";
import { NotificationProvider } from "@/lib/NotificationContext";

export const metadata = {
  title: "CPClub Dashboard",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <NotificationProvider>
        <DialogProvider>
          {children}
        </DialogProvider>
      </NotificationProvider>
    </AuthProvider>
  );
}
