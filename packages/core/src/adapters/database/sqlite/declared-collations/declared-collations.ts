const TABLE_CONSTRAINTS = new Set(['CONSTRAINT', 'PRIMARY', 'UNIQUE', 'CHECK', 'FOREIGN'])

/** The collation each column of a CREATE TABLE declares: none of an expression, a default, a comment or a table constraint. */
export function declaredCollations(createTable: string): { column: string, collation: string }[] {
  const definitions: SqlToken[][] = []
  let current: SqlToken[] | undefined
  for (const token of sqlTokens(createTable)) {
    if (!token.quoted && token.text === '(' && token.depth === 0) {
      if (definitions.length > 0) {
        break
      }
      definitions.push(current = [])
    } else if (current && !token.quoted && token.text === ')' && token.depth === 0) {
      break
    } else if (current && !token.quoted && token.text === ',' && token.depth === 1) {
      definitions.push(current = [])
    } else {
      current?.push(token)
    }
  }
  return definitions.flatMap(definition => {
    const [name, ...rest] = definition
    if (!name || (!name.quoted && TABLE_CONSTRAINTS.has(name.text.toUpperCase()))) {
      return []
    }
    return rest.flatMap((token, i) => {
      const next = rest[i + 1]
      return !token.quoted && token.depth === 1 && token.text.toUpperCase() === 'COLLATE' && next ? [{ column: name.text, collation: next.text }] : []
    })
  })
}

type SqlToken = { text: string, quoted: boolean, depth: number }

const CLOSING: Record<string, string> = { '"': '"', '\'': '\'', '`': '`', '[': ']' }

/** The words and punctuation of a statement, how deep in parentheses each one is: a quoted name as one, comments skipped. */
function sqlTokens(sql: string): SqlToken[] {
  const found: SqlToken[] = []
  let depth = 0
  let i = 0
  while (i < sql.length) {
    const char = sql[i]!
    const closing = CLOSING[char]
    if (closing) {
      let text = ''
      i++
      while (i < sql.length) {
        if (sql[i] === closing) {
          if (closing !== ']' && sql[i + 1] === closing) {
            text += closing
            i += 2
            continue
          }
          break
        }
        text += sql[i]
        i++
      }
      i++
      found.push({ text, quoted: true, depth })
    } else if (char === '(' || char === ')' || char === ',') {
      if (char === ')') {
        depth--
      }
      found.push({ text: char, quoted: false, depth })
      if (char === '(') {
        depth++
      }
      i++
    } else if (/\s/.test(char)) {
      i++
    } else if (sql.startsWith('--', i)) {
      i = sql.indexOf('\n', i) === -1 ? sql.length : sql.indexOf('\n', i)
    } else if (sql.startsWith('/*', i)) {
      i = sql.indexOf('*/', i) === -1 ? sql.length : sql.indexOf('*/', i) + 2
    } else {
      const word = /^[^\s(),"'`[]+/.exec(sql.slice(i))![0]
      found.push({ text: word, quoted: false, depth })
      i += word.length
    }
  }
  return found
}
