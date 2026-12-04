"use client";

import { useEffect, useRef, useState } from "react";
import { DictionarySearch } from "@/components/shared/dictionary-search";
import {
  DictionaryFeedback,
  DictionaryResult,
} from "@/components/shared/dictionary-result";
import {
  lookupWord,
  dictionaryNotice,
  type DictionaryNotice,
} from "@/services/dictionary-service";
import type { Word } from "@/types/domain";
import { useWordtrail } from "@/hooks/use-wordtrail";

export function QuickLookup() {
  const { addWord } = useWordtrail();
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  return (
    <div className="home-lookup">
      <DictionarySearch
        value={term}
        onChange={setTerm}
        placeholder="Pesquisar palavra em inglês"
        onSearch={(word) => {
          setTerm(word);
          setQuery(word);
        }}
      />
      {query && (
        <LookupDialog
          key={query}
          term={query}
          onClose={() => setQuery("")}
          addWord={addWord}
        />
      )}
    </div>
  );
}

function LookupDialog({
  term,
  onClose,
  addWord,
}: {
  term: string;
  onClose: () => void;
  addWord: (word: Word) => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [word, setWord] = useState<Partial<Word> | null>(null);
  const [notice, setNotice] = useState<DictionaryNotice | null>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    let open = true;
    lookupWord(term)
      .then(async (data) => {
        if (!open) return;
        const normalized = term.trim().toLowerCase();
        const savedWord = {
          ...data,
          term: data.term || term.trim(),
          normalized: data.normalized || normalized,
          lookups: 1,
          firstSearchedAt: new Date().toISOString(),
          lastSearchedAt: new Date().toISOString(),
        } as Word;
        await addWord(savedWord);
        if (open) setWord(savedWord);
      })
      .catch((error) => {
        if (open) setNotice(dictionaryNotice(term, error));
      });
    return () => {
      open = false;
      dialog.close();
    };
  }, [term, addWord]);
  return (
    <dialog
      ref={ref}
      className="form-dialog lookup-dialog"
      aria-label={`Consulta de ${term}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="modal">
        <div className="modal-header">
          <span className="eyebrow">Dicionário</span>
          <button
            className="modal-close"
            type="button"
            onClick={onClose}
            aria-label="Fechar"
          >
            ×
          </button>
        </div>
        {word ? (
          <DictionaryResult result={word} />
        ) : notice ? (
          <DictionaryFeedback lookupNotice={notice} />
        ) : (
          <p role="status">Consultando {term}…</p>
        )}
      </section>
    </dialog>
  );
}
