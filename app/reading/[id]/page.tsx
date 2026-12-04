"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import Link from "next/link";
import { EmptyPrompt } from "@/components/shared/empty-prompt";
import { useParams } from "next/navigation";
import { useWordtrail } from "@/hooks/use-wordtrail";
import { StatCards, WordCountBadge } from "@/components/shared/stat-cards";
import { NoteBoard, NoteComposer } from "@/components/reading/note-board";

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (!minutes) return `${remainder} seg`;
  return remainder < 10 ? `${minutes} min` : `${minutes} min ${remainder} seg`;
}

export default function SessionDetails() {
  const { id } = useParams<{ id: string }>();
  const [editing, setEditing] = useState(false);
  const { state, ready, setState } = useWordtrail();
  const session = state.readingSessions.find((item) => item.id === id);
  if (!ready) return <p>Carregando sessão…</p>;
  if (!session)
    return (
      <section>
        <h1>Sessão não encontrada</h1>
        <Link href="/reading">Voltar ao histórico</Link>
      </section>
    );
  const lookups = session.lookups || [];
  const book = state.books.find((item) => item.id === session.bookId);
  return (
    <section className="session-detail">
      <header className="page-intro">
        <Link className="session-back" href="/reading">
          ← Histórico de leitura
        </Link>
        <h1>{book?.title || session.title || "Sessão de leitura"}</h1>
        <p>
          {new Intl.DateTimeFormat("pt-BR", {
            dateStyle: "long",
            timeStyle: "short",
          }).format(new Date(session.startedAt))}
        </p>
      </header>
      <StatCards
        items={[
          {
            value: formatDuration(
              session.durationSeconds || session.seconds || 0,
            ),
            label: "Tempo de leitura",
          },
          { value: session.pages || 0, label: "Páginas lidas" },
          { value: lookups.length, label: "Consultas ao dicionário" },
        ]}
      />
      <div className="session-detail-columns">
        <section className="panel session-panel">
          <div className="session-notes-heading">
            <h2>Anotações</h2>
            <button
              className="button"
              aria-haspopup="dialog"
              onClick={() => setEditing(true)}
            >
              <Plus size={16} aria-hidden="true" /> Nova nota
            </button>
          </div>
          {editing && (
            <NoteComposer
              key={id}
              onClose={() => setEditing(false)}
              onAdd={async (text) => {
                await setState((current) => {
                  if (!current.readingSessions.some((item) => item.id === id))
                    throw new Error("Sessão não encontrada");
                  return {
                    ...current,
                    readingSessions: current.readingSessions.map((item) =>
                      item.id === id
                        ? { ...item, notes: [...(item.notes || []), text] }
                        : item,
                    ),
                  };
                });
                setEditing(false);
              }}
            />
          )}
          <NoteBoard notes={session.notes || []} />
        </section>
        <section className="panel session-panel">
          <h2>Palavras pesquisadas</h2>
          {lookups.length ? (
            <div className="word-list">
              {[
                ...new Map(
                  lookups.map((lookup) => [lookup.normalized, lookup]),
                ).values(),
              ].map((lookup) => {
                const count = lookups.filter(
                  (item) => item.normalized === lookup.normalized,
                ).length;
                const savedWord =
                  session.pendingWords?.[lookup.normalized] ||
                  session.wordSnapshots?.[lookup.normalized] ||
                  state.words.find(
                    (word) => word.normalized === lookup.normalized,
                  );
                const definition = lookup.definition || savedWord?.definition;
                return (
                  <div className="word-row" key={lookup.normalized}>
                    <div className="word-meta">
                      <strong>{lookup.term}</strong>
                      <small>{definition || "Definição indisponível"}</small>
                    </div>
                    <WordCountBadge count={count} />
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyPrompt>Esta sessão não teve consultas ao dicionário.</EmptyPrompt>
          )}
        </section>
      </div>
    </section>
  );
}
