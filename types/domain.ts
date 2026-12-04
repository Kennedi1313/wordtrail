export type Word = {
  id?: string;
  term: string;
  normalized: string;
  definition?: string;
  definitionSource?: string;
  examples?: string[];
  usageLabels?: string[];
  etymology?: string;
  inflections?: string[];
  relatedWords?: string[];
  partOfSpeech?: string;
  phonetic?: string;
  audio?: string;
  lookups: number;
  firstSearchedAt?: string;
  lastSearchedAt?: string;
  createdAt?: string;
  lastReviewedAt?: string;
  lastCorrectAt?: string;
  dueAt?: string;
  intervalDays?: number;
  correctStreak?: number;
  lookupAggregateVersion?: 1;
};

export type ReadingSession = {
  id: string;
  bookId?: string;
  title?: string;
  pages: number;
  note?: string;
  notes?: string[];
  startedAt: string;
  endedAt?: string;
  seconds: number;
  lookups: ReadingLookup[];
  active?: boolean;
  pausedAt?: string;
  date?: string;
  durationSeconds?: number;
  minutes?: number;
  createdAt?: string;
  wordSnapshots?: Record<string, Word | null>;
  pendingWords?: Record<string, Word>;
};

export type Book = {
  id: string;
  title: string;
  author?: string;
  totalPages: number;
  currentPage: number;
  createdAt: string;
  updatedAt: string;
  language?: "en" | "pt";
};

export type ReadingLookup = {
  at: string;
  term: string;
  normalized: string;
  definition?: string;
  wasKnown?: boolean;
};

export type Review = {
  at: string;
  term: string;
  mode: string;
  correct: boolean;
};
export type ThemeMode = "system" | "light" | "dark";
export type UserSettings = { dailyGoal: number; theme: ThemeMode };
export type AppState = {
  words: Word[];
  books: Book[];
  readingSessions: ReadingSession[];
  activeReadingSession: ReadingSession | null;
};

export const DEFAULT_STATE: AppState = {
  words: [],
  books: [],
  readingSessions: [],
  activeReadingSession: null,
};
export const DEFAULT_SETTINGS: UserSettings = {
  dailyGoal: 30,
  theme: "system",
};
