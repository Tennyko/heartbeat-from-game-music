const noteForm = document.querySelector('#listening-note');
const noteStatus = document.querySelector('#note-status');
const sendNote = noteForm.querySelector('button[type="submit"]');
sendNote.disabled = false;

noteForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (sendNote.disabled) return;

  const message = noteForm.elements.message;
  if (!message.value.trim()) {
    noteStatus.textContent = 'Please write a note before sending.';
    message.focus();
    return;
  }
  sendNote.disabled = true;
  noteStatus.textContent = 'Sending…';
  const request = new AbortController();
  const timeout = setTimeout(() => request.abort(), 15000);
  try {
    const response = await fetch(noteForm.action, {
      method: 'POST',
      body: new FormData(noteForm),
      headers: { Accept: 'application/json' },
      signal: request.signal,
    });
    if (!response.ok || (await response.json()).ok !== true) throw new Error('Submission failed');
    noteForm.reset();
    noteStatus.textContent = 'Thanks for listening. Your note was sent.';
  } catch {
    noteStatus.textContent = 'Could not confirm your note was sent. Your text is still here.';
  } finally {
    clearTimeout(timeout);
    sendNote.disabled = false;
  }
});
