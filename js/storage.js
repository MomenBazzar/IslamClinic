/* =====================================================================
   Disk Storage Client (communicates with local PowerShell server.ps1)
   Never relies on browser storage for clinic data safety.
   ===================================================================== */

window.ClinicStorage = (function () {
  const API_BASE = '';
  let state = null;
  let serverInfo = null;
  let saveInFlight = false;
  let savePending = false;
  let lastSavedAt = null;
  let saveListeners = [];
  let onStatusChange = null;
  let currentStatus = 'saved'; // 'saved' | 'saving' | 'error'

  function uuid(prefix) {
    return (prefix ? prefix + '_' : '') +
      Date.now().toString(36) + '_' +
      Math.random().toString(36).slice(2, 8);
  }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createDefaultData() {
    const now = new Date().toISOString();
    return {
      schemaVersion: 1,
      meta: {
        createdAt: now,
        updatedAt: now,
        isEmpty: false,
        lastManualExportAt: null
      },
      counters: {
        patient: 0,
        receipt: 0
      },
      settings: {
        clinicName: 'عيادة العلاج الطبيعي',
        therapistName: '',
        phone: '',
        address: '',
        logoDataUrl: '',
        receiptFooter: 'مع تمنياتنا لكم بدوام الصحة والشفاء العاجل',
        currency: 'ج.م',
        digitStyle: 'western',
        workStart: '09:00',
        workEnd: '20:00',
        defaultSlotMinutes: 45,
        pinCode: ''
      },
      services: [
        { id: 'srv_eval', name: 'تقييم وكشف أولي', duration: 60, price: 350, active: true },
        { id: 'srv_pt', name: 'جلسة علاج طبيعي', duration: 45, price: 250, active: true },
        { id: 'srv_manual', name: 'علاج يدوي وتحرير عضلي', duration: 45, price: 300, active: true },
        { id: 'srv_rehab', name: 'تمارين تأهيلية وإصابات ملاعب', duration: 60, price: 300, active: true },
        { id: 'srv_dryneedle', name: 'إبر جافة / حجامة علاجية', duration: 40, price: 320, active: true },
        { id: 'srv_home', name: 'جلسة علاج طبيعي منزلية', duration: 60, price: 500, active: true }
      ],
      packageTemplates: [
        { id: 'tpl_6', name: 'باقة 6 جلسات علاج طبيعي', totalSessions: 6, price: 1350, validityDays: 45, serviceId: 'srv_pt' },
        { id: 'tpl_10', name: 'باقة 10 جلسات علاج طبيعي', totalSessions: 10, price: 2150, validityDays: 60, serviceId: 'srv_pt' },
        { id: 'tpl_12', name: 'باقة 12 جلسة تأهيل شامل', totalSessions: 12, price: 2500, validityDays: 90, serviceId: 'srv_rehab' }
      ],
      expenseCategories: [
        { id: 'exp_rent', name: 'إيجار العيادة' },
        { id: 'exp_supplies', name: 'مستلزمات ومواد استهلاكية' },
        { id: 'exp_utils', name: 'كهرباء ومياه وإنترنت' },
        { id: 'exp_maint', name: 'صيانة أجهزة ومعدات' },
        { id: 'exp_marketing', name: 'دعاية وإعلان' },
        { id: 'exp_other', name: 'مصروفات أخرى' }
      ],
      modalities: [
        'علاج يدوي',
        'تمارين علاجية',
        'موجات فوق صوتية',
        'تنبيه كهربائي TENS',
        'كمادات دافئة / باردة',
        'إبر جافة',
        'شد فقرات',
        'تأهيل توازن'
      ],
      patients: [],
      appointments: [],
      sessions: [],
      packages: [],
      payments: [],
      expenses: []
    };
  }

  function normalizeData(raw) {
    const def = createDefaultData();
    if (!raw || typeof raw !== 'object' || raw.meta?.isEmpty) {
      return def;
    }
    const merged = Object.assign({}, def, raw);
    merged.meta = Object.assign({}, def.meta, raw.meta || {});
    merged.counters = Object.assign({}, def.counters, raw.counters || {});
    merged.settings = Object.assign({}, def.settings, raw.settings || {});
    merged.services = Array.isArray(raw.services) && raw.services.length ? raw.services : def.services;
    merged.packageTemplates = Array.isArray(raw.packageTemplates) ? raw.packageTemplates : def.packageTemplates;
    merged.expenseCategories = Array.isArray(raw.expenseCategories) && raw.expenseCategories.length ? raw.expenseCategories : def.expenseCategories;
    merged.modalities = Array.isArray(raw.modalities) && raw.modalities.length ? raw.modalities : def.modalities;
    merged.patients = Array.isArray(raw.patients) ? raw.patients : [];
    merged.appointments = Array.isArray(raw.appointments) ? raw.appointments : [];
    merged.sessions = Array.isArray(raw.sessions) ? raw.sessions : [];
    merged.packages = Array.isArray(raw.packages) ? raw.packages : [];
    merged.payments = Array.isArray(raw.payments) ? raw.payments : [];
    merged.expenses = Array.isArray(raw.expenses) ? raw.expenses : [];
    return merged;
  }

  function setStatus(status, info) {
    currentStatus = status;
    if (onStatusChange) onStatusChange(status, info);
  }

  function subscribe(fn) {
    saveListeners.push(fn);
  }

  function notifyListeners() {
    saveListeners.forEach(fn => {
      try { fn(state); } catch (e) {}
    });
  }

  async function checkHealth() {
    if (window.location.protocol === 'file:') {
      return { ok: false, reason: 'FILE_PROTOCOL' };
    }
    try {
      const res = await fetch(`${API_BASE}/api/health`, { cache: 'no-store' });
      if (!res.ok) return { ok: false, reason: 'HTTP_' + res.status };
      const data = await res.json();
      if (data && data.ok) {
        serverInfo = data;
        return data;
      }
      return { ok: false, reason: 'INVALID_HEALTH' };
    } catch (e) {
      return { ok: false, reason: 'UNREACHABLE' };
    }
  }

  async function load() {
    const res = await fetch(`${API_BASE}/api/data`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error('تعذر قراءة ملف البيانات من الجهاز');
    }
    const raw = await res.json();
    const isFresh = !raw || raw.meta?.isEmpty;
    state = normalizeData(raw);
    lastSavedAt = serverInfo?.lastModified || state.meta?.updatedAt || new Date().toISOString();
    if (isFresh) {
      await persistNow();
    }
    setStatus('saved', { savedAt: lastSavedAt });
    return state;
  }

  function getData() {
    return state;
  }

  function getServerInfo() {
    return serverInfo;
  }

  function getLastSavedAt() {
    return lastSavedAt;
  }

  function getStatus() {
    return currentStatus;
  }

  async function persistNow() {
    if (!state) return;
    if (saveInFlight) {
      savePending = true;
      return;
    }
    saveInFlight = true;
    savePending = false;
    setStatus('saving');
    try {
      state.meta.updatedAt = new Date().toISOString();
      const body = JSON.stringify(state);
      const res = await fetch(`${API_BASE}/api/data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body
      });
      if (!res.ok) {
        throw new Error('HTTP ' + res.status);
      }
      const result = await res.json();
      if (!result || !result.ok) {
        throw new Error(result?.error || 'SAVE_FAILED');
      }
      lastSavedAt = result.savedAt || new Date().toISOString();
      if (serverInfo) {
        serverInfo.lastModified = lastSavedAt;
        serverInfo.fileSize = result.fileSize;
      }
      setStatus('saved', { savedAt: lastSavedAt });
    } catch (err) {
      setStatus('error', { error: err.message || 'خطأ في الحفظ على الجهاز' });
      if (window.UI && window.UI.toast) {
        window.UI.toast('تحذير: تعذر حفظ التغييرات على الجهاز! تأكدي أن البرنامج يعمل عبر StartClinic.bat', 'error');
      }
    } finally {
      saveInFlight = false;
      if (savePending) {
        await persistNow();
      }
    }
  }

  function save() {
    notifyListeners();
    return persistNow();
  }

  async function flush() {
    let safety = 0;
    while ((saveInFlight || savePending) && safety < 40) {
      await new Promise(r => setTimeout(r, 80));
      safety++;
    }
    if (currentStatus === 'error') {
      await persistNow();
    }
  }

  function nextPatientFileNo() {
    state.counters.patient = (Number(state.counters.patient) || 0) + 1;
    // Ensure uniqueness even if older records exist
    let candidate = 'PT-' + String(state.counters.patient).padStart(4, '0');
    const existing = new Set(state.patients.map(p => p.fileNo));
    while (existing.has(candidate)) {
      state.counters.patient++;
      candidate = 'PT-' + String(state.counters.patient).padStart(4, '0');
    }
    return candidate;
  }

  function nextReceiptNo() {
    state.counters.receipt = (Number(state.counters.receipt) || 0) + 1;
    let candidate = 'INV-' + String(state.counters.receipt).padStart(4, '0');
    const existing = new Set(state.payments.map(p => p.receiptNo));
    while (existing.has(candidate)) {
      state.counters.receipt++;
      candidate = 'INV-' + String(state.counters.receipt).padStart(4, '0');
    }
    return candidate;
  }

  async function listBackups() {
    const res = await fetch(`${API_BASE}/api/backups`, { cache: 'no-store' });
    if (!res.ok) throw new Error('تعذر جلب قائمة النسخ الاحتياطية');
    return await res.json();
  }

  async function backupNow() {
    await flush();
    const res = await fetch(`${API_BASE}/api/backup-now`, { method: 'POST' });
    if (!res.ok) throw new Error('تعذر إنشاء النسخة الاحتياطية');
    return await res.json();
  }

  async function restoreBackupByName(backupName) {
    const res = await fetch(`${API_BASE}/api/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ backupName })
    });
    const out = await res.json();
    if (!res.ok || !out.ok) {
      throw new Error(out?.error || 'فشل استعادة النسخة الاحتياطية');
    }
    await load();
    notifyListeners();
    return out;
  }

  async function restoreFromJsonString(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.patients)) {
      throw new Error('ملف النسخة الاحتياطية غير صالح');
    }
    const res = await fetch(`${API_BASE}/api/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(parsed)
    });
    const out = await res.json();
    if (!res.ok || !out.ok) {
      throw new Error(out?.error || 'فشل استعادة الملف');
    }
    await load();
    notifyListeners();
    return out;
  }

  async function openDataFolder() {
    const res = await fetch(`${API_BASE}/api/open-data-folder`, { method: 'POST' });
    if (!res.ok) throw new Error('تعذر فتح مجلد البيانات');
    return await res.json();
  }

  async function shutdownServer() {
    await flush();
    try {
      await fetch(`${API_BASE}/api/shutdown`, { method: 'POST' });
    } catch (e) {}
  }

  async function exportJsonDownload() {
    state.meta.lastManualExportAt = new Date().toISOString();
    await persistNow();
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = todayStr();
    a.href = url;
    a.download = `clinic-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function csvCell(val) {
    const s = val == null ? '' : String(val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function exportCsv(filename, headers, rows) {
    const lines = [
      headers.map(csvCell).join(','),
      ...rows.map(r => r.map(csvCell).join(','))
    ];
    // UTF-8 BOM ensures Microsoft Excel opens Arabic properly
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.csv') ? filename : filename + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function shiftDate(baseIso, deltaDays) {
    const d = new Date(baseIso + 'T12:00:00');
    d.setDate(d.getDate() + deltaDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async function loadDemoData() {
    if (state.patients.some(p => p.isDemo)) {
      return { alreadyLoaded: true };
    }
    const t = todayStr();
    const patients = [
      { id: 'demo_p1', fileNo: nextPatientFileNo(), fullName: 'سارة أحمد محمود', phone: '01012345678', age: 34, gender: 'أنثى', address: 'مدينة نصر', emergencyContact: 'أحمد محمود - 01099887766', medicalHistory: 'لا يوجد', allergies: 'لا يوجد', diagnosis: 'آلام أسفل الظهر مزمنة', referringDoctor: 'د. كريم حسن', referralSource: 'طبيب محوّل', status: 'active', notes: 'تستجيب جيداً للتمارين العلاجية', createdAt: shiftDate(t, -28), isDemo: true },
      { id: 'demo_p2', fileNo: nextPatientFileNo(), fullName: 'محمد علي إبراهيم', phone: '01123456789', age: 45, gender: 'ذكر', address: 'مصر الجديدة', emergencyContact: 'منى علي - 01122334455', medicalHistory: 'ارتفاع ضغط الدم', allergies: 'لا يوجد', diagnosis: 'التهاب أوتار الكتف الأيمن', referringDoctor: 'د. هاني سمير', referralSource: 'توصية مريض سابق', status: 'active', notes: '', createdAt: shiftDate(t, -22), isDemo: true },
      { id: 'demo_p3', fileNo: nextPatientFileNo(), fullName: 'منى خالد السيد', phone: '01234567890', age: 58, gender: 'أنثى', address: 'التجمع الخامس', emergencyContact: 'خالد - 01200112233', medicalHistory: 'خشونة ركبة ثنائية - سكري', allergies: 'لا يوجد', diagnosis: 'تأهيل خشونة الركبة اليمنى', referringDoctor: 'د. طارق عيسى', referralSource: 'فيسبوك / سوشيال ميديا', status: 'active', notes: 'تحتاج متابعة كمادات دافئة', createdAt: shiftDate(t, -40), isDemo: true },
      { id: 'demo_p4', fileNo: nextPatientFileNo(), fullName: 'عمر حسن فتحي', phone: '01555667788', age: 27, gender: 'ذكر', address: 'المعادي', emergencyContact: '', medicalHistory: 'لا يوجد', allergies: 'لا يوجد', diagnosis: 'تمزق جزئي في أربطة الكاحل', referringDoctor: '', referralSource: 'بحث جوجل', status: 'active', notes: 'لاعب كرة قدم هاوٍ', createdAt: shiftDate(t, -14), isDemo: true },
      { id: 'demo_p5', fileNo: nextPatientFileNo(), fullName: 'نادية يوسف كامل', phone: '01087654321', age: 62, gender: 'أنثى', address: 'المهندسين', emergencyContact: 'وليد - 01044332211', medicalHistory: 'هشاشة عظام', allergies: 'حساسية من لصقات الجلد القوية', diagnosis: 'تيبس الكتف والرقبة', referringDoctor: 'د. منى عبد الله', referralSource: 'طبيب محوّل', status: 'active', notes: 'الحذر من الشد القوي', createdAt: shiftDate(t, -18), isDemo: true },
      { id: 'demo_p6', fileNo: nextPatientFileNo(), fullName: 'يوسف مصطفى عادل', phone: '01199881122', age: 31, gender: 'ذكر', address: 'الدقي', emergencyContact: '', medicalHistory: 'لا يوجد', allergies: 'لا يوجد', diagnosis: 'انزلاق غضروفي عنقي بسيط', referringDoctor: '', referralSource: 'توصية مريض سابق', status: 'completed', notes: 'أنهى الخطة العلاجية بنجاح', createdAt: shiftDate(t, -50), isDemo: true }
    ];

    const packages = [
      { id: 'demo_pkg1', patientId: 'demo_p1', name: 'باقة 6 جلسات علاج طبيعي', totalSessions: 6, grossPrice: 1350, discount: 0, netPrice: 1350, startDate: shiftDate(t, -25), expiryDate: shiftDate(t, 20), status: 'active', notes: 'مدفوعة بالكامل', isDemo: true },
      { id: 'demo_pkg2', patientId: 'demo_p3', name: 'باقة 10 جلسات علاج طبيعي', totalSessions: 10, grossPrice: 2150, discount: 150, netPrice: 2000, startDate: shiftDate(t, -35), expiryDate: shiftDate(t, 25), status: 'active', notes: 'خصم كبار السن', isDemo: true }
    ];

    const appointments = [
      { id: 'demo_a1', patientId: 'demo_p1', serviceId: 'srv_pt', date: t, time: '10:00', duration: 45, status: 'scheduled', notes: 'جلسة المتابعة الخامسة', isDemo: true },
      { id: 'demo_a2', patientId: 'demo_p2', serviceId: 'srv_manual', date: t, time: '11:30', duration: 45, status: 'arrived', notes: 'تركيز على مفصل الكتف', isDemo: true },
      { id: 'demo_a3', patientId: 'demo_p3', serviceId: 'srv_pt', date: t, time: '13:00', duration: 45, status: 'completed', notes: 'ضمن الباقة', isDemo: true },
      { id: 'demo_a4', patientId: 'demo_p4', serviceId: 'srv_rehab', date: t, time: '16:00', duration: 60, status: 'scheduled', notes: 'تمارين توازن الكاحل', isDemo: true },
      { id: 'demo_a5', patientId: 'demo_p5', serviceId: 'srv_pt', date: shiftDate(t, 1), time: '10:30', duration: 45, status: 'scheduled', notes: '', isDemo: true },
      { id: 'demo_a6', patientId: 'demo_p1', serviceId: 'srv_pt', date: shiftDate(t, 2), time: '12:00', duration: 45, status: 'scheduled', notes: '', isDemo: true },
      { id: 'demo_a7', patientId: 'demo_p4', serviceId: 'srv_rehab', date: shiftDate(t, -3), time: '15:00', duration: 60, status: 'no_show', notes: 'اعتذر لاحقاً', isDemo: true }
    ];

    const sessions = [
      { id: 'demo_s1', patientId: 'demo_p1', serviceId: 'srv_pt', packageId: 'demo_pkg1', date: shiftDate(t, -24), time: '10:00', duration: 45, bodyArea: 'أسفل الظهر', modalities: ['علاج يدوي', 'كمادات دافئة / باردة'], painBefore: 8, painAfter: 6, price: 0, discount: 0, netFee: 0, notes: 'تحسن بسيط في مدى الحركة', homeExercises: 'إطالة خفيفة 10 دقائق يومياً', isDemo: true },
      { id: 'demo_s2', patientId: 'demo_p1', serviceId: 'srv_pt', packageId: 'demo_pkg1', date: shiftDate(t, -20), time: '10:00', duration: 45, bodyArea: 'أسفل الظهر', modalities: ['علاج يدوي', 'تمارين علاجية'], painBefore: 7, painAfter: 4, price: 0, discount: 0, netFee: 0, notes: 'تقدم ملحوظ', homeExercises: 'تمارين تقوية عضلات الجذع', isDemo: true },
      { id: 'demo_s3', patientId: 'demo_p1', serviceId: 'srv_pt', packageId: 'demo_pkg1', date: shiftDate(t, -12), time: '10:00', duration: 45, bodyArea: 'أسفل الظهر', modalities: ['تمارين علاجية', 'تنبيه كهربائي TENS'], painBefore: 5, painAfter: 3, price: 0, discount: 0, netFee: 0, notes: 'ألم خفيف بعد الجلوس الطويل', homeExercises: '', isDemo: true },
      { id: 'demo_s4', patientId: 'demo_p1', serviceId: 'srv_pt', packageId: 'demo_pkg1', date: shiftDate(t, -5), time: '10:00', duration: 45, bodyArea: 'أسفل الظهر', modalities: ['تمارين علاجية'], painBefore: 4, painAfter: 2, price: 0, discount: 0, netFee: 0, notes: 'استجابة ممتازة', homeExercises: '', isDemo: true },
      { id: 'demo_s5', patientId: 'demo_p3', serviceId: 'srv_pt', packageId: 'demo_pkg2', date: shiftDate(t, -30), time: '13:00', duration: 45, bodyArea: 'الركبة اليمنى', modalities: ['موجات فوق صوتية', 'تمارين علاجية'], painBefore: 8, painAfter: 5, price: 0, discount: 0, netFee: 0, notes: 'تقوية العضلة الرباعية', homeExercises: '', isDemo: true },
      { id: 'demo_s6', patientId: 'demo_p3', serviceId: 'srv_pt', packageId: 'demo_pkg2', date: shiftDate(t, -22), time: '13:00', duration: 45, bodyArea: 'الركبة اليمنى', modalities: ['موجات فوق صوتية', 'كمادات دافئة / باردة'], painBefore: 6, painAfter: 4, price: 0, discount: 0, netFee: 0, notes: 'تخفيف التيبس', homeExercises: '', isDemo: true },
      { id: 'demo_s7', patientId: 'demo_p3', serviceId: 'srv_pt', packageId: 'demo_pkg2', date: shiftDate(t, -10), time: '13:00', duration: 45, bodyArea: 'الركبة اليمنى', modalities: ['تمارين علاجية'], painBefore: 5, painAfter: 3, price: 0, discount: 0, netFee: 0, notes: '', homeExercises: '', isDemo: true },
      { id: 'demo_s8', patientId: 'demo_p3', serviceId: 'srv_pt', packageId: 'demo_pkg2', date: t, time: '13:00', duration: 45, bodyArea: 'الركبة اليمنى', modalities: ['تمارين علاجية', 'تنبيه كهربائي TENS'], painBefore: 4, painAfter: 2, price: 0, discount: 0, netFee: 0, notes: 'تمشي براحة أكبر', homeExercises: 'مشي 15 دقيقة يومياً', isDemo: true },
      { id: 'demo_s9', patientId: 'demo_p2', serviceId: 'srv_eval', packageId: null, date: shiftDate(t, -21), time: '11:30', duration: 60, bodyArea: 'الكتف الأيمن', modalities: ['علاج يدوي'], painBefore: 8, painAfter: 6, price: 350, discount: 0, netFee: 350, notes: 'تقييم أولي', homeExercises: '', isDemo: true },
      { id: 'demo_s10', patientId: 'demo_p2', serviceId: 'srv_manual', packageId: null, date: shiftDate(t, -14), time: '11:30', duration: 45, bodyArea: 'الكتف الأيمن', modalities: ['علاج يدوي', 'موجات فوق صوتية'], painBefore: 7, painAfter: 4, price: 300, discount: 0, netFee: 300, notes: '', homeExercises: '', isDemo: true },
      { id: 'demo_s11', patientId: 'demo_p4', serviceId: 'srv_rehab', packageId: null, date: shiftDate(t, -13), time: '16:00', duration: 60, bodyArea: 'الكاحل الأيسر', modalities: ['تأهيل توازن', 'تمارين علاجية'], painBefore: 6, painAfter: 3, price: 300, discount: 50, netFee: 250, notes: 'خصم طلبة', homeExercises: '', isDemo: true },
      { id: 'demo_s12', patientId: 'demo_p5', serviceId: 'srv_pt', packageId: null, date: shiftDate(t, -16), time: '10:30', duration: 45, bodyArea: 'الرقبة والكتف', modalities: ['كمادات دافئة / باردة', 'علاج يدوي'], painBefore: 7, painAfter: 5, price: 250, discount: 0, netFee: 250, notes: '', homeExercises: '', isDemo: true },
      { id: 'demo_s13', patientId: 'demo_p6', serviceId: 'srv_dryneedle', packageId: null, date: shiftDate(t, -38), time: '14:00', duration: 40, bodyArea: 'الرقبة', modalities: ['إبر جافة'], painBefore: 8, painAfter: 2, price: 320, discount: 0, netFee: 320, notes: 'تحسن كبير', homeExercises: '', isDemo: true }
    ];

    const payments = [
      { id: 'demo_pay1', receiptNo: nextReceiptNo(), patientId: 'demo_p1', type: 'payment', amount: 1350, date: shiftDate(t, -25), packageId: 'demo_pkg1', sessionId: null, notes: 'سداد باقة 6 جلسات', isDemo: true },
      { id: 'demo_pay2', receiptNo: nextReceiptNo(), patientId: 'demo_p3', type: 'payment', amount: 1500, date: shiftDate(t, -35), packageId: 'demo_pkg2', sessionId: null, notes: 'دفعة أولى من الباقة', isDemo: true },
      { id: 'demo_pay3', receiptNo: nextReceiptNo(), patientId: 'demo_p2', type: 'payment', amount: 350, date: shiftDate(t, -21), packageId: null, sessionId: 'demo_s9', notes: 'سداد التقييم الأولي', isDemo: true },
      { id: 'demo_pay4', receiptNo: nextReceiptNo(), patientId: 'demo_p4', type: 'payment', amount: 250, date: shiftDate(t, -13), packageId: null, sessionId: 'demo_s11', notes: 'سداد الجلسة', isDemo: true },
      { id: 'demo_pay5', receiptNo: nextReceiptNo(), patientId: 'demo_p6', type: 'payment', amount: 320, date: shiftDate(t, -38), packageId: null, sessionId: 'demo_s13', notes: 'سداد الجلسة', isDemo: true },
      { id: 'demo_pay6', receiptNo: nextReceiptNo(), patientId: 'demo_p5', type: 'payment', amount: 100, date: t, packageId: null, sessionId: 'demo_s12', notes: 'دفعة جزئية اليوم', isDemo: true }
    ];

    const expenses = [
      { id: 'demo_e1', categoryId: 'exp_rent', amount: 3500, date: shiftDate(t, -20), notes: 'إيجار العيادة الشهري', isDemo: true },
      { id: 'demo_e2', categoryId: 'exp_supplies', amount: 650, date: shiftDate(t, -15), notes: 'مناشف طبية وجل موجات فوق صوتية', isDemo: true },
      { id: 'demo_e3', categoryId: 'exp_utils', amount: 480, date: shiftDate(t, -7), notes: 'فاتورة الكهرباء والإنترنت', isDemo: true },
      { id: 'demo_e4', categoryId: 'exp_supplies', amount: 220, date: t, notes: 'أشرطة كينيسيو تيب', isDemo: true }
    ];

    state.patients.push(...patients);
    state.packages.push(...packages);
    state.appointments.push(...appointments);
    state.sessions.push(...sessions);
    state.payments.push(...payments);
    state.expenses.push(...expenses);
    state.meta.isDemoLoaded = true;
    await save();
    return { loaded: true };
  }

  async function removeDemoData() {
    state.patients = state.patients.filter(x => !x.isDemo);
    state.packages = state.packages.filter(x => !x.isDemo);
    state.appointments = state.appointments.filter(x => !x.isDemo);
    state.sessions = state.sessions.filter(x => !x.isDemo);
    state.payments = state.payments.filter(x => !x.isDemo);
    state.expenses = state.expenses.filter(x => !x.isDemo);
    state.meta.isDemoLoaded = false;
    await save();
  }

  async function resetAllData() {
    const keptSettings = state.settings;
    state = createDefaultData();
    state.settings = Object.assign({}, state.settings, keptSettings);
    await save();
  }

  return {
    uuid,
    todayStr,
    checkHealth,
    load,
    getData,
    getServerInfo,
    getLastSavedAt,
    getStatus,
    save,
    flush,
    subscribe,
    setStatusCallback(fn) { onStatusChange = fn; },
    nextPatientFileNo,
    nextReceiptNo,
    listBackups,
    backupNow,
    restoreBackupByName,
    restoreFromJsonString,
    openDataFolder,
    shutdownServer,
    exportJsonDownload,
    exportCsv,
    loadDemoData,
    removeDemoData,
    resetAllData
  };
})();
