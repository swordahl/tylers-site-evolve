import test from 'node:test'
import assert from 'node:assert/strict'
import { makeShop } from '../lib/shop.js'

function fixture() {
  let row = null
  const created = [], expired = []
  const store = {
    async getWithMetadata() { return row },
    async setJSON(id, data, options) {
      if (options.onlyIfNew ? row : row?.etag !== options.onlyIfMatch) return { modified: false }
      row = { data, etag: String(Number(row?.etag || 0) + 1) }
      return { modified: true }
    }
  }
  const sessions = {
    async create(opts) {
      const session = { ...opts, id: 'session' + created.length, expires_at: 0,
        url: 'https://checkout.stripe.com/' + created.length,
        status: 'open', payment_status: 'unpaid' }
      created.push(session)
      return session
    },
    async expire(id) { expired.push(id) },
    async retrieve(id) { return created.find(s => s.id === id) }
  }
  const stripe = { checkout: { sessions }, webhooks: {
    constructEvent(bytes, signature, secret) {
      if (signature !== 'valid' || secret !== 'test') throw Error()
      return JSON.parse(bytes)
    }
  } }
  const items = [{ name: 'One', id: 'one', price: 100 }]
  const { checkout, webhook } = makeShop({ stripe, store, items, secret: 'test' })
  const buy = (body = { id: 'one' }) => checkout(new Request('https://test/', {
    method: 'POST', body: JSON.stringify(body)
  }))
  const send = (object, signature = 'valid') => webhook(new Request('https://test/', {
    method: 'POST', headers: { 'stripe-signature': signature },
    body: JSON.stringify({ type: 'checkout.session.' + (object.status === 'expired' ? 'expired' : 'completed'), data: { object } })
  }))
  const state = async () => (await (await checkout({ method: 'GET' })).json()).items[0].state
  return { buy, send, created, expired, state, items }
}
const paid = session => ({ ...session, status: 'complete', payment_status: 'paid',
  currency: 'usd', amount_total: 10000 })

test('catalog determines price, ID and availability', async () => {
  const { buy, created, items } = fixture()
  assert.equal((await buy({ id: 'one', price: 1 })).status, 400)
  assert.equal((await buy({ id: 'missing' })).status, 409)
  items[0].sold = true
  assert.equal((await buy()).status, 409)
  items[0].sold = false
  await buy()
  assert.equal(created[0].line_items[0].price_data.unit_amount, 10000)
})
test('only one buyer receives a URL', async () => {
  const { buy, expired } = fixture()
  assert.deepEqual((await Promise.all([buy(), buy()])).map(r => r.status).sort(), [200,409])
  assert.equal(expired.length, 1)
})
test('only matching confirmed payments sell once', async () => {
  const { buy, send, created, state } = fixture()
  await buy()
  const payment = paid(created[0])
  assert.equal((await send(payment, 'bad')).status, 400)
  await send({ ...payment, id: 'other' })
  await send({ ...payment, payment_status: 'unpaid' })
  await assert.rejects(send({ ...payment, amount_total: 99 }))
  assert.equal(await state(), 'held')
  await send(payment)
  await send(payment)
  await send({ ...created[0], status: 'expired' })
  assert.equal(await state(), 'sold')
  assert.equal((await buy()).status, 409)
})
test('expiration releases only the corresponding hold', async () => {
  const { buy, send, created, state } = fixture()
  await buy()
  const expired = { ...created[0], status: 'expired' }
  await send(expired)
  assert.equal((await buy()).status, 200)
  await send(expired)
  assert.equal(await state(), 'held')
})
test('missed webhook reconciles through Stripe before resale', async () => {
  const { buy, created, state } = fixture()
  await buy()
  Object.assign(created[0], paid(created[0]))
  assert.equal((await buy()).status, 409)
  assert.equal(await state(), 'sold')
})
