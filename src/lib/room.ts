export type Role = "teacher" | "student";

export interface Participant {
  id: string;
  name: string;
  role: Role;
  group: number; // 0 = ruang bersama (lobby)
  voice: boolean; // mic aktif di voice
}

export interface ChatMessage {
  id: string;
  group: number;
  senderId: string;
  senderName: string;
  role: Role;
  text: string;
  ts: number;
  broadcast?: boolean; // pengumuman ke semua kelompok
}

const ADJ = [
  "Biru",
  "Hijau",
  "Emas",
  "Mega",
  "Nova",
  "Pintar",
  "Cerah",
  "Riang",
];
const NOUN = ["Rusa", "Elang", "Paus", "Komet", "Kelas", "Bintang", "Rimba"];

export function generateRoomId(): string {
  const a = ADJ[Math.floor(Math.random() * ADJ.length)];
  const n = NOUN[Math.floor(Math.random() * NOUN.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `${a}-${n}-${num}`.toLowerCase();
}

export function getClientId(roomId: string): string {
  if (typeof window === "undefined") return "ssr";
  const key = `breakout-cid-${roomId}`;
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
  }
  return id;
}

export function getStoredName(roomId: string): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(`breakout-name-${roomId}`);
}

export function storeName(roomId: string, name: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(`breakout-name-${roomId}`, name);
}

export function groupLabel(group: number): string {
  return group === 0 ? "Ruang Bersama" : `Kelompok ${group}`;
}

const PALETTE = [
  "oklch(0.58 0.13 215)",
  "oklch(0.62 0.16 145)",
  "oklch(0.65 0.17 35)",
  "oklch(0.6 0.18 305)",
  "oklch(0.7 0.15 90)",
  "oklch(0.6 0.16 255)",
  "oklch(0.62 0.15 0)",
  "oklch(0.6 0.13 185)",
];

export function groupColor(group: number): string {
  if (group === 0) return "oklch(0.52 0.03 240)";
  return PALETTE[(group - 1) % PALETTE.length];
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
