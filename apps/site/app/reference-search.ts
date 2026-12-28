export type Topic = { id: string; group: string; title: string }
type Entry = { id: string; label: string }
type IndexedTopic = Topic & { entries: Entry[]; text: string }
export type Result = { topic: Topic; id: string; detail?: string }

export function searchTopics(topics: IndexedTopic[], query: string): Result[] {
  const q = query.trim().toLowerCase()
  const exact: Result[] = []
  const partial: Result[] = []
  const mentions: Result[] = []

  for (const topic of topics) {
    const { id, title, group, entries, text } = topic
    const section = { topic, id }
    let matchedEntry = false
    for (const entry of entries) {
      const label = entry.label.toLowerCase()
      const isExact = entry.id.toLowerCase() === q || label === q
      if (!isExact && !label.includes(q)) continue
      matchedEntry = true
      const results = isExact ? exact : partial
      results.push({ topic, id: entry.id, detail: entry.label })
    }
    if (id.toLowerCase() === q || title.toLowerCase() === q) {
      exact.push(section)
    } else if (title.toLowerCase().includes(q) || group.toLowerCase().includes(q)) {
      partial.push(section)
    } else if (!matchedEntry) {
      // Keep full-text matches, but don't repeat a topic that has a more precise hit.
      const index = text.toLowerCase().indexOf(q)
      if (index < 0) continue
      const start = Math.max(0, index - 22)
      const end = index + q.length + 32
      const detail = (start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '')
      mentions.push({ ...section, detail })
    }
  }
  return [...exact, ...partial, ...mentions]
}
