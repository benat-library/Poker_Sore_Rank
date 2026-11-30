// 経験値とレベルの計算のテスト
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { expOf, levelOf } from '../src/lib/level.ts'

test('EXP の配点：参加10・上位半分+15・1位はさらに+15・プラス+5・大会参加20・優勝+50・準優勝+30', () => {
  assert.equal(expOf({ games: 1, topHalf: 0, firsts: 0, wins: 0, cups: 0, cupWins: 0, cupSeconds: 0 }), 10)
  // 1位でプラスの日：10 + 15 + 15 + 5 = 45
  assert.equal(expOf({ games: 1, topHalf: 1, firsts: 1, wins: 1, cups: 0, cupWins: 0, cupSeconds: 0 }), 45)
  assert.equal(expOf({ games: 0, topHalf: 0, firsts: 0, wins: 0, cups: 2, cupWins: 1, cupSeconds: 1 }), 40 + 50 + 30)
})

test('レベル：Lv1→2 は 50、Lv2→3 は 60 …と少しずつ増える', () => {
  assert.deepEqual(levelOf(0), { exp: 0, level: 1, into: 0, need: 50, toNext: 50 })
  assert.equal(levelOf(49).level, 1)
  assert.equal(levelOf(50).level, 2)
  assert.equal(levelOf(50 + 59).level, 2)
  assert.equal(levelOf(50 + 60).level, 3)
  const l = levelOf(130)
  assert.deepEqual([l.level, l.into, l.need, l.toNext], [3, 20, 70, 50])
})
