// Typed frontend client for the AWA-35 Moment API.
//
// Endpoint contract (snake_case JSON on the wire, YYYY-MM-DD calendar days):
//
//   POST  /api/moments                          -> { id, invite_token, invite_url }
//   GET   /api/invite/:token                    -> { id, title, date_mode, date_start, date_end, dates }
//   PUT   /api/invite/:token/availability       -> { participant_id, moment_id }
//   GET   /api/invite/:token/intersection       -> { dates: IntersectionDate[] }
//
// The zod schemas for request bodies live in `src/lib/validators/moment.ts`
// and are shared with the server; here we mirror only the response shapes
// used by the frontend.

import axios, { AxiosError } from "axios";
import type {
  CreateDatesMomentInput,
  CreateMomentInput,
  SubmitAvailabilityInput,
} from "./validators/moment";
import type { IntersectionDate } from "./intersection";

const http = axios.create({
  baseURL: "/",
  headers: { "Content-Type": "application/json" },
});

type JsonClient = Pick<typeof http, "post" | "get" | "put">;

// Response DTOs ------------------------------------------------------------

export interface CreateMomentResponse {
  id: string;
  invite_token: string;
  invite_url: string;
}

export interface MomentByInvite {
  id: string;
  title: string;
  date_mode: "range" | "dates";
  date_start: string; // YYYY-MM-DD
  date_end: string; // YYYY-MM-DD
  // `null` for range (votable days are the inclusive span).
  // Sorted unique YYYY-MM-DD candidates for dates mode.
  dates: string[] | null;
}

export interface SubmitAvailabilityResponse {
  participant_id: string;
  moment_id: string;
}

export interface IntersectionResponse {
  dates: IntersectionDate[];
}

// Error extraction ---------------------------------------------------------

/** API error with the stable `error` code from the JSON envelope (e.g. 409). */
export class ApiError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

export function getApiErrorCode(err: unknown): string | undefined {
  if (err instanceof ApiError) return err.code;
  return undefined;
}

function extractError(err: unknown): Error {
  if (err instanceof AxiosError) {
    const data = err.response?.data as
      | { error?: string; message?: string; issues?: { message: string }[] }
      | undefined;
    // Prefer the human-readable Zod issue if the backend returned one.
    const issue = data?.issues?.[0]?.message;
    return new ApiError(
      issue ?? data?.message ?? data?.error ?? err.message,
      data?.error,
    );
  }
  if (err instanceof Error) return err;
  return new ApiError("Request failed");
}

// Client -------------------------------------------------------------------

function postMoment(
  client: JsonClient,
  input: CreateMomentInput | CreateDatesMomentInput,
): Promise<CreateMomentResponse> {
  return client
    .post<CreateMomentResponse>("/api/moments", input)
    .then(({ data }) => data)
    .catch((err: unknown) => {
      throw extractError(err);
    });
}

export function createApi(client: JsonClient) {
  return {
    async createMoment(input: CreateMomentInput): Promise<CreateMomentResponse> {
      return postMoment(client, input);
    },

    async createDatesMoment(input: CreateDatesMomentInput): Promise<CreateMomentResponse> {
      return postMoment(client, input);
    },

    async getMoment(token: string): Promise<MomentByInvite> {
      try {
        const { data } = await client.get<MomentByInvite>(
          `/api/invite/${encodeURIComponent(token)}`,
        );
        return data;
      } catch (err) {
        throw extractError(err);
      }
    },

    async submitAvailability(
      token: string,
      input: SubmitAvailabilityInput,
    ): Promise<SubmitAvailabilityResponse> {
      try {
        const { data } = await client.put<SubmitAvailabilityResponse>(
          `/api/invite/${encodeURIComponent(token)}/availability`,
          input,
        );
        return data;
      } catch (err) {
        throw extractError(err);
      }
    },

    async getIntersection(token: string): Promise<IntersectionResponse> {
      try {
        const { data } = await client.get<IntersectionResponse>(
          `/api/invite/${encodeURIComponent(token)}/intersection`,
        );
        return data;
      } catch (err) {
        throw extractError(err);
      }
    },
  };
}

export const api = createApi(http);

// React Query key factories keep cache invalidation consistent.
export const qk = {
  moment: (token: string) => ["moment", token] as const,
  intersection: (token: string) => ["moment", token, "intersection"] as const,
};
