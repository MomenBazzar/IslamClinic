/* =====================================================================
   Shared UI Utilities: Icons, Modals, Toasts, Formatters, SVG Charts & Print
   100% Offline — Zero External Dependencies
   ===================================================================== */

window.UI = (function () {
  const ICONS = {
    dashboard: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
    patients: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    calendar: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    activity: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
    wallet: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>',
    chart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    settings: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    printer: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    download: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    upload: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    lock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    power: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>',
    folder: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    phone: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    alert: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    cross: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/></svg>',
    arrowRight: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
    arrowLeft: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
    copy: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    package: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 9.4l-9-5.19"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    archive: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
    clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    cash: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>',
    trendUp: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>',
    refresh: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>'
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  function hydrateIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(el => {
      const k = el.getAttribute('data-icon');
      if (ICONS[k]) el.innerHTML = ICONS[k];
    });
  }

  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toArabicDigits(str) {
    return String(str).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  }

  function applyDigits(str) {
    const db = ClinicStorage.getData();
    if (db && db.settings && db.settings.digitStyle === 'arabic') {
      return toArabicDigits(str);
    }
    return String(str);
  }

  function formatNumber(n, decimals = 0) {
    const val = Number(n);
    if (!Number.isFinite(val)) return applyDigits('0');
    const formatted = val.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return applyDigits(formatted);
  }

  function formatMoney(n) {
    const db = ClinicStorage.getData();
    const cur = db?.settings?.currency || 'ج.م';
    const val = ClinicCalc.round2(n);
    const hasDecimals = Math.abs(val % 1) > 0.001;
    const formatted = formatNumber(Math.abs(val), hasDecimals ? 2 : 0);
    const sign = val < 0 ? '\u200E-\u200E' : '';
    return `${sign}${formatted} ${cur}`;
  }

  const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const ARABIC_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function formatDate(iso) {
    if (!iso) return '—';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return iso;
    return applyDigits(`${parts[2]}/${parts[1]}/${parts[0]}`);
  }

  function formatDateLong(iso) {
    if (!iso) return '—';
    const d = ClinicCalc.parseIsoDate(iso.slice(0, 10));
    if (isNaN(d.getTime())) return iso;
    return applyDigits(`${ARABIC_DAYS[d.getDay()]}، ${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()}`);
  }

  function formatDayShort(iso) {
    const d = ClinicCalc.parseIsoDate(iso);
    return {
      dayName: ARABIC_DAYS[d.getDay()],
      dateLabel: applyDigits(`${d.getDate()}/${d.getMonth() + 1}`)
    };
  }

  function formatTime(hhmm) {
    if (!hhmm) return '—';
    const [hStr, mStr] = hhmm.split(':');
    let h = Number(hStr);
    const m = mStr || '00';
    const period = h >= 12 ? 'م' : 'ص';
    h = h % 12 || 12;
    return applyDigits(`${h}:${m} ${period}`);
  }

  function formatTimeFromIso(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return formatTime(`${hh}:${mm}`);
  }

  function statusBadge(type, value) {
    const maps = {
      patient: {
        active: ['نشط', 'green'],
        completed: ['أنهى العلاج', 'blue'],
        archived: ['مؤرشف', 'gray']
      },
      appt: {
        scheduled: ['محجوز', 'teal'],
        arrived: ['حضر / ينتظر', 'blue'],
        completed: ['مكتمل', 'green'],
        cancelled: ['ملغي', 'gray'],
        no_show: ['لم يحضر', 'red']
      },
      pkg: {
        active: ['نشطة', 'teal'],
        completed: ['مكتملة', 'green'],
        expired: ['منتهية الصلاحية', 'amber'],
        cancelled: ['ملغاة', 'gray']
      },
      pay: {
        payment: ['دفعة نقدية', 'green'],
        refund: ['استرداد نقدي', 'red']
      }
    };
    const entry = (maps[type] && maps[type][value]) || [value || '—', 'gray'];
    return `<span class="badge ${entry[1]}">${escapeHtml(entry[0])}</span>`;
  }

  function toast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${type === 'success' ? icon('check') : icon('alert')}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  let activeModalClose = null;
  function openModal({ title, body, footer = '', size = '', onClose = null }) {
    const root = document.getElementById('modal-root');
    const dialog = document.getElementById('modal-dialog');
    dialog.className = 'modal-dialog' + (size ? ' ' + size : '');
    document.getElementById('modal-title').textContent = title || '';
    document.getElementById('modal-body').innerHTML = body || '';
    document.getElementById('modal-footer').innerHTML = footer || '';
    document.getElementById('modal-footer').classList.toggle('hidden', !footer);
    root.classList.remove('hidden');
    activeModalClose = onClose;
    hydrateIcons(root);
    return document.getElementById('modal-body');
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    root.classList.add('hidden');
    document.getElementById('modal-body').innerHTML = '';
    document.getElementById('modal-footer').innerHTML = '';
    if (typeof activeModalClose === 'function') {
      const fn = activeModalClose;
      activeModalClose = null;
      fn();
    }
  }

  function confirmDialog({ title, message, confirmText = 'تأكيد', cancelText = 'إلغاء', danger = false }) {
    return new Promise(resolve => {
      let done = false;
      const finish = (res) => {
        if (done) return;
        done = true;
        closeModal();
        resolve(res);
      };
      openModal({
        title: title || 'تأكيد الإجراء',
        size: 'sm',
        body: `<p style="margin:0;line-height:1.7;">${escapeHtml(message)}</p>`,
        footer: `
          <button id="cfm-ok" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${escapeHtml(confirmText)}</button>
          <button id="cfm-cancel" class="btn btn-secondary">${escapeHtml(cancelText)}</button>
        `,
        onClose: () => { if (!done) { done = true; resolve(false); } }
      });
      document.getElementById('cfm-ok').addEventListener('click', () => finish(true));
      document.getElementById('cfm-cancel').addEventListener('click', () => finish(false));
    });
  }

  function emptyState({ iconName = 'patients', title, message, actionText = '', actionId = '' }) {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${icon(iconName)}</div>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(message)}</p>
        ${actionText ? `<button id="${escapeHtml(actionId)}" class="btn btn-primary">${icon('plus')}<span>${escapeHtml(actionText)}</span></button>` : ''}
      </div>
    `;
  }

  function renderBarChart(series) {
    if (!series || !series.length) {
      return '<div class="muted text-center" style="padding:28px;">لا توجد بيانات للعرض في هذه الفترة</div>';
    }
    const maxVal = Math.max(100, ...series.map(d => Math.max(Math.abs(d.income || 0), Math.abs(d.expense || 0))));
    const width = Math.max(620, Math.min(920, series.length * 28));
    const height = 270;
    const padL = 62, padR = 20, padT = 18, padB = 46;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const slotW = plotW / series.length;
    const barW = Math.min(18, Math.max(5, (slotW - 4) / 2));

    let grid = '';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      const val = Math.round(maxVal * (1 - i / 4));
      grid += `<line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3,3"/>`;
      grid += `<text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="13" fill="#64748b">${escapeHtml(formatNumber(val))}</text>`;
    }

    let bars = '';
    const showEvery = series.length > 16 ? Math.ceil(series.length / 10) : 1;
    series.forEach((d, idx) => {
      const cx = padL + idx * slotW + slotW / 2;
      const inc = Math.max(0, d.income || 0);
      const exp = Math.max(0, d.expense || 0);
      const ih = (inc / maxVal) * plotH;
      const eh = (exp / maxVal) * plotH;
      bars += `<rect x="${cx - barW - 1}" y="${padT + plotH - ih}" width="${barW}" height="${ih}" rx="2.5" fill="#0f766e"><title>${escapeHtml(d.fullDate)} — المحصّل: ${escapeHtml(formatMoney(d.income || 0))}</title></rect>`;
      bars += `<rect x="${cx + 1}" y="${padT + plotH - eh}" width="${barW}" height="${eh}" rx="2.5" fill="#dc2626" opacity="0.82"><title>${escapeHtml(d.fullDate)} — المصروفات: ${escapeHtml(formatMoney(d.expense || 0))}</title></rect>`;
      if (idx % showEvery === 0 || idx === series.length - 1) {
        bars += `<text x="${cx}" y="${height - 16}" text-anchor="middle" font-size="12" fill="#475569">${escapeHtml(applyDigits(d.label))}</text>`;
      }
    });

    return `
      <div class="chart-container">
        <svg viewBox="0 0 ${width} ${height}" style="width:100%;max-width:100%;height:auto;display:block;direction:ltr;">
          ${grid}
          <line x1="${padL}" y1="${padT + plotH}" x2="${width - padR}" y2="${padT + plotH}" stroke="#94a3b8"/>
          ${bars}
        </svg>
        <div class="chart-legend">
          <span><span class="legend-dot" style="background:#0f766e;"></span>المقبوضات النقدية</span>
          <span><span class="legend-dot" style="background:#dc2626;opacity:0.85;"></span>المصروفات</span>
        </div>
      </div>
    `;
  }

  function renderHorizontalBars(items, colorPalette) {
    if (!items || !items.length) {
      return '<div class="muted text-center" style="padding:20px;">لا توجد بيانات للعرض</div>';
    }
    const colors = colorPalette || ['#0f766e', '#0369a1', '#6d28d9', '#d97706', '#dc2626', '#15803d', '#475569'];
    const maxVal = Math.max(1, ...items.map(i => i.value || 0));
    return items.map((item, idx) => {
      const pct = Math.max(0, Math.min(100, Math.round(((item.value || 0) / maxVal) * 100)));
      const color = colors[idx % colors.length];
      return `
        <div class="hbar-row">
          <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(item.label)}">${escapeHtml(item.label)}</div>
          <div class="hbar-track"><div class="hbar-fill" style="width:${pct}%;background:${color};"></div></div>
          <div class="text-left" style="font-weight:700;font-size:13px;white-space:nowrap;direction:rtl;font-variant-numeric:tabular-nums;">${escapeHtml(item.display || formatNumber(item.value))}</div>
        </div>
      `;
    }).join('');
  }

  function buildWhatsAppUrl(phone, message) {
    let digits = String(phone || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    // Egypt default helper if starts with 01 (11 digits)
    if (digits.length === 11 && digits.startsWith('01')) digits = '2' + digits;
    return `https://wa.me/${digits}?text=${encodeURIComponent(message || '')}`;
  }

  async function copyText(text, successMsg = 'تم النسخ بنجاح') {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      toast(successMsg, 'success');
    } catch (e) {
      toast('تعذر النسخ التلقائي', 'error');
    }
  }

  function buildPrintHeader(title, subtitle = '') {
    const db = ClinicStorage.getData();
    const s = db.settings;
    const nowStr = formatDateLong(ClinicStorage.todayStr());
    return `
      <div class="print-header">
        <div class="print-brand">
          ${s.logoDataUrl ? `<img class="print-logo" src="${s.logoDataUrl}" alt="">` : ''}
          <div>
            <h1 class="print-title">${escapeHtml(s.clinicName || 'عيادة العلاج الطبيعي')}</h1>
            <div class="print-subtitle">
              ${escapeHtml(s.therapistName || '')}
              ${s.phone ? ` • ${escapeHtml(s.phone)}` : ''}
              ${s.address ? ` • ${escapeHtml(s.address)}` : ''}
            </div>
          </div>
        </div>
        <div class="print-doc-meta">
          <div>تاريخ الطباعة: ${escapeHtml(nowStr)}</div>
          ${subtitle ? `<div>${escapeHtml(subtitle)}</div>` : ''}
        </div>
      </div>
      <div class="print-doc-title">${escapeHtml(title)}</div>
    `;
  }

  function printDocument(html) {
    const area = document.getElementById('print-area');
    area.innerHTML = html;
    setTimeout(() => {
      window.print();
    }, 60);
  }

  function printReceipt(paymentId) {
    const db = ClinicStorage.getData();
    const pay = db.payments.find(p => p.id === paymentId);
    if (!pay) return;
    const patient = db.patients.find(p => p.id === pay.patientId);
    const fin = patient ? ClinicCalc.getPatientFinancials(patient.id, db) : null;
    const s = db.settings;
    const isRefund = pay.type === 'refund';
    const linkedPkg = pay.packageId ? db.packages.find(pk => pk.id === pay.packageId) : null;

    const html = `
      <div class="receipt-box">
        ${buildPrintHeader(isRefund ? 'إيصال استرداد نقدي' : 'إيصال قبض نقدي', `رقم الإيصال: ${pay.receiptNo || '—'}`)}
        <div class="receipt-row"><span><strong>رقم الإيصال:</strong></span><span class="mono">${escapeHtml(pay.receiptNo || '—')}</span></div>
        <div class="receipt-row"><span><strong>التاريخ:</strong></span><span>${escapeHtml(formatDate(pay.date))}</span></div>
        <div class="receipt-row"><span><strong>اسم المريض:</strong></span><span>${escapeHtml(patient ? patient.fullName : '—')} (${escapeHtml(patient ? patient.fileNo : '')})</span></div>
        <div class="receipt-row"><span><strong>نوع العملية:</strong></span><span>${isRefund ? 'استرداد نقدي للمريض' : 'دفعة نقدية (كاش)'}</span></div>
        ${linkedPkg ? `<div class="receipt-row"><span><strong>الباقة المرتبطة:</strong></span><span>${escapeHtml(linkedPkg.name)}</span></div>` : ''}
        ${pay.notes ? `<div class="receipt-row"><span><strong>البيان / ملاحظات:</strong></span><span>${escapeHtml(pay.notes)}</span></div>` : ''}
        <div class="receipt-amount-box">
          <span>${isRefund ? 'المبلغ المسترد:' : 'المبلغ المستلم:'}</span>
          <span>${escapeHtml(formatMoney(pay.amount))}</span>
        </div>
        ${fin ? `
          <div class="receipt-row"><span><strong>إجمالي حساب المريض:</strong></span><span>${escapeHtml(formatMoney(fin.totalCharges))}</span></div>
          <div class="receipt-row"><span><strong>إجمالي المدفوع:</strong></span><span>${escapeHtml(formatMoney(fin.netPaid))}</span></div>
          <div class="receipt-row"><span><strong>${fin.balance > 0 ? 'المتبقي على المريض:' : fin.balance < 0 ? 'رصيد مقدم للمريض:' : 'الحساب:'}</strong></span><span><strong>${fin.balance === 0 ? 'خالص بالكامل' : escapeHtml(formatMoney(Math.abs(fin.balance)))}</strong></span></div>
        ` : ''}
        <div class="print-signatures">
          <div class="print-sig-line">توقيع المستلم</div>
          <div class="print-sig-line">${escapeHtml(s.therapistName || 'توقيع الأخصائية')}</div>
        </div>
        <div class="print-footer">${escapeHtml(s.receiptFooter || '')}</div>
      </div>
    `;
    printDocument(html);
  }

  return {
    icon,
    hydrateIcons,
    escapeHtml,
    applyDigits,
    formatNumber,
    formatMoney,
    formatDate,
    formatDateLong,
    formatDayShort,
    formatTime,
    formatTimeFromIso,
    statusBadge,
    toast,
    openModal,
    closeModal,
    confirmDialog,
    emptyState,
    renderBarChart,
    renderHorizontalBars,
    buildWhatsAppUrl,
    copyText,
    buildPrintHeader,
    printDocument,
    printReceipt
  };
})();
