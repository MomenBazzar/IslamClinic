/* =====================================================================
   Pure Smart Financial & Clinical Calculation Engine
   Solo Therapist • Cash Only • Always Computed Live from Source Records
   ===================================================================== */

window.ClinicCalc = (function () {
  function round2(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return 0;
    return Math.round(v * 100) / 100;
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function isoFromDate(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseIsoDate(iso) {
    return new Date(iso + 'T12:00:00');
  }

  function addDays(iso, delta) {
    const d = parseIsoDate(iso);
    d.setDate(d.getDate() + delta);
    return isoFromDate(d);
  }

  function diffDays(fromIso, toIso) {
    const a = parseIsoDate(fromIso);
    const b = parseIsoDate(toIso);
    return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
  }

  // Week starts Saturday (standard for Arabic clinics)
  function getWeekStart(iso) {
    const d = parseIsoDate(iso);
    const day = d.getDay(); // 0=Sun..6=Sat
    const back = (day + 1) % 7;
    d.setDate(d.getDate() - back);
    return isoFromDate(d);
  }

  function getDateRange(preset, customFrom, customTo) {
    const today = ClinicStorage.todayStr();
    const d = parseIsoDate(today);
    switch (preset) {
      case 'today':
        return { from: today, to: today };
      case 'yesterday': {
        const y = addDays(today, -1);
        return { from: y, to: y };
      }
      case 'this_week': {
        const ws = getWeekStart(today);
        return { from: ws, to: addDays(ws, 6) };
      }
      case 'this_month': {
        const first = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
        const lastDate = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        return { from: first, to: isoFromDate(lastDate) };
      }
      case 'last_month': {
        const firstDate = new Date(d.getFullYear(), d.getMonth() - 1, 1);
        const lastDate = new Date(d.getFullYear(), d.getMonth(), 0);
        return { from: isoFromDate(firstDate), to: isoFromDate(lastDate) };
      }
      case 'last_90':
        return { from: addDays(today, -89), to: today };
      case 'this_year':
        return { from: `${d.getFullYear()}-01-01`, to: `${d.getFullYear()}-12-31` };
      case 'custom':
        return {
          from: customFrom || today,
          to: customTo || today
        };
      default: {
        const first = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
        const lastDate = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        return { from: first, to: isoFromDate(lastDate) };
      }
    }
  }

  function inRange(dateStr, from, to) {
    if (!dateStr) return false;
    if (from && dateStr < from) return false;
    if (to && dateStr > to) return false;
    return true;
  }

  function getPackageStats(pkg, db) {
    const usedSessions = db.sessions.filter(s => s.packageId === pkg.id).length;
    const totalSessions = Number(pkg.totalSessions) || 0;
    const remainingSessions = Math.max(0, totalSessions - usedSessions);
    const grossPrice = round2(pkg.grossPrice != null ? pkg.grossPrice : pkg.price);
    const discount = round2(pkg.discount || 0);
    const netPrice = round2(pkg.netPrice != null ? pkg.netPrice : Math.max(0, grossPrice - discount));
    const effectivePerSession = totalSessions > 0 ? round2(netPrice / totalSessions) : 0;
    const today = ClinicStorage.todayStr();
    const isExpired = Boolean(pkg.expiryDate && pkg.expiryDate < today && remainingSessions > 0);
    let computedStatus = pkg.status === 'cancelled' ? 'cancelled' :
      remainingSessions <= 0 ? 'completed' :
      isExpired ? 'expired' : 'active';
    const isLow = computedStatus === 'active' && remainingSessions <= 2;
    const paidForPkg = round2(
      db.payments
        .filter(p => p.packageId === pkg.id && p.type !== 'refund')
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0) -
      db.payments
        .filter(p => p.packageId === pkg.id && p.type === 'refund')
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0)
    );
    const unpaidOnPkg = pkg.status === 'cancelled' ? 0 : round2(Math.max(0, netPrice - paidForPkg));
    const progressPct = totalSessions > 0 ? Math.min(100, Math.round((usedSessions / totalSessions) * 100)) : 0;
    return {
      totalSessions,
      usedSessions,
      remainingSessions,
      grossPrice,
      discount,
      netPrice,
      effectivePerSession,
      computedStatus,
      isLow,
      isExpired,
      paidForPkg,
      unpaidOnPkg,
      progressPct
    };
  }

  function getSessionFee(session) {
    if (session.packageId) {
      return { kind: 'package', gross: 0, discount: 0, net: 0 };
    }
    const gross = round2(session.price || 0);
    const discount = round2(session.discount || 0);
    const net = round2(session.netFee != null ? session.netFee : Math.max(0, gross - discount));
    return { kind: 'standalone', gross, discount, net };
  }

  function getPatientFinancials(patientId, db) {
    const standaloneSessions = db.sessions.filter(s => s.patientId === patientId && !s.packageId);
    const patientPackages = db.packages.filter(pk => pk.patientId === patientId && pk.status !== 'cancelled');
    const patientPayments = db.payments.filter(p => p.patientId === patientId);

    const totalStandaloneCharges = round2(standaloneSessions.reduce((sum, s) => sum + getSessionFee(s).net, 0));
    const totalStandaloneDiscounts = round2(standaloneSessions.reduce((sum, s) => sum + getSessionFee(s).discount, 0));
    const totalPackageCharges = round2(patientPackages.reduce((sum, pk) => sum + getPackageStats(pk, db).netPrice, 0));
    const totalPackageDiscounts = round2(patientPackages.reduce((sum, pk) => sum + getPackageStats(pk, db).discount, 0));

    const totalCharges = round2(totalStandaloneCharges + totalPackageCharges);
    const totalDiscounts = round2(totalStandaloneDiscounts + totalPackageDiscounts);

    const totalPaid = round2(patientPayments.filter(p => p.type !== 'refund').reduce((sum, p) => sum + (Number(p.amount) || 0), 0));
    const totalRefunded = round2(patientPayments.filter(p => p.type === 'refund').reduce((sum, p) => sum + (Number(p.amount) || 0), 0));
    const netPaid = round2(totalPaid - totalRefunded);

    // Positive balance = patient owes clinic; Negative = advance credit
    const balance = round2(totalCharges - netPaid);

    const activePackages = patientPackages
      .map(pk => ({ pkg: pk, stats: getPackageStats(pk, db) }))
      .filter(x => x.stats.computedStatus === 'active');

    const totalRemainingPackageSessions = activePackages.reduce((s, x) => s + x.stats.remainingSessions, 0);

    const sortedPayments = patientPayments.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const lastPaymentDate = sortedPayments.length ? sortedPayments[0].date : null;

    let statusLabel = 'خالص';
    let statusKind = 'green';
    if (balance > 0) {
      statusLabel = 'عليه مبلغ متبقي';
      statusKind = 'red';
    } else if (balance < 0) {
      statusLabel = 'له رصيد مقدم';
      statusKind = 'blue';
    }

    return {
      totalStandaloneCharges,
      totalPackageCharges,
      totalCharges,
      totalDiscounts,
      totalPaid,
      totalRefunded,
      netPaid,
      balance,
      statusLabel,
      statusKind,
      activePackages,
      totalRemainingPackageSessions,
      lastPaymentDate
    };
  }

  function getTotalReceivables(db) {
    let total = 0;
    let count = 0;
    for (const p of db.patients) {
      const f = getPatientFinancials(p.id, db);
      if (f.balance > 0) {
        total += f.balance;
        count++;
      }
    }
    return { total: round2(total), count };
  }

  function getDashboardKPIs(db) {
    const today = ClinicStorage.todayStr();
    const monthRange = getDateRange('this_month');

    const todayAppts = db.appointments.filter(a => a.date === today);
    const todayApptStats = {
      total: todayAppts.filter(a => a.status !== 'cancelled').length,
      arrived: todayAppts.filter(a => a.status === 'arrived').length,
      completed: todayAppts.filter(a => a.status === 'completed').length,
      scheduled: todayAppts.filter(a => a.status === 'scheduled').length,
      noShow: todayAppts.filter(a => a.status === 'no_show').length
    };

    const todayCash = getDailyCashRegister(db, today);
    const monthFin = getFinancialReport(db, monthRange.from, monthRange.to);
    const receivables = getTotalReceivables(db);

    const lowPackages = [];
    for (const pk of db.packages) {
      if (pk.status === 'cancelled') continue;
      const st = getPackageStats(pk, db);
      if (st.isLow) {
        const patient = db.patients.find(p => p.id === pk.patientId);
        if (patient) lowPackages.push({ pkg: pk, stats: st, patient });
      }
    }

    const recentNoShows = db.appointments
      .filter(a => a.status === 'no_show' && a.date >= addDays(today, -7) && a.date <= today)
      .map(a => ({ appt: a, patient: db.patients.find(p => p.id === a.patientId) }))
      .filter(x => x.patient);

    return {
      todayApptStats,
      todayCash,
      monthFin,
      receivables,
      lowPackages,
      recentNoShows,
      activePatientsCount: db.patients.filter(p => p.status === 'active').length
    };
  }

  function getDailyCashRegister(db, dateStr) {
    const payments = db.payments.filter(p => p.date === dateStr && p.type !== 'refund');
    const refunds = db.payments.filter(p => p.date === dateStr && p.type === 'refund');
    const expenses = db.expenses.filter(e => e.date === dateStr);

    const collected = round2(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
    const refunded = round2(refunds.reduce((s, p) => s + (Number(p.amount) || 0), 0));
    const expensesTotal = round2(expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0));
    const netIn = round2(collected - refunded);
    const netCash = round2(netIn - expensesTotal);

    return {
      date: dateStr,
      collected,
      refunded,
      netIn,
      expensesTotal,
      netCash,
      payments,
      refunds,
      expenses,
      paymentCount: payments.length,
      refundCount: refunds.length,
      expenseCount: expenses.length
    };
  }

  function getFinancialReport(db, from, to) {
    const sessionsInRange = db.sessions.filter(s => inRange(s.date, from, to) && !s.packageId);
    const packagesInRange = db.packages.filter(pk => inRange(pk.startDate, from, to) && pk.status !== 'cancelled');
    const paymentsInRange = db.payments.filter(p => inRange(p.date, from, to) && p.type !== 'refund');
    const refundsInRange = db.payments.filter(p => inRange(p.date, from, to) && p.type === 'refund');
    const expensesInRange = db.expenses.filter(e => inRange(e.date, from, to));

    const grossSessionBilled = round2(sessionsInRange.reduce((s, x) => s + getSessionFee(x).gross, 0));
    const sessionDiscounts = round2(sessionsInRange.reduce((s, x) => s + getSessionFee(x).discount, 0));
    const grossPackageBilled = round2(packagesInRange.reduce((s, x) => s + getPackageStats(x, db).grossPrice, 0));
    const packageDiscounts = round2(packagesInRange.reduce((s, x) => s + getPackageStats(x, db).discount, 0));

    const grossBilled = round2(grossSessionBilled + grossPackageBilled);
    const totalDiscounts = round2(sessionDiscounts + packageDiscounts);
    const netBilled = round2(grossBilled - totalDiscounts);

    const cashCollected = round2(paymentsInRange.reduce((s, x) => s + (Number(x.amount) || 0), 0));
    const cashRefunded = round2(refundsInRange.reduce((s, x) => s + (Number(x.amount) || 0), 0));
    const netCollected = round2(cashCollected - cashRefunded);
    const totalExpenses = round2(expensesInRange.reduce((s, x) => s + (Number(x.amount) || 0), 0));
    const netProfit = round2(netCollected - totalExpenses);

    const allTimeReceivables = getTotalReceivables(db);

    // Chart buckets: by day if <= 31 days, else by month
    const spanDays = Math.max(1, diffDays(from, to) + 1);
    const chartSeries = [];
    if (spanDays <= 31) {
      const map = new Map();
      let cur = from;
      while (cur <= to) {
        map.set(cur, { label: cur.slice(5), fullDate: cur, income: 0, expense: 0 });
        cur = addDays(cur, 1);
      }
      paymentsInRange.forEach(p => {
        if (map.has(p.date)) map.get(p.date).income = round2(map.get(p.date).income + (Number(p.amount) || 0));
      });
      refundsInRange.forEach(p => {
        if (map.has(p.date)) map.get(p.date).income = round2(map.get(p.date).income - (Number(p.amount) || 0));
      });
      expensesInRange.forEach(e => {
        if (map.has(e.date)) map.get(e.date).expense = round2(map.get(e.date).expense + (Number(e.amount) || 0));
      });
      map.forEach(v => chartSeries.push(v));
    } else {
      const map = new Map();
      let cur = parseIsoDate(from.slice(0, 7) + '-01');
      const end = parseIsoDate(to.slice(0, 7) + '-01');
      while (cur <= end) {
        const key = `${cur.getFullYear()}-${pad(cur.getMonth() + 1)}`;
        map.set(key, { label: key, fullDate: key, income: 0, expense: 0 });
        cur.setMonth(cur.getMonth() + 1);
      }
      paymentsInRange.forEach(p => {
        const key = (p.date || '').slice(0, 7);
        if (map.has(key)) map.get(key).income = round2(map.get(key).income + (Number(p.amount) || 0));
      });
      refundsInRange.forEach(p => {
        const key = (p.date || '').slice(0, 7);
        if (map.has(key)) map.get(key).income = round2(map.get(key).income - (Number(p.amount) || 0));
      });
      expensesInRange.forEach(e => {
        const key = (e.date || '').slice(0, 7);
        if (map.has(key)) map.get(key).expense = round2(map.get(key).expense + (Number(e.amount) || 0));
      });
      map.forEach(v => chartSeries.push(v));
    }

    return {
      from,
      to,
      grossSessionBilled,
      grossPackageBilled,
      grossBilled,
      totalDiscounts,
      netBilled,
      cashCollected,
      cashRefunded,
      netCollected,
      totalExpenses,
      netProfit,
      allTimeReceivables: allTimeReceivables.total,
      receivablesCount: allTimeReceivables.count,
      paymentCount: paymentsInRange.length,
      expenseCount: expensesInRange.length,
      sessionCount: db.sessions.filter(s => inRange(s.date, from, to)).length,
      packageSoldCount: packagesInRange.length,
      chartSeries
    };
  }

  function getDailyCashLedger(db, from, to) {
    const map = new Map();
    const ensure = (dt) => {
      if (!map.has(dt)) {
        map.set(dt, { date: dt, collected: 0, refunds: 0, netIn: 0, expenses: 0, netCash: 0, paymentCount: 0, expenseCount: 0 });
      }
      return map.get(dt);
    };
    db.payments.filter(p => inRange(p.date, from, to)).forEach(p => {
      const row = ensure(p.date);
      if (p.type === 'refund') {
        row.refunds = round2(row.refunds + (Number(p.amount) || 0));
      } else {
        row.collected = round2(row.collected + (Number(p.amount) || 0));
        row.paymentCount++;
      }
    });
    db.expenses.filter(e => inRange(e.date, from, to)).forEach(e => {
      const row = ensure(e.date);
      row.expenses = round2(row.expenses + (Number(e.amount) || 0));
      row.expenseCount++;
    });
    const rows = Array.from(map.values())
      .map(r => {
        r.netIn = round2(r.collected - r.refunds);
        r.netCash = round2(r.netIn - r.expenses);
        return r;
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    const totals = rows.reduce((t, r) => ({
      collected: round2(t.collected + r.collected),
      refunds: round2(t.refunds + r.refunds),
      netIn: round2(t.netIn + r.netIn),
      expenses: round2(t.expenses + r.expenses),
      netCash: round2(t.netCash + r.netCash)
    }), { collected: 0, refunds: 0, netIn: 0, expenses: 0, netCash: 0 });

    return { rows, totals };
  }

  function getReceivablesReport(db) {
    const today = ClinicStorage.todayStr();
    const rows = [];
    for (const patient of db.patients) {
      const fin = getPatientFinancials(patient.id, db);
      if (fin.balance <= 0) continue;

      // Determine aging from last payment or earliest charge
      const chargeDates = [
        ...db.sessions.filter(s => s.patientId === patient.id && !s.packageId).map(s => s.date),
        ...db.packages.filter(pk => pk.patientId === patient.id && pk.status !== 'cancelled').map(pk => pk.startDate)
      ].filter(Boolean).sort();

      const refDate = fin.lastPaymentDate || chargeDates[0] || patient.createdAt || today;
      const days = Math.max(0, diffDays(refDate, today));
      const bucket = days > 60 ? '60+' : days > 30 ? '31-60' : '0-30';

      rows.push({
        patient,
        fin,
        days,
        bucket,
        refDate
      });
    }
    rows.sort((a, b) => b.fin.balance - a.fin.balance);

    const summary = {
      totalDue: round2(rows.reduce((s, r) => s + r.fin.balance, 0)),
      count: rows.length,
      b0_30: round2(rows.filter(r => r.bucket === '0-30').reduce((s, r) => s + r.fin.balance, 0)),
      b31_60: round2(rows.filter(r => r.bucket === '31-60').reduce((s, r) => s + r.fin.balance, 0)),
      b60p: round2(rows.filter(r => r.bucket === '60+').reduce((s, r) => s + r.fin.balance, 0))
    };

    return { rows, summary };
  }

  function getSessionsServicesReport(db, from, to, serviceId) {
    let sessions = db.sessions.filter(s => inRange(s.date, from, to));
    let appts = db.appointments.filter(a => inRange(a.date, from, to));
    if (serviceId) {
      sessions = sessions.filter(s => s.serviceId === serviceId);
      appts = appts.filter(a => a.serviceId === serviceId);
    }

    const byServiceMap = new Map();
    sessions.forEach(s => {
      const srv = db.services.find(x => x.id === s.serviceId);
      const key = s.serviceId || 'other';
      const name = srv ? srv.name : 'خدمة أخرى';
      if (!byServiceMap.has(key)) {
        byServiceMap.set(key, {
          serviceId: key,
          name,
          totalCount: 0,
          standaloneCount: 0,
          packageCount: 0,
          billedRevenue: 0,
          painImprovements: []
        });
      }
      const row = byServiceMap.get(key);
      row.totalCount++;
      if (s.packageId) {
        row.packageCount++;
      } else {
        row.standaloneCount++;
        row.billedRevenue = round2(row.billedRevenue + getSessionFee(s).net);
      }
      if (s.painBefore != null && s.painAfter != null && s.painBefore !== '' && s.painAfter !== '') {
        row.painImprovements.push(Number(s.painBefore) - Number(s.painAfter));
      }
    });

    const byService = Array.from(byServiceMap.values())
      .map(r => ({
        ...r,
        avgImprovement: r.painImprovements.length
          ? round2(r.painImprovements.reduce((a, b) => a + b, 0) / r.painImprovements.length)
          : null
      }))
      .sort((a, b) => b.totalCount - a.totalCount);

    const allPainPairs = sessions.filter(s => s.painBefore != null && s.painAfter != null && s.painBefore !== '' && s.painAfter !== '');
    const avgPainBefore = allPainPairs.length
      ? round2(allPainPairs.reduce((s, x) => s + Number(x.painBefore), 0) / allPainPairs.length) : null;
    const avgPainAfter = allPainPairs.length
      ? round2(allPainPairs.reduce((s, x) => s + Number(x.painAfter), 0) / allPainPairs.length) : null;
    const avgPainDrop = (avgPainBefore != null && avgPainAfter != null) ? round2(avgPainBefore - avgPainAfter) : null;

    const apptTotal = appts.length;
    const completed = appts.filter(a => a.status === 'completed').length;
    const noShow = appts.filter(a => a.status === 'no_show').length;
    const cancelled = appts.filter(a => a.status === 'cancelled').length;
    const attendanceDenom = completed + noShow;
    const attendanceRate = attendanceDenom > 0 ? Math.round((completed / attendanceDenom) * 100) : null;

    return {
      totalSessions: sessions.length,
      standaloneSessions: sessions.filter(s => !s.packageId).length,
      packageSessions: sessions.filter(s => Boolean(s.packageId)).length,
      standaloneRevenue: round2(sessions.filter(s => !s.packageId).reduce((s, x) => s + getSessionFee(x).net, 0)),
      avgPainBefore,
      avgPainAfter,
      avgPainDrop,
      apptStats: { total: apptTotal, completed, noShow, cancelled, attendanceRate },
      byService
    };
  }

  function getPatientsPackagesReport(db, from, to, statusFilter) {
    const allPatients = statusFilter ? db.patients.filter(p => p.status === statusFilter) : db.patients;
    const newPatients = allPatients.filter(p => inRange(p.createdAt, from, to));

    const activeIdsInPeriod = new Set(db.sessions.filter(s => inRange(s.date, from, to)).map(s => s.patientId));
    const returningCount = Array.from(activeIdsInPeriod).filter(id => {
      const p = db.patients.find(x => x.id === id);
      return p && p.createdAt && p.createdAt < from;
    }).length;

    const referralMap = new Map();
    allPatients.forEach(p => {
      const src = (p.referralSource || '').trim() || 'غير محدد';
      referralMap.set(src, (referralMap.get(src) || 0) + 1);
    });
    const referrals = Array.from(referralMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const activePackages = db.packages
      .filter(pk => pk.status !== 'cancelled')
      .map(pk => ({
        pkg: pk,
        stats: getPackageStats(pk, db),
        patient: db.patients.find(p => p.id === pk.patientId)
      }))
      .filter(x => x.stats.computedStatus === 'active' || x.stats.computedStatus === 'expired');

    const unusedSessionsCount = activePackages.reduce((s, x) => s + x.stats.remainingSessions, 0);
    const prepaidLiability = round2(activePackages.reduce((s, x) => s + (x.stats.remainingSessions * x.stats.effectivePerSession), 0));

    return {
      totalPatients: allPatients.length,
      newPatientsCount: newPatients.length,
      returningCount,
      referrals,
      activePackages,
      unusedSessionsCount,
      prepaidLiability
    };
  }

  function getExpensesReport(db, from, to, categoryId) {
    let items = db.expenses.filter(e => inRange(e.date, from, to));
    if (categoryId) {
      items = items.filter(e => e.categoryId === categoryId);
    }
    const total = round2(items.reduce((s, e) => s + (Number(e.amount) || 0), 0));
    const map = new Map();
    items.forEach(e => {
      const cat = db.expenseCategories.find(c => c.id === e.categoryId);
      const key = e.categoryId || 'other';
      const name = cat ? cat.name : 'مصروفات أخرى';
      if (!map.has(key)) map.set(key, { categoryId: key, name, total: 0, count: 0 });
      const row = map.get(key);
      row.total = round2(row.total + (Number(e.amount) || 0));
      row.count++;
    });
    const byCategory = Array.from(map.values())
      .map(r => ({
        ...r,
        pct: total > 0 ? Math.round((r.total / total) * 100) : 0
      }))
      .sort((a, b) => b.total - a.total);

    return {
      total,
      count: items.length,
      items: items.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')),
      byCategory
    };
  }

  function timeToMinutes(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return 0;
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function checkAppointmentOverlap(db, date, time, duration, excludeId) {
    const startA = timeToMinutes(time);
    const endA = startA + (Number(duration) || 45);
    return db.appointments.filter(a => {
      if (a.id === excludeId) return false;
      if (a.date !== date) return false;
      if (a.status === 'cancelled' || a.status === 'no_show') return false;
      const startB = timeToMinutes(a.time);
      const endB = startB + (Number(a.duration) || 45);
      return startA < endB && startB < endA;
    });
  }

  return {
    round2,
    isoFromDate,
    parseIsoDate,
    addDays,
    diffDays,
    getWeekStart,
    getDateRange,
    inRange,
    getPackageStats,
    getSessionFee,
    getPatientFinancials,
    getTotalReceivables,
    getDashboardKPIs,
    getDailyCashRegister,
    getFinancialReport,
    getDailyCashLedger,
    getReceivablesReport,
    getSessionsServicesReport,
    getPatientsPackagesReport,
    getExpensesReport,
    checkAppointmentOverlap
  };
})();
