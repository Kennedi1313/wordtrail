import { Search } from "lucide-react";
import type { ComponentProps, FormEventHandler } from "react";

type Props = Omit<ComponentProps<"input">, "onSubmit"> & {
  onSubmit: FormEventHandler<HTMLFormElement>;
  busy?: boolean;
  submitLabel?: string;
};

export function SearchField({
  onSubmit,
  busy,
  submitLabel = "Pesquisar palavra",
  ...input
}: Props) {
  return (
    <form
      className="search-box"
      role="search"
      aria-label={submitLabel}
      onSubmit={onSubmit}
    >
      <input {...input} disabled={busy || input.disabled} />
      <button
        className="button search-submit"
        type="submit"
        disabled={busy}
        aria-label={submitLabel}
      >
        {busy ? (
          <span className="button-spinner" aria-hidden="true" />
        ) : (
          <Search aria-hidden="true" />
        )}
      </button>
    </form>
  );
}
