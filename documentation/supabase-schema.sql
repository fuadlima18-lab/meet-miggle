-- =====================================================================
-- Ruang Kelompok — Schema SQL Supabase (OPSIONAL)
-- ---------------------------------------------------------------------
-- Catatan penting:
--   Aplikasi versi sekarang TIDAK memakai tabel ini. Semua data room,
--   peserta, dan chat berjalan secara realtime (presence + broadcast)
--   dan tidak disimpan permanen.
--
--   Gunakan schema ini hanya jika kamu ingin MENYIMPAN data secara
--   permanen (riwayat room, peserta, dan pesan chat).
--
-- Cara pakai:
--   1. Buka SQL Editor di Supabase.
--   2. Tempel seluruh isi file ini.
--   3. Jalankan (Run).
--
-- Urutan tiap tabel: CREATE TABLE -> GRANT -> ENABLE RLS -> POLICY.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helper: trigger untuk auto-update kolom updated_at
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- =====================================================================
-- 1. ROOMS — satu baris per ruang kelas
-- =====================================================================
CREATE TABLE public.rooms (
  id           UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id      TEXT NOT NULL UNIQUE,            -- contoh: "biru-rusa-123"
  teacher_id   TEXT,                            -- client id guru pembuat
  active       BOOLEAN NOT NULL DEFAULT true,
  created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO authenticated;
GRANT ALL ON public.rooms TO service_role;

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

-- App ini tanpa login, jadi akses dibuka untuk anon.
CREATE POLICY "Siapa saja bisa membaca room"
  ON public.rooms FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Siapa saja bisa membuat room"
  ON public.rooms FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Siapa saja bisa memperbarui room"
  ON public.rooms FOR UPDATE
  TO anon, authenticated
  USING (true) WITH CHECK (true);

CREATE TRIGGER update_rooms_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================================
-- 2. PARTICIPANTS — peserta dalam sebuah room
-- =====================================================================
CREATE TABLE public.participants (
  id           UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id      TEXT NOT NULL REFERENCES public.rooms(room_id) ON DELETE CASCADE,
  client_id    TEXT NOT NULL,                   -- id unik perangkat peserta
  name         TEXT NOT NULL,
  role         TEXT NOT NULL DEFAULT 'student', -- 'teacher' | 'student'
  "group"      INTEGER NOT NULL DEFAULT 0,      -- 0 = ruang bersama (lobby)
  voice        BOOLEAN NOT NULL DEFAULT false,  -- mic aktif di voice
  created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (room_id, client_id)
);

CREATE INDEX idx_participants_room ON public.participants(room_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.participants TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.participants TO authenticated;
GRANT ALL ON public.participants TO service_role;

ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Siapa saja bisa membaca peserta"
  ON public.participants FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Siapa saja bisa menambah peserta"
  ON public.participants FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Siapa saja bisa memperbarui peserta"
  ON public.participants FOR UPDATE
  TO anon, authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Siapa saja bisa menghapus peserta"
  ON public.participants FOR DELETE
  TO anon, authenticated
  USING (true);

CREATE TRIGGER update_participants_updated_at
  BEFORE UPDATE ON public.participants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================================
-- 3. MESSAGES — pesan chat (per kelompok atau broadcast)
-- =====================================================================
CREATE TABLE public.messages (
  id           UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id      TEXT NOT NULL REFERENCES public.rooms(room_id) ON DELETE CASCADE,
  "group"      INTEGER NOT NULL DEFAULT 0,      -- kelompok tujuan pesan
  sender_id    TEXT NOT NULL,
  sender_name  TEXT NOT NULL,
  role         TEXT NOT NULL DEFAULT 'student',
  text         TEXT NOT NULL,
  broadcast    BOOLEAN NOT NULL DEFAULT false,  -- pengumuman ke semua kelompok
  created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_messages_room ON public.messages(room_id);
CREATE INDEX idx_messages_room_group ON public.messages(room_id, "group");

GRANT SELECT, INSERT, DELETE ON public.messages TO anon;
GRANT SELECT, INSERT, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Siapa saja bisa membaca pesan"
  ON public.messages FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Siapa saja bisa mengirim pesan"
  ON public.messages FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Siapa saja bisa menghapus pesan"
  ON public.messages FOR DELETE
  TO anon, authenticated
  USING (true);

-- =====================================================================
-- (Opsional) Aktifkan Realtime untuk tabel agar perubahan langsung
-- terpancar ke klien yang berlangganan.
-- =====================================================================
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.participants;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
