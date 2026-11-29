import * as Notifications from 'expo-notifications';
import { cardsList, subsList, habitsList, hasForeignAssets, loansList } from './db';
import { upcomingDues, fmt, loanInfo } from './finance';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function setupNotifications() {
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Hatırlatmalar', importance: Notifications.AndroidImportance.HIGH,
  });
  const p = await Notifications.getPermissionsAsync();
  if (!p.granted) await Notifications.requestPermissionsAsync();
  await Notifications.setNotificationCategoryAsync('habit', [
    { identifier: 'yes', buttonTitle: 'Evet, düş', options: { opensAppToForeground: true } },
    { identifier: 'no', buttonTitle: 'Hayır', options: { opensAppToForeground: false } },
  ]);
}

const at = (d, h, m = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
const minusDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);

async function sched(title, body, date) {
  if (date <= new Date()) return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body }, trigger: { type: 'date', date, channelId: 'default' },
  });
}

// Her değişiklikten sonra her şeyi baştan kurar (basit ve güvenilir).
export async function rescheduleAll() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = new Date();
  // Kredi kartı: son ödemeye 2 gün kala
  for (const card of cardsList()) {
    for (const { due } of upcomingDues(card, 3, now)) {
      await sched('Kart son ödeme yaklaşıyor', `${card.name} kartının son ödeme günü 2 gün sonra.`, at(minusDays(due, 2), 9));
    }
  }
  // Abonelikler: 1 gün önce
  for (const sub of subsList()) {
    for (let k = 0; k <= 3; k++) {
      const d = new Date(now.getFullYear(), now.getMonth() + k, sub.day);
      await sched('Yarın abonelik ödemesi', `${sub.name}: ${fmt(sub.amount)}`, at(minusDays(d, 1), 10));
    }
  }
  // Banka kredisi taksiti: 1 gün önce
  for (const l of loansList()) {
    const i = loanInfo(l, now);
    if (!i.next) continue;
    for (let k = 0; k < Math.min(i.left, 3); k++) {
      const d = new Date(i.next.getFullYear(), i.next.getMonth() + k, l.pay_day);
      await sched('Yarın kredi taksiti', `${l.name}: ${fmt(l.monthly)}`, at(minusDays(d, 1), 10));
    }
  }
  // Ay sonu: TL dışı birikim varsa güncel değer sor
  if (hasForeignAssets()) {
    for (let k = 0; k <= 5; k++) {
      const last = new Date(now.getFullYear(), now.getMonth() + k + 1, 0);
      await sched('Ay sonu birikim güncellemesi', 'Birikimlerinin güncel TL değerlerini Cüzdanlar ekranından gir.', at(last, 20));
    }
  }
  // Alışkanlık bildirimleri (her gün)
  for (const h of habitsList()) {
    if (!h.label) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: `${h.label} aldın mı?`, body: `Bütçeden ${fmt(h.amount)} düşeyim mi?`, categoryIdentifier: 'habit', data: { templateId: h.template_id } },
      trigger: { type: 'daily', hour: h.hour, minute: h.minute, channelId: 'default' },
    });
  }
}
