import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { DialogProvider } from "@/lib/DialogContext";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <DialogProvider>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Nav />
      <main id="main-content" className="flex-1">{children}</main>
      <Footer />
    </DialogProvider>
  );
}
