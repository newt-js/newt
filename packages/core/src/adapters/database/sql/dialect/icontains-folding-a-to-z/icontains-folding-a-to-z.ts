const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWER = 'abcdefghijklmnopqrstuvwxyz'

export function icontainsFoldingAToZ(column: string, next: () => string): string {
  return `strpos(translate(${column}, '${UPPER}', '${LOWER}'), translate(${next()}, '${UPPER}', '${LOWER}')) > 0`
}
