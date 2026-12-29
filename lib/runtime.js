import Stripe from 'stripe'
import { getStore } from '@netlify/blobs'
import catalog from '../content/shop/index.json' with { type: 'json' }
import { makeShop } from './shop.js'
const { items } = catalog

export function handler(action) {
  return async req => {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
      const store = getStore({ name: 'relic-inventory-v1', consistency: 'strong' })
      return await makeShop({ stripe, store, items, secret: process.env.STRIPE_WEBHOOK_SECRET })[action](req)
    } catch (error) {
      console.error('Shop operation failed', action, error.name)
      return new Response(null, { status: 503 })
    }
  }
}
