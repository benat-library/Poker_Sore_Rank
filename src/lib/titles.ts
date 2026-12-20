// 称号の定義と判定（DB を使わない計算だけ。テストは tests/titles.test.ts）
// 称号は保存した「もらった記録」ではなく、いつも今の記録から計算し直す（記録が直されたら称号も外れる）
// このファイルは他のファイルを import しない（node --test でそのまま動かすため）。日付や確定の判定は呼ぶ側で済ませて渡す

// ---- 判定に使う記録 ----

// 月間リングの1戦（ある人のある日の記録）
export type DayRow = {
  ranking_id: number
  period: string // YYYY-MM
  played_on: string // YYYY-MM-DD
  player_key: string
  amount: number
  rebuys: number | null // 取り込んだ過去の記録など、分からなければ null
  final_chips: number | null
}

// 月間リング（closed：確定しているか、closed_on：確定した日、valid_to：月間王者の称号を使える最後の日＝翌月分が確定する前の日）
export type RingInfo = { id: number; period: string; closed: boolean; closed_on: string; valid_to: string }

// 半期（label：例「2026前期」、periods：含む年月、valid_to：半期王者の称号を使える最後の日＝次の半期が確定する前の日）
export type TermInfo = { term: string; label: string; periods: string[]; closed: boolean; closed_on: string; valid_to: string }

// イベントの参加（place：順位。トーナメントは飛ぶまで、キャッシュゲームは確定するまで null。players：参加人数）
// format：tourney（トーナメント）か cash（キャッシュゲーム）。title_places：称号を渡す順位（0 なら称号なし、1 なら優勝だけ、2 なら準優勝まで）。どちらも書かなければ tourney・2
// suffix：称号の名前に「優勝」「準優勝」を付けるか（0 なら大会名だけ。書かなければ付ける）
export type EventEntry = { id: number; name: string; date: string; status: string; player_key: string; place: number | null; players: number; look: string | null; format?: string; title_places?: number; suffix?: number }

// 1on1 トーナメントの参加と対戦
export type TourEntry = { id: number; name: string; date: string; status: string; entry_id: number; player_key: string; look: string | null; suffix?: number }

// 大会の称号の名前（suffix が 0 なら大会名だけ。優勝と準優勝は札の色で分かる）
const cupLabel = (name: string, word: string, suffix?: number) => (suffix === 0 ? name : `${name} ${word}`)
export type TourMatch = { tournament_id: number; round: number; player1_entry_id: number | null; player2_entry_id: number | null; winner_entry_id: number | null }

export type TitleInput = {
  days: DayRow[]
  rings: RingInfo[]
  terms: TermInfo[]
  events: EventEntry[]
  tourEntries: TourEntry[]
  tourMatches: TourMatch[]
  // 深夜2〜5時（日本時間）に本人が Score を入力した最初の日
  lateNight: { player_key: string; on: string }[]
  // 管理者が手で渡した称号（kind：royal はロイヤルフラッシュ、special は特別賞）
  manual: { id: number; player_key: string; kind: string; label: string; on: string }[]
  startChips: number
  // この日（YYYY-MM-DD）より前の戦だけ、1戦ごとの順位で決まる称号に数える（入力の途中で、先に入れた人が1位になるのを防ぐ）
  settledBefore: string
}

// ---- 称号 ----

// 札の型（デザイン）。metal：勝ちの段、wa：参加の段、ribbon：偉業、prism：特別な3つ、wappen：続けて出る、
// neon：月間1位の回数、sash：期間限定、ticket：イベント・1on1（ユニーク）、dot：ネタ枠
export type Family = 'metal' | 'wa' | 'ribbon' | 'prism' | 'wappen' | 'neon' | 'sash' | 'ticket' | 'dot' | 'vs' | 'plaque' | 'pennant' | 'medal' | 'noshi'

export type Title = {
  key: string // 称号を見分けるキー（例：win:5、ring-king:2026-10）
  label: string // 札に書く文字
  family: Family
  look: string // 色の組（型ごと）
  icon: string // アイコンの名前
  seal?: string // 和の勝負札の判子の字
  sub?: string // カジノメタルの英字
  ym?: [string, string] // チケットの半券に刷る年と月
  rank?: 1 | 2 // 大会の称号：優勝は1、準優勝は2（金と銀で見た目を分ける）
  cond: string // 取った条件（マイページで見せる）
  weight: number // 自動で選ぶときの格（大きいほど上）
  on: string // 取った日（YYYY-MM-DD）
  from?: string // 期間限定：使える最初の日
  to?: string // 期間限定：使える最後の日
}

// 勝ちの段（1戦ごとの1位の回数。カジノメタル）
export const WIN_STEPS = [
  { n: 1, label: '初勝利', look: 'bronze', icon: 'cards', sub: 'FIRST WIN', weight: 20 },
  { n: 5, label: '勝負師', look: 'silver', icon: 'chip', sub: 'GAMBLER', weight: 30 },
  { n: 15, label: 'ハスラー', look: 'green', icon: 'diamond', sub: 'HUSTLER', weight: 45 },
  { n: 30, label: 'シャーク', look: 'blue', icon: 'fin', sub: 'SHARK', weight: 60 },
  { n: 50, label: 'キング', look: 'king', icon: 'crown', sub: 'KING', weight: 70 },
]

// 参加の段（月間リングの参加回数。和の勝負札）
export const PLAY_STEPS = [
  { n: 1, label: 'ルーキー', look: 'paper', seal: '初', weight: 10 },
  { n: 10, label: 'レギュラー', look: 'indigo', seal: '通', weight: 28 },
  { n: 30, label: '常連', look: 'vermilion', seal: '常', weight: 43 },
  { n: 60, label: '古株', look: 'goldleaf', seal: '古', weight: 58 },
  { n: 100, label: '部室の主', look: 'sumi', seal: '主', weight: 68 },
]

// 続けて出る（その月の開催日すべてに出た月が続く。刺繍ワッペン）
export const ATTEND_STEPS = [
  { n: 3, label: '三か月皆勤', look: 'green', icon: 'cal', weight: 40 },
  { n: 6, label: '半年皆勤', look: 'navy', icon: 'cal', weight: 41 },
  { n: 12, label: '年間皆勤', look: 'red', icon: 'trophy', weight: 42 },
]

// 月間リングの確定1位の回数（ネオンサイン）
export const RING_WIN_STEPS = [
  { n: 3, label: '月間三冠', look: 'cyan', weight: 80 },
  { n: 5, label: '月間五冠', look: 'pink', weight: 81 },
  { n: 10, label: '月間十冠', look: 'yellow', weight: 82 },
]

// 通算 Score の称号（+1000・−1000 は華やかリボン、+3000・−3000 はプリズム）
export const TOTAL_PLUS = [
  { n: 1000, key: 'rich', label: '成金', family: 'ribbon' as const, look: 'bronze', icon: 'coin', weight: 52 },
  { n: 3000, key: 'tycoon', label: '大富豪', family: 'prism' as const, look: 'gold', icon: 'gem', weight: 97 },
]
export const TOTAL_MINUS = [
  { n: 1000, key: 'patron-s', label: 'お得意様', family: 'ribbon' as const, look: 'rose', icon: 'gift', weight: 51 },
  { n: 3000, key: 'patron', label: 'パトロン', family: 'prism' as const, look: 'rose', icon: 'crown', weight: 96 },
]

// 単色のネームプレート（tone：dark は白い文字、light は黒い文字）
export const PLATES = [
  { key: 'felt', name: '緑', tone: 'dark' },
  { key: 'enji', name: '赤', tone: 'dark' },
  { key: 'ai', name: '青', tone: 'dark' },
  { key: 'sumi', name: '黒', tone: 'dark' },
  { key: 'shikon', name: '紫', tone: 'dark' },
  { key: 'seiji', name: '青緑', tone: 'dark' },
  { key: 'yuyake', name: 'オレンジ', tone: 'dark' },
  { key: 'yozora', name: '紺', tone: 'dark' },
  { key: 'kin', name: '金', tone: 'light' },
  { key: 'gin', name: '銀', tone: 'light' },
  { key: 'sakura', name: 'ピンク', tone: 'light' },
  { key: 'wakakusa', name: '黄緑', tone: 'light' },
] as const

export const NO_TITLE = 'none' // 「付けない」を選んだとき

// 計算のしかた（称号の条件や期間など）を変えたら1つ増やす。本番に出すと、次に画面が開かれたときに全員分を自動で作り直す
export const TITLE_LOGIC = 5

// 作り直しの状態（title_state の1行）
// version：記録が変わるたびに増える。built_version・built_logic・built_on：最後に作り直したときの version・TITLE_LOGIC・日付
export type TitleState = { version: number; built_version: number; built_logic: number; built_on: string }

// 作り直しが必要か。記録が変わったのに作り直せていない（途中で失敗した）、計算のしかたが変わった、最後の作り直しのあとに日が変わった、のどれか
// day：称号の計算に使う「今日」（period.ts の titleDayJst）。日が変わったら作り直す（前の日の戦の順位が決まり、確定日も来るため）
export function needsRebuild(state: TitleState, day: string): boolean {
  return state.built_version !== state.version || state.built_logic !== TITLE_LOGIC || state.built_on < day
}

// 大会の称号の型（大会ごとに、作るときに選ぶ。どの型も優勝と準優勝の見た目を1組ずつ持つ）
// family：札の描き方、key：大会に保存する値（rankings.title_look・tournaments.title_look）
export const CUP_TYPES = [
  { key: 'normal', name: 'チケット（ノーマル）', family: 'ticket' },
  { key: 'sakura', name: 'チケット（桜）', family: 'ticket' },
  { key: 'hanabi', name: 'チケット（花火）', family: 'ticket' },
  { key: 'momiji', name: 'チケット（紅葉）', family: 'ticket' },
  { key: 'yuki', name: 'チケット（雪）', family: 'ticket' },
  { key: 'trump', name: 'チケット（トランプ）', family: 'ticket' },
  { key: 'navy-stripe', name: 'チケット（紺ストライプ）', family: 'ticket' },
  { key: 'xmas', name: 'チケット（クリスマス）', family: 'ticket' },
  { key: 'vs-red', name: '対戦チケット（赤）', family: 'vs' },
  { key: 'vs-navy', name: '対戦チケット（紺）', family: 'vs' },
  { key: 'vs-green', name: '対戦チケット（緑）', family: 'vs' },
  { key: 'vs-purple', name: '対戦チケット（紫）', family: 'vs' },
  { key: 'plaque', name: '銘板', family: 'plaque' },
  { key: 'pennant', name: 'ペナント', family: 'pennant' },
  { key: 'medal', name: 'メダル', family: 'medal' },
  { key: 'noshi', name: '祝儀袋（お正月）', family: 'noshi' },
] as const
// 型を選ばなかったときの型
export const DEFAULT_EVENT_LOOK = 'normal'
export const DEFAULT_TOUR_LOOK = 'vs-red'

// 大会の型のキーが正しいか
export function isCupType(key: unknown): key is (typeof CUP_TYPES)[number]['key'] {
  return typeof key === 'string' && CUP_TYPES.some((t) => t.key === key)
}

// 大会の称号の札の family と look（型が消えた・不正なときは決まった型）
function cupLook(look: string | null, fallback: string): { family: Family; look: string } {
  const t = CUP_TYPES.find((x) => x.key === look) ?? CUP_TYPES.find((x) => x.key === fallback)!
  return { family: t.family, look: t.key }
}

// ---- 計算の部品 ----

// 文字列の比較（日付・年月・キーのような ASCII だけの文字列に使う。localeCompare より速い）
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

// 日付（YYYY-MM-DD）を通し番号の日数にする（日付の差を出すため）
function dayNumber(date: string): number {
  return Math.round(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 86400000)
}

// ゾロ目（3桁以上で、すべて同じ数字）
export function isRepdigit(n: number): boolean {
  if (!Number.isInteger(n) || n < 111) return false
  const s = String(n)
  return [...s].every((ch) => ch === s[0])
}

// 条件に合う出来事が続いた長さが n に届いた最初の日（届かなければ null）
function streakReached(list: { ok: boolean; on: string }[], n: number): string | null {
  let run = 0
  for (const item of list) {
    run = item.ok ? run + 1 : 0
    if (run >= n) return item.on
  }
  return null
}

// 同じ順位の決め方（同点は同順位。例：1位, 2位, 2位, 4位）で、値の大きい順に順位を付ける
function rankBy<T>(rows: T[], value: (row: T) => number): Map<T, number> {
  const ranks = new Map<T, number>()
  for (const row of rows) ranks.set(row, 1 + rows.filter((other) => value(other) > value(row)).length)
  return ranks
}

const groupBy = <T, K>(rows: T[], key: (row: T) => K) => {
  const map = new Map<K, T[]>()
  for (const row of rows) {
    const k = key(row)
    const list = map.get(k)
    if (list) list.push(row)
    else map.set(k, [row])
  }
  return map
}

// ---- 全員分の称号を計算する ----

type Game = DayRow & { rank: number; top: number }

export function computeTitles(input: TitleInput): Map<string, Title[]> {
  const out = new Map<string, Title[]>()
  const add = (player: string, title: Title) => {
    const list = out.get(player)
    if (list) list.push(title)
    else out.set(player, [title])
  }

  // 1戦ごとの順位（同じリング・同じ日の Score で順位を付ける）
  const games: Game[] = []
  for (const rows of groupBy(input.days, (d) => `${d.ranking_id}|${d.played_on}`).values()) {
    const ranks = rankBy(rows, (r) => r.amount)
    const top = Math.max(...rows.map((r) => r.amount))
    for (const row of rows) games.push({ ...row, rank: ranks.get(row)!, top })
  }
  const gamesByPlayer = groupBy(
    games.sort((a, b) => cmp(a.played_on, b.played_on) || a.ranking_id - b.ranking_id),
    (g) => g.player_key
  )

  // 確定したリングの開催日と、リングごとの順位（合計 Score）
  const closedRings = input.rings.filter((r) => r.closed).sort((a, b) => cmp(a.period, b.period))
  const ringDays = groupBy(input.days, (d) => d.ranking_id)
  // 確定したリングごとの開催日（皆勤の判定用。人ごとに作り直さないよう、最初に1回だけ作る）
  const heldDays = closedRings
    .map((ring) => ({ ring, days: [...new Set((ringDays.get(ring.id) ?? []).map((d) => d.played_on))] }))
    .filter((r) => r.days.length > 0)
  const ringWinners = new Map<number, Set<string>>()
  for (const ring of closedRings) {
    const totals = new Map<string, number>()
    for (const d of ringDays.get(ring.id) ?? []) totals.set(d.player_key, (totals.get(d.player_key) ?? 0) + d.amount)
    const best = Math.max(...totals.values())
    ringWinners.set(ring.id, new Set([...totals].filter(([, total]) => total === best).map(([key]) => key)))
  }

  for (const [player, list] of gamesByPlayer) {
    // 順位で決まる称号（勝ちの段・一発勝負・三連勝・あと一歩）は、順位が決まった戦（settledBefore より前の日）だけで数える
    const settled = list.filter((g) => g.played_on < input.settledBefore)

    // 勝ちの段・参加の段
    const firsts = settled.filter((g) => g.rank === 1)
    for (const step of WIN_STEPS) {
      if (firsts.length >= step.n) {
        add(player, { key: `win:${step.n}`, label: step.label, family: 'metal', look: step.look, icon: step.icon, sub: step.sub, cond: `月間リングで1位 ${step.n}回`, weight: step.weight, on: firsts[step.n - 1].played_on })
      }
    }
    for (const step of PLAY_STEPS) {
      if (list.length >= step.n) {
        add(player, { key: `play:${step.n}`, label: step.label, family: 'wa', look: step.look, icon: '', seal: step.seal, cond: step.n === 1 ? '月間リングに初参加' : `月間リングに参加 ${step.n}戦`, weight: step.weight, on: list[step.n - 1].played_on })
      }
    }

    // 偉業（1戦で決まるもの）。取り込んだ過去の記録で Rebuy が分からない日は、Rebuy の条件では数えない
    const first = (pred: (g: Game) => boolean) => list.find(pred)?.played_on ?? null
    const firstSettled = (pred: (g: Game) => boolean) => settled.find(pred)?.played_on ?? null
    const feats: [string, string, string, string, string, number, string | null][] = [
      ['oneshot', '一発勝負', 'violet', 'bolt', 'リバイ0回で1位', 55, firstSettled((g) => g.rank === 1 && g.rebuys === 0)],
      ['phoenix', '不死鳥', 'crimson', 'flame', 'リバイ3回以上してから、プラスで終える', 54, first((g) => (g.rebuys ?? 0) >= 3 && g.amount > 0)],
      ['triple', 'トリプルアップ', 'emerald', 'stack', `リバイなしで、最終チップ ${input.startChips * 3} 以上`, 53, first((g) => g.rebuys === 0 && g.final_chips !== null && g.final_chips >= input.startChips * 3)],
      ['three-wins', '三連勝', 'navy', 'stars', '出た戦で3回続けて1位', 56, streakReached(settled.map((g) => ({ ok: g.rank === 1, on: g.played_on })), 3)],
      ['steady', '安定株', 'teal', 'chart', '出た戦で5回続けてプラス', 50, streakReached(list.map((g) => ({ ok: g.amount > 0, on: g.played_on })), 5)],
      // 安定株・不沈艦の逆（くすんだダメ版のリボン）。0 はマイナスに数えない
      ['bolo', 'ボロ株', 'bolo', 'chartdown', '出た戦で5回続けてマイナス', 48, streakReached(list.map((g) => ({ ok: g.amount < 0, on: g.played_on })), 5)],
      ['mudboat', '泥船', 'doro', 'rowboat', '出た戦で10回続けてマイナス', 57, streakReached(list.map((g) => ({ ok: g.amount < 0, on: g.played_on })), 10)],
    ]
    for (const [key, label, look, icon, cond, weight, on] of feats) {
      if (on) add(player, { key, label, family: 'ribbon', look, icon, cond, weight, on })
    }
    const unsinkable = streakReached(list.map((g) => ({ ok: g.amount > 0, on: g.played_on })), 10)
    if (unsinkable) add(player, { key: 'unsinkable', label: '不沈艦', family: 'prism', look: 'ice', icon: 'anchor', cond: '出た戦で10回続けてプラス', weight: 98, on: unsinkable })

    // 通算 Score（戦の順に合計していき、一度でもその線に届いたら付く。あとで合計が戻っても外さない。取った日は、最初に届いた日）
    // 記録が直されて、一度も届いていなかったことになったときだけ外れる（毎回、今の記録から計算し直すため）
    let total = 0
    const reached = new Map<string, string>()
    const steps = [...TOTAL_PLUS.map((s) => ({ ...s, sign: 1 })), ...TOTAL_MINUS.map((s) => ({ ...s, sign: -1 }))]
    for (const g of list) {
      total += g.amount
      for (const s of steps) {
        const hit = s.sign > 0 ? total >= s.n : total <= -s.n
        if (hit && !reached.has(s.key)) reached.set(s.key, g.played_on)
      }
    }
    for (const s of steps) {
      const on = reached.get(s.key)
      if (on) add(player, { key: s.key, label: s.label, family: s.family, look: s.look, icon: s.icon, cond: `通算 Score ${s.sign > 0 ? '+' : '−'}${s.n.toLocaleString('en-US')}`, weight: s.weight, on })
    }

    // 続けて出る（確定したリングを年月順に並べ、開催日すべてに出た月が続いた長さ）
    const myDays = new Set(list.map((g) => `${g.ranking_id}|${g.played_on}`))
    const perfect = heldDays.map(({ ring, days }) => ({ ok: days.every((day) => myDays.has(`${ring.id}|${day}`)), on: ring.closed_on }))
    for (const step of ATTEND_STEPS) {
      const on = streakReached(perfect, step.n)
      if (on) add(player, { key: `attend:${step.n}`, label: step.label, family: 'wappen', look: step.look, icon: step.icon, cond: `${step.n}か月続けて、開催日すべてに出ます`, weight: step.weight, on })
    }

    // ネタ枠（1戦で決まるもの）
    const fun: [string, string, string, string | null][] = [
      ['zombie', 'ゾンビ', '1日でリバイ5回以上', first((g) => (g.rebuys ?? 0) >= 5)],
      ['even', 'プラマイゼロ', 'Score ちょうど 0 で終える', first((g) => g.amount === 0)],
      ['repdigit', 'ゾロ目', '最終チップが 111・222・333…', first((g) => g.final_chips !== null && isRepdigit(g.final_chips))],
      ['seven', 'ラッキー7', '最終チップが 777', first((g) => g.final_chips === 777)],
      ['so-close', 'あと一歩', '1位と1点差の2位', firstSettled((g) => g.rank === 2 && g.amount === g.top - 1)],
    ]
    // 前の戦から60日以上あいた戦（日付が同じ並びの戦は飛ばす。日付を数にするのは日付が変わったときだけ）
    let back: Game | undefined
    for (let i = 1, prev = dayNumber(list[0].played_on); i < list.length; i++) {
      if (list[i].played_on === list[i - 1].played_on) continue
      const now = dayNumber(list[i].played_on)
      if (now - prev >= 60) { back = list[i]; break }
      prev = now
    }
    fun.push(['welcome-back', 'おかえり', '60日以上あけて、月間リングに戻ってくる', back?.played_on ?? null])
    for (const [key, label, cond, on] of fun) {
      if (on) add(player, { key, label, family: 'dot', look: key, icon: key, cond, weight: 5, on })
    }
  }

  // 月間リングの確定1位（期間限定のたすきと、回数のネオン）
  const ringWins = new Map<string, RingInfo[]>()
  for (const ring of closedRings) {
    for (const player of ringWinners.get(ring.id) ?? []) {
      const [, m] = ring.period.split('-')
      add(player, { key: `ring-king:${ring.period}`, label: `${Number(m)}月リング 王者`, family: 'sash', look: 'crimson', icon: 'crown', cond: `${ring.period.slice(0, 4)}年${Number(m)}月の月間リングで1位`, weight: 92, on: ring.closed_on, from: ring.closed_on, to: ring.valid_to })
      ringWins.set(player, [...(ringWins.get(player) ?? []), ring])
    }
  }
  for (const [player, wins] of ringWins) {
    for (const step of RING_WIN_STEPS) {
      if (wins.length >= step.n) {
        add(player, { key: `ring-wins:${step.n}`, label: step.label, family: 'neon', look: step.look, icon: 'crown', cond: `月間リングの確定1位 ${step.n}回`, weight: step.weight, on: wins[step.n - 1].closed_on })
      }
    }
  }

  // 半期王者（確定した半期の合計 Score で1位。期間限定のたすき）
  for (const term of input.terms.filter((t) => t.closed)) {
    const periods = new Set(term.periods)
    const totals = new Map<string, number>()
    for (const d of input.days) if (periods.has(d.period)) totals.set(d.player_key, (totals.get(d.player_key) ?? 0) + d.amount)
    if (totals.size === 0) continue
    const best = Math.max(...totals.values())
    for (const [player, value] of totals) {
      if (value === best) add(player, { key: `term-king:${term.term}`, label: `${term.label} 王者`, family: 'sash', look: 'royal', icon: 'trophy', cond: `${term.label}の半期ランキングで1位`, weight: 92, on: term.closed_on, from: term.closed_on, to: term.valid_to })
    }
  }

  // イベント（終了したものの優勝・準優勝。準優勝は、称号を準優勝まで渡すイベントだけ）
  // キャッシュゲームは Score が同じなら同じ順位なので、優勝・準優勝が2人以上になることもある
  // 一番槍はトーナメントだけ（順位が付いた時点で）
  for (const e of input.events) {
    const [y, m] = e.date.split('-')
    const ticket = { ...cupLook(e.look, DEFAULT_EVENT_LOOK), icon: 'trophy', ym: [y, m] as [string, string], on: e.date }
    const places = e.title_places ?? 2
    if (e.status === 'finished' && e.place === 1 && places >= 1) add(e.player_key, { ...ticket, rank: 1, key: `event:${e.id}:win`, label: cupLabel(e.name, '優勝', e.suffix), cond: `イベント「${e.name}」で優勝`, weight: 88 })
    if (e.status === 'finished' && e.place === 2 && places >= 2) add(e.player_key, { ...ticket, rank: 2, key: `event:${e.id}:final`, label: cupLabel(e.name, '準優勝', e.suffix), cond: `イベント「${e.name}」で準優勝`, weight: 84 })
    if (e.format !== 'cash' && e.place !== null && e.place === e.players && e.players >= 2) add(e.player_key, { key: `first-out:${e.id}`, label: '一番槍', family: 'dot', look: 'first-out', icon: 'first-out', cond: 'イベントで最初に飛ぶ', weight: 5, on: e.date })
  }

  // 1on1 トーナメント（決勝に進んだ2人は「決勝進出」。終了したら勝者は「優勝」、負けた人は「準優勝」に変わる）
  const matchesByTour = groupBy(input.tourMatches, (m) => m.tournament_id)
  for (const [tourId, entries] of groupBy(input.tourEntries, (e) => e.id)) {
    const matches = matchesByTour.get(tourId) ?? []
    if (matches.length === 0) continue
    const last = Math.max(...matches.map((m) => m.round))
    const final = matches.find((m) => m.round === last)
    if (!final || final.player1_entry_id === null || final.player2_entry_id === null) continue
    const t = entries[0]
    const [y, m] = t.date.split('-')
    const champion = t.status === 'finished' ? final.winner_entry_id : null
    for (const entry of entries) {
      if (entry.entry_id !== final.player1_entry_id && entry.entry_id !== final.player2_entry_id) continue
      const base = { ...cupLook(t.look, DEFAULT_TOUR_LOOK), icon: 'trophy', ym: [y, m] as [string, string], on: t.date }
      if (entry.entry_id === champion) add(entry.player_key, { ...base, rank: 1, key: `tour:${tourId}:win`, label: cupLabel(t.name, '優勝', t.suffix), cond: `1on1「${t.name}」で優勝`, weight: 88 })
      // 決勝の前は「決勝進出」、決勝で負けたら「準優勝」
      else if (champion !== null) add(entry.player_key, { ...base, rank: 2, key: `tour:${tourId}:final`, label: cupLabel(t.name, '準優勝', t.suffix), cond: `1on1「${t.name}」で準優勝`, weight: 84 })
      else add(entry.player_key, { ...base, rank: 2, key: `tour:${tourId}:final`, label: cupLabel(t.name, '決勝進出', t.suffix), cond: `1on1「${t.name}」で決勝に進む`, weight: 84 })
    }
  }

  // 全部に出た人（月間リング・イベント・1on1）
  const eventPlayers = new Map<string, string>()
  for (const e of input.events) if (!eventPlayers.has(e.player_key) || e.date < eventPlayers.get(e.player_key)!) eventPlayers.set(e.player_key, e.date)
  const tourPlayers = new Map<string, string>()
  for (const t of input.tourEntries) if (!tourPlayers.has(t.player_key) || t.date < tourPlayers.get(t.player_key)!) tourPlayers.set(t.player_key, t.date)
  for (const [player, list] of gamesByPlayer) {
    const e = eventPlayers.get(player)
    const t = tourPlayers.get(player)
    if (e && t) {
      const on = [list[0].played_on, e, t].sort().at(-1)!
      add(player, { key: 'all-rounder', label: 'オールラウンダー', family: 'wappen', look: 'purple', icon: 'star', cond: '月間リング・イベント・1on1 のすべてに出ます', weight: 44, on })
    }
  }

  // 管理者が手で渡した称号（チケット。ロイヤルフラッシュは黒い紙に金の箔押しとトランプの扇、特別賞は灰色の紙）
  for (const m of input.manual) {
    const [y, mo] = m.on.split('-')
    const royal = m.kind === 'royal'
    add(m.player_key, { key: `manual:${m.id}`, label: royal ? 'ロイヤルフラッシュ' : m.label, family: 'ticket', look: royal ? 'royal' : 'gray', icon: royal ? 'crown' : 'star', ym: [y, mo], cond: royal ? 'ロイヤルフラッシュを出した（運営が記録）' : '運営からの特別賞', weight: 86, on: m.on })
  }

  // 夜ふかし
  for (const row of input.lateNight) add(row.player_key, { key: 'night-owl', label: '夜ふかし', family: 'dot', look: 'night-owl', icon: 'night-owl', cond: '深夜2〜5時に Score を入力する', weight: 5, on: row.on })

  // 並びをそろえる（格の高い順、同じなら新しい順）
  for (const list of out.values()) list.sort((a, b) => b.weight - a.weight || cmp(b.on, a.on) || cmp(a.key, b.key))
  return out
}

// ---- 表示する称号を決める ----

// 今使えるか（期間限定は期間内だけ）
export function usable(title: Title, today: string): boolean {
  if (title.from && today < title.from) return false
  if (title.to && today > title.to) return false
  return true
}

// 本人の選択（null・'none'：付けない、それ以外：称号のキー）から、表示する称号を決める
// 称号は本人が選んだときだけ出す（取っただけでは出さない）。選んだ称号が外れた・期間が過ぎたときは、出さない
export function pickShown(titles: Title[], choice: string | null, today: string): Title | null {
  if (!choice || choice === NO_TITLE) return null
  const chosen = titles.find((t) => t.key === choice)
  return chosen && usable(chosen, today) ? chosen : null
}

// ネームプレートのキーが正しいか
export function isPlate(key: unknown): key is (typeof PLATES)[number]['key'] {
  return typeof key === 'string' && PLATES.some((p) => p.key === key)
}

// ネームプレートのクラス名（titles.css。なければ空）
export function plateClass(key: string | null | undefined): string {
  const p = PLATES.find((x) => x.key === key)
  return p ? `tt-np tt-${p.tone} tt-np-${p.key}` : ''
}

// ---- 称号の一覧（マイページの図鑑） ----
// 取っていない称号も、取り方と一緒に見せるための一覧。判定（computeTitles）と名前・条件がずれていないかは、テストで確かめる
// prefix：期間限定や一番槍のように、同じ称号を何回も取れて key の後ろに「:年月」などが付くもの
// secret：取り方をひみつにする（レア系の3つ）

export const TITLE_TABS = [
  { key: 'win', name: '勝利数' },
  { key: 'play', name: '参加' },
  { key: 'feat', name: '偉業' },
  { key: 'attend', name: '皆勤' },
  { key: 'ring', name: '月間1位' },
  { key: 'limited', name: '期間限定' },
  { key: 'cup', name: '大会・特別' },
  { key: 'fun', name: '特殊' },
] as const

export type CatalogItem = Omit<Title, 'weight' | 'on' | 'from' | 'to'> & { tab: (typeof TITLE_TABS)[number]['key']; prefix?: boolean; secret?: boolean }

export const TITLE_CATALOG: CatalogItem[] = [
  ...WIN_STEPS.map((s) => ({ tab: 'win' as const, key: `win:${s.n}`, label: s.label, family: 'metal' as const, look: s.look, icon: s.icon, sub: s.sub, cond: `月間リングで1位 ${s.n}回` })),
  ...PLAY_STEPS.map((s) => ({ tab: 'play' as const, key: `play:${s.n}`, label: s.label, family: 'wa' as const, look: s.look, icon: '', seal: s.seal, cond: s.n === 1 ? '月間リングに初参加' : `月間リングに参加 ${s.n}戦` })),
  { tab: 'feat', key: 'oneshot', label: '一発勝負', family: 'ribbon', look: 'violet', icon: 'bolt', cond: 'リバイ0回で1位' },
  { tab: 'feat', key: 'phoenix', label: '不死鳥', family: 'ribbon', look: 'crimson', icon: 'flame', cond: 'リバイ3回以上してから、プラスで終える' },
  { tab: 'feat', key: 'triple', label: 'トリプルアップ', family: 'ribbon', look: 'emerald', icon: 'stack', cond: 'リバイなしで、最終チップ 600 以上' },
  { tab: 'feat', key: 'three-wins', label: '三連勝', family: 'ribbon', look: 'navy', icon: 'stars', cond: '出た戦で3回続けて1位' },
  { tab: 'feat', key: 'steady', label: '安定株', family: 'ribbon', look: 'teal', icon: 'chart', cond: '出た戦で5回続けてプラス' },
  { tab: 'feat', key: 'bolo', label: 'ボロ株', family: 'ribbon', look: 'bolo', icon: 'chartdown', cond: '出た戦で5回続けてマイナス' },
  { tab: 'feat', key: 'mudboat', label: '泥船', family: 'ribbon', look: 'doro', icon: 'rowboat', cond: '出た戦で10回続けてマイナス' },
  ...TOTAL_PLUS.map((s) => ({ tab: 'feat' as const, key: s.key, label: s.label, family: s.family, look: s.look, icon: s.icon, cond: `通算 Score +${s.n.toLocaleString('en-US')}`, secret: s.family === 'prism' })),
  ...TOTAL_MINUS.map((s) => ({ tab: 'feat' as const, key: s.key, label: s.label, family: s.family, look: s.look, icon: s.icon, cond: `通算 Score −${s.n.toLocaleString('en-US')}`, secret: s.family === 'prism' })),
  { tab: 'feat', key: 'unsinkable', label: '不沈艦', family: 'prism', look: 'ice', icon: 'anchor', cond: '出た戦で10回続けてプラス', secret: true },
  ...ATTEND_STEPS.map((s) => ({ tab: 'attend' as const, key: `attend:${s.n}`, label: s.label, family: 'wappen' as const, look: s.look, icon: s.icon, cond: `${s.n}か月続けて、開催日すべてに出ます` })),
  { tab: 'attend', key: 'all-rounder', label: 'オールラウンダー', family: 'wappen', look: 'purple', icon: 'star', cond: '月間リング・イベント・1on1 のすべてに出ます' },
  ...RING_WIN_STEPS.map((s) => ({ tab: 'ring' as const, key: `ring-wins:${s.n}`, label: s.label, family: 'neon' as const, look: s.look, icon: 'crown', cond: `月間リングの確定1位 ${s.n}回` })),
  { tab: 'limited', key: 'ring-king', prefix: true, label: '◯月リング 王者', family: 'sash', look: 'crimson', icon: 'crown', cond: '月間リングで1位（翌月分が確定するまで使えます）' },
  { tab: 'limited', key: 'term-king', prefix: true, label: '◯期 王者', family: 'sash', look: 'royal', icon: 'trophy', cond: '半期ランキングで1位（次の半期が確定するまで使えます）' },
  { tab: 'fun', key: 'first-out', prefix: true, label: '一番槍', family: 'dot', look: 'first-out', icon: 'first-out', cond: 'イベントで最初に飛ぶ' },
  { tab: 'fun', key: 'zombie', label: 'ゾンビ', family: 'dot', look: 'zombie', icon: 'zombie', cond: '1日でリバイ5回以上' },
  { tab: 'fun', key: 'welcome-back', label: 'おかえり', family: 'dot', look: 'welcome-back', icon: 'welcome-back', cond: '60日以上あけて、月間リングに戻ってくる' },
  { tab: 'fun', key: 'even', label: 'プラマイゼロ', family: 'dot', look: 'even', icon: 'even', cond: 'Score ちょうど 0 で終える' },
  { tab: 'fun', key: 'repdigit', label: 'ゾロ目', family: 'dot', look: 'repdigit', icon: 'repdigit', cond: '最終チップが 111・222・333…' },
  { tab: 'fun', key: 'seven', label: 'ラッキー7', family: 'dot', look: 'seven', icon: 'seven', cond: '最終チップが 777' },
  { tab: 'fun', key: 'so-close', label: 'あと一歩', family: 'dot', look: 'so-close', icon: 'so-close', cond: '1位と1点差の2位' },
  { tab: 'fun', key: 'night-owl', label: '夜ふかし', family: 'dot', look: 'night-owl', icon: 'night-owl', cond: '深夜2〜5時に Score を入力する' },
]

// 取った称号が、図鑑のどれに当たるか（大会・特別の称号は図鑑にないので undefined）
export function catalogOf(title: Pick<Title, 'key'>): CatalogItem | undefined {
  return TITLE_CATALOG.find((c) => (c.prefix ? title.key.startsWith(`${c.key}:`) : title.key === c.key))
}
