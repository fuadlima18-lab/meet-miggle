import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/client";
import {
  type ChatMessage,
  type Participant,
  type Role,
  getClientId,
} from "@/lib/room";

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

// Raw presence payload (no group — group is derived from teacher state)
interface PresenceMeta {
  id: string;
  name: string;
  role: Role;
}

interface RoomState {
  assignments: Record<string, number>;
  teacherGroup: number;
  teacherId: string | null;
  voiceBroadcast: boolean; // guru sedang siaran suara ke semua
}

interface SignalPayload {
  type: "offer" | "answer" | "ice";
  from: string;
  to: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface UseRoom {
  ready: boolean;
  roomNumber: number | null;
  clientId: string;
  participants: Participant[];
  myGroup: number;
  messages: ChatMessage[];
  sendChat: (text: string) => void;
  announce: (text: string) => void;
  assign: (studentId: string, group: number) => void;
  autoDistribute: (perGroup: number) => void;
  resetGroups: () => void;
  recallAll: () => void;
  visitGroup: (group: number) => void;
  muteAll: () => void;
  muteParticipant: (studentId: string) => void;
  voiceBroadcast: boolean;
  setVoiceBroadcast: (on: boolean) => Promise<void>;
  disguised: boolean;
  disguiseName: string;
  setDisguise: (on: boolean, name?: string) => void;
  voiceJoined: boolean;
  micMuted: boolean;
  joinVoice: () => Promise<void>;
  leaveVoice: () => void;
  toggleMute: () => void;
  speakingIds: string[];
  remoteAudios: { peerId: string; stream: MediaStream }[];
}

export function useRoom(roomId: string, name: string, role: Role): UseRoom {
  const clientId = useMemo(() => getClientId(roomId), [roomId]);
  const isTeacher = role === "teacher";

  const [ready, setReady] = useState(false);
  const [roomNumber, setRoomNumber] = useState<number | null>(null);
  const [rawParticipants, setRawParticipants] = useState<PresenceMeta[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [roomState, setRoomState] = useState<RoomState>({
    assignments: {},
    teacherGroup: 0,
    teacherId: isTeacher ? clientId : null,
    voiceBroadcast: false,
  });
  const [voiceJoined, setVoiceJoined] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [disguised, setDisguised] = useState(false);
  const disguiseName = "Siswa";
  const disguiseRef = useRef<{ on: boolean; name: string }>({
    on: false,
    name: "Siswa",
  });
  const [speakingIds, setSpeakingIds] = useState<string[]>([]);
  const [remoteAudios, setRemoteAudios] = useState<
    { peerId: string; stream: MediaStream }[]
  >([]);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const presenceRef = useRef<PresenceMeta>({ id: clientId, name, role });
  const [voiceIds, setVoiceIds] = useState<Set<string>>(new Set());
  const voiceIdsRef = useRef<Set<string>>(new Set());
  const roomStateRef = useRef<RoomState>(roomState);
  roomStateRef.current = roomState;

  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const voiceJoinedRef = useRef(false);

  // ---- group derivation ----
  const groupOf = useCallback((id: string, r: Role, s: RoomState): number => {
    if (id === s.teacherId || r === "teacher") return s.teacherGroup;
    return s.assignments[id] ?? 0;
  }, []);

  const participants: Participant[] = useMemo(
    () =>
      rawParticipants.map((p) => ({
        ...p,
        group: groupOf(p.id, p.role, roomState),
        voice: voiceIds.has(p.id),
      })),
    [rawParticipants, roomState, groupOf, voiceIds],
  );

  const myGroup = useMemo(
    () => groupOf(clientId, role, roomState),
    [clientId, role, roomState, groupOf],
  );
  const myGroupRef = useRef(myGroup);
  myGroupRef.current = myGroup;

  const broadcastVoice = useCallback(
    (on: boolean) => {
      channelRef.current?.send({
        type: "broadcast",
        event: "voice",
        payload: { id: clientId, on },
      });
    },
    [clientId],
  );

  const broadcastState = useCallback(() => {
    if (!isTeacher) return;
    channelRef.current?.send({
      type: "broadcast",
      event: "state",
      payload: roomStateRef.current,
    });
  }, [isTeacher]);

  const updateTeacherState = useCallback(
    (patch: Partial<RoomState>) => {
      setRoomState((prev) => {
        const next = { ...prev, ...patch, teacherId: clientId };
        roomStateRef.current = next;
        return next;
      });
      // broadcast on next tick with fresh ref
      queueMicrotask(() => broadcastState());
    },
    [clientId, broadcastState],
  );

  // ===================== WEBRTC =====================
  const sendSignal = useCallback((payload: SignalPayload) => {
    channelRef.current?.send({ type: "broadcast", event: "signal", payload });
  }, []);

  const closePeer = useCallback((peerId: string) => {
    const pc = pcsRef.current.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onnegotiationneeded = null;
      pc.close();
      pcsRef.current.delete(peerId);
    }
    setRemoteAudios((prev) => prev.filter((r) => r.peerId !== peerId));
  }, []);

  const createPeer = useCallback(
    (peerId: string, initiator: boolean) => {
      if (pcsRef.current.has(peerId)) return pcsRef.current.get(peerId)!;
      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcsRef.current.set(peerId, pc);

      const local = localStreamRef.current;
      if (local) local.getTracks().forEach((t) => pc.addTrack(t, local));

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          sendSignal({
            type: "ice",
            from: clientId,
            to: peerId,
            candidate: e.candidate.toJSON(),
          });
        }
      };
      pc.ontrack = (e) => {
        const stream = e.streams[0];
        if (!stream) return;
        setRemoteAudios((prev) =>
          prev.some((r) => r.peerId === peerId)
            ? prev
            : [...prev, { peerId, stream }],
        );
      };
      if (initiator) {
        pc.onnegotiationneeded = async () => {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendSignal({
              type: "offer",
              from: clientId,
              to: peerId,
              sdp: offer,
            });
          } catch (err) {
            console.error("offer error", err);
          }
        };
      }
      return pc;
    },
    [clientId, sendSignal],
  );

  const handleSignal = useCallback(
    async (payload: SignalPayload) => {
      if (payload.to !== clientId || !voiceJoinedRef.current) return;
      const peerId = payload.from;
      if (payload.type === "offer") {
        const pc = createPeer(peerId, false);
        await pc.setRemoteDescription(payload.sdp!);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: "answer", from: clientId, to: peerId, sdp: answer });
      } else if (payload.type === "answer") {
        const pc = pcsRef.current.get(peerId);
        if (pc) await pc.setRemoteDescription(payload.sdp!);
      } else if (payload.type === "ice") {
        const pc = pcsRef.current.get(peerId);
        if (pc && payload.candidate) {
          try {
            await pc.addIceCandidate(payload.candidate);
          } catch (err) {
            console.error("ice error", err);
          }
        }
      }
    },
    [clientId, createPeer, sendSignal],
  );

  // reconcile voice peers
  useEffect(() => {
    if (!voiceJoined || !localStreamRef.current) return;
    const vb = roomState.voiceBroadcast;
    const teacherId = roomState.teacherId;
    let desired: string[];
    if (isTeacher && vb) {
      // Guru siaran: tersambung ke semua peserta yang voice-nya aktif.
      desired = participants
        .filter((p) => p.id !== clientId && p.voice)
        .map((p) => p.id);
    } else {
      desired = participants
        .filter((p) => p.id !== clientId && p.voice && p.group === myGroup)
        .map((p) => p.id);
      // Saat guru siaran, semua peserta juga tersambung ke guru.
      if (vb && teacherId && teacherId !== clientId) {
        const t = participants.find((p) => p.id === teacherId && p.voice);
        if (t && !desired.includes(teacherId)) desired.push(teacherId);
      }
    }
    for (const peerId of desired) {
      if (!pcsRef.current.has(peerId)) createPeer(peerId, clientId < peerId);
    }
    for (const peerId of Array.from(pcsRef.current.keys())) {
      if (!desired.includes(peerId)) closePeer(peerId);
    }
  }, [
    participants,
    myGroup,
    voiceJoined,
    clientId,
    isTeacher,
    roomState,
    createPeer,
    closePeer,
  ]);

  // speaking detection
  useEffect(() => {
    if (!voiceJoined) {
      setSpeakingIds([]);
      return;
    }
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new Ctx();
    const analysers: { id: string; analyser: AnalyserNode }[] = [];
    const add = (id: string, stream: MediaStream) => {
      try {
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        analysers.push({ id, analyser });
      } catch {
        /* ignore */
      }
    };
    if (localStreamRef.current) add(clientId, localStreamRef.current);
    remoteAudios.forEach((r) => add(r.peerId, r.stream));
    const data = new Uint8Array(256);
    const interval = setInterval(() => {
      const speaking: string[] = [];
      for (const { id, analyser } of analysers) {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        if (sum / data.length > 12) speaking.push(id);
      }
      setSpeakingIds(speaking);
    }, 250);
    return () => {
      clearInterval(interval);
      ctx.close();
    };
  }, [voiceJoined, remoteAudios, clientId]);

  // ===================== CHANNEL =====================
  useEffect(() => {
    if (!name) return;
    presenceRef.current = { id: clientId, name, role };
    const channel = supabase.channel(`room:${roomId}`, {
      config: { presence: { key: clientId }, broadcast: { self: false } },
    });
    channelRef.current = channel;

    const syncPresence = () => {
      const state = channel.presenceState<PresenceMeta>();
      const list: PresenceMeta[] = [];
      for (const key of Object.keys(state)) {
        const entry = state[key][0];
        if (entry) list.push(entry);
      }
      setRawParticipants(list);
      if (isTeacher) broadcastState();
      if (voiceJoinedRef.current) {
        channel.send({
          type: "broadcast",
          event: "voice",
          payload: { id: clientId, on: true },
        });
      }
    };

    channel.on("presence", { event: "sync" }, syncPresence);
    channel.on("presence", { event: "join" }, syncPresence);
    channel.on("presence", { event: "leave" }, syncPresence);

    channel.on("broadcast", { event: "state" }, ({ payload }) => {
      if (isTeacher) return;
      const s = payload as RoomState;
      roomStateRef.current = s;
      setRoomState(s);
    });

    channel.on("broadcast", { event: "chat" }, ({ payload }) => {
      const msg = payload as ChatMessage;
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
      );
      if (msg.broadcast && msg.senderId !== clientId) {
        toast.info(`Pengumuman guru: ${msg.text}`, { duration: 6000 });
      }
    });

    channel.on("broadcast", { event: "voice" }, ({ payload }) => {
      const { id, on } = payload as { id: string; on: boolean };
      setVoiceIds((prev) => {
        const next = new Set(prev);
        if (on) next.add(id);
        else next.delete(id);
        voiceIdsRef.current = next;
        return next;
      });
    });

    channel.on("broadcast", { event: "signal" }, ({ payload }) => {
      handleSignal(payload as SignalPayload);
    });

    channel.on("broadcast", { event: "recall" }, () => {
      if (isTeacher) return;
      toast.info("Guru memanggil semua kembali ke ruang bersama.", {
        duration: 6000,
      });
    });

    channel.on("broadcast", { event: "force-mute" }, ({ payload }) => {
      if (isTeacher) return;
      const { target } = payload as { target: string };
      if (target !== "all" && target !== clientId) return;
      const stream = localStreamRef.current;
      if (stream) {
        stream.getAudioTracks().forEach((t) => (t.enabled = false));
        setMicMuted(true);
      }
      toast.info("Mikrofonmu dibisukan oleh guru.", { duration: 5000 });
    });

    // Sync participant dan ambil info room ke database
    const syncToDB = async () => {
      if (isTeacher) {
        const { error: roomErr } = await (supabase as any).from("rooms").upsert(
          { room_id: roomId, teacher_id: clientId },
          { onConflict: "room_id" }
        );
        if (roomErr) console.error("Error saving room to DB", roomErr);
      }
      
      const { data } = await (supabase as any).from("rooms").select("room_number").eq("room_id", roomId).single();
      if (data) {
        setRoomNumber(data.room_number);
      }

      const { error: partErr } = await (supabase as any).from("participants").upsert(
          {
            room_id: roomId,
            client_id: clientId,
            name: name,
            role: role,
            group: myGroupRef.current,
            voice: voiceJoinedRef.current,
          },
          { onConflict: "room_id,client_id" },
        );
      if (partErr) console.error("Error saving participant to DB", partErr);
    };
    syncToDB();

    // Handle beforeunload to delete participant/room on tab close
    const handleBeforeUnload = () => {
      // Use standard fetch with keepalive if possible, but fire-and-forget is best effort
      if (isTeacher) {
        supabase.from("rooms").delete().eq("room_id", roomId).then();
      } else {
        supabase
          .from("participants")
          .delete()
          .eq("room_id", roomId)
          .eq("client_id", clientId)
          .then();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        channel.track(presenceRef.current);
        if (isTeacher) broadcastState();
        setReady(true);
      }
    });

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);

      pcsRef.current.forEach((_, id) => closePeer(id));
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      voiceJoinedRef.current = false;
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, name, role, clientId]);

  // ===================== ACTIONS =====================
  const sendChat = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const msg: ChatMessage = {
        id: crypto.randomUUID(),
        group: myGroupRef.current,
        senderId: clientId,
        senderName: presenceRef.current.name,
        role,
        text: trimmed.slice(0, 1000),
        ts: Date.now(),
      };
      setMessages((prev) => [...prev, msg]);
      channelRef.current?.send({
        type: "broadcast",
        event: "chat",
        payload: msg,
      });

      // Database Sync
      (supabase as any)
        .from("messages")
        .insert({
          id: msg.id,
          room_id: roomId,
          group: msg.group,
          sender_id: msg.senderId,
          sender_name: msg.senderName,
          role: msg.role,
          text: msg.text,
          broadcast: msg.broadcast || false,
        })
        .then(({ error }: any) => {
          if (error) console.error("Error saving message to DB", error);
        });
    },
    [clientId, role],
  );

  const announce = useCallback(
    (text: string) => {
      if (!isTeacher) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      const msg: ChatMessage = {
        id: crypto.randomUUID(),
        group: -1,
        senderId: clientId,
        senderName: presenceRef.current.name,
        role,
        text: trimmed.slice(0, 1000),
        ts: Date.now(),
        broadcast: true,
      };
      setMessages((prev) => [...prev, msg]);
      channelRef.current?.send({
        type: "broadcast",
        event: "chat",
        payload: msg,
      });

      // Database Sync
      (supabase as any)
        .from("messages")
        .insert({
          id: msg.id,
          room_id: roomId,
          group: msg.group,
          sender_id: msg.senderId,
          sender_name: msg.senderName,
          role: msg.role,
          text: msg.text,
          broadcast: true,
        })
        .then(({ error }: any) => {
          if (error) console.error("Error saving announcement to DB", error);
        });

      toast.success("Pengumuman terkirim ke semua kelompok.");
    },
    [clientId, role, isTeacher],
  );

  const assign = useCallback(
    (studentId: string, group: number) => {
      if (!isTeacher) return;
      updateTeacherState({
        assignments: {
          ...roomStateRef.current.assignments,
          [studentId]: group,
        },
      });
    },
    [isTeacher, updateTeacherState],
  );

  const autoDistribute = useCallback(
    (perGroup: number) => {
      if (!isTeacher) return;
      const students = rawParticipants
        .filter((p) => p.role === "student")
        .map((p) => p.id);
      const size = Math.max(1, perGroup);
      const map: Record<string, number> = {};
      students.forEach((id, i) => (map[id] = Math.floor(i / size) + 1));
      updateTeacherState({ assignments: map });
    },
    [isTeacher, rawParticipants, updateTeacherState],
  );

  const resetGroups = useCallback(() => {
    if (!isTeacher) return;
    updateTeacherState({ assignments: {}, teacherGroup: 0 });
  }, [isTeacher, updateTeacherState]);

  const recallAll = useCallback(() => {
    if (!isTeacher) return;
    updateTeacherState({ assignments: {}, teacherGroup: 0 });
    channelRef.current?.send({
      type: "broadcast",
      event: "recall",
      payload: { ts: Date.now() },
    });
    toast.success("Semua siswa dipanggil kembali ke ruang bersama.");
  }, [isTeacher, updateTeacherState]);

  const visitGroup = useCallback(
    (group: number) => {
      if (!isTeacher) return;
      updateTeacherState({ teacherGroup: group });
    },
    [isTeacher, updateTeacherState],
  );

  const joinVoice = useCallback(async () => {
    if (voiceJoinedRef.current) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    localStreamRef.current = stream;
    voiceJoinedRef.current = true;
    setVoiceJoined(true);
    setMicMuted(false);
    setVoiceIds((prev) => {
      const next = new Set(prev).add(clientId);
      voiceIdsRef.current = next;
      return next;
    });
    broadcastVoice(true);
  }, [clientId, broadcastVoice]);

  const leaveVoice = useCallback(() => {
    voiceJoinedRef.current = false;
    setVoiceJoined(false);
    pcsRef.current.forEach((_, id) => closePeer(id));
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    setVoiceIds((prev) => {
      const next = new Set(prev);
      next.delete(clientId);
      voiceIdsRef.current = next;
      return next;
    });
    broadcastVoice(false);
  }, [clientId, closePeer, broadcastVoice]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micMuted;
    stream.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMicMuted(next);
  }, [micMuted]);

  const muteAll = useCallback(() => {
    if (!isTeacher) return;
    channelRef.current?.send({
      type: "broadcast",
      event: "force-mute",
      payload: { target: "all" },
    });
    toast.success("Semua siswa dibisukan.");
  }, [isTeacher]);

  const muteParticipant = useCallback(
    (studentId: string) => {
      if (!isTeacher) return;
      channelRef.current?.send({
        type: "broadcast",
        event: "force-mute",
        payload: { target: studentId },
      });
      toast.success("Siswa dibisukan.");
    },
    [isTeacher],
  );

  const setDisguise = useCallback(
    (on: boolean, dName?: string) => {
      if (!isTeacher) return;
      disguiseRef.current = { on, name: dName ?? disguiseRef.current.name };
      setDisguised(on);
      if (on) {
        // Hilang dari layar siswa: berhenti menyiarkan kehadiran guru.
        channelRef.current?.untrack();
      } else {
        const meta: PresenceMeta = { id: clientId, name, role };
        presenceRef.current = meta;
        channelRef.current?.track(meta);
      }
    },
    [isTeacher, clientId, name, role],
  );

  const setVoiceBroadcast = useCallback(
    async (on: boolean) => {
      if (!isTeacher) return;
      if (on) {
        if (!voiceJoinedRef.current) {
          try {
            await joinVoice();
          } catch {
            toast.error("Tidak bisa mengakses mikrofon untuk siaran suara.");
            return;
          }
        }
        // Pastikan mic menyala saat siaran.
        const stream = localStreamRef.current;
        if (stream) stream.getAudioTracks().forEach((t) => (t.enabled = true));
        setMicMuted(false);
      }
      updateTeacherState({ voiceBroadcast: on });
      toast.success(
        on
          ? "Siaran suara ke semua kelompok aktif."
          : "Siaran suara dihentikan.",
      );
    },
    [isTeacher, joinVoice, updateTeacherState],
  );

  return {
    ready,
    roomNumber,
    clientId,
    participants,
    myGroup,
    messages,
    sendChat,
    announce,
    assign,
    autoDistribute,
    resetGroups,
    recallAll,
    visitGroup,
    muteAll,
    muteParticipant,
    voiceBroadcast: roomState.voiceBroadcast,
    setVoiceBroadcast,
    disguised,
    disguiseName,
    setDisguise,
    voiceJoined,
    micMuted,
    joinVoice,
    leaveVoice,
    toggleMute,
    speakingIds,
    remoteAudios,
  };
}
