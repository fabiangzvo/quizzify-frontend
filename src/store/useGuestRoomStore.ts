import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface GuestRoomRecord {
  participantName: string;
  attemptsUsed: number;
  bestScore?: number;
  lastAttemptAt?: string;
}

interface GuestRoomState {
  guestName: string;
  rooms: Record<string, GuestRoomRecord>;
  setGuestName: (name: string) => void;
  recordAttempt: (
    roomId: string,
    participantName: string,
    score?: number,
  ) => void;
}

export const useGuestRoomStore = create<GuestRoomState>()(
  persist(
    (set) => ({
      guestName: "",
      rooms: {},
      setGuestName: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set({ guestName: trimmed });
      },
      recordAttempt: (roomId, participantName, score) => {
        if (!roomId) return;
        set((state) => {
          const prev = state.rooms[roomId];
          const nextBest =
            score != null
              ? prev?.bestScore != null
                ? Math.max(prev.bestScore, score)
                : score
              : prev?.bestScore;
          const cleanName =
            participantName.trim() || prev?.participantName || "Invitado";

          return {
            guestName: cleanName,
            rooms: {
              ...state.rooms,
              [roomId]: {
                participantName: cleanName,
                attemptsUsed: (prev?.attemptsUsed ?? 0) + 1,
                bestScore: nextBest,
                lastAttemptAt: new Date().toISOString(),
              },
            },
          };
        });
      },
    }),
    {
      name: "quizzify-guest-storage",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
