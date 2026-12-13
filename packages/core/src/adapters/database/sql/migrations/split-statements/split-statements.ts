const HEADER = new Set(['or', 'replace', 'definer', 'current_user', 'constraint', 'temp', 'temporary'])

const ROUTINES = new Set(['trigger', 'procedure', 'function', 'event'])

const STATEMENT_BLOCKS = new Set(['if', 'loop', 'repeat', 'while'])

const STATEMENT_STARTS = new Set([';', ':', 'begin', 'atomic', 'then', 'else', 'do', 'loop', 'repeat'])

const BEFORE_OPERAND = new Set(['set', 'select', 'when', 'then', 'else', 'and', 'or', 'not', 'is', 'in', 'like', 'by', 'where', 'on', 'return', 'values', ',', '(', '=', '<', '>', '+', '-', '*', '/', '|', '%'])

/**
 * A script as its statements, split on the semicolons outside strings, quoted names, comments and the bodies of
 * routines (triggers, procedures, functions), in the dialect the options say.
 */
export function splitStatements(sql: string, options: { dollarQuotes?: boolean, nestedComments?: boolean, backslashEscapes?: boolean, brackets?: boolean } = {}): string[] {
  const statements: string[] = []
  let start = 0
  let i = 0
  let previous = ';'
  let header = true
  let routine = false
  const blocks: boolean[] = []
  let tokens = false
  let depth = 0

  while (i < sql.length) {
    const char = sql[i]!
    const next = sql[i + 1]
    const tag = options.dollarQuotes && char === '$' && !isNamePart(sql[i - 1]) ? /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i))?.[0] : undefined

    if (/\s/.test(char)) {
      i++
      continue
    } else if (char === '-' && next === '-') {
      i = endOf(sql, '\n', i + 2)
      continue
    } else if (char === '/' && next === '*') {
      i = options.nestedComments ? endOfNestedComment(sql, i + 2) : endOf(sql, '*/', i + 2)
      continue
    } else if (char === "'" || char === '"' || char === '`') {
      const escapeString = (char !== '`' && options.backslashEscapes) || (char === "'" && isEscapeString(sql, i))
      i = endOfQuoted(sql, char, i + 1, escapeString)
    } else if (options.brackets && char === '[') {
      i = endOf(sql, ']', i + 1)
    } else if (tag) {
      i = endOf(sql, tag, i + tag.length)
    } else if (char === ';' && blocks.length === 0 && depth === 0) {
      if (tokens) statements.push(sql.slice(start, i).trim())
      start = ++i
      previous = ';'
      header = true
      routine = false
      tokens = false
      depth = 0
      continue
    } else if (isNamePart(char)) {
      const from = i
      while (isNamePart(sql[i])) i++
      const word = sql.slice(from, i).toLowerCase()
      tokens = true
      if (header) {
        header = previous === ';' ? word === 'create' : HEADER.has(word) || previous === '=' || previous === '@'
        if (!header && previous !== ';' && ROUTINES.has(word)) routine = true
      } else if (routine) {
        followBlocks(blocks, word, previous)
      }
      previous = word
      continue
    } else {
      if (char === '(') depth++
      else if (char === ')') depth = Math.max(0, depth - 1)
      i++
    }
    tokens = true
    previous = char
  }

  if (tokens) statements.push(sql.slice(start).trim())
  return statements
}

/** Letters of any script, digits, underscores and dollars. */
function isNamePart(char: string | undefined): boolean {
  return char !== undefined && /[\p{L}\p{N}_$]/u.test(char)
}

/** Just past the first close from where it starts, or the end of the text. */
function endOf(sql: string, close: string, from: number): number {
  const at = sql.indexOf(close, from)
  return at === -1 ? sql.length : at + close.length
}

/** Just past the close of a comment that may hold others, or the end of the text. */
function endOfNestedComment(sql: string, from: number): number {
  let open = 1
  for (let i = from; i < sql.length - 1; i++) {
    if (sql[i] === '/' && sql[i + 1] === '*') { open++; i++ }
    else if (sql[i] === '*' && sql[i + 1] === '/') {
      i++
      if (--open === 0) return i + 1
    }
  }
  return sql.length
}

/** Just past the closing quote: a doubled one, or with escapes one after a backslash, is inside. */
function endOfQuoted(sql: string, quote: string, from: number, escapes: boolean): number {
  for (let i = from; i < sql.length; i++) {
    if (escapes && sql[i] === '\\') i++
    else if (sql[i] === quote && sql[i + 1] === quote) i++
    else if (sql[i] === quote) return i + 1
  }
  return sql.length
}

/** A quote right after a lone E opens a Postgres string that escapes with a backslash. */
function isEscapeString(sql: string, quote: number): boolean {
  return (sql[quote - 1] === 'E' || sql[quote - 1] === 'e') && !isNamePart(sql[quote - 2])
}

/** Follows the blocks open in a routine's body: true for a CASE inside an expression, false for a block of statements. */
function followBlocks(blocks: boolean[], word: string, previous: string): void {
  const startsStatement = STATEMENT_STARTS.has(previous) && !((previous === 'then' || previous === 'else') && blocks.at(-1))
  if (previous === 'end' && (word === 'case' || STATEMENT_BLOCKS.has(word))) return
  if (word === 'begin') blocks.push(false)
  else if (word === 'case') blocks.push(!startsStatement)
  else if (STATEMENT_BLOCKS.has(word) && startsStatement) blocks.push(false)
  // An END where an operand is expected is a name, not the close of a block.
  else if (word === 'end' && blocks.length > 0 && !BEFORE_OPERAND.has(previous)) blocks.pop()
}
