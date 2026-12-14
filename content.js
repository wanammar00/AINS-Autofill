(function () {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function normTitle(t) {
    return (t || '').toString().trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function setNativeValue(el, value) {
    const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  // Klik elemen Vue dengan urutan Pointer + Mouse + .click() pada bekas butang/pautan
  function smartClick(el) {
    if (!el) return false;
    const target = el.closest('button, a, [role="button"], [role="option"], [role="menuitem"], label') ||
                   (el.tagName === 'SPAN' || el.tagName === 'SVG' || el.tagName === 'PATH' ? el.parentElement : el) || el;
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = target.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const opts = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy, button: 0, buttons: 1 };
    try {
      if (typeof target.focus === 'function') target.focus();
      target.dispatchEvent(new PointerEvent('pointerdown', opts));
      target.dispatchEvent(new MouseEvent('mousedown', opts));
      target.dispatchEvent(new PointerEvent('pointerup', opts));
      target.dispatchEvent(new MouseEvent('mouseup', opts));
      if (typeof target.click === 'function') {
        target.click();
      } else {
        target.dispatchEvent(new MouseEvent('click', opts));
      }
    } catch (e) {}
    return true;
  }

  function findActionButton(textRegex) {
    const btns = Array.from(document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"], div[class*="cursor-pointer"], div[class*="btn"]'))
      .filter((el) => {
        if (!isVisible(el)) return false;
        if (el.id === 'ains-auto-banner' || el.closest('#ains-auto-banner')) return false;
        if (el.disabled || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('disabled')) return false;
        const txt = (el.innerText || el.value || el.textContent || '').replace(/\s+/g, ' ').trim();
        return textRegex.test(txt);
      });
    // Utamakan elemen <button> atau <a> yang paling bawah/kanan (butang utama borang)
    btns.sort((a, b) => {
      const aTag = (a.tagName === 'BUTTON' || a.tagName === 'A') ? 0 : 1;
      const bTag = (b.tagName === 'BUTTON' || b.tagName === 'A') ? 0 : 1;
      if (aTag !== bTag) return aTag - bTag;
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      if (Math.abs(ra.top - rb.top) > 10) return rb.top - ra.top;
      return rb.left - ra.left;
    });
    return btns[0] || null;
  }

  function findLeafByText(regex) {
    const all = Array.from(document.querySelectorAll('a, button, div, span, p, h1, h2, h3, h4, h5, li, label, td, th'));
    const matches = all.filter((el) => {
      if (!isVisible(el)) return false;
      if (el.id === 'ains-auto-banner' || el.closest('#ains-auto-banner')) return false;
      const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      return regex.test(txt);
    });
    matches.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
    return matches[0] || null;
  }

  // --- PEMINTAS RANGKAIAN AUTOMATIK (TANGKAP SEMUA TAJUK REKOD DARI API AINS) ---
  function extractTitlesFromJson(obj, outSet, depth = 0) {
    if (!obj || depth > 7) return;
    if (Array.isArray(obj)) {
      for (const item of obj) extractTitlesFromJson(item, outSet, depth + 1);
      return;
    }
    if (typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'string' && /^(title|tajuk|book_title|material_title|name)$/i.test(k) && v.trim().length > 4) {
          outSet.add(normTitle(v));
        } else if (typeof v === 'object') {
          extractTitlesFromJson(v, outSet, depth + 1);
        }
      }
    }
  }

  function getSavedTitles() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['submittedTitles'], (res) => {
        resolve(Array.isArray(res.submittedTitles) ? res.submittedTitles : []);
      });
    });
  }

  async function addManySubmittedTitles(newSet) {
    if (!newSet || newSet.size === 0) return;
    const list = await getSavedTitles();
    let changed = false;
    for (const nt of newSet) {
      if (nt && !list.includes(nt)) {
        list.push(nt);
        changed = true;
      }
    }
    if (changed) {
      await new Promise((resolve) => chrome.storage.local.set({ submittedTitles: list }, resolve));
    }
  }

  async function recordSubmittedTitle(title) {
    const nt = normTitle(title);
    if (!nt) return;
    const s = new Set([nt]);
    await addManySubmittedTitles(s);
  }

  // Pintas fetch & XHR supaya setiap kali Senarai Rekod dimuatkan, semua tajuk disimpan automatik
  try {
    const origFetch = window.fetch;
    window.fetch = async function (...args) {
      const res = await origFetch.apply(this, args);
      try {
        const clone = res.clone();
        const ct = clone.headers.get('content-type') || '';
        if (ct.includes('json')) {
          clone.json().then((data) => {
            const s = new Set();
            extractTitlesFromJson(data, s);
            if (s.size > 0) addManySubmittedTitles(s);
          }).catch(() => {});
        }
      } catch (e) {}
      return res;
    };
  } catch (e) {}

  function isTitleVisibleInResults(nt) {
    const els = Array.from(document.querySelectorAll('td, th, h1, h2, h3, h4, h5, p, span, div, li, a'))
      .filter((el) => {
        if (!isVisible(el)) return false;
        if (el.id === 'ains-auto-banner' || el.closest('#ains-auto-banner')) return false;
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return false;
        const txt = normTitle(el.innerText || '');
        return txt.includes(nt) && txt.length < nt.length + 120;
      });
    return els.length > 0;
  }

  function findSearchBox() {
    return Array.from(document.querySelectorAll('input')).find(
      (el) => isVisible(el) && /Cari tajuk/i.test(el.placeholder || '')
    ) || null;
  }

  async function isDuplicateTitle(tajuk, idx, total) {
    const nt = normTitle(tajuk);
    if (!nt) return false;

    // Lapis 1: Semak memori sejarah tempatan
    const saved = await getSavedTitles();
    if (saved.includes(nt)) {
      return true;
    }

    // Lapis 2: Semak terus pada halaman Senarai Rekod Bacaan (jika kotak carian wujud di skrin)
    const searchBox = findSearchBox();
    if (searchBox) {
      if (isTitleVisibleInResults(nt)) {
        await recordSubmittedTitle(tajuk);
        return true;
      }

      updateBanner(`[#${idx}/${total}] Semak senarai rekod: "${tajuk}"...`);
      if (normTitle(searchBox.value) !== nt) {
        setNativeValue(searchBox, tajuk);
      }

      await sleep(450);
      let foundOnScreen = false;
      const pollStart = Date.now();
      while (Date.now() - pollStart < 1600) {
        if (isTitleVisibleInResults(nt)) {
          foundOnScreen = true;
          break;
        }
        if (/Tiada rekod|No records found/i.test(document.body.innerText || '')) {
          break;
        }
        await sleep(150);
      }

      if (foundOnScreen) {
        await recordSubmittedTitle(tajuk);
        return true;
      }

      // Tidak perlu mengosongkan kotak carian supaya halaman tidak memuat semula rangka (skeleton) sebelum klik + Tambah Rekod
    }

    return false;
  }

  // --- PEMBANTU BORANG ---
  function getStep1Dropdowns() {
    const nativeSels = Array.from(document.querySelectorAll('select')).filter(isVisible);
    if (nativeSels.length >= 3) return nativeSels;

    const customBoxes = Array.from(document.querySelectorAll('div, button, input, span'))
      .filter((el) => {
        if (!isVisible(el)) return false;
        if (el.closest('#ains-auto-banner')) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width < 110 || rect.height < 26 || rect.height > 70) return false;
        const txt = (el.innerText || el.value || el.placeholder || '').trim();
        return /^-?\s*Sila pilih\s*-?$/i.test(txt);
      });

    const unique = [];
    for (const box of customBoxes) {
      if (!unique.some((u) => u.contains(box) || box.contains(u))) {
        unique.push(box);
      }
    }
    unique.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    return unique;
  }

  function isOnFormStep1() {
    return getStep1Dropdowns().length >= 3 ||
           /Kategori dan Jenis/i.test(document.body.innerText || '');
  }

  async function pickStep1Option(boxEl, optionText, fieldName) {
    const target = (optionText || '').trim().toLowerCase();

    if (boxEl.tagName === 'SELECT') {
      const waitOptStart = Date.now();
      while (Date.now() - waitOptStart < 8000) {
        const validOpts = Array.from(boxEl.options).filter((o) => o.value && !/sila pilih/i.test(o.text));
        if (validOpts.length > 0) break;
        await sleep(300);
      }

      const validOpts = Array.from(boxEl.options).filter((o) => o.value && !/sila pilih/i.test(o.text));
      const shortLang = target.replace(/^bahasa\s+/i, '').trim();
      let chosen = validOpts.find((o) => o.text.trim().toLowerCase() === target) ||
                   validOpts.find((o) => o.text.trim().toLowerCase().includes(target) || target.includes(o.text.trim().toLowerCase())) ||
                   (shortLang ? validOpts.find((o) => o.text.trim().toLowerCase().includes(shortLang)) : null);

      if (!chosen && fieldName === 'Jenis Bahan' && validOpts.length > 0) {
        chosen = validOpts[0];
      }

      if (chosen) {
        chosen.selected = true;
        boxEl.selectedIndex = chosen.index;
        boxEl.value = chosen.value;
        boxEl.dispatchEvent(new Event('input', { bubbles: true }));
        boxEl.dispatchEvent(new Event('change', { bubbles: true }));
        boxEl.dispatchEvent(new Event('blur', { bubbles: true }));
        return true;
      }
      const avail = validOpts.map((o) => o.text.trim()).join(', ');
      throw new Error(`Pilihan "${optionText}" tiada dalam ${fieldName} (Pilihan ada: ${avail || 'kosong'}).`);
    }

    smartClick(boxEl);
    await sleep(900);

    const items = Array.from(document.querySelectorAll('[role="option"], [role="menuitem"], li, div, span, p, a'))
      .filter((el) => {
        if (!isVisible(el)) return false;
        if (el.closest('#ains-auto-banner')) return false;
        if (el === boxEl || boxEl.contains(el)) return false;
        const t = (el.innerText || el.textContent || '').trim().toLowerCase();
        return t === target;
      });
    items.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);

    if (items[0]) {
      smartClick(items[0]);
      await sleep(800);
      return true;
    }

    const partial = Array.from(document.querySelectorAll('[role="option"], li, div, span'))
      .filter((el) => {
        if (!isVisible(el) || el.closest('#ains-auto-banner') || el === boxEl || boxEl.contains(el)) return false;
        const t = (el.innerText || el.textContent || '').trim().toLowerCase();
        return t.length > 0 && t.length < 60 && t.includes(target);
      });
    partial.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
    if (partial[0]) {
      smartClick(partial[0]);
      await sleep(800);
      return true;
    }

    throw new Error(`Pilihan "${optionText}" tidak muncul untuk ${fieldName}.`);
  }

  function findTambahRekodButton() {
    const candidates = Array.from(document.querySelectorAll('button, a, [role="button"], div, span'))
      .filter((el) => {
        if (!isVisible(el)) return false;
        if (el.id === 'ains-auto-banner' || el.closest('#ains-auto-banner')) return false;
        if (el.disabled || el.getAttribute('aria-disabled') === 'true' || el.classList.contains('disabled')) return false;
        const anchor = el.closest('a');
        if (anchor && /\/web\/dashboard/i.test(anchor.getAttribute('href') || '')) return false;
        const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
        if (/Bacaan Baru/i.test(txt)) return false;
        return /^(\+\s*)?Tambah Rekod(\s+Lagi)?$/i.test(txt);
      });
    candidates.sort((a, b) => {
      const aLagi = /Tambah Rekod Lagi/i.test(a.innerText || '') ? 0 : 1;
      const bLagi = /Tambah Rekod Lagi/i.test(b.innerText || '') ? 0 : 1;
      if (aLagi !== bLagi) return aLagi - bLagi;
      const aBtn = (a.tagName === 'BUTTON' || a.tagName === 'A') ? 0 : 1;
      const bBtn = (b.tagName === 'BUTTON' || b.tagName === 'A') ? 0 : 1;
      if (aBtn !== bBtn) return aBtn - bBtn;
      return (a.innerText || '').length - (b.innerText || '').length;
    });
    return candidates[0] || null;
  }

  function hasDailyLimit() {
    return /Had rekod harian telah dicapai/i.test(document.body.innerText || '');
  }

  async function waitForCond(fn, timeoutMs = 45000, label = 'elemen') {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const { state } = await getState();
      if (!state || !state.running) throw new Error('STOPPED');
      if (hasDailyLimit()) throw new Error('DAILY_LIMIT');
      const res = fn();
      if (res) return res;
      await sleep(700);
    }
    throw new Error(`Tamat masa menunggu ${label} (URL: ${location.pathname})`);
  }

  function getState() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['records', 'ainsState'], (res) => {
        const recs = res.records && res.records.length ? res.records : DEFAULT_RECORDS;
        resolve({ records: recs, state: res.ainsState });
      });
    });
  }

  function saveState(state) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ ainsState: state }, resolve);
    });
  }

  function updateBanner(text, running = true) {
    let box = document.getElementById('ains-auto-banner');
    if (!box) {
      box = document.createElement('div');
      box.id = 'ains-auto-banner';
      Object.assign(box.style, {
        position: 'fixed', bottom: '16px', right: '16px', zIndex: '999999',
        background: '#1e1b4b', color: '#fff', padding: '10px 14px',
        borderRadius: '8px', fontSize: '13px', fontFamily: 'Segoe UI, sans-serif',
        boxShadow: '0 4px 12px rgba(0,0,0,0.25)', maxWidth: '420px', lineHeight: '1.4'
      });
      document.body.appendChild(box);
    }
    box.style.background = running ? '#1e1b4b' : '#7f1d1d';
    box.textContent = 'AINS Auto v35: ' + text;
  }

  
  // --- MOD GELAP PORTAL & PEMAIN MUZIK LATAR (WEB AUDIO API - BEBAS CSP) ---
  let bgAudioCtx = null;
  let bgMusicTimer = null;
  let bgCurrentTrack = null;
  let bgMasterGain = null;

  const TRACKS = {
    lofi_kl: { tempo: 78, wave: 'triangle', notes: [261.63,329.63,392.00,493.88,349.23,440.00,523.25,392.00], bass: [130.81,174.61,146.83,196.00] },
    lofi_hujan: { tempo: 72, wave: 'triangle', notes: [293.66,349.23,440.00,523.25,392.00,349.23,329.63,293.66], bass: [146.83,110.00,130.81,98.00] },
    lofi_kopi: { tempo: 82, wave: 'triangle', notes: [329.63,392.00,493.88,587.33,493.88,440.00,392.00,329.63], bass: [164.81,130.81,146.83,196.00] },
    lofi_tengahmalam: { tempo: 74, wave: 'sine', notes: [220.00,261.63,329.63,392.00,440.00,392.00,329.63,293.66], bass: [110.00,87.31,98.00,130.81] },
    lofi_perpustakaan: { tempo: 76, wave: 'triangle', notes: [349.23,440.00,523.25,659.25,523.25,440.00,392.00,349.23], bass: [174.61,130.81,146.83,196.00] },
    melayu_gamelan: { tempo: 72, wave: 'sine', notes: [293.66,329.63,392.00,440.00,523.25,587.33,440.00,392.00], bass: [146.83,196.00,146.83,220.00] },
    melayu_seruling: { tempo: 68, wave: 'sine', notes: [392.00,440.00,523.25,587.33,659.25,587.33,523.25,440.00], bass: [196.00,146.83,164.81,196.00] },
    melayu_angklung: { tempo: 80, wave: 'triangle', notes: [261.63,293.66,329.63,392.00,440.00,392.00,329.63,293.66], bass: [130.81,164.81,196.00,130.81] },
    melayu_zapin: { tempo: 88, wave: 'triangle', notes: [329.63,392.00,440.00,493.88,523.25,493.88,440.00,392.00], bass: [164.81,196.00,220.00,164.81] },
    piano_hujan: { tempo: 66, wave: 'sine', notes: [523.25,659.25,783.99,987.77,880.00,783.99,659.25,587.33], bass: [130.81,110.00,87.31,98.00] },
    piano_subuh: { tempo: 64, wave: 'sine', notes: [440.00,523.25,659.25,783.99,659.25,587.33,523.25,493.88], bass: [110.00,130.81,146.83,164.81] },
    piano_kenangan: { tempo: 70, wave: 'sine', notes: [392.00,493.88,587.33,739.99,659.25,587.33,493.88,440.00], bass: [196.00,146.83,164.81,130.81] },
    piano_bintang: { tempo: 62, wave: 'sine', notes: [349.23,440.00,523.25,698.46,659.25,523.25,440.00,392.00], bass: [174.61,130.81,110.00,146.83] },
    jazz_kl: { tempo: 84, wave: 'triangle', notes: [349.23,440.00,523.25,659.25,329.63,392.00,493.88,587.33], bass: [174.61,164.81,146.83,196.00] },
    jazz_rhodes: { tempo: 86, wave: 'triangle', notes: [293.66,349.23,440.00,523.25,587.33,523.25,440.00,392.00], bass: [146.83,196.00,130.81,174.61] },
    jazz_senja: { tempo: 80, wave: 'sine', notes: [329.63,392.00,493.88,622.25,587.33,493.88,392.00,329.63], bass: [164.81,123.47,146.83,196.00] },
    alam_pantai: { tempo: 60, wave: 'sine', notes: [587.33,739.99,880.00,1174.66,987.77,880.00,739.99,659.25], bass: [146.83,110.00,123.47,98.00] },
    alam_hutan: { tempo: 64, wave: 'sine', notes: [392.00,493.88,587.33,783.99,659.25,587.33,493.88,440.00], bass: [196.00,164.81,130.81,146.83] },
    alam_airterjun: { tempo: 58, wave: 'sine', notes: [523.25,587.33,659.25,783.99,880.00,783.99,659.25,587.33], bass: [130.81,146.83,164.81,196.00] },
    alam_kinabalu: { tempo: 62, wave: 'sine', notes: [440.00,493.88,587.33,659.25,783.99,659.25,587.33,493.88], bass: [110.00,146.83,164.81,196.00] },
    klasik_bach: { tempo: 96, wave: 'triangle', notes: [329.63,392.00,493.88,659.25,587.33,493.88,392.00,329.63], bass: [164.81,130.81,146.83,196.00] },
    klasik_mozart: { tempo: 100, wave: 'triangle', notes: [261.63,329.63,392.00,523.25,493.88,392.00,329.63,293.66], bass: [130.81,196.00,164.81,130.81] },
    klasik_cello: { tempo: 70, wave: 'sine', notes: [196.00,246.94,293.66,392.00,369.99,293.66,246.94,220.00], bass: [98.00,123.47,146.83,98.00] },
    synth_dream: { tempo: 90, wave: 'sawtooth', notes: [220.00,261.63,329.63,440.00,392.00,329.63,293.66,246.94], bass: [110.00,87.31,130.81,98.00] },
    synth_anime: { tempo: 88, wave: 'triangle', notes: [392.00,440.00,493.88,587.33,659.25,587.33,493.88,440.00], bass: [196.00,164.81,146.83,196.00] },
    synth_pixel: { tempo: 104, wave: 'square', notes: [261.63,329.63,392.00,523.25,392.00,329.63,293.66,392.00], bass: [130.81,164.81,196.00,130.81] },
    lofi: { tempo: 78, wave: 'triangle', notes: [261.63,329.63,392.00,493.88,349.23,440.00,523.25,392.00], bass: [130.81,174.61,146.83,196.00] }
  };

  document.addEventListener('pointerdown', () => {
    if (bgAudioCtx && bgAudioCtx.state === 'suspended') {
      bgAudioCtx.resume().catch(() => {});
    }
  }, { passive: true });

  function stopBgMusic() {
    if (bgMusicTimer) {
      clearInterval(bgMusicTimer);
      bgMusicTimer = null;
    }
    bgCurrentTrack = null;
  }

  function startBgMusic(trackId, volume = 0.35) {
    const cfg = TRACKS[trackId] || TRACKS.lofi;
    if (bgCurrentTrack === trackId && bgMusicTimer) {
      if (bgMasterGain && bgAudioCtx) {
        bgMasterGain.gain.setTargetAtTime(Math.max(0.01, volume * 0.25), bgAudioCtx.currentTime, 0.05);
      }
      return;
    }
    stopBgMusic();
    try {
      if (!bgAudioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        bgAudioCtx = new AudioCtx();
      }
      if (bgAudioCtx.state === 'suspended') bgAudioCtx.resume();
      bgMasterGain = bgAudioCtx.createGain();
      bgMasterGain.gain.value = Math.max(0.01, volume * 0.25);
      bgMasterGain.connect(bgAudioCtx.destination);

      bgCurrentTrack = trackId;
      let step = 0;
      const intervalMs = Math.round((60 / cfg.tempo) * 1000);

      const playStep = () => {
        if (!bgAudioCtx || bgAudioCtx.state === 'suspended') return;
        const now = bgAudioCtx.currentTime;
        const osc = bgAudioCtx.createOscillator();
        const noteGain = bgAudioCtx.createGain();
        osc.type = cfg.wave;
        osc.frequency.setValueAtTime(cfg.notes[step % cfg.notes.length], now);

        noteGain.gain.setValueAtTime(0.001, now);
        noteGain.gain.exponentialRampToValueAtTime(0.45, now + 0.06);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + (intervalMs / 1000) * 1.4);

        osc.connect(noteGain);
        noteGain.connect(bgMasterGain);
        osc.start(now);
        osc.stop(now + (intervalMs / 1000) * 1.5);

        if (step % 2 === 0) {
          const bOsc = bgAudioCtx.createOscillator();
          const bGain = bgAudioCtx.createGain();
          bOsc.type = 'sine';
          bOsc.frequency.setValueAtTime(cfg.bass[(step / 2) % cfg.bass.length], now);
          bGain.gain.setValueAtTime(0.001, now);
          bGain.gain.exponentialRampToValueAtTime(0.55, now + 0.08);
          bGain.gain.exponentialRampToValueAtTime(0.001, now + (intervalMs / 1000) * 1.9);
          bOsc.connect(bGain);
          bGain.connect(bgMasterGain);
          bOsc.start(now);
          bOsc.stop(now + (intervalMs / 1000) * 2.0);
        }
        step++;
      };

      playStep();
      bgMusicTimer = setInterval(playStep, intervalMs);
    } catch (e) {}
  }

  function applyPortalTheme(settings) {
    const darkPortal = Boolean(settings && settings.darkPortal);
    let styleTag = document.getElementById('ains-auto-dark-style');
    if (darkPortal) {
      if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'ains-auto-dark-style';
        styleTag.textContent = `
          html { filter: invert(0.9) hue-rotate(180deg) !important; background: #0f172a !important; }
          img, video, svg, #ains-auto-banner { filter: invert(1) hue-rotate(180deg) !important; }
        `;
        document.head.appendChild(styleTag);
      }
    } else if (styleTag) {
      styleTag.remove();
    }
  }

  function syncSettingsFromStorage() {
    chrome.storage.local.get(['ainsSettings'], (res) => {
      const s = res.ainsSettings || {};
      applyPortalTheme(s);
      if (s.musicPlaying && s.bgTabMusic !== false) {
        startBgMusic(s.musicTrack || 'lofi', typeof s.musicVolume === 'number' ? s.musicVolume : 0.4);
      } else {
        stopBgMusic();
      }
    });
  }

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.ainsSettings) {
      syncSettingsFromStorage();
    }
  });

  let isWorking = false;

  async function runLoop() {
    if (isWorking) return;
    isWorking = true;

    try {
      while (true) {
        const { records, state } = await getState();
        if (!state || !state.running) break;

        if (hasDailyLimit()) {
          state.running = false;
          state.message = 'BERHENTI: Had rekod harian (50/hari) telah dicapai. Sambung esok dari #' + state.currentIndex;
          await saveState(state);
          updateBanner(state.message, false);
          break;
        }

        if (state.currentIndex > records.length) {
          state.running = false;
          state.message = 'SELESAI! Semua ' + records.length + ' rekod telah diproses.';
          await saveState(state);
          updateBanner(state.message, true);
          break;
        }

        const idx = state.currentIndex;
        const row = records[idx - 1];
        const tajuk = (row.tajuk || '').trim();
        const sumber = (row.sumber || 'Sumber Digital').trim();

        // FASA 1: Semak Senarai Rekod & Anti-Duplikasi
        if (state.phase === 'CHECK') {
          if (state.skipDup) {
            // Jika pengguna memulakan dari halaman borang (/web/new-record-*) dan belum berada di Senarai Rekod,
            // semak memori dahulu; jika tiada dalam memori dan kotak carian tiada di skrin, pergi ke Senarai Rekod Bacaan sekali untuk semak senarai sebenar!
            const saved = await getSavedTitles();
            const nt = normTitle(tajuk);
            if (saved.includes(nt)) {
              state.currentIndex = idx + 1;
              state.phase = 'CHECK';
              state.message = `[#${idx}] Sudah ada dalam rekod, dilangkau pantas.`;
              await saveState(state);
              updateBanner(state.message);
              await sleep(60);
              continue;
            }

            if (!findSearchBox() && !location.pathname.includes('/web/student-record-list')) {
              const listMenu = findLeafByText(/Senarai Rekod/i);
              if (listMenu) {
                updateBanner(`[#${idx}] Membuka Senarai Rekod untuk menyemak duplikasi...`);
                smartClick(listMenu);
                await sleep(2200);
              }
            }

            state.message = `[#${idx}/${records.length}] Menyemak duplikasi: ${tajuk}`;
            await saveState(state);
            updateBanner(state.message);

            const dup = await isDuplicateTitle(tajuk, idx, records.length);
            if (dup) {
              state.currentIndex = idx + 1;
              state.phase = 'CHECK';
              state.message = `[#${idx}] Sudah ada dalam senarai rekod, dilangkau.`;
              await saveState(state);
              updateBanner(state.message);
              await sleep(80);
              continue;
            }
          }
          state.phase = 'WAIT_AND_OPEN';
          await saveState(state);
        }

        // FASA 2: Tunggu tempoh bertenang & klik "+ Tambah Rekod" / "Tambah Rekod Lagi"
        if (state.phase === 'WAIT_AND_OPEN') {
          if (state.lastSubmitTime > 0) {
            const waitMs = (state.waitSec || 180) * 1000;
            while (true) {
              const latest = (await getState()).state;
              if (!latest || !latest.running) return;
              const leftSec = Math.ceil((waitMs - (Date.now() - state.lastSubmitTime)) / 1000);
              if (leftSec <= 0) break;
              const msg = `[#${idx}/${records.length}] Menunggu ${leftSec}s sebelum mengisi...`;
              updateBanner(msg);
              if (leftSec % 5 === 0) {
                latest.message = msg;
                await saveState(latest);
              }
              await sleep(1000);
            }
          }

          state.phase = 'FILL';
          state.message = `[#${idx}/${records.length}] Membuka borang ${sumber}...`;
          await saveState(state);
          updateBanner(state.message);

          const wantDigital = /digital/i.test(sumber);
          const targetPath = wantDigital ? '/web/new-record-digital' : '/web/new-record-book';

          if (!location.pathname.includes(targetPath) || !isOnFormStep1()) {
            for (let openTry = 0; openTry < 5; openTry++) {
              if (location.pathname.includes(targetPath) && isOnFormStep1()) break;

              if (!location.pathname.includes('/web/new-record-')) {
                const addBtn = findTambahRekodButton();
                if (addBtn && openTry < 2) {
                  updateBanner(`[#${idx}] Menekan "+ Tambah Rekod" (cubaan ${openTry + 1})...`);
                  smartClick(addBtn);
                  await sleep(1500);
                } else {
                  const topMenuNew = findLeafByText(/^Tambah Rekod Bacaan Baru$/i);
                  if (topMenuNew) {
                    updateBanner(`[#${idx}] Membuka melalui Tambah Rekod Bacaan Baru...`);
                    smartClick(topMenuNew);
                    await sleep(1500);
                  }
                }
              }

              if (location.pathname.includes('/web/new-record-') && !location.pathname.includes(targetPath)) {
                const srcTab = findActionButton(wantDigital ? /^Sumber Digital$/i : /^Buku\s*\/\s*e-Buku$/i) ||
                               findLeafByText(wantDigital ? /^Sumber Digital$/i : /^Buku\s*\/\s*e-Buku$/i);
                if (srcTab) {
                  updateBanner(`[#${idx}] Memilih tab ${sumber}...`);
                  smartClick(srcTab);
                  await sleep(1400);
                }
              }
              await sleep(400);
            }
          }
        }

        // FASA 3: Isi Borang 4 Langkah & Hantar
        if (state.phase === 'FILL') {
          const wantDigital = /digital/i.test(sumber);
          const targetPath = wantDigital ? '/web/new-record-digital' : '/web/new-record-book';

          if (!location.pathname.includes(targetPath)) {
            for (let t = 0; t < 4; t++) {
              if (location.pathname.includes(targetPath)) break;
              const addBtn = findTambahRekodButton();
              if (addBtn && !location.pathname.includes('/web/new-record-')) {
                smartClick(addBtn);
                await sleep(1500);
              }
              const srcTab = findActionButton(wantDigital ? /^Sumber Digital$/i : /^Buku\s*\/\s*e-Buku$/i) ||
                             findLeafByText(wantDigital ? /^Sumber Digital$/i : /^Buku\s*\/\s*e-Buku$/i);
              if (srcTab) {
                smartClick(srcTab);
                await sleep(1500);
              } else {
                await sleep(700);
              }
            }
          }

          await waitForCond(() => isOnFormStep1(), 25000, 'borang Langkah 1');

          state.message = `[#${idx}/${records.length}] Langkah 1/4: Kategori & Jenis...`;
          await saveState(state);
          updateBanner(state.message);

          await waitForCond(() => getStep1Dropdowns().length >= 3, 25000, '3 kotak pilihan (- Sila pilih -)');

          // Langkah 1: Pilih 3 kotak dan tekan butang "Seterusnya ->"
          for (let s1Try = 0; s1Try < 4; s1Try++) {
            const d1 = getStep1Dropdowns();
            if (d1.length < 3) break;

            await pickStep1Option(d1[0], row.kategori, 'Kategori Bahan');
            await sleep(700);

            const d2 = getStep1Dropdowns();
            if (d2[1]) {
              await pickStep1Option(d2[1], row.jenis, 'Jenis Bahan');
              await sleep(700);
            }

            const d3 = getStep1Dropdowns();
            if (d3[2]) {
              await pickStep1Option(d3[2], row.bahasa, 'Bahasa');
              await sleep(700);
            }

            const next1 = await waitForCond(() => findActionButton(/Seterusnya/i), 10000, 'butang Seterusnya (1)');
            updateBanner(`[#${idx}/${records.length}] Menekan Seterusnya (Langkah 1)...`);
            smartClick(next1);
            await sleep(1600);

            if (getStep1Dropdowns().length < 3) break;
          }

          // Langkah 2: Maklumat Bacaan (6 medan wajib)
          state.message = `[#${idx}/${records.length}] Langkah 2/4: Maklumat Bacaan...`;
          await saveState(state);
          updateBanner(state.message);

          const inputs = await waitForCond(() => {
            const vis = Array.from(document.querySelectorAll('input')).filter(
              (el) => isVisible(el) &&
                     !['file', 'hidden', 'checkbox', 'radio', 'search'].includes((el.type || '').toLowerCase()) &&
                     !/Cari tajuk/i.test(el.placeholder || '')
            );
            return vis.length >= 3 ? vis : null;
          }, 25000, 'medan input Langkah 2');

          if (inputs[0].value.trim()) {
            throw new Error('Borang tidak kosong (mungkin rekod lama). Dihentikan demi keselamatan.');
          }

          const vals = [row.tajuk, row.tahun, row.penulis, row.pautan, row.platform, row.mukasurat];
          for (let k = 0; k < Math.min(inputs.length, vals.length); k++) {
            let v = (vals[k] || '').trim();
            if (!v) continue;
            if ((inputs[k].type || '').toLowerCase() === 'number') {
              v = v.replace(/\D/g, '');
            }
            setNativeValue(inputs[k], v);
            await sleep(250);
          }

          const next2 = await waitForCond(() => findActionButton(/Seterusnya/i), 15000, 'butang Seterusnya (2)');
          smartClick(next2);
          await sleep(1500);

          // Langkah 3: Penilaian & Rumusan
          state.message = `[#${idx}/${records.length}] Langkah 3/4: Penilaian & Rumusan...`;
          await saveState(state);
          updateBanner(state.message);

          const textareas = await waitForCond(() => {
            const vis = Array.from(document.querySelectorAll('textarea')).filter(isVisible);
            return vis.length >= 2 ? vis : null;
          }, 25000, 'ruangan Rumusan & Pengajaran');

          const userSettings = await new Promise((r) => chrome.storage.local.get(['ainsSettings'], (res) => r(res.ainsSettings || {})));
          const starCount = parseInt(userSettings.defaultStar || row.bintang || '5', 10);

          async function clickRatingStars() {
            const ratingLabel = findLeafByText(/^Penilaian/i);
            if (ratingLabel) {
              ratingLabel.scrollIntoView({ block: 'center', behavior: 'instant' });
              await sleep(250);
            }

            // Cari baris yang mengandungi teks "Belum dinilai" atau berada di bawah label "Penilaian"
            const unratedEl = findLeafByText(/Belum dinilai/i);
            let candidates = [];
            if (unratedEl && unratedEl.parentElement) {
              candidates = Array.from(unratedEl.parentElement.querySelectorAll('svg, button, span, i, div'))
                .filter((el) => {
                  if (!isVisible(el) || el === unratedEl || el.contains(unratedEl)) return false;
                  const r = el.getBoundingClientRect();
                  return r.width >= 10 && r.width <= 45 && r.height >= 10 && r.height <= 45;
                });
            }

            if (candidates.length < 5) {
              const taTop = textareas[0].getBoundingClientRect().top;
              const labTop = ratingLabel ? ratingLabel.getBoundingClientRect().top - 10 : taTop - 180;
              candidates = Array.from(document.querySelectorAll('svg, button, span, i'))
                .filter((el) => {
                  if (!isVisible(el) || el.closest('#ains-auto-banner')) return false;
                  const r = el.getBoundingClientRect();
                  if (r.width < 10 || r.width > 42 || r.height < 10 || r.height > 42) return false;
                  return r.top >= labTop && r.bottom <= taTop + 10;
                });
            }

            // Buang elemen induk yang bertindih supaya hanya 5 ikon bintang sebenar kekal
            const uniqueStars = [];
            for (const el of candidates) {
              if (!uniqueStars.some((u) => u.contains(el) || el.contains(u))) {
                uniqueStars.push(el);
              }
            }
            uniqueStars.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);

            if (starCount > 0 && uniqueStars.length >= starCount) {
              const targetStar = uniqueStars[Math.min(starCount - 1, uniqueStars.length - 1)];
              smartClick(targetStar);
              await sleep(400);
            }
          }

          await clickRatingStars();

          setNativeValue(textareas[0], (row.rumusan || '').trim());
          await sleep(350);
          setNativeValue(textareas[1], (row.pengajaran || '').trim());
          await sleep(500);

          for (let s3Try = 0; s3Try < 3; s3Try++) {
            const next3 = await waitForCond(() => findActionButton(/Seterusnya/i), 15000, 'butang Seterusnya (3)');
            smartClick(next3);
            await sleep(1600);
            if (findLeafByText(/saya sahkan maklumat/i)) break;
            // Jika masih di Langkah 3 (contohnya bintang belum daftar), klik bintang sekali lagi
            await clickRatingStars();
          }

          // Langkah 4: Semakan & Hantar (termasuk Langkah 5 / 4)
          state.message = `[#${idx}/${records.length}] Langkah 4/4: Semakan & Hantar...`;
          await saveState(state);
          updateBanner(state.message);

          const confirmLab = await waitForCond(() => findLeafByText(/saya sahkan maklumat/i), 15000, 'kotak pengesahan');
          smartClick(confirmLab);
          await sleep(500);

          const cb = Array.from(document.querySelectorAll('input[type="checkbox"]')).find(isVisible) || document.querySelector('input[type="checkbox"]');
          if (cb && !cb.checked) {
            cb.click();
            cb.dispatchEvent(new Event('change', { bubbles: true }));
            await sleep(500);
          }

          const submitBtn = await waitForCond(() => {
            const btn = findActionButton(/^(Hantar Rekod|Hantar|Simpan|Sahkan)$/i) ||
                        findActionButton(/(Hantar|Simpan|Sahkan|Seterusnya)/i);
            return (btn && !/Sebelum/i.test((btn.innerText || '').trim())) ? btn : null;
          }, 15000, 'butang Hantar di Langkah 4');
          smartClick(submitBtn);
          await sleep(1300);

          if (/Langkah\s*5\s*\/\s*4/i.test(document.body.innerText || '')) {
            const step5Btn = findActionButton(/^(Hantar Rekod|Hantar|Simpan|Sahkan)$/i) ||
                             findActionButton(/(Hantar|Simpan|Sahkan|Seterusnya)/i);
            if (step5Btn && !/Sebelum/i.test((step5Btn.innerText || '').trim())) {
              smartClick(step5Btn);
              await sleep(1300);
            }
          }

          let lastStep5Click = 0;
          await waitForCond(() => {
            if (/Terima kasih! Rekod anda telah dihantar|Berjaya|Rekod telah disimpan/i.test(document.body.innerText || '')) return true;
            if (location.href.includes('/web/student-record-list')) return true;
            const dlgBtn = findLeafByText(/^(Ya|Hantar|Hantar Rekod|OK|Sahkan)$/i);
            if (dlgBtn && dlgBtn.closest('.swal2-container, [role="dialog"], .modal')) {
              smartClick(dlgBtn);
            }
            if (/Langkah\s*5\s*\/\s*4/i.test(document.body.innerText || '') && Date.now() - lastStep5Click > 4000) {
              const btn5 = findActionButton(/(Hantar|Simpan|Sahkan|Seterusnya)/i);
              if (btn5 && !/Sebelum/i.test((btn5.innerText || '').trim())) {
                lastStep5Click = Date.now();
                smartClick(btn5);
              }
            }
            return false;
          }, 90000, 'pengesahan penghantaran');
          window.scrollTo({ top: 0, behavior: 'instant' });

          await recordSubmittedTitle(tajuk);

          state.sentCount = (state.sentCount || 0) + 1;
          state.lastSubmitTime = Date.now();
          state.currentIndex = idx + 1;
          state.phase = 'CHECK';
          state.message = `[#${idx}] Berjaya dihantar! (Jumlah sesi ini: ${state.sentCount})`;
          await saveState(state);
          updateBanner(state.message);
          await sleep(1500);
        }
      }
    } catch (err) {
      const { state } = await getState();
      if (state) {
        state.running = false;
        if (err.message === 'DAILY_LIMIT') {
          state.message = 'BERHENTI: Had rekod harian (50/hari) telah dicapai. Sambung esok dari #' + state.currentIndex;
        } else if (err.message === 'STOPPED') {
          state.message = 'Dihentikan pada rekod #' + state.currentIndex;
        } else {
          state.message = 'RALAT #' + state.currentIndex + ': ' + err.message;
        }
        await saveState(state);
        updateBanner(state.message, false);
      }
    } finally {
      isWorking = false;
    }
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.action === 'START') { syncSettingsFromStorage(); runLoop(); }
    if (msg && msg.action === 'SYNC_SETTINGS') { syncSettingsFromStorage(); }
  });

  const initBanner = () => {
    syncSettingsFromStorage();
    getState().then(({ state }) => {
      if (state && state.running) {
        updateBanner(state.message || 'Menyambung proses...');
        runLoop();
      } else {
        updateBanner('Sedia (Semakan Duplikasi Aktif). Tekan "Mula Hantar Rekod" di atas.', true);
      }
    });
  };

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(initBanner, 1000);
  } else {
    window.addEventListener('load', () => setTimeout(initBanner, 1000));
  }
})();
