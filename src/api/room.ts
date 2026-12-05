import { AxiosResponse } from "axios";

import {
  PaginatedRoomsResponse,
  Room,
  RoomJoinResponse,
  RoomPayload,
} from "@/types/Room";

import api from "./quizzifyApi";

export interface GetRoomsParams {
  isActive?: boolean;
  page?: number;
  limit?: number;
  search?: string;
}

export async function getRooms(
  params: GetRoomsParams = {},
): Promise<PaginatedRoomsResponse> {
  const { isActive, page = 1, limit = 10, search } = params;
  const trimmedSearch = search?.trim();
  const response = await api.get<PaginatedRoomsResponse>("/room", {
    params: {
      page,
      limit,
      ...(isActive !== undefined ? { isActive } : {}),
      ...(trimmedSearch ? { search: trimmedSearch } : {}),
    },
  });
  return response.data;
}

export async function getRoomById(roomId: string): Promise<Room> {
  const response = await api.get<
    | Room
    | {
        room?: Room;
        data?: Room;
        participants?: Room["participants"];
        totalParticipants?: number;
        totalAttempts?: number;
        avgAccuracy?: number;
        bestScore?: number;
      }
  >(`/room/${roomId}/results`);
  const payload = response.data;
  if (payload && typeof payload === "object" && !("_id" in payload)) {
    const inner = payload.room ?? payload.data;
    if (inner) {
      return {
        ...inner,
        participants: payload.participants ?? inner.participants,
        totalParticipants: payload.totalParticipants ?? inner.totalParticipants,
        totalAttempts: payload.totalAttempts ?? inner.totalAttempts,
        avgAccuracy: payload.avgAccuracy ?? inner.avgAccuracy,
        bestScore: payload.bestScore ?? inner.bestScore,
      };
    }
  }
  return payload as Room;
}

export async function createRoom(
  payload: RoomPayload,
): Promise<AxiosResponse<Room>> {
  return api.post<Room>("/room", payload);
}

export async function updateRoom(
  roomId: string,
  payload: Partial<RoomPayload>,
): Promise<AxiosResponse<Room>> {
  return api.patch<Room>(`/room/${roomId}`, payload);
}

export async function deleteRoom(roomId: string): Promise<AxiosResponse<void>> {
  return api.delete<void>(`/room/${roomId}`);
}

export async function joinRoomByCode(
  code: string,
): Promise<AxiosResponse<RoomJoinResponse>> {
  return api.get<RoomJoinResponse>(`/room/join/${encodeURIComponent(code)}`);
}
