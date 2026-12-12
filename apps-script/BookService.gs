/**
 * BookService.gs — Katalog, CRUD Buku, Kategori, Rak, Eksemplar Fisik & Ulasan
 */
var BookService = {
  list: function (payload) {
    payload = payload || {};
    var q = String(payload.query || '').trim().toLowerCase();
    var cat = payload.category_id || '';
    var level = payload.level || '';
    var avail = payload.availability || '';
    var format = payload.format || '';
    var page = Number(payload.page || 1);
    var pageSize = Math.min(200, Number(payload.pageSize || 12));

    var copies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES);
    var categories = Repo.findAll(CONFIG.SHEETS.CATEGORIES, function (c) {
      return c.status !== 'INACTIVE';
    });
    var racks = Repo.findAll(CONFIG.SHEETS.RACKS, function (r) {
      return r.status !== 'INACTIVE';
    });
    var reviews = Repo.findAll(CONFIG.SHEETS.REVIEWS);

    var catMap = {};
    categories.forEach(function (c) { catMap[c.category_id] = c.category_name; });

    var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) {
      if (b.catalog_status === 'ARCHIVED') return false;
      return true;
    }).map(function (b) {
      var bookCopies = copies.filter(function (c) { return c.book_id === b.book_id; });
      var availCount = bookCopies.filter(function (c) { return c.availability_status === 'AVAILABLE'; }).length;
      var bookReviews = reviews.filter(function (r) { return r.book_id === b.book_id && r.moderation_status !== 'HIDDEN'; });
      var ratingAvg = bookReviews.length
        ? Math.round((bookReviews.reduce(function (s, r) { return s + Number(r.rating || 5); }, 0) / bookReviews.length) * 10) / 10
        : 5.0;

      return {
        book_id: b.book_id,
        school_id: b.school_id,
        isbn: b.isbn || '-',
        title: b.title || '',
        subtitle: b.subtitle || '',
        author: b.author || '',
        publisher: b.publisher || '-',
        publication_year: Number(b.publication_year || 2025),
        price: Number(b.price || 75000),
        language: b.language || 'Indonesia',
        category_id: b.category_id || '',
        category_name: catMap[b.category_id] || 'Umum',
        recommended_level: b.recommended_level || 'SMA',
        rack_code: b.rack_code || 'RAK-A1',
        book_format: b.book_format || 'FISIK',
        description: b.description || '',
        cover_color: b.cover_color || '#173F67',
        cover_data_url: b.cover_data_url || (b.cover_file_id ? ('https://drive.google.com/thumbnail?id=' + b.cover_file_id + '&sz=w500') : ''),
        pdf_file_id: b.pdf_file_id || '',
        pdf_file_name: b.pdf_file_name || '',
        pdf_data_url: b.pdf_file_id ? ('drive:' + b.pdf_file_id) : (b.pdf_data_url || ''),
        rating_avg: ratingAvg,
        rating_count: bookReviews.length,
        borrow_count: Number(b.borrow_count || 0),
        catalog_status: b.catalog_status || 'PUBLISHED',
        copies: bookCopies,
        total_copies: bookCopies.length,
        available_copies: availCount
      };
    });

    if (q) {
      books = books.filter(function (b) {
        return (
          String(b.title).toLowerCase().indexOf(q) !== -1 ||
          String(b.author).toLowerCase().indexOf(q) !== -1 ||
          String(b.isbn || '').toLowerCase().indexOf(q) !== -1 ||
          String(b.category_name || '').toLowerCase().indexOf(q) !== -1
        );
      });
    }
    if (cat) books = books.filter(function (b) { return b.category_id === cat; });
    if (level) books = books.filter(function (b) { return String(b.recommended_level).toLowerCase().indexOf(level.toLowerCase()) !== -1; });
    if (format) books = books.filter(function (b) { return b.book_format === format; });
    if (avail === 'AVAILABLE') books = books.filter(function (b) { return b.available_copies > 0 || b.book_format === 'DIGITAL'; });

    books.reverse();
    var total = books.length;
    var paged = books.slice((page - 1) * pageSize, page * pageSize);
    return {
      data: { items: paged, categories: categories, racks: racks },
      meta: { page: page, pageSize: pageSize, total: total }
    };
  },

  detail: function (payload, claims) {
    var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) {
      return b.book_id === payload.book_id;
    });
    if (!books.length) return { error: ['NOT_FOUND', 'Buku tidak ditemukan.'] };
    var raw = books[0];
    var categories = Repo.findAll(CONFIG.SHEETS.CATEGORIES);
    var catObj = categories.filter(function (c) { return c.category_id === raw.category_id; })[0];
    var bookCopies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES, function (c) {
      return c.book_id === raw.book_id;
    });
    var availCount = bookCopies.filter(function (c) { return c.availability_status === 'AVAILABLE'; }).length;
    var reviews = Repo.findAll(CONFIG.SHEETS.REVIEWS, function (r) {
      return r.book_id === raw.book_id && r.moderation_status !== 'HIDDEN';
    });

    var pdfDataUrl = raw.pdf_data_url || '';
    if (raw.pdf_file_id) {
      pdfDataUrl = DriveService.readAsDataUrl(raw.pdf_file_id) || ('drive:' + raw.pdf_file_id);
    }

    var book = {
      book_id: raw.book_id,
      school_id: raw.school_id,
      isbn: raw.isbn || '-',
      title: raw.title || '',
      subtitle: raw.subtitle || '',
      author: raw.author || '',
      publisher: raw.publisher || '-',
      publication_year: Number(raw.publication_year || 2025),
      price: Number(raw.price || 75000),
      category_id: raw.category_id || '',
      category_name: catObj ? catObj.category_name : 'Umum',
      recommended_level: raw.recommended_level || 'SMA',
      rack_code: raw.rack_code || 'RAK-A1',
      book_format: raw.book_format || 'FISIK',
      description: raw.description || '',
      cover_color: raw.cover_color || '#173F67',
      cover_data_url: raw.cover_data_url || (raw.cover_file_id ? ('https://drive.google.com/thumbnail?id=' + raw.cover_file_id + '&sz=w500') : ''),
      pdf_file_id: raw.pdf_file_id || '',
      pdf_file_name: raw.pdf_file_name || '',
      pdf_data_url: pdfDataUrl,
      copies: bookCopies,
      total_copies: bookCopies.length,
      available_copies: availCount
    };

    var inWishlist = false;
    var myReservation = null;
    var bookRes = Repo.findAll(CONFIG.SHEETS.RESERVATIONS, function (r) {
      return r.book_id === raw.book_id && (r.status === 'WAITING' || r.status === 'READY_FOR_PICKUP');
    });

    if (claims && claims.uid) {
      var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) { return m.user_id === claims.uid; });
      if (members.length) {
        var mbrId = members[0].member_id;
        var wl = Repo.findAll(CONFIG.SHEETS.WISHLISTS, function (w) {
          return w.member_id === mbrId && w.book_id === raw.book_id;
        });
        inWishlist = wl.length > 0;
        myReservation = bookRes.filter(function (r) { return r.member_id === mbrId; })[0] || null;
      }
    }

    return {
      data: {
        book: book,
        reviews: reviews,
        inWishlist: inWishlist,
        reservationsCount: bookRes.filter(function (r) { return r.status === 'WAITING'; }).length,
        myReservation: myReservation
      }
    };
  },

  create: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    if (!payload.title || !payload.author) return { error: ['VALIDATION_ERROR', 'Judul dan penulis wajib diisi.'] };
    var now = new Date().toISOString();
    var bookId = 'bk_' + Utilities.getUuid().slice(0, 8);

    var coverFileId = '';
    var coverUrl = payload.cover_data_url || '';
    if (coverUrl && coverUrl.indexOf('base64,') !== -1) {
      coverFileId = DriveService.uploadBase64('SIPERPUS_COVERS', 'cover_' + bookId + '.png', coverUrl, true);
      if (coverFileId) coverUrl = 'https://drive.google.com/thumbnail?id=' + coverFileId + '&sz=w500';
    }

    var pdfFileId = '';
    if (payload.pdf_data_url && payload.pdf_data_url.indexOf('base64,') !== -1) {
      pdfFileId = DriveService.uploadBase64('SIPERPUS_PDF', payload.pdf_file_name || ('ebook_' + bookId + '.pdf'), payload.pdf_data_url, false);
    }

    var bookFormat = payload.book_format || 'FISIK';
    var book = {
      book_id: bookId,
      school_id: claims.sid || 'sch_01',
      isbn: payload.isbn || '-',
      title: String(payload.title).trim(),
      subtitle: payload.subtitle || '',
      author: String(payload.author).trim(),
      publisher: payload.publisher || '-',
      publication_year: Number(payload.publication_year || new Date().getFullYear()),
      price: Number(payload.price || 75000),
      language: 'Indonesia',
      category_id: payload.category_id || '',
      recommended_level: payload.recommended_level || 'SMA',
      rack_code: payload.rack_code || 'RAK-A1',
      book_format: bookFormat,
      description: payload.description || '',
      cover_color: payload.cover_color || '#173F67',
      cover_file_id: coverFileId,
      cover_data_url: coverUrl,
      pdf_file_id: pdfFileId,
      pdf_file_name: payload.pdf_file_name || '',
      borrow_count: 0,
      catalog_status: 'PUBLISHED',
      created_at: now,
      updated_at: now
    };
    Repo.insert(CONFIG.SHEETS.BOOKS, book);

    if (pdfFileId) {
      Repo.insert(CONFIG.SHEETS.DIGITAL_RESOURCES, {
        resource_id: 'res_' + Utilities.getUuid().slice(0, 8),
        school_id: claims.sid || 'sch_01',
        book_id: bookId,
        file_id: pdfFileId,
        file_name: payload.pdf_file_name || ('ebook_' + bookId + '.pdf'),
        mime_type: 'application/pdf',
        access_mode: 'PRIVATE_READER',
        uploaded_by: claims.uid,
        status: 'ACTIVE',
        created_at: now,
        updated_at: now
      });
    }

    var qty = bookFormat === 'DIGITAL' ? 0 : Math.max(0, Number(payload.initial_copies || 0));
    for (var i = 0; i < qty; i++) {
      this.addCopy(claims, { book_id: bookId });
    }
    return { data: book };
  },

  update: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var existing = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) { return b.book_id === payload.book_id; });
    if (!existing.length) return { error: ['NOT_FOUND', 'Buku tidak ditemukan.'] };
    var cur = existing[0];

    var patch = {
      title: payload.title !== undefined ? String(payload.title).trim() : cur.title,
      author: payload.author !== undefined ? String(payload.author).trim() : cur.author,
      isbn: payload.isbn !== undefined ? payload.isbn : cur.isbn,
      publisher: payload.publisher !== undefined ? payload.publisher : cur.publisher,
      publication_year: payload.publication_year !== undefined ? Number(payload.publication_year) : cur.publication_year,
      price: payload.price !== undefined ? Number(payload.price) : (cur.price || 75000),
      category_id: payload.category_id !== undefined ? payload.category_id : cur.category_id,
      recommended_level: payload.recommended_level !== undefined ? payload.recommended_level : cur.recommended_level,
      rack_code: payload.rack_code !== undefined ? payload.rack_code : cur.rack_code,
      book_format: payload.book_format !== undefined ? payload.book_format : cur.book_format,
      description: payload.description !== undefined ? payload.description : cur.description,
      updated_at: new Date().toISOString()
    };

    if (payload.cover_data_url !== undefined) {
      if (payload.cover_data_url && payload.cover_data_url.indexOf('base64,') !== -1) {
        var coverId = DriveService.uploadBase64('SIPERPUS_COVERS', 'cover_' + payload.book_id + '.png', payload.cover_data_url, true);
        if (coverId) {
          patch.cover_file_id = coverId;
          patch.cover_data_url = 'https://drive.google.com/thumbnail?id=' + coverId + '&sz=w500';
        }
      } else if (payload.cover_data_url === '') {
        patch.cover_file_id = '';
        patch.cover_data_url = '';
      }
    }

    if (payload.pdf_data_url !== undefined) {
      if (payload.pdf_data_url && payload.pdf_data_url.indexOf('base64,') !== -1) {
        var pdfId = DriveService.uploadBase64('SIPERPUS_PDF', payload.pdf_file_name || ('ebook_' + payload.book_id + '.pdf'), payload.pdf_data_url, false);
        if (pdfId) {
          patch.pdf_file_id = pdfId;
          patch.pdf_file_name = payload.pdf_file_name || ('ebook_' + payload.book_id + '.pdf');
        }
      } else if (payload.pdf_data_url === '') {
        patch.pdf_file_id = '';
        patch.pdf_file_name = '';
      }
    }

    Repo.updateById(CONFIG.SHEETS.BOOKS, 'book_id', payload.book_id, patch);

    if (payload.target_copies !== undefined && patch.book_format !== 'DIGITAL') {
      var target = Math.max(0, Number(payload.target_copies));
      var curCopies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES, function (c) { return c.book_id === payload.book_id; });
      if (curCopies.length < target) {
        var toAdd = target - curCopies.length;
        for (var i = 0; i < toAdd; i++) {
          this.addCopy(claims, { book_id: payload.book_id });
        }
      } else if (curCopies.length > target) {
        var toRemove = curCopies.length - target;
        var availCopies = curCopies.filter(function (c) { return c.availability_status === 'AVAILABLE'; });
        for (var j = availCopies.length - 1; j >= 0 && toRemove > 0; j--) {
          Repo.deleteById(CONFIG.SHEETS.BOOK_COPIES, 'copy_id', availCopies[j].copy_id);
          toRemove--;
        }
      }
    }

    return { data: { book_id: payload.book_id } };
  },

  archive: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var ok = Repo.deleteById(CONFIG.SHEETS.BOOKS, 'book_id', payload.book_id);
    if (!ok) return { error: ['NOT_FOUND', 'Buku tidak ditemukan.'] };
    Repo.deleteAllByCol(CONFIG.SHEETS.BOOK_COPIES, 'book_id', payload.book_id);
    Repo.deleteAllByCol(CONFIG.SHEETS.DIGITAL_RESOURCES, 'book_id', payload.book_id);
    return { data: { book_id: payload.book_id, deleted: true } };
  },

  addCopy: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var invCode = String(payload.inventory_code || '').trim() || ('INV-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000));
    var dup = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES, function (c) {
      return String(c.inventory_code).toLowerCase() === invCode.toLowerCase();
    });
    if (dup.length) return { error: ['DUPLICATE_CODE', 'Kode inventaris ' + invCode + ' sudah dipakai.'] };

    var now = new Date().toISOString();
    var copy = {
      copy_id: 'cp_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      book_id: payload.book_id,
      inventory_code: invCode,
      condition_status: payload.condition_status || 'BAIK',
      availability_status: 'AVAILABLE',
      created_at: now,
      updated_at: now
    };
    Repo.insert(CONFIG.SHEETS.BOOK_COPIES, copy);
    return { data: copy };
  },

  deleteCopy: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var ok = Repo.deleteById(CONFIG.SHEETS.BOOK_COPIES, 'copy_id', payload.copy_id);
    if (!ok) return { error: ['NOT_FOUND', 'Eksemplar tidak ditemukan.'] };
    return { data: { copy_id: payload.copy_id, deleted: true } };
  },

  createCategory: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var name = String(payload.category_name || '').trim();
    if (!name) return { error: ['VALIDATION_ERROR', 'Nama kategori wajib diisi.'] };
    var now = new Date().toISOString();
    var cat = {
      category_id: 'cat_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      category_name: name,
      description: payload.description || '',
      status: 'ACTIVE',
      created_at: now,
      updated_at: now
    };
    Repo.insert(CONFIG.SHEETS.CATEGORIES, cat);
    return { data: cat };
  },

  createRack: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var code = String(payload.rack_code || '').trim().toUpperCase();
    var name = String(payload.rack_name || '').trim();
    if (!code || !name) return { error: ['VALIDATION_ERROR', 'Kode dan nama rak wajib diisi.'] };
    var rack = {
      rack_id: 'rk_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      rack_code: code,
      rack_name: name,
      location_description: payload.location_description || '',
      status: 'ACTIVE'
    };
    Repo.insert(CONFIG.SHEETS.RACKS, rack);
    return { data: rack };
  },

  updateCategory: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var name = String(payload.category_name || '').trim();
    if (!name) return { error: ['VALIDATION_ERROR', 'Nama kategori wajib diisi.'] };
    var ok = Repo.updateById(CONFIG.SHEETS.CATEGORIES, 'category_id', payload.category_id, {
      category_name: name,
      updated_at: new Date().toISOString()
    });
    if (!ok) return { error: ['NOT_FOUND', 'Kategori tidak ditemukan.'] };
    return { data: { category_id: payload.category_id, category_name: name } };
  },

  deleteCategory: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    Repo.deleteById(CONFIG.SHEETS.CATEGORIES, 'category_id', payload.category_id);
    return { data: { deleted: true } };
  },

  updateRack: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var code = String(payload.rack_code || '').trim().toUpperCase();
    var name = String(payload.rack_name || '').trim();
    if (!code || !name) return { error: ['VALIDATION_ERROR', 'Kode dan nama rak wajib diisi.'] };
    var existing = Repo.findAll(CONFIG.SHEETS.RACKS, function (r) { return r.rack_id === payload.rack_id; });
    if (!existing.length) return { error: ['NOT_FOUND', 'Rak tidak ditemukan.'] };
    var oldCode = existing[0].rack_code;
    Repo.updateById(CONFIG.SHEETS.RACKS, 'rack_id', payload.rack_id, {
      rack_code: code,
      rack_name: name
    });
    if (oldCode && oldCode !== code) {
      var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) { return b.rack_code === oldCode; });
      books.forEach(function (b) {
        Repo.updateById(CONFIG.SHEETS.BOOKS, 'book_id', b.book_id, { rack_code: code });
      });
    }
    return { data: { rack_id: payload.rack_id, rack_code: code, rack_name: name } };
  },

  deleteRack: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    Repo.deleteById(CONFIG.SHEETS.RACKS, 'rack_id', payload.rack_id);
    return { data: { deleted: true } };
  },

  addReview: function (claims, payload) {
    var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) { return m.user_id === claims.uid; });
    var mbr = members[0] || {};
    var now = new Date().toISOString();
    var rev = {
      review_id: 'rev_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid || 'sch_01',
      member_id: mbr.member_id || claims.uid,
      book_id: payload.book_id,
      reviewer_display: claims.role === 'GURU' ? 'Guru' : ('Siswa ' + (mbr.class_name || '')).trim(),
      rating: Number(payload.rating || 5),
      review_text: String(payload.review_text || '').trim(),
      moderation_status: 'PUBLISHED',
      created_at: now.slice(0, 10),
      updated_at: now
    };
    Repo.insert(CONFIG.SHEETS.REVIEWS, rev);
    return { data: rev };
  }
};
