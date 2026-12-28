import assert from 'node:assert/strict'
import { test } from 'node:test'
import { searchTopics } from '../app/reference-search.ts'

const topics = [
  {
    id: 'events',
    title: 'Events',
    group: 'React',
    entries: [{ id: 'onMorphStart', label: 'onMorphStart(transition)' }],
    text: 'Fires when the spring and fades start, with final blur values.',
  },
  {
    id: 'motion',
    title: 'Motion props',
    group: 'React',
    entries: [{ id: 'blur', label: 'blur' }],
    text: 'Scales blur relative to visual detail.',
  },
  {
    id: 'detail',
    title: 'Sample detail',
    group: 'Headless',
    entries: [
      { id: 'refineMorphBlur', label: 'refineMorphBlur' },
      { id: 'blurSource', label: 'blurSource' },
    ],
    text: 'The transition continues using its estimate.',
  },
]

test('Enter targets an exact parameter before related APIs and full-text mentions', () => {
  const results = searchTopics(topics, ' BLUR ')
  assert.deepEqual(
    results.map(r => r.id),
    ['blur', 'refineMorphBlur', 'blurSource', 'events'],
  )
  assert.equal(results[0].topic.title, 'Motion props')
  assert.equal(results[0].detail, 'blur')
  assert.match(results.at(-1).detail, /final blur values/)
})

test('an exact section ID outranks an earlier callback signature', () => {
  const transition = {
    id: 'transition',
    title: 'Resolve a transition',
    group: 'Headless',
    entries: [{ id: 'resolveMorphTransition', label: 'resolveMorphTransition' }],
    text: '',
  }
  const results = searchTopics([...topics, transition], ' Transition ')
  assert.deepEqual(
    results.map(r => r.id),
    ['transition', 'onMorphStart', 'resolveMorphTransition', 'detail'],
  )
})

for (const [id, label] of [
  ['morph-trigger', 'What triggers a morph?'],
  ['under-the-hood', 'Under the hood'],
]) {
  test(`exact subsection ID ${id} matches even when the heading differs`, () => {
    const topic = {
      id: 'page',
      title: 'Page',
      group: 'Docs',
      entries: [{ id, label }],
      text: label,
    }
    assert.deepEqual(searchTopics([topic], ` ${id.toUpperCase()} `), [{ topic, id, detail: label }])
  })
}

test('API signatures, group names, and prose remain searchable', () => {
  assert.equal(searchTopics(topics, 'onmorphstart')[0].id, 'onMorphStart')
  assert.equal(searchTopics(topics, 'Headless')[0].id, 'detail')
  assert.equal(searchTopics(topics, 'estimate')[0].id, 'detail')
  assert.deepEqual(searchTopics(topics, 'not found'), [])
})
