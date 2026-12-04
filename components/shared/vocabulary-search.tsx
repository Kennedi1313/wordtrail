"use client";
import { SearchField } from "@/components/shared/search-field";

import { FormEvent, useMemo, useState } from "react";

import { Word } from "@/types/domain";

export function VocabularySearch({
  words,
  onSearch,
}: {
  words: Word[];
  onSearch: (value: string) => void;
}) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const suggestions = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (query.length < 2) return [];
    const seen = new Set<string>();
    return words.filter((word) => {
      const normalized = word.normalized.trim().toLowerCase() || word.term.trim().toLowerCase();
      const matches = word.term.toLowerCase().includes(query);
      if (!matches || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    }).slice(0, 6);
  }, [value, words]);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSearch(value.trim());
    setOpen(false);
  }

  function choose(term: string) {
    setValue(term);
    onSearch(term);
    setOpen(false);
  }

  return (
    <div className="search-autocomplete vocabulary-search">
      <SearchField onSubmit={submit} submitLabel="Pesquisar no vocabulário"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Pesquisar no seu vocabulário..."
          aria-label="Pesquisar no vocabulário"
         />
      {open && suggestions.length > 0 && (
        <div className="suggestion-list" role="listbox">
          {suggestions.map((word) => (
            <button
              type="button"
              className="suggestion-option"
              key={word.normalized.trim().toLowerCase() || word.term.trim().toLowerCase()}
              onClick={() => choose(word.term)}
            >
              <strong>{word.term}</strong>
              {word.definition && <small>{word.definition}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
