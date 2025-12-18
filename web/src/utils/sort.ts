// src/utils/sort.ts

// Bendras "natūralus" palyginimas:
// 1,2,3,10,11,12 vietoj 1,10,11,2,...
const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

export function naturalCompare(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
): number {
  const sa = a === null || a === undefined ? '' : String(a);
  const sb = b === null || b === undefined ? '' : String(b);
  return collator.compare(sa, sb);
}

export function naturalSortBy<T>(
  items: T[],
  selector: (item: T) => string | number | null | undefined,
): T[] {
  return [...items].sort((x, y) => naturalCompare(selector(x), selector(y)));
}
