// 経験値とレベルの計算のテスト
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { expOf, levelOf } from '../src/lib/level.ts'

const zero = { games: 0, ringPlaces: [], wins: 0, events: 0, eventPlaces: [], tours: 0, tourWins: 0, tourSeconds: 0 }

test('月間リング：参加10、順位は 1位30・2位20・3位15・4位10・5位5、プラス+5', () => {
  assert.equal(expOf({ ...zero, games: 1 }), 10)
  // 1位でプラスの日：10 + 30 + 5
  assert.equal(expOf({ ...zero, games: 1, ringPlaces: [1], wins: 1 }), 45)
  assert.equal(expOf({ ...zero, games: 5, ringPlaces: [1, 1, 1, 1, 1] }), 50 + 30 + 20 + 15 + 10 + 5)
})

test('イベント：参加20、1位50・2位30・3位20。1on1：参加20、優勝50・準優勝30', () => {
  assert.equal(expOf({ ...zero, events: 3, eventPlaces: [1, 1, 1] }), 60 + 50 + 30 + 20)
  assert.equal(expOf({ ...zero, tours: 2, tourWins: 1, tourSeconds: 1 }), 40 + 50 + 30)
})

test('レベル：Lv1→2 は 50、Lv2→3 は 60 …と少しずつ増える', () => {
  assert.deepEqual(levelOf(0), { exp: 0, level: 1, into: 0, need: 50, toNext: 50 })
  assert.equal(levelOf(49).level, 1)
  assert.equal(levelOf(50).level, 2)
  assert.equal(levelOf(109).level, 2)
  assert.equal(levelOf(110).level, 3)
  const l = levelOf(130)
  assert.deepEqual([l.level, l.into, l.need, l.toNext], [3, 20, 70, 50])
})
