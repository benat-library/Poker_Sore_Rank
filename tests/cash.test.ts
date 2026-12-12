// キャッシュゲームのイベントの計算のテスト
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cashScore, cashStartChips, placesByScore } from '../src/lib/rules.ts'

test('Score は 最終チップ − スタート − スタート×Rebuy。スタートを決めていなければ 200', () => {
  assert.equal(cashStartChips(null), 200)
  assert.equal(cashStartChips(1000), 1000)
  assert.equal(cashScore(650, 0, 200), 450)
  assert.equal(cashScore(650, 2, 200), 50)
  assert.equal(cashScore(0, 1, 1000), -2000)
})

test('順位は Score の大きい順で、同じ Score は同じ順位', () => {
  const rows = [{ id: 1, score: 10 }, { id: 2, score: 300 }, { id: 3, score: 10 }, { id: 4, score: -50 }]
  const places = placesByScore(rows)
  assert.deepEqual(rows.map((r) => places.get(r)), [2, 1, 2, 4])
})
