/* =====================================================================
   Reports View — 6 Focused Reports with Date Presets, Charts, Print & CSV
   Solo Therapist • Cash Only
   ===================================================================== */

window.Views = window.Views || {};

Views.reports = (function () {
  let activeTab = 'financial';
  let preset = 'this_month';
  let customFrom = ClinicCalc.getDateRange('this_month').from;
  let customTo = ClinicCalc.getDateRange('this_month').to;
  let serviceFilter = '';
  let categoryFilter = '';
  let statusFilter = '';

  const PRESETS = [
    ['today', 'اليوم'],
    ['yesterday', 'أمس'],
    ['this_week', 'هذا الأسبوع'],
    ['this_month', 'هذا الشهر'],
    ['last_month', 'الشهر الماضي'],
    ['last_90', 'آخر 3 شهور'],
    ['this_year', 'هذه السنة'],
    ['custom', 'فترة مخصصة']
  ];

  function setInitialTab(tab) {
    activeTab = tab;
  }

  function currentRange() {
    return ClinicCalc.getDateRange(preset, customFrom, customTo);
  }

  function render(container) {
    const db = ClinicStorage.getData();
    const range = currentRange();
    const needsDate = activeTab !== 'receivables';

    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn ${activeTab === 'financial' ? 'active' : ''}" data-rtab="financial">الملخص المالي والأرباح</button>
        <button class="tab-btn ${activeTab === 'daily_cash' ? 'active' : ''}" data-rtab="daily_cash">الصندوق اليومي</button>
        <button class="tab-btn ${activeTab === 'receivables' ? 'active' : ''}" data-rtab="receivables">الذمم المدينة (المتبقي)</button>
        <button class="tab-btn ${activeTab === 'services' ? 'active' : ''}" data-rtab="services">الجلسات والخدمات</button>
        <button class="tab-btn ${activeTab === 'patients' ? 'active' : ''}" data-rtab="patients">المرضى والباقات</button>
        <button class="tab-btn ${activeTab === 'expenses' ? 'active' : ''}" data-rtab="expenses">المصروفات</button>
      </div>

      ${needsDate ? `
        <div class="preset-chips">
          ${PRESETS.map(([k, lbl]) => `<button class="chip ${preset === k ? 'active' : ''}" data-preset="${k}">${lbl}</button>`).join('')}
        </div>
      ` : ''}

      <div class="filter-bar" style="justify-content:space-between;">
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;">
          ${needsDate ? `
            <div class="filter-field"><label>من تاريخ</label><input id="rep-from" type="date" class="form-control" value="${range.from}"></div>
            <div class="filter-field"><label>إلى تاريخ</label><input id="rep-to" type="date" class="form-control" value="${range.to}"></div>
          ` : `<div class="muted small">يعرض جميع المرضى أصحاب الرصيد المستحق حتى اليوم (${UI.formatDate(ClinicStorage.todayStr())})</div>`}

          ${activeTab === 'services' ? `
            <div class="filter-field">
              <label>الخدمة</label>
              <select id="rep-srv" class="form-control">
                <option value="">كل الخدمات</option>
                ${db.services.map(s => `<option value="${UI.escapeHtml(s.id)}" ${serviceFilter === s.id ? 'selected' : ''}>${UI.escapeHtml(s.name)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          ${activeTab === 'expenses' ? `
            <div class="filter-field">
              <label>تصنيف المصروف</label>
              <select id="rep-cat" class="form-control">
                <option value="">كل التصنيفات</option>
                ${db.expenseCategories.map(c => `<option value="${UI.escapeHtml(c.id)}" ${categoryFilter === c.id ? 'selected' : ''}>${UI.escapeHtml(c.name)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          ${activeTab === 'patients' ? `
            <div class="filter-field">
              <label>حالة المريض</label>
              <select id="rep-pstat" class="form-control">
                <option value="">الكل</option>
                <option value="active" ${statusFilter === 'active' ? 'selected' : ''}>نشط</option>
                <option value="completed" ${statusFilter === 'completed' ? 'selected' : ''}>أنهى العلاج</option>
                <option value="archived" ${statusFilter === 'archived' ? 'selected' : ''}>مؤرشف</option>
              </select>
            </div>
          ` : ''}
        </div>
        <div class="toolbar-group">
          <button id="rep-export" class="btn btn-secondary">${UI.icon('download')}<span>تصدير Excel</span></button>
          <button id="rep-print" class="btn btn-primary">${UI.icon('printer')}<span>طباعة التقرير (A4)</span></button>
        </div>
      </div>

      <div id="rep-content"></div>
    `;

    container.querySelectorAll('[data-rtab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.rtab; render(container); }));
    container.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
      preset = b.dataset.preset;
      const r = currentRange();
      customFrom = r.from;
      customTo = r.to;
      render(container);
    }));

    const fromEl = document.getElementById('rep-from');
    const toEl = document.getElementById('rep-to');
    if (fromEl) fromEl.addEventListener('change', e => { preset = 'custom'; customFrom = e.target.value; render(container); });
    if (toEl) toEl.addEventListener('change', e => { preset = 'custom'; customTo = e.target.value; render(container); });

    const srvEl = document.getElementById('rep-srv');
    if (srvEl) srvEl.addEventListener('change', e => { serviceFilter = e.target.value; render(container); });
    const catEl = document.getElementById('rep-cat');
    if (catEl) catEl.addEventListener('change', e => { categoryFilter = e.target.value; render(container); });
    const pstEl = document.getElementById('rep-pstat');
    if (pstEl) pstEl.addEventListener('change', e => { statusFilter = e.target.value; render(container); });

    const body = document.getElementById('rep-content');
    let handlers = { onPrint: () => {}, onExport: () => {} };
    if (activeTab === 'financial') handlers = renderFinancial(body, db, range);
    else if (activeTab === 'daily_cash') handlers = renderDailyCash(body, db, range);
    else if (activeTab === 'receivables') handlers = renderReceivables(body, db);
    else if (activeTab === 'services') handlers = renderServices(body, db, range);
    else if (activeTab === 'patients') handlers = renderPatients(body, db, range);
    else if (activeTab === 'expenses') handlers = renderExpenses(body, db, range);

    document.getElementById('rep-print').addEventListener('click', handlers.onPrint);
    document.getElementById('rep-export').addEventListener('click', handlers.onExport);
  }

  /* 1. Financial Summary & Net Profit */
  function renderFinancial(body, db, range) {
    const r = ClinicCalc.getFinancialReport(db, range.from, range.to);
    const periodLabel = `من ${UI.formatDate(range.from)} إلى ${UI.formatDate(range.to)}`;

    body.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div><div class="kpi-label">إجمالي المحصّل (كاش)</div><div class="kpi-value text-success">${UI.formatMoney(r.netCollected)}</div><div class="kpi-sub">قبض: ${UI.formatMoney(r.cashCollected)} ${r.cashRefunded > 0 ? `• مسترد: ${UI.formatMoney(r.cashRefunded)}` : ''}</div></div>
          <div class="kpi-icon green">${UI.icon('cash')}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">إجمالي المصروفات</div><div class="kpi-value text-danger">${UI.formatMoney(r.totalExpenses)}</div><div class="kpi-sub">${UI.formatNumber(r.expenseCount)} بند مصروف</div></div>
          <div class="kpi-icon red">${UI.icon('wallet')}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">صافي الربح (الأساس النقدي)</div><div class="kpi-value ${r.netProfit >= 0 ? 'text-primary' : 'text-danger'}">${UI.formatMoney(r.netProfit)}</div><div class="kpi-sub">المحصّل الصافي − المصروفات</div></div>
          <div class="kpi-icon teal">${UI.icon('trendUp')}</div>
        </div>
        <div class="kpi-card">
          <div><div class="kpi-label">إجمالي المستحق على المرضى</div><div class="kpi-value ${r.allTimeReceivables > 0 ? 'text-warning' : 'text-success'}">${UI.formatMoney(r.allTimeReceivables)}</div><div class="kpi-sub">على ${UI.formatNumber(r.receivablesCount)} مريض (تراكمي)</div></div>
          <div class="kpi-icon amber">${UI.icon('alert')}</div>
        </div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-header"><h3 class="card-title">مقارنة المقبوضات النقدية بالمصروفات (${periodLabel})</h3></div>
          <div class="card-body">${UI.renderBarChart(r.chartSeries)}</div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">تفصيل الإيرادات والفواتير</h3></div>
          <div class="card-body">
            <div class="stack-sm">
              <div class="alert-item"><span>إجمالي الجلسات المنفردة</span><strong>${UI.formatMoney(r.grossSessionBilled)}</strong></div>
              <div class="alert-item"><span>إجمالي الباقات المباعة (${UI.formatNumber(r.packageSoldCount)})</span><strong>${UI.formatMoney(r.grossPackageBilled)}</strong></div>
              <div class="alert-item warning"><span>الخصومات الممنوحة</span><strong>− ${UI.formatMoney(r.totalDiscounts)}</strong></div>
              <div class="alert-item info"><span>صافي الفواتير المستحقة بالفترة</span><strong>${UI.formatMoney(r.netBilled)}</strong></div>
              <div class="alert-item"><span>إجمالي المقبوضات النقدية</span><strong class="text-success">${UI.formatMoney(r.cashCollected)}</strong></div>
              <div class="alert-item"><span>الاستردادات النقدية</span><strong class="text-danger">− ${UI.formatMoney(r.cashRefunded)}</strong></div>
              <div class="alert-item"><span>المصروفات التشغيلية</span><strong class="text-danger">− ${UI.formatMoney(r.totalExpenses)}</strong></div>
              <div class="alert-item" style="background:var(--primary-light);border-color:var(--primary);"><span><strong>صافي الربح للفترة</strong></span><strong class="text-primary" style="font-size:17px;">${UI.formatMoney(r.netProfit)}</strong></div>
            </div>
          </div>
        </div>
      </div>
    `;

    return {
      onExport: () => {
        ClinicStorage.exportCsv(`financial-summary-${range.from}-to-${range.to}.csv`,
          ['البند', 'القيمة'],
          [
            ['الجلسات المنفردة (قبل الخصم)', r.grossSessionBilled],
            ['الباقات المباعة (قبل الخصم)', r.grossPackageBilled],
            ['الخصومات', r.totalDiscounts],
            ['صافي المستحق بالفترة', r.netBilled],
            ['المقبوضات النقدية', r.cashCollected],
            ['الاستردادات النقدية', r.cashRefunded],
            ['صافي المحصّل', r.netCollected],
            ['المصروفات', r.totalExpenses],
            ['صافي الربح', r.netProfit],
            ['المتبقي على المرضى (تراكمي)', r.allTimeReceivables]
          ]
        );
        UI.toast('تم تصدير الملخص المالي');
      },
      onPrint: () => {
        UI.printDocument(`
          ${UI.buildPrintHeader('الملخص المالي والأرباح', periodLabel)}
          <div class="print-kpi-row">
            <div class="print-kpi"><div class="print-kpi-label">المحصّل الصافي</div><div class="print-kpi-val">${UI.formatMoney(r.netCollected)}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">المصروفات</div><div class="print-kpi-val">${UI.formatMoney(r.totalExpenses)}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">صافي الربح</div><div class="print-kpi-val">${UI.formatMoney(r.netProfit)}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">المتبقي على المرضى</div><div class="print-kpi-val">${UI.formatMoney(r.allTimeReceivables)}</div></div>
          </div>
          <table class="print-table">
            <thead><tr><th>البند</th><th>المبلغ</th></tr></thead>
            <tbody>
              <tr><td>إجمالي الجلسات المنفردة (قبل الخصم)</td><td>${UI.formatMoney(r.grossSessionBilled)}</td></tr>
              <tr><td>إجمالي الباقات المباعة (${UI.formatNumber(r.packageSoldCount)})</td><td>${UI.formatMoney(r.grossPackageBilled)}</td></tr>
              <tr><td>إجمالي الخصومات</td><td>${UI.formatMoney(r.totalDiscounts)}</td></tr>
              <tr><td>صافي الفواتير المستحقة بالفترة</td><td>${UI.formatMoney(r.netBilled)}</td></tr>
              <tr><td>المقبوضات النقدية</td><td>${UI.formatMoney(r.cashCollected)}</td></tr>
              <tr><td>الاستردادات النقدية</td><td>${UI.formatMoney(r.cashRefunded)}</td></tr>
              <tr><td>المصروفات التشغيلية</td><td>${UI.formatMoney(r.totalExpenses)}</td></tr>
            </tbody>
            <tfoot><tr><td>صافي الربح (الأساس النقدي)</td><td>${UI.formatMoney(r.netProfit)}</td></tr></tfoot>
          </table>
        `);
      }
    };
  }

  /* 2. Daily Cash Ledger */
  function renderDailyCash(body, db, range) {
    const ledger = ClinicCalc.getDailyCashLedger(db, range.from, range.to);
    const periodLabel = `من ${UI.formatDate(range.from)} إلى ${UI.formatDate(range.to)}`;

    body.innerHTML = `
      <div class="card">
        <div class="card-header"><h3 class="card-title">تقرير التدفق النقدي اليومي (${periodLabel})</h3></div>
        <div class="card-body flush">
          ${ledger.rows.length === 0 ? '<div class="muted text-center" style="padding:36px;">لا توجد حركات مالية في هذه الفترة</div>' : `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>التاريخ</th><th>المقبوضات</th><th>الاستردادات</th><th>صافي الوارد</th><th>المصروفات</th><th>صافي الصندوق</th></tr></thead>
                <tbody>
                  ${ledger.rows.map(row => `
                    <tr>
                      <td><strong>${UI.formatDate(row.date)}</strong></td>
                      <td class="text-success">${UI.formatMoney(row.collected)}</td>
                      <td class="text-warning">${row.refunds > 0 ? UI.formatMoney(row.refunds) : '—'}</td>
                      <td class="fw-semi">${UI.formatMoney(row.netIn)}</td>
                      <td class="text-danger">${row.expenses > 0 ? UI.formatMoney(row.expenses) : '—'}</td>
                      <td class="fw-bold ${row.netCash >= 0 ? 'text-primary' : 'text-danger'}">${UI.formatMoney(row.netCash)}</td>
                    </tr>
                  `).join('')}
                </tbody>
                <tfoot>
                  <tr>
                    <td>الإجمالي</td>
                    <td>${UI.formatMoney(ledger.totals.collected)}</td>
                    <td>${UI.formatMoney(ledger.totals.refunds)}</td>
                    <td>${UI.formatMoney(ledger.totals.netIn)}</td>
                    <td>${UI.formatMoney(ledger.totals.expenses)}</td>
                    <td>${UI.formatMoney(ledger.totals.netCash)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          `}
        </div>
      </div>
    `;

    return {
      onExport: () => {
        ClinicStorage.exportCsv(`daily-cash-${range.from}-to-${range.to}.csv`,
          ['التاريخ', 'المقبوضات', 'الاستردادات', 'صافي الوارد', 'المصروفات', 'صافي الصندوق'],
          ledger.rows.map(r => [r.date, r.collected, r.refunds, r.netIn, r.expenses, r.netCash])
        );
        UI.toast('تم تصدير تقرير الصندوق اليومي');
      },
      onPrint: () => {
        UI.printDocument(`
          ${UI.buildPrintHeader('تقرير الصندوق اليومي (كاش)', periodLabel)}
          <table class="print-table">
            <thead><tr><th>التاريخ</th><th>المقبوضات</th><th>الاستردادات</th><th>صافي الوارد</th><th>المصروفات</th><th>صافي الصندوق</th></tr></thead>
            <tbody>${ledger.rows.map(r => `<tr><td>${UI.formatDate(r.date)}</td><td>${UI.formatMoney(r.collected)}</td><td>${UI.formatMoney(r.refunds)}</td><td>${UI.formatMoney(r.netIn)}</td><td>${UI.formatMoney(r.expenses)}</td><td>${UI.formatMoney(r.netCash)}</td></tr>`).join('')}</tbody>
            <tfoot><tr><td>الإجمالي</td><td>${UI.formatMoney(ledger.totals.collected)}</td><td>${UI.formatMoney(ledger.totals.refunds)}</td><td>${UI.formatMoney(ledger.totals.netIn)}</td><td>${UI.formatMoney(ledger.totals.expenses)}</td><td>${UI.formatMoney(ledger.totals.netCash)}</td></tr></tfoot>
          </table>
        `);
      }
    };
  }

  /* 3. Receivables / Aging */
  function renderReceivables(body, db) {
    const rec = ClinicCalc.getReceivablesReport(db);
    body.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div><div class="kpi-label">إجمالي المتبقي على المرضى</div><div class="kpi-value text-danger">${UI.formatMoney(rec.summary.totalDue)}</div><div class="kpi-sub">${UI.formatNumber(rec.summary.count)} مريض/ة</div></div><div class="kpi-icon red">${UI.icon('wallet')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">أقل من 30 يوماً</div><div class="kpi-value">${UI.formatMoney(rec.summary.b0_30)}</div></div><div class="kpi-icon teal">${UI.icon('clock')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">31 – 60 يوماً</div><div class="kpi-value text-warning">${UI.formatMoney(rec.summary.b31_60)}</div></div><div class="kpi-icon amber">${UI.icon('alert')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">أكثر من 60 يوماً</div><div class="kpi-value text-danger">${UI.formatMoney(rec.summary.b60p)}</div></div><div class="kpi-icon red">${UI.icon('alert')}</div></div>
      </div>

      <div class="card">
        <div class="card-body flush">
          ${rec.rows.length === 0 ? '<div class="text-center text-success" style="padding:36px;font-weight:700;">ممتاز! لا توجد مبالغ متبقية على أي مريض حالياً.</div>' : `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>المريض</th><th>الهاتف</th><th>إجمالي الحساب</th><th>المدفوع</th><th>المتبقي</th><th>عمر المديونية</th><th>إجراءات</th></tr></thead>
                <tbody>
                  ${rec.rows.map(x => {
                    const msg = `مرحباً ${x.patient.fullName}، نود تذكيرك بلطف بوجود رصيد متبقٍ قدره ${UI.formatMoney(x.fin.balance)} لدى ${db.settings.clinicName || 'عيادة العلاج الطبيعي'}. شكراً لتعاونك.`;
                    const badgeCls = x.bucket === '60+' ? 'red' : x.bucket === '31-60' ? 'amber' : 'teal';
                    return `
                      <tr>
                        <td><button class="link-btn" data-open-patient="${UI.escapeHtml(x.patient.id)}">${UI.escapeHtml(x.patient.fullName)}</button><div class="small muted">${UI.escapeHtml(x.patient.fileNo)}</div></td>
                        <td class="mono">${UI.escapeHtml(x.patient.phone || '—')}</td>
                        <td>${UI.formatMoney(x.fin.totalCharges)}</td>
                        <td class="text-success">${UI.formatMoney(x.fin.netPaid)}</td>
                        <td class="fw-bold text-danger">${UI.formatMoney(x.fin.balance)}</td>
                        <td><span class="badge ${badgeCls}">${UI.formatNumber(x.days)} يوم</span></td>
                        <td>
                          <div class="row-actions">
                            <button class="btn btn-sm btn-success" data-pay-pat="${UI.escapeHtml(x.patient.id)}" data-amt="${x.fin.balance}">تسجيل دفعة</button>
                            <button class="icon-btn" title="نسخ رسالة تذكير لطيفة" data-copy="${UI.escapeHtml(msg)}">${UI.icon('copy')}</button>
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

    body.querySelectorAll('[data-open-patient]').forEach(b => b.addEventListener('click', () => Views.patients.openProfile(b.dataset.openPatient)));
    body.querySelectorAll('[data-pay-pat]').forEach(b => b.addEventListener('click', () => Views.finance.openPaymentForm({ patientId: b.dataset.payPat, amount: Number(b.dataset.amt) })));
    body.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => UI.copyText(b.dataset.copy, 'تم نسخ رسالة التذكير')));

    return {
      onExport: () => {
        ClinicStorage.exportCsv(`receivables-${ClinicStorage.todayStr()}.csv`,
          ['رقم الملف', 'المريض', 'الهاتف', 'إجمالي الحساب', 'المدفوع', 'المتبقي', 'الأيام'],
          rec.rows.map(x => [x.patient.fileNo, x.patient.fullName, x.patient.phone, x.fin.totalCharges, x.fin.netPaid, x.fin.balance, x.days])
        );
        UI.toast('تم تصدير تقرير الذمم المدينة');
      },
      onPrint: () => {
        UI.printDocument(`
          ${UI.buildPrintHeader('تقرير الذمم المدينة (المتبقي على المرضى)', `الإجمالي: ${UI.formatMoney(rec.summary.totalDue)}`)}
          <table class="print-table">
            <thead><tr><th>المريض</th><th>الهاتف</th><th>الحساب</th><th>المدفوع</th><th>المتبقي</th><th>الأيام</th></tr></thead>
            <tbody>${rec.rows.map(x => `<tr><td>${UI.escapeHtml(x.patient.fullName)}</td><td>${UI.escapeHtml(x.patient.phone || '—')}</td><td>${UI.formatMoney(x.fin.totalCharges)}</td><td>${UI.formatMoney(x.fin.netPaid)}</td><td>${UI.formatMoney(x.fin.balance)}</td><td>${UI.formatNumber(x.days)}</td></tr>`).join('')}</tbody>
            <tfoot><tr><td colspan="4">الإجمالي المستحق</td><td colspan="2">${UI.formatMoney(rec.summary.totalDue)}</td></tr></tfoot>
          </table>
        `);
      }
    };
  }

  /* 4. Sessions & Services */
  function renderServices(body, db, range) {
    const r = ClinicCalc.getSessionsServicesReport(db, range.from, range.to, serviceFilter);
    const periodLabel = `من ${UI.formatDate(range.from)} إلى ${UI.formatDate(range.to)}`;

    body.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div><div class="kpi-label">إجمالي الجلسات</div><div class="kpi-value">${UI.formatNumber(r.totalSessions)}</div><div class="kpi-sub">منفردة: ${UI.formatNumber(r.standaloneSessions)} • باقات: ${UI.formatNumber(r.packageSessions)}</div></div><div class="kpi-icon teal">${UI.icon('activity')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">إيراد الجلسات المنفردة</div><div class="kpi-value text-primary">${UI.formatMoney(r.standaloneRevenue)}</div></div><div class="kpi-icon blue">${UI.icon('cash')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">نسبة الحضور</div><div class="kpi-value ${r.apptStats.attendanceRate >= 80 ? 'text-success' : 'text-warning'}">${r.apptStats.attendanceRate != null ? UI.formatNumber(r.apptStats.attendanceRate) + '%' : '—'}</div><div class="kpi-sub">حضر: ${UI.formatNumber(r.apptStats.completed)} • غاب: ${UI.formatNumber(r.apptStats.noShow)} • ألغي: ${UI.formatNumber(r.apptStats.cancelled)}</div></div><div class="kpi-icon green">${UI.icon('check')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">متوسط تحسن الألم</div><div class="kpi-value text-success">${r.avgPainDrop != null ? `−${UI.formatNumber(r.avgPainDrop, 1)} نقاط` : '—'}</div><div class="kpi-sub">${r.avgPainBefore != null ? `من ${UI.formatNumber(r.avgPainBefore, 1)} إلى ${UI.formatNumber(r.avgPainAfter, 1)}` : 'لا توجد قياسات'}</div></div><div class="kpi-icon purple">${UI.icon('trendUp')}</div></div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">توزيع الجلسات حسب نوع الخدمة (${periodLabel})</h3></div>
        <div class="card-body flush">
          ${r.byService.length === 0 ? '<div class="muted text-center" style="padding:36px;">لا توجد جلسات في هذه الفترة</div>' : `
            <table class="data-table">
              <thead><tr><th>الخدمة</th><th>الإجمالي</th><th>منفردة</th><th>ضمن باقة</th><th>إيراد المنفردة</th><th>متوسط تحسن الألم</th></tr></thead>
              <tbody>
                ${r.byService.map(s => `
                  <tr>
                    <td><strong>${UI.escapeHtml(s.name)}</strong></td>
                    <td>${UI.formatNumber(s.totalCount)}</td>
                    <td>${UI.formatNumber(s.standaloneCount)}</td>
                    <td>${UI.formatNumber(s.packageCount)}</td>
                    <td>${UI.formatMoney(s.billedRevenue)}</td>
                    <td>${s.avgImprovement != null ? `<span class="badge ${s.avgImprovement > 0 ? 'green' : 'gray'}">−${UI.formatNumber(s.avgImprovement, 1)}</span>` : '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `}
        </div>
      </div>
    `;

    return {
      onExport: () => {
        ClinicStorage.exportCsv(`services-report-${range.from}-to-${range.to}.csv`,
          ['الخدمة', 'إجمالي الجلسات', 'منفردة', 'ضمن باقة', 'إيراد المنفردة', 'متوسط تحسن الألم'],
          r.byService.map(s => [s.name, s.totalCount, s.standaloneCount, s.packageCount, s.billedRevenue, s.avgImprovement ?? ''])
        );
        UI.toast('تم تصدير تقرير الجلسات والخدمات');
      },
      onPrint: () => {
        UI.printDocument(`
          ${UI.buildPrintHeader('تقرير الجلسات والخدمات', periodLabel)}
          <div class="print-kpi-row">
            <div class="print-kpi"><div class="print-kpi-label">إجمالي الجلسات</div><div class="print-kpi-val">${UI.formatNumber(r.totalSessions)}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">إيراد المنفردة</div><div class="print-kpi-val">${UI.formatMoney(r.standaloneRevenue)}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">نسبة الحضور</div><div class="print-kpi-val">${r.apptStats.attendanceRate != null ? r.apptStats.attendanceRate + '%' : '—'}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">متوسط تحسن الألم</div><div class="print-kpi-val">${r.avgPainDrop != null ? '-' + r.avgPainDrop : '—'}</div></div>
          </div>
          <table class="print-table">
            <thead><tr><th>الخدمة</th><th>الإجمالي</th><th>منفردة</th><th>ضمن باقة</th><th>إيراد المنفردة</th><th>تحسن الألم</th></tr></thead>
            <tbody>${r.byService.map(s => `<tr><td>${UI.escapeHtml(s.name)}</td><td>${s.totalCount}</td><td>${s.standaloneCount}</td><td>${s.packageCount}</td><td>${UI.formatMoney(s.billedRevenue)}</td><td>${s.avgImprovement ?? '—'}</td></tr>`).join('')}</tbody>
          </table>
        `);
      }
    };
  }

  /* 5. Patients & Packages */
  function renderPatients(body, db, range) {
    const r = ClinicCalc.getPatientsPackagesReport(db, range.from, range.to, statusFilter);
    const periodLabel = `من ${UI.formatDate(range.from)} إلى ${UI.formatDate(range.to)}`;

    body.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div><div class="kpi-label">إجمالي ملفات المرضى</div><div class="kpi-value">${UI.formatNumber(r.totalPatients)}</div></div><div class="kpi-icon teal">${UI.icon('patients')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">مرضى جدد بالفترة</div><div class="kpi-value text-success">${UI.formatNumber(r.newPatientsCount)}</div></div><div class="kpi-icon green">${UI.icon('plus')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">مرضى عائدون بالفترة</div><div class="kpi-value text-info">${UI.formatNumber(r.returningCount)}</div></div><div class="kpi-icon blue">${UI.icon('refresh')}</div></div>
        <div class="kpi-card"><div><div class="kpi-label">جلسات باقات غير مستخدمة</div><div class="kpi-value text-warning">${UI.formatNumber(r.unusedSessionsCount)}</div><div class="kpi-sub">قيمتها التقريبية: ${UI.formatMoney(r.prepaidLiability)}</div></div><div class="kpi-icon amber">${UI.icon('package')}</div></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">مصادر تعرّف المرضى على العيادة</h3></div>
          <div class="card-body">
            ${UI.renderHorizontalBars(r.referrals.map(x => ({ label: x.name, value: x.count, display: UI.formatNumber(x.count) + ' مريض' })))}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">الباقات النشطة والمتبقي بها</h3></div>
          <div class="card-body flush">
            ${r.activePackages.length === 0 ? '<div class="muted text-center" style="padding:28px;">لا توجد باقات نشطة حالياً</div>' : `
              <table class="data-table">
                <thead><tr><th>المريض</th><th>الباقة</th><th>المتبقي</th><th>قيمة المتبقي</th></tr></thead>
                <tbody>
                  ${r.activePackages.map(x => `
                    <tr>
                      <td>${UI.escapeHtml(x.patient ? x.patient.fullName : '—')}</td>
                      <td class="small">${UI.escapeHtml(x.pkg.name)}</td>
                      <td><span class="badge ${x.stats.isLow ? 'amber' : 'teal'}">${UI.formatNumber(x.stats.remainingSessions)} / ${UI.formatNumber(x.stats.totalSessions)}</span></td>
                      <td>${UI.formatMoney(x.stats.remainingSessions * x.stats.effectivePerSession)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>
      </div>
    `;

    return {
      onExport: () => {
        ClinicStorage.exportCsv(`active-packages-${ClinicStorage.todayStr()}.csv`,
          ['المريض', 'الباقة', 'المستخدم', 'المتبقي', 'الإجمالي', 'قيمة المتبقي'],
          r.activePackages.map(x => [x.patient ? x.patient.fullName : '', x.pkg.name, x.stats.usedSessions, x.stats.remainingSessions, x.stats.totalSessions, ClinicCalc.round2(x.stats.remainingSessions * x.stats.effectivePerSession)])
        );
        UI.toast('تم تصدير تقرير الباقات والمرضى');
      },
      onPrint: () => {
        UI.printDocument(`
          ${UI.buildPrintHeader('تقرير المرضى والباقات', periodLabel)}
          <div class="print-kpi-row">
            <div class="print-kpi"><div class="print-kpi-label">إجمالي المرضى</div><div class="print-kpi-val">${r.totalPatients}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">مرضى جدد</div><div class="print-kpi-val">${r.newPatientsCount}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">مرضى عائدون</div><div class="print-kpi-val">${r.returningCount}</div></div>
            <div class="print-kpi"><div class="print-kpi-label">جلسات باقية</div><div class="print-kpi-val">${r.unusedSessionsCount}</div></div>
          </div>
          <h4>الباقات النشطة</h4>
          <table class="print-table">
            <thead><tr><th>المريض</th><th>الباقة</th><th>المستخدم / الإجمالي</th><th>المتبقي</th><th>قيمة المتبقي</th></tr></thead>
            <tbody>${r.activePackages.map(x => `<tr><td>${UI.escapeHtml(x.patient ? x.patient.fullName : '—')}</td><td>${UI.escapeHtml(x.pkg.name)}</td><td>${x.stats.usedSessions}/${x.stats.totalSessions}</td><td>${x.stats.remainingSessions}</td><td>${UI.formatMoney(x.stats.remainingSessions * x.stats.effectivePerSession)}</td></tr>`).join('')}</tbody>
          </table>
        `);
      }
    };
  }

  /* 6. Expenses Report */
  function renderExpenses(body, db, range) {
    const r = ClinicCalc.getExpensesReport(db, range.from, range.to, categoryFilter);
    const periodLabel = `من ${UI.formatDate(range.from)} إلى ${UI.formatDate(range.to)}`;

    body.innerHTML = `
      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-header"><h3 class="card-title">توزيع المصروفات حسب التصنيف</h3><strong class="text-danger">${UI.formatMoney(r.total)}</strong></div>
          <div class="card-body">
            ${UI.renderHorizontalBars(r.byCategory.map(c => ({ label: c.name, value: c.total, display: `${UI.formatMoney(c.total)} (${c.pct}%)` })), ['#dc2626', '#d97706', '#6d28d9', '#0369a1', '#0f766e', '#475569'])}
          </div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">ملخص التصنيفات</h3></div>
          <div class="card-body flush">
            <table class="data-table">
              <thead><tr><th>التصنيف</th><th>عدد البنود</th><th>الإجمالي</th><th>النسبة</th></tr></thead>
              <tbody>
                ${r.byCategory.map(c => `<tr><td><strong>${UI.escapeHtml(c.name)}</strong></td><td>${UI.formatNumber(c.count)}</td><td class="text-danger fw-bold">${UI.formatMoney(c.total)}</td><td>${UI.formatNumber(c.pct)}%</td></tr>`).join('') || '<tr><td colspan="4" class="text-center muted">لا توجد مصروفات</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    return {
      onExport: () => {
        ClinicStorage.exportCsv(`expenses-report-${range.from}-to-${range.to}.csv`,
          ['التاريخ', 'التصنيف', 'المبلغ', 'ملاحظات'],
          r.items.map(e => {
            const cat = db.expenseCategories.find(c => c.id === e.categoryId);
            return [e.date, cat ? cat.name : 'أخرى', e.amount, e.notes || ''];
          })
        );
        UI.toast('تم تصدير تقرير المصروفات');
      },
      onPrint: () => {
        UI.printDocument(`
          ${UI.buildPrintHeader('تقرير المصروفات', periodLabel)}
          <table class="print-table">
            <thead><tr><th>التصنيف</th><th>عدد البنود</th><th>الإجمالي</th><th>النسبة</th></tr></thead>
            <tbody>${r.byCategory.map(c => `<tr><td>${UI.escapeHtml(c.name)}</td><td>${c.count}</td><td>${UI.formatMoney(c.total)}</td><td>${c.pct}%</td></tr>`).join('')}</tbody>
            <tfoot><tr><td colspan="2">الإجمالي الكلي</td><td colspan="2">${UI.formatMoney(r.total)}</td></tr></tfoot>
          </table>
        `);
      }
    };
  }

  return { render, setInitialTab };
})();
