-- 大会の称号の型（優勝・準優勝の札の見た目）。NULL なら決まった型（イベントは normal、1on1 は vs-red）
-- 型の一覧は src/lib/titles.ts の CUP_TYPES
ALTER TABLE rankings ADD COLUMN title_look TEXT;
ALTER TABLE tournaments ADD COLUMN title_look TEXT;
