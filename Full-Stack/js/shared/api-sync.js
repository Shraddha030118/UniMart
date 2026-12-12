/* Uni Mart frontend module: shared/api-sync.js */
(function () {
  const TOKEN_KEY = 'unimart_token';
  const isHttp = location.protocol === 'http:' || location.protocol === 'https:';
  if (!isHttp) return;
  const initialRoute = location.hash.slice(2);

  const getToken = () => {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  };
  const setToken = (t) => {
    try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  };

  async function apiFetch(url, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    const token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    const res = await fetch('/api' + url, Object.assign({}, options, { headers }));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data.error || 'Request failed') + (data.details ? ': ' + data.details : ''));
    return data;
  }

  async function uploadImageToCloudinary(fileOrBlob, folder = 'products', filename = 'image.jpg') {
    const formData = new FormData();
    formData.append('folder', folder);
    formData.append('image', fileOrBlob, fileOrBlob.name || filename);

    const headers = {};
    const token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    const res = await fetch('/api/upload', {
      method: 'POST',
      headers,
      body: formData
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Image upload failed');
    return data;
  }

  function dataUrlToBlob(dataUrl) {
    const [meta, base64] = dataUrl.split(',');
    const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
    const bytes = atob(base64);
    const buf = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) buf[i] = bytes.charCodeAt(i);
    return new Blob([buf], { type: mime });
  }

  function upsertCachedUser(user) {
    if (!user) return;
    const users = (L('users') || []).filter(u => u.email !== user.email);
    users.push(user);
    S('users', users);
    S('session', user.email);
  }

  async function syncCartToServer() {
    if (!getToken() || !cur()) return;
    try {
      await apiFetch('/cart', {
        method: 'PUT',
        body: JSON.stringify({ items: cart() })
      });
    } catch (e) {
      // Ignore background cart sync error if offline
    }
  }

  async function loadAuthenticatedData() {
    const token = getToken();
    if (!token) {
      delete mem.session;
      try { localStorage.removeItem('session'); } catch (e) {}
      return;
    }
    try {
      const [{ user }, { items }, orders] = await Promise.all([
        apiFetch('/auth/me'),
        apiFetch('/cart'),
        apiFetch('/orders')
      ]);
      upsertCachedUser(user);
      S('cart_' + user.email, items || []);
      S('orders', orders || []);
    } catch (e) {
      setToken('');
      delete mem.session;
      try { localStorage.removeItem('session'); } catch (e) {}
    }
  }

  async function bootstrapBackend() {
    try {
      await fetch('/api/health');
    } catch (e) {
      return; // Backend not running; keep localStorage prototype mode
    }

    try {
      const [products, qrRes] = await Promise.all([
        apiFetch('/products'),
        apiFetch('/settings/qr')
      ]);
      if (Array.isArray(products)) S('products', products);
      S('adminPaymentQR', qrRes.adminPaymentQR || null);
      await loadAuthenticatedData();
      const activeUser = typeof cur === 'function' ? cur() : null;
      if (activeUser && typeof route !== 'undefined' && route === 'auth') {
        const target = initialRoute && initialRoute !== 'auth'
          ? initialRoute
          : (activeUser.role === 'admin' ? 'admin/orders' : 'browse');
        go(target);
      } else if (typeof render === 'function') {
        render();
      }
    } catch (e) {
      console.warn('Uni Mart API sync warning:', e.message);
    }

    window.resetSignupOtpState = function (inp) {
      const form = inp?.closest('.vstack');
      if (!form) return;
      const box = form.querySelector('.signup-otp');
      const otpInp = form.querySelector('[name=otp]');
      const btn = form.querySelector('.signup-btn');
      if (box) box.classList.add('d-none');
      if (otpInp) otpInp.value = '';
      if (btn) btn.textContent = 'Sign up';
    };

    window.resetModalOtpState = function () {
      const wrap = $('roWrap');
      const otpInp = $('ro');
      const btn = $('rmBtn');
      if (wrap) wrap.classList.add('d-none');
      if (otpInp) otpInp.value = '';
      if (btn) btn.textContent = 'Update password';
    };

    const origReset = window.reset;
    window.reset = function () {
      window.resetModalOtpState();
      if (typeof origReset === 'function') origReset();
    };

    window.sendOtp = async function (purpose, btn) {
      const emailInput = purpose === 'reset'
        ? $('re')
        : btn?.closest('.vstack')?.querySelector('[name=email]');
      const email = (emailInput?.value || '').trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter a valid email first');

      const origText = btn ? btn.textContent : 'Resend';
      if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
      try {
        await apiFetch('/auth/send-otp', {
          method: 'POST',
          body: JSON.stringify({ email, purpose })
        });
        toast('OTP sent to your email ✅');
        if (btn) {
          btn.textContent = 'Resend';
          setTimeout(() => { btn.disabled = false; }, 15000);
        }
      } catch (err) {
        toast(err.message);
        if (btn) { btn.disabled = false; btn.textContent = origText; }
      }
    };

    // Override Auth functions
    window.signup = async function (c) {
      const nm = fv(c, 'name'), usn = fv(c, 'usn'), ph = fv(c, 'phone'),
        em = fv(c, 'email').toLowerCase(), pw = c.querySelector('[name=pw]').value;
      if (!nm || !usn || !em || !pw) return toast('Please fill all fields');
      if (!/^[0-9]{10}$/.test(ph)) return toast('Enter a 10 digit phone number');
      if (!/^\S+@\S+\.\S+$/.test(em)) return toast('Enter a valid email');
      if (pw.length < 6) return toast('Password must be at least 6 characters');

      const otpBox = c.querySelector('.signup-otp');
      const otpInp = c.querySelector('[name=otp]');
      const btn = c.querySelector('.signup-btn');
      if (otpBox && otpBox.classList.contains('d-none')) {
        const origText = btn ? btn.textContent : 'Sign up';
        if (btn) { btn.disabled = true; btn.textContent = 'Sending OTP...'; }
        try {
          await apiFetch('/auth/send-otp', {
            method: 'POST',
            body: JSON.stringify({ email: em, purpose: 'signup' })
          });
          otpBox.classList.remove('d-none');
          if (btn) { btn.disabled = false; btn.textContent = 'Verify OTP & Sign up'; }
          if (otpInp) otpInp.focus();
          toast('OTP sent to your email ✅');
        } catch (err) {
          if (btn) { btn.disabled = false; btn.textContent = origText; }
          toast(err.message);
        }
        return;
      }

      const otp = (otpInp?.value || '').trim();
      if (!/^\d{6}$/.test(otp)) return toast('Enter the 6-digit OTP sent to your email');
      try {
        const data = await apiFetch('/auth/signup', {
          method: 'POST',
          body: JSON.stringify({ name: nm, usn, phone: ph, email: em, pw, otp })
        });
        setToken(data.token);
        upsertCachedUser(data.user);
        await loadAuthenticatedData();
        go('browse');
      } catch (err) {
        toast(err.message);
      }
    };

    window.signin = async function (c) {
      const em = fv(c, 'email').toLowerCase(), pw = c.querySelector('[name=pw]').value;
      if (!em || !pw) return toast('Enter email and password');
      try {
        const data = await apiFetch('/auth/signin', {
          method: 'POST',
          body: JSON.stringify({ email: em, pw })
        });
        setToken(data.token);
        upsertCachedUser(data.user);
        await loadAuthenticatedData();
        go(data.user.role === 'admin' ? 'admin/orders' : 'browse');
      } catch (err) {
        toast(err.message);
      }
    };

    window.saveReset = async function () {
      const email = $('re').value.trim().toLowerCase();
      const pw = $('rp').value;
      if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Enter registered email');
      if (pw.length < 6) return toast('Password must be at least 6 characters');

      const wrap = $('roWrap');
      const otpInp = $('ro');
      const btn = $('rmBtn');
      if (wrap && wrap.classList.contains('d-none')) {
        const origText = btn ? btn.textContent : 'Update password';
        if (btn) { btn.disabled = true; btn.textContent = 'Sending OTP...'; }
        try {
          await apiFetch('/auth/send-otp', {
            method: 'POST',
            body: JSON.stringify({ email, purpose: 'reset' })
          });
          wrap.classList.remove('d-none');
          if (btn) { btn.disabled = false; btn.textContent = 'Verify OTP & Update password'; }
          if (otpInp) otpInp.focus();
          toast('OTP sent to your email ✅');
        } catch (err) {
          if (btn) { btn.disabled = false; btn.textContent = origText; }
          toast(err.message);
        }
        return;
      }

      const otp = (otpInp?.value || '').trim();
      if (!/^\d{6}$/.test(otp)) return toast('Enter the 6-digit OTP sent to your email');
      try {
        await apiFetch('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email, otp, pw })
        });
        window.resetModalOtpState();
        bootstrap.Modal.getOrCreateInstance($('rm')).hide();
        toast('Password updated');
      } catch (err) {
        toast(err.message);
      }
    };

    window.logout = function () {
      setToken('');
      delete mem.session;
      try { localStorage.removeItem('session'); } catch (e) {}
      S('orders', []);
      go('home');
    };

    // Override Profile save
    window.saveProfile = async function () {
      const u = cur(), st = u.role !== 'admin';
      const nm = $('pe_n').value.trim(), op = $('pe_op').value, np = $('pe_np').value;
      if (!nm) return toast('Name cannot be empty');
      if (st) {
        if (!$('pe_u').value.trim()) return toast('USN cannot be empty');
        if (!/^[0-9]{10}$/.test($('pe_p').value.trim())) return toast('Enter a 10 digit phone number');
      }
      if ((op || np) && np.length < 6) return toast('New password must be at least 6 characters');

      try {
        let photoUrl = ui.ph || '';
        if (photoUrl.startsWith('data:')) {
          const uploaded = await uploadImageToCloudinary(dataUrlToBlob(photoUrl), 'profiles', 'profile.jpg');
          photoUrl = uploaded.url;
          ui.ph = photoUrl;
        }
        const body = {
          name: nm,
          avatar: ui.av || '',
          photo: photoUrl,
          usn: st ? $('pe_u').value.trim().toUpperCase() : '',
          phone: st ? $('pe_p').value.trim() : '',
          currentPassword: op || undefined,
          newPassword: np || undefined
        };
        const data = await apiFetch('/users/profile', {
          method: 'PUT',
          body: JSON.stringify(body)
        });
        upsertCachedUser(data.user);
        const orders = await apiFetch('/orders');
        S('orders', orders || []);
        ui.pe = false;
        toast('Profile updated ✅');
        render();
      } catch (err) {
        toast(err.message);
      }
    };

    // Wrap Cart mutations to sync with backend
    const origAdd = window.add;
    window.add = function (pid) { origAdd(pid); syncCartToServer(); };
    const origQty = window.qty;
    window.qty = function (k, d) { origQty(k, d); syncCartToServer(); };
    const origSetQty = window.setQty;
    window.setQty = function (k, v) { origSetQty(k, v); syncCartToServer(); };

    // Override Order creation, cancellation, and status advance
    window.order = function () {
      const c = cart(), ps = P(), u = cur();
      if (!u) return toast('Please sign in before placing an order');
      if (!c.length) return toast('Your cart is empty');
      for (const i of c) {
        const p = ps.find(x => x.id == i.pid);
        if (!p) return toast('A product in your cart is no longer available');
        if (p.stock < i.qty) return toast('Stock changed - please update your cart');
      }
      const selected = document.querySelector('[name=pay]:checked');
      if (!selected) return toast('Please select a payment mode');
      const pay = selected.value;
      const txn = pay === 'Online' ? (document.getElementById('transactionId')?.value || '').trim() : '';
      if (pay === 'Online' && !L('adminPaymentQR')) return toast('Admin QR is not available yet. Please choose Cash on Collection.');
      if (pay === 'Online' && !txn) return toast('Please enter the UPI transaction ID after payment');

      const fin = async () => {
        try {
          const data = await apiFetch('/orders', {
            method: 'POST',
            body: JSON.stringify({ items: c, payMode: pay, txn })
          });
          const os = O();
          os.push(data.order);
          S('orders', os);
          if (Array.isArray(data.products)) S('products', data.products);
          S(cartK(), []);
          ui.fresh = data.order.id;
          go('invoice/' + data.order.id);
        } catch (err) {
          toast(err.message);
        }
      };

      if (pay === 'Online') ask('Have you completed the payment using the admin QR code?', fin);
      else fin();
    };

    window.cancel = function (id) {
      ask('Cancel order ' + id + '?', async () => {
        try {
          const data = await apiFetch('/orders/' + encodeURIComponent(id) + '/cancel', { method: 'PATCH' });
          const os = O().map(o => o.id === id ? data.order : o);
          S('orders', os);
          if (Array.isArray(data.products)) S('products', data.products);
          toast('Cancelled - stock restored');
          render();
        } catch (err) {
          toast(err.message);
        }
      });
    };

    window.adv = async function (id) {
      try {
        const updated = await apiFetch('/orders/' + encodeURIComponent(id) + '/advance', { method: 'PATCH' });
        const os = O().map(o => o.id === id ? updated : o);
        S('orders', os);
        render();
      } catch (err) {
        toast(err.message);
      }
    };

    // Override Admin stock management
    window.saveP = async function () {
      const ps = P(), id = $('pid').value, n = $('pn').value.trim();
      if (!n || $('ps').value === '') return toast('Name and stock are required');
      const existing = id ? ps.find(x => x.id == id) : null;
      const payload = {
        name: n,
        cat: $('pc').value,
        stock: +$('ps').value,
        img: $('pi').value.trim(),
        desc: $('pd').value || n
      };
      if (!existing) {
        payload.id = Date.now();
        payload.v = [['1 pc', +$('pp').value || 0]];
      } else {
        payload.v = existing.v.map(arr => [...arr]);
        if (payload.v.length === 1) payload.v[0][1] = +$('pp').value || 0;
      }

      try {
        const file = $('piFile')?.files?.[0];
        if (file) {
          if (!file.type.startsWith('image/')) return toast('Please select an image file');
          const uploaded = await uploadImageToCloudinary(file, 'products');
          payload.img = uploaded.url;
          $('pi').value = uploaded.url;
        }
        const saved = existing
          ? await apiFetch('/products/' + existing.id, { method: 'PUT', body: JSON.stringify(payload) })
          : await apiFetch('/products', { method: 'POST', body: JSON.stringify(payload) });
        const nextPs = existing ? ps.map(x => x.id == existing.id ? saved : x) : [...ps, saved];
        S('products', nextPs);
        bootstrap.Modal.getInstance($('pm')).hide();
        render();
      } catch (err) {
        toast(err.message);
      }
    };

    window.delP = function (id) {
      ask('Delete this product?', async () => {
        try {
          await apiFetch('/products/' + id, { method: 'DELETE' });
          S('products', P().filter(p => p.id != id));
          render();
        } catch (err) {
          toast(err.message);
        }
      });
    };

    // Override Admin QR management
    window.saveAdminQR = async function () {
      const f = document.getElementById('adminQRFile')?.files?.[0];
      if (!f) return toast('Please choose a QR image');
      if (!f.type.startsWith('image/')) return toast('Please select an image');
      try {
        const uploaded = await uploadImageToCloudinary(f, 'qr');
        const data = await apiFetch('/settings/qr', {
          method: 'PUT',
          body: JSON.stringify({ adminPaymentQR: uploaded.url })
        });
        S('adminPaymentQR', data.adminPaymentQR);
        toast('Admin QR saved');
        render();
      } catch (err) {
        toast(err.message);
      }
    };

    window.removeAdminQR = async function () {
      try {
        await apiFetch('/settings/qr', { method: 'DELETE' });
        S('adminPaymentQR', null);
        toast('QR removed');
        render();
      } catch (err) {
        toast(err.message);
      }
    };
  }

  bootstrapBackend();
})();
