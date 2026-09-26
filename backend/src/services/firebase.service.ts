import { env } from '../config/env';
import { logger } from '../config/logger';

let messagingApp: import('firebase-admin/app').App | null = null;

async function getApp() {
  if (!env.fcmEnabled) return null;
  if (messagingApp) return messagingApp;

  const raw = env.firebaseServiceAccount.trim();
  const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  const serviceAccount = JSON.parse(json);

  const { initializeApp, cert } = await import('firebase-admin/app');
  messagingApp = initializeApp({ credential: cert(serviceAccount) });
  return messagingApp;
}

/**
 * Sends a push notification to a batch of FCM device tokens. Invalid/expired tokens are collected
 * so the caller can prune them from the user's `UserPreferences.fcmTokens` — devices get reinstalled
 * or the app gets uninstalled, and stale tokens would otherwise accumulate forever.
 */
export async function sendPushToTokens(params: {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, string>;
}): Promise<{ sent: number; invalidTokens: string[] }> {
  const app = await getApp();
  if (!app || params.tokens.length === 0) return { sent: 0, invalidTokens: [] };

  const { getMessaging } = await import('firebase-admin/messaging');
  const messaging = getMessaging(app);

  try {
    const response = await messaging.sendEachForMulticast({
      tokens: params.tokens,
      notification: { title: params.title, body: params.body },
      data: params.data,
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    });

    const invalidTokens: string[] = [];
    response.responses.forEach((r, i) => {
      if (
        !r.success &&
        (r.error?.code === 'messaging/registration-token-not-registered' || r.error?.code === 'messaging/invalid-registration-token')
      ) {
        invalidTokens.push(params.tokens[i]);
      }
    });

    return { sent: response.successCount, invalidTokens };
  } catch (err) {
    logger.error({ err }, 'FCM push failed');
    return { sent: 0, invalidTokens: [] };
  }
}
