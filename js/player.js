// ============================================================
// WaveTune Music Player - Audio Player Engine
// Handles: playback, controls, Web Audio API visualizer,
//          progress bar, keyboard shortcuts, mini-player
// ============================================================

class AudioPlayer {
  constructor() {
    this.audio        = new Audio();
    this.canvas       = null;
    this.ctx          = null;
    this.animId       = null;

    // State
    this.playlist     = [];
    this.currentIndex = 0;
    this.isPlaying    = false;
    this.isShuffle    = false;
    this.repeatMode   = 'none'; // 'none' | 'all' | 'one'
    this.volume       = 0.7;
    this.isMuted      = false;
    this.currentSong  = null;

    // Callbacks
    this.onSongChange      = null;
    this.onPlayStateChange = null;

    this._init();
  }

  // ----------------------------------------------------------
  // Initialization
  // ----------------------------------------------------------
  _init() {
    this.els = {
      playBtn:        document.getElementById('playBtn'),
      prevBtn:        document.getElementById('prevBtn'),
      nextBtn:        document.getElementById('nextBtn'),
      shuffleBtn:     document.getElementById('shuffleBtn'),
      repeatBtn:      document.getElementById('repeatBtn'),
      progressBar:    document.getElementById('progressBar'),
      progressFill:   document.getElementById('progressFill'),
      progressThumb:  document.getElementById('progressThumb'),
      currentTime:    document.getElementById('currentTime'),
      totalTime:      document.getElementById('totalTime'),
      volumeSlider:   document.getElementById('volumeSlider'),
      volumeIcon:     document.getElementById('volumeIcon'),
      albumArt:       document.getElementById('playerAlbumArt'),
      songTitle:      document.getElementById('playerSongTitle'),
      artistName:     document.getElementById('playerArtistName'),
      visualizer:     document.getElementById('visualizerCanvas'),
      playerBar:      document.getElementById('playerBar'),
      likeBtn:        document.getElementById('playerLikeBtn'),
    };

    // Set initial volume
    this.audio.volume = this.volume;
    if (this.els.volumeSlider) this.els.volumeSlider.value = this.volume * 100;

    this._bindAudio();
    this._bindUI();
    this._bindKeys();
    this._initVisualizer();
    this._drawIdleBars();
  }

  // ----------------------------------------------------------
  // Visualizer
  // ----------------------------------------------------------
  _initVisualizer() {
    this.canvas = this.els.visualizer;
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this._resizeCanvas();
    window.addEventListener('resize', () => this._resizeCanvas());
  }

  _resizeCanvas() {
    if (!this.canvas) return;
    this.canvas.width  = this.canvas.offsetWidth  || 300;
    this.canvas.height = this.canvas.offsetHeight || 40;
  }

  _setupAudioContext() {
    // Disabled Web Audio API context tracking since it forcibly mutes
    // cross-origin audio sources (like iTunes previews) for security reasons.
  }

  _drawBars() {
    if (!this.canvas || !this.ctx) return;
    if (!this.isPlaying) {
      this._drawIdleBars();
      return;
    }

    const { width: W, height: H } = this.canvas;
    this.ctx.clearRect(0, 0, W, H);

    const count = 48;
    const gap   = 2;
    const barW  = (W - gap * (count - 1)) / count;
    
    // Synthetic visualizer to provide UI feedback since real analyser is disabled for CORS
    const time = Date.now();

    for (let i = 0; i < count; i++) {
      // Create a smooth but random-looking wave effect
      let val = Math.sin(time / 150 + i) * 0.5 + 0.5; // Base wave
      val *= Math.sin(time / 200 - i * 0.5) * 0.5 + 0.5; // Interference
      val = Math.max(0.1, val); // Min height
      
      const barH = Math.max(3, val * H);
      const x    = i * (barW + gap);
      
      const grad = this.ctx.createLinearGradient(0, H, 0, H - barH);
      grad.addColorStop(0, '#7c3aed');
      grad.addColorStop(1, '#ec4899');
      
      this.ctx.fillStyle = grad;
      this.ctx.beginPath();
      if (this.ctx.roundRect) this.ctx.roundRect(x, H - barH, barW, barH, 2);
      else this.ctx.rect(x, H - barH, barW, barH);
      this.ctx.fill();
    }

    // slow down framerate slightly so it looks like rhythmic audio
    setTimeout(() => {
      this.animId = requestAnimationFrame(() => this._drawBars());
    }, 40);
  }

  _drawIdleBars() {
    if (!this.canvas || !this.ctx) return;
    const { width: W, height: H } = this.canvas;
    this.ctx.clearRect(0, 0, W, H);
    const count = 48;
    const gap   = 2;
    const barW  = (W - gap * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      this.ctx.fillStyle = 'rgba(124,58,237,0.25)';
      this.ctx.beginPath();
      if (this.ctx.roundRect) this.ctx.roundRect(i * (barW + gap), H - 3, barW, 3, 1);
      else this.ctx.rect(i * (barW + gap), H - 3, barW, 3);
      this.ctx.fill();
    }
  }

  // ----------------------------------------------------------
  // Audio event bindings
  // ----------------------------------------------------------
  _bindAudio() {
    this.audio.addEventListener('timeupdate',    () => this._updateProgress());
    this.audio.addEventListener('ended',         () => this._handleEnd());
    this.audio.addEventListener('durationchange',() => {
      if (this.els.totalTime)
        this.els.totalTime.textContent = this._fmt(this.audio.duration);
    });
    this.audio.addEventListener('waiting', () => this._setPlayIcon('spinner'));
    this.audio.addEventListener('canplay',  () => this._setPlayIcon(this.isPlaying ? 'pause' : 'play'));
    this.audio.addEventListener('error',    () => {
      this._showToast('Preview not available for this track', 'warning');
      this._setPlayIcon('play');
    });
  }

  // ----------------------------------------------------------
  // UI event bindings
  // ----------------------------------------------------------
  _bindUI() {
    const on = (el, ev, fn) => el && el.addEventListener(ev, fn);

    on(this.els.playBtn,    'click', () => this.toggle());
    on(this.els.prevBtn,    'click', () => this.prev());
    on(this.els.nextBtn,    'click', () => this.next());
    on(this.els.shuffleBtn, 'click', () => this.toggleShuffle());
    on(this.els.repeatBtn,  'click', () => this.toggleRepeat());
    on(this.els.volumeIcon, 'click', () => this.toggleMute());
    on(this.els.volumeSlider, 'input', e => {
      this.setVolume(e.target.value / 100);
    });

    // Progress bar seek
    const pb = this.els.progressBar;
    if (pb) {
      const seek = e => {
        const rect  = pb.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        if (this.audio.duration) this.audio.currentTime = ratio * this.audio.duration;
      };
      pb.addEventListener('click', seek);
      let drag = false;
      pb.addEventListener('mousedown', () => drag = true);
      document.addEventListener('mouseup',   () => { drag = false; });
      document.addEventListener('mousemove', e   => { if (drag) seek(e); });

      // Touch support
      pb.addEventListener('touchstart', e => { drag = true; seek(e.touches[0]); });
      document.addEventListener('touchend', () => { drag = false; });
      document.addEventListener('touchmove', e => { if (drag) seek(e.touches[0]); });
    }
  }

  // ----------------------------------------------------------
  // Keyboard shortcuts
  // ----------------------------------------------------------
  _bindKeys() {
    document.addEventListener('keydown', e => {
      if (['INPUT','TEXTAREA'].includes(e.target.tagName)) return;
      switch (e.code) {
        case 'Space':      e.preventDefault(); this.toggle();           break;
        case 'ArrowRight': e.preventDefault(); this.next();             break;
        case 'ArrowLeft':  e.preventDefault(); this.prev();             break;
        case 'KeyM':       e.preventDefault(); this.toggleMute();       break;
        case 'ArrowUp':
          e.preventDefault();
          this.setVolume(Math.min(1, this.volume + 0.05));
          if (this.els.volumeSlider) this.els.volumeSlider.value = this.volume * 100;
          break;
        case 'ArrowDown':
          e.preventDefault();
          this.setVolume(Math.max(0, this.volume - 0.05));
          if (this.els.volumeSlider) this.els.volumeSlider.value = this.volume * 100;
          break;
      }
    });
  }

  // ----------------------------------------------------------
  // Core playback
  // ----------------------------------------------------------
  async loadSong(song, autoPlay = true) {
    this.currentSong = song;

    // Update player bar UI
    if (this.els.albumArt)  { this.els.albumArt.src = song.cover || 'assets/images/default-cover.jpg'; }
    if (this.els.songTitle) { this.els.songTitle.textContent  = song.title  || 'Unknown Title'; }
    if (this.els.artistName){ this.els.artistName.textContent = song.artist || 'Unknown Artist'; }
    if (this.els.currentTime){ this.els.currentTime.textContent = '0:00'; }
    if (this.els.totalTime){ this.els.totalTime.textContent = song.duration ? this._fmt(song.duration) : '--:--'; }
    if (this.els.progressFill){ this.els.progressFill.style.width = '0%'; }
    if (this.els.playerBar){ this.els.playerBar.classList.add('visible'); }

    // Highlight card
    document.querySelectorAll('.song-card').forEach(c => c.classList.remove('now-playing'));
    const card = document.querySelector(`.song-card[data-id="${song.id}"]`);
    if (card) card.classList.add('now-playing');

    // Update mini player
    const miniArt   = document.getElementById('miniArt');
    const miniTitle = document.getElementById('miniTitle');
    const miniArtist= document.getElementById('miniArtist');
    if (miniArt)    miniArt.src  = song.cover  || 'assets/images/default-cover.jpg';
    if (miniTitle)  miniTitle.textContent  = song.title  || '';
    if (miniArtist) miniArtist.textContent = song.artist || '';

    if (song.audioUrl) {
      this.audio.src = song.audioUrl;
      this.audio.load();
      if (autoPlay) await this.play();
    } else {
      this._showToast('Preview not available for this song • Add your audio URLs', 'warning');
    }

    if (typeof this.onSongChange === 'function') this.onSongChange(song);
  }

  async play() {
    try {
      await this.audio.play();
      this.isPlaying = true;
      this._setPlayIcon('pause');
      this._startRotation();
      cancelAnimationFrame(this.animId);
      this._drawBars();
      if (typeof this.onPlayStateChange === 'function') this.onPlayStateChange(true);
    } catch (err) {
      console.warn('Play failed:', err);
      this.isPlaying = false;
      this._setPlayIcon('play');
    }
  }

  pause() {
    this.audio.pause();
    this.isPlaying = false;
    this._setPlayIcon('play');
    this._stopRotation();
    cancelAnimationFrame(this.animId);
    this._drawIdleBars();
    if (typeof this.onPlayStateChange === 'function') this.onPlayStateChange(false);
  }

  toggle() {
    if (!this.currentSong) return;
    this.isPlaying ? this.pause() : this.play();
  }

  next() {
    if (!this.playlist.length) return;
    if (this.isShuffle) {
      this.currentIndex = Math.floor(Math.random() * this.playlist.length);
    } else {
      this.currentIndex = (this.currentIndex + 1) % this.playlist.length;
    }
    this.loadSong(this.playlist[this.currentIndex]);
  }

  prev() {
    if (!this.playlist.length) return;
    if (this.audio.currentTime > 3) { this.audio.currentTime = 0; return; }
    if (this.isShuffle) {
      this.currentIndex = Math.floor(Math.random() * this.playlist.length);
    } else {
      this.currentIndex = (this.currentIndex - 1 + this.playlist.length) % this.playlist.length;
    }
    this.loadSong(this.playlist[this.currentIndex]);
  }

  _handleEnd() {
    if (this.repeatMode === 'one') {
      this.audio.currentTime = 0; this.play();
    } else if (this.repeatMode === 'all') {
      this.next();
    } else if (this.currentIndex < this.playlist.length - 1) {
      this.next();
    } else {
      this.isPlaying = false;
      this._setPlayIcon('play');
      this._stopRotation();
    }
  }

  setPlaylist(songs) { this.playlist = songs; }

  seek(t) {
    if (!isNaN(t) && isFinite(t))
      this.audio.currentTime = Math.max(0, Math.min(t, this.audio.duration || 0));
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    this.audio.volume = this.isMuted ? 0 : this.volume;
    this._updateVolIcon();
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.audio.volume = this.isMuted ? 0 : this.volume;
    this._updateVolIcon();
  }

  toggleShuffle() {
    this.isShuffle = !this.isShuffle;
    this.els.shuffleBtn?.classList.toggle('active', this.isShuffle);
    this._showToast(this.isShuffle ? '🔀 Shuffle ON' : 'Shuffle OFF');
  }

  toggleRepeat() {
    const modes = ['none','all','one'];
    this.repeatMode = modes[(modes.indexOf(this.repeatMode) + 1) % 3];
    const btn = this.els.repeatBtn;
    if (btn) {
      btn.classList.toggle('active', this.repeatMode !== 'none');
      const icon = btn.querySelector('i');
      if (icon) icon.className = this.repeatMode === 'one' ? 'fas fa-redo-alt' : 'fas fa-redo';
    }
    const labels = { none:'Repeat OFF', all:'🔁 Repeat ALL', one:'🔂 Repeat ONE' };
    this._showToast(labels[this.repeatMode]);
  }

  // ----------------------------------------------------------
  // Helpers
  // ----------------------------------------------------------
  _updateProgress() {
    const { currentTime, duration } = this.audio;
    if (!duration) return;
    const pct = (currentTime / duration) * 100;
    if (this.els.progressFill) this.els.progressFill.style.width = `${pct}%`;
    if (this.els.progressThumb) this.els.progressThumb.style.left = `${pct}%`;
    if (this.els.currentTime)   this.els.currentTime.textContent  = this._fmt(currentTime);
  }

  _setPlayIcon(state) {
    const btn = this.els.playBtn;
    if (!btn) return;
    const icons = {
      play:    '<i class="fas fa-play"></i>',
      pause:   '<i class="fas fa-pause"></i>',
      spinner: '<i class="fas fa-circle-notch fa-spin"></i>',
    };
    btn.innerHTML = icons[state] || icons.play;
  }

  _updateVolIcon() {
    const el = this.els.volumeIcon;
    if (!el) return;
    let ic = 'fa-volume-up';
    if (this.isMuted || this.volume === 0) ic = 'fa-volume-mute';
    else if (this.volume < 0.4) ic = 'fa-volume-down';
    el.innerHTML = `<i class="fas ${ic}"></i>`;
  }

  _startRotation() { this.els.albumArt?.classList.add('rotating'); }
  _stopRotation()  { this.els.albumArt?.classList.remove('rotating'); }

  _fmt(sec) {
    if (!isFinite(sec) || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = String(Math.floor(sec % 60)).padStart(2, '0');
    return `${m}:${s}`;
  }

  _showToast(msg, type = 'info') {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.className   = `toast ${type} show`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
}

// Instantiate on DOM ready
let player;
document.addEventListener('DOMContentLoaded', () => {
  player        = new AudioPlayer();
  window.player = player;
});
