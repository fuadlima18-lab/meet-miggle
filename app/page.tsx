"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Users, Shuffle, MessageSquare, Mic } from "lucide-react";

export default function Home() {
  const router = useRouter();

  const handleCreateRoom = () => {
    // Generate a random ID for the room
    const roomId = crypto.randomUUID();
    router.push(`/room/${roomId}?role=teacher`);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      {/* Top Section */}
      <div className="max-w-4xl mx-auto text-center flex flex-col items-center space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
        {/* Badge */}
        <div className="inline-flex items-center space-x-2 bg-card px-3 py-1 rounded-full border shadow-sm text-sm text-muted-foreground">
          <div className="w-2 h-2 rounded-full bg-primary" />
          <span>Tanpa kode • Tanpa daftar akun</span>
        </div>

        {/* Headlines */}
        <div className="space-y-4">
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-foreground leading-tight">
            Bagi kelas ke <span className="text-primary">kelompok</span>
            <br />
            untuk chat & voice
          </h1>

          <p className="max-w-2xl mx-auto text-lg md:text-xl text-muted-foreground leading-relaxed">
            Sebagai guru, buat ruang lalu bagikan linknya. Siswa cukup
            memasukkan nama dan tekan enter. Atur kelompok, dan berkeliling
            bergabung dengan setiap kelompok.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col items-center space-y-4 pt-4">
          <Button
            size="lg"
            className="text-lg px-8 py-6 rounded-xl font-medium"
            onClick={handleCreateRoom}
          >
            Buat Room sebagai Guru
          </Button>
          <p className="text-sm text-muted-foreground">
            Sudah punya link dari guru? Buka link tersebut{" "}
            <span className="text-primary">untuk masuk</span>.
          </p>
        </div>
      </div>

      {/* Feature Cards Grid */}
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-24 animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-150 fill-mode-both">
        {/* Card 1 */}
        <div className="bg-card p-6 rounded-2xl border shadow-sm flex flex-col items-start text-left space-y-3">
          <div className="p-2 bg-primary/10 rounded-lg text-primary">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-lg text-foreground">
            Satu ruang bersama
          </h3>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Semua siswa berkumpul dulu sebelum dibagi kelompok
          </p>
        </div>

        {/* Card 2 */}
        <div className="bg-card p-6 rounded-2xl border shadow-sm flex flex-col items-start text-left space-y-3">
          <div className="p-2 bg-primary/10 rounded-lg text-primary">
            <Shuffle className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-lg text-foreground">
            Bagi kelompok
          </h3>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Atur ukuran kelompok, bagi kelas secara otomatis atau manual
          </p>
        </div>

        {/* Card 3 */}
        <div className="bg-card p-6 rounded-2xl border shadow-sm flex flex-col items-start text-left space-y-3">
          <div className="p-2 bg-primary/10 rounded-lg text-primary">
            <MessageSquare className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-lg text-foreground">
            Chat kelompok
          </h3>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Tiap kelompok punya ruang chat privatnya sendiri
          </p>
        </div>

        {/* Card 4 */}
        <div className="bg-card p-6 rounded-2xl border shadow-sm flex flex-col items-start text-left space-y-3">
          <div className="p-2 bg-primary/10 rounded-lg text-primary">
            <Mic className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-lg text-foreground">
            Voice langsung
          </h3>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Bicara real-time dalam kelompok, tanpa terganggu kelas besar
          </p>
        </div>
      </div>
    </div>
  );
}
