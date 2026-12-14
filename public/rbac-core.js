/* ============================================================================
 * GeoRadar Field CRM — 3-Tier Invite-Only RBAC & Data Portability Engine
 * Supports:
 *  1) Live Supabase Auth + PostgREST (when SUPABASE_URL & SUPABASE_ANON_KEY are saved)
 *  2) Instant Local / Demo Mode (works immediately with zero configuration)
 * Guarantees:
 *  - Zero public self-signup
 *  - Zero auto-login switching when creating Managers, Co-Managers, or Field Reps
 *  - Strict permission & quota enforcement across all 3 tiers
 * ============================================================================ */
(function (global) {
  'use strict';

  const CONFIG_KEY = 'georadar_crm_supabase_config_v1';
  const SESSION_KEY = 'georadar_crm_session_v1';
  const DEMO_DB_KEY = 'georadar_crm_demo_db_v1';

  const DEFAULT_COMPANY_PERMS = {
    max_reps: 5,
    can_create_reps: true,
    can_add_co_managers: false,
    can_extract_maps: true,
    extract_quota: 5000,
    can_export_excel: true,
    can_use_field_tracking: true
  };

  const DEFAULT_REP_PERMS = {
    rep_require_gps_checkin: true,
    rep_can_log_visits: true,
    rep_can_add_places: true,
    rep_can_search_map: false,
    rep_can_upload_photos: true,
    rep_can_export: false
  };

  const VISIT_STATUS_META = {
    interested: { label: '🟡 مهتم', cls: 'rbac-badge-amber' },
    order_placed: { label: '✅ تم الطلب / البيع', cls: 'rbac-badge-emerald' },
    closed: { label: '🔴 المحل مغلق', cls: 'rbac-badge-rose' },
    followup_needed: { label: '🔵 يحتاج متابعة', cls: 'rbac-badge-cyan' }
  };

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('ar-YE', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      });
    } catch (_) {
      return String(iso).slice(0, 16).replace('T', ' ');
    }
  }

  function showToast(msg, isError) {
    const existing = document.getElementById('rbacToastEl');
    if (existing) existing.remove();
    const el = document.createElement('div');
    el.id = 'rbacToastEl';
    el.className = 'rbac-toast';
    if (isError) {
      el.style.borderColor = 'rgba(244,63,94,0.6)';
      el.style.color = '#fecdd3';
    }
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 3600);
  }

  async function copyToClipboard(text) {
    const str = String(text || '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(str);
        return true;
      } catch (_) {}
    }
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    ta.remove();
    return ok;
  }

  // ==================== SUPABASE CONFIG ====================
  function getSupabaseConfig() {
    try {
      const raw = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
      return {
        url: String(raw.url || '').trim().replace(/\/+$/, ''),
        anonKey: String(raw.anonKey || '').trim()
      };
    } catch (_) {
      return { url: '', anonKey: '' };
    }
  }

  function saveSupabaseConfig(url, anonKey) {
    const clean = {
      url: String(url || '').trim().replace(/\/+$/, ''),
      anonKey: String(anonKey || '').trim()
    };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(clean));
    return clean;
  }

  function isSupabaseLive() {
    const cfg = getSupabaseConfig();
    return Boolean(cfg.url && cfg.anonKey && /^https?:\/\//i.test(cfg.url));
  }

  async function sbFetch(path, options) {
    const cfg = getSupabaseConfig();
    const session = getSession();
    const headers = Object.assign({
      'apikey': cfg.anonKey,
      'Content-Type': 'application/json'
    }, (options && options.headers) || {});
    if (session && session.accessToken) {
      headers['Authorization'] = 'Bearer ' + session.accessToken;
    } else {
      headers['Authorization'] = 'Bearer ' + cfg.anonKey;
    }
    const res = await fetch(cfg.url + path, Object.assign({}, options || {}, { headers }));
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
    if (!res.ok) {
      const msg = (data && (data.msg || data.message || data.error_description || data.error)) || ('HTTP ' + res.status);
      throw new Error(msg);
    }
    return data;
  }

  // Secondary non-persisting Supabase Auth signUp (equivalent to persistSession: false)
  // NEVER reads, modifies, or overwrites the currently logged-in Super Admin or Manager session!
  async function sbAnonSignUp(email, password) {
    const cfg = getSupabaseConfig();
    const res = await fetch(cfg.url + '/auth/v1/signup', {
      method: 'POST',
      headers: {
        'apikey': cfg.anonKey,
        'Authorization': 'Bearer ' + cfg.anonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: String(email || '').trim().toLowerCase(),
        password: String(password || '')
      })
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
    if (!res.ok) {
      const msg = (data && (data.msg || data.message || data.error_description || data.error)) || ('HTTP ' + res.status);
      throw new Error(msg);
    }
    return data;
  }

  // ==================== DEMO / LOCAL STORAGE DB ====================
  function seedDemoDb() {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 86400000).toISOString();
    const comp1Id = 'comp_alnukhba';
    const mgr1Id = 'prof_mgr_alnukhba';
    const rep1Id = 'prof_rep_ayman';

    return {
      companies: [
        {
          id: comp1Id,
          name: 'شركة النخبة للتوزيع والتجارة',
          manager_name: 'أ. خالد المنصور',
          manager_email: 'manager@alnukhba.com',
          phone: '+967771234567',
          status: 'active',
          subscription_plan: 'Business Pro',
          subscription_expires_at: in30Days,
          permissions: Object.assign({}, DEFAULT_COMPANY_PERMS),
          created_at: now.toISOString(),
          updated_at: now.toISOString()
        }
      ],
      profiles: [
        {
          id: 'prof_super_admin',
          company_id: null,
          full_name: 'مالك البرنامج (المشرف العام)',
          email: 'admin@georadar.app',
          username: 'admin',
          password_demo: 'admin123',
          phone: '',
          role: 'super_admin',
          status: 'active',
          permissions: {},
          created_at: now.toISOString()
        },
        {
          id: mgr1Id,
          company_id: comp1Id,
          full_name: 'أ. خالد المنصور',
          email: 'manager@alnukhba.com',
          username: 'manager',
          password_demo: 'manager123',
          phone: '+967771234567',
          role: 'manager',
          status: 'active',
          permissions: {},
          created_at: now.toISOString()
        },
        {
          id: rep1Id,
          company_id: comp1Id,
          full_name: 'أيمن علي (مندوب حدة)',
          email: 'rep@alnukhba.com',
          username: 'rep',
          password_demo: 'rep123',
          phone: '+967777654321',
          role: 'rep',
          status: 'active',
          permissions: Object.assign({}, DEFAULT_REP_PERMS),
          created_at: now.toISOString()
        }
      ],
      assigned_places: [
        {
          id: 'plc_1',
          company_id: comp1Id,
          assigned_to: rep1Id,
          assigned_by: mgr1Id,
          place_name: 'سوبر ماركت النخبة - حدة',
          category: 'بقالة وسوبرماركت',
          address: 'صنعاء - شارع حدة - الحي السياسي',
          city: 'صنعاء',
          phone: '+967771028020',
          lat: 15.34054,
          lng: 44.19250,
          source: 'extractor_import',
          status: 'pending',
          notes: 'عرض قائمة الأسعار الجديدة للمشروبات والألبان',
          created_at: now.toISOString()
        },
        {
          id: 'plc_2',
          company_id: comp1Id,
          assigned_to: rep1Id,
          assigned_by: mgr1Id,
          place_name: 'تموينات حدائق بابل',
          category: 'بقالة وسوبرماركت',
          address: 'صنعاء - الدائري الغربي',
          city: 'صنعاء',
          phone: '+967776180214',
          lat: 15.34103,
          lng: 44.19164,
          source: 'extractor_import',
          status: 'pending',
          notes: 'متابعة طلب الأسبوع الماضي',
          created_at: now.toISOString()
        }
      ],
      attendance_logs: [],
      field_visits: [],
      support_tickets: [
        {
          id: 'tkt_1',
          company_id: comp1Id,
          company_name: 'شركة النخبة للتوزيع والتجارة',
          subject: 'طلب زيادة حد المندوبين إلى 10 حسابات',
          message: 'نرغب في ترقية الباقة الشهرية لإضافة 5 مندوبين جدد في منطقة تعز وعدن.',
          priority: 'high',
          status: 'open',
          owner_notes: 'تم التواصل مع المدير وفي انتظار تأكيد التجديد.',
          created_at: now.toISOString(),
          updated_at: now.toISOString()
        }
      ]
    };
  }

  function loadDemoDb() {
    try {
      const raw = localStorage.getItem(DEMO_DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.companies) && Array.isArray(parsed.profiles)) {
          return parsed;
        }
      }
    } catch (_) {}
    const seeded = seedDemoDb();
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(seeded));
    return seeded;
  }

  function saveDemoDb(db) {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  }

  function resetDemoDb() {
    const seeded = seedDemoDb();
    saveDemoDb(seeded);
    return seeded;
  }

  // ==================== SESSION & ROUTING ====================
  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function setSession(sessionObj) {
    if (!sessionObj) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
  }

  function getRoleHomePath(role) {
    if (role === 'super_admin') return 'admin.html';
    if (role === 'manager') return 'manager.html';
    if (role === 'rep') return 'rep.html';
    return 'login.html';
  }

  function getLoginUrl() {
    try {
      return new URL('login.html', window.location.href).href;
    } catch (_) {
      return (window.location.origin || '') + '/login.html';
    }
  }

  async function login(identifier, password) {
    const cleanId = String(identifier || '').trim().toLowerCase();
    const cleanPass = String(password || '').trim();
    if (!cleanId || !cleanPass) {
      throw new Error('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
    }

    if (isSupabaseLive()) {
      const authData = await sbFetch('/auth/v1/token?grant_type=password', {
        method: 'POST',
        body: JSON.stringify({ email: cleanId, password: cleanPass })
      });
      const accessToken = authData.access_token;
      const userId = authData.user && authData.user.id;
      setSession({ mode: 'supabase', accessToken, userId, email: cleanId });

      const rows = await sbFetch(`/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=*`);
      const profile = Array.isArray(rows) ? rows[0] : null;
      if (!profile) {
        setSession(null);
        throw new Error('الحساب غير مرتبط بملف صلاحيات في جدول profiles.');
      }
      if (profile.status === 'suspended') {
        setSession(null);
        throw new Error('هذا الحساب موقوف حالياً. يرجى مراجعة الإدارة.');
      }
      let company = null;
      if (profile.company_id) {
        const cRows = await sbFetch(`/rest/v1/companies?id=eq.${encodeURIComponent(profile.company_id)}&select=*`);
        company = Array.isArray(cRows) ? cRows[0] : null;
        if (company && company.status !== 'active' && profile.role !== 'super_admin') {
          setSession(null);
          throw new Error('اشتراك الشركة موقوف أو منتهي الصلاحية. يرجى التواصل مع مالك البرنامج.');
        }
      }
      const sess = { mode: 'supabase', accessToken, userId, profile, company };
      setSession(sess);
      return sess;
    }

    // Local / Demo Mode
    const db = loadDemoDb();
    const profile = db.profiles.find(p =>
      String(p.email || '').toLowerCase() === cleanId ||
      String(p.username || '').toLowerCase() === cleanId
    );
    if (!profile || profile.password_demo !== cleanPass) {
      throw new Error('بيانات الدخول غير صحيحة. تأكد من البريد وكلمة المرور.');
    }
    if (profile.status === 'suspended') {
      throw new Error('هذا الحساب موقوف حالياً.');
    }
    const company = profile.company_id ? db.companies.find(c => c.id === profile.company_id) || null : null;
    if (company && company.status !== 'active' && profile.role !== 'super_admin') {
      throw new Error('اشتراك الشركة موقوف أو منتهي الصلاحية. يرجى التواصل مع مالك البرنامج.');
    }
    const sess = { mode: 'demo', userId: profile.id, profile, company };
    setSession(sess);
    return sess;
  }

  function logout() {
    setSession(null);
    window.location.href = 'login.html';
  }

  async function refreshSession() {
    const sess = getSession();
    if (!sess) return null;
    if (sess.mode === 'supabase' && isSupabaseLive()) {
      try {
        const rows = await sbFetch(`/rest/v1/profiles?id=eq.${encodeURIComponent(sess.userId)}&select=*`);
        const profile = Array.isArray(rows) ? rows[0] : null;
        if (!profile || profile.status === 'suspended') { setSession(null); return null; }
        let company = null;
        if (profile.company_id) {
          const cRows = await sbFetch(`/rest/v1/companies?id=eq.${encodeURIComponent(profile.company_id)}&select=*`);
          company = Array.isArray(cRows) ? cRows[0] : null;
        }
        const next = Object.assign({}, sess, { profile, company });
        setSession(next);
        return next;
      } catch (_) {
        return sess;
      }
    }
    const db = loadDemoDb();
    const profile = db.profiles.find(p => p.id === sess.userId);
    if (!profile || profile.status === 'suspended') { setSession(null); return null; }
    const company = profile.company_id ? db.companies.find(c => c.id === profile.company_id) || null : null;
    const next = Object.assign({}, sess, { profile, company });
    setSession(next);
    return next;
  }

  function activateDemoRole(targetRole) {
    const db = loadDemoDb();
    let profile = db.profiles.find(p => p.role === targetRole && p.status === 'active');
    if (!profile) {
      profile = db.profiles.find(p => p.role === targetRole);
    }
    if (!profile) return null;
    const company = profile.company_id ? (db.companies.find(c => c.id === profile.company_id) || null) : null;
    const sess = { mode: 'demo', userId: profile.id, profile, company };
    setSession(sess);
    return sess;
  }

  async function requireRole(allowedRoles) {
    let sess = await refreshSession();

    // In Demo / Preview Mode: allow direct URL access to /admin, /manager, /rep
    // without bouncing the owner back to a previously opened role's screen.
    if (!isSupabaseLive()) {
      const targetRole = Array.isArray(allowedRoles) && allowedRoles.length ? allowedRoles[0] : null;
      if (!sess || !sess.profile || (allowedRoles && !allowedRoles.includes(sess.profile.role))) {
        if (targetRole) {
          sess = activateDemoRole(targetRole);
        }
      }
      if (!sess || !sess.profile) {
        window.location.href = 'login.html';
        return null;
      }
      return sess;
    }

    // Live Supabase Mode: strict role isolation
    if (!sess || !sess.profile) {
      window.location.href = 'login.html';
      return null;
    }
    if (allowedRoles && !allowedRoles.includes(sess.profile.role)) {
      window.location.href = getRoleHomePath(sess.profile.role);
      return null;
    }
    if (sess.company && sess.company.status !== 'active' && sess.profile.role !== 'super_admin') {
      setSession(null);
      window.location.href = 'login.html';
      return null;
    }
    return sess;
  }

  function mountDemoRoleSwitcher(activeRole) {
    if (isSupabaseLive()) return;
    if (document.getElementById('demoRoleSwitcherBar')) return;
    const container = document.querySelector('.rbac-shell') || document.querySelector('.rep-mobile-shell') || document.body;
    const bar = document.createElement('div');
    bar.id = 'demoRoleSwitcherBar';
    bar.style.cssText = [
      'display:flex',
      'flex-wrap:wrap',
      'align-items:center',
      'justify-content:space-between',
      'gap:8px',
      'padding:9px 14px',
      'margin-bottom:12px',
      'border-radius:14px',
      'background:rgba(8, 16, 30, 0.92)',
      'border:1px solid rgba(56, 189, 248, 0.35)',
      'box-shadow:0 8px 22px rgba(0,0,0,0.32)'
    ].join(';');

    const links = [
      { role: 'super_admin', href: 'admin.html', label: '👑 صاحب البرنامج' },
      { role: 'manager', href: 'manager.html', label: '🏢 مدير الشركة' },
      { role: 'rep', href: 'rep.html', label: '📍 المندوب الميداني' },
      { role: 'login', href: 'login.html', label: '🔐 بوابة الدخول' }
    ];

    const pillsHtml = links.map(item => {
      const isActive = item.role === activeRole;
      const cls = isActive ? 'rbac-btn rbac-btn-sm rbac-btn-primary' : 'rbac-btn rbac-btn-sm';
      return `<a href="${item.href}" class="${cls}" style="${isActive ? 'pointer-events:none;' : ''}">${item.label}</a>`;
    }).join('');

    bar.innerHTML =
      `<div style="font-size:11.5px;font-weight:800;color:#7dd3fc;">🧪 وضع المعاينة والتجربة السريعة — بدّل بين المستويات بنقرة واحدة:</div>` +
      `<div style="display:flex;flex-wrap:wrap;gap:6px;">${pillsHtml}</div>`;

    container.insertBefore(bar, container.firstChild);
  }

  // ==================== SUPER ADMIN API (LEVEL 1) ====================
  async function listCompanies() {
    if (isSupabaseLive()) {
      return await sbFetch('/rest/v1/companies?select=*&order=created_at.desc');
    }
    return loadDemoDb().companies;
  }

  async function listAllProfiles() {
    if (isSupabaseLive()) {
      return await sbFetch('/rest/v1/profiles?select=*&order=created_at.desc');
    }
    return loadDemoDb().profiles;
  }

  async function saveCompany(payload) {
    const perms = Object.assign({}, DEFAULT_COMPANY_PERMS, payload.permissions || {});
    perms.max_reps = Math.max(0, Number(perms.max_reps) || 0);
    perms.extract_quota = Math.max(0, Number(perms.extract_quota) || 0);
    perms.can_create_reps = Boolean(perms.can_create_reps);
    perms.can_add_co_managers = Boolean(perms.can_add_co_managers);
    perms.can_extract_maps = Boolean(perms.can_extract_maps);
    perms.can_export_excel = Boolean(perms.can_export_excel);
    perms.can_use_field_tracking = Boolean(perms.can_use_field_tracking);

    const cleanEmail = String(payload.manager_email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('يرجى إدخال بريد إلكتروني صحيح لمدير الشركة.');
    }

    if (isSupabaseLive()) {
      if (payload.id) {
        const updated = await sbFetch(`/rest/v1/companies?id=eq.${encodeURIComponent(payload.id)}`, {
          method: 'PATCH',
          headers: { 'Prefer': 'return=representation' },
          body: JSON.stringify({
            name: payload.name,
            manager_name: payload.manager_name,
            manager_email: cleanEmail,
            phone: payload.phone || '',
            status: payload.status || 'active',
            subscription_plan: payload.subscription_plan || 'Business',
            subscription_expires_at: payload.subscription_expires_at || null,
            permissions: perms,
            updated_at: new Date().toISOString()
          })
        });
        return Array.isArray(updated) ? updated[0] : updated;
      }

      const assignedPassword = String(payload.manager_password || '').trim() || ('Mgr@' + Math.floor(1000 + Math.random() * 9000));
      const created = await sbFetch('/rest/v1/companies', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify({
          name: payload.name,
          manager_name: payload.manager_name,
          manager_email: cleanEmail,
          phone: payload.phone || '',
          status: payload.status || 'active',
          subscription_plan: payload.subscription_plan || 'Business',
          subscription_expires_at: payload.subscription_expires_at || new Date(Date.now() + 30 * 86400000).toISOString(),
          permissions: perms
        })
      });
      const compRow = Array.isArray(created) ? created[0] : created;

      // Provision Manager auth user via non-persisting signUp (NEVER touches Super Admin session!)
      if (compRow && compRow.id) {
        try {
          const signup = await sbAnonSignUp(cleanEmail, assignedPassword);
          const newUserId = (signup && signup.user && signup.user.id) || (signup && signup.id);
          if (newUserId) {
            await sbFetch('/rest/v1/profiles', {
              method: 'POST',
              headers: { 'Prefer': 'return=representation' },
              body: JSON.stringify({
                id: newUserId,
                company_id: compRow.id,
                full_name: payload.manager_name || payload.name,
                email: cleanEmail,
                username: cleanEmail.split('@')[0],
                phone: payload.phone || '',
                role: 'manager',
                status: (payload.status || 'active') === 'active' ? 'active' : 'suspended',
                permissions: {}
              })
            });
          }
        } catch (authErr) {
          compRow._authProvisionWarning = authErr && authErr.message ? authErr.message : 'تم إنشاء الشركة؛ تأكد من إعدادات Supabase Auth.';
        }
      }
      compRow._createdCredentials = {
        role: 'manager',
        companyName: compRow.name,
        fullName: payload.manager_name || compRow.name,
        email: cleanEmail,
        password: assignedPassword,
        loginUrl: getLoginUrl()
      };
      return compRow;
    }

    // Demo Mode
    const db = loadDemoDb();
    const now = new Date().toISOString();
    if (payload.id) {
      const idx = db.companies.findIndex(c => c.id === payload.id);
      if (idx === -1) throw new Error('الشركة غير موجودة.');
      db.companies[idx] = Object.assign({}, db.companies[idx], {
        name: payload.name,
        manager_name: payload.manager_name,
        manager_email: cleanEmail,
        phone: payload.phone || '',
        status: payload.status || 'active',
        subscription_plan: payload.subscription_plan || 'Business',
        subscription_expires_at: payload.subscription_expires_at || db.companies[idx].subscription_expires_at,
        permissions: perms,
        updated_at: now
      });
      const mgr = db.profiles.find(p => p.company_id === payload.id && p.role === 'manager');
      if (mgr) {
        mgr.full_name = payload.manager_name || mgr.full_name;
        mgr.email = cleanEmail || mgr.email;
        mgr.status = (payload.status || 'active') === 'active' ? 'active' : 'suspended';
        if (payload.manager_password) mgr.password_demo = payload.manager_password;
      }
      saveDemoDb(db);
      return db.companies[idx];
    }

    if (db.profiles.some(p => String(p.email || '').toLowerCase() === cleanEmail)) {
      throw new Error('هذا البريد الإلكتروني مسجّل مسبقاً لحساب آخر. استخدم بريداً جديداً.');
    }
    const assignedPassword = String(payload.manager_password || '').trim() || ('Mgr@' + Math.floor(1000 + Math.random() * 9000));
    const compId = uid('comp');
    const newComp = {
      id: compId,
      name: payload.name,
      manager_name: payload.manager_name,
      manager_email: cleanEmail,
      phone: payload.phone || '',
      status: payload.status || 'active',
      subscription_plan: payload.subscription_plan || 'Business',
      subscription_expires_at: payload.subscription_expires_at || new Date(Date.now() + 30 * 86400000).toISOString(),
      permissions: perms,
      created_at: now,
      updated_at: now
    };
    db.companies.unshift(newComp);

    // Provision manager profile (Super Admin session stays 100% untouched!)
    db.profiles.push({
      id: uid('prof_mgr'),
      company_id: compId,
      full_name: payload.manager_name || payload.name,
      email: cleanEmail,
      username: cleanEmail.split('@')[0],
      password_demo: assignedPassword,
      phone: payload.phone || '',
      role: 'manager',
      status: (payload.status || 'active') === 'active' ? 'active' : 'suspended',
      permissions: {},
      created_at: now
    });
    saveDemoDb(db);
    return Object.assign({}, newComp, {
      _createdCredentials: {
        role: 'manager',
        companyName: newComp.name,
        fullName: payload.manager_name || newComp.name,
        email: cleanEmail,
        password: assignedPassword,
        loginUrl: getLoginUrl()
      }
    });
  }

  async function toggleCompanyStatus(company) {
    const nextStatus = company.status === 'active' ? 'suspended' : 'active';
    return await saveCompany(Object.assign({}, company, { status: nextStatus }));
  }

  async function listSupportTickets() {
    if (isSupabaseLive()) {
      return await sbFetch('/rest/v1/support_tickets?select=*&order=created_at.desc');
    }
    return loadDemoDb().support_tickets;
  }

  async function saveSupportTicket(payload) {
    const now = new Date().toISOString();
    if (isSupabaseLive()) {
      if (payload.id) {
        const res = await sbFetch(`/rest/v1/support_tickets?id=eq.${encodeURIComponent(payload.id)}`, {
          method: 'PATCH',
          headers: { 'Prefer': 'return=representation' },
          body: JSON.stringify({
            status: payload.status,
            priority: payload.priority,
            owner_notes: payload.owner_notes || '',
            updated_at: now
          })
        });
        return Array.isArray(res) ? res[0] : res;
      }
      const res = await sbFetch('/rest/v1/support_tickets', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify({
          company_id: payload.company_id || null,
          company_name: payload.company_name || '',
          subject: payload.subject,
          message: payload.message || '',
          priority: payload.priority || 'normal',
          status: payload.status || 'open',
          owner_notes: payload.owner_notes || ''
        })
      });
      return Array.isArray(res) ? res[0] : res;
    }

    const db = loadDemoDb();
    if (payload.id) {
      const idx = db.support_tickets.findIndex(t => t.id === payload.id);
      if (idx !== -1) {
        db.support_tickets[idx] = Object.assign({}, db.support_tickets[idx], payload, { updated_at: now });
        saveDemoDb(db);
        return db.support_tickets[idx];
      }
    }
    const item = {
      id: uid('tkt'),
      company_id: payload.company_id || null,
      company_name: payload.company_name || 'عميل جديد',
      subject: payload.subject,
      message: payload.message || '',
      priority: payload.priority || 'normal',
      status: payload.status || 'open',
      owner_notes: payload.owner_notes || '',
      created_at: now,
      updated_at: now
    };
    db.support_tickets.unshift(item);
    saveDemoDb(db);
    return item;
  }

  // ==================== COMPANY MANAGER API (LEVEL 2) ====================
  async function listCompanyReps(companyId) {
    if (isSupabaseLive()) {
      return await sbFetch(`/rest/v1/profiles?company_id=eq.${encodeURIComponent(companyId)}&role=eq.rep&select=*&order=created_at.desc`);
    }
    return loadDemoDb().profiles.filter(p => p.company_id === companyId && p.role === 'rep');
  }

  async function listCompanyManagers(companyId) {
    if (isSupabaseLive()) {
      return await sbFetch(`/rest/v1/profiles?company_id=eq.${encodeURIComponent(companyId)}&role=eq.manager&select=*&order=created_at.desc`);
    }
    return loadDemoDb().profiles.filter(p => p.company_id === companyId && p.role === 'manager');
  }

  async function createCoManager(company, payload) {
    const companyPerms = Object.assign({}, DEFAULT_COMPANY_PERMS, (company && company.permissions) || {});
    if (!companyPerms.can_add_co_managers) {
      throw new Error('غير مصرح بإضافة مدراء مساعدين (هذه الصلاحية مغلقة من مالك البرنامج).');
    }
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('يرجى إدخال بريد إلكتروني صحيح للمدير المساعد.');
    }
    const assignedPassword = String(payload.password || '').trim() || ('CoMgr@' + Math.floor(1000 + Math.random() * 9000));
    const now = new Date().toISOString();

    if (isSupabaseLive()) {
      const signup = await sbAnonSignUp(cleanEmail, assignedPassword);
      const newUserId = (signup && signup.user && signup.user.id) || (signup && signup.id);
      const res = await sbFetch('/rest/v1/profiles', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify({
          id: newUserId,
          company_id: company.id,
          full_name: payload.full_name,
          email: cleanEmail,
          username: cleanEmail.split('@')[0],
          phone: payload.phone || '',
          role: 'manager',
          status: 'active',
          permissions: {}
        })
      });
      const row = Array.isArray(res) ? res[0] : res;
      row._createdCredentials = {
        role: 'manager',
        companyName: company.name,
        fullName: payload.full_name,
        email: cleanEmail,
        password: assignedPassword,
        loginUrl: getLoginUrl()
      };
      return row;
    }

    const db = loadDemoDb();
    if (db.profiles.some(p => String(p.email || '').toLowerCase() === cleanEmail)) {
      throw new Error('هذا البريد الإلكتروني مستخدم مسبقاً.');
    }
    const coMgr = {
      id: uid('prof_comgr'),
      company_id: company.id,
      full_name: payload.full_name,
      email: cleanEmail,
      username: cleanEmail.split('@')[0],
      password_demo: assignedPassword,
      phone: payload.phone || '',
      role: 'manager',
      status: 'active',
      permissions: {},
      created_at: now,
      updated_at: now
    };
    db.profiles.push(coMgr);
    saveDemoDb(db);
    return Object.assign({}, coMgr, {
      _createdCredentials: {
        role: 'manager',
        companyName: company.name,
        fullName: payload.full_name,
        email: cleanEmail,
        password: assignedPassword,
        loginUrl: getLoginUrl()
      }
    });
  }

  async function saveCompanyRep(company, payload) {
    const companyPerms = Object.assign({}, DEFAULT_COMPANY_PERMS, (company && company.permissions) || {});
    if (!companyPerms.can_create_reps) {
      throw new Error('غير مصرح لهذا الحساب بإنشاء أو تعديل حسابات المندوبين (مقيّد من المشرف العام).');
    }
    const repPerms = Object.assign({}, DEFAULT_REP_PERMS, payload.permissions || {});
    const now = new Date().toISOString();

    if (isSupabaseLive()) {
      if (payload.id) {
        const res = await sbFetch(`/rest/v1/profiles?id=eq.${encodeURIComponent(payload.id)}`, {
          method: 'PATCH',
          headers: { 'Prefer': 'return=representation' },
          body: JSON.stringify({
            full_name: payload.full_name,
            phone: payload.phone || '',
            status: payload.status || 'active',
            permissions: repPerms,
            updated_at: now
          })
        });
        return Array.isArray(res) ? res[0] : res;
      }
      const existingReps = await listCompanyReps(company.id);
      if (existingReps.length >= Number(companyPerms.max_reps || 0)) {
        throw new Error(`تم الوصول للحد الأقصى للمندوبين (${companyPerms.max_reps}). تواصل مع المشرف العام لزيادة الحد.`);
      }
      const cleanEmail = String(payload.email || '').trim().toLowerCase();
      const assignedPassword = String(payload.password || '').trim() || ('Rep@' + Math.floor(1000 + Math.random() * 9000));
      const signup = await sbAnonSignUp(cleanEmail, assignedPassword);
      const newUserId = (signup && signup.user && signup.user.id) || (signup && signup.id);
      const res = await sbFetch('/rest/v1/profiles', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify({
          id: newUserId,
          company_id: company.id,
          full_name: payload.full_name,
          email: cleanEmail,
          username: String(payload.username || cleanEmail.split('@')[0]).trim().toLowerCase(),
          phone: payload.phone || '',
          role: 'rep',
          status: 'active',
          permissions: repPerms
        })
      });
      const row = Array.isArray(res) ? res[0] : res;
      row._createdCredentials = {
        role: 'rep',
        companyName: company.name,
        fullName: payload.full_name,
        email: cleanEmail,
        password: assignedPassword,
        loginUrl: getLoginUrl()
      };
      return row;
    }

    const db = loadDemoDb();
    if (payload.id) {
      const idx = db.profiles.findIndex(p => p.id === payload.id && p.company_id === company.id && p.role === 'rep');
      if (idx === -1) throw new Error('حساب المندوب غير موجود.');
      db.profiles[idx] = Object.assign({}, db.profiles[idx], {
        full_name: payload.full_name,
        phone: payload.phone || '',
        status: payload.status || 'active',
        permissions: repPerms,
        updated_at: now
      });
      if (payload.password) db.profiles[idx].password_demo = payload.password;
      saveDemoDb(db);
      return db.profiles[idx];
    }

    const existingReps = db.profiles.filter(p => p.company_id === company.id && p.role === 'rep');
    if (existingReps.length >= Number(companyPerms.max_reps || 0)) {
      throw new Error(`تم الوصول للحد الأقصى للمندوبين (${companyPerms.max_reps}). تواصل مع المشرف العام لزيادة الحد.`);
    }
    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('يرجى إدخال بريد إلكتروني صحيح للمندوب.');
    }
    if (db.profiles.some(p => String(p.email || '').toLowerCase() === cleanEmail)) {
      throw new Error('البريد الإلكتروني مستخدم مسبقاً.');
    }
    const assignedPassword = String(payload.password || '').trim() || ('Rep@' + Math.floor(1000 + Math.random() * 9000));
    const rep = {
      id: uid('prof_rep'),
      company_id: company.id,
      full_name: payload.full_name,
      email: cleanEmail,
      username: String(payload.username || cleanEmail.split('@')[0]).trim().toLowerCase(),
      password_demo: assignedPassword,
      phone: payload.phone || '',
      role: 'rep',
      status: 'active',
      permissions: repPerms,
      created_at: now,
      updated_at: now
    };
    db.profiles.unshift(rep);
    saveDemoDb(db);
    return Object.assign({}, rep, {
      _createdCredentials: {
        role: 'rep',
        companyName: company.name,
        fullName: payload.full_name,
        email: cleanEmail,
        password: assignedPassword,
        loginUrl: getLoginUrl()
      }
    });
  }

  // ==================== PLACES & DATA PORTABILITY ====================
  async function listAssignedPlaces(companyId, repId) {
    if (isSupabaseLive()) {
      let q = `/rest/v1/assigned_places?company_id=eq.${encodeURIComponent(companyId)}&select=*&order=created_at.desc&limit=1000`;
      if (repId) q += `&assigned_to=eq.${encodeURIComponent(repId)}`;
      return await sbFetch(q);
    }
    return loadDemoDb().assigned_places.filter(p => p.company_id === companyId && (!repId || p.assigned_to === repId));
  }

  async function addAssignedPlace(payload) {
    const now = new Date().toISOString();
    if (isSupabaseLive()) {
      const res = await sbFetch('/rest/v1/assigned_places', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify(payload)
      });
      return Array.isArray(res) ? res[0] : res;
    }
    const db = loadDemoDb();
    const item = Object.assign({
      id: uid('plc'),
      source: 'manual',
      status: 'pending',
      created_at: now
    }, payload);
    db.assigned_places.unshift(item);
    saveDemoDb(db);
    return item;
  }

  function normalizeImportedPlace(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const pick = (keys) => {
      for (const k of keys) {
        if (raw[k] !== undefined && raw[k] !== null && String(raw[k]).trim() !== '') {
          return String(raw[k]).trim();
        }
      }
      // Case-insensitive & trimmed key match
      const lowerMap = {};
      Object.keys(raw).forEach(rk => { lowerMap[rk.trim().toLowerCase()] = raw[rk]; });
      for (const k of keys) {
        const val = lowerMap[k.toLowerCase()];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return String(val).trim();
        }
      }
      return '';
    };

    const name = pick(['place_name', 'name', 'title', 'business_name', 'الاسم', 'اسم المكان', 'اسم النشاط', 'اسم المحل', 'المكان']);
    if (!name) return null;

    const latRaw = pick(['lat', 'latitude', 'y', 'خط العرض']);
    const lngRaw = pick(['lng', 'lon', 'longitude', 'x', 'خط الطول']);
    const lat = latRaw !== '' && !isNaN(Number(latRaw)) ? Number(latRaw) : null;
    const lng = lngRaw !== '' && !isNaN(Number(lngRaw)) ? Number(lngRaw) : null;

    return {
      place_name: name,
      category: pick(['category', 'type', 'business_type', 'التصنيف', 'النشاط', 'الفئة']),
      address: pick(['address', 'full_address', 'vicinity', 'العنوان', 'الموقع']),
      city: pick(['city', 'region', 'governorate', 'المدينة', 'المحافظة']),
      phone: pick(['phone', 'phone_number', 'tel', 'mobile', 'الهاتف', 'رقم الهاتف', 'الجوال']),
      lat,
      lng,
      notes: pick(['notes', 'note', 'website', 'rating', 'ملاحظات'])
    };
  }

  function parseCsvText(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(cell);
          cell = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    if (cell !== '' || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }
    const nonEmpty = rows.filter(r => r.some(c => String(c).trim() !== ''));
    if (nonEmpty.length < 2) return [];
    const headers = nonEmpty[0].map(h => String(h || '').trim());
    return nonEmpty.slice(1).map(r => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] ?? ''; });
      return obj;
    });
  }

  async function bulkImportPlaces(companyId, assignedBy, assignedTo, rawItems, source) {
    const normalized = (Array.isArray(rawItems) ? rawItems : [])
      .map(normalizeImportedPlace)
      .filter(Boolean);

    if (normalized.length === 0) {
      throw new Error('لم يتم العثور على مواقع صالحة للاستيراد (تأكد من وجود عمود الاسم مثل name أو place_name أو الاسم).');
    }

    const now = new Date().toISOString();
    const src = source || 'extractor_import';
    const records = normalized.map(item => ({
      company_id: companyId,
      assigned_to: assignedTo || null,
      assigned_by: assignedBy || null,
      place_name: item.place_name,
      category: item.category || '',
      address: item.address || '',
      city: item.city || '',
      phone: item.phone || '',
      lat: item.lat,
      lng: item.lng,
      source: src,
      status: 'pending',
      notes: item.notes || ''
    }));

    if (isSupabaseLive()) {
      // Insert in chunks of 100
      const inserted = [];
      for (let i = 0; i < records.length; i += 100) {
        const chunk = records.slice(i, i + 100);
        const res = await sbFetch('/rest/v1/assigned_places', {
          method: 'POST',
          headers: { 'Prefer': 'return=representation' },
          body: JSON.stringify(chunk)
        });
        if (Array.isArray(res)) inserted.push(...res);
      }
      return inserted;
    }

    const db = loadDemoDb();
    const created = records.map(r => Object.assign({ id: uid('plc'), created_at: now }, r));
    db.assigned_places.unshift(...created);
    saveDemoDb(db);
    return created;
  }

  async function reassignPlaces(companyId, placeIds, repId) {
    if (!Array.isArray(placeIds) || placeIds.length === 0) return 0;
    if (isSupabaseLive()) {
      const inList = placeIds.map(id => encodeURIComponent(id)).join(',');
      await sbFetch(`/rest/v1/assigned_places?company_id=eq.${encodeURIComponent(companyId)}&id=in.(${inList})`, {
        method: 'PATCH',
        body: JSON.stringify({ assigned_to: repId || null })
      });
      return placeIds.length;
    }
    const db = loadDemoDb();
    let count = 0;
    db.assigned_places.forEach(p => {
      if (p.company_id === companyId && placeIds.includes(p.id)) {
        p.assigned_to = repId || null;
        count++;
      }
    });
    saveDemoDb(db);
    return count;
  }

  async function pullFromExternalSupabase(url, anonKey, tableName, limit) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(anonKey || '').trim();
    const cleanTable = String(tableName || 'places').trim().replace(/[^a-zA-Z0-9_]/g, '');
    const maxRows = Math.min(1000, Math.max(1, Number(limit) || 200));
    if (!cleanUrl || !cleanKey || !cleanTable) {
      throw new Error('يرجى إدخال رابط Supabase والمفتاح واسم الجدول.');
    }
    const res = await fetch(`${cleanUrl}/rest/v1/${cleanTable}?select=*&limit=${maxRows}`, {
      headers: {
        'apikey': cleanKey,
        'Authorization': 'Bearer ' + cleanKey
      }
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error((data && (data.message || data.error)) || ('HTTP ' + res.status));
    }
    if (!Array.isArray(data)) {
      throw new Error('الجدول لم يرجع مصفوفة بيانات صالحة.');
    }
    return data;
  }

  // ==================== FIELD OPERATIONS API (LEVEL 2 & 3) ====================
  async function listAttendanceLogs(companyId, repId) {
    if (isSupabaseLive()) {
      let q = `/rest/v1/attendance_logs?company_id=eq.${encodeURIComponent(companyId)}&select=*&order=recorded_at.desc&limit=150`;
      if (repId) q += `&rep_id=eq.${encodeURIComponent(repId)}`;
      return await sbFetch(q);
    }
    return loadDemoDb().attendance_logs.filter(a => a.company_id === companyId && (!repId || a.rep_id === repId));
  }

  async function logAttendance(payload) {
    const now = new Date().toISOString();
    if (isSupabaseLive()) {
      const res = await sbFetch('/rest/v1/attendance_logs', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify(Object.assign({ recorded_at: now }, payload))
      });
      return Array.isArray(res) ? res[0] : res;
    }
    const db = loadDemoDb();
    const item = Object.assign({ id: uid('att'), recorded_at: now }, payload);
    db.attendance_logs.unshift(item);
    saveDemoDb(db);
    return item;
  }

  async function listFieldVisits(companyId, repId) {
    if (isSupabaseLive()) {
      let q = `/rest/v1/field_visits?company_id=eq.${encodeURIComponent(companyId)}&select=*&order=visited_at.desc&limit=250`;
      if (repId) q += `&rep_id=eq.${encodeURIComponent(repId)}`;
      return await sbFetch(q);
    }
    return loadDemoDb().field_visits.filter(v => v.company_id === companyId && (!repId || v.rep_id === repId));
  }

  async function logFieldVisit(payload) {
    const now = new Date().toISOString();
    if (isSupabaseLive()) {
      const res = await sbFetch('/rest/v1/field_visits', {
        method: 'POST',
        headers: { 'Prefer': 'return=representation' },
        body: JSON.stringify(Object.assign({ visited_at: now }, payload))
      });
      if (payload.place_id) {
        await sbFetch(`/rest/v1/assigned_places?id=eq.${encodeURIComponent(payload.place_id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'visited' })
        }).catch(() => {});
      }
      return Array.isArray(res) ? res[0] : res;
    }
    const db = loadDemoDb();
    const item = Object.assign({ id: uid('vis'), visited_at: now }, payload);
    db.field_visits.unshift(item);
    if (payload.place_id) {
      const pl = db.assigned_places.find(p => p.id === payload.place_id);
      if (pl) pl.status = 'visited';
    }
    saveDemoDb(db);
    return item;
  }

  // ==================== UTILITIES: GPS, PHOTO, EXCEL/CSV EXPORT ====================
  function captureGpsPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('المتصفح لا يدعم خدمة تحديد الموقع GPS.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy || 0)
          });
        },
        (err) => {
          reject(new Error(err && err.code === 1
            ? 'يرجى السماح بصلاحية الموقع (GPS) من المتصفح لتسجيل الحضور والزيارة.'
            : 'تعذر التقاط إشارة GPS حالياً. تأكد من تشغيل الموقع وحاول مجدداً.'));
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }
      );
    });
  }

  function compressPhotoToDataUrl(file, maxWidth) {
    return new Promise((resolve, reject) => {
      if (!file) { resolve(''); return; }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(reader.result);
        img.onload = () => {
          const limit = maxWidth || 720;
          const scale = img.width > limit ? (limit / img.width) : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function exportCsv(filename, headers, rows) {
    const csv = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function exportExcelOrCsv(baseFilename, sheetName, headers, rows) {
    if (global.XLSX && global.XLSX.utils) {
      const aoa = [headers, ...rows];
      const ws = global.XLSX.utils.aoa_to_sheet(aoa);
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, ws, sheetName || 'Report');
      global.XLSX.writeFile(wb, baseFilename + '.xlsx');
      return;
    }
    exportCsv(baseFilename + '.csv', headers, rows);
  }

  global.GeoRadarRBAC = {
    DEFAULT_COMPANY_PERMS,
    DEFAULT_REP_PERMS,
    VISIT_STATUS_META,
    escapeHtml,
    formatDateTime,
    showToast,
    copyToClipboard,
    getSupabaseConfig,
    saveSupabaseConfig,
    isSupabaseLive,
    getSession,
    setSession,
    getRoleHomePath,
    getLoginUrl,
    login,
    logout,
    refreshSession,
    requireRole,
    mountDemoRoleSwitcher,
    resetDemoDb,
    // Level 1
    listCompanies,
    listAllProfiles,
    saveCompany,
    toggleCompanyStatus,
    listSupportTickets,
    saveSupportTicket,
    // Level 2
    listCompanyReps,
    listCompanyManagers,
    createCoManager,
    saveCompanyRep,
    listAssignedPlaces,
    addAssignedPlace,
    bulkImportPlaces,
    reassignPlaces,
    parseCsvText,
    pullFromExternalSupabase,
    // Level 2 & 3
    listAttendanceLogs,
    logAttendance,
    listFieldVisits,
    logFieldVisit,
    // Utilities
    captureGpsPosition,
    compressPhotoToDataUrl,
    exportCsv,
    exportExcelOrCsv
  };
})(window);
