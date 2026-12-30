(() => {
  const api = '/.netlify/functions/community';
  window.mountCommunityLive = function(host) {
    let notes = [], cursor = null, replyTo = null, busy = false;
    const section = document.createElement('section');
    section.className = 'community-scroll';
    section.setAttribute('aria-label', 'Community messages');
    section.innerHTML = `<svg class="community-quill" viewBox="0 0 40 80" aria-hidden="true"><path d="M10 73 Q24 42 31 5 Q36 26 24 43 L17 51 L10 73Z" fill="#f8ead1" stroke="#765b42" stroke-width="1.5"/><path d="M10 73 Q20 46 31 5 M19 48 L13 41 M23 38 L16 32 M27 26 L21 20" fill="none" stroke="#967b5e"/></svg><svg class="community-ink" viewBox="0 0 34 34" aria-hidden="true"><path d="M10 9h14l2 5 1 13q0 3-3 3H9q-3 0-3-3l1-13z" fill="#2d1b1a" stroke="#b7966a" stroke-width="1.5"/><path d="M10 7h14v4H10z" fill="#72533f"/></svg><h2 class="community-heading">Community messages</h2><p class="community-subtitle">Leave a note in the grimoire</p><p class="community-status" role="status">Loading notes…</p><div class="community-list" tabindex="0" aria-label="Messages"></div><form class="community-form"><label for="community-name">Name</label><input id="community-name" name="name" maxlength="60" required><label for="community-message">Message</label><textarea id="community-message" name="message" maxlength="1000" required></textarea><span class="community-replying"></span><button type="submit" disabled>Write with ink</button></form>`;
    const list = section.querySelector('.community-list'), form = section.querySelector('form');
    const status = section.querySelector('.community-status'), indicator = section.querySelector('.community-replying');
    const submit = form.querySelector('[type=submit]');
    function render() {
      list.replaceChildren();
      if (!notes.length) { const p = document.createElement('p'); p.className = 'community-empty'; p.textContent = 'No notes yet.'; list.append(p); }
      notes.forEach(note => {
        const item = document.createElement('article'); item.className = 'community-note';
        const name = document.createElement('strong'); name.textContent = note.name;
        const body = document.createElement('p'); body.textContent = note.message;
        const reply = document.createElement('button'); reply.type = 'button'; reply.textContent = 'Reply';
        reply.addEventListener('click', () => { replyTo = note.id; indicator.replaceChildren(document.createTextNode('Replying to ' + note.name + ' ')); const cancel = document.createElement('button'); cancel.type='button'; cancel.textContent='Cancel'; cancel.addEventListener('click', () => {replyTo=null; indicator.replaceChildren();}); indicator.append(cancel); form.elements.namedItem('message').focus(); });
        item.append(name, body, reply);
        (note.replies || []).forEach(r => {const p = document.createElement('p'); p.className='community-reply'; p.textContent='↳ ' + r.name + ': ' + r.message; item.append(p);});
        list.append(item);
      });
      if (cursor) { const more = document.createElement('button'); more.type='button'; more.className='community-more'; more.textContent='Load older notes'; more.addEventListener('click', () => load(true)); list.append(more); }
    }
    async function load(older=false) {
      if (busy) return; busy=true; status.textContent='Loading notes…';
      try {
        const res = await fetch(api + (older ? '?before=' + encodeURIComponent(cursor) : ''), {cache:'no-store'});
        if (!res.ok) throw new Error('unavailable');
        const data = await res.json(); notes = older ? notes.concat(data.threads) : data.threads; cursor=data.next; render(); status.textContent=''; submit.disabled=false;
      } catch { status.textContent='Notes unavailable. Please try again later.'; }
      finally {busy=false;}
    }
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (busy) return;
      const name = form.elements.namedItem('name').value.trim(), message = form.elements.namedItem('message').value.trim();
      if (!name || !message) return;
      busy=true; submit.disabled=true; status.textContent='Writing…';
      try {
        const res = await fetch(api, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name,message,parent:replyTo})});
        if (!res.ok) throw new Error('unavailable');
        const {note} = await res.json();
        if (replyTo) {const parent = notes.find(n => n.id === replyTo); if (parent) parent.replies.push(note);} else notes.unshift({...note,replies:[]});
        replyTo=null; indicator.replaceChildren(); form.reset(); render(); list.scrollTop=0; status.textContent='Note written.';
      } catch { status.textContent='Could not write the note. Please try again.'; }
      finally {busy=false; submit.disabled=false;}
    });
    host.append(section); load();
  };
})();
