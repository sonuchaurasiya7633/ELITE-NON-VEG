import { AutomationLogModel, AutomationRuleModel, NotificationModel, PushDeviceModel, UserModel } from '../database/models/index.js';
import { emitRealtime } from '../events/socket.js';
import { isFirebaseAdminConfigured, sendFcmPushBatch } from '../modules/platform/firebaseService.js';

export async function triggerAutomationEvent(
  triggerEvent: string,
  payload: { entityId?: string; recipient?: string; userId?: string; summary?: string; meta?: Record<string, unknown> }
): Promise<void> {
  try {
    const rules = await AutomationRuleModel.find({ triggerEvent, isEnabled: true });
    for (const rule of rules) {
      await AutomationLogModel.create({
        ruleCode: rule.code,
        triggerEvent,
        entityId: payload.entityId,
        status: 'SUCCESS',
        message: payload.summary || `Executed ${rule.name}`,
        payload: payload.meta,
      });

      if (rule.channel && ['WHATSAPP', 'SMS', 'EMAIL', 'IN_APP', 'WEB_PUSH', 'MOBILE_PUSH'].includes(rule.channel)) {
        const bodyText = payload.summary || rule.templateBody || `Event ${triggerEvent} triggered`;
        let deliveryStatus: 'QUEUED' | 'SENT' | 'FAILED' = 'QUEUED';
        let errorMessage: string | undefined;

        if ((rule.channel === 'WEB_PUSH' || rule.channel === 'MOBILE_PUSH') && isFirebaseAdminConfigured()) {
          try {
            let tokens: string[] = [];
            if (payload.userId) {
              const user = await UserModel.findById(payload.userId).select('fcmTokens communicationPrefs').lean();
              if (user?.communicationPrefs?.push !== false && user?.fcmTokens?.length) {
                tokens = user.fcmTokens;
              }
            } else {
              const devices = await PushDeviceModel.find({ isActive: true }).select('token').limit(50).lean();
              tokens = devices.map((d) => d.token);
            }

            if (tokens.length > 0) {
              const pushResult = await sendFcmPushBatch({
                tokens,
                title: rule.name,
                body: bodyText,
                url: '/',
                data: { triggerEvent, entityId: String(payload.entityId || '') },
              });
              if (pushResult.invalidTokens.length > 0) {
                await PushDeviceModel.updateMany({ token: { $in: pushResult.invalidTokens } }, { isActive: false });
                await UserModel.updateMany({}, { $pull: { fcmTokens: { $in: pushResult.invalidTokens } } });
              }
              deliveryStatus = pushResult.sent > 0 ? 'SENT' : 'FAILED';
            }
          } catch (pushErr) {
            deliveryStatus = 'FAILED';
            errorMessage = pushErr instanceof Error ? pushErr.message : 'FCM push failed';
          }
        }

        await NotificationModel.create({
          userId: payload.userId,
          channel: rule.channel,
          eventType: triggerEvent,
          recipient: payload.recipient,
          title: rule.name,
          body: bodyText,
          status: deliveryStatus,
          ...(errorMessage ? { errorMessage } : {}),
        });
      }

      rule.lastTriggeredAt = new Date();
      rule.runCount = (rule.runCount || 0) + 1;
      await rule.save();
    }

    emitRealtime('automation:triggered', { triggerEvent, entityId: payload.entityId }, 'admin');
  } catch (err) {
    console.error('[AUTOMATION] Failed executing trigger:', triggerEvent, err);
  }
}
