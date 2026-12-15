
import "./globals.css";
import SiteChrome from "./components/layout/SiteChrome";

export const metadata = {
  title: "CareerSphere | Build Your Career",
  description:
    "Discover jobs, build your resume, and grow your career with CareerSphere.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
    >
      <body suppressHydrationWarning>
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
