// プロフィールの経験値（EXP）とレベル（DB を使わない計算だけ。テストは tests/level.test.ts）
// EXP は、マイページですでに数えている回数から足し算で出す（称号とは関係ない）

export type LevelInput = {
  games: number // 月間リングに出た戦の数
  topHalf: number // その日の参加人数の上位半分に入った戦の数（1位も含む）
  firsts: number // 1位の戦の数
  wins: number // プラスで終えた戦の数
  cups: number // イベント・1on1 に出た数
  cupWins: number // 優勝の数
  cupSeconds: number // 準優勝の数
}

// 配点
export const EXP_RULES = { game: 10, topHalf: 15, first: 15, win: 5, cup: 20, cupWin: 50, cupSecond: 30 }

export function expOf(x: LevelInput): number {
  const r = EXP_RULES
  return x.games * r.game + x.topHalf * r.topHalf + x.firsts * r.first + x.wins * r.win + x.cups * r.cup + x.cupWins * r.cupWin + x.cupSeconds * r.cupSecond
}

// Lv L から L+1 に上がるのに必要な EXP（レベルが上がるほど少しずつ増える）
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
