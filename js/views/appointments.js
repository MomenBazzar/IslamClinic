/* =====================================================================
   Appointments View — Daily / Weekly / List Views + Overlap Check + Convert
   ===================================================================== */

window.Views = window.Views || {};

Views.appointments = (function () {
  let viewMode = 'day'; // 'day' | 'week' | 'list'
  let selectedDate = ClinicStorage.todayStr();
  let listFilters = {
    from: ClinicCalc.getDateRange('this_week').from,
    to: ClinicCalc.getDateRange('this_week').to,
    status: 'all',
    search: ''
  };

  function render(container) {
    const db = ClinicStorage.getData();
    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <button id="appt-add-btn" class="btn btn-primary">${UI.icon('plus')}<span>حجز موعد جديد</span></button>
          <div class="segmented">
            <button data-mode="day" class="${viewMode === 'day' ? 'active' : ''}">اليوم</button>
            <button data-mode="week" class="${viewMode === 'week' ? 'active' : ''}">الأسبوع</button>
            <button data-mode="list" class="${viewMode === 'list' ? 'active' : ''}">قائمة</button>
          </div>
        </div>
        ${viewMode !== 'list' ? `
          <div class="toolbar-group">
            <button id="appt-prev" class="btn btn-sm btn-secondary">${UI.icon('arrowRight')}</button>
            <button id="appt-today" class="btn btn-sm btn-soft">اليوم</button>
            <input id="appt-date-picker" type="date" class="form-control" style="height:32px;min-height:32px;width:auto;" value="${selectedDate}">
            <button id="appt-next" class="btn btn-sm btn-secondary">${UI.icon('arrowLeft')}</button>
          </div>
        ` : ''}
      </div>

      <div id="appt-view-body"></div>
    `;

    document.getElementById('appt-add-btn').addEventListener('click', () => openForm({ date: selectedDate }));
    container.querySelectorAll('[data-mode]').forEach(btn => {
      btn.addEventListener('click', () => { viewMode = btn.dataset.mode; render(container); });
    });

    if (viewMode !== 'list') {
      document.getElementById('appt-today').addEventListener('click', () => { selectedDate = ClinicStorage.todayStr(); render(container); });
      document.getElementById('appt-prev').addEventListener('click', () => {
        selectedDate = ClinicCalc.addDays(selectedDate, viewMode === 'week' ? -7 : -1);
        render(container);
      });
      document.getElementById('appt-next').addEventListener('click', () => {
        selectedDate = ClinicCalc.addDays(selectedDate, viewMode === 'week' ? 7 : 1);
        render(container);
      });
      document.getElementById('appt-date-picker').addEventListener('change', (e) => {
        if (e.target.value) { selectedDate = e.target.value; render(container); }
      });
    }

    const body = document.getElementById('appt-view-body');
    if (viewMode === 'day') renderDay(body, db);
    else if (viewMode === 'week') renderWeek(body, db);
    else renderList(body, db);
  }

  function renderDay(body, db) {
    const appts = db.appointments
      .filter(a => a.date === selectedDate)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    body.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${UI.icon('calendar')}<span>${UI.formatDateLong(selectedDate)}</span></h2>
          <span class="badge teal">${UI.formatNumber(appts.length)} موعد</span>
        </div>
        <div class="card-body flush">
          ${appts.length === 0 ? UI.emptyState({
            iconName: 'calendar',
            title: 'لا توجد مواعيد في هذا اليوم',
            message: 'اضغطي أدناه لحجز موعد جديد.',
            actionText: 'حجز موعد',
            actionId: 'day-empty-add'
          }) : appts.map(a => apptRowHtml(a, db, false)).join('')}
        </div>
      </div>
    `;
    const addBtn = document.getElementById('day-empty-add');
    if (addBtn) addBtn.addEventListener('click', () => openForm({ date: selectedDate }));
    bindRowActions(body, db);
  }

  function renderWeek(body, db) {
    const ws = ClinicCalc.getWeekStart(selectedDate);
    const today = ClinicStorage.todayStr();
    const days = Array.from({ length: 7 }, (_, i) => ClinicCalc.addDays(ws, i));

    body.innerHTML = `
      <div class="week-grid">
        ${days.map(dt => {
          const info = UI.formatDayShort(dt);
          const list = db.appointments.filter(a => a.date === dt).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
          return `
            <div class="week-day-col ${dt === today ? 'today' : ''}">
              <div class="week-day-header">
                <strong>${info.dayName}</strong>
                <span class="small mono">${info.dateLabel}</span>
              </div>
              <div class="week-day-body">
                ${list.length === 0 ? `<div class="muted small text-center" style="margin-top:20px;">فارغ</div>` :
                  list.map(a => {
                    const p = db.patients.find(x => x.id === a.patientId);
                    return `
                      <div class="week-appt-card ${UI.escapeHtml(a.status)}" data-edit-appt="${UI.escapeHtml(a.id)}">
                        <div style="font-weight:700;color:var(--primary);">${UI.formatTime(a.time)}</div>
                        <div style="font-weight:600;margin:2px 0;">${UI.escapeHtml(p ? p.fullName : '—')}</div>
                        <div>${UI.statusBadge('appt', a.status)}</div>
                      </div>
                    `;
                  }).join('')
                }
                <button class="btn btn-sm btn-ghost" style="margin-top:auto;" data-add-on="${dt}">${UI.icon('plus')}<span>حجز</span></button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    body.querySelectorAll('[data-edit-appt]').forEach(el => {
      el.addEventListener('click', () => {
        const a = db.appointments.find(x => x.id === el.dataset.editAppt);
        if (a) openForm(a);
      });
    });
    body.querySelectorAll('[data-add-on]').forEach(btn => {
      btn.addEventListener('click', () => openForm({ date: btn.dataset.addOn }));
    });
  }

  function renderList(body, db) {
    const q = listFilters.search.trim().toLowerCase();
    const list = db.appointments.filter(a => {
      if (!ClinicCalc.inRange(a.date, listFilters.from, listFilters.to)) return false;
      if (listFilters.status !== 'all' && a.status !== listFilters.status) return false;
      if (q) {
        const p = db.patients.find(x => x.id === a.patientId);
        const hay = `${p ? p.fullName : ''} ${p ? p.phone : ''} ${a.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));

    body.innerHTML = `
      <div class="filter-bar">
        <div class="filter-field">
          <label>من تاريخ</label>
          <input id="al-from" type="date" class="form-control" value="${listFilters.from}">
        </div>
        <div class="filter-field">
          <label>إلى تاريخ</label>
          <input id="al-to" type="date" class="form-control" value="${listFilters.to}">
        </div>
        <div class="filter-field">
          <label>الحالة</label>
          <select id="al-status" class="form-control">
            <option value="all" ${listFilters.status === 'all' ? 'selected' : ''}>الكل</option>
            <option value="scheduled" ${listFilters.status === 'scheduled' ? 'selected' : ''}>محجوز</option>
            <option value="arrived" ${listFilters.status === 'arrived' ? 'selected' : ''}>حضر / ينتظر</option>
            <option value="completed" ${listFilters.status === 'completed' ? 'selected' : ''}>مكتمل</option>
            <option value="no_show" ${listFilters.status === 'no_show' ? 'selected' : ''}>لم يحضر</option>
            <option value="cancelled" ${listFilters.status === 'cancelled' ? 'selected' : ''}>ملغي</option>
          </select>
        </div>
        <div class="filter-field grow">
          <label>بحث عن مريض</label>
          <input id="al-search" type="search" class="form-control" placeholder="اسم المريض أو الهاتف..." value="${UI.escapeHtml(listFilters.search)}">
        </div>
      </div>

      <div class="card">
        <div class="card-body flush">
          ${list.length === 0 ? UI.emptyState({ iconName: 'calendar', title: 'لا توجد مواعيد مطابقة', message: 'جرّبي توسيع نطاق التاريخ أو تغيير الفلتر.' }) : list.map(a => apptRowHtml(a, db, true)).join('')}
        </div>
      </div>
    `;

    document.getElementById('al-from').addEventListener('change', e => { listFilters.from = e.target.value; renderList(body, db); });
    document.getElementById('al-to').addEventListener('change', e => { listFilters.to = e.target.value; renderList(body, db); });
    document.getElementById('al-status').addEventListener('change', e => { listFilters.status = e.target.value; renderList(body, db); });
    const sEl = document.getElementById('al-search');
    sEl.addEventListener('input', () => {
      listFilters.search = sEl.value;
      renderList(body, db);
      const next = document.getElementById('al-search');
      if (next) { next.focus(); next.setSelectionRange(next.value.length, next.value.length); }
    });
    bindRowActions(body, db);
  }

  function apptRowHtml(a, db, showDate) {
    const p = db.patients.find(x => x.id === a.patientId);
    const srv = db.services.find(x => x.id === a.serviceId);
    const reminderMsg = p ? `مرحباً ${p.fullName}، نذكّرك بموعدك في ${db.settings.clinicName || 'عيادة العلاج الطبيعي'} يوم ${UI.formatDateLong(a.date)} الساعة ${UI.formatTime(a.time)}. نتمنى لك دوام الصحة.` : '';
    return `
      <div class="agenda-item">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
          <div class="agenda-time" style="min-width:86px;">
            ${showDate ? `<div style="font-size:11px;font-weight:600;opacity:0.85;">${UI.formatDate(a.date)}</div>` : ''}
            <div>${UI.formatTime(a.time)}</div>
          </div>
          <div style="min-width:0;">
            <div>
              ${p ? `<button class="link-btn" data-open-patient="${UI.escapeHtml(p.id)}">${UI.escapeHtml(p.fullName)}</button>` : '<span class="muted">مريض غير موجود</span>'}
              ${UI.statusBadge('appt', a.status)}
            </div>
            <div class="small muted">${UI.escapeHtml(srv ? srv.name : 'جلسة علاجية')} • ${UI.formatNumber(a.duration || 45)} دقيقة ${a.notes ? '• ' + UI.escapeHtml(a.notes) : ''}</div>
          </div>
        </div>
        <div class="row-actions" style="flex-wrap:wrap;">
          ${a.status === 'scheduled' ? `<button class="btn btn-sm btn-soft" data-status="${UI.escapeHtml(a.id)}:arrived">وصل</button>` : ''}
          ${(a.status === 'scheduled' || a.status === 'arrived') ? `<button class="btn btn-sm btn-primary" data-convert="${UI.escapeHtml(a.id)}">تحويل لجلسة</button>` : ''}
          ${(a.status === 'scheduled' || a.status === 'arrived') ? `<button class="btn btn-sm btn-secondary" data-status="${UI.escapeHtml(a.id)}:no_show">لم يحضر</button>` : ''}
          ${reminderMsg ? `<button class="icon-btn" title="نسخ رسالة تذكير" data-copy-msg="${UI.escapeHtml(reminderMsg)}">${UI.icon('copy')}</button>` : ''}
          <button class="icon-btn" title="تعديل" data-edit="${UI.escapeHtml(a.id)}">${UI.icon('edit')}</button>
          <button class="icon-btn danger" title="حذف" data-del="${UI.escapeHtml(a.id)}">${UI.icon('trash')}</button>
        </div>
      </div>
    `;
  }

  function bindRowActions(root, db) {
    root.querySelectorAll('[data-open-patient]').forEach(b => b.addEventListener('click', () => Views.patients.openProfile(b.dataset.openPatient)));
    root.querySelectorAll('[data-status]').forEach(b => b.addEventListener('click', async () => {
      const [id, status] = b.dataset.status.split(':');
      const a = db.appointments.find(x => x.id === id);
      if (a) { a.status = status; await ClinicStorage.save(); UI.toast('تم تحديث حالة الموعد'); App.refresh(); }
    }));
    root.querySelectorAll('[data-convert]').forEach(b => b.addEventListener('click', () => convertToSession(b.dataset.convert)));
    root.querySelectorAll('[data-copy-msg]').forEach(b => b.addEventListener('click', () => UI.copyText(b.dataset.copyMsg, 'تم نسخ رسالة تذكير الموعد')));
    root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const a = db.appointments.find(x => x.id === b.dataset.edit);
      if (a) openForm(a);
    }));
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const ok = await UI.confirmDialog({ title: 'حذف الموعد', message: 'هل تريدين حذف هذا الموعد؟', confirmText: 'نعم، حذف', danger: true });
      if (!ok) return;
      db.appointments = db.appointments.filter(x => x.id !== b.dataset.del);
      await ClinicStorage.save();
      UI.toast('تم حذف الموعد');
      App.refresh();
    }));
  }

  function convertToSession(apptId) {
    const db = ClinicStorage.getData();
    const appt = db.appointments.find(a => a.id === apptId);
    if (!appt) return;
    Views.sessions.openForm({
      patientId: appt.patientId,
      serviceId: appt.serviceId,
      date: appt.date,
      time: appt.time,
      duration: appt.duration,
      appointmentId: appt.id,
      notes: appt.notes || ''
    });
  }

  function openForm(existing = {}) {
    const db = ClinicStorage.getData();
    const isEdit = Boolean(existing && existing.id);
    const activePatients = db.patients.filter(p => p.status !== 'archived' || p.id === existing.patientId);

    if (!activePatients.length) {
      UI.toast('يرجى إضافة مريض أولاً قبل حجز موعد', 'warning');
      Views.patients.openForm();
      return;
    }

    const defaultSrv = db.services.find(s => s.id === existing.serviceId) || db.services.find(s => s.active !== false) || db.services[0];
    const body = UI.openModal({
      title: isEdit ? 'تعديل الموعد' : 'حجز موعد جديد',
      body: `
        <form id="appt-form" class="form-grid" novalidate>
          <div class="form-group full">
            <label class="form-label">المريض <span class="req">*</span></label>
            <select name="patientId" class="form-control" required>
              <option value="">— اختاري المريض —</option>
              ${activePatients.map(p => `<option value="${UI.escapeHtml(p.id)}" ${p.id === existing.patientId ? 'selected' : ''}>${UI.escapeHtml(p.fullName)} (${UI.escapeHtml(p.fileNo)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">التاريخ <span class="req">*</span></label>
            <input name="date" type="date" class="form-control" value="${UI.escapeHtml(existing.date || selectedDate || ClinicStorage.todayStr())}" required>
          </div>
          <div class="form-group">
            <label class="form-label">الوقت <span class="req">*</span></label>
            <input name="time" type="time" class="form-control" value="${UI.escapeHtml(existing.time || '10:00')}" required>
          </div>
          <div class="form-group">
            <label class="form-label">نوع الخدمة</label>
            <select name="serviceId" id="af-service" class="form-control">
              ${db.services.map(s => `<option value="${UI.escapeHtml(s.id)}" data-dur="${s.duration || 45}" ${defaultSrv && s.id === defaultSrv.id ? 'selected' : ''}>${UI.escapeHtml(s.name)} (${UI.formatMoney(s.price)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">المدة (دقيقة)</label>
            <input name="duration" id="af-duration" type="number" min="10" max="240" class="form-control" value="${UI.escapeHtml(existing.duration || defaultSrv?.duration || db.settings.defaultSlotMinutes || 45)}">
          </div>
          <div class="form-group full">
            <label class="form-label">الحالة</label>
            <select name="status" class="form-control">
              <option value="scheduled" ${(existing.status || 'scheduled') === 'scheduled' ? 'selected' : ''}>محجوز</option>
              <option value="arrived" ${existing.status === 'arrived' ? 'selected' : ''}>حضر / في الانتظار</option>
              <option value="completed" ${existing.status === 'completed' ? 'selected' : ''}>مكتمل</option>
              <option value="no_show" ${existing.status === 'no_show' ? 'selected' : ''}>لم يحضر</option>
              <option value="cancelled" ${existing.status === 'cancelled' ? 'selected' : ''}>ملغي</option>
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">ملاحظات</label>
            <textarea name="notes" class="form-control">${UI.escapeHtml(existing.notes || '')}</textarea>
          </div>
          <div id="af-overlap-warn" class="form-group full hidden"></div>
          <div id="af-err" class="form-group full form-error hidden"></div>
        </form>
      `,
      footer: `
        <button id="af-save-btn" class="btn btn-primary">${UI.icon('check')}<span>${isEdit ? 'حفظ التعديلات' : 'تأكيد الحجز'}</span></button>
        <button class="btn btn-secondary" data-close-modal="true">إلغاء</button>
      `
    });

    const form = body.querySelector('#appt-form');
    const srvEl = body.querySelector('#af-service');
    const durEl = body.querySelector('#af-duration');
    const warnEl = body.querySelector('#af-overlap-warn');

    srvEl.addEventListener('change', () => {
      const opt = srvEl.options[srvEl.selectedIndex];
      if (opt && opt.dataset.dur) durEl.value = opt.dataset.dur;
      checkOverlap();
    });

    function checkOverlap() {
      const fd = new FormData(form);
      const dt = fd.get('date');
      const tm = fd.get('time');
      const dur = Number(fd.get('duration')) || 45;
      if (!dt || !tm) { warnEl.classList.add('hidden'); return; }
      const overlaps = ClinicCalc.checkAppointmentOverlap(db, dt, tm, dur, isEdit ? existing.id : null);
      if (overlaps.length > 0) {
        const names = overlaps.map(o => {
          const p = db.patients.find(x => x.id === o.patientId);
          return `${p ? p.fullName : 'موعد آخر'} (${UI.formatTime(o.time)})`;
        }).join('، ');
        warnEl.innerHTML = `<div class="alert-item warning"><span><strong>تنبيه تعارض وقت:</strong> يوجد موعد آخر متداخل: ${UI.escapeHtml(names)}.</span></div>`;
        warnEl.classList.remove('hidden');
      } else {
        warnEl.classList.add('hidden');
      }
    }

    form.date.addEventListener('change', checkOverlap);
    form.time.addEventListener('change', checkOverlap);
    form.duration.addEventListener('input', checkOverlap);
    checkOverlap();

    document.getElementById('af-save-btn').addEventListener('click', async () => {
      const err = body.querySelector('#af-err');
      const fd = new FormData(form);
      const patientId = fd.get('patientId');
      const date = fd.get('date');
      const time = fd.get('time');
      if (!patientId || !date || !time) {
        err.textContent = 'يرجى اختيار المريض وتحديد التاريخ والوقت.';
        err.classList.remove('hidden');
        return;
      }
      const payload = {
        patientId,
        serviceId: fd.get('serviceId') || '',
        date,
        time,
        duration: Number(fd.get('duration')) || 45,
        status: fd.get('status') || 'scheduled',
        notes: (fd.get('notes') || '').trim()
      };
      if (isEdit) {
        const target = db.appointments.find(x => x.id === existing.id);
        if (target) Object.assign(target, payload);
        UI.toast('تم تحديث الموعد بنجاح');
      } else {
        db.appointments.push(Object.assign({ id: ClinicStorage.uuid('appt') }, payload));
        UI.toast('تم حجز الموعد بنجاح');
      }
      await ClinicStorage.save();
      UI.closeModal();
      App.refresh();
    });
  }

  return { render, openForm, convertToSession };
})();
