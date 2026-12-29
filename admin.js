
const $ = s => document.querySelector(s);
const cfg = window.MASTI_CONFIG || {};

const configured =
  cfg.SUPABASE_URL &&
  cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_URL.includes('PASTE_') &&
  !cfg.SUPABASE_ANON_KEY.includes('PASTE_');

const sb = configured && window.supabase
  ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
  : null;

let currentUser = null;
let allVideos = [];

if (!sb) {
  $('#setupWarning').hidden = false;
  $('#loginForm').querySelector('button').disabled = true;
}

function msg(id, t) {
  $(id).textContent = t;
}

function safe(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function getYtId(url = '') {
  try {
    let u = new URL(url);

    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1);
    if (u.searchParams.get('v')) return u.searchParams.get('v');

    let m = u.pathname.match(/\/embed\/([^/]+)/);
    return m ? m[1] : '';
  } catch {
    return '';
  }
}

// LIVE B2 UPLOAD PROGRESS SYSTEM

async function uploadFile(file, folder) {
  if (!file) return null;

  const status = $('#saveStatus');

  const formatSize = bytes => {
    if (bytes < 1024 * 1024) {
      return (bytes / 1024).toFixed(1) + ' KB';
    }
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  status.textContent = 'Preparing upload...';

  const ext = (file.name.split('.').pop() || 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const { data, error } = await sb.functions.invoke(
    'mbtv-b2-upload',
    {
      body: {
        action: 'prepare-upload',
        folder,
        extension: ext
      }
    }
  );

  if (error) {
    throw new Error('Upload preparation: ' + error.message);
  }

  if (
    !data?.uploadUrl ||
    !data?.fileName ||
    !data?.authorizationToken
  ) {
    throw new Error('B2 upload details missing.');
  }

  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const startTime = Date.now();

    xhr.open('POST', data.uploadUrl);

    xhr.setRequestHeader(
      'Authorization',
      data.authorizationToken
    );

    xhr.setRequestHeader(
      'X-Bz-File-Name',
      encodeURIComponent(data.fileName)
    );

    xhr.setRequestHeader(
      'Content-Type',
      file.type || 'application/octet-stream'
    );

    xhr.setRequestHeader(
      'X-Bz-Content-Sha1',
      'do_not_verify'
    );

    xhr.upload.onprogress = event => {
      if (!event.lengthComputable) return;

      const uploaded = event.loaded;
      const total = event.total;
      const percent = Math.min(
        100,
        Math.round((uploaded / total) * 100)
      );

      const elapsed = (Date.now() - startTime) / 1000;
      const speed = elapsed > 0 ? uploaded / elapsed : 0;
      const remaining = speed > 0
        ? (total - uploaded) / speed
        : 0;

      status.textContent =
        'Uploading: ' + percent + '% | ' +
        formatSize(uploaded) + ' / ' +
        formatSize(total) +
        ' | Remaining: ' +
        formatSize(total - uploaded) +
        ' | Speed: ' + formatSize(speed) + '/sec' +
        ' | Time left: ' +
        Math.ceil(remaining) + ' sec';
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        status.textContent = 'Upload complete: 100%';
        resolve('b2:' + data.fileName);
      } else {
        reject(new Error(
          'B2 Error ' + xhr.status + ': ' + xhr.responseText
        ));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during B2 upload.'));
    };

    xhr.onabort = () => {
      reject(new Error('Upload cancelled.'));
    };

    xhr.send(file);
  });
}

async function loadAdmin() {
  const { data, error } = await sb
    .from('videos')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    msg('#saveStatus', error.message);
    return;
  }

  allVideos = data || [];

  $('#adminList').innerHTML = allVideos.map(v => `
    <article class="admin-item">
      <div>
        <b>${safe(v.title)}</b>
        <small>
          ${safe(v.category)} ·
          ${v.published ? 'Published' : 'Draft'} ·
          ${v.youtube_id ? 'YouTube' : 'Uploaded file'}
        </small>
      </div>
      <div class="admin-actions">
        <button data-edit="${safe(v.id)}">Edit</button>
        <button data-delete="${safe(v.id)}">Delete</button>
      </div>
    </article>
  `).join('') || '<p>No videos added yet.</p>';

  document.querySelectorAll('[data-edit]').forEach(b => {
    b.onclick = () => editVideo(b.dataset.edit);
  });

  document.querySelectorAll('[data-delete]').forEach(b => {
    b.onclick = () => deleteVideo(b.dataset.delete);
  });
}

function editVideo(id) {
  const v = allVideos.find(x => x.id === id);
  if (!v) return;

  $('#videoId').value = v.id;
  $('#title').value = v.title;
  $('#description').value = v.description || '';
  $('#category').value = v.category;
  $('#published').checked = v.published;
  $('#sourceType').value = v.youtube_id ? 'youtube' : 'file';

  toggleSource();

  $('#youtubeUrl').value = v.youtube_id
    ? `https://www.youtube.com/watch?v=${v.youtube_id}`
    : '';

  $('#saveBtn').textContent = 'Save Changes';
  $('#cancelEdit').hidden = false;

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteVideo(id) {
  if (!confirm('Is video ko delete karna hai?')) return;

  const { error } = await sb.from('videos').delete().eq('id', id);

  if (error) {
    msg('#saveStatus', error.message);
    return;
  }

  await loadAdmin();
}

function resetForm() {
  $('#videoForm').reset();
  $('#videoId').value = '';
  $('#saveBtn').textContent = 'Publish Video';
  $('#cancelEdit').hidden = true;
  toggleSource();
}

function toggleSource() {
  const yt = $('#sourceType').value === 'youtube';
  $('#fileFields').hidden = yt;
  $('#youtubeFields').hidden = !yt;
}

$('#sourceType').onchange = toggleSource;
$('#cancelEdit').onclick = resetForm;

$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  if (!sb) return;

  msg('#loginStatus', 'Signing in…');

  const { data, error } = await sb.auth.signInWithPassword({
    email: $('#email').value,
    password: $('#password').value
  });

  if (error) {
    msg('#loginStatus', error.message);
    return;
  }

  currentUser = data.user;
  $('#loginForm').hidden = true;
  $('#forgotBox').hidden = true;
  $('#manager').hidden = false;

  await loadAdmin();
};

$('#logoutBtn').onclick = async () => {
  await sb.auth.signOut();
  currentUser = null;
  $('#manager').hidden = true;
  $('#loginForm').hidden = false;
};

$('#videoForm').onsubmit = async e => {
  e.preventDefault();
  if (!sb || !currentUser) return;

  const btn = $('#saveBtn');
  btn.disabled = true;
  msg('#saveStatus', 'Uploading… Please wait.');

  try {
    const editing = !!$('#videoId').value;
    const id = $('#videoId').value || crypto.randomUUID();
    const isYt = $('#sourceType').value === 'youtube';

    let video_url = null;
    let youtube_id = null;
    let thumbnail_url = null;

    const old = allVideos.find(v => v.id === id);

    if (isYt) {
      youtube_id = getYtId($('#youtubeUrl').value);

      if (!youtube_id) {
        throw new Error('Valid YouTube URL enter karein.');
      }
    } else {
      const f = $('#videoFile').files[0];

      if (f) {
        if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(f.type)) {
          throw new Error('MP4, WebM ya MOV video select karein.');
        }

        video_url = await uploadFile(f, 'videos');
      } else {
        video_url = old?.video_url || null;
      }

      if (!video_url) {
        throw new Error('Video file select karein.');
      }
    }

    const thumb = isYt
      ? $('#ytThumbFile').files[0]
      : $('#thumbFile').files[0];

    if (thumb) {
      thumbnail_url = await uploadFile(thumb, 'thumbnails');
    } else {
      thumbnail_url = old?.thumbnail_url || null;
    }

    const payload = {
      id,
      title: $('#title').value.trim(),
      description: $('#description').value.trim(),
      category: $('#category').value,
      published: $('#published').checked,
      video_url,
      youtube_id,
      thumbnail_url
    };

    const { error } = editing
      ? await sb.from('videos').update(payload).eq('id', id)
      : await sb.from('videos').insert(payload);

    if (error) throw error;

    msg('#saveStatus', 'Video save ho gayi! Website refresh karein.');

    resetForm();
    await loadAdmin();

  } catch (err) {
    msg('#saveStatus', err.message || 'Upload failed.');
  } finally {
    btn.disabled = false;
  }
};


// FORGOT PASSWORD

const forgotBox = document.createElement('section');
forgotBox.id = 'forgotBox';
forgotBox.hidden = true;
forgotBox.style.padding = '16px';
forgotBox.style.marginTop = '15px';

forgotBox.innerHTML = `
  <h2>Forgot Password?</h2>

  <div id="sendResetArea">
    <p>Enter your registered admin email.</p>
    <input id="resetEmail" type="email" placeholder="Registered email" required>
    <button type="button" id="sendResetLink">Send Reset Link</button>
  </div>

  <div id="newPasswordArea" hidden>
    <p>Enter your new password.</p>
    <input id="newPassword" type="password" placeholder="New password (minimum 8 characters)">
    <button type="button" id="saveNewPassword">Update Password</button>
  </div>

  <p id="resetStatus" aria-live="polite"></p>
  <button type="button" id="cancelReset">Back to Login</button>
`;

$('#loginForm').insertAdjacentElement('afterend', forgotBox);

const forgotButton = document.createElement('button');
forgotButton.type = 'button';
forgotButton.textContent = 'Forgot Password?';
forgotButton.id = 'forgotButton';
forgotButton.style.marginTop = '10px';

$('#loginForm').appendChild(forgotButton);

forgotButton.onclick = () => {
  forgotBox.hidden = false;
  $('#loginForm').hidden = true;
  $('#sendResetArea').hidden = false;
  $('#newPasswordArea').hidden = true;
  $('#resetEmail').value = $('#email').value;
  msg('#resetStatus', '');
};

$('#cancelReset').onclick = () => {
  forgotBox.hidden = true;
  $('#loginForm').hidden = false;
  $('#sendResetArea').hidden = false;
  $('#newPasswordArea').hidden = true;
  msg('#resetStatus', '');
};

$('#sendResetLink').onclick = async () => {
  if (!sb) return;

  const email = $('#resetEmail').value.trim();

  if (!email) {
    msg('#resetStatus', 'Enter your registered email.');
    return;
  }

  const button = $('#sendResetLink');
  button.disabled = true;
  msg('#resetStatus', 'Sending reset link...');

  try {
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: 'https://brohirauf01-hub.github.io/masti-brothers-tv/admin.html'
    });

    if (error) throw error;

    msg('#resetStatus', 'Reset link sent! Check your email inbox.');
  } catch (err) {
    msg('#resetStatus', err.message || 'Could not send reset link.');
  } finally {
    button.disabled = false;
  }
};


// RECOVERY LINK DETECTION

if (sb) {
  sb.auth.onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY') {
      $('#loginForm').hidden = true;
      $('#manager').hidden = true;
      forgotBox.hidden = false;
      $('#sendResetArea').hidden = true;
      $('#newPasswordArea').hidden = false;
      msg('#resetStatus', 'Enter your new password.');
    }
  });
}


// SAVE NEW PASSWORD

$('#saveNewPassword').onclick = async () => {
  if (!sb) return;

  const password = $('#newPassword').value;

  if (password.length < 8) {
    msg('#resetStatus', 'Password must be at least 8 characters.');
    return;
  }

  const button = $('#saveNewPassword');
  button.disabled = true;
  msg('#resetStatus', 'Updating password...');

  try {
    const { error } = await sb.auth.updateUser({ password });

    if (error) throw error;

    await sb.auth.signOut();

    $('#newPassword').value = '';
    forgotBox.hidden = true;
    $('#loginForm').hidden = false;
    $('#manager').hidden = true;

    msg('#loginStatus', 'Password changed! Login with your new password.');

  } catch (err) {
    msg('#resetStatus', err.message || 'Password update failed.');
  } finally {
    button.disabled = false;
  }
};


// RESTORE ADMIN SESSION

async function restore() {
  if (!sb) return;

  const { data } = await sb.auth.getSession();

  if (data.session) {
    currentUser = data.session.user;
    $('#loginForm').hidden = true;
    forgotBox.hidden = true;
    $('#manager').hidden = false;
    await loadAdmin();
  }
}

restore();
