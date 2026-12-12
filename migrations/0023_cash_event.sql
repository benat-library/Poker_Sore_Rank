-- イベントにキャッシュゲーム形式を足す。あわせて、優勝・準優勝の称号を何位まで渡すかを選べるようにする

-- 形式（tourney：トーナメント。飛んだ順に順位が決まる／cash：キャッシュゲーム。最終チップと Rebuy 回数から Score を出し、管理者の確定で順位が決まる）
ALTER TABLE rankings ADD COLUMN event_format TEXT NOT NULL DEFAULT 'tourney';
-- 称号を渡す順位（1：優勝だけ／2：準優勝まで）
ALTER TABLE rankings ADD COLUMN title_places INTEGER NOT NULL DEFAULT 2;

-- キャッシュゲームの参加者の最終チップと Rebuy 回数（開催中は暫定。トーナメントでは NULL のまま）
ALTER TABLE event_entries ADD COLUMN final_chips INTEGER;
ALTER TABLE event_entries ADD COLUMN rebuys INTEGER;

-- 順位の重複を止める索引は、トーナメントの参加者（最終チップが NULL）だけにかける
-- キャッシュゲームは Score が同じなら同じ順位になるため（例：1位, 2位, 2位, 4位）
DROP INDEX idx_event_entries_place;
CREATE UNIQUE INDEX idx_event_entries_place ON event_entries(ranking_id, place) WHERE place IS NOT NULL AND final_chips IS NULL;
