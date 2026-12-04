import type { Word } from "@/types/domain";
import type { DictionaryNotice } from "@/services/dictionary-service";

export function DictionaryResult({
  result,
  refreshing = false,
}: {
  result: Partial<Word>;
  refreshing?: boolean;
}) {
  return (
    <article className="result-card">
      <div className="modal-header dictionary-card-header">
        <div>
          <div className="result-word">{result.term}</div>
          <div className="pronunciation">
            {result.phonetic
              ? `/${result.phonetic}/`
              : "Pronúncia indisponível"}
          </div>
        </div>
        <div className="dictionary-card-actions">
          {refreshing && (
            <span role="status" className="word-details-refresh">
              <span className="loading-spinner" aria-hidden="true" />{" "}
              Atualizando informações…
            </span>
          )}
          {result.partOfSpeech && (
            <span className="pos-tag">{result.partOfSpeech}</span>
          )}
        </div>
      </div>
      <div className="result-divider" />
      <div className="result-label">Definição</div>
      <div className="definition-text">
        {result.definition || "Não foi possível carregar a definição agora."}
      </div>
      {result.usageLabels?.length ? (
        <div className="dictionary-detail-row">
          <span className="result-label">USO</span>
          <div className="dictionary-tags">
            {result.usageLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        </div>
      ) : null}
      {result.relatedWords?.length ? (
        <div className="dictionary-detail-row">
          <span className="result-label">PALAVRAS RELACIONADAS</span>
          <p className="dictionary-detail-copy">
            {result.relatedWords.join(", ")}
          </p>
        </div>
      ) : null}
      {result.examples?.length ? (
        <div className="dictionary-detail-row">
          <span className="result-label">EXEMPLOS</span>
          <div className="dictionary-examples">
            {result.examples.map((example) => (
              <p key={example}>{example}</p>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

export function DictionaryFeedback({
  lookupNotice,
}: {
  lookupNotice: DictionaryNotice;
}) {
  return (
    <article className="result-card" role="status">
      <div className="result-top">
        <div className="result-word">{lookupNotice.term}</div>
      </div>
      <div className="result-divider" />
      <div className="result-label">{lookupNotice.title}</div>
      <p className="definition-text">{lookupNotice.message}</p>
    </article>
  );
}
