// SPDX-License-Identifier: 0BSD
function parsePatch(text) {
  const lf = String.fromCharCode(10)
  const rows = text.replace(/\r\x0a/g, lf).split(lf)
  const files = []
  let index = 0

  function invalid() {
    throw new Error('Invalid or incomplete diff near line ' + (index + 1))
  }

  function readPath(value, prefix = '') {
    if (value.startsWith('"')) {
      if (!/^"(?:[^"\\]|\\(?:[0-3][0-7]{2}|[abfnrtv"\\]))*"$/.test(value)) invalid()
      const escapes = { a: 7, b: 8, f: 12, n: 10, r: 13, t: 9, v: 11 }

      value = value.slice(1, -1).replace(/(?:\\[0-3][0-7]{2})+|\\./g, token => {
        if (token.length === 2) {
          const code = escapes[token[1]]
          return code ? String.fromCharCode(code) : token[1]
        }

        const encoded = token.slice(1).split('\\')
          .map(octal => '%' + parseInt(octal, 8).toString(16).padStart(2, '0'))
          .join('')

        try {
          return decodeURIComponent(encoded)
        } catch (error) {
          invalid()
        }
      })
    }

    if (!value) invalid()
    return prefix && value.startsWith(prefix) ? value.slice(2) : value
  }

  function readHunk() {
    const header = rows[index].match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: (.*))?$/)
    if (!header) invalid()
    const before = Number(header[1])
    const after = Number(header[3])
    let left = Number(header[2] ?? 1)
    let right = Number(header[4] ?? 1)
    const lines = []

    if (![before, after, left, right].every(Number.isSafeInteger) ||
        (!before && left) || (!after && right) || (!left && !right)) invalid()
    index++

    while (left || right) {
      const row = rows[index]
      if (!row || !' +-'.includes(row[0])) invalid()
      if (row[0] !== '+') left--
      if (row[0] !== '-') right--
      if (left < 0 || right < 0) invalid()
      lines.push(row)
      index++

      if (rows[index] === '\\ No newline at end of file') {
        lines.push(rows[index])
        index++
      }
    }

    return { before, after, heading: header[5] ?? '', lines }
  }

  function readFile() {
    const git = rows[index].startsWith('diff --git ')
    const title = git ? rows[index++].slice(11) : ''
    const hunks = []
    let oldPath = ''
    let path = ''
    let kind = 'modified'
    let mode = false
    let binary = false
    let headers = false

    while (git && index < rows.length) {
      const row = rows[index]
      if (/^(new file mode|deleted file mode|old mode|new mode) [0-7]{6}$/.test(row)) {
        if (row.startsWith('new file')) kind = 'added'
        if (row.startsWith('deleted')) kind = 'deleted'
        if (kind === 'added' || kind === 'deleted') mode = true
        if (row.startsWith('old mode')) {
          if (!/^new mode [0-7]{6}$/.test(rows[++index])) invalid()
          mode = true
        } else if (row.startsWith('new mode')) invalid()
      } else if (/^index [a-f0-9]+\.\.[a-f0-9]+(?: [0-7]{6})?$/i.test(row) ||
                 /^(?:dis)?similarity index \d+%$/.test(row)) {
        // Git records object IDs and similarity before the file contents.
      } else if (/^(rename|copy) from /.test(row)) {
        const operation = row.split(' ')[0]
        const target = operation + ' to '
        oldPath = readPath(row.slice(operation.length + 6))
        if (!rows[++index]?.startsWith(target)) invalid()
        path = readPath(rows[index].slice(target.length))
        kind = operation === 'rename' ? 'renamed' : 'added'
      } else break
      index++
    }

    if (rows[index]?.startsWith('--- ')) {
      const source = rows[index++].slice(4).split('\t')[0]
      if (!rows[index]?.startsWith('+++ ')) invalid()
      const target = rows[index++].slice(4).split('\t')[0]
      const prefixes = git || (/^"?a\//.test(source) && /^"?b\//.test(target)) ||
        (source === '/dev/null' && /^"?b\//.test(target)) ||
        (target === '/dev/null' && /^"?a\//.test(source))
      oldPath = readPath(source, prefixes ? 'a/' : '')
      path = readPath(target, prefixes ? 'b/' : '')
      if (oldPath === '/dev/null') kind = 'added'
      if (path === '/dev/null') kind = 'deleted'
      headers = true

      while (rows[index]?.startsWith('@@')) hunks.push(readHunk())
    } else if (git && /^Binary files .+ and .+ differ$/.test(rows[index])) {
      binary = true
      index++
    } else if (git && rows[index] === 'GIT binary patch') {
      binary = true
      index++

      do {
        if (!/^(literal|delta) \d+$/.test(rows[index++]) || !rows[index]) invalid()

        while (rows[index]) {
          const row = rows[index]
          const size = row.charCodeAt(0) - (row[0] < 'a' ? 64 : 70)
          if (!/^[a-zA-Z][!-~]+$/.test(row) || size < 1 || size > 52 ||
              row.length !== 1 + Math.ceil(size / 4) * 5) invalid()
          index++
        }

        if (index < rows.length) index++
      } while (/^(literal|delta) /.test(rows[index]))
    }

    if (headers && !hunks.length) invalid()
    if (!headers && !binary && !mode && !path) invalid()
    if (!path) {
      const pair = title.match(/^("(?:[^"\\]|\\.)*"|a\/.+) ("(?:[^"\\]|\\.)*"|b\/.+)$/)
      if (!pair) invalid()
      if (title.startsWith('a/') && title.includes(' b/')) {
        const split = (title.length - 1) / 2
        if (title.slice(2, split) === title.slice(split + 3)) {
          pair[1] = title.slice(0, split)
          pair[2] = title.slice(split + 1)
        }
      }
      oldPath = readPath(pair[1], 'a/')
      path = readPath(pair[2], 'b/')
    }

    if (path === '/dev/null') path = oldPath
    if (oldPath === '/dev/null') oldPath = path
    if (!path || path === '/dev/null') invalid()
    if (binary) kind = 'binary'
    else if (!hunks.length && kind === 'modified') kind = 'metadata'

    return { path, oldPath, kind, hunks }
  }

  while (index < rows.length) {
    const row = rows[index]
    if (!row) index++
    else if (/^(diff --(?:cc|combined) |@@@)/.test(row)) throw new Error('Combined diffs are unsupported')
    else if (row.startsWith('diff --git ') || row.startsWith('--- ')) files.push(readFile())
    else invalid()
  }

  if (!files.length) throw new Error('Empty diff')
  return files
}
