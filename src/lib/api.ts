// Typed frontend API client for the Moment MVP.
//
// Talks to the AWA-35 endpoints by default. Set
// `NEXT_PUBLIC_MOMENT_MOCK=1` to route calls through the in-browser mock
// store instead (useful for a smoke test without a database).

import axios, { AxiosError } from "axios";
import {
  intersectionSchema,
  momentSchema,
  participantSchema,
  type CreateMomentInput,
  type Intersection,
  type Moment,
  type Participant,
  type SubmitAvailabilityInput,
} from "./schemas";
import { mockApi } from "./mockStore";

export const USE_MOCK = process.env.NEXT_PUBLIC_MOMENT_MOCK === "1";

const http = axios.create({
  baseURL: "/",
  headers: { "Content-Type": "application/json" },
});

function extractError(err: unknown): Error {
  if (err instanceof AxiosError) {
    const data = err.response?.data as { error?: string } | undefined;
    return new Error(data?.error ?? err.message);
  }
  if (err instanceof Error) return err;
  return new Error("Request failed");
}

export const api = {
  async createMoment(input: CreateMomentInput): Promise<Moment> {
    if (USE_MOCK) return mockApi.createMoment(input);
    try {
      const { data } = await http.post("/api/moments", input);
      return momentSchema.parse(data);
    } catch (err) {
      throw extractError(err);
    }
  },

  async getMoment(token: string): Promise<Moment> {
    if (USE_MOCK) return mockApi.getMoment(token);
    try {
      const { data } = await http.get(`/api/moments/${encodeURIComponent(token)}`);
      return momentSchema.parse(data);
    } catch (err) {
      throw extractError(err);
    }
  },

  async getParticipant(token: string, participantId: string): Promise<Participant> {
    if (USE_MOCK) return mockApi.getParticipant(token, participantId);
    try {
      const { data } = await http.get(
        `/api/moments/${encodeURIComponent(token)}/participants/${encodeURIComponent(participantId)}`,
      );
      return participantSchema.parse(data);
    } catch (err) {
      throw extractError(err);
    }
  },

  async submitAvailability(
    token: string,
    input: SubmitAvailabilityInput,
  ): Promise<Participant> {
    if (USE_MOCK) return mockApi.submitAvailability(token, input);
    try {
      const { data } = await http.post(
        `/api/moments/${encodeURIComponent(token)}/participants`,
        input,
      );
      return participantSchema.parse(data);
    } catch (err) {
      throw extractError(err);
    }
  },

  async getIntersection(token: string): Promise<Intersection> {
    if (USE_MOCK) return mockApi.getIntersection(token);
    try {
      const { data } = await http.get(
        `/api/moments/${encodeURIComponent(token)}/intersection`,
      );
      return intersectionSchema.parse(data);
    } catch (err) {
      throw extractError(err);
    }
  },
};

// React Query key factories keep cache invalidation consistent.
export const qk = {
  moment: (token: string) => ["moment", token] as const,
  participant: (token: string, participantId: string) =>
    ["moment", token, "participant", participantId] as const,
  intersection: (token: string) => ["moment", token, "intersection"] as const,
};
