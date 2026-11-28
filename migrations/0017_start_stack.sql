-- スタートスタック（最初に配るチップ数）。ブラインドストラクチャーの「1レベル ◯分」の右端に出す。NULL なら出さない
ALTER TABLE rankings ADD COLUMN start_stack INTEGER;
ALTER TABLE tournaments ADD COLUMN start_stack INTEGER;
