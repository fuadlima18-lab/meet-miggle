import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import type { ChatMessage } from "@/lib/room";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function ChatPanel({
  messages,
  clientId,
  onSend,
}: {
  messages: ChatMessage[];
  clientId: string;
  onSend: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const submit = () => {
    if (!text.trim()) return;
    onSend(text);
    setText("");
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Belum ada pesan. Mulai obrolan kelompok di sini.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.senderId === clientId;
          return (
            <div
              key={m.id}
              className={cn(
                "flex flex-col",
                mine ? "items-end" : "items-start",
              )}
            >
              {!mine && (
                <span className="mb-0.5 px-1 text-xs font-medium text-muted-foreground">
                  {m.senderName}
                  {m.role === "teacher" && " (Guru)"}
                </span>
              )}
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
                  mine
                    ? "rounded-br-sm bg-primary text-primary-foreground"
                    : m.role === "teacher"
                      ? "rounded-bl-sm bg-accent text-accent-foreground"
                      : "rounded-bl-sm bg-secondary text-secondary-foreground",
                )}
              >
                {m.text}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <div className="flex items-end gap-2 border-t border-border p-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          placeholder="Tulis pesan…"
          className="max-h-32 min-h-[42px] flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <Button
          size="icon"
          onClick={submit}
          disabled={!text.trim()}
          className="h-[42px] w-[42px] shrink-0"
          aria-label="Kirim"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
