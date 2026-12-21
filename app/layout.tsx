import "@fontsource-variable/inter";
import "./style.css";
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050806",
  interactiveWidget: "resizes-content" as const,
};
export const metadata = {
  title: "CLUB 19 · Workspace",
  icons: { icon: "/club-32.png", apple: "/club-180.png" },
  appleWebApp: { capable: true, title: "CLUB 19" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
