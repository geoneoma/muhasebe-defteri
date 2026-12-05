import { getCardPeriodSummary, getNextMonthlyDayIso } from '../utils/billing';
import { formatTRY } from '../utils/format';

export const DEFAULT_CHANNEL_ID = 'muhasebe-reminders';
export const HABIT_CATEGORY_ID = 'habit_daily_check';
export const ACTION_HABIT_YES = 'HABIT_YES';
export const ACTION_HABIT_NO = 'HABIT_NO';

export const DEFAULT_NOTIFY_PREFS = {
  enabled: false,
  cardDue: true,
  subDue: true,
  loanDue: true,
  monthEndSavings: true,
  habitDaily: true,
  habitHour: 21,
  habitMinute: 0,
};

export function parseNotifyPrefs(rawJson) {
  if (!rawJson) return { ...DEFAULT_NOTIFY_PREFS };
  try {
    const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    return {
      ...DEFAULT_NOTIFY_PREFS,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_NOTIFY_PREFS };
  }
}

export function computeMonthEndReminderDate(nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const year = now.getFullYear();
  const month = now.getMonth();

  // Ayın son günü saat 19:00
  let candidate = new Date(year, month + 1, 0, 19, 0, 0, 0);
  if (candidate.getTime() <= now.getTime()) {
    candidate = new Date(year, month + 2, 0, 19, 0, 0, 0);
  }
  return candidate;
}

function buildReminderDateBefore(targetIso, daysBefore, hour, minute, now) {
  const target = new Date(targetIso);
  if (Number.isNaN(target.getTime())) return null;

  const candidate = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate() - daysBefore,
    hour,
    minute,
    0,
    0
  );
  if (candidate.getTime() > now.getTime()) {
    return candidate;
  }

  // Eğer hatırlatma günü geçmiş ama son ödeme günü henüz gelmemişse son ödeme sabahı uyar
  const sameDayMorning = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
    9,
    30,
    0,
    0
  );
  if (sameDayMorning.getTime() > now.getTime()) {
    return sameDayMorning;
  }
  return null;
}

export function buildNotificationPlan({
  creditCards = [],
  cardInstallments = [],
  loans = [],
  subscriptions = [],
  prefs = DEFAULT_NOTIFY_PREFS,
  now = new Date(),
} = {}) {
  if (!prefs?.enabled) {
    return [];
  }

  const plan = [];

  // 1. Kart son ödeme hatırlatmaları
  if (prefs.cardDue) {
    for (const card of creditCards) {
      const summary = getCardPeriodSummary(card, cardInstallments, now);
      if (summary.currentStatementKurus <= 0) continue;

      const fireDate = buildReminderDateBefore(
        summary.nextDueIso,
        2,
        10,
        0,
        now
      );
      if (!fireDate) continue;

      plan.push({
        triggerType: 'date',
        date: fireDate,
        title: `${card.name} Son Ödeme Yaklaşıyor`,
        body: `${summary.statementLabel} dönemi için ${formatTRY(
          summary.currentStatementKurus
        )} ekstre ödemeniz bekliyor.`,
        data: { kind: 'card_due', cardId: card.id },
      });
    }
  }

  // 2. Abonelik yenileme hatırlatmaları
  if (prefs.subDue) {
    const currentMonthKey = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}`;

    for (const sub of subscriptions) {
      if (!sub.is_active || sub.last_paid_month === currentMonthKey) continue;

      const nextIso = getNextMonthlyDayIso(sub.billing_day, now);
      const fireDate = buildReminderDateBefore(nextIso, 1, 10, 30, now);
      if (!fireDate) continue;

      plan.push({
        triggerType: 'date',
        date: fireDate,
        title: `Abonelik Yenileme: ${sub.name}`,
        body: `Yaklaşan ${formatTRY(sub.amount_kurus)} tutarındaki yenilemeyi unutmayın.`,
        data: { kind: 'sub_due', subId: sub.id },
      });
    }
  }

  // 3. Banka kredisi taksit hatırlatmaları
  if (prefs.loanDue) {
    for (const loan of loans) {
      if (!loan.is_active || loan.paid_installments >= loan.total_installments) {
        continue;
      }

      const nextIso = getNextMonthlyDayIso(loan.payment_day, now);
      const fireDate = buildReminderDateBefore(nextIso, 2, 10, 0, now);
      if (!fireDate) continue;

      plan.push({
        triggerType: 'date',
        date: fireDate,
        title: `Kredi Taksiti: ${loan.name}`,
        body: `${loan.paid_installments + 1}/${
          loan.total_installments
        } taksit (${formatTRY(loan.monthly_payment_kurus)}) yaklaşıyor.`,
        data: { kind: 'loan_due', loanId: loan.id },
      });
    }
  }

  // 4. Ay sonu birikim güncellemesi
  if (prefs.monthEndSavings) {
    const monthEndDate = computeMonthEndReminderDate(now);
    plan.push({
      triggerType: 'date',
      date: monthEndDate,
      title: 'Ay Sonu Birikim Güncellemesi',
      body: 'Ay kapanırken cüzdan bakiyelerini kontrol edip Birikim cüzdanına aktarım yapmak ister misin?',
      data: { kind: 'month_end_savings' },
    });
  }

  // 5. Günlük Evet/Hayır alışkanlık bildirimi
  if (prefs.habitDaily) {
    plan.push({
      triggerType: 'daily',
      hour: Number.isInteger(prefs.habitHour) ? prefs.habitHour : 21,
      minute: Number.isInteger(prefs.habitMinute) ? prefs.habitMinute : 0,
      categoryIdentifier: HABIT_CATEGORY_ID,
      title: 'Günlük Defter Kontrolü',
      body: "Bugünkü harcamalarını Muhasebe Defteri'ne girdin mi?",
      data: { kind: 'habit_daily' },
    });
  }

  return plan;
}
