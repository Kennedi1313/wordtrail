"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
  SetStateAction,
} from "react";
import {
  AppState,
  DEFAULT_SETTINGS,
  DEFAULT_STATE,
  UserSettings,
  Word,
} from "@/types/domain";
import { isReadyForReview } from "@/services/practice-service";
import { supabase } from "@/lib/supabase/client";
import {
  LegacySnapshot,
  loadCloudData,
  persistStateDiff,
  resolveLegacySnapshot,
} from "@/services/sync-service";
import {
  buildClubReadingProfile,
  syncClubReadingProfile,
} from "@/services/club-service";

import type { User } from "@supabase/supabase-js";
import { readAccountProfile, type AccountProfile } from "@/lib/account-profile";

type WordtrailContextValue = ReturnType<typeof createWordtrailState>;
const WordtrailContext = createContext<WordtrailContextValue | null>(null);

function syncFailureMessage(error: unknown) {
  return error instanceof Error ? error.message : "Não foi possível salvar no servidor.";
}

function createWordtrailState() {
  const [state, setState] = useState<AppState>(DEFAULT_STATE);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const userId = user?.id || null;
  const profile = useMemo(() => readAccountProfile(user), [user]);
  const [cloudReady, setCloudReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncPending, setSyncPending] = useState(false);
  const [legacySnapshot, setLegacySnapshot] = useState<LegacySnapshot | null>(null);
  const syncedProfileRef = useRef("");
  const stateRef = useRef(state);
  const settingsRef = useRef(settings);
  const mutationQueueRef = useRef(Promise.resolve());

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    const applyTheme = () => {
      const isDark =
        settings.theme === "dark" ||
        (settings.theme === "system" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches);
      root.dataset.theme = isDark ? "dark" : "light";
    };
    applyTheme();
    if (settings.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [settings.theme, ready]);
  useEffect(() => {
    if (!supabase) {
      setSyncError("O servidor não está configurado. Entre novamente quando ele estiver disponível.");
      setAuthReady(true);
      return;
    }
    let cancelled = false;
    async function loadServerState() {
      const { data, error } = await supabase!.auth.getSession();
      if (error) throw error;
      const user = data.session?.user;
      const id = user?.id || null;
      setUser(user || null);
      setAuthReady(true);
      if (!id) {
        setLegacySnapshot(null);
        const empty = structuredClone(DEFAULT_STATE);
        stateRef.current = empty;
        settingsRef.current = DEFAULT_SETTINGS;
        setState(empty);
        setSettings(DEFAULT_SETTINGS);
        setReady(false);
        setCloudReady(false);
        return;
      }
      const cloud = await loadCloudData(id);
      if (!cloud) throw new Error("O servidor não está disponível.");
      if (cancelled) return;
      const nextState = { ...cloud.state, books: cloud.state.books || [] };
      setLegacySnapshot(cloud.legacySnapshot || null);
      if (cloud.legacySnapshot) {
        stateRef.current = nextState;
        settingsRef.current = cloud.settings;
        setState(nextState);
        setSettings(cloud.settings);
        setCloudReady(false);
        setReady(false);
        setSyncError(null);
        return;
      }
      stateRef.current = nextState;
      settingsRef.current = cloud.settings;
      setState(nextState);
      setSettings(cloud.settings);
      setCloudReady(true);
      setReady(true);
      setSyncError(null);
    }
    void loadServerState().catch((error) => {
      if (!cancelled) {
        setAuthReady(true);
        setCloudReady(false);
        setReady(false);
        setSyncError(error instanceof Error ? error.message : "Não foi possível carregar seus dados do servidor.");
      }
    });
    const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
      setUser(session?.user || null);
      if (event === "USER_UPDATED") return;
      setLegacySnapshot(null);
      setCloudReady(false);
      setReady(false);
      setAuthReady(true);
      if (!session) {
        setSyncError(null);
        setCloudReady(false);
        setReady(false);
        const empty = structuredClone(DEFAULT_STATE);
        stateRef.current = empty;
        settingsRef.current = DEFAULT_SETTINGS;
        setState(empty);
        setSettings(DEFAULT_SETTINGS);
        syncedProfileRef.current = "";
        return;
      }
      try {
        const cloud = await loadCloudData(session.user.id);
        if (!cloud || cancelled) return;
        const nextState = { ...cloud.state, books: cloud.state.books || [] };
        setLegacySnapshot(cloud.legacySnapshot || null);
        if (cloud.legacySnapshot) {
          stateRef.current = nextState;
          settingsRef.current = cloud.settings;
          setState(nextState);
          setSettings(cloud.settings);
          setCloudReady(false);
          setReady(false);
          setSyncError(null);
          return;
        }
        stateRef.current = nextState;
        settingsRef.current = cloud.settings;
        setState(nextState);
        setSettings(cloud.settings);
        setCloudReady(true);
        setReady(true);
        setSyncError(null);
      } catch (error) {
        setAuthReady(true);
        setCloudReady(false);
        setReady(false);
        setSyncError(error instanceof Error ? error.message : "Não foi possível carregar seus dados do servidor.");
      }
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!userId || !cloudReady) return;
    const readingProfile = buildClubReadingProfile(state, settings, profile);
    const syncKey = `${userId}:${JSON.stringify(readingProfile)}`;
    if (syncedProfileRef.current === syncKey) return;
    syncedProfileRef.current = syncKey;
    void syncClubReadingProfile(userId, readingProfile).catch(() => {
      if (syncedProfileRef.current === syncKey) syncedProfileRef.current = "";
      setSyncError("Não foi possível sincronizar seu perfil de leitura com os clubes.");
    });
  }, [
    cloudReady,
    profile,
    settings.dailyGoal,
    state.books,
    state.readingSessions,
    userId,
  ]);
  const updateState = useCallback(
    (action: SetStateAction<AppState>) => {
      if (!userId || !cloudReady || !ready) {
        const error = new Error("Aguarde a conexão com o servidor para continuar.");
        setSyncError(error.message);
        return Promise.reject(error);
      }
      const task = async () => {
        const current = stateRef.current;
        const next = typeof action === "function" ? action(current) : action;
        try {
        setSyncPending(true);
          await persistStateDiff(current, next, settingsRef.current, settingsRef.current);
          stateRef.current = next;
          setState(next);
          setSyncError(null);
        } catch (error) {
          setSyncError(syncFailureMessage(error));
          throw error;
        } finally {
          setSyncPending(false);
        }
      };
      const queued = mutationQueueRef.current.then(task, task);
      mutationQueueRef.current = queued.catch(() => undefined);
      return queued;
    },
    [cloudReady, ready, userId],
  );
  const updateSettings = useCallback(
    (action: SetStateAction<UserSettings>) => {
      if (!userId || !cloudReady || !ready) {
        const error = new Error("Aguarde a conexão com o servidor para continuar.");
        setSyncError(error.message);
        return Promise.reject(error);
      }
      const task = async () => {
        const current = settingsRef.current;
        const next = typeof action === "function" ? action(current) : action;
        try {
          setSyncPending(true);
          await persistStateDiff(stateRef.current, stateRef.current, current, next);
          settingsRef.current = next;
          setSettings(next);
          setSyncError(null);
        } catch (error) {
          setSyncError(syncFailureMessage(error));
          throw error;
        } finally {
          setSyncPending(false);
        }
      };
      const queued = mutationQueueRef.current.then(task, task);
      mutationQueueRef.current = queued.catch(() => undefined);
      return queued;
    },
    [cloudReady, state, userId],
  );

  const resolveLegacy = useCallback(
    (importSnapshot: boolean) => {
      if (!userId || !legacySnapshot) {
        return Promise.reject(new Error("Não há backup legado para decidir."));
      }
      const task = async () => {
        try {
          setSyncPending(true);
          const resolved = await resolveLegacySnapshot(
            legacySnapshot,
            importSnapshot,
          );
          stateRef.current = resolved.state;
          settingsRef.current = resolved.settings;
          setState(resolved.state);
          setSettings(resolved.settings);
          setLegacySnapshot(null);
          setCloudReady(true);
          setReady(true);
          setSyncError(null);
        } catch (error) {
          setSyncError(syncFailureMessage(error));
          throw error;
        } finally {
          setSyncPending(false);
        }
      };
      const queued = mutationQueueRef.current.then(task, task);
      mutationQueueRef.current = queued.catch(() => undefined);
      return queued;
    },
    [legacySnapshot, userId],
  );

  const addWord = useCallback(
    (word: Word) => {
      return updateState((current) => {
        const normalized = word.normalized.trim().toLowerCase();
        const term = word.term.trim().toLowerCase();
        let updated = false;
        const words = current.words.reduce<Word[]>((result, item) => {
          const sameWord =
            item.normalized.trim().toLowerCase() === normalized ||
            item.term.trim().toLowerCase() === term;
          if (!sameWord) {
            result.push(item);
            return result;
          }
          if (!updated) {
            result.push({ ...item, ...word, normalized });
            updated = true;
          }
          return result;
        }, []);
        return updated
          ? { ...current, words }
          : { ...current, words: [{ ...word, normalized }, ...words] };
      });
    },
    [updateState],
  );
  const removeWord = useCallback(
    (normalized: string) =>
      updateState((current) => ({
        ...current,
        words: current.words.filter((word) => word.normalized !== normalized),
      })),
    [updateState],
  );
  const [reviewClock, setReviewClock] = useState(0);
  const { dueWords, nextReviewAt } = useMemo(() => {
    const now = Math.max(Date.now(), reviewClock);
    const dueWords = state.words.filter((word) => isReadyForReview(word, now));
    let nextReviewAt: number | undefined;
    for (const word of state.words) {
      const due = Date.parse(word.dueAt || "");
      if (word.definition?.trim() && due > now && (nextReviewAt === undefined || due < nextReviewAt)) {
        nextReviewAt = due;
      }
    }
    return { dueWords, nextReviewAt };
  }, [state.words, reviewClock]);
  useEffect(() => {
    if (nextReviewAt === undefined) return;
    const refresh = () => setReviewClock(Date.now());
    const timer = window.setTimeout(refresh, Math.min(2147483647, Math.max(0, nextReviewAt - Date.now())));
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [nextReviewAt, reviewClock]);
  return {
    state,
    setState: updateState,
    settings,
    setSettings: updateSettings,
    ready,
    authReady,
    user,
    updateProfile: async (changes: Pick<AccountProfile, "displayName" | "pronouns">) => {
      if (!supabase || !user) throw new Error("Entre para editar seu perfil.");
      const {error} = await supabase.auth.updateUser({data: {
        display_name: changes.displayName.trim(), pronouns: changes.pronouns.trim(),
      }});
      if (error) throw error;
    },
    configured: Boolean(supabase),
    signIn: async () => {
      if (!supabase) return;
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
    },
    signOut: async () => {
      if (!supabase) return;
      const {error} = await supabase.auth.signOut();
      if (error) throw error;
    },
    cloudReady,
    syncError,
    syncPending,
    legacyDecisionRequired: Boolean(legacySnapshot),
    resolveLegacy,
    addWord,
    removeWord,
    dueWords,
    nextReviewAt,
    userId,
    profile,
  };
}

export function WordtrailProvider({ children }: { children: ReactNode }) {
  return (
    <WordtrailContext.Provider value={createWordtrailState()}>
      {children}
    </WordtrailContext.Provider>
  );
}
export function useWordtrail() {
  const context = useContext(WordtrailContext);
  if (!context)
    throw new Error("useWordtrail must be used inside WordtrailProvider");
  return context;
}
