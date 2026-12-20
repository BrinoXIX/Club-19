import "@fontsource-variable/inter";
import "./style.css";
export const metadata = { title: "CLUB 19 · Workspace" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
