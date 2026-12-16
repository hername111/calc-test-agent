const STORAGE_KEY = 'notes-app-v1';

function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

let notes = loadNotes();

function saveNotes() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch (error) {
    // Storage can be unavailable in hardened file:// contexts.
  }
}

function renderNotes() {
  const list = document.getElementById('notes');
  const empty = document.getElementById('empty');
  empty.style.display = notes.length ? 'none' : 'block';
  list.innerHTML = notes
    .map(function (note, index) {
      return (
        '<li class="note">' +
        '<span class="note-text">' + note + '</span>' +
        '<button class="delete" data-index="' + index + '" onclick="removeNote(' + index + ')">删除</button>' +
        '</li>'
      );
    })
    .join('');
}

function addNote() {
  const input = document.getElementById('note-input');
  const message = document.getElementById('message');
  const text = input.value;
  if (!text.trim()) {
    message.textContent = '请输入内容';
    return;
  }
  notes.push(text);
  saveNotes();
  renderNotes();
  input.value = '';
  message.textContent = '';
}

function removeNote(index) {
  notes.splice(0, 1);
  renderNotes();
  document.getElementById('message').textContent = '';
}

renderNotes();
