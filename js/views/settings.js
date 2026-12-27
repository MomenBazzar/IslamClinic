/* =====================================================================
   Settings View — Clinic Profile, Catalogs, Disk Backups & Privacy Lock
   ===================================================================== */

window.Views = window.Views || {};

Views.settings = (function () {
  let activeTab = 'clinic';

  function setTab(tab) {
    activeTab = tab;
  }

  function render(container) {
    const db = ClinicStorage.getData();
    container.innerHTML = `
      <div class="tabs">
        <button class="tab-btn ${activeTab === 'clinic' ? 'active' : ''}" data-stab="clinic">بيانات العيادة</button>
        <button class="tab-btn ${activeTab === 'services' ? 'active' : ''}" data-stab="services">الخدمات والباقات</button>
        <button class="tab-btn ${activeTab === 'categories' ? 'active' : ''}" data-stab="categories">تصنيفات المصروفات والتقنيات</button>
        <button class="tab-btn ${activeTab === 'backups' ? 'active' : ''}" data-stab="backups">حفظ البيانات والنسخ الاحتياطي</button>
      </div>
      <div id="set-body"></div>
    `;
    container.querySelectorAll('[data-stab]').forEach(b => b.addEventListener('click', () => { activeTab = b.dataset.stab; render(container); }));
    const body = document.getElementById('set-body');
    if (activeTab === 'clinic') renderClinic(body, db);
    else if (activeTab === 'services') renderServices(body, db);
    else if (activeTab === 'categories') renderCategories(body, db);
    else renderBackups(body, db);
  }

  function renderClinic(body, db) {
    const s = db.settings;
    body.innerHTML = `
      <div class="card">
        <div class="card-header"><h3 class="card-title">إعدادات العيادة والطباعة</h3></div>
        <div class="card-body">
          <form id="clinic-set-form" class="form-grid">
            <div class="form-group">
              <label class="form-label">اسم العيادة</label>
              <input name="clinicName" class="form-control" value="${UI.escapeHtml(s.clinicName || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">اسم الأخصائية (يظهر على الإيصالات والتقارير)</label>
              <input name="therapistName" class="form-control" value="${UI.escapeHtml(s.therapistName || '')}" placeholder="مثال: د. ريم محمد">
            </div>
            <div class="form-group">
              <label class="form-label">رقم هاتف العيادة</label>
              <input name="phone" class="form-control mono" value="${UI.escapeHtml(s.phone || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">العنوان</label>
              <input name="address" class="form-control" value="${UI.escapeHtml(s.address || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">العملة</label>
              <input name="currency" class="form-control" value="${UI.escapeHtml(s.currency || 'ج.م')}" placeholder="ج.م / ر.س / د.إ / د.أ">
            </div>
            <div class="form-group">
              <label class="form-label">شكل الأرقام</label>
              <select name="digitStyle" class="form-control">
                <option value="western" ${s.digitStyle !== 'arabic' ? 'selected' : ''}>123 (أوضح في الحسابات وExcel)</option>
                <option value="arabic" ${s.digitStyle === 'arabic' ? 'selected' : ''}>١٢٣ (أرقام عربية هندية)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">مدة الموعد الافتراضية (دقيقة)</label>
              <select name="defaultSlotMinutes" class="form-control">
                ${[30, 40, 45, 60].map(m => `<option value="${m}" ${Number(s.defaultSlotMinutes) === m ? 'selected' : ''}>${UI.formatNumber(m)} دقيقة</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">قفل الشاشة برقم سري (اختياري)</label>
              <input name="pinCode" type="password" inputmode="numeric" maxlength="8" class="form-control" value="${UI.escapeHtml(s.pinCode || '')}" placeholder="اتركيه فارغاً لإلغاء القفل">
              <div class="form-hint">قفل محلي بسيط لحماية الخصوصية عند الابتعاد عن الجهاز.</div>
            </div>
            <div class="form-group full">
              <label class="form-label">رسالة أسفل الإيصال</label>
              <input name="receiptFooter" class="form-control" value="${UI.escapeHtml(s.receiptFooter || '')}">
            </div>
            <div class="form-group full">
              <label class="form-label">شعار العيادة (اختياري — يُحفظ محلياً مع البيانات)</label>
              <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
                ${s.logoDataUrl ? `<img src="${s.logoDataUrl}" alt="" style="width:58px;height:58px;object-fit:cover;border-radius:10px;border:1px solid var(--border);">` : ''}
                <input id="logo-file" type="file" accept="image/*" class="form-control" style="max-width:300px;">
                ${s.logoDataUrl ? `<button type="button" id="logo-clear" class="btn btn-sm btn-danger-soft">إزالة الشعار</button>` : ''}
              </div>
            </div>
          </form>
          <div style="margin-top:18px;">
            <button id="clinic-set-save" class="btn btn-primary">${UI.icon('check')}<span>حفظ الإعدادات</span></button>
          </div>
        </div>
      </div>
    `;

    const logoInput = document.getElementById('logo-file');
    logoInput.addEventListener('change', () => {
      const f = logoInput.files[0];
      if (!f) return;
      if (f.size > 400 * 1024) {
        UI.toast('يفضّل اختيار صورة صغيرة أقل من 400 كيلوبايت', 'warning');
      }
      const reader = new FileReader();
      reader.onload = async () => {
        db.settings.logoDataUrl = reader.result;
        await ClinicStorage.save();
        UI.toast('تم حفظ شعار العيادة');
        App.updateBrand();
        renderClinic(body, db);
      };
      reader.readAsDataURL(f);
    });

    const clearLogo = document.getElementById('logo-clear');
    if (clearLogo) {
      clearLogo.addEventListener('click', async () => {
        db.settings.logoDataUrl = '';
        await ClinicStorage.save();
        App.updateBrand();
        renderClinic(body, db);
      });
    }

    document.getElementById('clinic-set-save').addEventListener('click', async () => {
      const fd = new FormData(document.getElementById('clinic-set-form'));
      s.clinicName = (fd.get('clinicName') || '').trim() || 'عيادة العلاج الطبيعي';
      s.therapistName = (fd.get('therapistName') || '').trim();
      s.phone = (fd.get('phone') || '').trim();
      s.address = (fd.get('address') || '').trim();
      s.currency = (fd.get('currency') || '').trim() || 'ج.م';
      s.digitStyle = fd.get('digitStyle') || 'western';
      s.defaultSlotMinutes = Number(fd.get('defaultSlotMinutes')) || 45;
      s.pinCode = (fd.get('pinCode') || '').trim();
      s.receiptFooter = (fd.get('receiptFooter') || '').trim();
      await ClinicStorage.save();
      App.updateBrand();
      UI.toast('تم حفظ إعدادات العيادة بنجاح');
      App.refresh();
    });
  }

  function renderServices(body, db) {
    body.innerHTML = `
      <div class="stack-lg">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">قائمة الخدمات والأسعار</h3>
            <button id="add-srv-btn" class="btn btn-sm btn-primary">${UI.icon('plus')}<span>إضافة خدمة</span></button>
          </div>
          <div class="card-body flush">
            <table class="data-table">
              <thead><tr><th>اسم الخدمة</th><th>المدة</th><th>السعر الافتراضي</th><th>إجراءات</th></tr></thead>
              <tbody>
                ${db.services.map(s => `
                  <tr>
                    <td><strong>${UI.escapeHtml(s.name)}</strong></td>
                    <td>${UI.formatNumber(s.duration || 45)} دقيقة</td>
                    <td class="fw-bold text-primary">${UI.formatMoney(s.price)}</td>
                    <td>
                      <div class="row-actions">
                        <button class="icon-btn" data-edit-srv="${UI.escapeHtml(s.id)}">${UI.icon('edit')}</button>
                        <button class="icon-btn danger" data-del-srv="${UI.escapeHtml(s.id)}">${UI.icon('trash')}</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">قوالب باقات الجلسات</h3>
            <button id="add-tpl-btn" class="btn btn-sm btn-primary">${UI.icon('plus')}<span>إضافة قالب باقة</span></button>
          </div>
          <div class="card-body flush">
            <table class="data-table">
              <thead><tr><th>اسم الباقة</th><th>عدد الجلسات</th><th>سعر الباقة</th><th>الصلاحية</th><th>إجراءات</th></tr></thead>
              <tbody>
                ${db.packageTemplates.map(t => `
                  <tr>
                    <td><strong>${UI.escapeHtml(t.name)}</strong></td>
                    <td>${UI.formatNumber(t.totalSessions)} جلسات</td>
                    <td class="fw-bold text-primary">${UI.formatMoney(t.price)}</td>
                    <td>${t.validityDays ? UI.formatNumber(t.validityDays) + ' يوم' : 'مفتوحة'}</td>
                    <td>
                      <div class="row-actions">
                        <button class="icon-btn" data-edit-tpl="${UI.escapeHtml(t.id)}">${UI.icon('edit')}</button>
                        <button class="icon-btn danger" data-del-tpl="${UI.escapeHtml(t.id)}">${UI.icon('trash')}</button>
                      </div>
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="text-center muted">لا توجد قوالب باقات</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('add-srv-btn').addEventListener('click', () => openServiceModal());
    body.querySelectorAll('[data-edit-srv]').forEach(b => b.addEventListener('click', () => openServiceModal(db.services.find(x => x.id === b.dataset.editSrv))));
    body.querySelectorAll('[data-del-srv]').forEach(b => b.addEventListener('click', async () => {
      if (db.services.length <= 1) { UI.toast('يجب الإبقاء على خدمة واحدة على الأقل', 'warning'); return; }
      db.services = db.services.filter(x => x.id !== b.dataset.delSrv);
      await ClinicStorage.save();
      renderServices(body, db);
    }));

    document.getElementById('add-tpl-btn').addEventListener('click', () => openTemplateModal());
    body.querySelectorAll('[data-edit-tpl]').forEach(b => b.addEventListener('click', () => openTemplateModal(db.packageTemplates.find(x => x.id === b.dataset.editTpl))));
    body.querySelectorAll('[data-del-tpl]').forEach(b => b.addEventListener('click', async () => {
      db.packageTemplates = db.packageTemplates.filter(x => x.id !== b.dataset.delTpl);
      await ClinicStorage.save();
      renderServices(body, db);
    }));
  }

  function openServiceModal(existing = null) {
    const isEdit = Boolean(existing);
    const s = existing || { name: '', duration: 45, price: 250 };
    const mb = UI.openModal({
      title: isEdit ? 'تعديل الخدمة' : 'إضافة خدمة جديدة',
      size: 'sm',
      body: `
        <div class="stack-md">
          <div class="form-group"><label class="form-label">اسم الخدمة</label><input id="sm-name" class="form-control" value="${UI.escapeHtml(s.name)}"></div>
          <div class="form-group"><label class="form-label">المدة (دقيقة)</label><input id="sm-dur" type="number" class="form-control" value="${s.duration || 45}"></div>
          <div class="form-group"><label class="form-label">السعر الافتراضي</label><input id="sm-price" type="number" min="0" step="any" class="form-control" value="${s.price || 0}"></div>
        </div>
      `,
      footer: `<button id="sm-save" class="btn btn-primary">حفظ</button><button class="btn btn-secondary" data-close-modal="true">إلغاء</button>`
    });
    document.getElementById('sm-save').addEventListener('click', async () => {
      const name = mb.querySelector('#sm-name').value.trim();
      if (!name) return;
      const db = ClinicStorage.getData();
      if (isEdit) {
        existing.name = name;
        existing.duration = Number(mb.querySelector('#sm-dur').value) || 45;
        existing.price = Math.max(0, Number(mb.querySelector('#sm-price').value) || 0);
      } else {
        db.services.push({ id: ClinicStorage.uuid('srv'), name, duration: Number(mb.querySelector('#sm-dur').value) || 45, price: Math.max(0, Number(mb.querySelector('#sm-price').value) || 0), active: true });
      }
      await ClinicStorage.save();
      UI.closeModal();
      App.refresh();
    });
  }

  function openTemplateModal(existing = null) {
    const isEdit = Boolean(existing);
    const t = existing || { name: '', totalSessions: 6, price: 1350, validityDays: 45 };
    const mb = UI.openModal({
      title: isEdit ? 'تعديل قالب الباقة' : 'إضافة قالب باقة',
      size: 'sm',
      body: `
        <div class="stack-md">
          <div class="form-group"><label class="form-label">اسم الباقة</label><input id="tm-name" class="form-control" value="${UI.escapeHtml(t.name)}"></div>
          <div class="form-group"><label class="form-label">عدد الجلسات</label><input id="tm-cnt" type="number" min="1" class="form-control" value="${t.totalSessions || 6}"></div>
          <div class="form-group"><label class="form-label">سعر الباقة</label><input id="tm-price" type="number" min="0" step="any" class="form-control" value="${t.price || 0}"></div>
          <div class="form-group"><label class="form-label">الصلاحية بالأيام (0 = مفتوحة)</label><input id="tm-days" type="number" min="0" class="form-control" value="${t.validityDays || 0}"></div>
        </div>
      `,
      footer: `<button id="tm-save" class="btn btn-primary">حفظ</button><button class="btn btn-secondary" data-close-modal="true">إلغاء</button>`
    });
    document.getElementById('tm-save').addEventListener('click', async () => {
      const name = mb.querySelector('#tm-name').value.trim();
      if (!name) return;
      const db = ClinicStorage.getData();
      const obj = { name, totalSessions: Math.max(1, Number(mb.querySelector('#tm-cnt').value) || 6), price: Math.max(0, Number(mb.querySelector('#tm-price').value) || 0), validityDays: Number(mb.querySelector('#tm-days').value) || 0 };
      if (isEdit) Object.assign(existing, obj);
      else db.packageTemplates.push(Object.assign({ id: ClinicStorage.uuid('tpl') }, obj));
      await ClinicStorage.save();
      UI.closeModal();
      App.refresh();
    });
  }

  function renderCategories(body, db) {
    body.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h3 class="card-title">تصنيفات المصروفات</h3></div>
          <div class="card-body">
            <div style="display:flex;gap:8px;margin-bottom:14px;">
              <input id="new-cat-name" class="form-control" placeholder="اسم تصنيف جديد...">
              <button id="add-cat-btn" class="btn btn-primary">${UI.icon('plus')}<span>إضافة</span></button>
            </div>
            <div class="stack-sm">
              ${db.expenseCategories.map(c => `
                <div class="alert-item">
                  <span>${UI.escapeHtml(c.name)}</span>
                  <button class="icon-btn danger" data-del-cat="${UI.escapeHtml(c.id)}">${UI.icon('trash')}</button>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">التقنيات والأساليب العلاجية (تظهر في شاشة الجلسة)</h3></div>
          <div class="card-body">
            <div style="display:flex;gap:8px;margin-bottom:14px;">
              <input id="new-mod-name" class="form-control" placeholder="اسم تقنية جديدة...">
              <button id="add-mod-btn" class="btn btn-primary">${UI.icon('plus')}<span>إضافة</span></button>
            </div>
            <div class="tag-selector">
              ${db.modalities.map((m, idx) => `
                <span class="badge teal" style="padding:6px 10px;font-size:13px;">
                  ${UI.escapeHtml(m)}
                  <button type="button" data-del-mod="${idx}" style="border:none;background:none;color:inherit;cursor:pointer;font-weight:800;margin-right:4px;">×</button>
                </span>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('add-cat-btn').addEventListener('click', async () => {
      const name = document.getElementById('new-cat-name').value.trim();
      if (!name) return;
      db.expenseCategories.push({ id: ClinicStorage.uuid('exp'), name });
      await ClinicStorage.save();
      renderCategories(body, db);
    });
    body.querySelectorAll('[data-del-cat]').forEach(b => b.addEventListener('click', async () => {
      if (db.expenseCategories.length <= 1) return;
      db.expenseCategories = db.expenseCategories.filter(x => x.id !== b.dataset.delCat);
      await ClinicStorage.save();
      renderCategories(body, db);
    }));

    document.getElementById('add-mod-btn').addEventListener('click', async () => {
      const name = document.getElementById('new-mod-name').value.trim();
      if (!name || db.modalities.includes(name)) return;
      db.modalities.push(name);
      await ClinicStorage.save();
      renderCategories(body, db);
    });
    body.querySelectorAll('[data-del-mod]').forEach(b => b.addEventListener('click', async () => {
      db.modalities.splice(Number(b.dataset.delMod), 1);
      await ClinicStorage.save();
      renderCategories(body, db);
    }));
  }

  async function renderBackups(body, db) {
    const info = ClinicStorage.getServerInfo();
    const lastExport = db.meta.lastManualExportAt ? UI.formatDate(db.meta.lastManualExportAt) : 'لم يتم بعد';
    body.innerHTML = `
      <div class="stack-lg">
        <div class="card">
          <div class="card-header"><h3 class="card-title">مكان حفظ البيانات على الجهاز (تلقائي 100%)</h3></div>
          <div class="card-body">
            <div class="alert-item info" style="margin-bottom:14px;">
              <div>
                <strong>مسار ملف البيانات المباشر:</strong>
                <div class="mono small" style="margin-top:4px;word-break:break-all;">${UI.escapeHtml(info?.dataFile || 'data/clinic-data.json')}</div>
                <div class="small muted" style="margin-top:4px;">آخر حفظ على الجهاز: ${UI.formatDate(ClinicStorage.getLastSavedAt())} • ${UI.formatTimeFromIso(ClinicStorage.getLastSavedAt())} | آخر تصدير يدوي: ${lastExport}</div>
              </div>
            </div>
            <div class="toolbar-group">
              <button id="bk-open-folder" class="btn btn-primary">${UI.icon('folder')}<span>فتح مجلد البيانات على الجهاز</span></button>
              <button id="bk-now" class="btn btn-soft">${UI.icon('refresh')}<span>إنشاء نسخة فورية بالمجلد</span></button>
              <button id="bk-download" class="btn btn-secondary">${UI.icon('download')}<span>تنزيل نسخة احتياطية (JSON / فلاشة)</span></button>
              <label class="btn btn-secondary" style="cursor:pointer;">
                ${UI.icon('upload')}<span>استعادة من ملف خارجي</span>
                <input id="bk-upload-input" type="file" accept=".json" class="hidden">
              </label>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">النسخ الاحتياطية التلقائية اليومية (آخر 30 يوم)</h3></div>
          <div class="card-body flush" id="bk-list-wrap">
            <div class="muted text-center" style="padding:20px;">جارٍ قراءة النسخ الاحتياطية...</div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">البيانات التجريبية وإدارة البيانات</h3></div>
          <div class="card-body">
            <div class="toolbar-group">
              ${!db.patients.some(p => p.isDemo)
                ? `<button id="bk-load-demo" class="btn btn-soft">${UI.icon('refresh')}<span>تحميل بيانات تجريبية للتجربة</span></button>`
                : `<button id="bk-remove-demo" class="btn btn-warning">${UI.icon('trash')}<span>حذف البيانات التجريبية فقط</span></button>`}
              <button id="bk-reset-all" class="btn btn-danger-soft">${UI.icon('trash')}<span>مسح كل بيانات العيادة</span></button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('bk-open-folder').addEventListener('click', async () => {
      try { await ClinicStorage.openDataFolder(); } catch (e) { UI.toast('تعذر فتح المجلد تلقائياً', 'error'); }
    });
    document.getElementById('bk-now').addEventListener('click', async () => {
      try {
        await ClinicStorage.backupNow();
        UI.toast('تم حفظ نسخة احتياطية جديدة داخل مجلد data/backups');
        renderBackups(body, db);
      } catch (e) { UI.toast('تعذر إنشاء النسخة الاحتياطية', 'error'); }
    });
    document.getElementById('bk-download').addEventListener('click', async () => {
      await ClinicStorage.exportJsonDownload();
      UI.toast('تم تنزيل ملف النسخة الاحتياطية بنجاح');
      renderBackups(body, db);
    });
    document.getElementById('bk-upload-input').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const text = await f.text();
      const ok = await UI.confirmDialog({
        title: 'استعادة نسخة احتياطية',
        message: 'سيتم حفظ نسخة أمان من البيانات الحالية أولاً ثم استعادة البيانات من الملف المختار. هل تريدين المتابعة؟',
        confirmText: 'نعم، استعادة'
      });
      if (!ok) { e.target.value = ''; return; }
      try {
        await ClinicStorage.restoreFromJsonString(text);
        UI.toast('تمت الاستعادة بنجاح');
        App.updateBrand();
        App.refresh();
      } catch (err) {
        UI.toast(err.message || 'ملف النسخة الاحتياطية غير صالح', 'error');
      }
    });

    const ld = document.getElementById('bk-load-demo');
    if (ld) ld.addEventListener('click', async () => {
      await ClinicStorage.loadDemoData();
      UI.toast('تم تحميل البيانات التجريبية');
      App.refresh();
    });
    const rd = document.getElementById('bk-remove-demo');
    if (rd) rd.addEventListener('click', async () => {
      const ok = await UI.confirmDialog({ title: 'حذف البيانات التجريبية', message: 'سيتم حذف السجلات التجريبية فقط مع الإبقاء على بياناتك الحقيقية. متابعة؟', confirmText: 'حذف التجريبي', danger: true });
      if (!ok) return;
      await ClinicStorage.removeDemoData();
      UI.toast('تم حذف البيانات التجريبية');
      App.refresh();
    });
    document.getElementById('bk-reset-all').addEventListener('click', async () => {
      const ok1 = await UI.confirmDialog({ title: 'مسح جميع البيانات', message: 'تحذير: سيؤدي ذلك لمسح جميع المرضى والمواعيد والجلسات والمدفوعات. يُفضّل حفظ نسخة احتياطية أولاً!', confirmText: 'أفهم، متابعة', danger: true });
      if (!ok1) return;
      const ok2 = await UI.confirmDialog({ title: 'تأكيد نهائي', message: 'هل أنتِ متأكدة تماماً من مسح كل بيانات العيادة؟', confirmText: 'نعم، امسح الكل', danger: true });
      if (!ok2) return;
      await ClinicStorage.backupNow();
      await ClinicStorage.resetAllData();
      UI.toast('تم مسح البيانات (وحُفظت نسخة أمان داخل مجلد backups)');
      App.refresh();
    });

    // Load automatic backups list
    try {
      const res = await ClinicStorage.listBackups();
      const wrap = document.getElementById('bk-list-wrap');
      if (!wrap) return;
      const backups = res.backups || [];
      if (!backups.length) {
        wrap.innerHTML = '<div class="muted text-center" style="padding:24px;">ستظهر هنا النسخ الاحتياطية اليومية تلقائياً بعد أول تعديل في يوم جديد.</div>';
        return;
      }
      wrap.innerHTML = `
        <table class="data-table">
          <thead><tr><th>اسم الملف</th><th>النوع</th><th>التاريخ والوقت</th><th>الحجم</th><th></th></tr></thead>
          <tbody>
            ${backups.map(b => `
              <tr>
                <td class="mono small">${UI.escapeHtml(b.name)}</td>
                <td><span class="badge ${b.kind === 'pre-restore' ? 'amber' : 'teal'}">${b.kind === 'pre-restore' ? 'قبل استعادة' : 'يومية / فورية'}</span></td>
                <td>${UI.formatDate(b.modifiedAt)} • ${UI.formatTimeFromIso(b.modifiedAt)}</td>
                <td class="mono small">${UI.formatNumber(Math.max(1, Math.round(b.size / 1024)))} KB</td>
                <td><button class="btn btn-sm btn-secondary" data-restore="${UI.escapeHtml(b.name)}">استعادة</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
      wrap.querySelectorAll('[data-restore]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const ok = await UI.confirmDialog({
            title: 'استعادة نسخة احتياطية',
            message: `هل تريدين استعادة النسخة "${btn.dataset.restore}"؟ سيُحفظ تلقائياً نسخة من وضعك الحالي قبل الاستعادة.`,
            confirmText: 'نعم، استعادة'
          });
          if (!ok) return;
          try {
            await ClinicStorage.restoreBackupByName(btn.dataset.restore);
            UI.toast('تمت استعادة النسخة الاحتياطية بنجاح');
            App.updateBrand();
            App.refresh();
          } catch (e) {
            UI.toast('فشلت الاستعادة', 'error');
          }
        });
      });
    } catch (e) {
      const wrap = document.getElementById('bk-list-wrap');
      if (wrap) wrap.innerHTML = '<div class="text-danger text-center" style="padding:20px;">تعذر قراءة قائمة النسخ الاحتياطية</div>';
    }
  }

  return { render, setTab };
})();
