import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "./tw-animate.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/sonner";

const font = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "GEUWAT-Meet and Miggle",
  description:
    "Group Connect facilitates virtual classrooms for teachers to create, share links, and manage student groups for interactive learning.",
  authors: [{ name: "GEUWAT" }],
  openGraph: {
    title: "GEUWAT-Meet and Miggle",
    description:
      "Group Connect facilitates virtual classrooms for teachers to create, share links, and manage student groups for interactive learning.",
    type: "website",
    images: [
      {
        url: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/f1a43353-5582-470d-8377-a27cb03e8bb6/id-preview-66bb08ac--73313179-322c-4d0d-92f5-3ab947a40d04.lovable.app-1782494605788.png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GEUWAT-Meet and Miggle",
    description:
      "Group Connect facilitates virtual classrooms for teachers to create, share links, and manage student groups for interactive learning.",
    images: [
      "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/f1a43353-5582-470d-8377-a27cb03e8bb6/id-preview-66bb08ac--73313179-322c-4d0d-92f5-3ab947a40d04.lovable.app-1782494605788.png",
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={font.className}>
        <QueryProvider>
          {children}
          <Toaster position="top-center" richColors />
        </QueryProvider>
      </body>
    </html>
  );
}
