"use client";
import { EmptyPrompt } from "@/components/shared/empty-prompt";
import { FormField, FormModal } from "@/components/shared/form-modal";
import { type FormEvent, useState } from "react";

export function NoteBoard({
  notes,
  onAdd,
}: {
  notes: string[];
  onAdd?: (text: string) => Promise<void>;
}) {
  return (
    <>
      {onAdd && <NoteComposer onAdd={onAdd} />}
      {notes.length ? (
        <ul className="note-board">
          {notes.map((text, index) => (
            <li key={index}>{text}</li>
          ))}
        </ul>
      ) : (
        !onAdd && (
          <EmptyPrompt>
            As anotações feitas durante a leitura aparecem aqui.
          </EmptyPrompt>
        )
      )}
    </>
  );
}

export function NoteComposer({
  onClose,
  onAdd,
}: {
  onClose?: () => void;
  onAdd: (text: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      await onAdd(draft.trim());
      setDraft("");
    } catch {
      setError("Não foi possível salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }
  const field = (
    <textarea
      className="field"
      autoFocus={Boolean(onClose)}
      aria-label="Nova anotação"
      placeholder="O que chamou sua atenção?"
      value={draft}
      disabled={saving}
      onChange={(event) => setDraft(event.target.value)}
    />
  );
  const submitLabel = saving ? "Salvando…" : "Adicionar nota";
  const disabled = saving || !draft.trim();
  const feedback = error && <p role="alert">{error}</p>;
  if (onClose)
    return (
      <FormModal
        context="SESSÃO DE LEITURA"
        title="Nova anotação"
        onClose={onClose}
        onSubmit={submit}
        disabled={disabled}
        submitLabel={submitLabel}
      >
        <FormField label="Anotação">{field}</FormField>
        {feedback}
      </FormModal>
    );
  return (
    <form className="note-composer" onSubmit={submit}>
      {field}
      <button className="button" disabled={disabled}>
        {submitLabel}
      </button>
      {feedback}
    </form>
  );
}
