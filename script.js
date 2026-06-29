    // ─── STATE ───
    let sermons = [];
    try { sermons = JSON.parse(localStorage.getItem('cf_sermons') || '[]'); } catch (e) { sermons = []; }
    let currentFilter = 'all';
    let selectedType = 'text';
    let selectedFile = null;

    // ─── ADMIN GATE ───
    // SHA-256 hash of the admin passcode. Default passcode is "change-me-now".
    // Change it: open this file, set YOUR_PASSCODE below, run it through any
    // SHA-256 generator (e.g. https://emn178.github.io/online-tools/sha256.html),
    // and paste the resulting hash here.
    const ADMIN_PASSCODE_HASH = 'e5d78afaeda415a74acbf7006c9bba7b6f373c4a38738486fd70c705964879bf';
    const ADMIN_SESSION_KEY = 'cf_admin_session';

    // In-memory fallback in case the browser blocks localStorage (e.g. some
    // sandboxed preview environments). Login still works for the current
    // page view even if it can't be remembered after a refresh.
    let adminSessionMemory = false;
    try { adminSessionMemory = localStorage.getItem(ADMIN_SESSION_KEY) === '1'; } catch (e) { /* storage unavailable */ }

    function isAdmin() {
      return adminSessionMemory;
    }

    function setAdminSession(value) {
      adminSessionMemory = value;
      try {
        if (value) localStorage.setItem(ADMIN_SESSION_KEY, '1');
        else localStorage.removeItem(ADMIN_SESSION_KEY);
      } catch (e) { /* storage unavailable — session lasts only this page view */ }
    }

    async function sha256Hex(text) {
      const enc = new TextEncoder().encode(text);
      const buf = await crypto.subtle.digest('SHA-256', enc);
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function isAdmin() {
      return localStorage.getItem(ADMIN_SESSION_KEY) === '1';
    }

    function setAdminUI() {
      document.body.classList.toggle('is-admin', isAdmin());
      const navIcon = document.getElementById('navAdminIcon');
      const navBtn = document.getElementById('navAdminBtn');
      const mobileIcon = document.getElementById('navAdminIconMobile');
      const mobileLabel = document.getElementById('navAdminLabelMobile');
      if (isAdmin()) {
        navIcon.className = 'fas fa-unlock';
        navBtn.classList.add('active');
        navBtn.title = 'Log Out';
        if (mobileIcon) mobileIcon.className = 'fas fa-unlock';
        if (mobileLabel) mobileLabel.textContent = 'Log Out';
      } else {
        navIcon.className = 'fas fa-lock';
        navBtn.classList.remove('active');
        navBtn.title = 'Admin Login';
        if (mobileIcon) mobileIcon.className = 'fas fa-lock';
        if (mobileLabel) mobileLabel.textContent = 'Admin Login';
      }
      renderSermons(); // re-render so delete buttons appear/disappear
    }

    function handleAdminBtnClick() {
      if (isAdmin()) {
        if (confirm('Log out of admin mode?')) {
          setAdminSession(false);
          setAdminUI();
          showToast('Logged out of admin mode.', 'success');
        }
      } else {
        openAdminLogin();
      }
    }

    function togglePasscodeVisibility() {
      const input = document.getElementById('adminPasscodeInput');
      const icon = document.getElementById('passcodeEyeIcon');
      if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fas fa-eye-slash';
      } else {
        input.type = 'password';
        icon.className = 'fas fa-eye';
      }
    }

    function openAdminLogin() {
      document.getElementById('adminLoginError').classList.remove('show');
      document.getElementById('adminPasscodeInput').value = '';
      document.getElementById('adminLoginModal').classList.add('open');
      setTimeout(() => document.getElementById('adminPasscodeInput').focus(), 50);
    }

    function closeAdminLogin() {
      document.getElementById('adminLoginModal').classList.remove('open');
    }

    async function attemptAdminLogin() {
      const entered = document.getElementById('adminPasscodeInput').value.trim();
      const hash = await sha256Hex(entered);
      if (hash === ADMIN_PASSCODE_HASH) {
        setAdminSession(true);
        closeAdminLogin();
        setAdminUI();
        showToast('Admin mode unlocked.', 'success');
      } else {
        document.getElementById('adminLoginError').classList.add('show');
      }
    }

    // Seed demo data if empty
    if (sermons.length === 0) {
      sermons = [
        {
          id: 'demo1',
          type: 'text',
          title: 'The God Who Provides',
          speaker: 'Pastor Emmanuel Obi',
          date: '2024-06-02',
          description: 'A message on God\'s faithful provision through every season of life, drawn from Genesis 22 and Philippians 4:19.',
          fileName: 'the-god-who-provides.pdf',
          fileData: null,
          isDemo: true
        },
        {
          id: 'demo2',
          type: 'audio',
          title: 'Walking in the Spirit',
          speaker: 'Pastor Grace Adebayo',
          date: '2024-06-09',
          description: 'An exploration of Galatians 5 and what it truly means to be led by the Holy Spirit in everyday life.',
          fileName: 'walking-in-the-spirit.mp3',
          fileData: null,
          isDemo: true
        },
        {
          id: 'demo3',
          type: 'text',
          title: 'Unshakeable Faith',
          speaker: 'Deacon Samuel Nwosu',
          date: '2024-05-26',
          description: 'Drawing from the book of Job, this sermon unpacks how to remain steadfast when life makes no sense.',
          fileName: 'unshakeable-faith.pdf',
          fileData: null,
          isDemo: true
        }
      ];
      saveSermons();
    }

    function saveSermons() {
      // Only save non-demo sermons' file data (demos have null fileData)
      try {
        localStorage.setItem('cf_sermons', JSON.stringify(sermons));
      } catch (e) {
        showToast('Could not save to this browser\'s storage. Your change will only last for this page view.', 'error');
      }
    }

    // ─── RENDER ───
    function renderSermons() {
      const grid = document.getElementById('sermonGrid');
      const query = document.getElementById('searchInput').value.toLowerCase();
      const sort  = document.getElementById('sortSelect').value;

      let filtered = sermons.filter(s => {
        const matchType = currentFilter === 'all' || s.type === currentFilter;
        const matchQ = !query || s.title.toLowerCase().includes(query) || s.speaker.toLowerCase().includes(query) || (s.description || '').toLowerCase().includes(query);
        return matchType && matchQ;
      });

      if (sort === 'newest') filtered.sort((a,b) => new Date(b.date||0) - new Date(a.date||0));
      else if (sort === 'oldest') filtered.sort((a,b) => new Date(a.date||0) - new Date(b.date||0));
      else if (sort === 'alpha') filtered.sort((a,b) => a.title.localeCompare(b.title));

      updateStats();

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div class="empty-state">
            <i class="fas fa-bible"></i>
            <h3>No sermons found</h3>
            <p>Try a different search term or upload a new sermon.</p>
          </div>`;
        return;
      }

      grid.innerHTML = filtered.map(s => buildCard(s)).join('');

      // Wire up audio players for audio cards
      filtered.filter(s => s.type === 'audio' && s.fileData).forEach(s => {
        const audio = document.getElementById('audio_' + s.id);
        if (audio) {
          try {
            audio.src = dataURLToBlobURL(s.fileData);
          } catch (e) {
            audio.src = s.fileData; // fallback
          }
        }
      });
    }

    function buildCard(s) {
      const isAudio = s.type === 'audio';
      const dateStr = s.date ? new Date(s.date + 'T00:00:00').toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '';

      const audioSection = isAudio ? `
        <div class="card-audio">
          ${s.fileData
            ? `<audio id="audio_${s.id}" controls></audio>`
            : `<p style="font-size:0.75rem; color:#888; text-align:center;"><i class="fas fa-lock" style="margin-right:4px;"></i>Demo — upload your own audio to play</p>`
          }
        </div>` : '';

      return `
        <div class="sermon-card" data-id="${s.id}">
          <div class="card-type-bar ${isAudio ? 'audio-type' : 'text-type'}"></div>
          <div class="card-body">
            <div class="card-meta">
              <span class="card-badge ${isAudio ? 'audio-badge' : 'text-badge'}">
                <i class="fas ${isAudio ? 'fa-headphones' : 'fa-file-pdf'}"></i>
                ${isAudio ? 'Audio' : 'Text'}
              </span>
              <span class="card-date">${dateStr}</span>
            </div>
            <div class="card-title">${escHtml(s.title)}</div>
            <div class="card-speaker"><i class="fas fa-user-tie" style="margin-right:5px; opacity:0.7;"></i>${escHtml(s.speaker)}</div>
            <div class="card-desc">${escHtml(s.description || 'No description provided.')}</div>
            ${audioSection}
          </div>
          <div class="card-actions">
            ${!isAudio ? `
            <button class="btn-download" onclick="viewSermon('${s.id}')">
              <i class="fas fa-book-open"></i>
              Read Online
            </button>` : ''}
            <button class="btn-download" onclick="downloadSermon('${s.id}')">
              <i class="fas fa-download"></i>
              Download ${isAudio ? 'MP3' : 'PDF'}
            </button>
            ${isAdmin() ? `
            <button class="btn-delete" onclick="deleteSermon('${s.id}')" title="Delete">
              <i class="fas fa-trash-alt"></i>
            </button>` : ''}
          </div>
        </div>`;
    }

    function updateStats() {
      document.getElementById('totalCount').textContent = sermons.length;
      document.getElementById('textCount').textContent = sermons.filter(s => s.type === 'text').length;
      document.getElementById('audioCount').textContent = sermons.filter(s => s.type === 'audio').length;
    }

    function escHtml(str) {
      return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // ─── FILTER ───
    function setFilter(filter, btn) {
      currentFilter = filter;
      document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      renderSermons();
    }

    // ─── VIEW ONLINE (no download required) ───
    function dataURLToBlobURL(dataURL) {
      const [header, base64] = dataURL.split(',');
      const mimeMatch = header.match(/data:(.*?);base64/);
      const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return URL.createObjectURL(new Blob([bytes], { type: mime }));
    }

    function viewSermon(id) {
      const s = sermons.find(x => x.id === id);
      if (!s) return;

      if (!s.fileData) {
        showToast('This is a demo sermon. Upload a real PDF to read it online.', 'error');
        return;
      }

      try {
        const blobUrl = dataURLToBlobURL(s.fileData);
        window.open(blobUrl, '_blank');
      } catch (e) {
        showToast('Could not open this file for preview. Try downloading it instead.', 'error');
      }
    }

    // ─── DOWNLOAD ───
    function downloadSermon(id) {
      const s = sermons.find(x => x.id === id);
      if (!s) return;

      if (!s.fileData) {
        showToast('This is a demo sermon. Upload a real file to download.', 'error');
        return;
      }

      const link = document.createElement('a');
      link.href = s.fileData;
      link.download = s.fileName || (s.type === 'audio' ? 'sermon.mp3' : 'sermon.pdf');
      link.click();
      showToast('Download started!', 'success');
    }

    // ─── DELETE ───
    function deleteSermon(id) {
      if (!isAdmin()) { showToast('Admin login required to delete sermons.', 'error'); return; }
      if (!confirm('Remove this sermon from the vault?')) return;
      sermons = sermons.filter(s => s.id !== id);
      saveSermons();
      renderSermons();
      showToast('Sermon removed.', 'success');
    }

    // ─── MODAL ───
    function openModal() {
      if (!isAdmin()) { openAdminLogin(); return; }
      document.getElementById('modalOverlay').classList.add('open');
      document.body.style.overflow = 'hidden';
      resetForm();
    }

    function closeModal() {
      document.getElementById('modalOverlay').classList.remove('open');
      document.body.style.overflow = '';
    }

    function handleOverlayClick(e) {
      if (e.target === document.getElementById('modalOverlay')) closeModal();
    }

    function resetForm() {
      document.getElementById('formTitle').value = '';
      document.getElementById('formSpeaker').value = '';
      document.getElementById('formDate').value = '';
      document.getElementById('formDesc').value = '';
      document.getElementById('fileInput').value = '';
      document.getElementById('fileSelected').classList.remove('visible');
      selectedFile = null;
      selectType('text');
    }

    function selectType(type) {
      selectedType = type;
      document.getElementById('typeText').classList.toggle('selected', type === 'text');
      document.getElementById('typeAudio').classList.toggle('selected', type === 'audio');

      const fi = document.getElementById('fileInput');
      const label = document.getElementById('fileLabel');
      const hint  = document.getElementById('fileAcceptHint');

      if (type === 'audio') {
        fi.accept = '.mp3,audio/*';
        label.textContent = 'Upload Audio File';
        hint.textContent  = 'Accepted: MP3 and audio files';
      } else {
        fi.accept = '.pdf,application/pdf';
        label.textContent = 'Upload PDF File';
        hint.textContent  = 'Accepted: PDF files only';
      }

      // Reset file selection
      fi.value = '';
      selectedFile = null;
      document.getElementById('fileSelected').classList.remove('visible');
    }

    function handleFileSelect(e) {
      const file = e.target.files[0];
      if (!file) return;

      // Validate
      if (selectedType === 'text' && !file.name.match(/\.pdf$/i)) {
        showToast('Please select a PDF file for text sermons.', 'error');
        e.target.value = '';
        return;
      }
      if (selectedType === 'audio' && !file.type.startsWith('audio/')) {
        showToast('Please select an audio file (MP3, etc.).', 'error');
        e.target.value = '';
        return;
      }

      // Size check — 50MB max
      if (file.size > 50 * 1024 * 1024) {
        showToast('File too large. Maximum size is 50MB.', 'error');
        e.target.value = '';
        return;
      }

      selectedFile = file;
      document.getElementById('fileName').textContent = file.name;
      document.getElementById('fileSelected').classList.add('visible');
    }

    // Drag-and-drop
    const fileDrop = document.getElementById('fileDrop');
    fileDrop.addEventListener('dragover', e => { e.preventDefault(); fileDrop.classList.add('dragover'); });
    fileDrop.addEventListener('dragleave', () => fileDrop.classList.remove('dragover'));
    fileDrop.addEventListener('drop', e => {
      e.preventDefault();
      fileDrop.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) {
        document.getElementById('fileInput').files = e.dataTransfer.files;
        handleFileSelect({ target: { files: e.dataTransfer.files, value: '' } });
      }
    });

    // ─── SUBMIT ───
    function submitSermon() {
      if (!isAdmin()) { showToast('Admin login required to upload sermons.', 'error'); closeModal(); return; }
      const title   = document.getElementById('formTitle').value.trim();
      const speaker = document.getElementById('formSpeaker').value.trim();
      const date    = document.getElementById('formDate').value;
      const desc    = document.getElementById('formDesc').value.trim();

      if (!title)   { showToast('Please enter a sermon title.', 'error'); return; }
      if (!speaker) { showToast('Please enter the speaker\'s name.', 'error'); return; }
      if (!selectedFile) { showToast('Please select a file to upload.', 'error'); return; }

      const btn = document.getElementById('submitBtn');
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving…';

      const reader = new FileReader();
      reader.onload = function(e) {
        const sermon = {
          id: 'sermon_' + Date.now(),
          type: selectedType,
          title,
          speaker,
          date,
          description: desc,
          fileName: selectedFile.name,
          fileData: e.target.result,
          isDemo: false
        };

        sermons.unshift(sermon);
        saveSermons();
        renderSermons();
        closeModal();
        showToast('Sermon uploaded successfully!', 'success');

        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-upload"></i> Save Sermon';
      };

      reader.onerror = function() {
        showToast('Failed to read file. Please try again.', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-upload"></i> Save Sermon';
      };

      reader.readAsDataURL(selectedFile);
    }

    // ─── TOAST ───
    function showToast(msg, type = 'success') {
      const toast = document.getElementById('toast');
      const icon  = toast.querySelector('i');
      document.getElementById('toastMsg').textContent = msg;
      icon.className = type === 'success' ? 'fas fa-check-circle' : 'fas fa-exclamation-circle';
      toast.className = 'toast ' + type;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 3200);
    }

    // ─── NAV MOBILE ───
    function toggleMenu() {
      document.getElementById('mobileMenu').classList.toggle('open');
    }

    // ─── INIT ───
    setAdminUI();