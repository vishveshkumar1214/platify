const SUPABASE_URL = 'https://vdxrishmhocsgfwzbpva.supabase.co';
const SUPABASE_KEY = 'sb_publishable_f8LAq8QZROI3wFNVxul5GA_ZoFN9Pi2';
const { createClient } = window.supabase;
const database = createClient(SUPABASE_URL, SUPABASE_KEY);

const audio = document.querySelector('#audioElement');
const songGrid = document.querySelector('#songGrid');
const adminSongList = document.querySelector('#adminSongList');
const emptyState = document.querySelector('#emptyState');
const searchInput = document.querySelector('#searchInput');
const resultLabel = document.querySelector('#resultLabel');
const songCount = document.querySelector('#songCount');
const form = document.querySelector('#songForm');
const formMessage = document.querySelector('#formMessage');
const submitButton = document.querySelector('#submitButton');
const cancelEditButton = document.querySelector('#cancelEditButton');
const playButton = document.querySelector('#playButton');
const progressBar = document.querySelector('#progressBar');
const volumeBar = document.querySelector('#volumeBar');
const currentTimeLabel = document.querySelector('#currentTime');
const durationLabel = document.querySelector('#duration');
const nowCover = document.querySelector('#nowCover');
const nowTitle = document.querySelector('#nowTitle');
const nowArtist = document.querySelector('#nowArtist');

let songs = [];
let currentIndex = -1;
let sortNewest = true;

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

function renderSongs() {
  const query = searchInput.value.trim().toLowerCase();
  const visibleSongs = songs.filter(song => [song.title, song.artist, song.album].some(value => value.toLowerCase().includes(query)));
  resultLabel.textContent = query ? `${visibleSongs.length} MATCHES` : `${visibleSongs.length} TRACKS`;
  songCount.textContent = `${songs.length} ${songs.length === 1 ? 'track' : 'tracks'}`;
  emptyState.classList.toggle('hidden', visibleSongs.length !== 0);
  songGrid.innerHTML = visibleSongs.map(song => `
    <article class="song-card" data-song-id="${song.id}" tabindex="0" role="button" aria-label="Play ${escapeHtml(song.title)}">
      <div class="cover-wrap"><img src="${escapeHtml(song.cover_url)}" alt="${escapeHtml(song.album)} cover" loading="lazy" onerror="this.style.display='none'"></div>
      <div class="song-info"><strong class="song-title">${escapeHtml(song.title)}</strong><span class="song-artist">${escapeHtml(song.artist)} <span class="dim-dot">/</span> ${escapeHtml(song.album)}</span></div>
    </article>`).join('');
  adminSongList.innerHTML = songs.length ? songs.map(song => `
    <div class="admin-song-row"><img src="${escapeHtml(song.cover_url)}" alt=""><div class="admin-song-copy"><strong>${escapeHtml(song.title)}</strong><span>${escapeHtml(song.artist)} / ${escapeHtml(song.album)}</span></div><button class="row-action" data-edit-id="${song.id}" type="button">EDIT</button><button class="row-action delete-action" data-delete-id="${song.id}" type="button">DELETE</button></div>`).join('') : '<p class="subheading">Your song list is empty.</p>';
}

async function loadSongs() {
  resultLabel.textContent = 'LOADING...';
  const { data, error } = await database.from('songs').select('*').order('created_at', { ascending: !sortNewest });
  if (error) {
    resultLabel.textContent = 'SETUP NEEDED';
    emptyState.classList.remove('hidden');
    emptyState.querySelector('h3').textContent = 'Connect your library';
    emptyState.querySelector('p').textContent = 'Run supabase.sql in your Supabase SQL Editor, then refresh this page.';
    return;
  }
  songs = data || [];
  renderSongs();
}

function showView(viewName) {
  document.querySelectorAll('[data-view-panel]').forEach(panel => panel.classList.toggle('active-view', panel.dataset.viewPanel === viewName));
  document.querySelectorAll('.nav-link').forEach(link => link.classList.toggle('active', link.dataset.view === viewName));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function playSong(song) {
  currentIndex = songs.findIndex(item => item.id === song.id);
  audio.src = song.audio_url;
  audio.play().catch(() => { formMessage.textContent = 'Audio could not start. Check the URL and browser permissions.'; });
  nowTitle.textContent = song.title;
  nowArtist.textContent = song.artist;
  nowCover.innerHTML = `<img src="${escapeHtml(song.cover_url)}" alt="">`;
  playButton.textContent = '||';
  playButton.setAttribute('aria-label', 'Pause');
}

function resetForm() {
  form.reset();
  document.querySelector('#songId').value = '';
  document.querySelector('#formTitle').textContent = 'Track details';
  submitButton.innerHTML = 'Add song <span>-></span>';
  cancelEditButton.hidden = true;
  formMessage.textContent = '';
}

function startEdit(song) {
  document.querySelector('#songId').value = song.id;
  document.querySelector('#titleInput').value = song.title;
  document.querySelector('#artistInput').value = song.artist;
  document.querySelector('#albumInput').value = song.album;
  document.querySelector('#coverInput').value = song.cover_url;
  document.querySelector('#audioInput').value = song.audio_url;
  document.querySelector('#formTitle').textContent = 'Edit track';
  submitButton.innerHTML = 'Save changes <span>-></span>';
  cancelEditButton.hidden = false;
  showView('admin');
  document.querySelector('#titleInput').focus();
}

async function saveSong(event) {
  event.preventDefault();
  submitButton.disabled = true;
  formMessage.textContent = 'SAVING...';
  const id = document.querySelector('#songId').value;
  const song = {
    title: document.querySelector('#titleInput').value.trim(),
    artist: document.querySelector('#artistInput').value.trim(),
    album: document.querySelector('#albumInput').value.trim(),
    cover_url: document.querySelector('#coverInput').value.trim(),
    audio_url: document.querySelector('#audioInput').value.trim()
  };
  const request = id ? database.from('songs').update(song).eq('id', id) : database.from('songs').insert(song);
  const { error } = await request;
  submitButton.disabled = false;
  if (error) { formMessage.textContent = error.message; return; }
  formMessage.textContent = id ? 'TRACK UPDATED' : 'TRACK ADDED';
  resetForm();
  await loadSongs();
}

async function deleteSong(id) {
  const song = songs.find(item => item.id === id);
  if (!song || !window.confirm(`Delete "${song.title}"?`)) return;
  const { error } = await database.from('songs').delete().eq('id', id);
  if (error) { formMessage.textContent = error.message; return; }
  if (currentIndex !== -1 && songs[currentIndex]?.id === id) audio.pause();
  await loadSongs();
}

document.addEventListener('click', event => {
  const card = event.target.closest('.song-card');
  if (card) { const song = songs.find(item => String(item.id) === card.dataset.songId); if (song) playSong(song); }
  const edit = event.target.closest('[data-edit-id]');
  if (edit) { const song = songs.find(item => String(item.id) === edit.dataset.editId); if (song) startEdit(song); }
  const remove = event.target.closest('[data-delete-id]');
  if (remove) deleteSong(Number(remove.dataset.deleteId));
  const nav = event.target.closest('[data-view]');
  if (nav) { event.preventDefault(); showView(nav.dataset.view); }
});

document.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.closest('.song-card')) event.target.closest('.song-card').click(); });
searchInput.addEventListener('input', renderSongs);
form.addEventListener('submit', saveSong);
cancelEditButton.addEventListener('click', resetForm);
document.querySelector('#sortButton').addEventListener('click', () => { sortNewest = !sortNewest; document.querySelector('#sortButton').innerHTML = `${sortNewest ? 'Recently added' : 'Oldest first'} <span>v</span>`; loadSongs(); });
document.querySelector('#mobileSearchButton').addEventListener('click', () => { showView('library'); searchInput.focus(); });
playButton.addEventListener('click', () => { if (!audio.src) return; if (audio.paused) { audio.play(); playButton.textContent = '||'; } else { audio.pause(); playButton.textContent = '>'; } });
document.querySelector('#previousButton').addEventListener('click', () => { if (!songs.length) return; playSong(songs[(currentIndex - 1 + songs.length) % songs.length]); });
document.querySelector('#nextButton').addEventListener('click', () => { if (!songs.length) return; playSong(songs[(currentIndex + 1) % songs.length]); });
progressBar.addEventListener('input', () => { if (audio.duration) audio.currentTime = (progressBar.value / 100) * audio.duration; });
volumeBar.addEventListener('input', () => { audio.volume = volumeBar.value; });
audio.addEventListener('loadedmetadata', () => { durationLabel.textContent = formatTime(audio.duration); });
audio.addEventListener('timeupdate', () => { currentTimeLabel.textContent = formatTime(audio.currentTime); progressBar.value = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0; });
audio.addEventListener('ended', () => { if (songs.length) playSong(songs[(currentIndex + 1) % songs.length]); });
audio.volume = volumeBar.value;
loadSongs();
