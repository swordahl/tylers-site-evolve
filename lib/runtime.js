import Stripe from 'stripe'
import { getStore } from '@netlify/blobs'
import catalog from '../content/shop/index.json' with { type: 'json' }
import { makeShop } from './shop.js'

export function configuration(deploy, key, url) {
  if (deploy?.context === 'production' && deploy.published) {
    if (!/^(sk|rk)_live_/.test(key)) return null
    return { name: 'relic-inventory-v1', shop: 'https://swordahl.quest/shop' }
  }
  const origin = new URL(url).origin
  if (!/^(sk|rk)_test_/.test(key) || !deploy?.id ||
      !/^https:\/\/[a-z0-9-]+--swordahl\.netlify\.app$/.test(origin)) return null
  return { name: 'sandbox-' + deploy.id, shop: origin + '/shop' }
}

export function handler(action) {
  return async (req, context) => {
    try {
      const key = process.env.STRIPE_SECRET_KEY
      const secret = process.env.STRIPE_WEBHOOK_SECRET
      const config = configuration(context.deploy, key, req.url)
      if (!config || !secret) {
        if (action === 'checkout' && req.method === 'GET') {
          return Response.json({ items: catalog.items.map(item => ({
            ...item, state: item.sold ? 'sold' : 'offline'
          })) }, { headers: { 'Cache-Control': 'no-store' } })
        }
        return new Response(null, { status: 503 })
      }
      const stripe = new Stripe(key)
      const store = getStore({ name: config.name, consistency: 'strong' })
      return await makeShop({ stripe, store, items: catalog.items, secret, shop: config.shop })[action](req)
    } catch (error) {
      console.error('Shop operation failed', action, error.name)
      return new Response(null, { status: 503 })
    }
  }
}
