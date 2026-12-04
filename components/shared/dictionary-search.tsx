"use client";
import { useId, useRef, useState } from "react";
import { suggestWords } from "@/services/dictionary-service";
import { SearchField } from "./search-field";

export function DictionarySearch({
  value,
  onChange,
  onSearch,
  busy = false,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  onSearch: (term: string) => void;
  busy?: boolean;
  placeholder: string;
}) {
  const [options, setOptions] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const version = useRef(0);
  const id = useId();
  function dismiss() {
    version.current++;
    setOptions([]);
    setActive(-1);
  }
  async function edit(text: string) {
    onChange(text);
    dismiss();
    if (text.trim().length < 2 || /\s/.test(text)) return;
    const current = version.current;
    const matches = await suggestWords(text).catch(() => []);
    if (current === version.current) setOptions(matches);
  }
  function submit(term: string) {
    dismiss();
    if (!busy && term.trim()) onSearch(term.trim());
  }
  return (
    <div
      className="search-autocomplete"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) dismiss();
      }}
    >
      <SearchField
        value={value}
        busy={busy}
        placeholder={placeholder}
        aria-label="Palavra em inglês"
        required
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-controls={id}
        aria-expanded={options.length > 0}
        aria-activedescendant={active >= 0 ? id + "-" + active : undefined}
        onChange={(e) => void edit(e.target.value)}
        onSubmit={(e) => {
          e.preventDefault();
          submit(options[active] ?? value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") dismiss();
          if (!options.length || !["ArrowDown", "ArrowUp"].includes(e.key))
            return;
          e.preventDefault();
          setActive((i) =>
            e.key === "ArrowDown"
              ? (i + 1) % options.length
              : i <= 0
                ? options.length - 1
                : i - 1,
          );
        }}
      />
      {options.length > 0 && (
        <div className="suggestion-list" role="listbox" id={id}>
          {options.map((word, i) => (
            <button
              key={word}
              id={id + "-" + i}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={i === active}
              className="suggestion-option"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => submit(word)}
            >
              {word}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
