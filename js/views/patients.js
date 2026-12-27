/* =====================================================================
   Patients View — CRUD, Search/Filters, Rich Profile & Printable Statement
   ===================================================================== */

window.Views = window.Views || {};

Views.patients = (function () {
  let filters = { search: '', status: 'all', balance: 'all', referral: '' };
  let activeProfileId = null;
  let profileTab = 'sessions';

  function openProfile(patientId, tab) {
    activeProfileId = patientId;
    if (tab) profileTab = tab;
    App.navigate('patients');
  }

  function clearProfile() {
    activeProfileId = null;
  }

  function render(container) {
    const db = ClinicStorage.getData();
    if (activeProfileId) {
      const patient = db.patients.find(p => p.id === activeProfileId);
      if (patient) {
        renderProfile(container, patient, db);
        return;
      }
      activeProfileId = null;
    }
    renderList(container, db);
  }

  function renderList(container, db) {
    const referrals = Array.from(new Set(db.patients.map(p => (p.referralSource || '').trim()).filter(Boolean)));
    const q = filters.search.trim().toLowerCase();

    const filtered = db.patients.filter(p => {
      if (filters.status === 'all' && p.status === 'archived') return false;
      if (filters.status !== 'all' && filters.status !== 'every' && p.status !== filters.status) return false;
      if (filters.referral && (p.referralSource || '') !== filters.referral) return false;
      if (q) {
        const hay = `${p.fullName || ''} ${p.phone || ''} ${p.fileNo || ''} ${p.diagnosis || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.balance !== 'all') {
        const f = ClinicCalc.getPatientFinancials(p.id, db);
        if (filters.balance === 'due' && f.balance <= 0) return false;
        if (filters.balance === 'credit' && f.balance >= 0) return false;
        if (filters.balance === 'settled' && f.balance !== 0) return false;
      }
      return true;
    }).sort((a, b) => (b.fileNo || '').localeCompare(a.fileNo || ''));

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button id="pat-add-btn" class="btn btn-primary">${UI.icon('plus')}<span>إضافة مريض جديد</span></button>
          <button id="pat-export-btn" class="btn btn-secondary">${UI.icon('download')}<span>تصدير Excel</span></button>
        </div>
        <div class="small muted">عدد النتائج: <strong>${UI.formatNumber(filtered.length)}</strong> من ${UI.formatNumber(db.patients.length)}</div>
      </div>

      <div class="filter-bar">
        <div class="filter-field grow">
          <label>بحث سريع</label>
          <input id="pat-search" type="search" class="form-control" placeholder="الاسم، الهاتف، رقم الملف، أو التشخيص..." value="${UI.escapeHtml(filters.search)}">
        </div>
        <div class="filter-field">
          <label>الحالة</label>
          <select id="pat-status" class="form-control">
            <option value="all" ${filters.status === 'all' ? 'selected' : ''}>النشطون والمكتملون</option>
            <option value="active" ${filters.status === 'active' ? 'selected' : ''}>نشط فقط</option>
            <option value="completed" ${filters.status === 'completed' ? 'selected' : ''}>أنهى العلاج</option>
            <option value="archived" ${filters.status === 'archived' ? 'selected' : ''}>المؤرشفون</option>
            <option value="every" ${filters.status === 'every' ? 'selected' : ''}>الكل</option>
          </select>
        </div>
        <div class="filter-field">
          <label>الرصيد المالي</label>
          <select id="pat-balance" class="form-control">
            <option value="all" ${filters.balance === 'all' ? 'selected' : ''}>الكل</option>
            <option value="due" ${filters.balance === 'due' ? 'selected' : ''}>عليه مبلغ متبقي</option>
            <option value="settled" ${filters.balance === 'settled' ? 'selected' : ''}>خالص</option>
            <option value="credit" ${filters.balance === 'credit' ? 'selected' : ''}>له رصيد مقدم</option>
          </select>
        </div>
        ${referrals.length ? `
          <div class="filter-field">
            <label>مصدر الإحالة</label>
            <select id="pat-referral" class="form-control">
              <option value="">الكل</option>
              ${referrals.map(r => `<option value="${UI.escapeHtml(r)}" ${filters.referral === r ? 'selected' : ''}>${UI.escapeHtml(r)}</option>`).join('')}
            </select>
          </div>
        ` : ''}
      </div>

      <div class="card">
        <div class="card-body flush">
          ${filtered.length === 0 ? UI.emptyState({
            iconName: 'patients',
            title: db.patients.length === 0 ? 'لا يوجد مرضى بعد' : 'لا توجد نتائج مطابقة للبحث',
            message: db.patients.length === 0 ? 'أضيفي أول مريض لبدء حجز المواعيد وتسجيل الجلسات.' : 'جرّبي تغيير كلمات البحث أو الفلاتر.',
            actionText: db.patients.length === 0 ? 'إضافة مريض جديد' : '',
            actionId: 'pat-empty-add'
          }) : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>رقم الملف</th>
                    <th>اسم المريض</th>
                    <th>الهاتف</th>
                    <th>التشخيص / الشكوى</th>
                    <th>الباقة النشطة</th>
                    <th>الرصيد</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map(p => {
                    const fin = ClinicCalc.getPatientFinancials(p.id, db);
                    const balHtml = fin.balance > 0
                      ? `<span class="text-danger fw-bold">${UI.formatMoney(fin.balance)}</span>`
                      : fin.balance < 0
                        ? `<span class="text-info fw-bold">رصيد ${UI.formatMoney(Math.abs(fin.balance))}</span>`
                        : `<span class="text-success fw-semi">خالص</span>`;
                    return `
                      <tr>
                        <td class="mono muted">${UI.escapeHtml(p.fileNo)}</td>
                        <td>
                          <button class="link-btn" data-open="${UI.escapeHtml(p.id)}">${UI.escapeHtml(p.fullName)}</button>
                          <div class="small muted">${p.age ? UI.formatNumber(p.age) + ' سنة' : ''} ${p.gender ? '• ' + UI.escapeHtml(p.gender) : ''}</div>
                        </td>
                        <td class="mono">${UI.escapeHtml(p.phone || '—')}</td>
                        <td>${UI.escapeHtml(p.diagnosis || '—')}</td>
                        <td>${fin.totalRemainingPackageSessions > 0 ? `<span class="badge teal">متبقي ${UI.formatNumber(fin.totalRemainingPackageSessions)} جلسات</span>` : '<span class="muted">—</span>'}</td>
                        <td>${balHtml}</td>
                        <td>${UI.statusBadge('patient', p.status)}</td>
                        <td>
                          <div class="row-actions">
                            <button class="icon-btn primary" title="عرض الملف" data-open="${UI.escapeHtml(p.id)}">${UI.icon('eye')}</button>
                            <button class="icon-btn success" title="تسجيل دفعة" data-pay="${UI.escapeHtml(p.id)}">${UI.icon('cash')}</button>
                            <button class="icon-btn" title="تعديل" data-edit="${UI.escapeHtml(p.id)}">${UI.icon('edit')}</button>
                            <button class="icon-btn danger" title="حذف أو أرشفة" data-del="${UI.escapeHtml(p.id)}">${UI.icon('trash')}</button>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;

    document.getElementById('pat-add-btn').addEventListener('click', () => openForm());
    const emptyAdd = document.getElementById('pat-empty-add');
    if (emptyAdd) emptyAdd.addEventListener('click', () => openForm());

    document.getElementById('pat-export-btn').addEventListener('click', () => {
      const headers = ['رقم الملف', 'الاسم', 'الهاتف', 'العمر', 'النوع', 'التشخيص', 'الحالة', 'إجمالي الحساب', 'المدفوع', 'المتبقي', 'تاريخ التسجيل'];
      const rows = filtered.map(p => {
        const fin = ClinicCalc.getPatientFinancials(p.id, db);
        return [p.fileNo, p.fullName, p.phone, p.age || '', p.gender || '', p.diagnosis || '', p.status, fin.totalCharges, fin.netPaid, fin.balance, p.createdAt || ''];
      });
      ClinicStorage.exportCsv(`patients-${ClinicStorage.todayStr()}.csv`, headers, rows);
      UI.toast('تم تصدير قائمة المرضى بنجاح');
    });

    const searchEl = document.getElementById('pat-search');
    searchEl.addEventListener('input', () => {
      filters.search = searchEl.value;
      renderList(container, db);
      const next = document.getElementById('pat-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    });
    document.getElementById('pat-status').addEventListener('change', (e) => { filters.status = e.target.value; renderList(container, db); });
    document.getElementById('pat-balance').addEventListener('change', (e) => { filters.balance = e.target.value; renderList(container, db); });
    const refEl = document.getElementById('pat-referral');
    if (refEl) refEl.addEventListener('change', (e) => { filters.referral = e.target.value; renderList(container, db); });

    container.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
      activeProfileId = b.dataset.open;
      profileTab = 'sessions';
      render(container);
    }));
    container.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const p = db.patients.find(x => x.id === b.dataset.edit);
      if (p) openForm(p);
    }));
    container.querySelectorAll('[data-pay]').forEach(b => b.addEventListener('click', () => {
      Views.finance.openPaymentForm({ patientId: b.dataset.pay });
    }));
    container.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => handleDeleteOrArchive(b.dataset.del)));
  }

  function renderProfile(container, patient, db) {
    const fin = ClinicCalc.getPatientFinancials(patient.id, db);
    const appts = db.appointments.filter(a => a.patientId === patient.id).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
    const sessions = db.sessions.filter(s => s.patientId === patient.id).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
    const pkgs = db.packages.filter(pk => pk.patientId === patient.id).sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
    const payments = db.payments.filter(p => p.patientId === patient.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const waUrl = UI.buildWhatsAppUrl(patient.phone, `مرحباً ${patient.fullName}، نتواصل معك من ${db.settings.clinicName || 'عيادة العلاج الطبيعي'}.`);

    const initial = (patient.fullName || 'م').trim().charAt(0);

    container.innerHTML = `
      <div class="toolbar">
        <button id="prof-back" class="btn btn-secondary">${UI.icon('arrowRight')}<span>العودة لقائمة المرضى</span></button>
        <div class="toolbar-group">
          <button id="prof-appt" class="btn btn-soft">${UI.icon('calendar')}<span>حجز موعد</span></button>
          <button id="prof-session" class="btn btn-primary">${UI.icon('activity')}<span>تسجيل جلسة</span></button>
          <button id="prof-pay" class="btn btn-success">${UI.icon('cash')}<span>تسجيل دفعة</span></button>
          <button id="prof-pkg" class="btn btn-secondary">${UI.icon('package')}<span>باقة جلسات</span></button>
          <button id="prof-print" class="btn btn-secondary">${UI.icon('printer')}<span>طباعة كشف حساب</span></button>
          <button id="prof-edit" class="btn btn-secondary">${UI.icon('edit')}<span>تعديل</span></button>
        </div>
      </div>

      <div class="profile-header">
        <div style="display:flex;align-items:center;gap:16px;">
          <div class="profile-avatar">${UI.escapeHtml(initial)}</div>
          <div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <h2 style="margin:0;font-size:22px;">${UI.escapeHtml(patient.fullName)}</h2>
              <span class="badge" style="background:rgba(255,255,255,0.2);color:#fff;">${UI.escapeHtml(patient.fileNo)}</span>
              ${UI.statusBadge('patient', patient.status)}
            </div>
            <div class="profile-meta">
              ${patient.phone ? `<span class="mono">${UI.icon('phone')} ${UI.escapeHtml(patient.phone)}</span>` : ''}
              ${patient.age ? `<span>العمر: ${UI.formatNumber(patient.age)} سنة</span>` : ''}
              ${patient.gender ? `<span>${UI.escapeHtml(patient.gender)}</span>` : ''}
              ${patient.diagnosis ? `<span>التشخيص: <strong>${UI.escapeHtml(patient.diagnosis)}</strong></span>` : ''}
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${waUrl ? `<a href="${UI.escapeHtml(waUrl)}" target="_blank" rel="noopener" class="btn btn-sm" style="background:#22c55e;color:#fff;text-decoration:none;">تواصل واتساب</a>` : ''}
        </div>
      </div>

      <div class="profile-summary-grid">
        <div class="kpi-card">
          <div>
            <div class="kpi-label">إجمالي الحساب</div>
            <div class="kpi-value">${UI.formatMoney(fin.totalCharges)}</div>
            <div class="kpi-sub">جلسات منفردة + باقات</div>
          </div>
          <div class="kpi-icon blue">${UI.icon('wallet')}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">إجمالي المدفوع (صافي)</div>
            <div class="kpi-value text-success">${UI.formatMoney(fin.netPaid)}</div>
            <div class="kpi-sub">${fin.totalRefunded > 0 ? `مسترد: ${UI.formatMoney(fin.totalRefunded)}` : `آخر دفعة: ${UI.formatDate(fin.lastPaymentDate)}`}</div>
          </div>
          <div class="kpi-icon green">${UI.icon('cash')}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">${fin.balance > 0 ? 'المتبقي على المريض' : fin.balance < 0 ? 'رصيد مقدم للمريض' : 'حالة الحساب'}</div>
            <div class="kpi-value ${fin.balance > 0 ? 'text-danger' : fin.balance < 0 ? 'text-info' : 'text-success'}">${fin.balance === 0 ? 'خالص' : UI.formatMoney(Math.abs(fin.balance))}</div>
            <div class="kpi-sub">${UI.escapeHtml(fin.statusLabel)}</div>
          </div>
          <div class="kpi-icon ${fin.balance > 0 ? 'red' : 'teal'}">${UI.icon('trendUp')}</div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-label">الجلسات والباقات</div>
            <div class="kpi-value">${UI.formatNumber(sessions.length)}</div>
            <div class="kpi-sub">${fin.totalRemainingPackageSessions > 0 ? `متبقي بالباقات: ${UI.formatNumber(fin.totalRemainingPackageSessions)} جلسات` : 'لا توجد باقة نشطة'}</div>
          </div>
          <div class="kpi-icon purple">${UI.icon('package')}</div>
        </div>
      </div>

      ${(patient.allergies && patient.allergies !== 'لا يوجد') ? `
        <div class="alert-item danger" style="margin-bottom:16px;">
          <span><strong>تنبيه طبي / حساسية:</strong> ${UI.escapeHtml(patient.allergies)}</span>
        </div>
      ` : ''}

      <div class="tabs">
        <button class="tab-btn ${profileTab === 'sessions' ? 'active' : ''}" data-ptab="sessions">الجلسات (${UI.formatNumber(sessions.length)})</button>
        <button class="tab-btn ${profileTab === 'appointments' ? 'active' : ''}" data-ptab="appointments">المواعيد (${UI.formatNumber(appts.length)})</button>
        <button class="tab-btn ${profileTab === 'packages' ? 'active' : ''}" data-ptab="packages">الباقات (${UI.formatNumber(pkgs.length)})</button>
        <button class="tab-btn ${profileTab === 'payments' ? 'active' : ''}" data-ptab="payments">المدفوعات (${UI.formatNumber(payments.length)})</button>
        <button class="tab-btn ${profileTab === 'info' ? 'active' : ''}" data-ptab="info">البيانات الطبية والشخصية</button>
      </div>

      <div class="card">
        <div class="card-body ${profileTab === 'info' || profileTab === 'packages' ? '' : 'flush'}" id="prof-tab-content">
          ${renderProfileTab(profileTab, patient, db, { sessions, appts, pkgs, payments })}
        </div>
      </div>
    `;

    document.getElementById('prof-back').addEventListener('click', () => { activeProfileId = null; render(container); });
    document.getElementById('prof-appt').addEventListener('click', () => Views.appointments.openForm({ patientId: patient.id }));
    document.getElementById('prof-session').addEventListener('click', () => Views.sessions.openForm({ patientId: patient.id }));
    document.getElementById('prof-pay').addEventListener('click', () => Views.finance.openPaymentForm({ patientId: patient.id }));
    document.getElementById('prof-pkg').addEventListener('click', () => Views.finance.openPackageForm({ patientId: patient.id }));
    document.getElementById('prof-edit').addEventListener('click', () => openForm(patient));
    document.getElementById('prof-print').addEventListener('click', () => printPatientStatement(patient, db));

    container.querySelectorAll('[data-ptab]').forEach(btn => {
      btn.addEventListener('click', () => {
        profileTab = btn.dataset.ptab;
        renderProfile(container, patient, db);
      });
    });

    container.querySelectorAll('[data-edit-session]').forEach(btn => btn.addEventListener('click', () => {
      const s = db.sessions.find(x => x.id === btn.dataset.editSession);
      if (s) Views.sessions.openForm(s);
    }));
    container.querySelectorAll('[data-print-pay]').forEach(btn => btn.addEventListener('click', () => UI.printReceipt(btn.dataset.printPay)));
    container.querySelectorAll('[data-edit-appt]').forEach(btn => btn.addEventListener('click', () => {
      const a = db.appointments.find(x => x.id === btn.dataset.editAppt);
      if (a) Views.appointments.openForm(a);
    }));
    container.querySelectorAll('[data-convert-appt]').forEach(btn => btn.addEventListener('click', () => {
      Views.appointments.convertToSession(btn.dataset.convertAppt);
    }));
    container.querySelectorAll('[data-edit-pkg]').forEach(btn => btn.addEventListener('click', () => {
      const pk = db.packages.find(x => x.id === btn.dataset.editPkg);
      if (pk) Views.finance.openPackageForm(pk);
    }));
  }

  function renderProfileTab(tab, patient, db, lists) {
    if (tab === 'sessions') {
      if (!lists.sessions.length) {
        return UI.emptyState({ iconName: 'activity', title: 'لا توجد جلسات مسجلة', message: 'سجّلي أول جلسة علاجية لهذا المريض.' });
      }
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>التاريخ</th><th>الخدمة</th><th>المنطقة</th><th>الألم (قبل → بعد)</th><th>الحساب</th><th>ملاحظات</th><th></th></tr>
            </thead>
            <tbody>
              ${lists.sessions.map(s => {
                const srv = db.services.find(x => x.id === s.serviceId);
                const fee = ClinicCalc.getSessionFee(s);
                const pain = (s.painBefore != null && s.painAfter != null)
                  ? `${UI.formatNumber(s.painBefore)} ← ${UI.formatNumber(s.painAfter)}`
                  : '—';
                return `
                  <tr>
                    <td>${UI.formatDate(s.date)}</td>
                    <td>${UI.escapeHtml(srv ? srv.name : 'جلسة')}</td>
                    <td>${UI.escapeHtml(s.bodyArea || '—')}</td>
                    <td><span class="badge ${s.painAfter < s.painBefore ? 'green' : 'gray'}">${pain}</span></td>
                    <td>${fee.kind === 'package' ? '<span class="badge teal">من باقة</span>' : UI.formatMoney(fee.net)}</td>
                    <td class="small muted">${UI.escapeHtml(s.notes || '—')}</td>
                    <td><button class="icon-btn" data-edit-session="${UI.escapeHtml(s.id)}">${UI.icon('edit')}</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    if (tab === 'appointments') {
      if (!lists.appts.length) {
        return UI.emptyState({ iconName: 'calendar', title: 'لا توجد مواعيد', message: 'يمكنكِ حجز موعد جديد للمريض من الزر أعلاه.' });
      }
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>التاريخ</th><th>الوقت</th><th>الخدمة</th><th>الحالة</th><th>ملاحظات</th><th>إجراءات</th></tr>
            </thead>
            <tbody>
              ${lists.appts.map(a => {
                const srv = db.services.find(x => x.id === a.serviceId);
                return `
                  <tr>
                    <td>${UI.formatDate(a.date)}</td>
                    <td>${UI.formatTime(a.time)}</td>
                    <td>${UI.escapeHtml(srv ? srv.name : 'جلسة')}</td>
                    <td>${UI.statusBadge('appt', a.status)}</td>
                    <td class="small muted">${UI.escapeHtml(a.notes || '—')}</td>
                    <td>
                      <div class="row-actions">
                        ${(a.status === 'scheduled' || a.status === 'arrived') ? `<button class="btn btn-sm btn-primary" data-convert-appt="${UI.escapeHtml(a.id)}">تحويل لجلسة</button>` : ''}
                        <button class="icon-btn" data-edit-appt="${UI.escapeHtml(a.id)}">${UI.icon('edit')}</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    if (tab === 'packages') {
      if (!lists.pkgs.length) {
        return UI.emptyState({ iconName: 'package', title: 'لا توجد باقات لهذا المريض', message: 'يمكنكِ إضافة باقة جلسات مخفضة من زر (باقة جلسات).' });
      }
      return `<div class="stack-md">${lists.pkgs.map(pk => {
        const st = ClinicCalc.getPackageStats(pk, db);
        const barCls = st.computedStatus === 'completed' ? 'green' : st.isLow ? 'amber' : '';
        return `
          <div class="form-section-box">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
              <div>
                <strong>${UI.escapeHtml(pk.name)}</strong>
                ${UI.statusBadge('pkg', st.computedStatus)}
                ${st.isLow ? '<span class="badge amber">أوشكت على الانتهاء</span>' : ''}
              </div>
              <div class="row-actions">
                <span class="fw-bold">${UI.formatMoney(st.netPrice)}</span>
                <button class="icon-btn" data-edit-pkg="${UI.escapeHtml(pk.id)}">${UI.icon('edit')}</button>
              </div>
            </div>
            <div class="progress" style="margin-bottom:8px;"><div class="progress-bar ${barCls}" style="width:${st.progressPct}%"></div></div>
            <div class="small muted" style="display:flex;gap:16px;flex-wrap:wrap;">
              <span>المستخدم: <strong>${UI.formatNumber(st.usedSessions)}</strong> / ${UI.formatNumber(st.totalSessions)}</span>
              <span>المتبقي: <strong>${UI.formatNumber(st.remainingSessions)}</strong> جلسة</span>
              <span>سعر الجلسة بالباقة: <strong>${UI.formatMoney(st.effectivePerSession)}</strong></span>
              <span>البداية: ${UI.formatDate(pk.startDate)}</span>
              ${pk.expiryDate ? `<span>الانتهاء: ${UI.formatDate(pk.expiryDate)}</span>` : ''}
            </div>
          </div>
        `;
      }).join('')}</div>`;
    }

    if (tab === 'payments') {
      if (!lists.payments.length) {
        return UI.emptyState({ iconName: 'cash', title: 'لا توجد مدفوعات مسجلة', message: 'سجّلي دفعة نقدية جديدة من الزر أعلاه.' });
      }
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>رقم الإيصال</th><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>ملاحظات</th><th></th></tr>
            </thead>
            <tbody>
              ${lists.payments.map(p => `
                <tr>
                  <td class="mono">${UI.escapeHtml(p.receiptNo || '—')}</td>
                  <td>${UI.formatDate(p.date)}</td>
                  <td>${UI.statusBadge('pay', p.type)}</td>
                  <td class="fw-bold ${p.type === 'refund' ? 'text-danger' : 'text-success'}">${p.type === 'refund' ? '-' : ''}${UI.formatMoney(p.amount)}</td>
                  <td class="small muted">${UI.escapeHtml(p.notes || '—')}</td>
                  <td><button class="btn btn-sm btn-secondary" data-print-pay="${UI.escapeHtml(p.id)}">${UI.icon('printer')}<span>طباعة إيصال</span></button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    return `
      <div class="info-list">
        <div><div class="info-item-label">العنوان</div><div class="info-item-value">${UI.escapeHtml(patient.address || '—')}</div></div>
        <div><div class="info-item-label">جهة الطوارئ</div><div class="info-item-value">${UI.escapeHtml(patient.emergencyContact || '—')}</div></div>
        <div><div class="info-item-label">التاريخ الطبي والأمراض المزمنة</div><div class="info-item-value">${UI.escapeHtml(patient.medicalHistory || '—')}</div></div>
        <div><div class="info-item-label">الحساسية / الاحتياطات</div><div class="info-item-value">${UI.escapeHtml(patient.allergies || '—')}</div></div>
        <div><div class="info-item-label">الطبيب المحوّل</div><div class="info-item-value">${UI.escapeHtml(patient.referringDoctor || '—')}</div></div>
        <div><div class="info-item-label">مصدر التعرف على العيادة</div><div class="info-item-value">${UI.escapeHtml(patient.referralSource || '—')}</div></div>
        <div><div class="info-item-label">تاريخ فتح الملف</div><div class="info-item-value">${UI.formatDate(patient.createdAt)}</div></div>
        <div style="grid-column:1/-1;"><div class="info-item-label">ملاحظات عامة</div><div class="info-item-value">${UI.escapeHtml(patient.notes || '—')}</div></div>
      </div>
    `;
  }

  function printPatientStatement(patient, db) {
    const fin = ClinicCalc.getPatientFinancials(patient.id, db);
    const sessions = db.sessions.filter(s => s.patientId === patient.id && !s.packageId);
    const pkgs = db.packages.filter(pk => pk.patientId === patient.id && pk.status !== 'cancelled');
    const payments = db.payments.filter(p => p.patientId === patient.id);

    const rows = [
      ...sessions.map(s => {
        const srv = db.services.find(x => x.id === s.serviceId);
        const fee = ClinicCalc.getSessionFee(s);
        return { date: s.date, desc: `جلسة: ${srv ? srv.name : 'علاج طبيعي'}`, charge: fee.net, paid: 0 };
      }),
      ...pkgs.map(pk => {
        const st = ClinicCalc.getPackageStats(pk, db);
        return { date: pk.startDate, desc: `باقة: ${pk.name} (${st.usedSessions}/${st.totalSessions})`, charge: st.netPrice, paid: 0 };
      }),
      ...payments.map(p => ({
        date: p.date,
        desc: `${p.type === 'refund' ? 'استرداد نقدي' : 'دفعة نقدية'} (${p.receiptNo || ''}) ${p.notes || ''}`,
        charge: p.type === 'refund' ? Number(p.amount) : 0,
        paid: p.type === 'refund' ? 0 : Number(p.amount)
      }))
    ].sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const html = `
      ${UI.buildPrintHeader('كشف حساب مريض', `ملف رقم: ${patient.fileNo}`)}
      <p style="margin:0 0 12px;"><strong>الاسم:</strong> ${UI.escapeHtml(patient.fullName)} &nbsp;|&nbsp; <strong>الهاتف:</strong> ${UI.escapeHtml(patient.phone || '—')} &nbsp;|&nbsp; <strong>التشخيص:</strong> ${UI.escapeHtml(patient.diagnosis || '—')}</p>
      <div class="print-kpi-row">
        <div class="print-kpi"><div class="print-kpi-label">إجمالي الحساب</div><div class="print-kpi-val">${UI.formatMoney(fin.totalCharges)}</div></div>
        <div class="print-kpi"><div class="print-kpi-label">المدفوع (صافي)</div><div class="print-kpi-val">${UI.formatMoney(fin.netPaid)}</div></div>
        <div class="print-kpi"><div class="print-kpi-label">${fin.balance >= 0 ? 'المتبقي' : 'رصيد مقدم'}</div><div class="print-kpi-val">${UI.formatMoney(Math.abs(fin.balance))}</div></div>
        <div class="print-kpi"><div class="print-kpi-label">جلسات باقية بالباقات</div><div class="print-kpi-val">${UI.formatNumber(fin.totalRemainingPackageSessions)}</div></div>
      </div>
      <table class="print-table">
        <thead><tr><th>التاريخ</th><th>البيان</th><th>المستحق</th><th>المدفوع</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr><td>${UI.formatDate(r.date)}</td><td>${UI.escapeHtml(r.desc)}</td><td>${r.charge ? UI.formatMoney(r.charge) : '—'}</td><td>${r.paid ? UI.formatMoney(r.paid) : '—'}</td></tr>`).join('')}
        </tbody>
        <tfoot>
          <tr><td colspan="2">الإجمالي</td><td>${UI.formatMoney(fin.totalCharges + fin.totalRefunded)}</td><td>${UI.formatMoney(fin.totalPaid)}</td></tr>
        </tfoot>
      </table>
      <div class="print-footer">${UI.escapeHtml(db.settings.receiptFooter || '')}</div>
    `;
    UI.printDocument(html);
  }

  function openForm(existing = null) {
    const isEdit = Boolean(existing && existing.id);
    const p = existing || {};
    const body = UI.openModal({
      title: isEdit ? `تعديل بيانات المريض (${p.fileNo || ''})` : 'إضافة مريض جديد',
      size: 'lg',
      body: `
        <form id="patient-form" class="form-grid" novalidate>
          <div class="form-group">
            <label class="form-label">الاسم الكامل <span class="req">*</span></label>
            <input name="fullName" class="form-control" value="${UI.escapeHtml(p.fullName || '')}" placeholder="مثال: سارة أحمد محمود" required>
          </div>
          <div class="form-group">
            <label class="form-label">رقم الهاتف <span class="req">*</span></label>
            <input name="phone" class="form-control mono" value="${UI.escapeHtml(p.phone || '')}" placeholder="01012345678" required>
          </div>
          <div class="form-group">
            <label class="form-label">العمر (بالسنوات)</label>
            <input name="age" type="number" min="0" max="120" class="form-control" value="${UI.escapeHtml(p.age ?? '')}" placeholder="مثال: 35">
          </div>
          <div class="form-group">
            <label class="form-label">النوع</label>
            <select name="gender" class="form-control">
              <option value="أنثى" ${p.gender === 'أنثى' ? 'selected' : ''}>أنثى</option>
              <option value="ذكر" ${p.gender === 'ذكر' ? 'selected' : ''}>ذكر</option>
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">التشخيص / الشكوى الرئيسية</label>
            <input name="diagnosis" class="form-control" value="${UI.escapeHtml(p.diagnosis || '')}" placeholder="مثال: آلام أسفل الظهر، خشونة الركبة، التهاب أوتار الكتف">
          </div>
          <div class="form-group">
            <label class="form-label">التاريخ الطبي / أمراض مزمنة</label>
            <input name="medicalHistory" class="form-control" value="${UI.escapeHtml(p.medicalHistory || '')}" placeholder="مثال: ضغط، سكري، هشاشة عظام">
          </div>
          <div class="form-group">
            <label class="form-label">الحساسية / احتياطات مهمة</label>
            <input name="allergies" class="form-control" value="${UI.escapeHtml(p.allergies || '')}" placeholder="إن وجدت">
          </div>
          <div class="form-group">
            <label class="form-label">الطبيب المحوّل</label>
            <input name="referringDoctor" class="form-control" value="${UI.escapeHtml(p.referringDoctor || '')}" placeholder="اختياري">
          </div>
          <div class="form-group">
            <label class="form-label">كيف تعرّف على العيادة؟</label>
            <select name="referralSource" class="form-control">
              <option value="">غير محدد</option>
              ${['توصية مريض سابق', 'طبيب محوّل', 'فيسبوك / سوشيال ميديا', 'بحث جوجل', 'موقع العيادة / الجوار', 'أخرى'].map(src =>
                `<option value="${src}" ${p.referralSource === src ? 'selected' : ''}>${src}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">العنوان</label>
            <input name="address" class="form-control" value="${UI.escapeHtml(p.address || '')}">
          </div>
          <div class="form-group">
            <label class="form-label">جهة اتصال للطوارئ</label>
            <input name="emergencyContact" class="form-control" value="${UI.escapeHtml(p.emergencyContact || '')}" placeholder="الاسم - الهاتف">
          </div>
          <div class="form-group">
            <label class="form-label">حالة الملف</label>
            <select name="status" class="form-control">
              <option value="active" ${(p.status || 'active') === 'active' ? 'selected' : ''}>نشط</option>
              <option value="completed" ${p.status === 'completed' ? 'selected' : ''}>أنهى العلاج</option>
              <option value="archived" ${p.status === 'archived' ? 'selected' : ''}>مؤرشف</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">تاريخ فتح الملف</label>
            <input name="createdAt" type="date" class="form-control" value="${UI.escapeHtml(p.createdAt || ClinicStorage.todayStr())}">
          </div>
          <div class="form-group full">
            <label class="form-label">ملاحظات عامة</label>
            <textarea name="notes" class="form-control">${UI.escapeHtml(p.notes || '')}</textarea>
          </div>
          <div id="patient-form-err" class="form-group full form-error hidden"></div>
        </form>
      `,
      footer: `
        <button id="patient-save-btn" class="btn btn-primary">${UI.icon('check')}<span>${isEdit ? 'حفظ التعديلات' : 'إضافة المريض'}</span></button>
        <button class="btn btn-secondary" data-close-modal="true">إلغاء</button>
      `
    });

    document.getElementById('patient-save-btn').addEventListener('click', async () => {
      const form = body.querySelector('#patient-form');
      const err = body.querySelector('#patient-form-err');
      const fd = new FormData(form);
      const fullName = (fd.get('fullName') || '').trim();
      const phone = (fd.get('phone') || '').trim();
      if (!fullName) {
        err.textContent = 'يرجى إدخال اسم المريض.';
        err.classList.remove('hidden');
        return;
      }
      if (!phone) {
        err.textContent = 'يرجى إدخال رقم هاتف المريض.';
        err.classList.remove('hidden');
        return;
      }

      const db = ClinicStorage.getData();
      const payload = {
        fullName,
        phone,
        age: fd.get('age') ? Number(fd.get('age')) : null,
        gender: fd.get('gender') || 'أنثى',
        diagnosis: (fd.get('diagnosis') || '').trim(),
        medicalHistory: (fd.get('medicalHistory') || '').trim(),
        allergies: (fd.get('allergies') || '').trim(),
        referringDoctor: (fd.get('referringDoctor') || '').trim(),
        referralSource: fd.get('referralSource') || '',
        address: (fd.get('address') || '').trim(),
        emergencyContact: (fd.get('emergencyContact') || '').trim(),
        status: fd.get('status') || 'active',
        createdAt: fd.get('createdAt') || ClinicStorage.todayStr(),
        notes: (fd.get('notes') || '').trim()
      };

      if (isEdit) {
        const target = db.patients.find(x => x.id === existing.id);
        if (target) Object.assign(target, payload);
        UI.toast('تم تحديث بيانات المريض بنجاح');
      } else {
        db.patients.push(Object.assign({
          id: ClinicStorage.uuid('pat'),
          fileNo: ClinicStorage.nextPatientFileNo()
        }, payload));
        UI.toast('تم إضافة المريض الجديد بنجاح');
      }

      await ClinicStorage.save();
      UI.closeModal();
      App.refresh();
    });
  }

  async function handleDeleteOrArchive(patientId) {
    const db = ClinicStorage.getData();
    const p = db.patients.find(x => x.id === patientId);
    if (!p) return;
    const hasRecords = db.sessions.some(s => s.patientId === patientId) ||
      db.payments.some(x => x.patientId === patientId) ||
      db.packages.some(x => x.patientId === patientId);

    if (hasRecords) {
      const ok = await UI.confirmDialog({
        title: 'أرشفة ملف المريض',
        message: `المريض "${p.fullName}" لديه جلسات أو مدفوعات مسجلة، لذلك يُنصح بأرشفته بدلاً من حذفه حفاظاً على دقة الحسابات والتقارير. هل تريدين أرشفة الملف؟`,
        confirmText: 'نعم، أرشفة الملف',
        cancelText: 'إلغاء'
      });
      if (!ok) return;
      p.status = 'archived';
      await ClinicStorage.save();
      UI.toast('تم نقل الملف إلى الأرشيف بأمان');
      App.refresh();
      return;
    }

    const ok = await UI.confirmDialog({
      title: 'حذف المريض',
      message: `هل أنتِ متأكدة من حذف ملف "${p.fullName}" نهائياً؟`,
      confirmText: 'نعم، حذف نهائي',
      danger: true
    });
    if (!ok) return;
    db.patients = db.patients.filter(x => x.id !== patientId);
    db.appointments = db.appointments.filter(a => a.patientId !== patientId);
    await ClinicStorage.save();
    UI.toast('تم حذف المريض');
    App.refresh();
  }

  return { render, openForm, openProfile, clearProfile };
})();
