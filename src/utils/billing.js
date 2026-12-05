function addMonths(year, month1Based, offsetMonths) {
  const zeroBasedTotal = year * 12 + (month1Based - 1) + offsetMonths;
  const nextYear = Math.floor(zeroBasedTotal / 12);
  const nextMonth = (zeroBasedTotal % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function makeClampedDate(year, month1Based, dayOfMonth) {
  const daysInMonth = new Date(year, month1Based, 0).getDate();
  const clampedDay = Math.min(Math.max(1, dayOfMonth), daysInMonth);
  return new Date(year, month1Based - 1, clampedDay, 12, 0, 0, 0);
}

export function formatStatementLabel(year, month1Based) {
  const months = [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık',
  ];
  return `${months[month1Based - 1]} ${year}`;
}

export function computeStatementPeriod(purchaseDateInput, cutoffDay = 15, dueDay = 25) {
  const purchaseDate =
    purchaseDateInput instanceof Date
      ? purchaseDateInput
      : new Date(purchaseDateInput || Date.now());

  const year = purchaseDate.getFullYear();
  const month = purchaseDate.getMonth() + 1;
  const day = purchaseDate.getDate();

  let statementYear = year;
  let statementMonth = month;

  // Hesap kesim gününden sonra yapılan harcamalar bir sonraki dönem ekstresine yansır.
  if (day > cutoffDay) {
    const next = addMonths(year, month, 1);
    statementYear = next.year;
    statementMonth = next.month;
  }

  let duePeriod = { year: statementYear, month: statementMonth };
  if (dueDay <= cutoffDay) {
    duePeriod = addMonths(statementYear, statementMonth, 1);
  }

  const cutoffDate = makeClampedDate(statementYear, statementMonth, cutoffDay);
  const dueDate = makeClampedDate(duePeriod.year, duePeriod.month, dueDay);

  return {
    statementYear,
    statementMonth,
    cutoffDateIso: cutoffDate.toISOString(),
    dueDateIso: dueDate.toISOString(),
  };
}

export function buildInstallmentSchedule({
  totalKurus,
  installmentCount = 1,
  purchaseDate = new Date(),
  cutoffDay = 15,
  dueDay = 25,
}) {
  const count = Math.min(36, Math.max(1, Math.round(installmentCount)));
  const safeTotal = Math.max(1, Math.round(totalKurus));

  const baseAmount = Math.floor(safeTotal / count);
  const remainder = safeTotal - baseAmount * count;

  const firstPeriod = computeStatementPeriod(purchaseDate, cutoffDay, dueDay);
  const schedule = [];

  for (let i = 0; i < count; i += 1) {
    const stmt = addMonths(firstPeriod.statementYear, firstPeriod.statementMonth, i);
    const duePeriod =
      dueDay <= cutoffDay ? addMonths(stmt.year, stmt.month, 1) : stmt;
    const dueDate = makeClampedDate(duePeriod.year, duePeriod.month, dueDay);

    schedule.push({
      installmentNo: i + 1,
      totalInstallments: count,
      amountKurus: i === 0 ? baseAmount + remainder : baseAmount,
      statementYear: stmt.year,
      statementMonth: stmt.month,
      dueDateIso: dueDate.toISOString(),
    });
  }

  return schedule;
}

export function daysBetween(fromDateInput, toIso) {
  const from =
    fromDateInput instanceof Date ? fromDateInput : new Date(fromDateInput);
  const to = new Date(toIso);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return 0;
  }
  const fromMidnight = new Date(
    from.getFullYear(),
    from.getMonth(),
    from.getDate()
  );
  const toMidnight = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toMidnight - fromMidnight) / (1000 * 60 * 60 * 24));
}

export function getNextMonthlyDayIso(dayOfMonth = 1, nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const currentDay = now.getDate();
  let targetYear = now.getFullYear();
  let targetMonth = now.getMonth() + 1;

  if (currentDay > dayOfMonth) {
    const next = addMonths(targetYear, targetMonth, 1);
    targetYear = next.year;
    targetMonth = next.month;
  }

  return makeClampedDate(targetYear, targetMonth, dayOfMonth).toISOString();
}

export function getCardPeriodSummary(card, allInstallments, now = new Date()) {
  const currentPeriod = computeStatementPeriod(now, card.cutoff_day, card.due_day);
  const currentKey =
    currentPeriod.statementYear * 100 + currentPeriod.statementMonth;

  let currentStatementKurus = 0;
  let futureInstallmentsKurus = 0;

  for (const inst of allInstallments) {
    if (inst.card_id !== card.id || inst.is_paid) continue;
    const instKey = inst.statement_year * 100 + inst.statement_month;
    if (instKey <= currentKey) {
      currentStatementKurus += inst.amount_kurus;
    } else {
      futureInstallmentsKurus += inst.amount_kurus;
    }
  }

  const totalDebtKurus = currentStatementKurus + futureInstallmentsKurus;
  const availableLimitKurus = Math.max(0, card.credit_limit_kurus - totalDebtKurus);
  const daysUntilDue = daysBetween(now, currentPeriod.dueDateIso);

  return {
    statementYear: currentPeriod.statementYear,
    statementMonth: currentPeriod.statementMonth,
    statementLabel: formatStatementLabel(
      currentPeriod.statementYear,
      currentPeriod.statementMonth
    ),
    nextCutoffIso: currentPeriod.cutoffDateIso,
    nextDueIso: currentPeriod.dueDateIso,
    daysUntilDue,
    currentStatementKurus,
    futureInstallmentsKurus,
    totalDebtKurus,
    availableLimitKurus,
  };
}
