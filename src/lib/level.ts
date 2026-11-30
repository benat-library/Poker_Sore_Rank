// プロフィールの経験値（EXP）とレベル（DB を使わない計算だけ。テストは tests/level.test.ts）
// EXP は、マイページですでに数えている回数から足し算で出す（称号とは関係ない）

export type LevelInput = {
  games: number // 月間リングに出た戦の数
  ringPlaces: number[] // 月間リングで 1位〜5位 を取った戦の数（[1位, 2位, 3位, 4位, 5位]）
  wins: number // プラスで終えた戦の数
  events: number // イベントに出た数（順位が付いたもの）
  eventPlaces: number[] // イベントで 1位〜3位 を取った数（[1位, 2位, 3位]）
  tours: number // 1on1 に出た数（結果が決まったもの）
  tourWins: number // 1on1 の優勝の数
  tourSeconds: number // 1on1 の準優勝の数
}

// 配点（使い方ページにも同じ表を出す）
export const EXP_RULES = {
  game: 10, // 月間リングに参加
  ringPlace: [30, 20, 15, 10, 5], // 月間リングの順位（1位〜5位）
  win: 5, // プラスで終えた日
  event: 20, // イベントに参加
  eventPlace: [50, 30, 20], // イベントの順位（1位〜3位）
  tour: 20, // 1on1 に参加
  tourWin: 50, // 1on1 の優勝
  tourSecond: 30, // 1on1 の準優勝
}

const dot = (counts: number[], points: number[]) => points.reduce((sum, p, i) => sum + p * (counts[i] ?? 0), 0)

export function expOf(x: LevelInput): number {
  const r = EXP_RULES
  return (
    x.games * r.game + dot(x.ringPlaces, r.ringPlace) + x.wins * r.win +
    x.events * r.event + dot(x.eventPlaces, r.eventPlace) +
    x.tours * r.tour + x.tourWins * r.tourWin + x.tourSeconds * r.tourSecond
  )
}

// Lv L から L+1 に上がるのに必要な EXP（Lv1→2 は 50、そこから 10 ずつ増える）
export function needFor(level: number): number {
  return 50 + 10 * (level - 1)
}

// EXP からレベルと、次のレベルまでの進み具合を出す
export function levelOf(exp: number) {
  let level = 1
  let rest = Math.max(0, Math.floor(exp))
  while (rest >= needFor(level)) {
    rest -= needFor(level)
    level++
  }
  const need = needFor(level)
  return { exp: Math.max(0, Math.floor(exp)), level, into: rest, need, toNext: need - rest }
}
