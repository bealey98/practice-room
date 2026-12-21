/* Practice Room: Piece notes. */
'use strict';
/* Pieces: your own notes for the section, kept from day to day. Add with the button (or Enter), tap a note to change
   it, × to remove it (with a moment to undo). What you're typing survives a switch to another app. */
const noteDraft = {};
function mountPieces(el, st) {
  const notes = () => (state.pieceNotes[st.id] = state.pieceNotes[st.id] || []);
  let editId = null, adding = !!noteDraft[st.id];
  const box = (val, label) => `<textarea class="note-in" rows="2" maxlength="600" aria-label="Note" placeholder="e.g. Bars 24–32: slow the shift, listen for the C♯">${esc(val)}</textarea>
    <div class="row" style="justify-content:flex-end"><button class="ghost" data-x>Cancel</button><button class="primary" data-ok>${label}</button></div>`;
  const draw = () => {
    const list = notes();
    el.innerHTML = `<h3>Notes</h3>
      ${list.length ? `<ol class="notes">${list.map(n => n.id === editId ? `<li class="editing">${box(n.text, 'Save')}</li>`
        : `<li><button class="tx" data-edit="${n.id}" title="Tap to change">${esc(n.text)}</button><button class="icon ghost" data-del="${n.id}" aria-label="Remove this note">✕</button></li>`).join('')}</ol>`
        : adding ? '' : '<p class="muted" style="margin:0 0 10px">Nothing here yet. Add what you’re working on: a passage, a bowing, something your teacher said.</p>'}
      ${adding ? `<div class="note-new">${box(noteDraft[st.id] || '', 'Add')}</div>` : editId ? '' : '<button class="primary" id="nt-add">+ Add note</button>'}`;
    const add = $('#nt-add', el); if (add) add.onclick = () => { adding = true; editId = null; draw(); };
    $$('[data-edit]', el).forEach(b => b.onclick = () => { editId = b.dataset.edit; adding = false; draw(); });
    $$('[data-del]', el).forEach(b => b.onclick = () => {
      const i = list.findIndex(n => n.id === b.dataset.del); if (i < 0) return;
      const [gone] = list.splice(i, 1); save(); draw();
      toast('Note removed.', { label: 'Undo', fn: () => { list.splice(Math.min(i, list.length), 0, gone); save(); if (el.isConnected) draw(); else render(); } });
    });
    const inp = $('.note-in', el); if (!inp) return;
    const close = () => { if (adding) delete noteDraft[st.id]; adding = false; editId = null; draw(); };
    const ok = () => {
      const t = inp.value.trim();
      if (adding) { if (!t) { close(); return; } list.push({ id: uid(), text: t }); delete noteDraft[st.id]; save(); draw(); return; }   // stays open for the next one
      const n = list.find(q => q.id === editId); if (n && t) { n.text = t; save(); } close();
    };
    inp.oninput = () => { if (adding) noteDraft[st.id] = inp.value; };
    inp.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ok(); } if (e.key === 'Escape') close(); };
    $('[data-ok]', el).onclick = ok; $('[data-x]', el).onclick = close;
    inp.focus({ preventScroll: true }); inp.setSelectionRange(inp.value.length, inp.value.length); inp.scrollIntoView({ block: 'nearest' });
  };
  draw();
}
