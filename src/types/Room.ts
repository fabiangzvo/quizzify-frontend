export interface RoomJoinResponse {
  _id: string;
  title?: string;
  code: string;
  startDate: string;
  endDate: string;
  isActive?: boolean;
  allowGuest: boolean;
  maxAttempts?: number | null;
  totalParticipants?: number;
  attemptsUsed?: number;
  bestScore?: number;
  owner?: string | { _id?: string; fullName?: string };
  test:
    | string
    | {
        _id: string;
        title?: string;
        questions?: string[];
        total?: number;
        user?: { fullName?: string };
      };
}

export interface RoomTestSummary {
  _id: string;
  title?: string;
  description?: string;
  topics?: Array<string | { _id?: string; name?: string; title?: string }>;
  isPublished?: boolean;
}

export interface RoomParticipantAttempt {
  _id?: string;
  rating?: number;
  correctAnswers?: number;
  time?: number;
  presentedAt?: string;
  answers?: unknown[];
}

export interface RoomParticipant {
  _id?: string;
  name?: string;
  participantName?: string;
  user?: string | { _id?: string; fullName?: string } | null;
  isGuest?: boolean;
  attempts?: number | RoomParticipantAttempt[];
  score?: number;
  rating?: number;
  accuracy?: number;
  lastAttemptAt?: string;
  presentedAt?: string;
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
  totalAttempts?: number;
  avgAccuracy?: number;
  bestScore?: number;
  participants?: RoomParticipant[];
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
