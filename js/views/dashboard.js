/* =====================================================================
   Dashboard View — Today's Snapshot & Quick Actions
   ===================================================================== */

window.Views = window.Views || {};

Views.dashboard = (function () {
  function render(container) {
    const db = ClinicStorage.getData();
    const today = ClinicStorage.todayStr();
    const kpi = ClinicCalc.getDashboardKPIs(db);
    const todayAppts = db.appointments
      .filter(a => a.date === today)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    const hasNoData = db.patients.length === 0 && db.appointments.length === 0 && db.sessions.length === 0;

    container.innerHTML = `
      ${hasNoData ? `
        <div class="card" style="margin-bottom:20px;border-color:#99f6e4;background:linear-gradient(135deg,#f0fdfa,#ffffff);">
          <div class="card-body" style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">
            <div>
              <h2 style="margin:0 0 6px;font-size:18px;color:var(--primary);">أهلاً بكِ في برنامج إدارة العيادة</h2>
              <p class="muted" style="margin:0;">كل البيانات تُحفظ تلقائياً على جهازك داخل <code>data/clinic-data.json</code> مع نسخ احتياطية يومية. ابدئي بإضافة أول مريض أو جرّبي تحميل بيانات تجريبية لاستكشاف التقارير.</p>
            </div>
            <div class="toolbar-group">
              <button id="dash-welcome-add" class="btn btn-primary">${UI.icon('plus')}<span>إضافة أول مريض</span></button>
              <button id="dash-welcome-demo" class="btn btn-secondary">${UI.icon('refresh')}<span>تحميل بيانات تجريبية</span></button>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="quick-actions">
        <button id="qa-patient" class="btn btn-primary">${UI.icon('plus')}<span>مريض جديد</span></button>
        <button id="qa-appt" class="btn btn-soft">${UI.icon('calendar')}<span>حجز موعد</span></button>
        <button id="qa-session" class="btn btn-soft">${UI.icon('activity')}<span>تسجيل جلسة</span></button>
        <button id="qa-payment" class="btn btn-secondary">${UI.icon('cash')}<span>تسجيل دفعة كاش</span></button>
        <button id="qa-expense" class="btn btn-secondary">${UI.icon('wallet')}<span>إضافة مصروف</span></button>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div>
            <div class="kpi-label">مواعيد اليوم</div>
            <div class="kpi-value">${UI.formatNumber(kpi.todayApptStats.total)}</div>
            <div class="kpi-sub">مكتمل: ${UI.formatNumber(kpi.todayApptStats.completed)} • بالانتظار: ${UI.formatNumber(kpi.todayApptStats.arrived)} • متبقي: ${UI.formatNumber(kpi.todayApptStats.scheduled)}</div>
          </div>
          <div class="kpi-icon teal">${UI.icon('calendar')}</div>
        </div>

        <div class="kpi-card">
          <div>
            <div class="kpi-label">المحصّل اليوم (كاش)</div>
            <div class="kpi-value text-success">${UI.formatMoney(kpi.todayCash.netIn)}</div>
            <div class="kpi-sub">صافي الصندوق بعد المصروفات: ${UI.formatMoney(kpi.todayCash.netCash)}</div>
          </div>
          <div class="kpi-icon green">${UI.icon('cash')}</div>
        </div>

        <div class="kpi-card">
          <div>
            <div class="kpi-label">صافي ربح هذا الشهر</div>
            <div class="kpi-value ${kpi.monthFin.netProfit >= 0 ? 'text-primary' : 'text-danger'}">${UI.formatMoney(kpi.monthFin.netProfit)}</div>
            <div class="kpi-sub">مقبوضات: ${UI.formatMoney(kpi.monthFin.netCollected)} • مصروفات: ${UI.formatMoney(kpi.monthFin.totalExpenses)}</div>
          </div>
          <div class="kpi-icon blue">${UI.icon('trendUp')}</div>
        </div>

        <div class="kpi-card" style="cursor:pointer;" id="kpi-receivables-card" title="عرض تقرير الذمم المدينة">
          <div>
            <div class="kpi-label">المتبقي على المرضى</div>
            <div class="kpi-value ${kpi.receivables.total > 0 ? 'text-danger' : 'text-success'}">${UI.formatMoney(kpi.receivables.total)}</div>
            <div class="kpi-sub">${kpi.receivables.count > 0 ? `على ${UI.formatNumber(kpi.receivables.count)} مريض/ة` : 'لا توجد مستحقات متأخرة'}</div>
          </div>
          <div class="kpi-icon ${kpi.receivables.total > 0 ? 'red' : 'green'}">${UI.icon('wallet')}</div>
        </div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">${UI.icon('clock')}<span>جدول مواعيد اليوم (${UI.formatDate(today)})</span></h2>
            <button id="dash-goto-appts" class="btn btn-sm btn-secondary">عرض كل المواعيد</button>
          </div>
          <div class="card-body flush">
            ${todayAppts.length === 0 ? UI.emptyState({
              iconName: 'calendar',
              title: 'لا توجد مواعيد محجوزة اليوم',
              message: 'يمكنكِ حجز موعد جديد الآن ليظهر هنا.',
              actionText: 'حجز موعد لليوم',
              actionId: 'dash-empty-appt'
            }) : todayAppts.map(a => {
              const p = db.patients.find(x => x.id === a.patientId);
              const srv = db.services.find(x => x.id === a.serviceId);
              return `
                <div class="agenda-item">
                  <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                    <div class="agenda-time">${UI.formatTime(a.time)}</div>
                    <div style="min-width:0;">
                      <div>
                        ${p ? `<button class="link-btn" data-open-patient="${UI.escapeHtml(p.id)}">${UI.escapeHtml(p.fullName)}</button>` : '<span class="muted">مريض محذوف</span>'}
                        ${UI.statusBadge('appt', a.status)}
                      </div>
                      <div class="small muted">${UI.escapeHtml(srv ? srv.name : 'جلسة علاجية')} • ${UI.formatNumber(a.duration || 45)} دقيقة ${a.notes ? '• ' + UI.escapeHtml(a.notes) : ''}</div>
                    </div>
                  </div>
                  <div class="row-actions">
                    ${a.status === 'scheduled' ? `<button class="btn btn-sm btn-soft" data-mark-arrived="${UI.escapeHtml(a.id)}">وصل</button>` : ''}
                    ${(a.status === 'scheduled' || a.status === 'arrived') ? `<button class="btn btn-sm btn-primary" data-convert-appt="${UI.escapeHtml(a.id)}">تسجيل جلسة</button>` : ''}
                    ${a.status === 'completed' && p ? `<button class="btn btn-sm btn-secondary" data-pay-patient="${UI.escapeHtml(p.id)}">دفعة</button>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="stack-lg">
          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UI.icon('alert')}<span>تنبيهات ومتابعة مهمة</span></h2>
            </div>
            <div class="card-body stack-sm">
              ${kpi.lowPackages.length === 0 && kpi.recentNoShows.length === 0 && kpi.receivables.count === 0 ? `
                <div class="alert-item info"><span>كل شيء منظم وممتاز اليوم — لا توجد تنبيهات عاجلة.</span></div>
              ` : ''}

              ${kpi.lowPackages.map(x => `
                <div class="alert-item warning">
                  <div>
                    <strong>باقة أوشكت على الانتهاء:</strong>
                    <button class="link-btn" data-open-patient="${UI.escapeHtml(x.patient.id)}">${UI.escapeHtml(x.patient.fullName)}</button>
                    <div class="small muted">${UI.escapeHtml(x.pkg.name)} — متبقي ${UI.formatNumber(x.stats.remainingSessions)} من ${UI.formatNumber(x.stats.totalSessions)} جلسات</div>
                  </div>
                  <button class="btn btn-sm btn-warning" data-renew-pkg="${UI.escapeHtml(x.patient.id)}">تجديد</button>
                </div>
              `).join('')}

              ${kpi.receivables.count > 0 ? `
                <div class="alert-item danger">
                  <div>
                    <strong>مستحقات غير مدفوعة:</strong> ${UI.formatMoney(kpi.receivables.total)}
                    <div class="small muted">على ${UI.formatNumber(kpi.receivables.count)} مريض/ة بحاجة لمتابعة السداد</div>
                  </div>
                  <button id="dash-open-receivables" class="btn btn-sm btn-danger-soft">عرض القائمة</button>
                </div>
              ` : ''}

              ${kpi.recentNoShows.slice(0, 4).map(x => `
                <div class="alert-item">
                  <div>
                    <strong>لم يحضر:</strong>
                    <button class="link-btn" data-open-patient="${UI.escapeHtml(x.patient.id)}">${UI.escapeHtml(x.patient.fullName)}</button>
                    <div class="small muted">موعد يوم ${UI.formatDate(x.appt.date)} (${UI.formatTime(x.appt.time)})</div>
                  </div>
                  <button class="btn btn-sm btn-secondary" data-rebook-patient="${UI.escapeHtml(x.patient.id)}">إعادة حجز</button>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h2 class="card-title">${UI.icon('package')}<span>ملخص سريع</span></h2>
            </div>
            <div class="card-body">
              <div class="info-list">
                <div>
                  <div class="info-item-label">المرضى النشطون</div>
                  <div class="info-item-value fw-bold">${UI.formatNumber(kpi.activePatientsCount)}</div>
                </div>
                <div>
                  <div class="info-item-label">جلسات هذا الشهر</div>
                  <div class="info-item-value fw-bold">${UI.formatNumber(kpi.monthFin.sessionCount)}</div>
                </div>
                <div>
                  <div class="info-item-label">باقات مباعة هذا الشهر</div>
                  <div class="info-item-value fw-bold">${UI.formatNumber(kpi.monthFin.packageSoldCount)}</div>
                </div>
                <div>
                  <div class="info-item-label">مصروفات اليوم</div>
                  <div class="info-item-value fw-bold text-danger">${UI.formatMoney(kpi.todayCash.expensesTotal)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    // Wire events
    document.getElementById('qa-patient').addEventListener('click', () => Views.patients.openForm());
    document.getElementById('qa-appt').addEventListener('click', () => Views.appointments.openForm({ date: today }));
    document.getElementById('qa-session').addEventListener('click', () => Views.sessions.openForm({ date: today }));
    document.getElementById('qa-payment').addEventListener('click', () => Views.finance.openPaymentForm());
    document.getElementById('qa-expense').addEventListener('click', () => Views.finance.openExpenseForm());

    const welcomeAdd = document.getElementById('dash-welcome-add');
    if (welcomeAdd) welcomeAdd.addEventListener('click', () => Views.patients.openForm());
    const welcomeDemo = document.getElementById('dash-welcome-demo');
    if (welcomeDemo) {
      welcomeDemo.addEventListener('click', async () => {
        await ClinicStorage.loadDemoData();
        UI.toast('تم تحميل بيانات تجريبية بنجاح — يمكنكِ حذفها لاحقاً من الإعدادات', 'success');
        App.refresh();
      });
    }

    const emptyAppt = document.getElementById('dash-empty-appt');
    if (emptyAppt) emptyAppt.addEventListener('click', () => Views.appointments.openForm({ date: today }));
    document.getElementById('dash-goto-appts').addEventListener('click', () => App.navigate('appointments'));

    document.getElementById('kpi-receivables-card').addEventListener('click', () => {
      Views.reports.setInitialTab('receivables');
      App.navigate('reports');
    });
    const openRec = document.getElementById('dash-open-receivables');
    if (openRec) {
      openRec.addEventListener('click', () => {
        Views.reports.setInitialTab('receivables');
        App.navigate('reports');
      });
    }

    container.querySelectorAll('[data-open-patient]').forEach(btn => {
      btn.addEventListener('click', () => Views.patients.openProfile(btn.dataset.openPatient));
    });
    container.querySelectorAll('[data-mark-arrived]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const a = db.appointments.find(x => x.id === btn.dataset.markArrived);
        if (a) {
          a.status = 'arrived';
          await ClinicStorage.save();
          UI.toast('تم تسجيل حضور المريض');
          App.refresh();
        }
      });
    });
    container.querySelectorAll('[data-convert-appt]').forEach(btn => {
      btn.addEventListener('click', () => Views.appointments.convertToSession(btn.dataset.convertAppt));
    });
    container.querySelectorAll('[data-pay-patient]').forEach(btn => {
      btn.addEventListener('click', () => Views.finance.openPaymentForm({ patientId: btn.dataset.payPatient }));
    });
    container.querySelectorAll('[data-renew-pkg]').forEach(btn => {
      btn.addEventListener('click', () => Views.finance.openPackageForm({ patientId: btn.dataset.renewPkg }));
    });
    container.querySelectorAll('[data-rebook-patient]').forEach(btn => {
      btn.addEventListener('click', () => Views.appointments.openForm({ patientId: btn.dataset.rebookPatient }));
    });
  }

  return { render };
})();
