import { CompleteResume, Resume } from "@/types/Resume";

import api from "./quizzifyApi";

interface getResumeProps {
  userId: string;
}

export interface GetResumesParams {
  userId: string;
  page?: number;
  limit?: number;
  search?: string;
}

export interface PaginatedResumesResponse {
  data: Resume[];
  hasNextPage?: boolean;
  hasPrevPage?: boolean;
  limit: number;
  nextPage?: number | null;
  page: number;
  pagingCounter?: number;
  prevPage?: number | null;
  total: number;
  totalPages: number;
}

export async function postResume(
  resume: Resume,
): Promise<Array<CompleteResume>> {
  const response = await api.post<Array<CompleteResume>>("/resume", resume);

  return response.data;
}

export async function getResumeByUserId(
  props: getResumeProps,
): Promise<Array<Resume>> {
  const { userId } = props;

  const response = await api.get<Array<Resume> | PaginatedResumesResponse>(
    "/resume",
    {
      params: { userId },
    },
  );

  if (Array.isArray(response.data)) {
    return response.data;
  }
  return Array.isArray(response.data?.data) ? response.data.data : [];
}

export async function getPaginatedResumes(
  params: GetResumesParams,
): Promise<PaginatedResumesResponse> {
  const { userId, page = 1, limit = 10, search } = params;
  const trimmedSearch = search?.trim();

  const response = await api.get<Array<Resume> | PaginatedResumesResponse>(
    "/resume",
    {
      params: {
        userId,
        page,
        limit,
        ...(trimmedSearch ? { search: trimmedSearch } : {}),
      },
    },
  );

  if (Array.isArray(response.data)) {
    const query = trimmedSearch?.toLowerCase() ?? "";
    const filtered = query
      ? response.data.filter((r) => {
          const title =
            typeof r.test !== "string" ? (r.test?.title ?? "") : "Cuestionario";
          const desc =
            typeof r.test !== "string" ? (r.test?.description ?? "") : "";
          return (
            title.toLowerCase().includes(query) ||
            desc.toLowerCase().includes(query)
          );
        })
      : response.data;

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * limit;
    const sliced = filtered.slice(start, start + limit);

    return {
      data: sliced,
      total,
      totalPages,
      page: safePage,
      limit,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
      nextPage: safePage < totalPages ? safePage + 1 : null,
      prevPage: safePage > 1 ? safePage - 1 : null,
    };
  }

  return {
    data: response.data?.data ?? [],
    total: response.data?.total ?? 0,
    totalPages: response.data?.totalPages ?? 1,
    page: response.data?.page ?? page,
    limit: response.data?.limit ?? limit,
    hasNextPage: response.data?.hasNextPage,
    hasPrevPage: response.data?.hasPrevPage,
    nextPage: response.data?.nextPage,
    prevPage: response.data?.prevPage,
  };
}