"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { storeName } from "@/lib/room";
import { useParams, useRouter } from "next/navigation";

export default function JoinPage() {
  const params = useParams();
  const roomId = params.roomId as string;
  const router = useRouter();
  const [name, setName] = useState("");

  const join = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    storeName(roomId, trimmed.slice(0, 40));
    router.push(`/room/${roomId}?role=student`);
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-sm">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <Users className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-card-foreground">
          Masuk ke ruang kelas
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Kamu diundang ke ruang{" "}
          <span className="font-semibold text-foreground">{roomId}</span>.
          Masukkan namamu lalu tekan enter.
        </p>

        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && join()}
          placeholder="Nama kamu"
          maxLength={40}
          className="mt-6 w-full rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus:ring-2 focus:ring-ring"
        />
        <Button
          onClick={join}
          disabled={!name.trim()}
          size="lg"
          className="mt-4 w-full"
        >
          Masuk
        </Button>
      </div>
    </main>
  );
}
