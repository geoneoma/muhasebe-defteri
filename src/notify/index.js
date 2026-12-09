import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  ACTION_HABIT_NO,
  ACTION_HABIT_YES,
  DEFAULT_CHANNEL_ID,
  DEFAULT_NOTIFY_PREFS,
  HABIT_CATEGORY_ID,
  buildNotificationPlan,
  computeMonthEndReminderDate,
  parseNotifyPrefs,
} from './planner';

export {
  ACTION_HABIT_NO,
  ACTION_HABIT_YES,
  DEFAULT_CHANNEL_ID,
  DEFAULT_NOTIFY_PREFS,
  HABIT_CATEGORY_ID,
  buildNotificationPlan,
  computeMonthEndReminderDate,
  parseNotifyPrefs,
};

let handlerConfigured = false;

export function configureNotificationHandler() {
  if (handlerConfigured) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Bildirim yöneticisi başlatılamazsa uygulama çökmemelidir.
  }
}

export async function ensureNotificationSetup({ requestPermission = false } = {}) {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
        name: 'Hatırlatıcılar & Ödemeler',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#10B981',
      });
    }

    await Notifications.setNotificationCategoryAsync(HABIT_CATEGORY_ID, [
      {
        identifier: ACTION_HABIT_YES,
        buttonTitle: 'Evet, kaydettim',
        options: {
          opensAppToForeground: false,
        },
      },
      {
        identifier: ACTION_HABIT_NO,
        buttonTitle: 'Hayır, şimdi ekle',
        options: {
          opensAppToForeground: true,
        },
      },
    ]);

    const currentPerm = await Notifications.getPermissionsAsync();
    let finalStatus = currentPerm.status;

    if (finalStatus !== 'granted' && requestPermission) {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    return finalStatus === 'granted';
  } catch {
    return false;
  }
}

export async function cancelAllNotifications() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Sessizce geç.
  }
}

export async function syncScheduledNotifications({
  creditCards = [],
  cardInstallments = [],
  loans = [],
  subscriptions = [],
  prefs = DEFAULT_NOTIFY_PREFS,
} = {}) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (!prefs?.enabled) {
      return { scheduledCount: 0, permissionGranted: false };
    }

    const permissionGranted = await ensureNotificationSetup({
      requestPermission: false,
    });
    if (!permissionGranted) {
      return { scheduledCount: 0, permissionGranted: false };
    }

    const plan = buildNotificationPlan({
      creditCards,
      cardInstallments,
      loans,
      subscriptions,
      prefs,
      now: new Date(),
    });

    let scheduledCount = 0;
    for (const item of plan) {
      const trigger =
        item.triggerType === 'daily'
          ? {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour: item.hour,
              minute: item.minute,
              channelId: DEFAULT_CHANNEL_ID,
            }
          : {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: item.date,
              channelId: DEFAULT_CHANNEL_ID,
            };

      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: item.body,
          data: item.data || {},
          categoryIdentifier: item.categoryIdentifier || undefined,
          autoDismiss: true,
        },
        trigger,
      });
      scheduledCount += 1;
    }

    return { scheduledCount, permissionGranted: true };
  } catch {
    return { scheduledCount: 0, permissionGranted: false };
  }
}

export async function sendTestHabitNotification() {
  const granted = await ensureNotificationSetup({ requestPermission: true });
  if (!granted) {
    return { sent: false, reason: 'permission_denied' };
  }

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Günlük Defter Kontrolü',
        body: "Bugünkü harcamalarını Muhasebe Defteri'ne girdin mi?",
        categoryIdentifier: HABIT_CATEGORY_ID,
        data: { kind: 'habit_daily', test: true },
        autoDismiss: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 3,
        repeats: false,
        channelId: DEFAULT_CHANNEL_ID,
      },
    });
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err?.message || 'schedule_failed' };
  }
}

const handledResponseKeys = new Set();

export function subscribeNotificationResponses({
  onHabitNo,
  onHabitPrompt,
  onNavigateWallets,
  onNavigatePlan,
} = {}) {
  let active = true;

  const handleResponse = (response) => {
    if (!response) return;

    const notificationId = response.notification?.request?.identifier || '';
    const actionId = response.actionIdentifier || '';
    const kind = response.notification?.request?.content?.data?.kind;
    const notifDate = response.notification?.date || '';
    const dedupKey = `${notificationId}:${actionId}:${notifDate}`;

    if (handledResponseKeys.has(dedupKey)) {
      return;
    }
    if (handledResponseKeys.size > 50) {
      handledResponseKeys.clear();
    }
    handledResponseKeys.add(dedupKey);

    if (notificationId) {
      Notifications.dismissNotificationAsync(notificationId).catch(() => {});
    }
    if (typeof Notifications.clearLastNotificationResponseAsync === 'function') {
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    }

    if (actionId === ACTION_HABIT_YES) {
      return;
    }
    if (actionId === ACTION_HABIT_NO) {
      onHabitNo?.();
      return;
    }

    if (kind === 'habit_daily') {
      onHabitPrompt?.();
      return;
    }

    if (kind === 'month_end_savings') {
      onNavigateWallets?.();
    } else if (
      kind === 'card_due' ||
      kind === 'sub_due' ||
      kind === 'loan_due'
    ) {
      onNavigatePlan?.();
    }
  };

  Notifications.getLastNotificationResponseAsync()
    .then((lastResponse) => {
      if (active && lastResponse) {
        handleResponse(lastResponse);
      }
    })
    .catch(() => {});

  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      if (active && response) {
        handleResponse(response);
      }
    }
  );

  return () => {
    active = false;
    subscription.remove();
  };
}
