import type { Metadata, Viewport } from "next";
import { Analytics } from "@/components/analytics";
import { ClockProvider } from "@/lib/clock";
import { CalendarRefresh } from "@/lib/use-calendars";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Life HQ",
  description: "A private personal dashboard.",
  applicationName: "Life HQ",
  appleWebApp: { capable: true, title: "Life HQ", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#2C616D",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="atelier" data-font="classic" data-card="tinted" data-density="comfortable" data-background="wash" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var look=localStorage.getItem("lifehq.look");if(look!=="midnight"&&look!=="stickers"&&look!=="atelier"){look=window.matchMedia("(prefers-color-scheme: dark)").matches?"midnight":"atelier";}document.documentElement.dataset.theme=look;document.documentElement.style.colorScheme=look==="midnight"?"dark":"light";}catch(e){}window.addEventListener("beforeinstallprompt",function(event){event.preventDefault();window.__lifehqInstall=event;});window.addEventListener("appinstalled",function(){window.__lifehqInstall=null;});})();`,
          }}
        />
        <StoreProvider>
          <ClockProvider>
            <Analytics />
            <CalendarRefresh />
            {children}
          </ClockProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
