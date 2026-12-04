"use client";
import { EmptyPrompt } from "@/components/shared/empty-prompt";
import { DictionarySearch } from "@/components/shared/dictionary-search";

import { NoteBoard } from "./note-board";
import {
  DictionaryResult,
  DictionaryFeedback,
} from "@/components/shared/dictionary-result";
import { useEffect, useMemo, useState } from "react";
import { useReadingSession } from "@/hooks/use-reading-session";
import { useWordtrail } from "@/hooks/use-wordtrail";
import {
  dictionaryNotice,
  type DictionaryNotice,
  lookupWord,
} from "@/services/dictionary-service";
import { Word } from "@/types/domain";
import { ConfirmModal } from "@/components/shared/confirm-modal";
import { WordCountBadge } from "@/components/shared/stat-cards";
import { GoalCard } from "@/components/shared/goal-card";
import { Pause, Play, Square, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function formatElapsed(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (!minutes) return `${remainder} seg`;
  return remainder < 10 ? `${minutes} min` : `${minutes} min ${remainder} seg`;
}

const toLocalDateString = (
  dateInput: string | Date | number | null | undefined,
): string | null => {
  if (!dateInput) return null;

  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return null;

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return formatter.format(d);
};

export function ReadingPage() {
  const { state, settings, ready, setState } = useWordtrail();
  const searchParams = useSearchParams();
  const today = toLocalDateString(new Date());
  const todayMinutes = Math.floor(
    state.readingSessions
      .filter((session) => toLocalDateString(session.date) === today)
      .reduce((total, session) => total + (session.seconds || 0), 0) / 60,
  );
  const {
    active,
    elapsed,
    start,
    finish,
    pause,
    continueReading,
    save,
    resume,
    discard,
    remove,
    history,
    trackLookup,
  } = useReadingSession();
  const [term, setTerm] = useState("");
  const [pages, setPages] = useState("");
  const [stoppedAtPage, setStoppedAtPage] = useState("");
  const [pageEntryMode, setPageEntryMode] = useState<"count" | "position">(
    "count",
  );
  const [note, setNote] = useState("");
  const [result, setResult] = useState<Partial<Word> | null>(null);

  const [lookupNotice, setLookupNotice] = useState<DictionaryNotice | null>(
    null,
  );
  const [searching, setSearching] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState(
    () => searchParams.get("book") || "",
  );
  const [confirmAction, setConfirmAction] = useState<"discard" | string | null>(
    null,
  );
  const [bookToDelete, setBookToDelete] = useState<string | null>(null);
  const visibleHistory = ready ? history : [];
  const bookById = useMemo(
    () => new Map(state.books.map((book) => [book.id, book])),
    [state.books],
  );
  const selectedBook = useMemo(
    () => state.books.find((book) => book.id === selectedBookId),
    [selectedBookId, state.books],
  );
  const activeBook = active?.bookId ? bookById.get(active.bookId) : undefined;
  const availableBooks = useMemo(
    () => state.books.filter((book) => book.currentPage < book.totalPages),
    [state.books],
  );
  useEffect(() => {
    if (!availableBooks.some((book) => book.id === selectedBookId)) {
      setSelectedBookId(availableBooks[0]?.id || "");
    }
  }, [availableBooks, selectedBookId]);

  async function startBook(bookId: string) {
    if (bookId) await start(bookId);
  }

  async function deleteBook(bookId: string) {
    await setState((current) => {
      const updatedBooks = current.books.filter((book) => book.id !== bookId);
      return {
        ...current,
        books: updatedBooks,
      };
    });
    if (selectedBookId === bookId) setSelectedBookId("");
  }

  async function search(requestedTerm: string) {
    const inputTerm = requestedTerm.trim().replace(/\s+/g, " ");
    if (!inputTerm) return;
    setTerm("");
    setResult(null);
    setLookupNotice(null);
    setSearching(true);
    try {
      const dictionary = await lookupWord(inputTerm).catch((error: unknown) => {
        setLookupNotice(dictionaryNotice(inputTerm, error));
        setTerm(inputTerm);
        return null;
      });
      if (!dictionary) return;
      const word = {
        ...dictionary,
        term: dictionary.term || inputTerm,
        normalized: inputTerm.toLowerCase(),
      };
      if (word.term && word.normalized) {
        const saved = {
          ...word,
          term: word.term,
          normalized: word.normalized,
          lookups: 1,
        };
        await trackLookup(saved);
      }
      setResult(word);
    } catch {
      setLookupNotice({
        term: inputTerm,
        title: "Consulta não salva",
        message:
          "Não foi possível registrar a palavra na sessão. Tente novamente.",
      });
      setTerm(inputTerm);
    } finally {
      setSearching(false);
    }
  }
  if (ready && active?.endedAt) {
    const duration = formatDuration(
      active.durationSeconds || active.seconds || 0,
    );
    const lookupGroups = new Map<
      string,
      { term: string; definition?: string; count: number; wasKnown: boolean }
    >();
    active.lookups.forEach((lookup) => {
      const current = lookupGroups.get(lookup.normalized);
      lookupGroups.set(lookup.normalized, {
        term: current?.term || lookup.term,
        definition: current?.definition || lookup.definition,
        count: (current?.count || 0) + 1,
        wasKnown: Boolean(current?.wasKnown || lookup.wasKnown),
      });
    });
    const lookupSummary = [...lookupGroups.values()];
    return (
      <section>
        <section className="page-intro">
          <span className="eyebrow">SESSÃO FINALIZADA</span>
          <h1>Olha só o que você fez</h1>
          <p suppressHydrationWarning>
            Seu tempo já está registrado. Você pode informar quantas páginas leu
            ou marcar até onde chegou.
          </p>
        </section>
        <section className="reading-summary-card">
          <div className="reading-summary-top">
            <div>
              <span className="eyebrow">TEMPO DE LEITURA</span>
              <strong>{duration}</strong>
            </div>
            <div>
              <span className="eyebrow">PESQUISAS</span>
              <strong>{active.lookups.length}</strong>
            </div>
            <div>
              <span className="eyebrow">PALAVRAS DIFERENTES</span>
              <strong>
                {new Set(active.lookups.map((item) => item.normalized)).size}
              </strong>
            </div>
          </div>
          {lookupSummary.length ? (
            <div className="session-word-summary">
              <h3>Palavras que apareceram</h3>
              {lookupSummary.map((word) => (
                <div className="summary-word-row" key={word.term}>
                  <span>
                    <strong>{word.term}</strong>
                    <small>{word.definition || "Definição indisponível"}</small>
                  </span>
                  <WordCountBadge count={word.count} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyPrompt>
              As palavras que você consultar vão aparecer aqui.
            </EmptyPrompt>
          )}
          <form
            className="finish-reading-form"
            onSubmit={(event) => {
              event.preventDefault();
              const targetPage =
                pageEntryMode === "position" && stoppedAtPage.trim()
                  ? Number(stoppedAtPage)
                  : undefined;
              const pagesRead =
                targetPage !== undefined && activeBook
                  ? Math.max(0, targetPage - activeBook.currentPage)
                  : Number(pages) || 0;
              void Promise.resolve(save(pagesRead, note, targetPage))
                .then(() => {
                  setPageEntryMode("count");
                  setPages("");
                  setStoppedAtPage("");
                })
                .catch(() => undefined);
            }}
          >
            {activeBook && (
              <fieldset className="page-entry-choice">
                <legend>Como prefere registrar o progresso?</legend>
                <div className="page-entry-options">
                  <label
                    className={
                      pageEntryMode === "count"
                        ? "page-entry-option selected"
                        : "page-entry-option"
                    }
                  >
                    <input
                      type="radio"
                      name="page-entry-mode"
                      value="count"
                      checked={pageEntryMode === "count"}
                      onChange={() => setPageEntryMode("count")}
                    />
                    <span>
                      <strong>Quantas páginas você leu?</strong>
                      <small>Informe quantas páginas avançou.</small>
                    </span>
                  </label>
                  <label
                    className={
                      pageEntryMode === "position"
                        ? "page-entry-option selected"
                        : "page-entry-option"
                    }
                  >
                    <input
                      type="radio"
                      name="page-entry-mode"
                      value="position"
                      checked={pageEntryMode === "position"}
                      onChange={() => {
                        setPageEntryMode("position");
                        setStoppedAtPage(
                          (current) =>
                            current || String(activeBook.currentPage),
                        );
                      }}
                    />
                    <span>
                      <strong>Em qual página você parou?</strong>
                      <small>O app calcula quantas páginas avançou.</small>
                    </span>
                  </label>
                </div>
              </fieldset>
            )}
            {pageEntryMode === "position" && activeBook ? (
              <label>
                <small className="field-hint">
                  Progresso registrado: página {activeBook.currentPage} de{" "}
                  {activeBook.totalPages}.
                </small>
                <input
                  className="field"
                  type="number"
                  min={activeBook.currentPage}
                  max={activeBook.totalPages}
                  step="1"
                  placeholder={String(activeBook.currentPage)}
                  value={stoppedAtPage}
                  required
                  onChange={(event) => setStoppedAtPage(event.target.value)}
                />
              </label>
            ) : (
              <label>
                <input
                  className="field"
                  type="number"
                  min="1"
                  max="10000"
                  step="1"
                  placeholder="ex.: 18"
                  value={pages}
                  onChange={(event) => setPages(event.target.value)}
                />
              </label>
            )}
            <label>
              <span className="input-label">Anotações (opcional)</span>
              <input
                className="field"
                maxLength={240}
                placeholder="ex.: capítulo 4, trecho importante..."
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            <div className="form-actions">
              <button
                type="button"
                className="button discard-finished-button"
                onClick={() => setConfirmAction("discard")}
              >
                Sair sem salvar
              </button>
              <button type="button" className="button outline" onClick={resume}>
                Continuar lendo
              </button>
              <button type="submit" className="button">
                Salvar sessão
              </button>
            </div>
          </form>
          {confirmAction === "discard" && (
            <ConfirmModal
              title="Sair sem salvar?"
              message="O tempo e as pesquisas desta sessão serão descartados."
              confirmLabel="Sair sem salvar"
              onCancel={() => setConfirmAction(null)}
              onConfirm={() =>
                void discard()
                  .then(() => setConfirmAction(null))
                  .catch(() => undefined)
              }
            />
          )}
        </section>
      </section>
    );
  }

  if (ready && active) {
    return (
      <section>
        <section className="reading-session-head">
          <div>
            <span className="eyebrow">SESSÃO DE LEITURA EM ANDAMENTO</span>
            <h1>
              {activeBook?.title
                ? `Você está lendo ${activeBook.title}`
                : "Sessão de leitura"}
            </h1>
          </div>
          <div className="reading-session-controls">
            <div className="live-timer">
              <span
                className={`live-timer-copy${active.active === false ? " paused" : ""}`}
              >
                <strong>{formatElapsed(elapsed)}</strong>
                <small>
                  {active.active === false
                    ? "leitura pausada"
                    : "tempo de leitura"}
                </small>
              </span>
            </div>
            <div className="reading-session-actions">
              <button
                className="button outline pause-reading-button"
                onClick={() =>
                  active.active === false ? continueReading() : pause()
                }
                aria-label={
                  active.active === false ? "Retomar leitura" : "Pausar leitura"
                }
                title={
                  active.active === false ? "Retomar leitura" : "Pausar leitura"
                }
              >
                {active.active === false ? <Play /> : <Pause />}
              </button>
              <button
                className="button stop-reading-button"
                onClick={() => finish()}
                aria-label="Finalizar leitura"
                title="Finalizar leitura"
              >
                <Square />
              </button>
            </div>
          </div>
        </section>
        <section className="reading-live-layout">
          <div className="reading-search-column">
            <DictionarySearch
              value={term}
              onChange={setTerm}
              onSearch={search}
              busy={searching}
              placeholder="Qual palavra te parou?"
            />
            <div id="search-result">
              {searching && (
                <div className="search-loading" role="status">
                  <span className="loading-spinner" aria-hidden="true" />
                  <span>Pesquisando palavra…</span>
                </div>
              )}
              {result ? (
                <DictionaryResult result={result} />
              ) : lookupNotice ? (
                <DictionaryFeedback lookupNotice={lookupNotice} />
              ) : (
                !searching && (
                  <div className="panel reading-lookup-empty">
                    <EmptyPrompt>Digite uma palavra para ver sua definição.</EmptyPrompt>
                  </div>
                )
              )}
            </div>
          </div>
          <aside className="reading-session-sidebar">
            <section className="panel session-panel">
              <h2>Anotações</h2>
              <NoteBoard
                key={active.id}
                notes={active.notes || []}
                onAdd={(text) =>
                  setState((current) => {
                    const session = current.activeReadingSession;
                    if (session?.id !== active.id)
                      throw new Error("Sessão encerrada");
                    return {
                      ...current,
                      activeReadingSession: {
                        ...session,
                        notes: [...(session.notes || []), text],
                      },
                    };
                  })
                }
              />
            </section>
            <div className="panel">
              <div className="side-panel-title">
                <h3>Palavras pesquisadas</h3>
                <span className="word-count">
                  {active.lookups.length} pesquisa
                  {active.lookups.length === 1 ? "" : "s"}
                </span>
              </div>
              {active.lookups.length ? (
                <div className="word-list">
                  {active.lookups
                    .slice()
                    .reverse()
                    .map((lookup, index) => (
                      <div
                        className="word-row"
                        key={`${lookup.normalized}-${index}`}
                      >
                        <div className="word-meta">
                          <strong>{lookup.term}</strong>
                          {lookup.definition && (
                            <small>{lookup.definition}</small>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <EmptyPrompt>
                  As palavras que você consultar vão aparecer aqui.
                </EmptyPrompt>
              )}
            </div>
          </aside>
        </section>
      </section>
    );
  }

  return (
    <section>
      <section className="page-intro">
        <span className="eyebrow">SEU TEMPO COM OS LIVROS</span>
      </section>
      <section className="home-grid">
        <div className="reading-library-card">
          <div className="reading-start-copy">
            <h2>O que você quer ler hoje?</h2>
          </div>
          {availableBooks.length ? (
            <div className="book-picker-list">
              {availableBooks.map((book) => {
                const progress = Math.round(
                  (book.currentPage / book.totalPages) * 100,
                );
                return (
                  <div
                    className={`book-picker-item${selectedBookId === book.id ? " selected" : ""}`}
                    key={book.id}
                    aria-pressed={selectedBookId === book.id}
                    onClick={() => setSelectedBookId(book.id)}
                  >
                    <span className="book-picker-copy">
                      <strong>{book.title}</strong>
                      <small>
                        {book.author || "Livro sem autor"} · {progress}%
                        concluído ·{" "}
                        {book.language === "pt" ? "Português" : "Inglês"}
                      </small>
                      <span className="book-progress-track">
                        <span style={{ width: `${progress}%` }} />
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyPrompt className="reading-library-empty">
              {state.books.length
                ? "Você concluiu todos os livros. Cadastre outro título para continuar lendo."
                : "Cadastre um livro para acompanhar seu progresso."}
            </EmptyPrompt>
          )}
          {selectedBook && (
            <button
              className="button"
              type="button"
              onClick={() => startBook(selectedBook.id)}
            >
              <Play aria-hidden="true" />
              {selectedBook.title}
            </button>
          )}
          <Link className="text-button reading-library-link" href="/books">
            Cadastrar ou gerenciar livros →
          </Link>
        </div>
        <GoalCard
          title="Sua meta de leitura"
          value={todayMinutes}
          total={settings.dailyGoal}
          unit="min"
          caption={`de ${settings.dailyGoal} min hoje`}
          action={
            <Link className="text-button" href="/reading">
              Registrar +
            </Link>
          }
        />
      </section>
      <div className="section-heading">
        <div>
          <h2>Histórico de leitura</h2>
          <p suppressHydrationWarning>
            {visibleHistory.length}{" "}
            {visibleHistory.length === 1 ? "sessão" : "sessões"} ·{" "}
            {visibleHistory.reduce(
              (total, session) =>
                total +
                (session.minutes || Math.floor((session.seconds || 0) / 60)),
              0,
            )}{" "}
            min lidos
          </p>
        </div>
      </div>
      <div className="session-history">
        {visibleHistory.length ? (
          [...visibleHistory]
            .sort(
              (a, b) =>
                new Date(b.createdAt || b.startedAt).getTime() -
                new Date(a.createdAt || a.startedAt).getTime(),
            )
            .map((session) => {
              return (
                <article
                  className="history-card"
                  key={session.id || session.createdAt}
                >
                  <div className="history-entry">
                    <Link href={`/reading/${encodeURIComponent(session.id)}`}>
                      <span className="history-date">
                        <strong>
                          {new Intl.DateTimeFormat("pt-BR", {
                            day: "numeric",
                            month: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(
                            new Date(session.createdAt || session.startedAt),
                          )}
                        </strong>
                        <small>
                          {session.bookId
                            ? bookById.get(session.bookId)?.title ||
                              "Livro removido"
                            : "Sessão de leitura"}
                          {session.note ? ` · ${session.note}` : ""}
                        </small>
                      </span>
                    </Link>
                    <button
                      type="button"
                      className="delete-session-button"
                      aria-label={`Apagar sessão de ${session.note || "leitura"}`}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setConfirmAction(session.id);
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                    <span className="history-chevron" aria-hidden="true">
                      ›
                    </span>
                  </div>
                </article>
              );
            })
        ) : (
          <div className="panel reading-history-empty">
            <EmptyPrompt>
              Suas sessões de leitura aparecem aqui depois da primeira leitura.
            </EmptyPrompt>
          </div>
        )}
      </div>
      {confirmAction && confirmAction !== "discard" && (
        <ConfirmModal
          title="Apagar sessão?"
          message="Esta sessão e suas pesquisas serão removidas deste navegador."
          confirmLabel="Apagar sessão"
          onCancel={() => setConfirmAction(null)}
          onConfirm={() =>
            void remove(confirmAction)
              .then(() => setConfirmAction(null))
              .catch(() => undefined)
          }
        />
      )}
      {bookToDelete && (
        <ConfirmModal
          title="Excluir livro?"
          message={`O livro "${state.books.find((book) => book.id === bookToDelete)?.title || "selecionado"}" e seu progresso serão removidos.`}
          confirmLabel="Excluir livro"
          onCancel={() => setBookToDelete(null)}
          onConfirm={() =>
            void deleteBook(bookToDelete)
              .then(() => setBookToDelete(null))
              .catch(() => undefined)
          }
        />
      )}
    </section>
  );
}
