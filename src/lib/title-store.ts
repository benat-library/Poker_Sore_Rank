// 称号の計算結果の保存と読み出し（計算そのものは titles.ts）
// ・記録が変わる操作のあと（index.tsx のミドルウェア）に、全員分を作り直す（達成したらすぐ付く）
// ・月間リング・半期が確定した日を過ぎたら、次に画面が開かれたときに作り直す（月間王者・皆勤などは確定で決まるため。月1回）
// ・念のため週1回も作り直す（index.tsx の scheduled）
// ・作り直しに失敗したときや、計算のしかた（titles.ts の TITLE_LOGIC）を変えたときも、次に画面が開かれたときに作り直す
// ・作り直しは「始めたときの title_state」のままのときだけ書き込む。途中で別の変更が入ったら、
//   その変更のあとの作り直しに任せて、古い計算では上書きしない（同時に2つ動いても、書き込むのは片方だけ）
import { PLAYER_KEY, EVENT_KEY, ENTRY_KEY } from './keys'
import { START_CHIPS } from './rules'
import { closedOnOf, graceEndOf, latestClosedPeriod, termClosed, termOf, termRange, titleDayJst, todayJst } from './period'
import { computeTitles, needsRebuild, pickShown, usable, NO_TITLE, TITLE_LOGIC, type Title, type TitleInput, type TitleState, type RingInfo, type TermInfo } from './titles'

// 次の月（YYYY-MM）
function nextMonth(period: string): string {
  const [y, m] = period.split('-').map(Number)
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7)
}

// 次の半期（例：2026-1 → 2026-2、2026-2 → 2027-1）
function nextTerm(term: string): string {
  const [y, h] = term.split('-').map(Number)
  return h === 1 ? `${y}-2` : `${y + 1}-1`
}

// 計算に使う記録を DB から集める命令（削除済みのリング・記録・大会は除く）。結果は toTitleInput で読む
// 作り直しの他の読み出しと同じ batch に入れて、DB とのやり取りを1回で済ませるため、命令だけを返す
function titleInputStatements(db: D1Database) {
  return [
    // 月間リングの1戦（同じ日に複数行あれば合計。Rebuy は全行に入っているときだけ、最終チップは1行のときだけ使う）
    db.prepare(
      `SELECT s.ranking_id, r.period, s.played_on, ${PLAYER_KEY} AS player_key, SUM(s.amount) AS amount,
         CASE WHEN COUNT(s.rebuys) = COUNT(*) THEN SUM(s.rebuys) END AS rebuys,
         CASE WHEN COUNT(*) = 1 THEN MAX(s.final_chips) END AS final_chips
       FROM scores s JOIN rankings r ON r.id = s.ranking_id
       WHERE r.kind = 'monthly' AND r.deleted_at IS NULL AND r.period IS NOT NULL AND s.deleted_at IS NULL
       GROUP BY s.ranking_id, s.played_on, player_key`
    ),
    db.prepare("SELECT id, period FROM rankings WHERE kind = 'monthly' AND deleted_at IS NULL AND period IS NOT NULL"),
    // 始まったイベントの参加（順位が付いていない人も含む）
    db.prepare(
      `SELECT r.id, COALESCE(r.title_name, r.name) AS name, COALESCE(r.held_on, substr(r.created_at, 1, 10)) AS date, r.event_status AS status, r.title_look AS look,
         r.event_format AS format, r.title_places, r.title_suffix AS suffix, ${EVENT_KEY} AS player_key, er.place, (SELECT COUNT(*) FROM event_entries x WHERE x.ranking_id = r.id) AS players
       FROM event_entries er JOIN rankings r ON r.id = er.ranking_id
       WHERE r.kind = 'event' AND r.deleted_at IS NULL AND r.event_status IN ('running', 'finished')`
    ),
    // 組み合わせを作ったあとの 1on1 トーナメントの参加と対戦
    db.prepare(
      `SELECT t.id, COALESCE(t.title_name, t.name) AS name, COALESCE(t.held_on, substr(t.created_at, 1, 10)) AS date, t.status, t.title_look AS look, t.title_suffix AS suffix, e.id AS entry_id, ${ENTRY_KEY} AS player_key
       FROM tournament_entries e JOIN tournaments t ON t.id = e.tournament_id
       WHERE t.deleted_at IS NULL AND t.status <> 'entry'`
    ),
    db.prepare(
      `SELECT m.tournament_id, m.round, m.player1_entry_id, m.player2_entry_id, m.winner_entry_id
       FROM tournament_matches m JOIN tournaments t ON t.id = m.tournament_id
       WHERE t.deleted_at IS NULL AND t.status <> 'entry'`
    ),
    // 深夜2〜5時（日本時間）に、本人が自分で入力した記録（created_at は UTC）
    db.prepare(
      `SELECT ${PLAYER_KEY} AS player_key, MIN(substr(datetime(s.created_at, '+9 hours'), 1, 10)) AS "on"
       FROM scores s JOIN rankings r ON r.id = s.ranking_id
       WHERE r.kind = 'monthly' AND r.deleted_at IS NULL AND s.deleted_at IS NULL
         AND s.created_by IS NOT NULL AND s.created_by = s.discord_id
         AND CAST(strftime('%H', s.created_at, '+9 hours') AS INTEGER) BETWEEN 2 AND 4
       GROUP BY player_key`
    ),
    // 管理者が手で渡した称号（取り消したものは除く）
    db.prepare('SELECT id, discord_id AS player_key, kind, label, given_on AS "on" FROM manual_titles WHERE deleted_at IS NULL'),
  ]
}

// titleInputStatements の結果（同じ順の7つ）を、計算に渡す形にする
function toTitleInput(results: D1Result[], today: string): TitleInput {
  const [days, rings, events, tourEntries, tourMatches, lateNight, manual] = results

  // 月間リングの確定と、月間王者の称号を使える期間（確定した日〜翌月分が確定する前の日。確定した日に次の王者へ切り替わる）
  const cutoff = latestClosedPeriod(today)
  const ringList = (rings.results as { id: number; period: string }[]).map(
    (r): RingInfo => ({ id: r.id, period: r.period, closed: r.period <= cutoff, closed_on: closedOnOf(r.period), valid_to: graceEndOf(nextMonth(r.period)) })
  )

  // 半期の確定と、半期王者の称号を使える期間（確定した日〜次の半期が確定する前の日）
  const terms = new Map<string, string[]>()
  for (const r of ringList) terms.set(termOf(r.period), [...(terms.get(termOf(r.period)) ?? []), r.period])
  const termList = [...terms].map(([term, periods]): TermInfo => {
    const [y, h] = term.split('-')
    return {
      term,
      label: `${y}${h === '1' ? '前期' : '後期'}`,
      periods,
      closed: termClosed(term, today),
      closed_on: closedOnOf(termRange(term).to),
      valid_to: graceEndOf(termRange(nextTerm(term)).to),
    }
  })

  return {
    days: days.results as TitleInput['days'],
    rings: ringList,
    terms: termList,
    events: events.results as TitleInput['events'],
    tourEntries: tourEntries.results as TitleInput['tourEntries'],
    tourMatches: tourMatches.results as TitleInput['tourMatches'],
    lateNight: lateNight.results as TitleInput['lateNight'],
    manual: manual.results as TitleInput['manual'],
    startChips: START_CHIPS,
    settledBefore: today,
  }
}

// 作り直しの状態を読む命令
const stateStatement = (db: D1Database) => db.prepare('SELECT version, built_version, built_logic, built_on FROM title_state WHERE id = 1')

// 全員分の称号を作り直す。変わった人の行だけ書き込む
// bump：記録が変わったあと（version を1つ増やしてから作り直す）
// DB とのやり取りは、読み出し（version を増やす命令も同じ batch に入れる）と書き込みの2回だけ
// today：称号の計算に使う「今日」（titleDayJst。日本時間の朝6時に日付が変わる）。リングの確定と、順位が決まった戦の区切りに使う
export async function rebuildTitles(db: D1Database, today = titleDayJst(), { bump = false } = {}) {
  const reads = await db.batch([
    ...(bump ? [db.prepare('UPDATE title_state SET version = version + 1 WHERE id = 1')] : []),
    stateStatement(db),
    db.prepare('SELECT player_key, titles FROM player_titles'),
    db.prepare('SELECT discord_id, username FROM users'),
    ...titleInputStatements(db),
  ])
  const [stateResult, current, users, ...inputResults] = bump ? reads.slice(1) : reads
  const state = stateResult.results[0] as TitleState | undefined
  if (!state) return
  const input = toTitleInput(inputResults, today)
  const next = new Map([...computeTitles(input)].map(([key, list]) => [key, JSON.stringify(list)]))
  const old = new Map((current.results as { player_key: string; titles: string }[]).map((r) => [r.player_key, r.titles]))

  // 変わった人・いなくなった人をまとめる
  const changed: Record<string, string> = {}
  for (const [key, json] of next) if (old.get(key) !== json) changed[key] = json
  const removed = [...old.keys()].filter((key) => !next.has(key))

  // 操作履歴に残す「称号を手に入れた・外れた」（人ごとに、前の一覧と今の一覧をくらべる）
  // いちばん最初の作り直しだけは、全員の今ある称号が一度に増えるので、1行のまとめにする
  const userName = new Map((users.results as { discord_id: string; username: string }[]).map((u) => [u.discord_id, u.username]))
  const nameOf = (key: string) => (key.startsWith('name:') ? key.slice(5) : userName.get(key) ?? key)
  const logs: { action: string; before: string | null; after: string | null }[] = []
  if (state.built_on === '') {
    const total = [...next.values()].reduce((n, json) => n + parseTitles(json).length, 0)
    logs.push({ action: 'create', before: null, after: JSON.stringify({ auto: true, intro: true, players: next.size, titles: total }) })
  } else {
    for (const key of new Set([...Object.keys(changed), ...removed])) {
      const before = parseTitles(old.get(key) ?? '[]')
      const after = parseTitles(next.get(key) ?? '[]')
      const had = new Set(before.map((t) => t.key))
      const has = new Set(after.map((t) => t.key))
      for (const t of after) if (!had.has(t.key)) logs.push({ action: 'create', before: null, after: JSON.stringify({ auto: true, user: nameOf(key), key: t.key, label: t.label, cond: t.cond }) })
      for (const t of before) if (!has.has(t.key)) logs.push({ action: 'delete', before: JSON.stringify({ auto: true, user: nameOf(key), key: t.key, label: t.label, cond: t.cond }), after: null })
    }
  }

  // 書き込みは、人数によらず4件の命令にまとめる（Cloudflare の無料プランは、1回の処理で DB に送れる命令が50件まで）
  // どの命令も、作り直しの状態が読んだときのままのときだけ書き込む（WHERE で確かめる。1つの batch は全部成功か全部失敗）
  // ・途中で記録が変わった（version が増えた）：古い計算で上書きせず、その変更のあとの作り直しに任せる
  // ・同時に動いた別の作り直しが先に書き込んだ（built_ が変わった）：同じ内容なので書かない（操作履歴が二重にならないように）
  const unchanged = 'EXISTS (SELECT 1 FROM title_state WHERE id = 1 AND version = ? AND built_version = ? AND built_logic = ? AND built_on = ?)'
  const guard = [state.version, state.built_version, state.built_logic, state.built_on]
  const now = new Date().toISOString()
  await db.batch([
    db.prepare(
      `INSERT INTO player_titles (player_key, titles, updated_at)
       SELECT j.key, j.value, ? FROM json_each(?) j WHERE ${unchanged}
       ON CONFLICT(player_key) DO UPDATE SET titles = excluded.titles, updated_at = excluded.updated_at`
    ).bind(now, JSON.stringify(changed), ...guard),
    db.prepare(`DELETE FROM player_titles WHERE player_key IN (SELECT value FROM json_each(?)) AND ${unchanged}`).bind(JSON.stringify(removed), ...guard),
    // 操作履歴（操作した人は「自動」）
    db.prepare(
      `INSERT INTO audit_logs (actor_discord_id, action, target_type, target_id, before_json, after_json, created_at)
       SELECT '自動', json_extract(j.value, '$.action'), 'title', NULL, json_extract(j.value, '$.before'), json_extract(j.value, '$.after'), ?
       FROM json_each(?) j WHERE ${unchanged}`
    ).bind(now, JSON.stringify(logs), ...guard),
    // 状態の更新は最後（ここで built_ が変わるので、これより前の命令の確かめに影響しない）
    db.prepare(`UPDATE title_state SET built_version = ?, built_logic = ?, built_on = ? WHERE id = 1 AND ${unchanged}`).bind(state.version, TITLE_LOGIC, today, ...guard),
  ])
}

// 記録が変わったあとの作り直し（version を増やしてから作り直す）
export async function refreshTitlesAfterWrite(db: D1Database) {
  await rebuildTitles(db, titleDayJst(), { bump: true })
}

export type ShownTitle = { title: Title | null; plate: string | null }

// 表示用：称号かネームプレートを選んでいる人の「表示する称号」と「ネームプレート」
// 持っている称号の一覧は読まず、選んでいる1つだけを DB の中で取り出して受け取る
// 作り直しが必要なとき（needsRebuild）は、作り直しを予約する（schedule に渡す。表示は今ある結果のまま返す）
export async function loadShownTitles(db: D1Database, schedule?: (task: Promise<unknown>) => void, today = todayJst()) {
  const [chosen, stateResult] = await db.batch([
    db.prepare(
      `SELECT u.discord_id AS player_key, u.plate,
         (SELECT j.value FROM player_titles pt, json_each(pt.titles) j
          WHERE pt.player_key = u.discord_id AND json_extract(j.value, '$.key') = u.shown_title LIMIT 1) AS title
       FROM users u
       WHERE (u.shown_title IS NOT NULL AND u.shown_title <> ?) OR u.plate IS NOT NULL`
    ).bind(NO_TITLE),
    stateStatement(db),
  ])
  const state = stateResult.results[0] as TitleState | undefined
  // 称号の「今日」（朝6時に変わる）が最後の作り直しより進んでいたら作り直す（前の日の戦の順位が決まる。確定日もここで拾う）
  const day = titleDayJst()
  if (state && schedule && needsRebuild(state, day)) schedule(rebuildTitles(db, day))

  const map = new Map<string, ShownTitle>()
  for (const row of chosen.results as { player_key: string; plate: string | null; title: string | null }[]) {
    const title = row.title ? parseTitle(row.title) : null
    map.set(row.player_key, { title: title && usable(title, today) ? title : null, plate: row.plate })
  }
  return map
}

// 1人分：持っている称号すべて（今使えるか付き）と、選んでいる表示
export async function loadPlayerTitles(db: D1Database, playerKey: string, today = todayJst()) {
  const [titles, user] = await db.batch([
    db.prepare('SELECT titles FROM player_titles WHERE player_key = ?').bind(playerKey),
    db.prepare('SELECT shown_title, plate FROM users WHERE discord_id = ?').bind(playerKey),
  ])
  const list = parseTitles((titles.results[0] as { titles: string } | undefined)?.titles ?? '[]')
  const u = user.results[0] as { shown_title: string | null; plate: string | null } | undefined
  const choice = u?.shown_title ?? null
  return {
    titles: list.map((t) => ({ ...t, usable: usable(t, today) })),
    choice,
    plate: u?.plate ?? null,
    shown: pickShown(list, choice, today),
  }
}

// 保存した称号1つ分の JSON を読む（壊れていたら null）
function parseTitle(json: string): Title | null {
  try {
    const title = JSON.parse(json)
    return title && typeof title === 'object' && typeof title.key === 'string' ? title : null
  } catch {
    return null
  }
}

// 保存した JSON を読む（壊れていたら空）
function parseTitles(json: string): Title[] {
  try {
    const list = JSON.parse(json)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

// 行（player_key を持つもの）に、表示する称号とネームプレートを足す
export function withTitles<T extends { player_key: string }>(rows: T[], shown: Map<string, ShownTitle>) {
  return rows.map((row) => ({ ...row, title: shown.get(row.player_key)?.title ?? null, plate: shown.get(row.player_key)?.plate ?? null }))
}

// ---- 称号のお知らせ（ポップ） ----

// その人にまだ見せていない「手に入れた称号」と「外れた称号」
// intro：これまで一度も見せていない（称号の機能が始まって最初）。snapshot：今の称号のキー（見たと伝えるときに送り返してもらう）
export async function loadTitleNews(db: D1Database, discordId: string) {
  const [titles, user] = await db.batch([
    db.prepare('SELECT titles FROM player_titles WHERE player_key = ?').bind(discordId),
    db.prepare('SELECT title_seen FROM users WHERE discord_id = ?').bind(discordId),
  ])
  const current = parseTitles((titles.results[0] as { titles: string } | undefined)?.titles ?? '[]')
  const seenJson = (user.results[0] as { title_seen: string | null } | undefined)?.title_seen ?? null
  const snapshot = current.map((t) => t.key)
  if (seenJson === null) {
    // まだ称号がない人は、お知らせなしで「見た」ことにしておく（次に取った称号は、ふつうのお知らせで出す）
    if (current.length === 0) await db.prepare("UPDATE users SET title_seen = '[]' WHERE discord_id = ?").bind(discordId).run()
    return { intro: true, gained: current, lost: [] as Title[], snapshot }
  }
  const seen = parseTitles(seenJson)
  const seenKeys = new Set(seen.map((t) => t.key))
  const nowKeys = new Set(snapshot)
  return {
    intro: false,
    gained: current.filter((t) => !seenKeys.has(t.key)),
    lost: seen.filter((t) => !nowKeys.has(t.key)),
    snapshot,
  }
}

// お知らせを見た：見せた時点の称号（snapshot のキー）を「見た」として残す
// 見せたあとに増えた称号はキーに入っていないので、次のお知らせで出る
export async function saveTitleSeen(db: D1Database, discordId: string, keys: string[]) {
  const row = await db.prepare('SELECT titles FROM player_titles WHERE player_key = ?').bind(discordId).first<{ titles: string }>()
  const shown = new Set(keys)
  const seen = parseTitles(row?.titles ?? '[]').filter((t) => shown.has(t.key))
  await db.prepare('UPDATE users SET title_seen = ? WHERE discord_id = ?').bind(JSON.stringify(seen), discordId).run()
}
