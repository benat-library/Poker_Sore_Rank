-- 称号とネームプレート
-- 称号は記録から計算し直すもの。ここには計算結果を1人1行（JSON）で置いておくだけ（src/lib/title-store.ts が作り直す）
CREATE TABLE player_titles (
  player_key TEXT PRIMARY KEY,   -- 人の判定キー（ひも付いていれば Discord ID、まだなら 'name:名前'）
  titles TEXT NOT NULL,          -- 持っている称号の一覧（JSON）
  updated_at TEXT NOT NULL
);

-- 作り直しの状態（1行だけ）
-- version：記録が変わるたびに1つ増やす。作り直しは、始めたときと version が同じときだけ書き込む（古い計算で上書きしないため）
-- built_on：最後に作り直した日（日本時間）。そのあとに月間リングの確定日が来ていたら作り直す（月間王者・皆勤などは確定で決まるため）
CREATE TABLE title_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL DEFAULT 0,
  built_on TEXT NOT NULL DEFAULT ''
);
INSERT INTO title_state (id) VALUES (1);

-- 本人が選んだ表示（shown_title：NULL なら自動、'none' なら付けない、それ以外は称号のキー。plate：NULL ならなし）
ALTER TABLE users ADD COLUMN shown_title TEXT;
ALTER TABLE users ADD COLUMN plate TEXT;
