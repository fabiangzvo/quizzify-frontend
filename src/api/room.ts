import { AxiosResponse } from "axios";

import { Room, RoomJoinResponse, RoomPayload } from "@/types/Room";

import api from "./quizzifyApi";

export async function getRooms(isActive?: boolean): Promise<Room[]> {
  const response = await api.get<Room[]>("/room", {
    params: isActive !== undefined ? { isActive } : undefined,
  });
  return Array.isArray(response.data) ? response.data : [];
}

export async function createRoom(
  payload: RoomPayload,
): Promise<AxiosResponse<Room>> {
  return api.post<Room>("/room", payload);
}

export async function updateRoom(
  roomId: string,
  payload: RoomPayload,
): Promise<AxiosResponse<Room>> {
  return api.patch<Room>(`/room/${roomId}`, payload);
}

export async function deleteRoom(
  roomId: string,
): Promise<AxiosResponse<void>> {
  return api.delete<void>(`/room/${roomId}`);
}

export async function joinRoomByCode(
  code: string,
): Promise<AxiosResponse<RoomJoinResponse>> {
  return api.get<RoomJoinResponse>(`/room/join/${encodeURIComponent(code)}`);
}
