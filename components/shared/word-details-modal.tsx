"use client";

import { X } from "lucide-react";
import { motion } from "motion/react";
import type { Word } from "@/types/domain";
import { DictionaryResult } from "./dictionary-result";

export function WordDetailsModal({
  word,
  onClose,
  refreshing = false,
}: {
  word: Word;
  onClose: () => void;
  refreshing?: boolean;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <motion.section
        className="modal word-details-modal"
        role="dialog"
        aria-modal="true"
        aria-label={word.term}
        onClick={(event) => event.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
      >
        <div className="modal-header word-details-modal-header">
          <div className="eyebrow">Dicionário</div>
          <button
            className="modal-close"
            type="button"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <DictionaryResult result={word} refreshing={refreshing} />
      </motion.section>
    </div>
  );
}
