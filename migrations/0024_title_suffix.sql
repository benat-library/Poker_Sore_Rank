-- 大会の称号の名前に「優勝」「準優勝」（1on1 は「決勝進出」も）を付けるか（1：付ける／0：付けない＝大会名だけ）
ALTER TABLE rankings ADD COLUMN title_suffix INTEGER NOT NULL DEFAULT 1;
ALTER TABLE tournaments ADD COLUMN title_suffix INTEGER NOT NULL DEFAULT 1;
