"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Check,
  Copy,
  DoorOpen,
  Eye,
  EyeOff,
  LogOut,
  MapPin,
  MicOff,
  Megaphone,
  Radio,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/room/Avatar";
import { ChatPanel } from "@/components/room/ChatPanel";
import { VoiceControls } from "@/components/room/VoiceControls";
import { RemoteAudio } from "@/components/room/RemoteAudio";
import {
  MicPermissionDialog,
  classifyMicError,
  type MicErrorKind,
} from "@/components/room/MicPermissionDialog";
import { useRoom } from "@/hooks/useRoom";
import {
  type Participant,
  type Role,
  getStoredName,
  groupColor,
  groupLabel,
} from "@/lib/room";
import { cn } from "@/lib/utils";
import { useParams, useRouter, useSearchParams } from "next/navigation";

export default function RoomPage() {
  const params = useParams();
  const roomId = params.roomId as string;
  const searchParams = useSearchParams();
  const rawRole = searchParams.get("role");
  const role: Role = rawRole === "teacher" ? "teacher" : "student";
  const router = useRouter();

  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (role === "teacher") {
      setName("Guru");
      return;
    }
    const stored = getStoredName(roomId);
    if (!stored) {
      router.push(`/join/${roomId}`);
    } else {
      setName(stored);
    }
  }, [role, roomId, router]);

  if (!name) return null;
  return <RoomInner roomId={roomId} role={role} name={name} />;
}

function RoomInner({
  roomId,
  role,
  name,
}: {
  roomId: string;
  role: Role;
  name: string;
}) {
  const room = useRoom(roomId, name, role);
  const isTeacher = role === "teacher";

  const [micError, setMicError] = useState<MicErrorKind | null>(null);
  const tryJoinVoice = () => {
    setMicError(null);
    room.joinVoice().catch((err) => setMicError(classifyMicError(err)));
  };

  const myMessages = useMemo(
    () => room.messages.filter((m) => m.broadcast || m.group === room.myGroup),
    [room.messages, room.myGroup],
  );

  const myGroupPeers = useMemo(
    () =>
      room.participants.filter(
        (p) => p.group === room.myGroup && p.id !== room.clientId,
      ),
    [room.participants, room.myGroup, room.clientId],
  );

  const voicePeerCount = myGroupPeers.filter((p) => p.voice).length;

  return (
    <div className="flex h-screen flex-col bg-background">
      <RemoteAudio audios={room.remoteAudios} />
      <MicPermissionDialog
        open={micError !== null}
        kind={micError ?? "unknown"}
        onOpenChange={(v) => !v && setMicError(null)}
        onRetry={tryJoinVoice}
      />
      <Header
        roomId={roomId}
        roomNumber={room.roomNumber}
        isTeacher={isTeacher}
        currentGroup={room.myGroup}
      />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
          {isTeacher ? (
            <TeacherCenter room={room} />
          ) : (
            <StudentView room={room} peers={myGroupPeers} />
          )}
        </section>

        <aside className="flex h-[55vh] min-h-0 flex-col border-t border-border bg-card lg:h-auto lg:w-[380px] lg:border-l lg:border-t-0">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: groupColor(room.myGroup) }}
              />
              <span className="text-sm font-semibold">
                Chat · {groupLabel(room.myGroup)}
              </span>
            </div>
            <VoiceControls
              joined={room.voiceJoined}
              muted={room.micMuted}
              peerCount={voicePeerCount}
              onJoin={tryJoinVoice}
              onLeave={room.leaveVoice}
              onToggleMute={room.toggleMute}
            />
          </div>
          <div className="min-h-0 flex-1">
            <ChatPanel
              messages={myMessages}
              clientId={room.clientId}
              onSend={room.sendChat}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

function Header({
  roomId,
  roomNumber,
  isTeacher,
  currentGroup,
}: {
  roomId: string;
  roomNumber: number | null;
  isTeacher: boolean;
  currentGroup: number;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  const copyLink = () => {
    const link = `${window.location.origin}/join/${roomId}`;
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleExit = async () => {
    if (isTeacher) {
      await import("@/integrations/client").then((m) =>
        m.supabase.from("rooms").delete().eq("room_id", roomId),
      );
    } else {
      const clientId = import("@/lib/room").then((m) => m.getClientId(roomId));
      const id = await clientId;
      await import("@/integrations/client").then((m) =>
        m.supabase
          .from("participants")
          .delete()
          .eq("room_id", roomId)
          .eq("client_id", id),
      );
    }
    router.push("/");
  };

  return (
    <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 lg:px-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
          <DoorOpen className="h-5 w-5 text-primary" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold">
            {roomNumber ? `GEUWAT ${roomNumber}` : "GEUWAT..."}
          </p>
          <p className="text-xs text-muted-foreground">
            {isTeacher ? "Control Center Guru" : groupLabel(currentGroup)}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {isTeacher && (
          <Button
            variant="secondary"
            size="sm"
            className="gap-2"
            onClick={copyLink}
          >
            {copied ? (
              <Check className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            {copied ? "Tersalin" : "Salin link siswa"}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="gap-2 text-muted-foreground"
          onClick={handleExit}
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Keluar</span>
        </Button>
      </div>
    </header>
  );
}

function StudentView({
  room,
  peers,
}: {
  room: ReturnType<typeof useRoom>;
  peers: Participant[];
}) {
  const me = room.participants.find((p) => p.id === room.clientId);
  const members = me ? [me, ...peers] : peers;

  return (
    <div className="mx-auto max-w-3xl">
      <div
        className="rounded-2xl border border-border bg-card p-6"
        style={{
          borderLeftWidth: 4,
          borderLeftColor: groupColor(room.myGroup),
        }}
      >
        <h2 className="text-xl font-bold">{groupLabel(room.myGroup)}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {room.myGroup === 0
            ? "Kamu berada di ruang bersama. Tunggu guru membagi kelompok."
            : "Ngobrol dengan kelompokmu lewat chat atau gabung voice."}
        </p>
      </div>

      <h3 className="mb-3 mt-6 text-sm font-semibold text-muted-foreground">
        Anggota ({members.length})
      </h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {members.map((p) => (
          <MemberChip
            key={p.id}
            p={p}
            speaking={room.speakingIds.includes(p.id)}
            you={p.id === room.clientId}
          />
        ))}
      </div>
    </div>
  );
}

function MemberChip({
  p,
  speaking,
  you,
}: {
  p: Participant;
  speaking: boolean;
  you: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
      <Avatar
        name={p.name}
        color={groupColor(p.group)}
        speaking={speaking}
        isTeacher={p.role === "teacher"}
      />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">
          {p.name}
          {you && " (kamu)"}
        </p>
        <p className="text-xs text-muted-foreground">
          {p.voice ? (speaking ? "Berbicara…" : "Voice aktif") : "Chat saja"}
        </p>
      </div>
    </div>
  );
}

function TeacherCenter({ room }: { room: ReturnType<typeof useRoom> }) {
  const [perGroup, setPerGroup] = useState(2);
  const [bcMode, setBcMode] = useState<"text" | "voice">("text");
  const [announceText, setAnnounceText] = useState("");

  const sendAnnouncement = () => {
    if (!announceText.trim()) return;
    room.announce(announceText);
    setAnnounceText("");
  };

  const students = room.participants.filter((p) => p.role === "student");

  const groupNumbers = useMemo(() => {
    const set = new Set<number>([0]);
    room.participants.forEach((p) => set.add(p.group));
    // ensure at least up to highest assigned + allow display
    return Array.from(set).sort((a, b) => a - b);
  }, [room.participants]);

  const maxGroup = groupNumbers[groupNumbers.length - 1] ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* controls */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="mr-auto">
          <p className="text-sm font-semibold">Bagi kelompok</p>
          <p className="text-xs text-muted-foreground">
            {students.length} siswa hadir
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Per kelompok</span>
          <input
            type="number"
            min={1}
            max={20}
            value={perGroup}
            onChange={(e) =>
              setPerGroup(Math.max(1, Number(e.target.value) || 1))
            }
            className="w-16 rounded-lg border border-input bg-background px-2 py-1.5 text-center outline-none focus:ring-2 focus:ring-ring"
          />
        </label>
        <Button
          onClick={() => room.autoDistribute(perGroup)}
          disabled={students.length === 0}
        >
          Bagi Otomatis
        </Button>
        <Button variant="secondary" className="gap-2" onClick={room.recallAll}>
          <Bell className="h-4 w-4" />
          Panggil Semua Kembali
        </Button>
        <Button variant="secondary" className="gap-2" onClick={room.muteAll}>
          <MicOff className="h-4 w-4" />
          Bisukan Semua
        </Button>
      </div>

      {/* broadcast ke semua kelompok */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Siaran ke Semua Kelompok</p>
            <p className="text-xs text-muted-foreground">
              Kirim pesan pengumuman atau bicara langsung ke semua kelompok.
            </p>
          </div>
          <div className="flex rounded-lg border border-border p-0.5">
            <button
              type="button"
              onClick={() => setBcMode("text")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                bcMode === "text"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Megaphone className="h-3.5 w-3.5" />
              Pesan
            </button>
            <button
              type="button"
              onClick={() => setBcMode("voice")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                bcMode === "voice"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Radio className="h-3.5 w-3.5" />
              Suara
            </button>
          </div>
        </div>

        {bcMode === "text" ? (
          <div className="flex gap-2">
            <input
              value={announceText}
              onChange={(e) => setAnnounceText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendAnnouncement()}
              placeholder="Tulis pengumuman untuk semua kelompok…"
              maxLength={1000}
              className="flex-1 rounded-xl border border-input bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            <Button
              onClick={sendAnnouncement}
              disabled={!announceText.trim()}
              className="gap-2"
            >
              <Send className="h-4 w-4" />
              Kirim
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant={room.voiceBroadcast ? "destructive" : "default"}
              className="gap-2"
              onClick={() => room.setVoiceBroadcast(!room.voiceBroadcast)}
            >
              <Radio className="h-4 w-4" />
              {room.voiceBroadcast
                ? "Hentikan Siaran Suara"
                : "Mulai Siaran Suara"}
            </Button>
            <p className="text-xs text-muted-foreground">
              {room.voiceBroadcast
                ? "Siaran aktif — suaramu terdengar di semua kelompok."
                : "Saat aktif, semua kelompok mendengar suaramu langsung."}
            </p>
          </div>
        )}
      </div>

      {/* disguise / stealth mode */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="mr-auto">
          <p className="text-sm font-semibold">Mode Menyamar</p>
          <p className="text-xs text-muted-foreground">
            {room.disguised
              ? "Kamu tidak terlihat di layar siswa. Kamu tetap bisa memantau chat & suara mereka."
              : "Masuk & pantau kelompok tanpa muncul di layar siswa."}
          </p>
        </div>
        <Button
          variant={room.disguised ? "default" : "secondary"}
          className="gap-2"
          onClick={() => room.setDisguise(!room.disguised)}
        >
          {room.disguised ? (
            <>
              <Eye className="h-4 w-4" />
              Tampil Kembali
            </>
          ) : (
            <>
              <EyeOff className="h-4 w-4" />
              Menyamar
            </>
          )}
        </Button>
      </div>

      {/* groups grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {groupNumbers.map((g) => (
          <GroupCard
            key={g}
            group={g}
            members={room.participants.filter((p) => p.group === g)}
            visiting={room.myGroup === g}
            maxGroup={maxGroup}
            speakingIds={room.speakingIds}
            onVisit={() => room.visitGroup(g)}
            onAssign={room.assign}
            onMute={room.muteParticipant}
          />
        ))}
      </div>
    </div>
  );
}

function GroupCard({
  group,
  members,
  visiting,
  maxGroup,
  speakingIds,
  onVisit,
  onAssign,
  onMute,
}: {
  group: number;
  members: Participant[];
  visiting: boolean;
  maxGroup: number;
  speakingIds: string[];
  onVisit: () => void;
  onAssign: (studentId: string, group: number) => void;
  onMute: (studentId: string) => void;
}) {
  const color = groupColor(group);
  const options: number[] = [];
  for (let i = 0; i <= maxGroup + 1; i++) options.push(i);

  return (
    <div
      className={cn(
        "rounded-2xl border bg-card p-4 transition-shadow",
        visiting ? "border-primary shadow-md" : "border-border",
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: color }}
          />
          <h3 className="font-semibold">{groupLabel(group)}</h3>
          <span className="text-xs text-muted-foreground">
            ({members.filter((m) => m.role === "student").length})
          </span>
        </div>
        <Button
          size="sm"
          variant={visiting ? "default" : "secondary"}
          className="gap-1.5"
          onClick={onVisit}
        >
          <MapPin className="h-3.5 w-3.5" />
          {visiting ? "Di sini" : "Kunjungi"}
        </Button>
      </div>

      {members.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          Belum ada anggota
        </p>
      ) : (
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3">
              <Avatar
                name={m.name}
                color={color}
                size={32}
                speaking={speakingIds.includes(m.id)}
                isTeacher={m.role === "teacher"}
              />
              <span className="min-w-0 flex-1 truncate text-sm">
                {m.name}
                {m.role === "teacher" && (
                  <span className="ml-1 text-xs text-muted-foreground">
                    (kamu)
                  </span>
                )}
              </span>
              {m.role === "student" && (
                <>
                  <select
                    value={m.group}
                    onChange={(e) => onAssign(m.id, Number(e.target.value))}
                    className="rounded-lg border border-input bg-background px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-ring"
                    aria-label={`Pindahkan ${m.name}`}
                  >
                    {options.map((o) => (
                      <option key={o} value={o}>
                        {o === 0 ? "Ruang Bersama" : `Kelompok ${o}`}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 shrink-0 text-muted-foreground"
                    onClick={() => onMute(m.id)}
                    aria-label={`Bisukan ${m.name}`}
                    title={`Bisukan ${m.name}`}
                  >
                    <MicOff className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
