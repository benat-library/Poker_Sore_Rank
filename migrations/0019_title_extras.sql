-- 管理者が手で渡す称号（ロイヤルフラッシュ・特別賞）と、ユニーク称号に入れる大会名

-- 手で渡した称号。kind：royal（ロイヤルフラッシュ）／special（特別賞。文字は label）。given_on：渡した日（チケットの半券に刷る年月）
-- 取り消しは論理削除（deleted_at）
CREATE TABLE manual_titles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  label TEXT NOT NULL,
  given_on TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  deleted_at TEXT,
  deleted_by TEXT,
  FOREIGN KEY (discord_id) REFERENCES users(discord_id)
);
CREATE INDEX idx_manual_titles_user ON manual_titles(discord_id);

-- 優勝・ファイナリストの称号に入れる大会名（NULL なら大会名をそのまま使う。例：「2026 初心者リング1st」→「初心者リング1st」）
ALTER TABLE rankings ADD COLUMN title_name TEXT;
ALTER TABLE tournaments ADD COLUMN title_name TEXT;
