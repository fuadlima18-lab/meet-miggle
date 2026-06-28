import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Masuk ke Ruang Kelas",
  description: "Masukkan nama untuk bergabung ke ruang kelas.",
};

export default function JoinLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
