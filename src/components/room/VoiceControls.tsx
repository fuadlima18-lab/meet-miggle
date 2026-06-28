import { Mic, MicOff, PhoneOff, Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";

export function VoiceControls({
  joined,
  muted,
  peerCount,
  onJoin,
  onLeave,
  onToggleMute,
}: {
  joined: boolean;
  muted: boolean;
  peerCount: number;
  onJoin: () => void;
  onLeave: () => void;
  onToggleMute: () => void;
}) {
  if (!joined) {
    return (
      <Button onClick={onJoin} className="gap-2">
        <Headphones className="h-4 w-4" />
        Gabung Voice
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs text-muted-foreground sm:inline">
        {peerCount > 0 ? `${peerCount} terhubung` : "Menunggu peserta lain…"}
      </span>
      <Button
        variant={muted ? "secondary" : "default"}
        size="icon"
        onClick={onToggleMute}
        aria-label={muted ? "Nyalakan mikrofon" : "Bisukan mikrofon"}
      >
        {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
      </Button>
      <Button
        variant="destructive"
        size="icon"
        onClick={onLeave}
        aria-label="Keluar voice"
      >
        <PhoneOff className="h-4 w-4" />
      </Button>
    </div>
  );
}
