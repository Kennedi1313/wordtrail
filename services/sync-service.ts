import { AppState, Review, DEFAULT_STATE, UserSettings } from "@/types/domain";
import { supabase } from "@/lib/supabase/client";
import { mergeWordRecords } from "@/services/word-record-merge";
import { buildStateChanges, recordIdentity } from "@/services/sync-records";

const LEGACY = "wordtrail_user_data";
export type LegacySnapshot = { state: AppState; settings: UserSettings };
export type LoadedCloudData = {
  state: AppState;
  settings: UserSettings;
  legacySnapshot?: LegacySnapshot;
};

export async function loadCloudData(userId: string): Promise<LoadedCloudData | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("read_wordtrail_library");
  if (error) throw error;
  if (!data?.hasRecords) {
    const version = await readSyncVersion(userId);
    // An incremented version proves the account has already moved to record-based storage.
    // The legacy snapshot may contain deleted data and must never be imported again.
    if (version > 0) {
      return { state: structuredClone(DEFAULT_STATE), settings: { dailyGoal: 30, theme: "system" as const } };
    }
    const legacy = await supabase.from(LEGACY).select("data").eq("user_id", userId).maybeSingle();
    if (legacy.error) throw legacy.error;
    const old = legacy.data?.data as { state?: AppState; settings?: UserSettings } | null;
    if (!old) {
      return { state: structuredClone(DEFAULT_STATE), settings: { dailyGoal: 30, theme: "system" as const } };
    }
    return {
      state: structuredClone(DEFAULT_STATE),
      settings: { dailyGoal: 30, theme: "system" },
      legacySnapshot: {
        state: normalizeLegacyState(old.state),
        settings: old.settings || { dailyGoal: 30, theme: "system" },
      },
    };
  }
  const { words, books, readingSessions, activeReadingSession, settings } = data;
  return {
    state: { words, books, readingSessions, activeReadingSession },
    settings: settings || { dailyGoal: 30, theme: "system" },
  };
}

function normalizeLegacyState(state?: AppState & { reviews?: Review[] }): AppState {
  const normalized = {
    ...structuredClone(DEFAULT_STATE),
    ...(state || {}),
    books: state?.books || [],
  };
  normalized.words = mergeWordRecords(
    (state?.words || []).map((word, index) => ({
      record_id: recordIdentity("word", word, index),
      data: word,
    })),
  );
  const wordsByTerm = new Map(normalized.words.map((word) => [word.normalized, word]));
  for (const review of state?.reviews || []) {
    const word = wordsByTerm.get(review.term.trim().toLowerCase());
    if (!word) continue;
    if (!word.lastReviewedAt || word.lastReviewedAt < review.at) word.lastReviewedAt = review.at;
    if (review.correct && (!word.lastCorrectAt || word.lastCorrectAt < review.at)) word.lastCorrectAt = review.at;
  }
  const { words, books, activeReadingSession, readingSessions } = normalized;
  return { words, books, activeReadingSession, readingSessions };
}

export async function resolveLegacySnapshot(
  snapshot: LegacySnapshot | null,
  importSnapshot: boolean,
) {
  const state = importSnapshot && snapshot ? snapshot.state : structuredClone(DEFAULT_STATE);
  const settings = importSnapshot && snapshot
    ? snapshot.settings
    : { dailyGoal: 30, theme: "system" as const };
  await seedCloudData(state, settings);
  return { state, settings };
}

async function readSyncVersion(userId: string) {
  if (!supabase) throw new Error("O servidor não está disponível.");
  const { data, error } = await supabase.from("wordtrail_sync_versions").select("version").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return Number(data?.version || 0);
}

async function seedCloudData(state: AppState, settings: UserSettings) {
  if (!supabase) throw new Error("O servidor não está disponível.");
  const words = new Map<string, AppState["words"][number]>();
  for (const word of state.words) {
    const key = recordIdentity("word", word, 0);
    const previous = words.get(key);
    words.set(key, previous
      ? { ...previous, ...word, definition: word.definition || previous.definition, lookups: (previous.lookups || 0) + (word.lookups || 0), lookupAggregateVersion: 1 }
      : { ...word, lookupAggregateVersion: 1 });
  }
  const changes = [
    ...state.books.map((data, index) => ({ operation: "upsert", kind: "book", record_id: recordIdentity("book", data, index), data })),
    ...state.readingSessions.map((data, index) => ({ operation: "upsert", kind: "session", record_id: recordIdentity("session", data, index), data })),
    ...[...words].map(([record_id, data]) => ({ operation: "upsert", kind: "word", record_id, data })),
    ...(state.activeReadingSession ? [{ operation: "upsert", kind: "active_session", record_id: "active", data: state.activeReadingSession }] : []),
    { operation: "upsert", kind: "settings", record_id: "settings", data: settings },
  ];
  const { error } = await supabase.rpc("apply_wordtrail_record_changes", { changes });
  if (error) throw error;
}

export async function persistStateDiff(previous: AppState, next: AppState, previousSettings: UserSettings, nextSettings: UserSettings) {
  if (!supabase) throw new Error("O servidor não está disponível.");
  const changes = buildStateChanges(previous, next, previousSettings, nextSettings);
  if (!changes.length) return;
  const { error } = await supabase.rpc("apply_wordtrail_record_changes", { changes });
  if (error) throw error;
}
