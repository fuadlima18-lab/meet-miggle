import { Mic, RefreshCw, Settings } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export type MicErrorKind = "denied" | "notfound" | "insecure" | "unknown";

function detectBrowser(): "safari" | "chrome" | "firefox" | "edge" | "other" {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return "edge";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua) && /Version\//.test(ua)) return "safari";
  return "other";
}

function stepsFor(kind: MicErrorKind): { title: string; steps: string[] } {
  if (kind === "insecure") {
    return {
      title: "Koneksi tidak aman",
      steps: [
        "Mikrofon hanya bisa diakses lewat koneksi aman (HTTPS).",
        "Buka aplikasi ini melalui tautan yang diawali https:// .",
        "Jika kamu memakai pratinjau lokal, gunakan tautan publik (…lovable.app).",
      ],
    };
  }
  if (kind === "notfound") {
    return {
      title: "Mikrofon tidak ditemukan",
      steps: [
        "Pastikan perangkat memiliki mikrofon yang aktif.",
        "Tutup aplikasi lain yang sedang memakai mikrofon (Zoom, Meet, dll).",
        "Colok ulang headset/mikrofon eksternal lalu coba lagi.",
      ],
    };
  }
  // denied / unknown → browser-specific reset guide
  const browser = detectBrowser();
  const common = {
    safari: {
      title: "Izinkan mikrofon di Safari",
      steps: [
        "Buka menu Safari → Settings (Pengaturan) → Websites → Microphone.",
        "Cari situs ini lalu ubah ke \u201cAllow\u201d (Izinkan).",
        "Di iPhone/iPad: Settings → Safari → Microphone → Allow, lalu muat ulang.",
        "Kembali ke halaman ini dan tekan \u201cCoba lagi\u201d.",
      ],
    },
    chrome: {
      title: "Izinkan mikrofon di Chrome",
      steps: [
        "Klik ikon gembok/kontrol di sisi kiri alamat situs.",
        "Aktifkan izin \u201cMikrofon\u201d menjadi Izinkan (Allow).",
        "Di Android: ikon \u22ee → Settings → Site settings → Microphone → Allow.",
        "Muat ulang halaman lalu tekan \u201cCoba lagi\u201d.",
      ],
    },
    edge: {
      title: "Izinkan mikrofon di Edge",
      steps: [
        "Klik ikon gembok di sebelah kiri alamat situs.",
        "Ubah izin \u201cMikrofon\u201d menjadi Izinkan (Allow).",
        "Muat ulang halaman lalu tekan \u201cCoba lagi\u201d.",
      ],
    },
    firefox: {
      title: "Izinkan mikrofon di Firefox",
      steps: [
        "Klik ikon mikrofon/gembok di bilah alamat.",
        "Hapus pemblokiran lalu pilih Izinkan saat diminta lagi.",
        "Muat ulang halaman lalu tekan \u201cCoba lagi\u201d.",
      ],
    },
    other: {
      title: "Izinkan akses mikrofon",
      steps: [
        "Buka pengaturan izin situs di browser kamu.",
        "Ubah izin Mikrofon untuk situs ini menjadi Izinkan.",
        "Muat ulang halaman lalu tekan \u201cCoba lagi\u201d.",
      ],
    },
  };
  return common[browser];
}

export function MicPermissionDialog({
  open,
  kind,
  onOpenChange,
  onRetry,
}: {
  open: boolean;
  kind: MicErrorKind;
  onOpenChange: (v: boolean) => void;
  onRetry: () => void;
}) {
  const { title, steps } = stepsFor(kind);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-destructive/10">
            <Mic className="h-5 w-5 text-destructive" />
          </div>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Akses mikrofon belum diberikan. Ikuti langkah berikut, lalu coba
            bergabung ke voice lagi.
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                {i + 1}
              </span>
              <span className="pt-0.5 text-foreground">{s}</span>
            </li>
          ))}
        </ol>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="gap-2"
          >
            <Settings className="h-4 w-4" />
            Tutup
          </Button>
          <Button onClick={onRetry} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Coba lagi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function classifyMicError(err: unknown): MicErrorKind {
  if (typeof window !== "undefined" && !window.isSecureContext)
    return "insecure";
  const name =
    err && typeof err === "object" && "name" in err
      ? String((err as { name: unknown }).name)
      : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "DevicesNotFoundError")
    return "notfound";
  if (name === "NotReadableError" || name === "TrackStartError")
    return "notfound";
  return "unknown";
}
