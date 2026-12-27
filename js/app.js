/* =====================================================================
   Main App Bootstrap, Navigation, Global Search, Save Indicator & Lock
   ===================================================================== */

window.App = (function () {
  const VIEW_TITLES = {
    dashboard: 'لوحة التحكم',
    patients: 'المرضى',
    appointments: 'المواعيد',
    sessions: 'الجلسات العلاجية',
    finance: 'المالية والمصروفات',
    reports: 'التقارير',
    settings: 'الإعدادات والنسخ الاحتياطي'
  };

  let currentView = 'dashboard';
  let isLocked = false;

  function updateBrand() {
    const db = ClinicStorage.getData();
    if (!db) return;
    const s = db.settings || {};
    document.getElementById('sidebar-clinic-name').textContent = s.clinicName || 'عيادة العلاج الطبيعي';
    document.getElementById('sidebar-therapist-name').textContent = s.therapistName || 'إدارة العيادة والحسابات';
    document.getElementById('lock-clinic-name').textContent = s.clinicName || 'عيادة العلاج الطبيعي';
    document.title = s.clinicName || 'عيادة العلاج الطبيعي';
    const logoEl = document.getElementById('brand-logo');
    if (s.logoDataUrl) {
      logoEl.innerHTML = `<img src="${s.logoDataUrl}" alt="logo">`;
    } else {
      logoEl.innerHTML = UI.icon('cross');
    }
    const lockBtn = document.getElementById('lock-now-btn');
    lockBtn.classList.toggle('hidden', !s.pinCode);
  }

  function updateSaveStatus(status, info) {
    const pill = document.getElementById('save-status-pill');
    const txt = document.getElementById('save-status-text');
    if (!pill || !txt) return;
    pill.className = 'save-status ' + status;
    if (status === 'saving') {
      txt.textContent = 'جارٍ الحفظ على الجهاز...';
    } else if (status === 'error') {
      txt.textContent = 'تعذر الحفظ! اضغطي للمراجعة';
    } else {
      const tm = UI.formatTimeFromIso(info?.savedAt || ClinicStorage.getLastSavedAt());
      txt.textContent = tm ? `محفوظ على الجهاز • ${tm}` : 'محفوظ على الجهاز';
    }
    renderGlobalBanner();
  }

  function renderGlobalBanner() {
    const banner = document.getElementById('global-banner');
    if (!banner) return;
    const status = ClinicStorage.getStatus();
    if (status === 'error') {
      banner.className = 'global-banner danger';
      banner.innerHTML = `
        <span><strong>تحذير:</strong> تعذر حفظ التغييرات على الجهاز. تأكدي أن البرنامج يعمل عبر <code>StartClinic.bat</code> ثم أعيدي المحاولة.</span>
        <button id="banner-retry-save" class="btn btn-sm btn-danger">إعادة الحفظ الآن</button>
      `;
      banner.classList.remove('hidden');
      document.getElementById('banner-retry-save').addEventListener('click', () => ClinicStorage.save());
      return;
    }

    const db = ClinicStorage.getData();
    if (db && db.patients.length > 0) {
      const lastExp = db.meta.lastManualExportAt;
      const daysSince = lastExp ? ClinicCalc.diffDays(lastExp.slice(0, 10), ClinicStorage.todayStr()) : 99;
      if (daysSince >= 7) {
        banner.className = 'global-banner warning';
        banner.innerHTML = `
          <span>البيانات محفوظة تلقائياً على الجهاز يومياً. للأمان الإضافي، يُنصح بحفظ نسخة احتياطية على فلاشة خارجية (${lastExp ? `آخر تصدير منذ ${UI.formatNumber(daysSince)} يوم` : 'لم يتم التصدير يدوياً بعد'}).</span>
          <button id="banner-export-btn" class="btn btn-sm btn-warning">تنزيل نسخة الآن</button>
        `;
        banner.classList.remove('hidden');
        document.getElementById('banner-export-btn').addEventListener('click', async () => {
          await ClinicStorage.exportJsonDownload();
          UI.toast('تم تنزيل نسخة احتياطية بنجاح');
          renderGlobalBanner();
        });
        return;
      }
    }
    banner.classList.add('hidden');
  }

  function navigate(view) {
    if (!VIEW_TITLES[view]) view = 'dashboard';
    currentView = view;
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.getElementById('page-title').textContent = VIEW_TITLES[view];
    document.getElementById('page-date').textContent = UI.formatDateLong(ClinicStorage.todayStr());
    // Close mobile drawer
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
    refresh();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function refresh() {
    const container = document.getElementById('view-container');
    if (!container || !Views[currentView]) return;
    Views[currentView].render(container);
    renderGlobalBanner();
  }

  function bindGlobalSearch() {
    const input = document.getElementById('global-search');
    const dropdown = document.getElementById('global-search-results');

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        dropdown.classList.add('hidden');
        return;
      }
      const db = ClinicStorage.getData();
      const hits = db.patients.filter(p => {
        const hay = `${p.fullName || ''} ${p.phone || ''} ${p.fileNo || ''}`.toLowerCase();
        return hay.includes(q);
      }).slice(0, 8);

      if (!hits.length) {
        dropdown.innerHTML = `<div class="muted small text-center" style="padding:14px;">لا توجد نتائج مطابقة</div>`;
      } else {
        dropdown.innerHTML = hits.map(p => {
          const fin = ClinicCalc.getPatientFinancials(p.id, db);
          return `
            <button class="search-result-item" data-gs-pat="${UI.escapeHtml(p.id)}">
              <div>
                <div class="fw-bold">${UI.escapeHtml(p.fullName)}</div>
                <div class="small muted mono">${UI.escapeHtml(p.fileNo)} • ${UI.escapeHtml(p.phone || '')}</div>
              </div>
              <div>
                ${fin.balance > 0 ? `<span class="badge red">${UI.formatMoney(fin.balance)}</span>` : '<span class="badge green">خالص</span>'}
              </div>
            </button>
          `;
        }).join('');
        dropdown.querySelectorAll('[data-gs-pat]').forEach(btn => {
          btn.addEventListener('click', () => {
            dropdown.classList.add('hidden');
            input.value = '';
            Views.patients.openProfile(btn.dataset.gsPat);
          });
        });
      }
      dropdown.classList.remove('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.global-search-wrap')) {
        dropdown.classList.add('hidden');
      }
    });
  }

  function showLockScreen() {
    isLocked = true;
    document.getElementById('pin-lock-screen').classList.remove('hidden');
    document.getElementById('pin-unlock-input').value = '';
    document.getElementById('pin-unlock-error').classList.add('hidden');
    setTimeout(() => document.getElementById('pin-unlock-input').focus(), 50);
  }

  function bindStaticControls() {
    UI.hydrateIcons(document);
    document.getElementById('guard-icon').innerHTML = UI.icon('alert');
    document.getElementById('lock-icon').innerHTML = UI.icon('lock');

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.view === 'patients') Views.patients.clearProfile();
        navigate(btn.dataset.view);
      });
    });

    // Mobile drawer
    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-backdrop').classList.add('open');
    });
    document.getElementById('sidebar-backdrop').addEventListener('click', () => {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebar-backdrop').classList.remove('open');
    });

    // Modal closing
    document.getElementById('modal-root').addEventListener('click', (e) => {
      if (e.target.dataset.closeModal === 'true' || e.target.closest('[data-close-modal="true"]')) {
        UI.closeModal();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !document.getElementById('modal-root').classList.contains('hidden')) {
        UI.closeModal();
      }
    });

    document.getElementById('save-status-pill').addEventListener('click', () => {
      Views.settings.setTab('backups');
      navigate('settings');
    });

    document.getElementById('lock-now-btn').addEventListener('click', showLockScreen);

    document.getElementById('pin-unlock-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const db = ClinicStorage.getData();
      const entered = document.getElementById('pin-unlock-input').value.trim();
      if (entered === String(db.settings.pinCode || '')) {
        isLocked = false;
        document.getElementById('pin-lock-screen').classList.add('hidden');
      } else {
        document.getElementById('pin-unlock-error').classList.remove('hidden');
        document.getElementById('pin-unlock-input').select();
      }
    });

    document.getElementById('save-exit-btn').addEventListener('click', async () => {
      const ok = await UI.confirmDialog({
        title: 'حفظ وإغلاق العيادة',
        message: 'تم حفظ كل البيانات تلقائياً على جهازك. هل تريدين إيقاف البرنامج الآن؟ يمكنكِ إغلاق هذه النافذة بعد ذلك بأمان.',
        confirmText: 'نعم، حفظ وإغلاق',
        cancelText: 'إلغاء'
      });
      if (!ok) return;
      await ClinicStorage.shutdownServer();
      document.body.innerHTML = `
        <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f3f6f5;direction:rtl;font-family:'Segoe UI',Tahoma,sans-serif;padding:24px;text-align:center;">
          <div style="background:#fff;border:1px solid #dfe7e5;border-radius:16px;padding:36px 32px;max-width:460px;box-shadow:0 10px 30px rgba(0,0,0,0.08);">
            <h1 style="margin:0 0 10px;color:#0f766e;">تم حفظ كل البيانات وإغلاق العيادة بنجاح</h1>
            <p style="color:#475569;margin:0 0 16px;">يمكنكِ إغلاق هذه النافذة الآن. لفتح البرنامج مرة أخرى اضغطي على <strong>StartClinic.bat</strong>.</p>
          </div>
        </div>
      `;
    });

    document.getElementById('guard-retry-btn').addEventListener('click', () => {
      window.location.href = 'http://127.0.0.1:18420/';
    });

    bindGlobalSearch();
  }

  async function init() {
    bindStaticControls();
    ClinicStorage.setStatusCallback(updateSaveStatus);

    const health = await ClinicStorage.checkHealth();
    if (!health.ok) {
      document.getElementById('launcher-guard').classList.remove('hidden');
      return;
    }

    try {
      await ClinicStorage.load();
    } catch (e) {
      document.getElementById('launcher-guard').classList.remove('hidden');
      return;
    }

    updateBrand();
    navigate('dashboard');

    const db = ClinicStorage.getData();
    if (db.settings.pinCode) {
      showLockScreen();
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return { navigate, refresh, updateBrand };
})();
