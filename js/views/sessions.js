/* =====================================================================
   Treatment Sessions View — Pain Tracker, Package Deduction & Cash Pay
   ===================================================================== */

window.Views = window.Views || {};

Views.sessions = (function () {
  let filters = {
    from: ClinicCalc.getDateRange('this_month').from,
    to: ClinicCalc.getDateRange('this_month').to,
    serviceId: '',
    billing: 'all',
    search: ''
  };

  function render(container) {
    const db = ClinicStorage.getData();
    const q = filters.search.trim().toLowerCase();

    const list = db.sessions.filter(s => {
      if (!ClinicCalc.inRange(s.date, filters.from, filters.to)) return false;
      if (filters.serviceId && s.serviceId !== filters.serviceId) return false;
      if (filters.billing === 'package' && !s.packageId) return false;
      if (filters.billing === 'standalone' && s.packageId) return false;
      if (q) {
        const p = db.patients.find(x => x.id === s.patientId);
        const hay = `${p ? p.fullName : ''} ${p ? p.fileNo : ''} ${s.bodyArea || ''} ${s.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));

    const totalStandalone = ClinicCalc.round2(list.filter(s => !s.packageId).reduce((sum, s) => sum + ClinicCalc.getSessionFee(s).net, 0));

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button id="ses-add-btn" class="btn btn-primary">${UI.icon('plus')}<span>تسجيل جلسة جديدة</span></button>
          <button id="ses-export-btn" class="btn btn-secondary">${UI.icon('download')}<span>تصدير Excel</span></button>
        </div>
        <div class="small muted">عدد الجلسات: <strong>${UI.formatNumber(list.length)}</strong> • إجمالي المنفردة: <strong>${UI.formatMoney(totalStandalone)}</strong></div>
      </div>

      <div class="filter-bar">
        <div class="filter-field">
          <label>من تاريخ</label>
          <input id="sf-from" type="date" class="form-control" value="${filters.from}">
        </div>
        <div class="filter-field">
          <label>إلى تاريخ</label>
          <input id="sf-to" type="date" class="form-control" value="${filters.to}">
        </div>
        <div class="filter-field">
          <label>نوع الخدمة</label>
          <select id="sf-srv" class="form-control">
            <option value="">الكل</option>
            ${db.services.map(s => `<option value="${UI.escapeHtml(s.id)}" ${filters.serviceId === s.id ? 'selected' : ''}>${UI.escapeHtml(s.name)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-field">
          <label>طريقة الاحتساب</label>
          <select id="sf-bill" class="form-control">
            <option value="all" ${filters.billing === 'all' ? 'selected' : ''}>الكل</option>
            <option value="standalone" ${filters.billing === 'standalone' ? 'selected' : ''}>جلسات منفردة</option>
            <option value="package" ${filters.billing === 'package' ? 'selected' : ''}>ضمن باقات</option>
          </select>
        </div>
        <div class="filter-field grow">
          <label>بحث</label>
          <input id="sf-search" type="search" class="form-control" placeholder="المريض، المنطقة المعالجة، أو ملاحظات..." value="${UI.escapeHtml(filters.search)}">
        </div>
      </div>

      <div class="card">
        <div class="card-body flush">
          ${list.length === 0 ? UI.emptyState({
            iconName: 'activity',
            title: 'لا توجد جلسات مسجلة في هذه الفترة',
            message: 'يمكنكِ تسجيل جلسة جديدة الآن وتوثيق التحسن والألم بسهولة.',
            actionText: 'تسجيل جلسة جديدة',
            actionId: 'ses-empty-add'
          }) : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th>المريض</th>
                    <th>الخدمة</th>
                    <th>المنطقة</th>
                    <th>شدة الألم</th>
                    <th>الحساب</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  ${list.map(s => {
                    const p = db.patients.find(x => x.id === s.patientId);
                    const srv = db.services.find(x => x.id === s.serviceId);
                    const fee = ClinicCalc.getSessionFee(s);
                    const painHtml = (s.painBefore != null && s.painAfter != null && s.painBefore !== '' && s.painAfter !== '')
                      ? `<span class="badge ${Number(s.painAfter) < Number(s.painBefore) ? 'green' : 'gray'}">${UI.formatNumber(s.painBefore)} ← ${UI.formatNumber(s.painAfter)}</span>`
                      : '<span class="muted">—</span>';
                    return `
                      <tr>
                        <td>
                          <div>${UI.formatDate(s.date)}</div>
                          <div class="small muted">${UI.formatTime(s.time)}</div>
                        </td>
                        <td>${p ? `<button class="link-btn" data-open-patient="${UI.escapeHtml(p.id)}">${UI.escapeHtml(p.fullName)}</button>` : '<span class="muted">—</span>'}</td>
                        <td>
                          <div>${UI.escapeHtml(srv ? srv.name : 'جلسة علاجية')}</div>
                          ${(s.modalities && s.modalities.length) ? `<div class="small muted">${UI.escapeHtml(s.modalities.slice(0, 3).join('، '))}</div>` : ''}
                        </td>
                        <td>${UI.escapeHtml(s.bodyArea || '—')}</td>
                        <td>${painHtml}</td>
                        <td>
                          ${fee.kind === 'package'
                            ? '<span class="badge teal">من باقة</span>'
                            : `<strong>${UI.formatMoney(fee.net)}</strong>${fee.discount > 0 ? `<div class="small text-warning">خصم ${UI.formatMoney(fee.discount)}</div>` : ''}`}
                        </td>
                        <td>
                          <div class="row-actions">
                            <button class="icon-btn" title="تعديل" data-edit="${UI.escapeHtml(s.id)}">${UI.icon('edit')}</button>
                            <button class="icon-btn danger" title="حذف" data-del="${UI.escapeHtml(s.id)}">${UI.icon('trash')}</button>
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

    document.getElementById('ses-add-btn').addEventListener('click', () => openForm({ date: ClinicStorage.todayStr() }));
    const emptyAdd = document.getElementById('ses-empty-add');
    if (emptyAdd) emptyAdd.addEventListener('click', () => openForm({ date: ClinicStorage.todayStr() }));

    document.getElementById('ses-export-btn').addEventListener('click', () => {
      const headers = ['التاريخ', 'الوقت', 'المريض', 'الخدمة', 'المنطقة', 'الألم قبل', 'الألم بعد', 'ضمن باقة', 'الصافي', 'ملاحظات'];
      const rows = list.map(s => {
        const p = db.patients.find(x => x.id === s.patientId);
        const srv = db.services.find(x => x.id === s.serviceId);
        const fee = ClinicCalc.getSessionFee(s);
        return [s.date, s.time || '', p ? p.fullName : '', srv ? srv.name : '', s.bodyArea || '', s.painBefore ?? '', s.painAfter ?? '', fee.kind === 'package' ? 'نعم' : 'لا', fee.net, s.notes || ''];
      });
      ClinicStorage.exportCsv(`sessions-${filters.from}-to-${filters.to}.csv`, headers, rows);
      UI.toast('تم تصدير سجل الجلسات بنجاح');
    });

    document.getElementById('sf-from').addEventListener('change', e => { filters.from = e.target.value; render(container); });
    document.getElementById('sf-to').addEventListener('change', e => { filters.to = e.target.value; render(container); });
    document.getElementById('sf-srv').addEventListener('change', e => { filters.serviceId = e.target.value; render(container); });
    document.getElementById('sf-bill').addEventListener('change', e => { filters.billing = e.target.value; render(container); });
    const sEl = document.getElementById('sf-search');
    sEl.addEventListener('input', () => {
      filters.search = sEl.value;
      render(container);
      const next = document.getElementById('sf-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    });

    container.querySelectorAll('[data-open-patient]').forEach(b => b.addEventListener('click', () => Views.patients.openProfile(b.dataset.openPatient)));
    container.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const s = db.sessions.find(x => x.id === b.dataset.edit);
      if (s) openForm(s);
    }));
    container.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const ok = await UI.confirmDialog({
        title: 'حذف الجلسة',
        message: 'هل تريدين حذف هذه الجلسة؟ إذا كانت مخصومة من باقة فسيتم إرجاع رصيد الجلسة تلقائياً للباقة.',
        confirmText: 'نعم، حذف',
        danger: true
      });
      if (!ok) return;
      db.sessions = db.sessions.filter(x => x.id !== b.dataset.del);
      await ClinicStorage.save();
      UI.toast('تم حذف الجلسة');
      App.refresh();
    }));
  }

  function renderPainButtons(prefix, selectedVal) {
    return Array.from({ length: 11 }, (_, n) => {
      const cls = n <= 3 ? 'low' : n <= 6 ? 'mid' : 'high';
      const sel = (selectedVal !== null && selectedVal !== undefined && selectedVal !== '' && Number(selectedVal) === n) ? 'selected' : '';
      return `<button type="button" class="pain-btn ${cls} ${sel}" data-pain="${prefix}" data-val="${n}">${UI.formatNumber(n)}</button>`;
    }).join('');
  }

  function openForm(existing = {}) {
    const db = ClinicStorage.getData();
    const isEdit = Boolean(existing && existing.id);
    const patients = db.patients.filter(p => p.status !== 'archived' || p.id === existing.patientId);
    if (!patients.length) {
      UI.toast('يرجى إضافة مريض أولاً قبل تسجيل جلسة', 'warning');
      Views.patients.openForm();
      return;
    }

    const defaultSrv = db.services.find(s => s.id === existing.serviceId) || db.services.find(s => s.active !== false) || db.services[0];
    let selectedModalities = Array.isArray(existing.modalities) ? existing.modalities.slice() : [];
    let painBefore = existing.painBefore !== undefined ? existing.painBefore : '';
    let painAfter = existing.painAfter !== undefined ? existing.painAfter : '';

    const body = UI.openModal({
      title: isEdit ? 'تعديل الجلسة العلاجية' : 'تسجيل جلسة علاجية',
      size: 'lg',
      body: `
        <form id="ses-form" class="form-grid" novalidate>
          <div class="form-group full">
            <label class="form-label">المريض <span class="req">*</span></label>
            <select name="patientId" id="sf-pat-sel" class="form-control" required>
              <option value="">— اختاري المريض —</option>
              ${patients.map(p => `<option value="${UI.escapeHtml(p.id)}" ${p.id === existing.patientId ? 'selected' : ''}>${UI.escapeHtml(p.fullName)} (${UI.escapeHtml(p.fileNo)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">التاريخ <span class="req">*</span></label>
            <input name="date" type="date" class="form-control" value="${UI.escapeHtml(existing.date || ClinicStorage.todayStr())}">
          </div>
          <div class="form-group">
            <label class="form-label">الوقت</label>
            <input name="time" type="time" class="form-control" value="${UI.escapeHtml(existing.time || '10:00')}">
          </div>
          <div class="form-group">
            <label class="form-label">نوع الخدمة</label>
            <select name="serviceId" id="sf-srv-sel" class="form-control">
              ${db.services.map(s => `<option value="${UI.escapeHtml(s.id)}" data-price="${s.price}" data-dur="${s.duration || 45}" ${defaultSrv && s.id === defaultSrv.id ? 'selected' : ''}>${UI.escapeHtml(s.name)} (${UI.formatMoney(s.price)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">المنطقة المعالجة</label>
            <input name="bodyArea" class="form-control" value="${UI.escapeHtml(existing.bodyArea || '')}" placeholder="مثال: أسفل الظهر، الكتف الأيمن، الركبة">
          </div>

          <div class="form-group full">
            <label class="form-label">الأساليب والتقنيات المستخدمة</label>
            <div class="tag-selector" id="sf-modalities">
              ${db.modalities.map(m => `<button type="button" class="tag-option ${selectedModalities.includes(m) ? 'selected' : ''}" data-mod="${UI.escapeHtml(m)}">${UI.escapeHtml(m)}</button>`).join('')}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">درجة الألم قبل الجلسة (0–10)</label>
            <div class="pain-scale">${renderPainButtons('before', painBefore)}</div>
          </div>
          <div class="form-group">
            <label class="form-label">درجة الألم بعد الجلسة (0–10)</label>
            <div class="pain-scale">${renderPainButtons('after', painAfter)}</div>
          </div>

          <!-- Smart Billing Box -->
          <div class="form-group full">
            <div class="form-section-box">
              <div class="form-section-title">الحساب المالي للجلسة (كاش فقط)</div>
              <div id="sf-pkg-wrap" class="hidden" style="margin-bottom:12px;">
                <label class="form-label">خصم الجلسة من باقة نشطة</label>
                <select name="packageId" id="sf-pkg-sel" class="form-control"></select>
              </div>
              <div id="sf-price-grid" class="form-grid cols-3">
                <div class="form-group">
                  <label class="form-label">سعر الجلسة</label>
                  <input name="price" id="sf-price" type="number" min="0" step="any" class="form-control" value="${UI.escapeHtml(existing.price != null ? existing.price : (defaultSrv?.price || 0))}">
                </div>
                <div class="form-group">
                  <label class="form-label">الخصم</label>
                  <input name="discount" id="sf-discount" type="number" min="0" step="any" class="form-control" value="${UI.escapeHtml(existing.discount || 0)}">
                </div>
                <div class="form-group">
                  <label class="form-label">الصافي المستحق</label>
                  <div id="sf-net-display" class="form-control" style="display:flex;align-items:center;font-weight:800;color:var(--primary);background:var(--primary-light);"></div>
                </div>
              </div>
              ${!isEdit ? `
                <div id="sf-pay-now-wrap" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border);">
                  <label class="checkbox-row">
                    <input type="checkbox" id="sf-pay-now">
                    <span>تسجيل دفعة نقدية (كاش) الآن لهذه الجلسة</span>
                  </label>
                  <div id="sf-pay-amount-wrap" class="hidden" style="margin-top:10px;max-width:240px;">
                    <label class="form-label">المبلغ المدفوع الآن</label>
                    <input id="sf-pay-amount" type="number" min="0" step="any" class="form-control" placeholder="0">
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="form-group full">
            <label class="form-label">ملاحظات الجلسة والتقدم</label>
            <textarea name="notes" class="form-control">${UI.escapeHtml(existing.notes || '')}</textarea>
          </div>
          <div class="form-group full">
            <label class="form-label">تمارين منزلية مقترحة للمريض</label>
            <input name="homeExercises" class="form-control" value="${UI.escapeHtml(existing.homeExercises || '')}" placeholder="مثال: إطالة خلفية مرتين يومياً">
          </div>
          <div id="sf-err" class="form-group full form-error hidden"></div>
        </form>
      `,
      footer: `
        <button id="sf-save-btn" class="btn btn-primary">${UI.icon('check')}<span>${isEdit ? 'حفظ التعديلات' : 'حفظ الجلسة'}</span></button>
        <button class="btn btn-secondary" data-close-modal="true">إلغاء</button>
      `
    });

    const patSel = body.querySelector('#sf-pat-sel');
    const srvSel = body.querySelector('#sf-srv-sel');
    const pkgWrap = body.querySelector('#sf-pkg-wrap');
    const pkgSel = body.querySelector('#sf-pkg-sel');
    const priceGrid = body.querySelector('#sf-price-grid');
    const priceEl = body.querySelector('#sf-price');
    const discEl = body.querySelector('#sf-discount');
    const netDisplay = body.querySelector('#sf-net-display');
    const payNowWrap = body.querySelector('#sf-pay-now-wrap');
    const payNowCb = body.querySelector('#sf-pay-now');
    const payAmountWrap = body.querySelector('#sf-pay-amount-wrap');
    const payAmountEl = body.querySelector('#sf-pay-amount');

    body.querySelectorAll('[data-mod]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.mod;
        if (selectedModalities.includes(m)) {
          selectedModalities = selectedModalities.filter(x => x !== m);
          btn.classList.remove('selected');
        } else {
          selectedModalities.push(m);
          btn.classList.add('selected');
        }
      });
    });

    body.querySelectorAll('[data-pain]').forEach(btn => {
      btn.addEventListener('click', () => {
        const which = btn.dataset.pain;
        const val = Number(btn.dataset.val);
        body.querySelectorAll(`[data-pain="${which}"]`).forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        if (which === 'before') painBefore = val;
        else painAfter = val;
      });
    });

    function refreshPackages() {
      const pid = patSel.value;
      if (!pid) {
        pkgWrap.classList.add('hidden');
        pkgSel.innerHTML = '<option value="">— جلسة منفردة —</option>';
        refreshPricing();
        return;
      }
      const available = db.packages
        .filter(pk => pk.patientId === pid && pk.status !== 'cancelled')
        .map(pk => ({ pkg: pk, stats: ClinicCalc.getPackageStats(pk, db) }))
        .filter(x => x.stats.remainingSessions > 0 || x.pkg.id === existing.packageId);

      if (available.length > 0) {
        pkgWrap.classList.remove('hidden');
        pkgSel.innerHTML = `<option value="">لا — جلسة منفردة (بالسعر العادي)</option>` +
          available.map(x => `<option value="${UI.escapeHtml(x.pkg.id)}" ${(existing.packageId === x.pkg.id || (!isEdit && !existing.packageId && available.length >= 1 && x === available[0])) ? 'selected' : ''}>خصم من: ${UI.escapeHtml(x.pkg.name)} (متبقي ${UI.formatNumber(x.stats.remainingSessions)} من ${UI.formatNumber(x.stats.totalSessions)})</option>`).join('');
      } else {
        pkgWrap.classList.add('hidden');
        pkgSel.innerHTML = '<option value="">— جلسة منفردة —</option>';
      }
      refreshPricing();
    }

    function refreshPricing() {
      const usePkg = Boolean(pkgSel.value);
      priceGrid.classList.toggle('hidden', usePkg);
      if (payNowWrap) payNowWrap.classList.toggle('hidden', usePkg);
      const p = Number(priceEl.value) || 0;
      const d = Number(discEl.value) || 0;
      const net = Math.max(0, ClinicCalc.round2(p - d));
      netDisplay.textContent = UI.formatMoney(net);
      if (payAmountEl && !payAmountEl.dataset.touched) {
        payAmountEl.value = net;
      }
    }

    patSel.addEventListener('change', refreshPackages);
    pkgSel.addEventListener('change', refreshPricing);
    priceEl.addEventListener('input', refreshPricing);
    discEl.addEventListener('input', refreshPricing);
    srvSel.addEventListener('change', () => {
      const opt = srvSel.options[srvSel.selectedIndex];
      if (opt && opt.dataset.price && !isEdit) {
        priceEl.value = opt.dataset.price;
      }
      refreshPricing();
    });
    if (payNowCb) {
      payNowCb.addEventListener('change', () => {
        payAmountWrap.classList.toggle('hidden', !payNowCb.checked);
        refreshPricing();
      });
    }
    if (payAmountEl) {
      payAmountEl.addEventListener('input', () => { payAmountEl.dataset.touched = '1'; });
    }

    refreshPackages();

    document.getElementById('sf-save-btn').addEventListener('click', async () => {
      const form = body.querySelector('#ses-form');
      const err = body.querySelector('#sf-err');
      const fd = new FormData(form);
      const patientId = fd.get('patientId');
      if (!patientId) {
        err.textContent = 'يرجى اختيار المريض.';
        err.classList.remove('hidden');
        return;
      }
      const packageId = pkgSel.value || null;
      const price = packageId ? 0 : Math.max(0, ClinicCalc.round2(Number(priceEl.value) || 0));
      const discount = packageId ? 0 : Math.max(0, Math.min(price, ClinicCalc.round2(Number(discEl.value) || 0)));
      const netFee = ClinicCalc.round2(price - discount);
      const srv = db.services.find(x => x.id === fd.get('serviceId'));

      const payload = {
        patientId,
        serviceId: fd.get('serviceId') || '',
        packageId,
        date: fd.get('date') || ClinicStorage.todayStr(),
        time: fd.get('time') || '10:00',
        duration: srv?.duration || existing.duration || 45,
        bodyArea: (fd.get('bodyArea') || '').trim(),
        modalities: selectedModalities,
        painBefore: painBefore === '' ? null : Number(painBefore),
        painAfter: painAfter === '' ? null : Number(painAfter),
        price,
        discount,
        netFee,
        notes: (fd.get('notes') || '').trim(),
        homeExercises: (fd.get('homeExercises') || '').trim()
      };

      let savedSessionId = isEdit ? existing.id : ClinicStorage.uuid('ses');
      if (isEdit) {
        const target = db.sessions.find(x => x.id === existing.id);
        if (target) Object.assign(target, payload);
      } else {
        db.sessions.push(Object.assign({ id: savedSessionId, appointmentId: existing.appointmentId || null }, payload));
        // If converted from appointment, mark completed
        if (existing.appointmentId) {
          const appt = db.appointments.find(a => a.id === existing.appointmentId);
          if (appt) appt.status = 'completed';
        }
        // Optional immediate cash payment
        if (!packageId && payNowCb && payNowCb.checked) {
          const paidAmt = ClinicCalc.round2(Number(payAmountEl.value) || 0);
          if (paidAmt > 0) {
            db.payments.push({
              id: ClinicStorage.uuid('pay'),
              receiptNo: ClinicStorage.nextReceiptNo(),
              patientId,
              type: 'payment',
              amount: paidAmt,
              date: payload.date,
              sessionId: savedSessionId,
              packageId: null,
              notes: `سداد جلسة ${srv ? srv.name : ''}`.trim()
            });
          }
        }
      }

      await ClinicStorage.save();
      UI.toast(isEdit ? 'تم تحديث الجلسة بنجاح' : 'تم حفظ الجلسة بنجاح');
      UI.closeModal();
      App.refresh();
    });
  }

  return { render, openForm };
})();
