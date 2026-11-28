// 同じ人の判定に使うキー（SQL の式）。Discord とひも付いた記録は Discord ID、まだの記録は名前で判定する
// 表示名は、ひも付いていれば最新の Discord ユーザー名、まだなら入力時の名前
export const PLAYER_KEY = "COALESCE(s.discord_id, 'name:' || s.user_name)"
export const PLAYER_NAME = 'COALESCE(u.username, s.user_name)'
// イベントの参加（event_entries er）と、トーナメントの参加（tournament_entries e）で同じ人を判定するキー
export const EVENT_KEY = "COALESCE(er.discord_id, 'name:' || er.user_name)"
export const ENTRY_KEY = "COALESCE(e.discord_id, 'name:' || e.user_name)"
