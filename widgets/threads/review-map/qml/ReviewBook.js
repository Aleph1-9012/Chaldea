// SPDX-License-Identifier: 0BSD

const glyphs = ['✎', '§', '⌁', '◇', '⇧', '⌂', '△', '✦', '∿', '✜', '≋', '⌘', '◉', '❖', '※', '∑',
    '✳', '⊕', '∫', '⋈', 'π', '⊙', '⇌', '☷', '∞', '✷', '▤', '▽', '☰', '⌬', '⇢', '⌖', '◑', '⪧',
    '⌗', '⬡', '✧', '◎', '‹›', '♢', '⊛', '▧', '◇', '◆', '∴', '∂', '⊞', '✢']

function symbol(index, mark) {
    if (mark === 1) return '✓'
    if (mark === 2) return '⚑'

    return glyphs[index % glyphs.length]
}

function create(files, previous) {
    if (!files.length || files.length > 2500) throw new Error('Use a diff with up to 2,500 files.')

    const old = new Map()
    const names = new Set()
    const duplicates = new Set()
    const marks = []
    const notes = []
    const positions = []

    if (previous) {
        previous.files.forEach((file, i) => {
            const key = JSON.stringify([file.path, file.oldPath, file.kind, file.hunks])
            const records = old.get(key) ?? []

            records.push(i)
            old.set(key, records)
        })
    }

    for (const file of files) {
        const key = JSON.stringify([file.path, file.oldPath, file.kind, file.hunks])
        const index = old.get(key)?.shift()

        marks.push(previous?.marks[index] ?? 0)
        notes.push(previous?.notes[index] ?? '')
        positions.push(null)
        file.name = file.path.slice(file.path.lastIndexOf('/') + 1)
        if (names.has(file.name)) duplicates.add(file.name)
        names.add(file.name)
        file.added = 0
        file.removed = 0

        for (const hunk of file.hunks) {
            for (const row of hunk.lines) {
                if (row[0] === '+') file.added++
                if (row[0] === '-') file.removed++
            }
        }
    }

    for (const file of files) {
        if (duplicates.has(file.name)) file.name = file.path
    }

    return { files, marks, notes, positions, current: 0, undo: [] }
}

function lines(file) {
    const result = []

    if (file.oldPath !== file.path) {
        result.push({ number: '', kind: '@', text: file.oldPath + ' → ' + file.path })
    }
    if (!file.hunks.length) {
        result.push({ number: '', kind: '@', text: file.kind === 'binary' ? 'Binary file changed' :
            'File ' + file.kind + ' · no text changes' })
    }

    for (const hunk of file.hunks) {
        const title = '@@ −' + hunk.before + ' +' + hunk.after + ' @@ ' + hunk.heading
        result.push({ number: '', kind: '@', text: title })
        let before = hunk.before
        let after = hunk.after

        for (const row of hunk.lines) {
            const kind = row[0]
            let number = ''

            if (kind === '-') number = String(before++)
            if (kind === '+') number = String(after++)
            if (kind === ' ') {
                number = String(after++)
                before++
            }

            result.push({ number, kind, text: kind === '\\' ? row : row.slice(1) })
        }
    }

    return result
}

function next(marks, current, status) {
    for (let step = 1; step <= marks.length; step++) {
        const index = (current + step) % marks.length

        if (marks[index] === status) return index
    }

    return -1
}

function report(title, book, checked) {
    const rows = ['## ' + title, checked + ' of ' + book.files.length + ' checked', '']

    book.files.forEach((file, i) => {
        const prefix = book.marks[i] === 1 ? '- [x] ' : '- [ ] '
        const reason = book.marks[i] === 2 ? ' — ' + (book.notes[i] || 'Revisit') : ''

        rows.push(prefix + file.path + reason)
    })

    return rows.join('\n')
}
