import { db } from 'sdk';
import { eq } from 'sdk/db';
import { words, users } from '../schema.js';
import { requireUser } from '../lib/access.js';

const DAY = 86400000;
const pack = r => ({ w: r.w, t: r.t, d: r.d, g: r.g || [] });

// Словарь пользователя. ready: false — перенос из старого хранилища ещё не закончен.
export default async function (input, ctx) {
  const userId = requireUser(ctx);
  const me = await db.select().from(users).where(eq(users.userId, userId)).get();
  const rows = await db.select().from(words).where(eq(words.userId, userId)).all();
  const live = rows.filter(r => r.deletedAt == null), gone = rows.filter(r => r.deletedAt != null);
  // если словарь пуст, отдаём и то, что удалили последним (за сутки до последнего удаления)
  const last = gone.reduce((m, r) => Math.max(m, r.deletedAt), 0);
  return {
    ready: !!me,
    groups: me?.groups ?? null,
    seed: me?.seed ?? null,
    words: live.map(pack),
    trash: live.length ? [] : gone.filter(r => r.deletedAt > last - DAY).map(pack),
  };
}
