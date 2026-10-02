"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { addDaysIso, todayIso, type IsoDate } from "@/lib/calendar";
import type { CreateDateMode } from "@/lib/dateMode";
import type { CreateMomentResponse } from "@/lib/api";

export type CopyState = "idle" | "copied" | "error";

export type CreatedMoment = CreateMomentResponse & {
  title: string;
  date_mode: CreateDateMode;
  date_start: string;
  date_end: string;
  dates: string[] | null;
};

interface CreateDraft {
  title: string;
  dateMode: CreateDateMode;
  dateStart: IsoDate;
  dateEnd: IsoDate;
  specificDates: IsoDate[];
  showRangeFromDatesHint: boolean;
  showDatesFromRangeHint: boolean;
  created: CreatedMoment | null;
  copyState: CopyState;
  setTitle: (value: string) => void;
  setDateMode: (value: CreateDateMode) => void;
  setDateStart: (value: IsoDate) => void;
  setDateEnd: (value: IsoDate) => void;
  setSpecificDates: (value: IsoDate[]) => void;
  setShowRangeFromDatesHint: (value: boolean) => void;
  setShowDatesFromRangeHint: (value: boolean) => void;
  setCreated: (value: CreatedMoment | null) => void;
  setCopyState: (value: CopyState) => void;
  resetCreated: () => void;
}

const CreateDraftContext = createContext<CreateDraft | null>(null);

export function CreateDraftProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState("");
  const [dateMode, setDateMode] = useState<CreateDateMode>("range");
  const [dateStart, setDateStart] = useState(() => todayIso());
  const [dateEnd, setDateEnd] = useState(() => addDaysIso(todayIso(), 13));
  const [specificDates, setSpecificDates] = useState<IsoDate[]>([]);
  const [showRangeFromDatesHint, setShowRangeFromDatesHint] = useState(false);
  const [showDatesFromRangeHint, setShowDatesFromRangeHint] = useState(false);
  const [created, setCreated] = useState<CreatedMoment | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");

  const resetCreated = useCallback(() => {
    setCreated(null);
    setTitle("");
    setCopyState("idle");
  }, []);

  const value = useMemo(
    () => ({
      title,
      dateMode,
      dateStart,
      dateEnd,
      specificDates,
      showRangeFromDatesHint,
      showDatesFromRangeHint,
      created,
      copyState,
      setTitle,
      setDateMode,
      setDateStart,
      setDateEnd,
      setSpecificDates,
      setShowRangeFromDatesHint,
      setShowDatesFromRangeHint,
      setCreated,
      setCopyState,
      resetCreated,
    }),
    [
      title,
      dateMode,
      dateStart,
      dateEnd,
      specificDates,
      showRangeFromDatesHint,
      showDatesFromRangeHint,
      created,
      copyState,
      resetCreated,
    ],
  );

  return (
    <CreateDraftContext.Provider value={value}>
      {children}
    </CreateDraftContext.Provider>
  );
}

export function useCreateDraft() {
  const ctx = useContext(CreateDraftContext);
  if (!ctx) {
    throw new Error("useCreateDraft must be used within CreateDraftProvider");
  }
  return ctx;
}

export interface VoteDraft {
  name: string;
  dates: IsoDate[];
  editing: boolean;
}

interface VoteDrafts {
  get: (token: string) => VoteDraft | undefined;
  setName: (token: string, name: string) => void;
  setDates: (token: string, dates: IsoDate[]) => void;
  setEditing: (token: string, editing: boolean) => void;
  seedIfAbsent: (token: string, draft: VoteDraft) => void;
  patch: (token: string, patch: Partial<VoteDraft>) => void;
}

const VoteDraftContext = createContext<VoteDrafts | null>(null);

const emptyDraft: VoteDraft = { name: "", dates: [], editing: false };

export function VoteDraftProvider({ children }: { children: ReactNode }) {
  const [byToken, setByToken] = useState<Record<string, VoteDraft>>({});

  const get = useCallback(
    (token: string) => byToken[token],
    [byToken],
  );

  const patch = useCallback((token: string, next: Partial<VoteDraft>) => {
    setByToken((prev) => {
      const current = prev[token] ?? emptyDraft;
      return { ...prev, [token]: { ...current, ...next } };
    });
  }, []);

  const seedIfAbsent = useCallback((token: string, draft: VoteDraft) => {
    setByToken((prev) => {
      if (prev[token]) return prev;
      return { ...prev, [token]: draft };
    });
  }, []);

  const setName = useCallback(
    (token: string, name: string) => patch(token, { name }),
    [patch],
  );
  const setDates = useCallback(
    (token: string, dates: IsoDate[]) => patch(token, { dates }),
    [patch],
  );
  const setEditing = useCallback(
    (token: string, editing: boolean) => patch(token, { editing }),
    [patch],
  );

  const value = useMemo(
    () => ({ get, setName, setDates, setEditing, seedIfAbsent, patch }),
    [get, setName, setDates, setEditing, seedIfAbsent, patch],
  );

  return (
    <VoteDraftContext.Provider value={value}>{children}</VoteDraftContext.Provider>
  );
}

export function useVoteDrafts() {
  const ctx = useContext(VoteDraftContext);
  if (!ctx) {
    throw new Error("useVoteDrafts must be used within VoteDraftProvider");
  }
  return ctx;
}
