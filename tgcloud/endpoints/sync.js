import { db, EndpointError } from 'sdk';
import { and, eq, inArray, sql } from 'sdk/db';
import { words, users } from '../schema.js';
import { requireUser } from '../lib/access.js';

const CHUNK = 50;          // у одного запроса SQLite ограничено число параметров
const MAX_ITEMS = 500;
const bad = what => { throw new EndpointError('Неверные данные: ' + what, { code: 'BAD_INPUT' }); };
const isText = (s, max) => typeof s === 'string' && s.trim() !== '' && s.length <= max;
const rowId = (userId, w) => userId + ':' + w.trim().toLowerCase();

// Сохраняет только изменения: up — добавленные и исправленные слова, del — удалённые,
// meta — группы и версия базового списка, init — первый перенос (имеющееся не перезаписываем).
export default async function ({ up = [], del = [], meta = null, init = false }, ctx) {
  const userId = requireUser(ctx);
  // сначала проверяем всё, потом пишем
  if (!Array.isArray(up) || !Array.isArray(del) || up.length > MAX_ITEMS || del.length > MAX_ITEMS) bad('список слов');
  for (const x of up) {
    if (!x || !isText(x.w, 1000) || !isText(x.t, 5000) || !Number.isSafeInteger(x.d)) bad('слово');
    if (!Array.isArray(x.g) || x.g.length > 100 || !x.g.every(i => isText(i, 40))) bad('группы слова');
  }
  if (!del.every(w => isText(w, 1000))) bad('удаляемое слово');
  if (meta && (!Array.isArray(meta.groups) || meta.groups.length > 100 || typeof meta.seed !== 'string'
    || !meta.groups.every(g => g && isText(g.id, 40) && isText(g.n, 100)))) bad('группы');

  for (let i = 0; i < up.length; i += CHUNK) {
    const q = db.insert(words).values(up.slice(i, i + CHUNK).map(x => (
      { id: rowId(userId, x.w), userId, w: x.w, t: x.t, d: x.d, g: x.g, deletedAt: null })));
    await (init ? q.onConflictDoNothing({ target: words.id }) : q.onConflictDoUpdate({
      target: words.id,
      set: { w: sql`excluded.w`, t: sql`excluded.t`, d: sql`excluded.d`, g: sql`excluded.g`, deletedAt: sql`NULL` },
    })).run();
  }
  for (let i = 0; i < del.length; i += CHUNK) {
    await db.update(words).set({ deletedAt: Date.now() })
      .where(and(eq(words.userId, userId), inArray(words.id, del.slice(i, i + CHUNK).map(w => rowId(userId, w))))).run();
  }
  // последним: эта строка означает, что словарь готов
  if (meta) {
    const row = { groups: meta.groups.map(g => ({ id: g.id, n: g.n })), seed: meta.seed };
    const q = db.insert(users).values({ userId, ...row });
    await (init ? q.onConflictDoNothing({ target: users.userId })
                : q.onConflictDoUpdate({ target: users.userId, set: row })).run();
  }
  return { saved: up.length, deleted: del.length };
}
