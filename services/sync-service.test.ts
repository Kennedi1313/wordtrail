import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/types/domain";

const { from, rpc } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  supabase: { from, rpc },
}));

function query(result: { data: unknown; error: null }) {
  const builder: any = {
    select: () => builder,
    eq: () => builder,
    maybeSingle: async () => result,
    then: (resolve: (value: typeof result) => unknown, reject: (error: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return builder;
}

const legacyData = {
  state: {
    ...DEFAULT_STATE,
    words: [{ term: "enticed", normalized: "enticed", lookups: 3 }],
  },
  settings: { dailyGoal: 25, theme: "dark" as const },
};

describe("legacy account migration consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    from.mockImplementation((table: string) => {
      if (table === "wordtrail_sync_versions") {
        return query({ data: { version: 0 }, error: null });
      }
      if (table === "wordtrail_records") {
        return query({ data: [], error: null });
      }
      return query({ data: { data: legacyData }, error: null });
    });
    rpc.mockResolvedValue({ data: 1, error: null });
  });

  it("holds the old snapshot for an explicit choice instead of importing on load", async () => {
    const { loadCloudData } = await import("@/services/sync-service");
    const loaded = await loadCloudData("user-1");

    expect(loaded?.legacySnapshot?.state.words).toHaveLength(1);
    expect(loaded?.state.words).toEqual([]);
    expect(rpc).toHaveBeenCalledWith("read_wordtrail_library");
  });

  it("records a fresh empty state when the user declines the old snapshot", async () => {
    const { loadCloudData, resolveLegacySnapshot } = await import("@/services/sync-service");
    const loaded = await loadCloudData("user-1");
    const result = await resolveLegacySnapshot(
      loaded?.legacySnapshot || null,
      false,
    );

    expect(result.state.words).toEqual([]);
    expect(result.settings.theme).toBe("system");
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[1][1].changes).toEqual([
      expect.objectContaining({ kind: "settings", operation: "upsert" }),
    ]);
  });

  it("imports the snapshot only after an explicit import choice", async () => {
    const { loadCloudData, resolveLegacySnapshot } = await import("@/services/sync-service");
    const loaded = await loadCloudData("user-1");
    const result = await resolveLegacySnapshot(
      loaded?.legacySnapshot || null,
      true,
    );

    expect(result.state.words.map((word) => word.normalized)).toEqual(["enticed"]);
    expect(result.settings.dailyGoal).toBe(25);
    expect(rpc.mock.calls[1][1].changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "word", operation: "upsert" }),
      ]),
    );
  });
});
