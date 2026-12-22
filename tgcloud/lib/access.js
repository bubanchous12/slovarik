import { EndpointError } from 'sdk';

// Telegram ID тех, кому можно открывать словарь. У каждого свой отдельный словарь.
export const ALLOWED_IDS = [846296081, 1429421610];

// Возвращает ID пользователя, подтверждённый Telegram, или отказывает.
export function requireUser(ctx) {
  const id = ctx.initData?.user?.id;
  if (!ALLOWED_IDS.includes(id)) throw new EndpointError('Доступ закрыт', { code: 'FORBIDDEN' });
  return id;
}
