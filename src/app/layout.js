import "./globals.css";
import { WebsiteProvider } from "@/context/Website";
import { publishedWebsite } from "@/lib/server/website";
import SiteChrome from "./components/layout/SiteChrome";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { MotionProvider } from "@/app/components/common/MotionPrimitives";

export const metadata = {
  title: {
    default: "CareerSphere | AI Career Management & Resume Builder",
    template: "%s | CareerSphere",
  },
  description:
    "Build your Master Career Profile, create ATS-friendly resumes and cover letters, publish live portfolios, and explore global jobs.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("cs_theme");if(t==="dark"){document.documentElement.setAttribute("data-theme","dark");document.documentElement.style.colorScheme="dark";}else{document.documentElement.setAttribute("data-theme","light");document.documentElement.style.colorScheme="light";}}catch(e){}})();`;

export default async function RootLayout({ children }) {
  const content = await publishedWebsite();
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <ThemeProvider>
          <MotionProvider>
            <ToastProvider>
              <AuthProvider>
                <WebsiteProvider content={content}><SiteChrome>{children}</SiteChrome></WebsiteProvider>
              </AuthProvider>
            </ToastProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
