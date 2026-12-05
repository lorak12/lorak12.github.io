import en from "./en.json";
import pl from "./pl.json";
import type { Lang } from "../lib/lang";

// TODO(owner): confirm wording of hero.title (en/pl) and other copy.
export type Key = keyof typeof en;
type Dict = Partial<Record<Key, string>>;

export function makeT(dicts: { en: Record<Key, string>; pl: Dict }) {
  return (lang: Lang, key: Key): string => dicts[lang][key] ?? dicts.en[key] ?? "";
}

export const t = makeT({ en, pl });
