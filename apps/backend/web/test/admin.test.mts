import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  defaultData,
  editorConfig,
  entryConfig,
  sitePath,
} from '../src/lib/entries.ts'
import { call } from '../src/lib/api.ts'

test('the site determines field order, nested defaults, and entry templates', () => {
  const config = editorConfig({
    sections: {
      hero: {
        title: 'Hero',
        fieldOrder: ['title', 'links'],
        properties: {
          links: {
            field: 'list',
            default: [],
            items: {
              fieldOrder: ['url', 'label'],
              properties: {
                label: { field: 'text', default: 'Example' },
                url: { field: 'text', default: '/' },
              },
            },
          },
          title: { field: 'text', default: '' },
          published: { field: 'datetime', defaultNow: true },
        },
      },
    },
    globals: [{ slug: 'home', path: '/', sections: ['hero'] }],
    collections: [
      {
        slug: 'blog',
        sections: ['hero'],
        defaults: [
          { name: 'hero', data: { title: 'New article', published: 1 } },
        ],
      },
    ],
  })
  const blog = entryConfig(config, 'blog/post')!
  const fields = blog.sections[0].fields
  assert.deepEqual(Object.keys(fields), ['title', 'links', 'published'])
  const nested = fields.links.itemFields!
  assert.deepEqual(Object.keys(nested), ['url', 'label'])
  assert.deepEqual(defaultData(nested), { url: '/', label: 'Example' })
  assert.notEqual(defaultData(fields).links, defaultData(fields).links)
  const before = Date.now()
  const draft = blog.defaults()
  assert.equal(draft[0].data.title, 'New article')
  assert.ok(Number(draft[0].data.published) >= before)
  assert.equal(sitePath(config, 'home'), '/')
  assert.equal(sitePath(config, 'blog/index'), '/blog')
  assert.equal(sitePath(config, 'blog/post'), '/blog/post')
})

test('old schemas without templates and field order remain editable', () => {
  const config = editorConfig({
    sections: { text: { properties: { body: { field: 'richtext' } } } },
    globals: [{ slug: 'footer', sections: ['text'] }],
    collections: [],
  })
  const footer = entryConfig(config, 'footer')!
  assert.equal(footer.sections[0].fields.body.label, 'body')
  assert.deepEqual(footer.defaults(), [])
  assert.equal(sitePath(config, 'footer'), '/')
})

test('editor writes target draft, share a session and surface MCP errors', async (t) => {
  let refreshes = 0
  t.mock.method(
    globalThis,
    'fetch',
    async (path: string, init: RequestInit) => {
      if (path === '/auth/token') {
        refreshes++
        return Response.json({ access_token: 'test', expires_in: 300 })
      }
      assert.equal(path, '/mcp')
      assert.equal(
        new Headers(init.headers).get('authorization'),
        'Bearer test',
      )
      const { params } = JSON.parse(String(init.body))
      if (params.name === 'entry_get')
        return Response.json({ error: { message: 'No entry example' } })
      return Response.json({ result: { structuredContent: params.arguments } })
    },
  )
  const [update, remove] = await Promise.all([
    call('entry_update', { version: 'live', slug: 'home' }),
    call('entry_delete', { slug: 'blog/post' }),
  ])
  assert.equal(refreshes, 1)
  assert.deepEqual(update, { version: 'draft', slug: 'home' })
  assert.deepEqual(remove, { version: 'draft', slug: 'blog/post' })
  assert.deepEqual(await call('publish'), {})
  await assert.rejects(call('entry_get'), /No entry example/)
})
