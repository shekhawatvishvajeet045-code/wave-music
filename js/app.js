// ============================================================
// WaveTune Music Player - App Logic
// Handles: API calls, song rendering, playlists, favorites,
//          recently played (Firestore), search, sidebar nav
// ============================================================

// iTunes Search API — CORS-friendly, works globally, no API key needed
// Returns 30s MP3 previews hosted on Apple CDN
const ITUNES_API = 'https://itunes.apple.com/search';

// ── Fallback demo playlist with WORKING audio preview URLs ───
// Primary source: Deezer API (see loadTrending). These play when API is unavailable.
const DEMO_SONGS = [
  {
    id:'d1', title:'Tum Hi Ho', artist:'Arijit Singh', album:'Aashiqui 2', duration:261,
    cover:'https://e-cdns-images.dzcdn.net/images/cover/3af28a216f04d1a4c70e63c2cfe5e3c4/264x264-000000-80-0-0.jpg',
    audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'
  },
  {
    id:'d2', title:'Kesariya', artist:'Arijit Singh', album:'Brahmastra', duration:324,
    cover:'https://e-cdns-images.dzcdn.net/images/cover/c3e0e6d5a0f45bc9b69a58d8e3a31b76/264x264-000000-80-0-0.jpg',
    audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3'
  },
  {
    id:'d3', title:'Raataan Lambiyan', artist:'Jubin Nautiyal', album:'Shershaah', duration:201,
    cover:'https://e-cdns-images.dzcdn.net/images/cover/de58b62e66bf6d69c2bf1d6b5b97bef4/264x264-000000-80-0-0.jpg',
    audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3'
  },
  {
    id:'d4', title:'Channa Mereya', artist:'Arijit Singh', album:'Ae Dil Hai Mushkil', duration:294,
    cover:'https://e-cdns-images.dzcdn.net/images/cover/5d5ff2680ae8b7f618e0d56f2ae6a2bd/264x264-000000-80-0-0.jpg',
    audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3'
  },
  {
    id:'d5', title:'Tera Ban Jaunga', artist:'Akhil Sachdeva', album:'Kabir Singh', duration:232,
    cover:'https://e-cdns-images.dzcdn.net/images/cover/b5b7e6c28e61d3a574e65c58a5c1b2e3/264x264-000000-80-0-0.jpg',
    audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3'
  },
  {
    id:'d6', title:'Bekhayali', artist:'Sachet Tandon', album:'Kabir Singh', duration:327,
    cover:'https://e-cdns-images.dzcdn.net/images/cover/b5b7e6c28e61d3a574e65c58a5c1b2e3/264x264-000000-80-0-0.jpg',
    audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3'
  },
  {
    id:'d7', title:'Dil Diyan Gallan', artist:'Atif Aslam', album:'Tiger Zinda Hai', duration:252,
    cover:'https://e-cdns-images.dzcdn.net/images/cover/16b3879c21a44efabecce21c6e0a7e1f/264x264-000000-80-0-0.jpg',
    audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3'
  },
  {
    id:'d8', title:'Kaise Hua', artist:'Vishal Mishra', album:'Kabir Singh', duration:234,
    cover:'https://e-cdns-images.dzcdn.net/images/cover/b5b7e6c28e61d3a574e65c58a5c1b2e3/264x264-000000-80-0-0.jpg',
    audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3'
  },
];

// ── Global state ─────────────────────────────────────────────
let currentUser    = null;
let firebaseReady  = false;
let favoritedIds   = new Set();

// ── Boot ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Auth guard — wait for Firebase auth state
  requireAuth(async user => {
    currentUser   = user;
    firebaseReady = true;
    _updateUserProfile(user);
    await _initApp();
  });

  _setupSearch();
  _setupSidebar();
  _setupMiniPlayer();
  _setupLogout();

  // Demo mode: If Firebase not configured, load trending after short delay
  setTimeout(() => { if (!currentUser) loadTrending(); }, 2500);
});

// ─────────────────────────────────────────────────────────────
// App Init
// ─────────────────────────────────────────────────────────────
async function _initApp() {
  await Promise.all([
    loadTrending(),
    _loadFavoriteIds(),
  ]);
  _loadPlaylistCount();
}

function _updateUserProfile(user) {
  const name    = user.displayName || user.email.split('@')[0];
  const initial = name[0].toUpperCase();
  const nameEl  = document.getElementById('userName');
  const avatEl  = document.getElementById('userAvatar');
  const avatMini= document.getElementById('userAvatarMini');
  if (nameEl)   nameEl.textContent  = name;
  if (avatEl)   avatEl.textContent  = initial;
  if (avatMini) avatMini.textContent = initial;
}

// ─────────────────────────────────────────────────────────────
// iTunes Search API  (CORS-friendly, direct Apple CDN MP3s)
// ─────────────────────────────────────────────────────────────

/** Parse an iTunes track into our standard song shape */
function _parseItunesTrack(t) {
  // artworkUrl100 → upgrade to 500x500
  const cover = (t.artworkUrl100 || 'assets/images/default-cover.jpg')
                  .replace('100x100bb', '500x500bb');
  return {
    id:       String(t.trackId),
    title:    t.trackName        || 'Unknown Title',
    artist:   t.artistName       || 'Unknown Artist',
    album:    t.collectionName   || '',
    cover,
    duration: Math.round((t.trackTimeMillis || 0) / 1000),
    audioUrl: t.previewUrl       || null,   // direct 30s MP3 from Apple CDN
  };
}

async function loadTrending() {
  _showSkeleton();
  const terms = ['arijit singh', 'bollywood hits', 'atif aslam', 'shreya ghoshal', 'jubin nautiyal'];
  const term  = terms[Math.floor(Math.random() * terms.length)];
  try {
    const url  = `${ITUNES_API}?term=${encodeURIComponent(term)}&media=music&country=IN&limit=25&entity=song`;
    const res  = await fetch(url);
    if (!res.ok) throw new Error('iTunes API error');
    const json = await res.json();
    const songs = (json.results || []).filter(t => t.previewUrl).map(_parseItunesTrack);
    if (!songs.length) throw new Error('No previews returned');
    renderSongs(songs, '🔥 Trending Now');
    player.setPlaylist(songs);
  } catch (err) {
    console.warn('iTunes API failed, using demo songs:', err.message);
    renderSongs(DEMO_SONGS, '🎵 Featured Songs');
    player.setPlaylist(DEMO_SONGS);
  }
}

async function searchSongs(q) {
  if (!q.trim()) { loadTrending(); return; }
  _showSkeleton();
  _setSectionTitle(`🔍 "${q}"`);
  try {
    const url  = `${ITUNES_API}?term=${encodeURIComponent(q)}&media=music&country=IN&limit=25&entity=song`;
    const res  = await fetch(url);
    if (!res.ok) throw new Error();
    const json = await res.json();
    const songs = (json.results || []).filter(t => t.previewUrl).map(_parseItunesTrack);
    if (!songs.length) { _showEmpty(`No results found for "${q}"`); return; }
    renderSongs(songs, `🔍 "${q}"`);
    player.setPlaylist(songs);
  } catch (_) {
    player._showToast('Search failed — check your connection', 'error');
    _showEmpty(`Could not search for "${q}"`);
  }
}

// ─────────────────────────────────────────────────────────────
// Render
// ─────────────────────────────────────────────────────────────
function renderSongs(songs, title = '') {
  if (title) _setSectionTitle(title);
  const grid = document.getElementById('songsGrid');
  if (!grid) return;
  grid.innerHTML = songs.map((s, i) => `
    <div class="song-card" data-id="${s.id}" data-index="${i}" onclick="playSong(${i})">
      <div class="song-img-wrap">
        <img src="${s.cover}" alt="${s.title}" loading="lazy"
             onerror="this.src='assets/images/default-cover.jpg'">
        <div class="song-overlay">
          <button class="btn-play-card" aria-label="Play ${_esc(s.title)}">
            <i class="fas fa-play"></i>
          </button>
        </div>
        <span class="song-index">${i + 1}</span>
      </div>
      <div class="song-info">
        <p class="song-title" title="${_esc(s.title)}">${_esc(s.title)}</p>
        <p class="song-artist">${_esc(s.artist)}</p>
      </div>
      <div class="song-actions">
        <button class="btn-icon fav-btn ${favoritedIds.has(s.id) ? 'liked' : ''}"
                onclick="event.stopPropagation(); toggleFavorite('${s.id}', this)"
                title="Favorite" aria-label="Favorite">
          <i class="f${favoritedIds.has(s.id) ? 'a' : 'ar'} fa-heart"></i>
        </button>
        <button class="btn-icon"
                onclick="event.stopPropagation(); addToPlaylist('${s.id}')"
                title="Add to playlist" aria-label="Add to Playlist">
          <i class="fas fa-plus"></i>
        </button>
      </div>
      <span class="song-dur">${_fmtDur(s.duration)}</span>
    </div>`).join('');
}

function playSong(index) {
  if (!player?.playlist?.length) return;
  player.currentIndex = index;
  const song = player.playlist[index];
  player.loadSong(song);
  _saveRecentlyPlayed(song);
}

// ─────────────────────────────────────────────────────────────
// Firestore — Playlist
// ─────────────────────────────────────────────────────────────
async function addToPlaylist(songId) {
  const song = player.playlist.find(s => s.id === songId);
  if (!song) return;
  if (!_checkAuth()) return;
  try {
    await db.collection('users').doc(currentUser.uid)
            .collection('playlist').doc(song.id).set(song);
    player._showToast(`➕ Added "${song.title}" to playlist`);
    _loadPlaylistCount();
  } catch (e) {
    player._showToast('Could not save to playlist', 'error');
  }
}

async function removeFromPlaylist(songId) {
  if (!_checkAuth()) return;
  try {
    await db.collection('users').doc(currentUser.uid)
            .collection('playlist').doc(songId).delete();
    player._showToast('Removed from playlist');
    _loadPlaylistCount();
  } catch (e) { /* ignore */ }
}

async function _getPlaylistSongs() {
  if (!_checkAuth(false)) return [];
  try {
    const snap = await db.collection('users').doc(currentUser.uid)
                         .collection('playlist').get();
    return snap.docs.map(d => d.data());
  } catch (_) { return []; }
}

async function _loadPlaylistCount() {
  if (!currentUser || !firebaseReady) return;
  try {
    const snap  = await db.collection('users').doc(currentUser.uid).collection('playlist').get();
    const el    = document.getElementById('playlistCount');
    if (el) el.textContent = snap.size || '';
  } catch (_) { /* ignore */ }
}

// ─────────────────────────────────────────────────────────────
// Firestore — Favorites
// ─────────────────────────────────────────────────────────────
async function _loadFavoriteIds() {
  if (!currentUser || !firebaseReady) return;
  try {
    const snap = await db.collection('users').doc(currentUser.uid).collection('favorites').get();
    snap.docs.forEach(d => favoritedIds.add(d.id));
  } catch (_) { /* ignore */ }
}

async function toggleFavorite(songId, btn) {
  const song = player.playlist.find(s => s.id === songId);
  if (!song) return;
  if (!_checkAuth()) return;
  try {
    const ref = db.collection('users').doc(currentUser.uid).collection('favorites').doc(songId);
    const doc = await ref.get();
    if (doc.exists) {
      await ref.delete();
      favoritedIds.delete(songId);
      if (btn) { btn.innerHTML = '<i class="far fa-heart"></i>'; btn.classList.remove('liked'); }
      player._showToast('Removed from favorites');
    } else {
      await ref.set(song);
      favoritedIds.add(songId);
      if (btn) { btn.innerHTML = '<i class="fas fa-heart"></i>'; btn.classList.add('liked'); }
      player._showToast('❤️ Added to favorites');
    }
  } catch (e) {
    player._showToast('Could not update favorites', 'error');
  }
}

async function _getFavoriteSongs() {
  if (!_checkAuth(false)) return [];
  try {
    const snap = await db.collection('users').doc(currentUser.uid).collection('favorites').get();
    return snap.docs.map(d => d.data());
  } catch (_) { return []; }
}

// ─────────────────────────────────────────────────────────────
// Firestore — Recently Played
// ─────────────────────────────────────────────────────────────
async function _saveRecentlyPlayed(song) {
  if (!currentUser || !firebaseReady) return;
  try {
    await db.collection('users').doc(currentUser.uid)
            .collection('recent').doc(song.id)
            .set({ ...song, playedAt: new Date().toISOString() });
  } catch (_) { /* ignore */ }
}

async function _getRecentSongs() {
  if (!_checkAuth(false)) return [];
  try {
    const snap = await db.collection('users').doc(currentUser.uid)
                         .collection('recent')
                         .orderBy('playedAt', 'desc').limit(20).get();
    return snap.docs.map(d => d.data());
  } catch (_) { return []; }
}

// ─────────────────────────────────────────────────────────────
// Sidebar Navigation
// ─────────────────────────────────────────────────────────────
function _setupSidebar() {
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', async e => {
      e.preventDefault();
      document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      // Close mobile sidebar
      document.getElementById('sidebar')?.classList.remove('open');

      const section = link.dataset.section;
      switch (section) {
        case 'home':
          await loadTrending(); break;
        case 'playlist': {
          _showSkeleton();
          const songs = await _getPlaylistSongs();
          if (!songs.length) _showEmpty('Your playlist is empty — add songs with the + button');
          else { renderSongs(songs, '🎵 My Playlist'); player.setPlaylist(songs); }
          break;
        }
        case 'favorites': {
          _showSkeleton();
          const songs = await _getFavoriteSongs();
          if (!songs.length) _showEmpty('No favorites yet — tap ♥ on any song');
          else { renderSongs(songs, '❤️ Favorites'); player.setPlaylist(songs); }
          break;
        }
        case 'recent': {
          _showSkeleton();
          const songs = await _getRecentSongs();
          if (!songs.length) _showEmpty('Songs you play will appear here');
          else { renderSongs(songs, '🕐 Recently Played'); player.setPlaylist(songs); }
          break;
        }
      }
    });
  });

  // Mobile hamburger
  document.getElementById('menuToggle')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.toggle('open');
  });
}

// ─────────────────────────────────────────────────────────────
// Search
// ─────────────────────────────────────────────────────────────
function _setupSearch() {
  const input = document.getElementById('searchInput');
  if (!input) return;
  let timer;
  input.addEventListener('input',   e => { clearTimeout(timer); timer = setTimeout(() => searchSongs(e.target.value), 600); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(timer); searchSongs(e.target.value); } });
}

// ─────────────────────────────────────────────────────────────
// Mini Player
// ─────────────────────────────────────────────────────────────
function _setupMiniPlayer() {
  document.getElementById('miniPlayerToggle')?.addEventListener('click', () => {
    document.getElementById('miniPlayer')?.classList.toggle('active');
  });
  document.getElementById('closeMini')?.addEventListener('click', () => {
    document.getElementById('miniPlayer')?.classList.remove('active');
  });
  document.getElementById('miniPlayBtn')?.addEventListener('click', () => player?.toggle());
}

// ─────────────────────────────────────────────────────────────
// Logout
// ─────────────────────────────────────────────────────────────
function _setupLogout() {
  document.getElementById('logoutBtn')?.addEventListener('click', logoutUser);
}

// ─────────────────────────────────────────────────────────────
// UI Helpers
// ─────────────────────────────────────────────────────────────
function _showSkeleton() {
  const grid = document.getElementById('songsGrid');
  if (!grid) return;
  grid.innerHTML = Array(8).fill(0).map(() => `
    <div class="song-card skeleton-card">
      <div class="skeleton-img skeleton-pulse"></div>
      <div class="song-info">
        <div class="skeleton-line skeleton-pulse" style="width:70%"></div>
        <div class="skeleton-line skeleton-pulse" style="width:50%;margin-top:6px"></div>
      </div>
    </div>`).join('');
}

function _showEmpty(msg) {
  const grid = document.getElementById('songsGrid');
  if (grid) grid.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon"><i class="fas fa-music"></i></div>
      <p>${msg}</p>
    </div>`;
}

function _setSectionTitle(t) {
  const el = document.getElementById('sectionTitle');
  if (el) el.textContent = t;
}

function _checkAuth(showToast = true) {
  if (currentUser && firebaseReady) return true;
  if (showToast) player?._showToast('Please login to use this feature', 'warning');
  return false;
}

function _esc(str = '') {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function _fmtDur(sec) {
  if (!sec || isNaN(sec)) return '--:--';
  return `${Math.floor(sec/60)}:${String(Math.floor(sec%60)).padStart(2,'0')}`;
}
