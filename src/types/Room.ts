export interface RoomJoinResponse {
  _id: string;
  title: string;
  code: string;
  startDate: string;
  endDate: string;
  allowGuest: boolean;
  maxAttempts: number;
  test: string | { _id: string; title?: string };
}

export interface RoomTestSummary {
  _id: string;
  title?: string;
  description?: string;
  topics?: Array<string | { _id?: string; name?: string; title?: string }>;
  isPublished?: boolean;
}

export interface Room {
  _id: string;
  title?: string;
  code: string;
  owner?: string | { _id: string; fullName?: string };
  test: string | RoomTestSummary;
  startDate: string;
  endDate: string;
  isActive: boolean;
  maxAttempts?: number | null;
  allowGuest?: boolean;
  totalParticipants?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoomPayload {
  title?: string;
  test: string;
  startDate: string;
  endDate: string;
  isActive?: boolean;
  maxAttempts?: number | null;
  allowGuest?: boolean;
}

export interface PaginatedRoomsResponse {
  data: Room[];
  hasNextPage: boolean;
  hasPrevPage: boolean;
  limit: number;
  nextPage: number | null;
  page: number;
  pagingCounter: number;
  prevPage: number | null;
  total: number;
  totalPages: number;
}
