import type { IFuseOptions } from "fuse.js";

export interface Entry {
  title: string;
  repo?: string;
  resume?: boolean;
  id?: string;
  parent?: string;
  tags?: string[];
  cardTagCount?: number;
  text: string;
}

export const options = {
  keys: [
    { name: "title", weight: 5 },
    { name: "tags", weight: 4 },
    { name: "parent", weight: 1.5 },
    { name: "text", weight: 1 },
  ],
  // Match words across fields while preserving language names like C++.
  useTokenSearch: true,
  tokenMatch: "all",
  tokenize: /[\p{L}\p{M}\p{N}_+#]+/gu,
  includeMatches: true,
  ignoreDiacritics: true,
  ignoreLocation: true,
  threshold: 0.28,
  minMatchCharLength: 2,
} satisfies IFuseOptions<Entry>;

export const limit = 10;
