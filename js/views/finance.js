/* =====================================================================
   Finance View — Cash Payments/Receipts, Packages, Expenses & Daily Register
   Cash Only — Zero Payment Method Clutter
   ===================================================================== */

window.Views = window.Views || {};

Views.finance = (function () {
  let activeTab = 'payments';
  let payFilters = {
    from: ClinicCalc.getDateRange('this_month').from,
    to: ClinicCalc.getDateRange('this_month').to,
    type: 'all',
    search: ''
  };
  let expFilters = {
    from: ClinicCalc.getDateRange('this_month').from,
    to: ClinicCalc.getDateRange('this_month').to,
    categoryId: '',
    search: ''
  };
  let pkgFilter = 'active';
  let registerDate = ClinicStorage.todayStr();

  function setTab(tab) {
    activeTab = tab;
  }

  function render(container) {
    const db = ClinicStorage.getData();
    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn ${activeTab === 'payments' ? 'active' : ''}" data-ftab="payments">${UI.icon('cash')}<span>المدفوعات والإيصالات</span></button>
        <button class="tab-btn ${activeTab === 'packages' ? 'active' : ''}" data-ftab="packages">${UI.icon('package')}<span>باقات الجلسات</span></button>
        <button class="tab-btn ${activeTab === 'expenses' ? 'active' : ''}" data-ftab="expenses">${UI.icon('wallet')}<span>المصروفات</span></button>
        <button class="tab-btn ${activeTab === 'register' ? 'active' : ''}" data-ftab="register">${UI.icon('clock')}<span>الصندوق اليومي</span></button>
      </div>
      <div id="fin-tab-body"></div>
    `;

    container.querySelectorAll('[data-ftab]').forEach(btn => {
      btn.addEventListener('click', () => { activeTab = btn.dataset.ftab; render(container); });
    });

    const body = document.getElementById('fin-tab-body');
    if (activeTab === 'payments') renderPayments(body, db);
    else if (activeTab === 'packages') renderPackages(body, db);
    else if (activeTab === 'expenses') renderExpenses(body, db);
    else renderRegister(body, db);
  }

  /* ---------------- Payments Tab ---------------- */
  function renderPayments(body, db) {
    const q = payFilters.search.trim().toLowerCase();
    const list = db.payments.filter(p => {
      if (!ClinicCalc.inRange(p.date, payFilters.from, payFilters.to)) return false;
      if (payFilters.type !== 'all' && p.type !== payFilters.type) return false;
      if (q) {
        const pat = db.patients.find(x => x.id === p.patientId);
        const hay = `${p.receiptNo || ''} ${pat ? pat.fullName : ''} ${p.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (b.date + (b.receiptNo || '')).localeCompare(a.date + (a.receiptNo || '')));

    const totalIn = ClinicCalc.round2(list.filter(x => x.type !== 'refund').reduce((s, x) => s + (Number(x.amount) || 0), 0));
    const totalOut = ClinicCalc.round2(list.filter(x => x.type === 'refund').reduce((s, x) => s + (Number(x.amount) || 0), 0));
    const net = ClinicCalc.round2(totalIn - totalOut);

    body.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button id="pay-add-btn" class="btn btn-primary">${UI.icon('plus')}<span>تسجيل دفعة كاش</span></button>
          <button id="pay-refund-btn" class="btn btn-secondary">${UI.icon('refresh')}<span>تسجيل استرداد نقدي</span></button>
          <button id="pay-export-btn" class="btn btn-secondary">${UI.icon('download')}<span>تصدير Excel</span></button>
        </div>
        <div class="small muted">المقبوضات: <strong class="text-success">${UI.formatMoney(totalIn)}</strong> • المسترد: <strong class="text-danger">${UI.formatMoney(totalOut)}</strong> • الصافي: <strong>${UI.formatMoney(net)}</strong></div>
      </div>

      <div class="filter-bar">
        <div class="filter-field"><label>من تاريخ</label><input id="pf-from" type="date" class="form-control" value="${payFilters.from}"></div>
        <div class="filter-field"><label>إلى تاريخ</label><input id="pf-to" type="date" class="form-control" value="${payFilters.to}"></div>
        <div class="filter-field">
          <label>نوع العملية</label>
          <select id="pf-type" class="form-control">
            <option value="all" ${payFilters.type === 'all' ? 'selected' : ''}>الكل</option>
            <option value="payment" ${payFilters.type === 'payment' ? 'selected' : ''}>دفعات نقدية</option>
            <option value="refund" ${payFilters.type === 'refund' ? 'selected' : ''}>استرداد نقدي</option>
          </select>
        </div>
        <div class="filter-field grow"><label>بحث</label><input id="pf-search" type="search" class="form-control" placeholder="رقم الإيصال، اسم المريض، أو ملاحظة..." value="${UI.escapeHtml(payFilters.search)}"></div>
      </div>

      <div class="card">
        <div class="card-body flush">
          ${list.length === 0 ? UI.emptyState({
            iconName: 'cash',
            title: 'لا توجد مدفوعات في هذه الفترة',
            message: 'سجّلي أول دفعة نقدية لبدء إصدار الإيصالات.',
            actionText: 'تسجيل دفعة كاش',
            actionId: 'pay-empty-add'
          }) : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>رقم الإيصال</th><th>التاريخ</th><th>المريض</th><th>النوع</th><th>المبلغ (كاش)</th><th>البيان / ملاحظات</th><th>إجراءات</th></tr>
                </thead>
                <tbody>
                  ${list.map(p => {
                    const pat = db.patients.find(x => x.id === p.patientId);
                    const isRef = p.type === 'refund';
                    return `
                      <tr>
                        <td class="mono muted">${UI.escapeHtml(p.receiptNo || '—')}</td>
                        <td>${UI.formatDate(p.date)}</td>
                        <td>${pat ? `<button class="link-btn" data-open-patient="${UI.escapeHtml(pat.id)}">${UI.escapeHtml(pat.fullName)}</button>` : '<span class="muted">—</span>'}</td>
                        <td>${UI.statusBadge('pay', p.type)}</td>
                        <td class="fw-bold ${isRef ? 'text-danger' : 'text-success'}">${isRef ? '-' : ''}${UI.formatMoney(p.amount)}</td>
                        <td class="small muted">${UI.escapeHtml(p.notes || '—')}</td>
                        <td>
                          <div class="row-actions">
                            <button class="icon-btn primary" title="طباعة إيصال" data-print="${UI.escapeHtml(p.id)}">${UI.icon('printer')}</button>
                            <button class="icon-btn" title="تعديل" data-edit="${UI.escapeHtml(p.id)}">${UI.icon('edit')}</button>
                            <button class="icon-btn danger" title="حذف" data-del="${UI.escapeHtml(p.id)}">${UI.icon('trash')}</button>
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

    document.getElementById('pay-add-btn').addEventListener('click', () => openPaymentForm({ type: 'payment' }));
    document.getElementById('pay-refund-btn').addEventListener('click', () => openPaymentForm({ type: 'refund' }));
    const emptyAdd = document.getElementById('pay-empty-add');
    if (emptyAdd) emptyAdd.addEventListener('click', () => openPaymentForm({ type: 'payment' }));

    document.getElementById('pay-export-btn').addEventListener('click', () => {
      const headers = ['رقم الإيصال', 'التاريخ', 'المريض', 'النوع', 'المبلغ', 'ملاحظات'];
      const rows = list.map(p => {
        const pat = db.patients.find(x => x.id === p.patientId);
        return [p.receiptNo || '', p.date, pat ? pat.fullName : '', p.type === 'refund' ? 'استرداد' : 'دفعة نقدية', p.type === 'refund' ? -p.amount : p.amount, p.notes || ''];
      });
      ClinicStorage.exportCsv(`payments-${payFilters.from}-to-${payFilters.to}.csv`, headers, rows);
      UI.toast('تم تصدير سجل المدفوعات بنجاح');
    });

    document.getElementById('pf-from').addEventListener('change', e => { payFilters.from = e.target.value; renderPayments(body, db); });
    document.getElementById('pf-to').addEventListener('change', e => { payFilters.to = e.target.value; renderPayments(body, db); });
    document.getElementById('pf-type').addEventListener('change', e => { payFilters.type = e.target.value; renderPayments(body, db); });
    const sEl = document.getElementById('pf-search');
    sEl.addEventListener('input', () => {
      payFilters.search = sEl.value;
      renderPayments(body, db);
      const next = document.getElementById('pf-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    });

    body.querySelectorAll('[data-open-patient]').forEach(b => b.addEventListener('click', () => Views.patients.openProfile(b.dataset.openPatient)));
    body.querySelectorAll('[data-print]').forEach(b => b.addEventListener('click', () => UI.printReceipt(b.dataset.print)));
    body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const p = db.payments.find(x => x.id === b.dataset.edit);
      if (p) openPaymentForm(p);
    }));
    body.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const ok = await UI.confirmDialog({ title: 'حذف الإيصال', message: 'هل تريدين حذف هذه العملية النقدية؟ سيُحدَّث رصيد المريض تلقائياً.', confirmText: 'نعم، حذف', danger: true });
      if (!ok) return;
      db.payments = db.payments.filter(x => x.id !== b.dataset.del);
      await ClinicStorage.save();
      UI.toast('تم حذف العملية');
      App.refresh();
    }));
  }

  /* ---------------- Packages Tab ---------------- */
  function renderPackages(body, db) {
    const list = db.packages
      .map(pk => ({ pkg: pk, stats: ClinicCalc.getPackageStats(pk, db), patient: db.patients.find(p => p.id === pk.patientId) }))
      .filter(x => pkgFilter === 'all' ? true : pkgFilter === 'low' ? x.stats.isLow : x.stats.computedStatus === pkgFilter)
      .sort((a, b) => (b.pkg.startDate || '').localeCompare(a.pkg.startDate || ''));

    body.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button id="pkg-add-btn" class="btn btn-primary">${UI.icon('plus')}<span>بيع / إضافة باقة جديدة</span></button>
          <div class="segmented">
            <button data-pkf="active" class="${pkgFilter === 'active' ? 'active' : ''}">النشطة</button>
            <button data-pkf="low" class="${pkgFilter === 'low' ? 'active' : ''}">أوشكت تنتهي</button>
            <button data-pkf="completed" class="${pkgFilter === 'completed' ? 'active' : ''}">المكتملة</button>
            <button data-pkf="all" class="${pkgFilter === 'all' ? 'active' : ''}">الكل</button>
          </div>
        </div>
      </div>

      <div class="stack-md">
        ${list.length === 0 ? `<div class="card"><div class="card-body">${UI.emptyState({
          iconName: 'package',
          title: 'لا توجد باقات في هذا التصنيف',
          message: 'الباقات تساعدك على متابعة الجلسات المدفوعة مقدماً تلقائياً مع كل جلسة.',
          actionText: 'إضافة باقة لمريض',
          actionId: 'pkg-empty-add'
        })}</div></div>` : list.map(({ pkg, stats, patient }) => {
          const barCls = stats.computedStatus === 'completed' ? 'green' : stats.isLow ? 'amber' : '';
          return `
            <div class="card">
              <div class="card-body">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
                  <div>
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <strong style="font-size:16px;">${UI.escapeHtml(pkg.name)}</strong>
                      ${UI.statusBadge('pkg', stats.computedStatus)}
                      ${stats.isLow ? '<span class="badge amber">متبقي ' + UI.formatNumber(stats.remainingSessions) + ' فقط</span>' : ''}
                    </div>
                    <div class="small muted" style="margin-top:4px;">
                      المريض: ${patient ? `<button class="link-btn" data-open-patient="${UI.escapeHtml(patient.id)}">${UI.escapeHtml(patient.fullName)}</button>` : '—'}
                      • البداية: ${UI.formatDate(pkg.startDate)}
                      ${pkg.expiryDate ? ` • تنتهي: ${UI.formatDate(pkg.expiryDate)}` : ''}
                    </div>
                  </div>
                  <div class="row-actions">
                    ${stats.unpaidOnPkg > 0 ? `<button class="btn btn-sm btn-success" data-pay-pkg="${UI.escapeHtml(pkg.id)}" data-pat="${UI.escapeHtml(pkg.patientId)}" data-amt="${stats.unpaidOnPkg}">سداد المتبقي (${UI.formatMoney(stats.unpaidOnPkg)})</button>` : '<span class="badge green">مدفوعة بالكامل</span>'}
                    <button class="icon-btn" title="تعديل" data-edit-pkg="${UI.escapeHtml(pkg.id)}">${UI.icon('edit')}</button>
                    <button class="icon-btn danger" title="حذف" data-del-pkg="${UI.escapeHtml(pkg.id)}">${UI.icon('trash')}</button>
                  </div>
                </div>
                <div class="progress" style="margin-bottom:8px;"><div class="progress-bar ${barCls}" style="width:${stats.progressPct}%"></div></div>
                <div class="small" style="display:flex;gap:18px;flex-wrap:wrap;color:var(--text-secondary);">
                  <span>المستخدم: <strong>${UI.formatNumber(stats.usedSessions)}</strong> / ${UI.formatNumber(stats.totalSessions)}</span>
                  <span>المتبقي: <strong>${UI.formatNumber(stats.remainingSessions)}</strong> جلسة</span>
                  <span>قيمة الباقة: <strong>${UI.formatMoney(stats.netPrice)}</strong> ${stats.discount > 0 ? `(خصم ${UI.formatMoney(stats.discount)})` : ''}</span>
                  <span>سعر الجلسة: <strong>${UI.formatMoney(stats.effectivePerSession)}</strong></span>
                  <span>المدفوع للباقة: <strong class="text-success">${UI.formatMoney(stats.paidForPkg)}</strong></span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    document.getElementById('pkg-add-btn').addEventListener('click', () => openPackageForm());
    const emptyAdd = document.getElementById('pkg-empty-add');
    if (emptyAdd) emptyAdd.addEventListener('click', () => openPackageForm());
    body.querySelectorAll('[data-pkf]').forEach(b => b.addEventListener('click', () => { pkgFilter = b.dataset.pkf; renderPackages(body, db); }));
    body.querySelectorAll('[data-open-patient]').forEach(b => b.addEventListener('click', () => Views.patients.openProfile(b.dataset.openPatient)));
    body.querySelectorAll('[data-pay-pkg]').forEach(b => b.addEventListener('click', () => {
      openPaymentForm({ patientId: b.dataset.pat, packageId: b.dataset.payPkg, amount: Number(b.dataset.amt), notes: 'سداد باقة جلسات' });
    }));
    body.querySelectorAll('[data-edit-pkg]').forEach(b => b.addEventListener('click', () => {
      const pk = db.packages.find(x => x.id === b.dataset.editPkg);
      if (pk) openPackageForm(pk);
    }));
    body.querySelectorAll('[data-del-pkg]').forEach(b => b.addEventListener('click', async () => {
      const pk = db.packages.find(x => x.id === b.dataset.delPkg);
      if (!pk) return;
      const used = db.sessions.filter(s => s.packageId === pk.id).length;
      const msg = used > 0
        ? `هذه الباقة مرتبطة بـ ${used} جلسة. حذفها سيحوّل تلك الجلسات لجلسات منفردة. هل تريدين المتابعة؟`
        : 'هل تريدين حذف هذه الباقة؟';
      const ok = await UI.confirmDialog({ title: 'حذف الباقة', message: msg, confirmText: 'نعم، حذف', danger: true });
      if (!ok) return;
      db.sessions.forEach(s => { if (s.packageId === pk.id) s.packageId = null; });
      db.packages = db.packages.filter(x => x.id !== pk.id);
      await ClinicStorage.save();
      UI.toast('تم حذف الباقة');
      App.refresh();
    }));
  }

  /* ---------------- Expenses Tab ---------------- */
  function renderExpenses(body, db) {
    const q = expFilters.search.trim().toLowerCase();
    const list = db.expenses.filter(e => {
      if (!ClinicCalc.inRange(e.date, expFilters.from, expFilters.to)) return false;
      if (expFilters.categoryId && e.categoryId !== expFilters.categoryId) return false;
      if (q && !(e.notes || '').toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const total = ClinicCalc.round2(list.reduce((s, e) => s + (Number(e.amount) || 0), 0));

    body.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button id="exp-add-btn" class="btn btn-primary">${UI.icon('plus')}<span>إضافة مصروف</span></button>
          <button id="exp-export-btn" class="btn btn-secondary">${UI.icon('download')}<span>تصدير Excel</span></button>
        </div>
        <div class="small muted">إجمالي المصروفات: <strong class="text-danger">${UI.formatMoney(total)}</strong> (${UI.formatNumber(list.length)} بند)</div>
      </div>

      <div class="filter-bar">
        <div class="filter-field"><label>من تاريخ</label><input id="ef-from" type="date" class="form-control" value="${expFilters.from}"></div>
        <div class="filter-field"><label>إلى تاريخ</label><input id="ef-to" type="date" class="form-control" value="${expFilters.to}"></div>
        <div class="filter-field">
          <label>التصنيف</label>
          <select id="ef-cat" class="form-control">
            <option value="">الكل</option>
            ${db.expenseCategories.map(c => `<option value="${UI.escapeHtml(c.id)}" ${expFilters.categoryId === c.id ? 'selected' : ''}>${UI.escapeHtml(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-field grow"><label>بحث في الملاحظات</label><input id="ef-search" type="search" class="form-control" value="${UI.escapeHtml(expFilters.search)}"></div>
      </div>

      <div class="card">
        <div class="card-body flush">
          ${list.length === 0 ? UI.emptyState({
            iconName: 'wallet',
            title: 'لا توجد مصروفات مسجلة في هذه الفترة',
            message: 'سجّلي إيجار العيادة والمستلزمات والفواتير لحساب صافي الربح بدقة.',
            actionText: 'إضافة مصروف',
            actionId: 'exp-empty-add'
          }) : `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>التاريخ</th><th>التصنيف</th><th>المبلغ</th><th>البيان / ملاحظات</th><th>إجراءات</th></tr></thead>
                <tbody>
                  ${list.map(e => {
                    const cat = db.expenseCategories.find(c => c.id === e.categoryId);
                    return `
                      <tr>
                        <td>${UI.formatDate(e.date)}</td>
                        <td><span class="badge gray">${UI.escapeHtml(cat ? cat.name : 'أخرى')}</span></td>
                        <td class="fw-bold text-danger">${UI.formatMoney(e.amount)}</td>
                        <td>${UI.escapeHtml(e.notes || '—')}</td>
                        <td>
                          <div class="row-actions">
                            <button class="icon-btn" title="تعديل" data-edit="${UI.escapeHtml(e.id)}">${UI.icon('edit')}</button>
                            <button class="icon-btn danger" title="حذف" data-del="${UI.escapeHtml(e.id)}">${UI.icon('trash')}</button>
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

    document.getElementById('exp-add-btn').addEventListener('click', () => openExpenseForm());
    const emptyAdd = document.getElementById('exp-empty-add');
    if (emptyAdd) emptyAdd.addEventListener('click', () => openExpenseForm());
    document.getElementById('exp-export-btn').addEventListener('click', () => {
      const headers = ['التاريخ', 'التصنيف', 'المبلغ', 'ملاحظات'];
      const rows = list.map(e => {
        const cat = db.expenseCategories.find(c => c.id === e.categoryId);
        return [e.date, cat ? cat.name : 'أخرى', e.amount, e.notes || ''];
      });
      ClinicStorage.exportCsv(`expenses-${expFilters.from}-to-${expFilters.to}.csv`, headers, rows);
      UI.toast('تم تصدير المصروفات بنجاح');
    });

    document.getElementById('ef-from').addEventListener('change', e => { expFilters.from = e.target.value; renderExpenses(body, db); });
    document.getElementById('ef-to').addEventListener('change', e => { expFilters.to = e.target.value; renderExpenses(body, db); });
    document.getElementById('ef-cat').addEventListener('change', e => { expFilters.categoryId = e.target.value; renderExpenses(body, db); });
    const sEl = document.getElementById('ef-search');
    sEl.addEventListener('input', () => {
      expFilters.search = sEl.value;
      renderExpenses(body, db);
      const next = document.getElementById('ef-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    });

    body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const ex = db.expenses.find(x => x.id === b.dataset.edit);
      if (ex) openExpenseForm(ex);
    }));
    body.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const ok = await UI.confirmDialog({ title: 'حذف المصروف', message: 'هل تريدين حذف هذا المصروف؟', confirmText: 'نعم، حذف', danger: true });
      if (!ok) return;
      db.expenses = db.expenses.filter(x => x.id !== b.dataset.del);
      await ClinicStorage.save();
      UI.toast('تم حذف المصروف');
      App.refresh();
    }));
  }

  /* ---------------- Daily Cash Register Tab ---------------- */
  function renderRegister(body, db) {
    const reg = ClinicCalc.getDailyCashRegister(db, registerDate);
    body.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button id="reg-prev" class="btn btn-sm btn-secondary">${UI.icon('arrowRight')}</button>
          <button id="reg-today" class="btn btn-sm btn-soft">اليوم</button>
          <input id="reg-date" type="date" class="form-control" style="height:32px;min-height:32px;width:auto;" value="${registerDate}">
          <button id="reg-next" class="btn btn-sm btn-secondary">${UI.icon('arrowLeft')}</button>
        </div>
        <button id="reg-print" class="btn btn-primary">${UI.icon('printer')}<span>طباعة تقفيل الصندوق</span></button>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div><div class="kpi-label">المقبوضات النقدية</div><div class="kpi-value text-success">${UI.formatMoney(reg.collected)}</div><div class="kpi-sub">${UI.formatNumber(reg.paymentCount)} إيصال</div></div>
          <div class="kpi-icon green">${UI.icon('cash')}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">الاستردادات النقدية</div><div class="kpi-value text-warning">${UI.formatMoney(reg.refunded)}</div><div class="kpi-sub">${UI.formatNumber(reg.refundCount)} عملية</div></div>
          <div class="kpi-icon amber">${UI.icon('refresh')}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">المصروفات النقدية</div><div class="kpi-value text-danger">${UI.formatMoney(reg.expensesTotal)}</div><div class="kpi-sub">${UI.formatNumber(reg.expenseCount)} بند</div></div>
          <div class="kpi-icon red">${UI.icon('wallet')}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">صافي الصندوق باليد</div><div class="kpi-value ${reg.netCash >= 0 ? 'text-primary' : 'text-danger'}">${UI.formatMoney(reg.netCash)}</div><div class="kpi-sub">المقبوضات − المسترد − المصروفات</div></div>
          <div class="kpi-icon teal">${UI.icon('trendUp')}</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">حركة المقبوضات والاستردادات (${UI.formatDate(registerDate)})</h3></div>
          <div class="card-body flush">
            ${(reg.payments.length + reg.refunds.length) === 0 ? '<div class="muted text-center" style="padding:28px;">لا توجد مدفوعات في هذا اليوم</div>' : `
              <table class="data-table">
                <thead><tr><th>الإيصال</th><th>المريض</th><th>البيان</th><th>المبلغ</th></tr></thead>
                <tbody>
                  ${[...reg.payments, ...reg.refunds].map(p => {
                    const pat = db.patients.find(x => x.id === p.patientId);
                    const isRef = p.type === 'refund';
                    return `<tr><td class="mono muted">${UI.escapeHtml(p.receiptNo || '—')}</td><td>${UI.escapeHtml(pat ? pat.fullName : '—')}</td><td class="small muted">${UI.escapeHtml(p.notes || (isRef ? 'استرداد' : 'دفعة نقدية'))}</td><td class="fw-bold ${isRef ? 'text-danger' : 'text-success'}">${isRef ? '-' : ''}${UI.formatMoney(p.amount)}</td></tr>`;
                  }).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">المصروفات (${UI.formatDate(registerDate)})</h3></div>
          <div class="card-body flush">
            ${reg.expenses.length === 0 ? '<div class="muted text-center" style="padding:28px;">لا توجد مصروفات في هذا اليوم</div>' : `
              <table class="data-table">
                <thead><tr><th>التصنيف</th><th>البيان</th><th>المبلغ</th></tr></thead>
                <tbody>
                  ${reg.expenses.map(e => {
                    const cat = db.expenseCategories.find(c => c.id === e.categoryId);
                    return `<tr><td>${UI.escapeHtml(cat ? cat.name : 'أخرى')}</td><td class="small muted">${UI.escapeHtml(e.notes || '—')}</td><td class="fw-bold text-danger">${UI.formatMoney(e.amount)}</td></tr>`;
                  }).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>
      </div>
    `;

    document.getElementById('reg-prev').addEventListener('click', () => { registerDate = ClinicCalc.addDays(registerDate, -1); renderRegister(body, db); });
    document.getElementById('reg-next').addEventListener('click', () => { registerDate = ClinicCalc.addDays(registerDate, 1); renderRegister(body, db); });
    document.getElementById('reg-today').addEventListener('click', () => { registerDate = ClinicStorage.todayStr(); renderRegister(body, db); });
    document.getElementById('reg-date').addEventListener('change', e => { if (e.target.value) { registerDate = e.target.value; renderRegister(body, db); } });
    document.getElementById('reg-print').addEventListener('click', () => {
      const html = `
        ${UI.buildPrintHeader('تقرير تقفيل الصندوق اليومي (كاش)', UI.formatDateLong(registerDate))}
        <div class="print-kpi-row">
          <div class="print-kpi"><div class="print-kpi-label">المقبوضات</div><div class="print-kpi-val">${UI.formatMoney(reg.collected)}</div></div>
          <div class="print-kpi"><div class="print-kpi-label">الاستردادات</div><div class="print-kpi-val">${UI.formatMoney(reg.refunded)}</div></div>
          <div class="print-kpi"><div class="print-kpi-label">المصروفات</div><div class="print-kpi-val">${UI.formatMoney(reg.expensesTotal)}</div></div>
          <div class="print-kpi"><div class="print-kpi-label">صافي الصندوق</div><div class="print-kpi-val">${UI.formatMoney(reg.netCash)}</div></div>
        </div>
        <h4>أولاً: المقبوضات والاستردادات النقدية</h4>
        <table class="print-table">
          <thead><tr><th>الإيصال</th><th>المريض</th><th>النوع</th><th>البيان</th><th>المبلغ</th></tr></thead>
          <tbody>
            ${[...reg.payments, ...reg.refunds].map(p => {
              const pat = db.patients.find(x => x.id === p.patientId);
              return `<tr><td>${UI.escapeHtml(p.receiptNo || '—')}</td><td>${UI.escapeHtml(pat ? pat.fullName : '—')}</td><td>${p.type === 'refund' ? 'استرداد' : 'قبض'}</td><td>${UI.escapeHtml(p.notes || '—')}</td><td>${p.type === 'refund' ? '-' : ''}${UI.formatMoney(p.amount)}</td></tr>`;
            }).join('') || '<tr><td colspan="5">لا توجد حركات</td></tr>'}
          </tbody>
        </table>
        <h4>ثانياً: المصروفات النقدية</h4>
        <table class="print-table">
          <thead><tr><th>التصنيف</th><th>البيان</th><th>المبلغ</th></tr></thead>
          <tbody>
            ${reg.expenses.map(e => {
              const cat = db.expenseCategories.find(c => c.id === e.categoryId);
              return `<tr><td>${UI.escapeHtml(cat ? cat.name : 'أخرى')}</td><td>${UI.escapeHtml(e.notes || '—')}</td><td>${UI.formatMoney(e.amount)}</td></tr>`;
            }).join('') || '<tr><td colspan="3">لا توجد مصروفات</td></tr>'}
          </tbody>
        </table>
        <div class="print-signatures"><div class="print-sig-line">المراجعة</div><div class="print-sig-line">${UI.escapeHtml(db.settings.therapistName || 'توقيع الأخصائية')}</div></div>
      `;
      UI.printDocument(html);
    });
  }

  /* ---------------- Modals ---------------- */
  function openPaymentForm(existing = {}) {
    const db = ClinicStorage.getData();
    const isEdit = Boolean(existing && existing.id);
    const patients = db.patients;
    if (!patients.length) {
      UI.toast('يرجى إضافة مريض أولاً قبل تسجيل دفعة', 'warning');
      Views.patients.openForm();
      return;
    }

    const body = UI.openModal({
      title: isEdit ? `تعديل الإيصال (${existing.receiptNo || ''})` : (existing.type === 'refund' ? 'تسجيل استرداد نقدي' : 'تسجيل دفعة نقدية (كاش)'),
      body: `
        <form id="pay-form" class="form-grid" novalidate>
          <div class="form-group full">
            <label class="form-label">المريض <span class="req">*</span></label>
            <select name="patientId" id="py-pat" class="form-control" required>
              <option value="">— اختاري المريض —</option>
              ${patients.map(p => `<option value="${UI.escapeHtml(p.id)}" ${p.id === existing.patientId ? 'selected' : ''}>${UI.escapeHtml(p.fullName)} (${UI.escapeHtml(p.fileNo)})</option>`).join('')}
            </select>
            <div id="py-bal-hint" class="form-hint"></div>
          </div>
          <div class="form-group">
            <label class="form-label">نوع العملية</label>
            <select name="type" id="py-type" class="form-control">
              <option value="payment" ${(existing.type || 'payment') === 'payment' ? 'selected' : ''}>دفعة نقدية (قبض)</option>
              <option value="refund" ${existing.type === 'refund' ? 'selected' : ''}>استرداد نقدي للمريض</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">التاريخ <span class="req">*</span></label>
            <input name="date" type="date" class="form-control" value="${UI.escapeHtml(existing.date || ClinicStorage.todayStr())}">
          </div>
          <div class="form-group">
            <label class="form-label">المبلغ (كاش) <span class="req">*</span></label>
            <input name="amount" id="py-amt" type="number" min="0.01" step="any" class="form-control" value="${UI.escapeHtml(existing.amount || '')}" placeholder="مثال: 250">
          </div>
          <div class="form-group">
            <label class="form-label">ربط بباقة (اختياري)</label>
            <select name="packageId" id="py-pkg" class="form-control"><option value="">— بدون ربط —</option></select>
          </div>
          <div class="form-group full">
            <label class="form-label">البيان / ملاحظات</label>
            <input name="notes" class="form-control" value="${UI.escapeHtml(existing.notes || '')}" placeholder="مثال: دفعة من حساب الجلسات">
          </div>
          <div id="py-err" class="form-group full form-error hidden"></div>
        </form>
      `,
      footer: `
        <button id="py-save-btn" class="btn btn-primary">${UI.icon('check')}<span>${isEdit ? 'حفظ التعديل' : 'حفظ العملية'}</span></button>
        ${!isEdit ? `<button id="py-save-print-btn" class="btn btn-soft">${UI.icon('printer')}<span>حفظ وطباعة إيصال</span></button>` : ''}
        <button class="btn btn-secondary" data-close-modal="true">إلغاء</button>
      `
    });

    const patSel = body.querySelector('#py-pat');
    const balHint = body.querySelector('#py-bal-hint');
    const amtEl = body.querySelector('#py-amt');
    const pkgSel = body.querySelector('#py-pkg');

    function refreshPatientHint() {
      const pid = patSel.value;
      if (!pid) { balHint.textContent = ''; pkgSel.innerHTML = '<option value="">— بدون ربط —</option>'; return; }
      const fin = ClinicCalc.getPatientFinancials(pid, db);
      balHint.innerHTML = fin.balance > 0
        ? `المتبقي الحالي على المريض: <strong class="text-danger">${UI.formatMoney(fin.balance)}</strong>`
        : fin.balance < 0
          ? `للمريض رصيد مقدم: <strong class="text-info">${UI.formatMoney(Math.abs(fin.balance))}</strong>`
          : `<strong class="text-success">حساب المريض خالص حالياً</strong>`;
      if (!isEdit && !existing.amount && fin.balance > 0 && !amtEl.dataset.touched) {
        amtEl.value = fin.balance;
      }
      const pks = db.packages.filter(pk => pk.patientId === pid && pk.status !== 'cancelled');
      pkgSel.innerHTML = '<option value="">— بدون ربط —</option>' +
        pks.map(pk => `<option value="${UI.escapeHtml(pk.id)}" ${existing.packageId === pk.id ? 'selected' : ''}>${UI.escapeHtml(pk.name)}</option>`).join('');
    }
    amtEl.addEventListener('input', () => { amtEl.dataset.touched = '1'; });
    patSel.addEventListener('change', refreshPatientHint);
    refreshPatientHint();

    async function submit(andPrint) {
      const err = body.querySelector('#py-err');
      const fd = new FormData(body.querySelector('#pay-form'));
      const patientId = fd.get('patientId');
      const amount = ClinicCalc.round2(Number(fd.get('amount')) || 0);
      if (!patientId) { err.textContent = 'يرجى اختيار المريض.'; err.classList.remove('hidden'); return; }
      if (amount <= 0) { err.textContent = 'يرجى إدخال مبلغ صحيح أكبر من صفر.'; err.classList.remove('hidden'); return; }

      const payload = {
        patientId,
        type: fd.get('type') || 'payment',
        date: fd.get('date') || ClinicStorage.todayStr(),
        amount,
        packageId: fd.get('packageId') || null,
        notes: (fd.get('notes') || '').trim()
      };

      let savedId = isEdit ? existing.id : ClinicStorage.uuid('pay');
      if (isEdit) {
        const target = db.payments.find(x => x.id === existing.id);
        if (target) Object.assign(target, payload);
      } else {
        db.payments.push(Object.assign({
          id: savedId,
          receiptNo: ClinicStorage.nextReceiptNo(),
          sessionId: null
        }, payload));
      }
      await ClinicStorage.save();
      UI.toast(isEdit ? 'تم تحديث العملية النقدية' : 'تم حفظ العملية النقدية بنجاح');
      UI.closeModal();
      App.refresh();
      if (andPrint) UI.printReceipt(savedId);
    }

    document.getElementById('py-save-btn').addEventListener('click', () => submit(false));
    const spBtn = document.getElementById('py-save-print-btn');
    if (spBtn) spBtn.addEventListener('click', () => submit(true));
  }

  function openPackageForm(existing = {}) {
    const db = ClinicStorage.getData();
    const isEdit = Boolean(existing && existing.id);
    const patients = db.patients.filter(p => p.status !== 'archived' || p.id === existing.patientId);
    if (!patients.length) {
      UI.toast('يرجى إضافة مريض أولاً قبل بيع باقة', 'warning');
      Views.patients.openForm();
      return;
    }

    const body = UI.openModal({
      title: isEdit ? 'تعديل باقة الجلسات' : 'بيع / إضافة باقة جلسات لمريض',
      body: `
        <form id="pkg-form" class="form-grid" novalidate>
          <div class="form-group full">
            <label class="form-label">المريض <span class="req">*</span></label>
            <select name="patientId" class="form-control" required>
              <option value="">— اختاري المريض —</option>
              ${patients.map(p => `<option value="${UI.escapeHtml(p.id)}" ${p.id === existing.patientId ? 'selected' : ''}>${UI.escapeHtml(p.fullName)} (${UI.escapeHtml(p.fileNo)})</option>`).join('')}
            </select>
          </div>
          ${!isEdit && db.packageTemplates.length ? `
            <div class="form-group full">
              <label class="form-label">اختيار سريع من قوالب الباقات</label>
              <select id="pk-tpl" class="form-control">
                <option value="">— مخصصة / اختاري قالباً —</option>
                ${db.packageTemplates.map(t => `<option value="${UI.escapeHtml(t.id)}">${UI.escapeHtml(t.name)} — ${UI.formatNumber(t.totalSessions)} جلسات (${UI.formatMoney(t.price)})</option>`).join('')}
              </select>
            </div>
          ` : ''}
          <div class="form-group full">
            <label class="form-label">اسم الباقة <span class="req">*</span></label>
            <input name="name" id="pk-name" class="form-control" value="${UI.escapeHtml(existing.name || 'باقة 6 جلسات علاج طبيعي')}">
          </div>
          <div class="form-group">
            <label class="form-label">عدد الجلسات <span class="req">*</span></label>
            <input name="totalSessions" id="pk-count" type="number" min="1" max="100" class="form-control" value="${UI.escapeHtml(existing.totalSessions || 6)}">
          </div>
          <div class="form-group">
            <label class="form-label">سعر الباقة الأصلي</label>
            <input name="grossPrice" id="pk-gross" type="number" min="0" step="any" class="form-control" value="${UI.escapeHtml(existing.grossPrice != null ? existing.grossPrice : (existing.price || 1350))}">
          </div>
          <div class="form-group">
            <label class="form-label">الخصم</label>
            <input name="discount" id="pk-disc" type="number" min="0" step="any" class="form-control" value="${UI.escapeHtml(existing.discount || 0)}">
          </div>
          <div class="form-group">
            <label class="form-label">الصافي المستحق</label>
            <div id="pk-net" class="form-control" style="display:flex;align-items:center;font-weight:800;color:var(--primary);background:var(--primary-light);"></div>
          </div>
          <div class="form-group">
            <label class="form-label">تاريخ البدء</label>
            <input name="startDate" id="pk-start" type="date" class="form-control" value="${UI.escapeHtml(existing.startDate || ClinicStorage.todayStr())}">
          </div>
          <div class="form-group">
            <label class="form-label">تاريخ الانتهاء (اختياري)</label>
            <input name="expiryDate" id="pk-exp" type="date" class="form-control" value="${UI.escapeHtml(existing.expiryDate || '')}">
          </div>
          ${!isEdit ? `
            <div class="form-group full form-section-box">
              <label class="checkbox-row">
                <input type="checkbox" id="pk-pay-now" checked>
                <span>تسجيل دفعة نقدية (كاش) الآن عند بيع الباقة</span>
              </label>
              <div id="pk-pay-wrap" style="margin-top:10px;max-width:240px;">
                <label class="form-label">المبلغ المدفوع الآن</label>
                <input id="pk-pay-amt" type="number" min="0" step="any" class="form-control">
              </div>
            </div>
          ` : `
            <div class="form-group full">
              <label class="form-label">الحالة</label>
              <select name="status" class="form-control">
                <option value="active" ${(existing.status || 'active') === 'active' ? 'selected' : ''}>نشطة</option>
                <option value="cancelled" ${existing.status === 'cancelled' ? 'selected' : ''}>ملغاة</option>
              </select>
            </div>
          `}
          <div class="form-group full">
            <label class="form-label">ملاحظات</label>
            <input name="notes" class="form-control" value="${UI.escapeHtml(existing.notes || '')}">
          </div>
          <div id="pk-err" class="form-group full form-error hidden"></div>
        </form>
      `,
      footer: `
        <button id="pk-save-btn" class="btn btn-primary">${UI.icon('check')}<span>${isEdit ? 'حفظ التعديلات' : 'حفظ الباقة'}</span></button>
        <button class="btn btn-secondary" data-close-modal="true">إلغاء</button>
      `
    });

    const tplEl = body.querySelector('#pk-tpl');
    const nameEl = body.querySelector('#pk-name');
    const countEl = body.querySelector('#pk-count');
    const grossEl = body.querySelector('#pk-gross');
    const discEl = body.querySelector('#pk-disc');
    const netEl = body.querySelector('#pk-net');
    const startEl = body.querySelector('#pk-start');
    const expEl = body.querySelector('#pk-exp');
    const payCb = body.querySelector('#pk-pay-now');
    const payWrap = body.querySelector('#pk-pay-wrap');
    const payAmtEl = body.querySelector('#pk-pay-amt');

    function recalc() {
      const g = Math.max(0, Number(grossEl.value) || 0);
      const d = Math.max(0, Math.min(g, Number(discEl.value) || 0));
      const net = ClinicCalc.round2(g - d);
      netEl.textContent = UI.formatMoney(net);
      if (payAmtEl && !payAmtEl.dataset.touched) payAmtEl.value = net;
    }

    if (tplEl) {
      tplEl.addEventListener('change', () => {
        const t = db.packageTemplates.find(x => x.id === tplEl.value);
        if (!t) return;
        nameEl.value = t.name;
        countEl.value = t.totalSessions;
        grossEl.value = t.price;
        if (t.validityDays) expEl.value = ClinicCalc.addDays(startEl.value || ClinicStorage.todayStr(), Number(t.validityDays));
        recalc();
      });
    }
    grossEl.addEventListener('input', recalc);
    discEl.addEventListener('input', recalc);
    if (payCb) payCb.addEventListener('change', () => payWrap.classList.toggle('hidden', !payCb.checked));
    if (payAmtEl) payAmtEl.addEventListener('input', () => { payAmtEl.dataset.touched = '1'; });
    recalc();

    document.getElementById('pk-save-btn').addEventListener('click', async () => {
      const err = body.querySelector('#pk-err');
      const fd = new FormData(body.querySelector('#pkg-form'));
      const patientId = fd.get('patientId');
      const name = (fd.get('name') || '').trim();
      const totalSessions = Math.max(1, Number(fd.get('totalSessions')) || 0);
      const grossPrice = Math.max(0, ClinicCalc.round2(Number(fd.get('grossPrice')) || 0));
      const discount = Math.max(0, Math.min(grossPrice, ClinicCalc.round2(Number(fd.get('discount')) || 0)));
      const netPrice = ClinicCalc.round2(grossPrice - discount);

      if (!patientId || !name) { err.textContent = 'يرجى اختيار المريض وإدخال اسم الباقة.'; err.classList.remove('hidden'); return; }

      const payload = {
        patientId,
        name,
        totalSessions,
        grossPrice,
        discount,
        netPrice,
        startDate: fd.get('startDate') || ClinicStorage.todayStr(),
        expiryDate: fd.get('expiryDate') || '',
        status: isEdit ? (fd.get('status') || 'active') : 'active',
        notes: (fd.get('notes') || '').trim()
      };

      const savedId = isEdit ? existing.id : ClinicStorage.uuid('pkg');
      if (isEdit) {
        const target = db.packages.find(x => x.id === existing.id);
        if (target) Object.assign(target, payload);
      } else {
        db.packages.push(Object.assign({ id: savedId }, payload));
        if (payCb && payCb.checked) {
          const paidAmt = ClinicCalc.round2(Number(payAmtEl.value) || 0);
          if (paidAmt > 0) {
            db.payments.push({
              id: ClinicStorage.uuid('pay'),
              receiptNo: ClinicStorage.nextReceiptNo(),
              patientId,
              type: 'payment',
              amount: paidAmt,
              date: payload.startDate,
              packageId: savedId,
              sessionId: null,
              notes: `سداد ${name}`
            });
          }
        }
      }
      await ClinicStorage.save();
      UI.toast(isEdit ? 'تم تحديث الباقة' : 'تم إضافة الباقة بنجاح');
      UI.closeModal();
      App.refresh();
    });
  }

  function openExpenseForm(existing = {}) {
    const db = ClinicStorage.getData();
    const isEdit = Boolean(existing && existing.id);

    const body = UI.openModal({
      title: isEdit ? 'تعديل مصروف' : 'إضافة مصروف نقدي',
      size: 'sm',
      body: `
        <form id="exp-form" class="stack-md" novalidate>
          <div class="form-group">
            <label class="form-label">التصنيف</label>
            <select name="categoryId" class="form-control">
              ${db.expenseCategories.map(c => `<option value="${UI.escapeHtml(c.id)}" ${existing.categoryId === c.id ? 'selected' : ''}>${UI.escapeHtml(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">المبلغ <span class="req">*</span></label>
            <input name="amount" type="number" min="0.01" step="any" class="form-control" value="${UI.escapeHtml(existing.amount || '')}" placeholder="مثال: 500">
          </div>
          <div class="form-group">
            <label class="form-label">التاريخ</label>
            <input name="date" type="date" class="form-control" value="${UI.escapeHtml(existing.date || ClinicStorage.todayStr())}">
          </div>
          <div class="form-group">
            <label class="form-label">البيان / ملاحظات</label>
            <input name="notes" class="form-control" value="${UI.escapeHtml(existing.notes || '')}" placeholder="مثال: مناشف طبية أو فاتورة كهرباء">
          </div>
          <div id="ex-err" class="form-error hidden"></div>
        </form>
      `,
      footer: `
        <button id="ex-save-btn" class="btn btn-primary">${UI.icon('check')}<span>حفظ المصروف</span></button>
        <button class="btn btn-secondary" data-close-modal="true">إلغاء</button>
      `
    });

    document.getElementById('ex-save-btn').addEventListener('click', async () => {
      const err = body.querySelector('#ex-err');
      const fd = new FormData(body.querySelector('#exp-form'));
      const amount = ClinicCalc.round2(Number(fd.get('amount')) || 0);
      if (amount <= 0) { err.textContent = 'يرجى إدخال مبلغ صحيح.'; err.classList.remove('hidden'); return; }
      const payload = {
        categoryId: fd.get('categoryId') || 'exp_other',
        amount,
        date: fd.get('date') || ClinicStorage.todayStr(),
        notes: (fd.get('notes') || '').trim()
      };
      if (isEdit) {
        const target = db.expenses.find(x => x.id === existing.id);
        if (target) Object.assign(target, payload);
      } else {
        db.expenses.push(Object.assign({ id: ClinicStorage.uuid('exp') }, payload));
      }
      await ClinicStorage.save();
      UI.toast(isEdit ? 'تم تحديث المصروف' : 'تم حفظ المصروف بنجاح');
      UI.closeModal();
      App.refresh();
    });
  }

  return { render, setTab, openPaymentForm, openPackageForm, openExpenseForm };
})();
