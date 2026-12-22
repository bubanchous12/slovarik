import { table, integer, text, json, index } from 'sdk/db';

// Слова. Удалённое слово не стирается, а получает deleted_at — его можно вернуть.
export const words = table('words', {
  id:        text('id').primaryKey(),              // "<id пользователя>:<слово строчными буквами>"
  userId:    integer('user_id').notNull(),
  w:         text('w').notNull(),                  // слово
  t:         text('t').notNull(),                  // перевод
  d:         integer('d').notNull(),               // когда добавлено, мс
  g:         json('g'),                            // id групп
  deletedAt: integer('deleted_at'),                // когда удалено, мс
}, (t) => ({
  byUser: index('idx_words_user').on(t.userId),
}));

// Одна строка на пользователя. Появляется, когда его словарь полностью перенесён.
export const users = table('users', {
  userId: integer('user_id').primaryKey(),
  groups: json('groups').notNull(),                // [{ id, n }]
  seed:   text('seed').notNull(),                  // версия добавленного базового списка
});
