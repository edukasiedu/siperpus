/**
 * BookService.gs — Katalog, CRUD Buku & Eksemplar Fisik
 */
var BookService = {
  list: function (payload) {
    var q = String(payload.query || '').trim().toLowerCase();
    var page = Number(payload.page || 1);
    var pageSize = Math.min(200, Number(payload.pageSize || 12));

    var copies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES);
    var categories = Repo.findAll(CONFIG.SHEETS.CATEGORIES);
    var racks = Repo.findAll(CONFIG.SHEETS.RACKS);
    var catMap = {};
    categories.forEach(function (c) { catMap[c.category_id] = c.category_name; });

    var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) {
      if (b.catalog_status === 'ARCHIVED') return false;
      if (q) {
        var match =
          String(b.title).toLowerCase().indexOf(q) !== -1 ||
          String(b.author).toLowerCase().indexOf(q) !== -1 ||
          String(b.isbn).toLowerCase().indexOf(q) !== -1;
        if (!match) return false;
      }
      if (payload.category_id && b.category_id !== payload.category_id) return false;
      return true;
    }).map(function (b) {
      var bookCopies = copies.filter(function (c) { return c.book_id === b.book_id; });
      var avail = bookCopies.filter(function (c) { return c.availability_status === 'AVAILABLE'; }).length;
      b.category_name = catMap[b.category_id] || 'Umum';
      b.copies = bookCopies;
      b.total_copies = bookCopies.length;
      b.available_copies = avail;
      return b;
    });

    var total = books.length;
    var paged = books.slice((page - 1) * pageSize, page * pageSize);
    return {
      data: { items: paged, categories: categories, racks: racks },
      meta: { page: page, pageSize: pageSize, total: total }
    };
  },

  detail: function (payload) {
    var books = Repo.findAll(CONFIG.SHEETS.BOOKS, function (b) {
      return b.book_id === payload.book_id;
    });
    if (!books.length) return { error: ['NOT_FOUND', 'Buku tidak ditemukan.'] };
    var book = books[0];
    book.copies = Repo.findAll(CONFIG.SHEETS.BOOK_COPIES, function (c) {
      return c.book_id === book.book_id;
    });
    var reviews = Repo.findAll(CONFIG.SHEETS.REVIEWS, function (r) {
      return r.book_id === book.book_id && r.moderation_status !== 'HIDDEN';
    });
    return { data: { book: book, reviews: reviews } };
  },

  create: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    if (!payload.title || !payload.author) return { error: ['VALIDATION_ERROR', 'Judul dan penulis wajib diisi.'] };
    var now = new Date().toISOString();
    var bookId = 'bk_' + Utilities.getUuid().slice(0, 8);
    var book = {
      book_id: bookId,
      school_id: claims.sid,
      isbn: payload.isbn || '',
      title: String(payload.title).trim(),
      author: String(payload.author).trim(),
      publisher: payload.publisher || '',
      publication_year: payload.publication_year || new Date().getFullYear(),
      category_id: payload.category_id || '',
      recommended_level: payload.recommended_level || 'SMA',
      description: payload.description || '',
      catalog_status: 'PUBLISHED',
      created_at: now,
      updated_at: now
    };
    Repo.insert(CONFIG.SHEETS.BOOKS, book);
    var qty = Math.max(0, Number(payload.initial_copies || 0));
    for (var i = 0; i < qty; i++) {
      this.addCopy(claims, { book_id: bookId });
    }
    return { data: book };
  },

  update: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var ok = Repo.updateById(CONFIG.SHEETS.BOOKS, 'book_id', payload.book_id, {
      title: payload.title,
      author: payload.author,
      isbn: payload.isbn,
      publisher: payload.publisher,
      publication_year: payload.publication_year,
      category_id: payload.category_id,
      recommended_level: payload.recommended_level,
      description: payload.description,
      updated_at: new Date().toISOString()
    });
    if (!ok) return { error: ['NOT_FOUND', 'Buku tidak ditemukan.'] };
    return { data: { book_id: payload.book_id } };
  },

  archive: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var ok = Repo.updateById(CONFIG.SHEETS.BOOKS, 'book_id', payload.book_id, {
      catalog_status: 'ARCHIVED',
      updated_at: new Date().toISOString()
    });
    if (!ok) return { error: ['NOT_FOUND', 'Buku tidak ditemukan.'] };
    return { data: { book_id: payload.book_id, archived: true } };
  },

  addCopy: function (claims, payload) {
    Authz.requireRole(claims, [CONFIG.ROLES.PUSTAKAWAN, CONFIG.ROLES.ADMIN_SEKOLAH, CONFIG.ROLES.SUPER_ADMIN]);
    var now = new Date().toISOString();
    var copy = {
      copy_id: 'cp_' + Utilities.getUuid().slice(0, 8),
      school_id: claims.sid,
      book_id: payload.book_id,
      inventory_code: payload.inventory_code || ('INV-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000)),
      condition_status: payload.condition_status || 'BAIK',
      availability_status: 'AVAILABLE',
      created_at: now,
      updated_at: now
    };
    Repo.insert(CONFIG.SHEETS.BOOK_COPIES, copy);
    return { data: copy };
  }
};
