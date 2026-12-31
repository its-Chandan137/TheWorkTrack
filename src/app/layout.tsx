import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Work Tracker",
  description: "A project-based task tracker for teams.",
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('theme');
    var theme = stored === 'dark' || stored === 'light'
      ? stored
      : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased">
        {children}

        <Script
          async
          src="https://leadpilotgrowth.com/widget.js"
          data-client-id="cf61e780-ecf2-4d5e-b6dc-16aef179baa3"
          data-api-url="https://leadpilotgrowth.com"
          data-widget-src="https://leadpilotgrowth.com/widget-dist/widget.js"
        />
      </body>
    </html>
  );
}
