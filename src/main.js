const $ = (s) => document.querySelector(s);
const audio = $('#audio');
const DB_NAME = 'naija-music-db';
let db;
let tracks = [];
let currentId = null;
let queue = [];
let view = 'home';
let searchTerm = '';
let shuffle = false;
let repeat = false;
let activeMood = '';
let playlists = JSON.parse(localStorage.getItem('naija-playlists') || '[]');
let favorites = new Set(JSON.parse(localStorage.getItem('naija-favorites') || '[]'));
let objectUrls = new Map();

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('tracks', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function store(mode = 'readonly') { return db.transaction('tracks', mode).objectStore('tracks'); }
function dbGetAll() { return new Promise((resolve, reject) => { const r = store().getAll(); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); }); }
function dbPut(track) { return new Promise((resolve, reject) => { const r = store('readwrite').put(track); r.onsuccess = resolve; r.onerror = () => reject(r.error); }); }
function dbDelete(id) { return new Promise((resolve, reject) => { const r = store('readwrite').delete(id); r.onsuccess = resolve; r.onerror = () => reject(r.error); }); }
function id() { return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
function fmt(seconds) { if (!Number.isFinite(seconds)) return '0:00'; return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
function escapeHTML(s = '') { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2600); }
function persistPrefs() { localStorage.setItem('naija-favorites', JSON.stringify([...favorites])); localStorage.setItem('naija-playlists', JSON.stringify(playlists)); }
function getTrack(id) { return tracks.find(t => t.id === id); }
function getUrl(track) { if (!objectUrls.has(track.id)) objectUrls.set(track.id, URL.createObjectURL(track.file)); return objectUrls.get(track.id); }
function trackMatches(t) { const q = searchTerm.toLowerCase(); return (!q || `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(q)) && (!activeMood || t.mood === activeMood); }
function renderTracks() {
  let list = tracks.filter(trackMatches);
  if (view === 'favorites') list = list.filter(t => favorites.has(t.id));
  if (view === 'library' || view === 'home' || view === 'favorites') {}
  $('#tracks-heading').textContent = view === 'favorites' ? 'Liked songs' : view === 'library' ? 'Your library' : activeMood ? `${activeMood} picks` : searchTerm ? 'Search results' : 'Recently added';
  $('#track-list').innerHTML = list.length ? list.map((t, i) => `<div class="track-row ${t.id === currentId ? 'playing' : ''}" data-track="${t.id}"><span class="track-number">${t.id === currentId && !audio.paused ? '♫' : String(i + 1).padStart(2,'0')}</span><div class="track-title-cell"><div class="track-cover">${t.id === currentId ? '♫' : '♪'}</div><div class="track-text"><b>${escapeHTML(t.title)}</b><small>${escapeHTML(t.artist || 'Unknown artist')}</small></div></div><span class="track-album">${escapeHTML(t.album || 'Local files')}</span><span class="track-duration">${fmt(t.duration)}</span><button class="row-like ${favorites.has(t.id) ? 'liked' : ''}" data-like="${t.id}" aria-label="Like song">${favorites.has(t.id) ? '♥' : '♡'}</button></div>`).join('') : `<div class="empty-state compact"><div class="empty-icon">${view === 'favorites' ? '♡' : '♫'}</div><h3>${view === 'favorites' ? 'No liked songs yet' : 'No songs found'}</h3><p>${view === 'favorites' ? 'Tap the heart beside a song to save it here.' : 'Add audio from your device, or try another search.'}</p><button class="secondary-btn" data-import>＋ Add music</button></div>`;
  $('#playlist-list').innerHTML = playlists.map(p => `<button class="nav-item playlist-nav" data-playlist="${p.id}"><span>▧</span>${escapeHTML(p.name)}</button>`).join('');
}
function setView(next) {
  view = next; activeMood = '';
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  $('#page-title').textContent = view === 'favorites' ? 'Your favourites.' : view === 'library' ? 'All your music.' : 'Feel the rhythm.';
  $('#page-subtitle').textContent = view === 'favorites' ? 'The songs you want to keep close.' : view === 'library' ? 'Every track in your personal collection.' : 'The sounds of home, wherever you are.';
  $('#hero-card').hidden = view !== 'home'; $('#quick-section').hidden = view !== 'home';
  renderTracks();
}
function updatePlayer() {
  const t = getTrack(currentId);
  $('#now-title').textContent = t?.title || 'Nothing playing';
  $('#now-artist').textContent = t?.artist || 'Choose a song to begin';
  $('#now-cover').textContent = t ? '♫' : '♪';
  $('#now-like').textContent = t && favorites.has(t.id) ? '♥' : '♡';
  $('#now-like').classList.toggle('liked', !!t && favorites.has(t.id));
  $('#play-btn').textContent = audio.paused ? '▶' : 'Ⅱ';
  $('#total-time').textContent = fmt(audio.duration);
}
async function playTrack(trackId) {
  const t = getTrack(trackId); if (!t) return;
  currentId = trackId; audio.src = getUrl(t);
  try { await audio.play(); queue = queue.length ? queue : tracks.map(x => x.id); updatePlayer(); renderTracks(); }
  catch { toast('Tap play again to start audio.'); }
}
function togglePlay() { if (!currentId) { if (tracks[0]) playTrack(tracks[0].id); else toast('Add music to start listening.'); return; } if (audio.paused) audio.play().catch(() => toast('Could not play this audio file.')); else audio.pause(); updatePlayer(); }
function nextTrack() {
  if (!tracks.length) return;
  let ids = queue.length ? queue : tracks.map(t => t.id);
  let index = ids.indexOf(currentId);
  if (shuffle) { const choices = ids.filter(x => x !== currentId); playTrack(choices[Math.floor(Math.random() * choices.length)] || currentId); return; }
  if (index < ids.length - 1) playTrack(ids[index + 1]); else if (repeat) playTrack(ids[0]); else { audio.pause(); audio.currentTime = 0; updatePlayer(); }
}
function previousTrack() { if (audio.currentTime > 3) { audio.currentTime = 0; return; } const ids = queue.length ? queue : tracks.map(t => t.id); const i = ids.indexOf(currentId); playTrack(ids[Math.max(0, i - 1)] || currentId); }
async function importFiles(files) {
  const chosen = [...files].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(f.name));
  if (!chosen.length) return toast('Choose audio files such as MP3 or M4A.');
  for (const file of chosen) {
    const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    const track = { id: id(), title, artist: 'Unknown artist', album: 'Local files', duration: 0, file, addedAt: Date.now(), mood: '' };
    await dbPut(track); tracks.unshift(track);
  }
  $('#file-input').value = ''; renderTracks(); toast(`${chosen.length} song${chosen.length === 1 ? '' : 's'} added to your library.`);
}
function toggleFavorite(trackId) { if (favorites.has(trackId)) favorites.delete(trackId); else favorites.add(trackId); persistPrefs(); renderTracks(); updatePlayer(); }
function renderQueue() { $('#queue-list').innerHTML = (queue.length ? queue : tracks.map(t => t.id)).map((tid, i) => { const t = getTrack(tid); return t ? `<div class="queue-row"><span>${String(i + 1).padStart(2,'0')}</span><div><b>${escapeHTML(t.title)}</b><small>${escapeHTML(t.artist)}</small></div><button data-queue-play="${t.id}">▶</button></div>` : ''; }).join('') || '<p class="subheading">Your queue is empty. Add some songs first.</p>'; }

$('#file-input').addEventListener('change', e => importFiles(e.target.files));
['#import-top','#hero-import','#empty-import'].forEach(sel => $(sel)?.addEventListener('click', () => $('#file-input').click()));
$('#track-list').addEventListener('click', e => { const like = e.target.closest('[data-like]'); if (like) return toggleFavorite(like.dataset.like); const row = e.target.closest('[data-track]'); if (row) playTrack(row.dataset.track); if (e.target.closest('[data-import]')) $('#file-input').click(); });
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
$('#search').addEventListener('input', e => { searchTerm = e.target.value.trim(); if (searchTerm) setView('library'); else renderTracks(); });
$('#view-all').addEventListener('click', () => setView('library'));
document.querySelectorAll('[data-mood]').forEach(b => b.addEventListener('click', () => { activeMood = b.dataset.mood; setView('library'); activeMood = b.dataset.mood; renderTracks(); toast(`Showing your ${activeMood.toLowerCase()} tracks.`); }));
$('#play-btn').addEventListener('click', togglePlay); $('#next-btn').addEventListener('click', nextTrack); $('#prev-btn').addEventListener('click', previousTrack);
$('#shuffle-btn').addEventListener('click', () => { shuffle = !shuffle; $('#shuffle-btn').classList.toggle('selected', shuffle); toast(shuffle ? 'Shuffle on' : 'Shuffle off'); });
$('#repeat-btn').addEventListener('click', () => { repeat = !repeat; $('#repeat-btn').classList.toggle('selected', repeat); toast(repeat ? 'Repeat queue on' : 'Repeat off'); });
$('#now-like').addEventListener('click', () => currentId && toggleFavorite(currentId));
$('#volume').addEventListener('input', e => audio.volume = Number(e.target.value));
$('#seek').addEventListener('input', e => { if (Number.isFinite(audio.duration)) audio.currentTime = audio.duration * Number(e.target.value) / 100; });
audio.addEventListener('timeupdate', () => { $('#current-time').textContent = fmt(audio.currentTime); $('#seek').value = audio.duration ? audio.currentTime / audio.duration * 100 : 0; });
audio.addEventListener('loadedmetadata', updatePlayer); audio.addEventListener('play', () => { updatePlayer(); renderTracks(); }); audio.addEventListener('pause', () => { updatePlayer(); renderTracks(); }); audio.addEventListener('ended', () => { if (repeat && currentId) playTrack(currentId); else nextTrack(); });
$('#queue-btn').addEventListener('click', () => { renderQueue(); $('#queue-dialog').showModal(); });
$('#queue-list').addEventListener('click', e => { const b = e.target.closest('[data-queue-play]'); if (b) { $('#queue-dialog').close(); playTrack(b.dataset.queuePlay); } });
$('[data-action="new-playlist"]').addEventListener('click', () => $('#playlist-dialog').showModal());
$('#playlist-form').addEventListener('submit', e => { e.preventDefault(); const name = $('#playlist-name').value.trim(); if (!name) return; playlists.push({ id: id(), name, tracks: [] }); persistPrefs(); renderTracks(); $('#playlist-dialog').close(); $('#playlist-name').value = ''; toast('Playlist created.'); });
$('#playlist-list').addEventListener('click', e => { const b = e.target.closest('[data-playlist]'); if (!b) return; const p = playlists.find(x => x.id === b.dataset.playlist); toast(`${p?.name || 'Playlist'} — add-to-playlist controls coming in the next update.`); });
$('#date-label').textContent = new Intl.DateTimeFormat('en-NG', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()).toUpperCase();

(async function init() {
  try { db = await openDB(); tracks = await dbGetAll(); tracks.sort((a,b) => b.addedAt - a.addedAt); }
  catch (err) { console.error(err); toast('Local music storage is unavailable in this browser.'); }
  renderTracks(); updatePlayer(); audio.volume = 0.8;
})();
