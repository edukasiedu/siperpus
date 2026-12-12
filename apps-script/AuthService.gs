/**
 * AuthService.gs — Autentikasi, hashing password dengan salt, & token sesi HMAC
 */
var AuthService = {
  hashPassword: function (password, salt) {
    var raw = salt + ':' + password;
    var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw);
    return Utilities.base64Encode(bytes);
  },

  signToken: function (user) {
    var secret = getProp_('AUTH_SECRET') || 'dev-secret-ganti-di-produksi';
    var exp = Math.floor(Date.now() / 1000) + CONFIG.TOKEN_TTL_SECONDS;
    var payload = Utilities.base64EncodeWebSafe(JSON.stringify({
      uid: user.user_id,
      role: user.role,
      sid: user.school_id,
      exp: exp
    }));
    var sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret));
    return payload + '.' + sig;
  },

  verifyToken: function (token) {
    if (!token || token.indexOf('.') === -1) return null;
    var parts = token.split('.');
    var secret = getProp_('AUTH_SECRET') || 'dev-secret-ganti-di-produksi';
    var expectedSig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], secret));
    if (parts[1] !== expectedSig) return null;
    var data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
    if (data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  },

  login: function (payload) {
    var email = String(payload.email || '').trim().toLowerCase();
    var users = Repo.findAll(CONFIG.SHEETS.USERS, function (u) {
      return String(u.email).toLowerCase() === email;
    });
    if (!users.length) return { error: ['AUTH_FAILED', 'Email atau kata sandi salah.'] };
    var user = users[0];
    var hash = this.hashPassword(String(payload.password || ''), String(user.password_salt || ''));
    if (hash !== user.password_hash) return { error: ['AUTH_FAILED', 'Email atau kata sandi salah.'] };
    if (user.account_status !== 'ACTIVE') {
      return { error: ['ACCOUNT_INACTIVE', 'Status akun Anda: ' + user.account_status] };
    }
    var members = Repo.findAll(CONFIG.SHEETS.MEMBERS, function (m) {
      return m.user_id === user.user_id;
    });
    var member = members[0] || {};
    return {
      data: {
        token: this.signToken(user),
        user: {
          user_id: user.user_id,
          school_id: user.school_id,
          email: user.email,
          display_name: user.display_name,
          role: user.role,
          account_status: user.account_status,
          member_id: member.member_id || '',
          member_number: member.member_number || '',
          education_level: member.education_level || 'SMA',
          class_name: member.class_name || '-',
          qr_token: member.qr_token || ''
        }
      }
    };
  },

  register: function (payload) {
    var email = String(payload.email || '').trim().toLowerCase();
    if (!email || !payload.full_name || !payload.password) {
      return { error: ['VALIDATION_ERROR', 'Data pendaftaran belum lengkap.'] };
    }
    var exists = Repo.findAll(CONFIG.SHEETS.USERS, function (u) {
      return String(u.email).toLowerCase() === email;
    });
    if (exists.length) return { error: ['DUPLICATE_EMAIL', 'Email sudah terdaftar.'] };

    var now = new Date().toISOString();
    var userId = 'usr_' + Utilities.getUuid().slice(0, 8);
    var salt = Utilities.getUuid();
    var role = payload.member_type === 'GURU' ? CONFIG.ROLES.GURU : CONFIG.ROLES.SISWA;

    Repo.insert(CONFIG.SHEETS.USERS, {
      user_id: userId,
      school_id: 'sch_01',
      email: email,
      password_hash: this.hashPassword(payload.password, salt),
      password_salt: salt,
      display_name: String(payload.full_name).trim(),
      role: role,
      account_status: 'PENDING_APPROVAL',
      created_at: now,
      updated_at: now
    });

    Repo.insert(CONFIG.SHEETS.MEMBERS, {
      member_id: 'mbr_' + Utilities.getUuid().slice(0, 8),
      user_id: userId,
      school_id: 'sch_01',
      member_number: 'MENUNGGU',
      full_name: String(payload.full_name).trim(),
      member_type: role,
      education_level: payload.education_level || 'SMA',
      class_name: payload.class_name || '-',
      approval_status: 'PENDING_APPROVAL',
      created_at: now,
      updated_at: now
    });

    return {
      data: {
        user_id: userId,
        account_status: 'PENDING_APPROVAL',
        message: 'Pendaftaran berhasil! Menunggu persetujuan admin sekolah.'
      }
    };
  }
};
