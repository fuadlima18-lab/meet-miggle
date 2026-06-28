import { useEffect, useRef } from "react";

function AudioEl({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) {
      el.srcObject = stream;
      el.play().catch(() => {});
    }
  }, [stream]);
  return <audio ref={ref} autoPlay playsInline />;
}

export function RemoteAudio({
  audios,
}: {
  audios: { peerId: string; stream: MediaStream }[];
}) {
  return (
    <div className="sr-only" aria-hidden>
      {audios.map((a) => (
        <AudioEl key={a.peerId} stream={a.stream} />
      ))}
    </div>
  );
}
