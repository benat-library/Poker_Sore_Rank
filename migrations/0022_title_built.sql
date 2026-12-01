-- 称号の作り直しの状態に、最後に作り直したときの version と計算のしかた（src/lib/titles.ts の TITLE_LOGIC）を足す
-- version と built_version がずれていたら（作り直しが途中で失敗したら）、次に画面が開かれたときに作り直す
-- built_logic が今の TITLE_LOGIC と違ったら（計算のしかたを変えて本番に出したら）、同じく作り直す
ALTER TABLE title_state ADD COLUMN built_version INTEGER NOT NULL DEFAULT -1;
ALTER TABLE title_state ADD COLUMN built_logic INTEGER NOT NULL DEFAULT 0;
