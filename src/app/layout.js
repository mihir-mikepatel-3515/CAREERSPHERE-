import "./globals.css";
import { Plus_Jakarta_Sans } from "next/font/google";
import { WebsiteProvider } from "@/context/Website";
import { SpeechSettingsProvider } from "@/context/SpeechSettingsContext";
import { publishedWebsite } from "@/lib/server/website";
import SiteChrome from "./components/layout/SiteChrome";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { MotionProvider } from "@/app/components/common/MotionPrimitives";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata = {
  title: {
    default: "CareerSphere | Resume Builder, Portfolio & Jobs",
    template: "%s | CareerSphere",
  },
  description:
    "Build a standout resume, cover letter, and personal portfolio from one Master Profile and discover jobs.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("cs_theme");if(t==="dark"){document.documentElement.setAttribute("data-theme","dark");document.documentElement.style.colorScheme="dark";}else{document.documentElement.setAttribute("data-theme","light");document.documentElement.style.colorScheme="light";}}catch(e){}})();`;

export default async function RootLayout({ children }) {
  const content = await publishedWebsite();
  return (
    <html lang="en" className={plusJakartaSans.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <ThemeProvider>
          <MotionProvider>
            <ToastProvider>
              <AuthProvider>
                <WebsiteProvider content={content}><SpeechSettingsProvider><SiteChrome>{children}</SiteChrome></SpeechSettingsProvider></WebsiteProvider>
              </AuthProvider>
            </ToastProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
