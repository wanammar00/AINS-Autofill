function parseCSV(text) {
  const rows = [];
  let cur = '', row = [], inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cur += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { cur += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\r' && next === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; i++; }
      else if (ch === '\n' || ch === '\r') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else { cur += ch; }
    }
  }
  if (cur.length > 0 || row.length > 0) { row.push(cur); rows.push(row); }
  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().replace(/^\uFEFF/, ''));
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].every(c => !c.trim())) continue;
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (rows[i][idx] || '').trim(); });
    if (obj.tajuk) out.push(obj);
  }
  return out;
}

// --- KATALOG 26 LAGU GAYA SPOTIFY ---
const BUILTIN_TRACKS = [
  { id: 'lofi_kl', title: 'Malam Lo-Fi Kuala Lumpur', artist: 'Studio Santai MY', genre: 'Lo-Fi', dur: '2:45', color: 'linear-gradient(135deg,#1db954,#191414)', icon: '🎧', tempo: 78, wave: 'triangle', notes: [261.63,329.63,392.00,493.88,349.23,440.00,523.25,392.00], bass: [130.81,174.61,146.83,196.00] },
  { id: 'lofi_hujan', title: 'Hujan Renyai Di Tingkap', artist: 'Beats Belajar', genre: 'Lo-Fi', dur: '3:12', color: 'linear-gradient(135deg,#3b82f6,#1e1b4b)', icon: '🌧️', tempo: 72, wave: 'triangle', notes: [293.66,349.23,440.00,523.25,392.00,349.23,329.63,293.66], bass: [146.83,110.00,130.81,98.00] },
  { id: 'lofi_kopi', title: 'Kopi Susu & Buku Nota', artist: 'Chill Teh Tarik', genre: 'Lo-Fi', dur: '2:58', color: 'linear-gradient(135deg,#d97706,#451a03)', icon: '☕', tempo: 82, wave: 'triangle', notes: [329.63,392.00,493.88,587.33,493.88,440.00,392.00,329.63], bass: [164.81,130.81,146.83,196.00] },
  { id: 'lofi_tengahmalam', title: 'Fokus Tengah Malam', artist: 'Nilam Lo-Fi Club', genre: 'Lo-Fi', dur: '3:30', color: 'linear-gradient(135deg,#6366f1,#0f172a)', icon: '🌙', tempo: 74, wave: 'sine', notes: [220.00,261.63,329.63,392.00,440.00,392.00,329.63,293.66], bass: [110.00,87.31,98.00,130.81] },
  { id: 'lofi_perpustakaan', title: 'Sudut Perpustakaan Sunyi', artist: 'Pustaka Beats', genre: 'Lo-Fi', dur: '2:50', color: 'linear-gradient(135deg,#0d9488,#134e4a)', icon: '📚', tempo: 76, wave: 'triangle', notes: [349.23,440.00,523.25,659.25,523.25,440.00,392.00,349.23], bass: [174.61,130.81,146.83,196.00] },

  { id: 'melayu_gamelan', title: 'Gamelan Santai Nusantara', artist: 'Warisan Bunyi', genre: 'Melayu', dur: '3:24', color: 'linear-gradient(135deg,#eab308,#713f12)', icon: '🎶', tempo: 72, wave: 'sine', notes: [293.66,329.63,392.00,440.00,523.25,587.33,440.00,392.00], bass: [146.83,196.00,146.83,220.00] },
  { id: 'melayu_seruling', title: 'Seruling Bayu Desa', artist: 'Desa Harmoni', genre: 'Melayu', dur: '3:05', color: 'linear-gradient(135deg,#16a34a,#14532d)', icon: '🎋', tempo: 68, wave: 'sine', notes: [392.00,440.00,523.25,587.33,659.25,587.33,523.25,440.00], bass: [196.00,146.83,164.81,196.00] },
  { id: 'melayu_angklung', title: 'Angklung Senja Melaka', artist: 'Irama Klasik MY', genre: 'Melayu', dur: '2:40', color: 'linear-gradient(135deg,#dc2626,#7f1d1d)', icon: '🪘', tempo: 80, wave: 'triangle', notes: [261.63,293.66,329.63,392.00,440.00,392.00,329.63,293.66], bass: [130.81,164.81,196.00,130.81] },
  { id: 'melayu_zapin', title: 'Zapin Akustik Lembut', artist: 'Nusantara Chill', genre: 'Melayu', dur: '3:18', color: 'linear-gradient(135deg,#9333ea,#3b0764)', icon: '✨', tempo: 88, wave: 'triangle', notes: [329.63,392.00,440.00,493.88,523.25,493.88,440.00,392.00], bass: [164.81,196.00,220.00,164.81] },

  { id: 'piano_hujan', title: 'Hujan Malam & Piano Lembut', artist: 'Nocturne Malaysia', genre: 'Piano', dur: '3:42', color: 'linear-gradient(135deg,#475569,#0f172a)', icon: '🎹', tempo: 66, wave: 'sine', notes: [523.25,659.25,783.99,987.77,880.00,783.99,659.25,587.33], bass: [130.81,110.00,87.31,98.00] },
  { id: 'piano_subuh', title: 'Embun Pagi Piano', artist: 'Ketenangan Jiwa', genre: 'Piano', dur: '3:10', color: 'linear-gradient(135deg,#0284c7,#0c4a6e)', icon: '🌅', tempo: 64, wave: 'sine', notes: [440.00,523.25,659.25,783.99,659.25,587.33,523.25,493.88], bass: [110.00,130.81,146.83,164.81] },
  { id: 'piano_kenangan', title: 'Melodi Kenangan Sekolah', artist: 'Piano Santai', genre: 'Piano', dur: '2:55', color: 'linear-gradient(135deg,#db2777,#500724)', icon: '🎼', tempo: 70, wave: 'sine', notes: [392.00,493.88,587.33,739.99,659.25,587.33,493.88,440.00], bass: [196.00,146.83,164.81,130.81] },
  { id: 'piano_bintang', title: 'Bintang Di Langit Selatan', artist: 'Serenada Malam', genre: 'Piano', dur: '3:28', color: 'linear-gradient(135deg,#4f46e5,#1e1b4b)', icon: '🌠', tempo: 62, wave: 'sine', notes: [349.23,440.00,523.25,698.46,659.25,523.25,440.00,392.00], bass: [174.61,130.81,110.00,146.83] },

  { id: 'jazz_kl', title: 'Kafe Pagi Kuala Lumpur', artist: 'Bukit Bintang Trio', genre: 'Jazz', dur: '3:15', color: 'linear-gradient(135deg,#b45309,#27272a)', icon: '🎷', tempo: 84, wave: 'triangle', notes: [349.23,440.00,523.25,659.25,329.63,392.00,493.88,587.33], bass: [174.61,164.81,146.83,196.00] },
  { id: 'jazz_rhodes', title: 'Piano Elektrik Rhodes', artist: 'Smooth Groove MY', genre: 'Jazz', dur: '3:02', color: 'linear-gradient(135deg,#ea580c,#431407)', icon: '🎸', tempo: 86, wave: 'triangle', notes: [293.66,349.23,440.00,523.25,587.33,523.25,440.00,392.00], bass: [146.83,196.00,130.81,174.61] },
  { id: 'jazz_senja', title: 'Senja Di Kota', artist: 'Lounge Santai', genre: 'Jazz', dur: '2:48', color: 'linear-gradient(135deg,#be185d,#1f2937)', icon: '🌆', tempo: 80, wave: 'sine', notes: [329.63,392.00,493.88,622.25,587.33,493.88,392.00,329.63], bass: [164.81,123.47,146.83,196.00] },

  { id: 'alam_pantai', title: 'Bayu Pantai Terengganu', artist: 'Alam Semula Jadi', genre: 'Alam', dur: '4:00', color: 'linear-gradient(135deg,#06b6d4,#164e63)', icon: '🌊', tempo: 60, wave: 'sine', notes: [587.33,739.99,880.00,1174.66,987.77,880.00,739.99,659.25], bass: [146.83,110.00,123.47,98.00] },
  { id: 'alam_hutan', title: 'Bunyi Alam Hutan Tropika', artist: 'Taman Negara Ambient', genre: 'Alam', dur: '4:15', color: 'linear-gradient(135deg,#15803d,#052e16)', icon: '🌿', tempo: 64, wave: 'sine', notes: [392.00,493.88,587.33,783.99,659.25,587.33,493.88,440.00], bass: [196.00,164.81,130.81,146.83] },
  { id: 'alam_airterjun', title: 'Air Terjun Chamang', artist: 'Rimba Tenang', genre: 'Alam', dur: '3:50', color: 'linear-gradient(135deg,#0d9488,#042f2e)', icon: '💧', tempo: 58, wave: 'sine', notes: [523.25,587.33,659.25,783.99,880.00,783.99,659.25,587.33], bass: [130.81,146.83,164.81,196.00] },
  { id: 'alam_kinabalu', title: 'Kabus Pagi Kinabalu', artist: 'Borneo Breeze', genre: 'Alam', dur: '3:35', color: 'linear-gradient(135deg,#2563eb,#172554)', icon: '🏔️', tempo: 62, wave: 'sine', notes: [440.00,493.88,587.33,659.25,783.99,659.25,587.33,493.88], bass: [110.00,146.83,164.81,196.00] },

  { id: 'klasik_bach', title: 'Muzik Fokus Klasik (Baroque)', artist: 'Simfoni Belajar', genre: 'Klasik', dur: '3:20', color: 'linear-gradient(135deg,#7c3aed,#2e1065)', icon: '🎻', tempo: 96, wave: 'triangle', notes: [329.63,392.00,493.88,659.25,587.33,493.88,392.00,329.63], bass: [164.81,130.81,146.83,196.00] },
  { id: 'klasik_mozart', title: 'Sonata Minda Cerdas', artist: 'Klasik Akademik', genre: 'Klasik', dur: '3:08', color: 'linear-gradient(135deg,#9f1239,#4c0519)', icon: '🎺', tempo: 100, wave: 'triangle', notes: [261.63,329.63,392.00,523.25,493.88,392.00,329.63,293.66], bass: [130.81,196.00,164.81,130.81] },
  { id: 'klasik_cello', title: 'Alunan Cello Tenang', artist: 'Orkestra Kamar', genre: 'Klasik', dur: '3:45', color: 'linear-gradient(135deg,#854d0e,#422006)', icon: '🪕', tempo: 70, wave: 'sine', notes: [196.00,246.94,293.66,392.00,369.99,293.66,246.94,220.00], bass: [98.00,123.47,146.83,98.00] },

  { id: 'synth_dream', title: 'Bintang Malam & Sintesis', artist: 'Cyber Santai', genre: 'Synth', dur: '3:14', color: 'linear-gradient(135deg,#ec4899,#311042)', icon: '🌌', tempo: 90, wave: 'sawtooth', notes: [220.00,261.63,329.63,440.00,392.00,329.63,293.66,246.94], bass: [110.00,87.31,130.81,98.00] },
  { id: 'synth_anime', title: 'Langit Musim Panas (Anime Chill)', artist: 'Tokyo Lofi', genre: 'Synth', dur: '2:52', color: 'linear-gradient(135deg,#f43f5e,#1e1b4b)', icon: '🌸', tempo: 88, wave: 'triangle', notes: [392.00,440.00,493.88,587.33,659.25,587.33,493.88,440.00], bass: [196.00,164.81,146.83,196.00] },
  { id: 'synth_pixel', title: 'Pengembaraan Pixel 8-Bit', artist: 'Retro Arcade', genre: 'Synth', dur: '2:36', color: 'linear-gradient(135deg,#10b981,#064e3b)', icon: '🎮', tempo: 104, wave: 'square', notes: [261.63,329.63,392.00,523.25,392.00,329.63,293.66,392.00], bass: [130.81,164.81,196.00,130.81] }
];

let customAudioTracks = []; // { id, title, artist, genre: 'MP3 Saya', dur, color, icon, url }
let currentGenre = 'Semua';
let searchQuery = '';
let favTrackIds = [];
let isShuffle = false;
let isAutoNext = true;

let popupAudioCtx = null;
let popupMusicTimer = null;
let popupMasterGain = null;
let htmlAudioEl = new Audio();

function getAllTracks() {
  return [...customAudioTracks, ...BUILTIN_TRACKS];
}

function stopPopupAudio() {
  if (popupMusicTimer) {
    clearInterval(popupMusicTimer);
    popupMusicTimer = null;
  }
  try { htmlAudioEl.pause(); } catch (e) {}
}

function playTrackObject(track, vol) {
  stopPopupAudio();
  if (!track) return;

  if (track.url) {
    htmlAudioEl.src = track.url;
    htmlAudioEl.volume = Math.max(0.05, Math.min(1, vol));
    htmlAudioEl.play().catch(() => {});
    htmlAudioEl.onended = () => {
      if (isAutoNext) playRelativeTrack(1);
    };
    return;
  }

  try {
    if (!popupAudioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      popupAudioCtx = new AudioCtx();
    }
    if (popupAudioCtx.state === 'suspended') popupAudioCtx.resume();
    popupMasterGain = popupAudioCtx.createGain();
    popupMasterGain.gain.value = Math.max(0.01, vol * 0.25);
    popupMasterGain.connect(popupAudioCtx.destination);

    let step = 0;
    const intervalMs = Math.round((60 / track.tempo) * 1000);
    const tick = () => {
      if (!popupAudioCtx) return;
      const now = popupAudioCtx.currentTime;
      const osc = popupAudioCtx.createOscillator();
      const g = popupAudioCtx.createGain();
      osc.type = track.wave;
      osc.frequency.setValueAtTime(track.notes[step % track.notes.length], now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.45, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + (intervalMs / 1000) * 1.4);
      osc.connect(g);
      g.connect(popupMasterGain);
      osc.start(now);
      osc.stop(now + (intervalMs / 1000) * 1.5);

      if (step % 2 === 0) {
        const bOsc = popupAudioCtx.createOscillator();
        const bG = popupAudioCtx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(track.bass[(step / 2) % track.bass.length], now);
        bG.gain.setValueAtTime(0.001, now);
        bG.gain.exponentialRampToValueAtTime(0.55, now + 0.08);
        bG.gain.exponentialRampToValueAtTime(0.001, now + (intervalMs / 1000) * 1.9);
        bOsc.connect(bG);
        bG.connect(popupMasterGain);
        bOsc.start(now);
        bOsc.stop(now + (intervalMs / 1000) * 2.0);
      }
      step++;
    };
    tick();
    popupMusicTimer = setInterval(tick, intervalMs);
  } catch (e) {}
}

function applyDarkTheme(isDark) {
  document.body.classList.toggle('dark', Boolean(isDark));
  const quickBtn = document.getElementById('quickDarkBtn');
  if (quickBtn) quickBtn.textContent = isDark ? '☀️' : '🌙';
}

function updateNowPlayingBar(s) {
  const all = getAllTracks();
  const tr = all.find(t => t.id === s.musicTrack) || all[0];
  document.getElementById('npArt').style.background = tr.color;
  document.getElementById('npArt').textContent = tr.icon;
  document.getElementById('npTitle').textContent = tr.title;
  document.getElementById('npArtist').textContent = tr.artist + (s.musicPlaying ? ' • Sedang Main ♪' : ' • Dijeda');
  document.getElementById('btnPlayPause').textContent = s.musicPlaying ? '⏸' : '▶';
  const liked = favTrackIds.includes(tr.id);
  const favBtn = document.getElementById('npFavBtn');
  favBtn.textContent = liked ? '❤️' : '♡';
  favBtn.classList.toggle('liked', liked);
}

function renderTrackList(activeId, isPlaying) {
  const box = document.getElementById('trackListBox');
  const q = searchQuery.trim().toLowerCase();
  const filtered = getAllTracks().filter(t => {
    if (currentGenre === 'Fav' && !favTrackIds.includes(t.id)) return false;
    if (currentGenre !== 'Semua' && currentGenre !== 'Fav' && t.genre !== currentGenre) return false;
    if (!q) return true;
    return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.genre.toLowerCase().includes(q);
  });

  if (!filtered.length) {
    box.innerHTML = '<div style="padding:16px; text-align:center; font-size:12px; color:var(--sub);">Tiada lagu sepadan ditemui. Cuba kata kunci lain.</div>';
    return;
  }

  box.innerHTML = '';
  filtered.forEach(tr => {
    const isCur = tr.id === activeId;
    const isFav = favTrackIds.includes(tr.id);
    const row = document.createElement('div');
    row.className = 'track-item' + (isCur && isPlaying ? ' playing' : '');
    row.innerHTML = `
      <div class="track-art" style="background:${tr.color};">${isCur && isPlaying ? '🔊' : tr.icon}</div>
      <div class="track-meta">
        <div class="track-title">${tr.title}</div>
        <div class="track-sub">${tr.artist} • ${tr.genre}</div>
      </div>
      <span class="track-dur">${tr.dur}</span>
      <button type="button" class="fav-btn ${isFav ? 'liked' : ''}" data-fav="${tr.id}">${isFav ? '❤️' : '♡'}</button>
    `;
    row.addEventListener('click', (e) => {
      if (e.target && e.target.dataset && e.target.dataset.fav) {
        const fid = e.target.dataset.fav;
        if (favTrackIds.includes(fid)) favTrackIds = favTrackIds.filter(x => x !== fid);
        else favTrackIds.push(fid);
        saveSettings({ favTracks: favTrackIds }, false);
        return;
      }
      saveSettings({ musicTrack: tr.id, musicPlaying: true }, true);
    });
    box.appendChild(row);
  });
}

function saveSettings(patch, triggerAudio = false) {
  chrome.storage.local.get(['ainsSettings'], (res) => {
    const next = Object.assign({
      darkMode: false,
      darkPortal: false,
      musicPlaying: false,
      musicTrack: 'lofi_kl',
      musicVolume: 0.45,
      bgTabMusic: true,
      defaultStar: '5',
      favTracks: []
    }, res.ainsSettings || {}, patch);

    favTrackIds = Array.isArray(next.favTracks) ? next.favTracks : [];

    chrome.storage.local.set({ ainsSettings: next }, () => {
      applyDarkTheme(next.darkMode);
      updateNowPlayingBar(next);
      renderTrackList(next.musicTrack, next.musicPlaying);

      if (next.musicPlaying && triggerAudio) {
        const tr = getAllTracks().find(t => t.id === next.musicTrack) || getAllTracks()[0];
        playTrackObject(tr, next.musicVolume);
      } else if (!next.musicPlaying) {
        stopPopupAudio();
      }

      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0] && tabs[0].url && tabs[0].url.includes('ains.moe.gov.my')) {
          chrome.tabs.sendMessage(tabs[0].id, { action: 'SYNC_SETTINGS' }).catch(() => {});
        }
      });
    });
  });
}

function playRelativeTrack(step) {
  chrome.storage.local.get(['ainsSettings'], (res) => {
    const s = res.ainsSettings || {};
    const list = getAllTracks();
    const curIdx = list.findIndex(t => t.id === (s.musicTrack || 'lofi_kl'));
    let nextIdx = 0;
    if (isShuffle && list.length > 1) {
      nextIdx = Math.floor(Math.random() * list.length);
    } else {
      nextIdx = (curIdx + step + list.length) % list.length;
    }
    saveSettings({ musicTrack: list[nextIdx].id, musicPlaying: true }, true);
  });
}

function loadSettingsUI() {
  chrome.storage.local.get(['ainsSettings'], (res) => {
    const s = Object.assign({
      darkMode: false,
      darkPortal: false,
      musicPlaying: false,
      musicTrack: 'lofi_kl',
      musicVolume: 0.45,
      bgTabMusic: true,
      defaultStar: '5',
      favTracks: []
    }, res.ainsSettings || {});

    favTrackIds = Array.isArray(s.favTracks) ? s.favTracks : [];
    applyDarkTheme(s.darkMode);
    document.getElementById('optDarkMode').checked = Boolean(s.darkMode);
    document.getElementById('optDarkPortal').checked = Boolean(s.darkPortal);
    const pct = Math.round((typeof s.musicVolume === 'number' ? s.musicVolume : 0.45) * 100);
    document.getElementById('musicVolume').value = pct;
    document.getElementById('volLabel').textContent = pct + '%';
    document.getElementById('optBgTabMusic').checked = s.bgTabMusic !== false;
    document.getElementById('optDefaultStar').value = s.defaultStar || '5';

    updateNowPlayingBar(s);
    renderTrackList(s.musicTrack, s.musicPlaying);

    if (s.musicPlaying) {
      const tr = getAllTracks().find(t => t.id === s.musicTrack) || getAllTracks()[0];
      playTrackObject(tr, s.musicVolume);
    }
  });
}

// Navigation Tabs
function switchTab(tabName) {
  ['tabMainBtn', 'tabMusicBtn', 'tabSettingsBtn'].forEach(id => document.getElementById(id).classList.remove('active'));
  ['panelMain', 'panelMusic', 'panelSettings'].forEach(id => document.getElementById(id).classList.remove('active'));
  if (tabName === 'main') {
    document.getElementById('tabMainBtn').classList.add('active');
    document.getElementById('panelMain').classList.add('active');
  } else if (tabName === 'music') {
    document.getElementById('tabMusicBtn').classList.add('active');
    document.getElementById('panelMusic').classList.add('active');
  } else {
    document.getElementById('tabSettingsBtn').classList.add('active');
    document.getElementById('panelSettings').classList.add('active');
  }
}

document.getElementById('tabMainBtn').addEventListener('click', () => switchTab('main'));
document.getElementById('tabMusicBtn').addEventListener('click', () => switchTab('music'));
document.getElementById('tabSettingsBtn').addEventListener('click', () => switchTab('settings'));

// Search & Genre Filter Listeners
document.getElementById('musicSearchInput').addEventListener('input', (e) => {
  searchQuery = e.target.value;
  document.getElementById('clearMusicSearch').style.display = searchQuery ? 'block' : 'none';
  chrome.storage.local.get(['ainsSettings'], (res) => {
    const s = res.ainsSettings || {};
    renderTrackList(s.musicTrack || 'lofi_kl', Boolean(s.musicPlaying));
  });
});

document.getElementById('clearMusicSearch').addEventListener('click', () => {
  searchQuery = '';
  document.getElementById('musicSearchInput').value = '';
  document.getElementById('clearMusicSearch').style.display = 'none';
  chrome.storage.local.get(['ainsSettings'], (res) => {
    const s = res.ainsSettings || {};
    renderTrackList(s.musicTrack || 'lofi_kl', Boolean(s.musicPlaying));
  });
});

document.getElementById('genrePills').addEventListener('click', (e) => {
  const btn = e.target.closest('.pill-chip');
  if (!btn) return;
  document.querySelectorAll('.pill-chip').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentGenre = btn.dataset.genre;
  chrome.storage.local.get(['ainsSettings'], (res) => {
    const s = res.ainsSettings || {};
    renderTrackList(s.musicTrack || 'lofi_kl', Boolean(s.musicPlaying));
  });
});

// Mini Player Controls
document.getElementById('btnPlayPause').addEventListener('click', () => {
  chrome.storage.local.get(['ainsSettings'], (res) => {
    const s = res.ainsSettings || {};
    saveSettings({ musicPlaying: !s.musicPlaying }, !s.musicPlaying);
  });
});
document.getElementById('btnPrevTrack').addEventListener('click', () => playRelativeTrack(-1));
document.getElementById('btnNextTrack').addEventListener('click', () => playRelativeTrack(1));
document.getElementById('btnShuffle').addEventListener('click', (e) => {
  isShuffle = !isShuffle;
  e.currentTarget.classList.toggle('active-mode', isShuffle);
});
document.getElementById('btnAutoNext').addEventListener('click', (e) => {
  isAutoNext = !isAutoNext;
  e.currentTarget.classList.toggle('active-mode', isAutoNext);
});
document.getElementById('npFavBtn').addEventListener('click', () => {
  chrome.storage.local.get(['ainsSettings'], (res) => {
    const s = res.ainsSettings || {};
    const cid = s.musicTrack || 'lofi_kl';
    if (favTrackIds.includes(cid)) favTrackIds = favTrackIds.filter(x => x !== cid);
    else favTrackIds.push(cid);
    saveSettings({ favTracks: favTrackIds }, false);
  });
});

document.getElementById('musicVolume').addEventListener('input', (e) => {
  const pct = parseInt(e.target.value, 10);
  document.getElementById('volLabel').textContent = pct + '%';
  const vol = pct / 100;
  htmlAudioEl.volume = Math.max(0.05, Math.min(1, vol));
  if (popupMasterGain && popupAudioCtx) {
    popupMasterGain.gain.setTargetAtTime(Math.max(0.01, vol * 0.25), popupAudioCtx.currentTime, 0.05);
  }
  saveSettings({ musicVolume: vol }, false);
});

// Upload Custom MP3 / Audio files
document.getElementById('mp3Upload').addEventListener('change', (e) => {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  files.forEach((file, idx) => {
    const url = URL.createObjectURL(file);
    const id = 'custom_' + Date.now() + '_' + idx;
    customAudioTracks.unshift({
      id,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Fail MP3 Saya',
      genre: 'MP3 Saya',
      dur: 'MP3',
      color: 'linear-gradient(135deg,#10b981,#065f46)',
      icon: '💿',
      url
    });
  });
  saveSettings({ musicTrack: customAudioTracks[0].id, musicPlaying: true }, true);
});

// Dark Mode & Settings Toggles
document.getElementById('quickDarkBtn').addEventListener('click', () => {
  const nextDark = !document.body.classList.contains('dark');
  document.getElementById('optDarkMode').checked = nextDark;
  saveSettings({ darkMode: nextDark });
});
document.getElementById('optDarkMode').addEventListener('change', (e) => saveSettings({ darkMode: e.target.checked }));
document.getElementById('optDarkPortal').addEventListener('change', (e) => saveSettings({ darkPortal: e.target.checked }));
document.getElementById('optBgTabMusic').addEventListener('change', (e) => saveSettings({ bgTabMusic: e.target.checked }));
document.getElementById('optDefaultStar').addEventListener('change', (e) => saveSettings({ defaultStar: e.target.value }));

// Main Automation Controls
function updateUI() {
  chrome.storage.local.get(['records', 'ainsState', 'submittedTitles'], (res) => {
    const subCount = Array.isArray(res.submittedTitles) ? res.submittedTitles.length : 0;
    const dupEl = document.getElementById('dupCountInfo');
    if (dupEl) dupEl.textContent = 'Rekod sejarah dilindungi: ' + subCount;
    const recs = res.records && res.records.length ? res.records : DEFAULT_RECORDS;
    document.getElementById('totalCount').textContent = recs.length + ' rekod';
    const st = res.ainsState;
    if (st) {
      document.getElementById('statusBox').textContent = st.message || 'Sedia.';
      if (st.currentIndex && !document.activeElement.isEqualNode(document.getElementById('startIdx'))) {
        document.getElementById('startIdx').value = st.currentIndex;
      }
      if (st.waitSec && !document.activeElement.isEqualNode(document.getElementById('waitSec'))) {
        document.getElementById('waitSec').value = st.waitSec;
      }
    }
  });
}

document.getElementById('csvFile').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const parsed = parseCSV(ev.target.result);
    if (!parsed.length) {
      alert('Fail CSV kosong atau format lajur tidak sah.');
      return;
    }
    chrome.storage.local.set({
      records: parsed,
      ainsState: { running: false, currentIndex: 1, message: 'Berjaya muat naik ' + parsed.length + ' rekod daripada ' + file.name }
    }, updateUI);
  };
  reader.readAsText(file, 'UTF-8');
});

document.getElementById('btnReset').addEventListener('click', () => {
  chrome.storage.local.set({
    records: DEFAULT_RECORDS,
    ainsState: { running: false, currentIndex: 1, message: 'Set semula kepada ' + DEFAULT_RECORDS.length + ' rekod asal.' }
  }, updateUI);
});

document.getElementById('btnTemplate').addEventListener('click', () => {
  const csvContent = "\uFEFFsumber,kategori,jenis,bahasa,tajuk,tahun,penulis,pautan,platform,mukasurat,kulit,bintang,rumusan,pengajaran\n" +
    'Sumber Digital,Laman Sesawang,Laman Web,Bahasa Melayu,"Tajuk Artikel Anda Di Sini",2025,"Nama Penulis",https://www.contoh.gov.my,"Nama Platform",1,,5,"Tulis rumusan ringkas di sini.","Tulis pengajaran di sini."\n';
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'template_rekod_ains.csv';
  a.click();
});

document.getElementById('btnStart').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url || !tab.url.includes('ains.moe.gov.my')) {
    document.getElementById('statusBox').textContent = 'Sila buka halaman portal ains.moe.gov.my terlebih dahulu!';
    return;
  }
  const startIndex = Math.max(1, parseInt(document.getElementById('startIdx').value || '1', 10));
  const waitSec = Math.max(10, parseInt(document.getElementById('waitSec').value || '180', 10));
  const skipDup = document.getElementById('skipDup').checked;

  chrome.storage.local.get(['records'], (res) => {
    const recs = res.records && res.records.length ? res.records : DEFAULT_RECORDS;
    const state = {
      running: true,
      phase: 'CHECK',
      currentIndex: startIndex,
      waitSec: waitSec,
      skipDup: skipDup,
      lastSubmitTime: 0,
      sentCount: 0,
      message: 'Memulakan pada rekod #' + startIndex + '...'
    };
    chrome.storage.local.set({ records: recs, ainsState: state }, () => {
      updateUI();
      chrome.tabs.sendMessage(tab.id, { action: 'START' }).catch(() => {
        chrome.tabs.reload(tab.id);
      });
    });
  });
});

document.getElementById('btnStop').addEventListener('click', async () => {
  chrome.storage.local.get(['ainsState'], (res) => {
    const st = res.ainsState || {};
    st.running = false;
    st.message = 'Dihentikan oleh pengguna pada rekod #' + (st.currentIndex || 1);
    chrome.storage.local.set({ ainsState: st }, updateUI);
  });
});

document.getElementById('btnClearHistory').addEventListener('click', () => {
  chrome.storage.local.set({ submittedTitles: [] }, updateUI);
});

loadSettingsUI();
setInterval(updateUI, 1500);
updateUI();
