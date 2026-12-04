import type { User } from "@supabase/supabase-js";

export function readAccountProfile(user: User | null) {
  const data = user?.user_metadata || {};
  const google =
    user?.identities?.find((identity) => identity.provider === "google")
      ?.identity_data || {};
  const text = (...values: unknown[]) =>
    values
      .find((v): v is string => typeof v === "string" && Boolean(v.trim()))
      ?.trim() || "";
  return {
    displayName: text(
      data.display_name,
      data.full_name,
      google.full_name,
      data.name,
      user?.email?.split("@")[0],
      "Leitor",
    ),
    photoUrl: text(
      google.picture,
      google.avatar_url,
      data.avatar_url,
      data.picture,
    ),
    pronouns: text(data.pronouns),
  };
}
export type AccountProfile = ReturnType<typeof readAccountProfile>;
export type PublicProfile = Pick<
  AccountProfile,
  "displayName" | "photoUrl" | "pronouns"
>;
