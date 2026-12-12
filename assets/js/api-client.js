/**
 * Klien API Terpadu SIPERPUS
 * Mendukung mode Live (Google Apps Script Web App via POST JSON) dan mode Mock lokal.
 */
window.SiperpusAPI = (function () {
  const cfg = window.SIPERPUS_CONFIG;

  function makeMeta(extra) {
    return Object.assign(
      { requestId: 'req_' + Math.random().toString(36).slice(2, 10) },
      extra || {}
    );
  }

  function ok(data, meta) {
    return { success: true, data: data, meta: makeMeta(meta), error: null };
  }

  function fail(code, message) {
    return { success: false, data: null, meta: makeMeta(), error: { code, message } };
  }

  let pendingCount = 0;

  function getActionLabel(action) {
    const map = {
      'auth.login': 'Memverifikasi akun...',
      'auth.register': 'Mendaftarkan akun...',
      'catalog.list': 'Memuat katalog buku...',
      'catalog.detail': 'Memuat detail buku...',
      'books.create': 'Menyimpan buku baru...',
      'books.update': 'Memperbarui data buku...',
      'books.archive': 'Menghapus buku...',
      'categories.update': 'Memperbarui kategori...',
      'categories.delete': 'Menghapus kategori...',
      'racks.update': 'Memperbarui rak...',
      'racks.delete': 'Menghapus rak...',
      'loans.directBorrow': 'Memproses peminjaman langsung...',
      'loans.directBorrowBatch': 'Memproses peminjaman banyak buku...',
      'loans.request': 'Mengirim permintaan pinjam...',
      'loans.approveRequest': 'Memproses persetujuan...',
      'loans.returnCopy': 'Mencatat pengembalian...',
      'loans.renew': 'Memperpanjang masa pinjam...',
      'members.list': 'Memuat data anggota...',
      'members.approve': 'Memproses status anggota...',
      'fines.list': 'Memuat data kas & denda...',
      'fines.markPaid': 'Mencatat pelunasan denda...',
      'clearance.check': 'Memeriksa bebas pustaka...',
      'reservations.create': 'Mendaftarkan antrean...',
      'policies.update': 'Menyimpan kebijakan...',
      'announcements.create': 'Menerbitkan pengumuman...',
      'dashboard.summary': 'Memuat data dashboard...'
    };
    return map[action] || 'Sedang memproses...';
  }

  function ensureLoaderDom() {
    if (document.getElementById('siperpus-global-loader')) return;
    const style = document.createElement('style');
    style.textContent = `
      @keyframes spBarMove {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(300%); }
      }
      @keyframes spSpin {
        to { transform: rotate(360deg); }
      }
      #siperpus-top-bar { position:fixed;top:0;left:0;right:0;height:4px;z-index:99999;overflow:hidden;background:rgba(15,23,42,0.5); }
      #siperpus-top-bar > div { width:38%;height:100%;background:linear-gradient(90deg,#2563EB,#06B6D4,#10B981);animation:spBarMove 1.1s infinite ease-in-out; }
      #siperpus-process-overlay { position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,14,36,0.62);backdrop-filter:blur(6px); }
      #siperpus-process-card { min-width:260px;max-width:380px;width:100%;padding:26px 30px;border-radius:20px;background:rgba(10,22,52,0.96);border:1px solid rgba(56,189,248,0.4);color:#f8fafc;font-family:'DM Sans',sans-serif;box-shadow:0 20px 50px rgba(0,0,0,0.65);display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px; }
      .sp-spinner { width:44px;height:44px;border:3.5px solid rgba(56,189,248,0.22);border-top-color:#38bdf8;border-radius:50%;animation:spSpin 0.75s linear infinite;flex-shrink:0; }
      #siperpus-process-title { font-family:'Outfit',sans-serif;font-size:15px;font-weight:700;color:#ffffff;letter-spacing:0.2px; }
      #siperpus-process-text { font-size:13.5px;font-weight:500;color:#bae6fd;line-height:1.4; }
    `;
    document.head.appendChild(style);
    const wrap = document.createElement('div');
    wrap.id = 'siperpus-global-loader';
    wrap.className = 'hidden';
    wrap.innerHTML = `
      <div id="siperpus-top-bar"><div></div></div>
      <div id="siperpus-process-overlay">
        <div id="siperpus-process-card">
          <span class="sp-spinner"></span>
          <div>
            <div id="siperpus-process-title">Mohon Tunggu</div>
            <div id="siperpus-process-text">Sedang memproses...</div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(wrap);
  }

  function showLoader(label) {
    if (!document.body) return;
    ensureLoaderDom();
    pendingCount += 1;
    const textEl = document.getElementById('siperpus-process-text');
    if (textEl && label) textEl.textContent = label;
    document.getElementById('siperpus-global-loader')?.classList.remove('hidden');
  }

  function hideLoader() {
    pendingCount = Math.max(0, pendingCount - 1);
    if (pendingCount === 0) {
      document.getElementById('siperpus-global-loader')?.classList.add('hidden');
    }
  }

  async function request(action, payload = {}, options = {}) {
    const isSilent = Boolean(options?.silent || window.__SIPERPUS_SILENT_POLL);
    if (!isSilent) showLoader(options?.loadingText || getActionLabel(action));

    try {
      if (!cfg.USE_MOCK_DATA) {
        const session = window.SiperpusAuth ? window.SiperpusAuth.getSession() : null;
        const response = await fetch(cfg.API_BASE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action,
            token: session ? session.token : null,
            payload
          })
        });
        return await response.json();
      }

      await new Promise((r) => setTimeout(r, 120));
      return handleMockAction(action, payload);
    } catch (err) {
      return fail('NETWORK_ERROR', 'Gagal terhubung ke server. Periksa koneksi internet Anda.');
    } finally {
      if (!isSilent) hideLoader();
    }
  }

  function handleMockAction(action, payload) {
    const db = window.SiperpusMockDB.get();
    const session = window.SiperpusAuth ? window.SiperpusAuth.getSession() : null;

    switch (action) {
      case 'auth.login': {
        const email = (payload.email || '').trim().toLowerCase();
        const password = String(payload.password || '');
        const user = db.users.find((u) => u.email.toLowerCase() === email);
        if (!user) return fail('AUTH_FAILED', 'Email atau kata sandi tidak cocok.');
        if (user.password_hash && window.SiperpusAuth && window.SiperpusAuth.hashPassword(password) !== user.password_hash) {
          return fail('AUTH_FAILED', 'Email atau kata sandi tidak cocok.');
        }
        if (user.account_status === 'PENDING_APPROVAL') {
          return fail('ACCOUNT_PENDING', 'Akun Anda masih menunggu persetujuan admin sekolah.');
        }
        if (user.account_status !== 'ACTIVE') {
          return fail('ACCOUNT_INACTIVE', 'Akun tidak aktif. Hubungi pengelola perpustakaan.');
        }
        const safeUser = Object.assign({}, user);
        delete safeUser.password_hash;
        return ok({ token: 'tok_' + window.SiperpusAuth.encodeToken(user.user_id + '|' + Date.now()), user: safeUser });
      }

      case 'auth.register': {
        const email = (payload.email || '').trim().toLowerCase();
        if (!email || !payload.full_name || !payload.password) {
          return fail('VALIDATION_ERROR', 'Semua kolom wajib diisi.');
        }
        if (db.users.some((u) => u.email.toLowerCase() === email)) {
          return fail('DUPLICATE_EMAIL', 'Email sudah terdaftar dalam sistem.');
        }
        const newId = 'usr_' + Date.now();
        const newUser = {
          user_id: newId,
          school_id: 'sch_01',
          email,
          password_hash: window.SiperpusAuth ? window.SiperpusAuth.hashPassword(payload.password) : '',
          display_name: payload.full_name.trim(),
          role: payload.member_type === 'GURU' ? 'GURU' : 'SISWA',
          account_status: 'PENDING_APPROVAL',
          member_id: 'mbr_' + Date.now(),
          member_number: 'MENUNGGU',
          education_level: payload.education_level || 'SMA',
          class_name: payload.class_name || '-',
          qr_token: ''
        };
        db.users.unshift(newUser);
        window.SiperpusMockDB.save(db);
        return ok({
          user_id: newId,
          account_status: 'PENDING_APPROVAL',
          message: 'Pendaftaran berhasil! Akun Anda menunggu verifikasi & persetujuan admin sekolah.'
        });
      }

      case 'catalog.list': {
        const q = (payload.query || '').trim().toLowerCase();
        const cat = payload.category_id || '';
        const level = payload.level || '';
        const avail = payload.availability || '';
        const format = payload.format || '';
        const page = Number(payload.page || 1);
        const pageSize = Number(payload.pageSize || 12);

        let items = db.books
          .filter((b) => b.catalog_status !== 'ARCHIVED')
          .map((b) => {
            const availableCount = (b.copies || []).filter((c) => c.availability_status === 'AVAILABLE').length;
            return Object.assign({}, b, {
              total_copies: (b.copies || []).length,
              available_copies: availableCount
            });
          });

        if (q) {
          items = items.filter(
            (b) =>
              b.title.toLowerCase().includes(q) ||
              b.author.toLowerCase().includes(q) ||
              (b.isbn || '').toLowerCase().includes(q) ||
              b.category_name.toLowerCase().includes(q)
          );
        }
        if (cat) items = items.filter((b) => b.category_id === cat);
        if (level) items = items.filter((b) => b.recommended_level.toLowerCase().includes(level.toLowerCase()));
        if (format) items = items.filter((b) => b.book_format === format);
        if (avail === 'AVAILABLE') items = items.filter((b) => b.available_copies > 0 || b.book_format === 'DIGITAL');

        const total = items.length;
        const paged = items.slice((page - 1) * pageSize, page * pageSize);
        return ok({ items: paged, categories: db.categories, racks: db.racks }, { page, pageSize, total });
      }

      case 'catalog.detail': {
        const book = db.books.find((b) => b.book_id === payload.book_id);
        if (!book) return fail('NOT_FOUND', 'Buku tidak ditemukan.');
        const availableCount = (book.copies || []).filter((c) => c.availability_status === 'AVAILABLE').length;
        const reviews = db.reviews.filter((r) => r.book_id === book.book_id);
        const inWishlist = session
          ? db.wishlists.some((w) => w.member_id === session.user.member_id && w.book_id === book.book_id)
          : false;
        const bookRes = (db.reservations || []).filter((r) => r.book_id === book.book_id && (r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP'));
        const myReservation = session
          ? bookRes.find((r) => r.member_id === session.user.member_id) || null
          : null;
        return ok({
          book: Object.assign({}, book, { available_copies: availableCount, total_copies: (book.copies || []).length }),
          reviews,
          inWishlist,
          reservationsCount: bookRes.filter((r) => r.status === 'WAITING').length,
          myReservation
        });
      }

      case 'books.create': {
        if (!payload.title || !payload.author) return fail('VALIDATION_ERROR', 'Judul dan penulis wajib diisi.');
        const cat = db.categories.find((c) => c.category_id === payload.category_id);
        const newBook = {
          book_id: 'bk_' + Date.now(),
          isbn: payload.isbn || '-',
          title: payload.title.trim(),
          subtitle: payload.subtitle || '',
          author: payload.author.trim(),
          publisher: payload.publisher || '-',
          publication_year: Number(payload.publication_year || new Date().getFullYear()),
          price: Number(payload.price || 75000),
          language: 'Indonesia',
          category_id: payload.category_id || 'cat_01',
          category_name: cat ? cat.category_name : 'Umum',
          recommended_level: payload.recommended_level || 'SMA',
          rack_code: payload.rack_code || 'RAK-A1',
          book_format: payload.book_format || 'FISIK',
          description: payload.description || '',
          cover_color: payload.cover_color || '#173F67',
          cover_data_url: payload.cover_data_url || '',
          pdf_data_url: payload.pdf_data_url || '',
          pdf_file_name: payload.pdf_file_name || '',
          rating_avg: 5.0,
          rating_count: 0,
          borrow_count: 0,
          catalog_status: 'PUBLISHED',
          copies: []
        };
        const initialQty = newBook.book_format === 'DIGITAL' ? 0 : Math.max(0, Number(payload.initial_copies || 0));
        for (let i = 1; i <= initialQty; i++) {
          newBook.copies.push({
            copy_id: 'cp_' + Date.now() + '_' + i,
            inventory_code: 'INV-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000),
            availability_status: 'AVAILABLE',
            condition_status: 'BAIK'
          });
        }
        db.books.unshift(newBook);
        try {
          window.SiperpusMockDB.save(db);
        } catch (e) {
          return fail('STORAGE_FULL', 'Ukuran file PDF/sampul terlalu besar untuk penyimpanan browser lokal.');
        }
        return ok(newBook);
      }

      case 'books.update': {
        const book = db.books.find((b) => b.book_id === payload.book_id);
        if (!book) return fail('NOT_FOUND', 'Buku tidak ditemukan.');
        const cat = db.categories.find((c) => c.category_id === payload.category_id);
        Object.assign(book, {
          isbn: payload.isbn ?? book.isbn,
          title: (payload.title || book.title).trim(),
          subtitle: payload.subtitle ?? book.subtitle,
          author: (payload.author || book.author).trim(),
          publisher: payload.publisher ?? book.publisher,
          publication_year: Number(payload.publication_year || book.publication_year),
          price: Number(payload.price || book.price || 75000),
          category_id: payload.category_id || book.category_id,
          category_name: cat ? cat.category_name : book.category_name,
          recommended_level: payload.recommended_level || book.recommended_level,
          rack_code: payload.rack_code || book.rack_code,
          book_format: payload.book_format || book.book_format,
          description: payload.description ?? book.description,
          cover_data_url: payload.cover_data_url !== undefined ? payload.cover_data_url : book.cover_data_url,
          pdf_data_url: payload.pdf_data_url !== undefined ? payload.pdf_data_url : book.pdf_data_url,
          pdf_file_name: payload.pdf_file_name !== undefined ? payload.pdf_file_name : book.pdf_file_name
        });
        if (payload.target_copies !== undefined && book.book_format !== 'DIGITAL') {
          const target = Math.max(0, Number(payload.target_copies));
          book.copies = book.copies || [];
          while (book.copies.length < target) {
            book.copies.push({
              copy_id: 'cp_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
              inventory_code: 'INV-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000),
              availability_status: 'AVAILABLE',
              condition_status: 'BAIK'
            });
          }
          while (book.copies.length > target) {
            const availIdx = book.copies.findLastIndex((c) => c.availability_status === 'AVAILABLE');
            if (availIdx === -1) break;
            book.copies.splice(availIdx, 1);
          }
        }
        try {
          window.SiperpusMockDB.save(db);
        } catch (e) {
          return fail('STORAGE_FULL', 'Ukuran file PDF/sampul terlalu besar untuk penyimpanan browser lokal.');
        }
        return ok(book);
      }

      case 'books.archive': {
        const idx = db.books.findIndex((b) => b.book_id === payload.book_id);
        if (idx === -1) return fail('NOT_FOUND', 'Buku tidak ditemukan.');
        db.books.splice(idx, 1);
        window.SiperpusMockDB.save(db);
        return ok({ book_id: payload.book_id, deleted: true });
      }

      case 'copies.add': {
        const book = db.books.find((b) => b.book_id === payload.book_id);
        if (!book) return fail('NOT_FOUND', 'Buku tidak ditemukan.');
        const invCode = (payload.inventory_code || '').trim() || ('INV-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000));
        const duplicate = db.books.some((b) => (b.copies || []).some((c) => c.inventory_code.toLowerCase() === invCode.toLowerCase()));
        if (duplicate) return fail('DUPLICATE_CODE', `Kode inventaris ${invCode} sudah dipakai.`);
        const newCopy = {
          copy_id: 'cp_' + Date.now(),
          inventory_code: invCode,
          availability_status: 'AVAILABLE',
          condition_status: payload.condition_status || 'BAIK'
        };
        book.copies = book.copies || [];
        book.copies.push(newCopy);
        window.SiperpusMockDB.save(db);
        return ok(newCopy);
      }

      case 'copies.delete': {
        const book = db.books.find((b) => b.book_id === payload.book_id);
        if (!book) return fail('NOT_FOUND', 'Buku tidak ditemukan.');
        book.copies = (book.copies || []).filter((c) => c.copy_id !== payload.copy_id);
        window.SiperpusMockDB.save(db);
        return ok({ copy_id: payload.copy_id });
      }

      case 'categories.create': {
        if (!payload.category_name) return fail('VALIDATION_ERROR', 'Nama kategori wajib diisi.');
        const newCat = { category_id: 'cat_' + Date.now(), category_name: payload.category_name.trim() };
        db.categories.push(newCat);
        window.SiperpusMockDB.save(db);
        return ok(newCat);
      }

      case 'racks.create': {
        if (!payload.rack_code || !payload.rack_name) return fail('VALIDATION_ERROR', 'Kode dan nama rak wajib diisi.');
        const newRack = { rack_id: 'rk_' + Date.now(), rack_code: payload.rack_code.trim().toUpperCase(), rack_name: payload.rack_name.trim() };
        db.racks.push(newRack);
        window.SiperpusMockDB.save(db);
        return ok(newRack);
      }

      case 'categories.update': {
        if (!payload.category_name) return fail('VALIDATION_ERROR', 'Nama kategori wajib diisi.');
        const cat = db.categories.find((c) => c.category_id === payload.category_id);
        if (!cat) return fail('NOT_FOUND', 'Kategori tidak ditemukan.');
        cat.category_name = payload.category_name.trim();
        db.books.forEach((b) => { if (b.category_id === cat.category_id) b.category_name = cat.category_name; });
        window.SiperpusMockDB.save(db);
        return ok(cat);
      }

      case 'categories.delete': {
        db.categories = db.categories.filter((c) => c.category_id !== payload.category_id);
        window.SiperpusMockDB.save(db);
        return ok({ deleted: true });
      }

      case 'racks.update': {
        if (!payload.rack_code || !payload.rack_name) return fail('VALIDATION_ERROR', 'Kode dan nama rak wajib diisi.');
        const rk = db.racks.find((r) => r.rack_id === payload.rack_id);
        if (!rk) return fail('NOT_FOUND', 'Rak tidak ditemukan.');
        const oldCode = rk.rack_code;
        rk.rack_code = payload.rack_code.trim().toUpperCase();
        rk.rack_name = payload.rack_name.trim();
        db.books.forEach((b) => { if (b.rack_code === oldCode) b.rack_code = rk.rack_code; });
        window.SiperpusMockDB.save(db);
        return ok(rk);
      }

      case 'racks.delete': {
        db.racks = db.racks.filter((r) => r.rack_id !== payload.rack_id);
        window.SiperpusMockDB.save(db);
        return ok({ deleted: true });
      }

      case 'loans.directBorrowBatch': {
        const member = db.users.find((u) => u.member_id === payload.member_id);
        if (!member) return fail('NOT_FOUND', 'Anggota tidak ditemukan.');
        if (member.account_status !== 'ACTIVE') return fail('ACCOUNT_INACTIVE', 'Akun anggota belum aktif.');
        const copyIds = Array.isArray(payload.copy_ids) ? payload.copy_ids : [];
        if (!copyIds.length) return fail('VALIDATION_ERROR', 'Pilih minimal 1 buku untuk dipinjam.');
        const activeCount = db.loans.filter((l) => l.member_id === member.member_id && (l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE')).length;
        const maxLoans = Number(db.policies?.max_active_loans || 3);
        if (activeCount + copyIds.length > maxLoans) {
          return fail('LIMIT_REACHED', `Total pinjaman aktif (${activeCount} + ${copyIds.length}) melebihi batas maksimal ${maxLoans} buku.`);
        }
        const created = [];
        for (const cid of copyIds) {
          let targetBook = null;
          let targetCopy = null;
          for (const b of db.books) {
            const cp = (b.copies || []).find((c) => c.copy_id === cid);
            if (cp) { targetBook = b; targetCopy = cp; break; }
          }
          if (!targetCopy || targetCopy.availability_status !== 'AVAILABLE') {
            return fail('NOT_AVAILABLE', 'Salah satu eksemplar buku tidak tersedia.');
          }
          targetCopy.availability_status = 'BORROWED';
          targetBook.borrow_count = Number(targetBook.borrow_count || 0) + 1;
          const due = new Date();
          due.setDate(due.getDate() + Number(db.policies?.loan_duration_days || 7));
          const newLoan = {
            loan_id: 'ln_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            member_id: member.member_id,
            member_name: member.display_name,
            member_number: member.member_number,
            book_id: targetBook.book_id,
            book_title: targetBook.title,
            copy_id: targetCopy.copy_id,
            inventory_code: targetCopy.inventory_code,
            loaned_at: new Date().toISOString(),
            due_at: due.toISOString(),
            loan_status: 'ACTIVE',
            renewal_count: 0,
            fine_amount: 0,
            fine_status: 'NONE'
          };
          db.loans.unshift(newLoan);
          created.push(newLoan);
        }
        window.SiperpusMockDB.save(db);
        return ok({ loans: created });
      }

      case 'loans.directBorrow': {
        const member = db.users.find((u) => u.member_id === payload.member_id);
        if (!member) return fail('NOT_FOUND', 'Anggota tidak ditemukan.');
        if (member.account_status !== 'ACTIVE') return fail('ACCOUNT_INACTIVE', 'Akun anggota belum aktif.');
        let targetBook = null;
        let targetCopy = null;
        for (const b of db.books) {
          const cp = (b.copies || []).find((c) => c.copy_id === payload.copy_id);
          if (cp) { targetBook = b; targetCopy = cp; break; }
        }
        if (!targetCopy) return fail('NOT_FOUND', 'Eksemplar buku tidak ditemukan.');
        if (targetCopy.availability_status !== 'AVAILABLE') return fail('NOT_AVAILABLE', 'Eksemplar buku sedang tidak tersedia.');
        const activeCount = db.loans.filter((l) => l.member_id === member.member_id && (l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE')).length;
        const maxLoans = Number(db.policies?.max_active_loans || 3);
        if (activeCount >= maxLoans) return fail('LIMIT_REACHED', `Anggota sudah mencapai batas maksimal ${maxLoans} pinjaman aktif.`);
        targetCopy.availability_status = 'BORROWED';
        targetBook.borrow_count = Number(targetBook.borrow_count || 0) + 1;
        const due = new Date();
        due.setDate(due.getDate() + Number(db.policies?.loan_duration_days || 7));
        const newLoan = {
          loan_id: 'ln_' + Date.now(),
          member_id: member.member_id,
          member_name: member.display_name,
          book_id: targetBook.book_id,
          book_title: targetBook.title,
          copy_id: targetCopy.copy_id,
          inventory_code: targetCopy.inventory_code,
          loaned_at: new Date().toISOString(),
          due_at: due.toISOString(),
          loan_status: 'ACTIVE',
          renewal_count: 0,
          fine_amount: 0,
          fine_status: 'NONE'
        };
        db.loans.unshift(newLoan);
        window.SiperpusMockDB.save(db);
        return ok(newLoan);
      }

      case 'announcements.create': {
        if (!payload.title || !payload.content) return fail('VALIDATION_ERROR', 'Judul dan isi pengumuman wajib diisi.');
        const ann = {
          announcement_id: 'ann_' + Date.now(),
          title: payload.title.trim(),
          content: payload.content.trim(),
          publish_at: new Date().toISOString().slice(0, 10)
        };
        db.announcements.unshift(ann);
        window.SiperpusMockDB.save(db);
        return ok(ann);
      }

      case 'announcements.delete': {
        db.announcements = db.announcements.filter((a) => a.announcement_id !== payload.announcement_id);
        window.SiperpusMockDB.save(db);
        return ok({ deleted: true });
      }

      case 'policies.get':
        return ok({ policies: db.policies, announcements: db.announcements });

      case 'policies.update': {
        db.policies = {
          max_active_loans: Number(payload.max_active_loans || 3),
          loan_duration_days: Number(payload.loan_duration_days || 7),
          max_renewals: Number(payload.max_renewals || 2),
          late_fee_per_day: Number(payload.late_fee_per_day || 0)
        };
        window.SiperpusMockDB.save(db);
        return ok(db.policies);
      }

      case 'loans.request': {
        if (!session) return fail('UNAUTHORIZED', 'Silakan login terlebih dahulu.');
        const book = db.books.find((b) => b.book_id === payload.book_id);
        if (!book) return fail('NOT_FOUND', 'Buku tidak ditemukan.');
        const req = {
          request_id: 'req_' + Date.now(),
          member_id: session.user.member_id,
          member_name: session.user.display_name,
          member_number: session.user.member_number,
          book_id: book.book_id,
          book_title: book.title,
          requested_at: new Date().toISOString(),
          status: 'REQUESTED',
          review_note: ''
        };
        db.loanRequests.unshift(req);
        window.SiperpusMockDB.save(db);
        return ok(req);
      }

      case 'loans.approveRequest': {
        const req = db.loanRequests.find((r) => r.request_id === payload.request_id);
        if (!req) return fail('NOT_FOUND', 'Permintaan tidak ditemukan.');
        req.status = payload.approve ? 'READY_FOR_PICKUP' : 'REJECTED';
        req.review_note = payload.note || (payload.approve ? 'Siap diambil di meja sirkulasi.' : 'Ditolak pustakawan.');
        window.SiperpusMockDB.save(db);
        return ok(req);
      }

      case 'loans.returnCopy': {
        const loan = db.loans.find((l) => l.loan_id === payload.loan_id);
        if (!loan) return fail('NOT_FOUND', 'Transaksi pinjam tidak ditemukan.');
        const cond = payload.condition || 'BAIK';
        loan.loan_status = cond === 'HILANG' ? 'LOST' : cond === 'ROBEK' ? 'DAMAGED' : 'RETURNED';
        loan.returned_at = new Date().toISOString();
        loan.fine_amount = Number(payload.fine_amount || 0);
        loan.fine_status = loan.fine_amount > 0 ? 'BELUM_LUNAS' : 'NONE';
        loan.fine_paid_at = null;
        loan.replacement_type = payload.replacement_type || '';
        const book = db.books.find((b) => b.book_id === loan.book_id);
        let becameAvailable = false;
        if (book) {
          const copy = book.copies.find((c) => c.copy_id === loan.copy_id);
          if (copy) {
            copy.condition_status = cond;
            if (cond === 'BAIK') {
              copy.availability_status = 'AVAILABLE';
              becameAvailable = true;
            } else if (cond === 'ROBEK') {
              copy.availability_status = 'MAINTENANCE';
            } else if (cond === 'HILANG') {
              copy.availability_status = payload.replacement_type === 'GANTI_BUKU' ? 'AVAILABLE' : 'LOST';
              if (payload.replacement_type === 'GANTI_BUKU') {
                copy.condition_status = 'BAIK';
                becameAvailable = true;
              }
            }
          }
        }
        if (becameAvailable && db.reservations) {
          const nextRes = db.reservations.find((r) => r.book_id === loan.book_id && r.status === 'WAITING');
          if (nextRes) {
            nextRes.status = 'READY_FOR_PICKUP';
            db.notifications = db.notifications || [];
            db.notifications.unshift({
              notification_id: 'ntf_' + Date.now(),
              member_id: nextRes.member_id,
              title: 'Buku Antrean Tersedia!',
              message: `Buku "${loan.book_title}" yang Anda reservasi kini tersedia dan siap diambil di perpustakaan.`,
              created_at: new Date().toISOString(),
              read: false
            });
          }
        }
        window.SiperpusMockDB.save(db);
        return ok(loan);
      }

      case 'loans.renew': {
        const loan = db.loans.find((l) => l.loan_id === payload.loan_id);
        if (!loan) return fail('NOT_FOUND', 'Transaksi tidak ditemukan.');
        if (loan.renewal_count >= (db.policies?.max_renewals || 2)) return fail('MAX_RENEWAL', 'Batas perpanjangan telah tercapai.');
        const due = new Date(loan.due_at);
        due.setDate(due.getDate() + 7);
        loan.due_at = due.toISOString();
        loan.renewal_count += 1;
        loan.loan_status = 'ACTIVE';
        window.SiperpusMockDB.save(db);
        return ok(loan);
      }

      case 'members.list':
        return ok({ items: db.users });

      case 'members.approve': {
        const user = db.users.find((u) => u.user_id === payload.user_id);
        if (!user) return fail('NOT_FOUND', 'Anggota tidak ditemukan.');
        user.account_status = payload.approve ? 'ACTIVE' : 'REJECTED';
        if (payload.approve && user.member_number === 'MENUNGGU') {
          user.member_number = 'ANG-2026-' + Math.floor(1000 + Math.random() * 9000);
          user.qr_token = 'QR-MBR-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        }
        window.SiperpusMockDB.save(db);
        return ok(user);
      }

      case 'wishlist.toggle': {
        if (!session) return fail('UNAUTHORIZED', 'Silakan login.');
        const idx = db.wishlists.findIndex(
          (w) => w.member_id === session.user.member_id && w.book_id === payload.book_id
        );
        let added = false;
        if (idx >= 0) db.wishlists.splice(idx, 1);
        else {
          db.wishlists.push({ wishlist_id: 'wl_' + Date.now(), member_id: session.user.member_id, book_id: payload.book_id });
          added = true;
        }
        window.SiperpusMockDB.save(db);
        return ok({ added });
      }

      case 'reviews.add': {
        if (!session) return fail('UNAUTHORIZED', 'Silakan login.');
        const rev = {
          review_id: 'rev_' + Date.now(),
          book_id: payload.book_id,
          reviewer_display: session.user.role === 'GURU' ? 'Guru' : `Siswa ${session.user.class_name || ''}`.trim(),
          rating: Number(payload.rating || 5),
          review_text: (payload.review_text || '').trim(),
          created_at: new Date().toISOString().slice(0, 10)
        };
        db.reviews.unshift(rev);
        window.SiperpusMockDB.save(db);
        return ok(rev);
      }

      case 'dashboard.summary': {
        const totalCopies = db.books.reduce((acc, b) => acc + (b.copies ? b.copies.length : 0), 0);
        const availableCopies = db.books.reduce(
          (acc, b) => acc + (b.copies ? b.copies.filter((c) => c.availability_status === 'AVAILABLE').length : 0),
          0
        );
        const enrichedLoans = db.loans
          .filter((l) => l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE')
          .map((l) => {
            const book = db.books.find((b) => b.book_id === l.book_id);
            return Object.assign({}, l, { book_price: l.book_price || (book ? book.price : 75000) });
          });

        return ok({
          totalMembers: db.users.filter((u) => u.account_status === 'ACTIVE').length,
          pendingMembers: db.users.filter((u) => u.account_status === 'PENDING_APPROVAL').length,
          totalTitles: db.books.length,
          totalCopies,
          availableCopies,
          policies: db.policies,
          activeLoans: enrichedLoans,
          overdueLoans: enrichedLoans.filter((l) => l.loan_status === 'OVERDUE' || new Date(l.due_at) < new Date()),
          loanRequests: db.loanRequests,
          reservations: db.reservations || [],
          school_profile: db.school_profile || {},
          announcements: db.announcements,
          notifications: db.notifications,
          challenges: db.challenges,
          popularBooks: [...db.books].sort((a, b) => b.borrow_count - a.borrow_count).slice(0, 4)
        });
      }

      case 'scanner.lookup': {
        const code = (payload.code || '').trim().toUpperCase();
        for (const b of db.books) {
          const cp = (b.copies || []).find((c) => c.inventory_code.toUpperCase() === code);
          if (cp) return ok({ type: 'BOOK_COPY', book: b, copy: cp });
        }
        const member = db.users.find(
          (u) => (u.qr_token || '').toUpperCase() === code || (u.member_number || '').toUpperCase() === code
        );
        if (member) return ok({ type: 'MEMBER', member });
        return fail('NOT_FOUND', `Kode "${code}" tidak dikenali di sistem.`);
      }

      case 'fines.list': {
        const feePerDay = Number(db.policies?.late_fee_per_day ?? 1000);
        const items = db.loans
          .filter((l) => Number(l.fine_amount || 0) > 0 || l.replacement_type || l.loan_status === 'OVERDUE' || l.loan_status === 'LOST' || l.loan_status === 'DAMAGED')
          .map((l) => {
            const book = db.books.find((b) => b.book_id === l.book_id);
            const daysLate = l.returned_at
              ? Math.max(0, Math.ceil((new Date(l.returned_at) - new Date(l.due_at)) / 86400000))
              : Math.max(0, Math.ceil((Date.now() - new Date(l.due_at)) / 86400000));
            const estimatedFine = Number(l.fine_amount || 0) || (daysLate * feePerDay);
            return Object.assign({}, l, {
              book_price: l.book_price || (book ? book.price : 75000),
              fine_amount: estimatedFine,
              fine_status: l.fine_status && l.fine_status !== 'NONE' ? l.fine_status : (l.returned_at ? 'LUNAS' : 'BELUM_LUNAS')
            });
          });
        return ok({ items });
      }

      case 'fines.markPaid': {
        const loan = db.loans.find((l) => l.loan_id === payload.loan_id);
        if (!loan) return fail('NOT_FOUND', 'Data denda tidak ditemukan.');
        loan.fine_status = 'LUNAS';
        loan.fine_paid_at = new Date().toISOString();
        window.SiperpusMockDB.save(db);
        return ok(loan);
      }

      case 'clearance.check': {
        const targetId = payload.member_id || session?.user?.member_id;
        const member = db.users.find((u) => u.member_id === targetId);
        if (!member) return fail('NOT_FOUND', 'Anggota tidak ditemukan.');
        const activeLoans = db.loans.filter(
          (l) => l.member_id === member.member_id && (l.loan_status === 'ACTIVE' || l.loan_status === 'OVERDUE')
        );
        const unpaidFines = db.loans.filter(
          (l) => l.member_id === member.member_id && Number(l.fine_amount || 0) > 0 && l.fine_status !== 'LUNAS'
        );
        const unpaidTotal = unpaidFines.reduce((sum, l) => sum + Number(l.fine_amount || 0), 0);
        return ok({
          eligible: activeLoans.length === 0 && unpaidFines.length === 0,
          activeCount: activeLoans.length,
          unpaidCount: unpaidFines.length,
          unpaidTotal,
          member,
          school: db.school_profile || {
            name: 'SMA Negeri 1 Nusantara',
            npsn: '20532145',
            address: 'Jl. Pendidikan No. 45, Kota Nusantara',
            head_librarian: 'Siti Rahmawati, S.I.Pust.',
            head_nip: '19860412 201001 2 015'
          }
        });
      }

      case 'reservations.list': {
        return ok({ items: db.reservations || [] });
      }

      case 'reservations.create': {
        if (!session) return fail('UNAUTHORIZED', 'Silakan login terlebih dahulu.');
        const book = db.books.find((b) => b.book_id === payload.book_id);
        if (!book) return fail('NOT_FOUND', 'Buku tidak ditemukan.');
        db.reservations = db.reservations || [];
        const dup = db.reservations.find(
          (r) => r.book_id === book.book_id && r.member_id === session.user.member_id && (r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP')
        );
        if (dup) return fail('ALREADY_RESERVED', 'Anda sudah terdaftar di antrean reservasi buku ini.');
        const newRes = {
          reservation_id: 'res_' + Date.now(),
          book_id: book.book_id,
          book_title: book.title,
          member_id: session.user.member_id,
          member_name: session.user.display_name,
          member_number: session.user.member_number,
          status: 'WAITING',
          created_at: new Date().toISOString()
        };
        db.reservations.push(newRes);
        window.SiperpusMockDB.save(db);
        return ok(newRes);
      }

      case 'reservations.cancel': {
        db.reservations = (db.reservations || []).filter((r) => r.reservation_id !== payload.reservation_id);
        window.SiperpusMockDB.save(db);
        return ok({ cancelled: true });
      }

      case 'reservations.promote': {
        const resItem = (db.reservations || []).find((r) => r.reservation_id === payload.reservation_id);
        if (!resItem) return fail('NOT_FOUND', 'Reservasi tidak ditemukan.');
        resItem.status = payload.status || 'READY_FOR_PICKUP';
        db.notifications = db.notifications || [];
        db.notifications.unshift({
          notification_id: 'ntf_' + Date.now(),
          member_id: resItem.member_id,
          title: 'Reservasi Buku Siap Diambil',
          message: `Buku "${resItem.book_title}" siap diambil di meja sirkulasi perpustakaan.`,
          created_at: new Date().toISOString(),
          read: false
        });
        window.SiperpusMockDB.save(db);
        return ok(resItem);
      }

      case 'notifications.sendReminder': {
        const loan = db.loans.find((l) => l.loan_id === payload.loan_id);
        if (!loan) return fail('NOT_FOUND', 'Transaksi tidak ditemukan.');
        db.notifications = db.notifications || [];
        const isOverdue = new Date(loan.due_at) < new Date() || loan.loan_status === 'OVERDUE';
        const notif = {
          notification_id: 'ntf_' + Date.now(),
          member_id: loan.member_id,
          title: isOverdue ? 'Pengingat Terlambat (Pustakawan)' : 'Pengingat Jatuh Tempo',
          message: `Halo ${loan.member_name}, mohon segera mengembalikan buku "${loan.book_title}" (${loan.inventory_code}).`,
          created_at: new Date().toISOString(),
          read: false
        };
        db.notifications.unshift(notif);
        window.SiperpusMockDB.save(db);
        return ok(notif);
      }

      default:
        return fail('UNKNOWN_ACTION', `Action "${action}" belum tersedia.`);
    }
  }

  return { request };
})();
