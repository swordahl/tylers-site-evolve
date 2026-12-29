const valid = id => typeof id === 'string' && /^[a-z0-9-]{1,64}$/.test(id)
const shop = 'https://swordahl.quest/shop'
const reply = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' }
})

export function makeShop({ store, stripe, items, secret }) {
  const sessions = stripe.checkout.sessions
  const read = id => store.getWithMetadata(id, { type: 'json' })

  async function settle(session) {
    const id = session.metadata?.relic
    if (!valid(id)) return
    const row = await read(id)
    if (!row || row.data.session !== session.id || row.data.state !== 'held') return
    const { cents } = row.data
    let state
    if (session.status === 'expired' && session.payment_status === 'unpaid') {
      state = 'available'
    } else if (session.status === 'complete' && session.payment_status === 'paid') {
      if (session.currency !== 'usd' || session.amount_total !== cents) {
        throw new Error('Unexpected payment total')
      }
      state = 'sold'
    } else return
    await store.setJSON(id, { ...row.data, state }, { onlyIfMatch: row.etag })
  }

  async function current(id) {
    const row = await read(id)
    if (row?.data.state !== 'held' || Date.now() < row.data.until) return row
    // Never unlock on the clock alone. Recover missed webhook deliveries from Stripe.
    await settle(await sessions.retrieve(row.data.session))
    return read(id)
  }

  async function checkout(req) {
    if (req.method === 'GET') {
      const products = await Promise.all(items.map(async item => {
        const row = valid(item.id) && !item.sold ? await current(item.id) : null
        const state = item.sold ? 'sold' : !valid(item.id) || !secret ? 'offline'
          : row?.data.state ?? 'available'
        return { ...item, state }
      }))
      return reply({ items: products })
    }
    if (req.method !== 'POST') return reply({}, 405)
    if (!secret) return reply({}, 503)
    const input = await req.json().catch(() => null)
    const id = input?.id
    if (!valid(id) || Object.keys(input).length !== 1) return reply({}, 400)
    const matches = items.filter(item => item.id === id)
    if (matches.length !== 1 || matches[0].sold) return reply({}, 409)
    const { name, price } = matches[0]
    const cents = Math.round(price * 100)
    if (typeof price !== 'number' || cents / 100 !== price || !Number.isSafeInteger(cents)
        || cents < 50 || cents > 99999999 || !name) return reply({}, 422)
    const row = await current(id)
    if (row && row.data.state !== 'available') return reply({}, 409)
    const session = await sessions.create({
      mode: 'payment', payment_method_types: ['card'], metadata: { relic: id },
      expires_at: Math.floor(Date.now() / 1000) + 1860,
      line_items: [{ quantity: 1, price_data: {
        currency: 'usd', product_data: { name }, unit_amount: cents
      } }],
      success_url: shop + '?returned=1', cancel_url: shop,
      shipping_address_collection: { allowed_countries: ['US'] },
      phone_number_collection: { enabled: true }
    })
    // Only the winner of the conditional write receives a payment URL.
    const result = await store.setJSON(id, {
      session: session.id, state: 'held', cents, until: session.expires_at * 1000
    }, row ? { onlyIfMatch: row.etag } : { onlyIfNew: true })
    if (!result.modified) {
      await sessions.expire(session.id)
      return reply({}, 409)
    }
    return reply({ url: session.url })
  }

  async function webhook(req) {
    if (req.method !== 'POST') return reply({}, 405)
    if (!secret) return reply({}, 503)
    let event
    try {
      event = stripe.webhooks.constructEvent(Buffer.from(await req.arrayBuffer()),
        req.headers.get('stripe-signature'), secret)
    } catch {
      return reply({}, 400)
    }
    if (['checkout.session.completed', 'checkout.session.expired',
         'checkout.session.async_payment_succeeded'].includes(event.type)) {
      await settle(event.data.object)
    }
    return reply({ received: true })
  }
  return { checkout, webhook }
}
