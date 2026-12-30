import { getStore } from '@netlify/blobs';
import { randomUUID } from 'node:crypto';
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const result = (status, data) => new Response(JSON.stringify(data), {status, headers});
const validId = id => typeof id === 'string' && /^\d{13}-[0-9a-f-]{36}$/.test(id);
const makeId = () => `${Date.now()}-${randomUUID()}`;
const storeForSite = () => getStore('community-notes');
export default async function(req) {
  try {
    const store = storeForSite();
    if (req.method === 'GET') {
      const before = new URL(req.url).searchParams.get('before');
      if (before && !validId(before)) return result(400, {error:'Invalid cursor'});
      const listing = await store.list({prefix:'threads/'});
      const keys = listing.blobs.map(x => x.key).sort().reverse().filter(k => !before || k.slice(8) < before);
      const selected = keys.slice(0,20);
      const threads = await Promise.all(selected.map(async key => {
        const note = await store.get(key, {type:'json', consistency:'strong'});
        if (!note) return null;
        const replyKeys = (await store.list({prefix:`replies/${note.id}/`})).blobs.map(x => x.key).sort();
        const replies = (await Promise.all(replyKeys.map(k => store.get(k, {type:'json', consistency:'strong'})))).filter(Boolean);
        return {...note, replies};
      }));
      return result(200, {threads:threads.filter(Boolean), next:keys.length > selected.length ? selected.at(-1).slice(8) : null});
    }
    if (req.method !== 'POST') return result(405, {error:'Method not allowed'});
    const raw = await req.text();
    if (raw.length > 5000) return result(413, {error:'Message too large'});
    let data; try { data = JSON.parse(raw); } catch { return result(400, {error:'Invalid request'}); }
    if (!data || typeof data !== 'object' || data.website) return result(400, {error:'Invalid request'});
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const message = typeof data.message === 'string' ? data.message.trim() : '';
    if (!name || name.length > 60 || !message || message.length > 1000) return result(400, {error:'Name or message is invalid'});
    const parent = data.parent || null;
    if (parent && (!validId(parent) || !(await store.get(`threads/${parent}`, {type:'json', consistency:'strong'})))) return result(400, {error:'Thread not found'});
    const id = makeId();
    const note = {id, name, message, createdAt:new Date().toISOString()};
    const key = parent ? `replies/${parent}/${id}` : `threads/${id}`;
    await store.setJSON(key, note, {onlyIfNew:true});
    return result(201, {note});
  } catch (error) {
    console.error('Community storage unavailable', error);
    return result(503, {error:'Community storage unavailable'});
  }
}
