import { getJson, HttpError } from "@/lib/api/client";
import { Word } from "@/types/domain";

export async function lookupWord(term: string): Promise<Partial<Word>> {
  const normalized = term.trim().toLowerCase();
  if (!normalized) throw new Error("Digite uma palavra.");
  return getJson<Partial<Word>>(
    `/api/dictionary/lookup?term=${encodeURIComponent(normalized)}`,
  );
}

export async function suggestWords(query: string): Promise<string[]> {
  const data = await getJson<{ suggestions?: string[] }>(
    `/api/dictionary/suggest?q=${encodeURIComponent(query)}`,
  );
  return data.suggestions || [];
}

export type DictionaryNotice = { term: string; title: string; message: string };
export function dictionaryNotice(
  term: string,
  error: unknown,
): DictionaryNotice {
  const status = error instanceof HttpError ? error.status : undefined;
  const notice =
    status === 400
      ? {
          title: "Confira a busca",
          message:
            "Digite uma palavra em inglês por vez, com até 64 caracteres. Hífens e apóstrofos também são aceitos.",
        }
      : status === 404
        ? {
            title: "Palavra não encontrada",
            message: "Confira a grafia ou tente outra forma da palavra.",
          }
        : {
            title: "Dicionário indisponível",
            message: "Tente pesquisar novamente em instantes.",
          };
  return { term, ...notice };
}
