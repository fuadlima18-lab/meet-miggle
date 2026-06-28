import { initials } from "@/lib/room";
import { cn } from "@/lib/utils";

export function Avatar({
  name,
  color,
  speaking,
  size = 40,
  isTeacher,
}: {
  name: string;
  color: string;
  speaking?: boolean;
  size?: number;
  isTeacher?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full font-semibold text-white transition-shadow",
        speaking && "ring-2 ring-offset-2 ring-offset-card",
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        fontSize: size * 0.36,
        boxShadow: speaking ? `0 0 0 4px ${color}33` : undefined,
      }}
      aria-label={name}
    >
      {initials(name)}
      {isTeacher && (
        <span
          className="absolute -bottom-1 -right-1 rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground ring-2 ring-card"
          title="Guru"
        >
          ★
        </span>
      )}
    </div>
  );
}
