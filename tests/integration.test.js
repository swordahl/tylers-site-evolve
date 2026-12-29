import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import Stripe from 'stripe'
import { configuration } from '../lib/runtime.js'
import { makeShop } from '../lib/shop.js'

test('preview checkouts cannot use production credentials, inventory or redirects', () => {
  const preview = { context: 'deploy-preview', id: 'preview1' }
  const live = { context: 'production', published: true }
  const url = 'https://deploy-preview-1--swordahl.netlify.app'
  const key = mode => ['sk', mode, 'example'].join('_')
  assert.equal(configuration(preview, key('live'), url), null)
  assert.equal(configuration(live, key('test'), url), null)
  assert.equal(configuration(preview, key('test'), 'https://example.org'), null)
  const sandbox = configuration(preview, key('test'), url)
  assert.equal(sandbox.shop, url + '/shop')
  assert.notEqual(sandbox.name, configuration(live, key('live'), url).name)
})

test('Stripe SDK validates the exact event bytes before changing inventory', async () => {
  const stripe = new Stripe('unused')
  const secret = randomUUID()
  const payload = JSON.stringify({ type: 'checkout.session.completed', data: { object: {
    metadata: { relic: 'one' }, id: 'session', status: 'complete',
    payment_status: 'paid', currency: 'usd', amount_total: 10000
  } } })
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret })
  const writes = []
  const store = {
    async getWithMetadata() {
      return { data: { state: 'held', session: 'session', cents: 10000 }, etag: 'first' }
    },
    async setJSON(...args) { writes.push(args); return { modified: true } }
  }
  const { webhook } = makeShop({ stripe, secret, store, items: [] })
  const send = body => webhook(new Request('https://example.org', {
    method: 'POST', headers: { 'stripe-signature': signature }, body
  }))
  assert.equal((await send(payload + ' ')).status, 400)
  assert.equal(writes.length, 0)
  assert.equal((await send(payload)).status, 200)
  assert.equal(writes[0][1].state, 'sold')
  assert.deepEqual(writes[0][2], { onlyIfMatch: 'first' })
})

test('storefront displays inventory and sends only the item ID to checkout', async () => {
  const { readFileSync } = await import('node:fs')
  const { runInNewContext } = await import('node:vm')
  const products = ['available', 'held', 'sold', 'offline'].map(state =>
    ({ id: state, name: state, state, price: 100 }))
  const cards = []
  let submitted, redirect
  const list = { appendChild(card) { cards.push(card) } }
  const document = {
    addEventListener() {}, querySelector() { return null },
    getElementById() { return list },
    createElement() {
      const button = { style: {} }
      const image = { style: {} }
      return { button, image, querySelector(sel) {
        return sel === '.acquire-button' ? button : image
      } }
    }
  }
  const window = { addEventListener() {}, location: {
    search: '', assign(url) { redirect = url }
  } }
  async function fetch(url, opts) {
    if (url.includes('layout')) return Response.json({})
    if (opts.method === 'POST') {
      submitted = JSON.parse(opts.body)
      return Response.json({ url: 'https://checkout.stripe.com/example' })
    }
    return Response.json({ items: products })
  }
  runInNewContext(readFileSync(new URL('../shop.js', import.meta.url), 'utf8'),
    { document, window, URLSearchParams, fetch, setInterval() {}, console })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(cards.length, 4)
  assert.match(cards[0].innerHTML, /\$100/)
  assert.match(cards[1].innerHTML, /RESERVED/)
  assert.match(cards[2].innerHTML, /SOLD/)
  assert.match(cards[3].innerHTML, /UNAVAILABLE/)
  assert.ok(cards.slice(1).every(card => card.button.disabled))
  assert.deepEqual(cards.map(card => card.image.style.filter),
    [undefined, undefined, undefined, undefined])
  assert.equal(cards[2].button.style.opacity, '1')
  cards[0].button.onclick()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(submitted, { id: 'available' })
  assert.equal(redirect, 'https://checkout.stripe.com/example')
})
