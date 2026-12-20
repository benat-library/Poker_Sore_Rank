// 称号の判定のテスト（npm test で実行。node の型を外す機能でそのまま動かす）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeTitles, pickShown, isRepdigit, isPlate, needsRebuild, TITLE_LOGIC, type DayRow, type TitleInput, type RingInfo } from '../src/lib/titles.ts'
import { titleDayJst } from '../src/lib/period.ts'

// 1戦分の記録を作る（指定しなかった項目は、ふつうの値）
function day(player: string, played_on: string, amount: number, extra: Partial<DayRow> = {}): DayRow {
  return { ranking_id: 1, period: played_on.slice(0, 7), played_on, player_key: player, amount, rebuys: 0, final_chips: 200 + amount, ...extra }
}
function input(parts: Partial<TitleInput>): TitleInput {
  return { days: [], rings: [], terms: [], events: [], tourEntries: [], tourMatches: [], lateNight: [], manual: [], startChips: 200, settledBefore: '9999-12-31', ...parts }
}
const keys = (map: Map<string, { key: string }[]>, player: string) => (map.get(player) ?? []).map((t) => t.key).sort()
// n 戦分の日付（2026-04-01 から1日ずつ）
const dates = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 3, 1 + i)).toISOString().slice(0, 10))

test('1位の回数で勝ちの段が上がる。同点の1位も1位と数える', () => {
  const days = dates(5).flatMap((d) => [day('a', d, 100), day('b', d, 100)])
  const t = computeTitles(input({ days }))
  assert.ok(keys(t, 'a').includes('win:1'))
  assert.ok(keys(t, 'a').includes('win:5'))
  assert.ok(!keys(t, 'a').includes('win:15'))
  assert.ok(keys(t, 'b').includes('win:5'))
  // 5回目の1位の日が、取った日
  assert.equal(t.get('a')!.find((x) => x.key === 'win:5')!.on, dates(5)[4])
})

test('参加の段は、出た戦の数で決まる', () => {
  const days = dates(10).map((d) => day('a', d, -10))
  const t = computeTitles(input({ days }))
  assert.deepEqual(keys(t, 'a').filter((k) => k.startsWith('play:')), ['play:1', 'play:10'])
})

test('記録が消えたら称号も外れる（今の記録から計算し直す）', () => {
  const before = computeTitles(input({ days: [day('a', '2026-04-01', 50), day('b', '2026-04-01', 10)] }))
  assert.ok(keys(before, 'a').includes('win:1'))
  const after = computeTitles(input({ days: [day('b', '2026-04-01', 10)] }))
  assert.equal(after.get('a'), undefined)
  assert.ok(keys(after, 'b').includes('win:1'))
})

test('一発勝負：リバイ0回で1位。Rebuy が分からない過去の記録では取れない', () => {
  const ok = computeTitles(input({ days: [day('a', '2026-04-01', 50, { rebuys: 0 }), day('b', '2026-04-01', 10)] }))
  assert.ok(keys(ok, 'a').includes('oneshot'))
  const unknown = computeTitles(input({ days: [day('a', '2026-04-01', 50, { rebuys: null }), day('b', '2026-04-01', 10)] }))
  assert.ok(!keys(unknown, 'a').includes('oneshot'))
  const rebought = computeTitles(input({ days: [day('a', '2026-04-01', 50, { rebuys: 1 }), day('b', '2026-04-01', 10)] }))
  assert.ok(!keys(rebought, 'a').includes('oneshot'))
})

test('不死鳥：リバイ3回以上でプラス。2回やマイナスでは取れない', () => {
  assert.ok(keys(computeTitles(input({ days: [day('a', '2026-04-01', 1, { rebuys: 3 })] })), 'a').includes('phoenix'))
  assert.ok(!keys(computeTitles(input({ days: [day('a', '2026-04-01', 1, { rebuys: 2 })] })), 'a').includes('phoenix'))
  assert.ok(!keys(computeTitles(input({ days: [day('a', '2026-04-01', 0, { rebuys: 3 })] })), 'a').includes('phoenix'))
})

test('トリプルアップ：リバイなしで最終チップ600以上（599は取れない）', () => {
  assert.ok(keys(computeTitles(input({ days: [day('a', '2026-04-01', 400, { final_chips: 600 })] })), 'a').includes('triple'))
  assert.ok(!keys(computeTitles(input({ days: [day('a', '2026-04-01', 399, { final_chips: 599 })] })), 'a').includes('triple'))
  assert.ok(!keys(computeTitles(input({ days: [day('a', '2026-04-01', 200, { final_chips: 600, rebuys: 1 })] })), 'a').includes('triple'))
})

test('三連勝：続けて3回1位。途中で1位を逃すと数え直し', () => {
  const win = (d: string) => [day('a', d, 100), day('b', d, 0)]
  const lose = (d: string) => [day('a', d, 0), day('b', d, 100)]
  const [d1, d2, d3, d4, d5] = dates(5)
  assert.ok(!keys(computeTitles(input({ days: [...win(d1), ...win(d2), ...lose(d3), ...win(d4), ...win(d5)] })), 'a').includes('three-wins'))
  assert.ok(keys(computeTitles(input({ days: [...lose(d1), ...win(d2), ...win(d3), ...win(d4)] })), 'a').includes('three-wins'))
})

test('安定株は5回、不沈艦は10回続けてプラス。0 はプラスに数えない', () => {
  const ten = dates(10).map((d) => day('a', d, 10))
  const t = computeTitles(input({ days: ten }))
  assert.ok(keys(t, 'a').includes('steady'))
  assert.ok(keys(t, 'a').includes('unsinkable'))
  const broken = dates(10).map((d, i) => day('a', d, i === 5 ? 0 : 10))
  const b = computeTitles(input({ days: broken }))
  assert.ok(keys(b, 'a').includes('steady'))
  assert.ok(!keys(b, 'a').includes('unsinkable'))
})

test('ボロ株は5回、泥船は10回続けてマイナス。0 はマイナスに数えない', () => {
  const ten = dates(10).map((d) => day('a', d, -10))
  const t = computeTitles(input({ days: ten }))
  assert.ok(keys(t, 'a').includes('bolo'))
  assert.ok(keys(t, 'a').includes('mudboat'))
  const broken = dates(10).map((d, i) => day('a', d, i === 5 ? 0 : -10))
  const b = computeTitles(input({ days: broken }))
  assert.ok(keys(b, 'a').includes('bolo'))
  assert.ok(!keys(b, 'a').includes('mudboat'))
  const four = dates(4).map((d) => day('a', d, -10))
  assert.ok(!keys(computeTitles(input({ days: four })), 'a').includes('bolo'))
})

test('通算 Score：+1000 で成金、+3000 で大富豪。一度届いたら、合計が戻っても残る', () => {
  const [d1, d2] = dates(2)
  assert.deepEqual(keys(computeTitles(input({ days: [day('a', d1, 999)] })), 'a').filter((k) => k === 'rich'), [])
  assert.ok(keys(computeTitles(input({ days: [day('a', d1, 1000)] })), 'a').includes('rich'))
  const both = keys(computeTitles(input({ days: [day('a', d1, 3000)] })), 'a')
  assert.ok(both.includes('rich') && both.includes('tycoon'))
  // 一度届いたら、あとで合計が戻っても残る
  const fell = keys(computeTitles(input({ days: [day('a', d1, 3000), day('a', d2, -2500)] })), 'a')
  assert.ok(fell.includes('rich') && fell.includes('tycoon'))
  // 届いた日の記録が消されて、一度も届いていなかったことになったら外れる
  const fixed = keys(computeTitles(input({ days: [day('a', d2, -2500)] })), 'a')
  assert.ok(!fixed.includes('rich') && !fixed.includes('tycoon'))
  // 取った日は、最初に届いた日
  const later = computeTitles(input({ days: [day('a', d1, 1000), day('a', d2, -500), day('a', '2026-04-09', 600)] })).get('a')!
  assert.equal(later.find((t) => t.key === 'rich')!.on, d1)
})

test('通算 Score：−1000 でお得意様、−3000 でパトロン', () => {
  const t = keys(computeTitles(input({ days: [day('a', '2026-04-01', -3000)] })), 'a')
  assert.ok(t.includes('patron-s') && t.includes('patron'))
  assert.ok(!keys(computeTitles(input({ days: [day('a', '2026-04-01', -999)] })), 'a').includes('patron-s'))
  // マイナスも、一度届いたら、あとで取り返しても残る
  const back = keys(computeTitles(input({ days: [day('a', '2026-04-01', -3000), day('a', '2026-04-02', 5000)] })), 'a')
  assert.ok(back.includes('patron-s') && back.includes('patron'))
})

// 確定したリングを作る（id、年月）
function ring(id: number, period: string, closed = true): RingInfo {
  return { id, period, closed, closed_on: `${period}-28`, valid_to: `${period}-30` }
}

test('皆勤：確定したリングで、開催日すべてに出た月が3か月続く。1日休むと数え直し', () => {
  const rings = [ring(1, '2026-04'), ring(2, '2026-05'), ring(3, '2026-06'), ring(4, '2026-07', false)]
  const full = (id: number, p: string, who: string[]) => [`${p}-05`, `${p}-12`].flatMap((d) => who.map((w) => ({ ...day(w, d, 0), ranking_id: id, period: p })))
  const days = [...full(1, '2026-04', ['a', 'b']), ...full(2, '2026-05', ['a', 'b']), ...full(3, '2026-06', ['a']), { ...day('b', '2026-06-05', 0), ranking_id: 3, period: '2026-06' }]
  const t = computeTitles(input({ days, rings }))
  assert.ok(keys(t, 'a').includes('attend:3'))
  assert.ok(!keys(t, 'b').includes('attend:3')) // 6月は1日休んだ
  // 確定していないリングは数えない
  const open = computeTitles(input({ days, rings: rings.map((r) => ({ ...r, closed: r.id < 3 })) }))
  assert.ok(!keys(open, 'a').includes('attend:3'))
})

test('月間王者は確定したリングの合計1位。翌月分が確定するまで使える。同点は2人とも', () => {
  const rings = [ring(1, '2026-04'), ring(2, '2026-05', false)]
  const days = [
    { ...day('a', '2026-04-05', 100), ranking_id: 1 },
    { ...day('b', '2026-04-05', 50), ranking_id: 1 },
    { ...day('b', '2026-04-06', 50), ranking_id: 1 },
    { ...day('c', '2026-05-05', 999), ranking_id: 2, period: '2026-05' },
  ]
  const t = computeTitles(input({ days, rings }))
  assert.ok(keys(t, 'a').includes('ring-king:2026-04'))
  assert.ok(keys(t, 'b').includes('ring-king:2026-04'))
  assert.ok(!keys(t, 'c').some((k) => k.startsWith('ring-king'))) // 5月はまだ確定していない
  const title = t.get('a')!.find((x) => x.key === 'ring-king:2026-04')!
  assert.equal(title.label, '4月リング 王者')
  assert.equal(title.to, '2026-04-30')
})

test('月間リングの確定1位が3回で月間三冠', () => {
  const rings = [ring(1, '2026-04'), ring(2, '2026-05'), ring(3, '2026-06')]
  const days = rings.map((r) => ({ ...day('a', `${r.period}-05`, 10), ranking_id: r.id }))
  assert.ok(keys(computeTitles(input({ days, rings })), 'a').includes('ring-wins:3'))
})

test('半期王者は確定した半期の合計1位だけ', () => {
  const terms = [
    { term: '2026-1', label: '2026前期', periods: ['2026-04', '2026-05'], closed: true, closed_on: '2026-10-04', valid_to: '2027-04-03' },
    { term: '2026-2', label: '2026後期', periods: ['2026-10'], closed: false, closed_on: '2027-04-04', valid_to: '2027-10-03' },
  ]
  const days = [day('a', '2026-04-05', 10), day('b', '2026-05-05', 5), day('b', '2026-10-05', 99)]
  const t = computeTitles(input({ days, terms }))
  assert.ok(keys(t, 'a').includes('term-king:2026-1'))
  assert.ok(!keys(t, 'b').some((k) => k.startsWith('term-king')))
})

test('イベント：終了したら1位が優勝、2位がファイナリスト。最初に飛んだ人は一番槍', () => {
  const base = { id: 7, name: '初心者リング1st', date: '2026-10-12', players: 3 }
  const finished = [
    { ...base, status: 'finished', player_key: 'a', place: 1 },
    { ...base, status: 'finished', player_key: 'b', place: 2 },
    { ...base, status: 'finished', player_key: 'c', place: 3 },
  ]
  const t = computeTitles(input({ events: finished }))
  assert.deepEqual(keys(t, 'a'), ['event:7:win'])
  assert.deepEqual(keys(t, 'b'), ['event:7:final'])
  assert.deepEqual(keys(t, 'c'), ['first-out:7'])
  assert.deepEqual(t.get('a')![0].ym, ['2026', '10'])
  assert.equal(t.get('a')![0].label, '初心者リング1st 優勝')
  assert.equal(t.get('b')![0].label, '初心者リング1st 準優勝')
  // 開催中（まだ2人残っている）なら、優勝もファイナリストもまだ
  const running = [{ ...base, status: 'running', player_key: 'a', place: null }, { ...base, status: 'running', player_key: 'b', place: null }, { ...base, status: 'running', player_key: 'c', place: 3 }]
  const r = computeTitles(input({ events: running }))
  assert.equal(r.get('a'), undefined)
  assert.deepEqual(keys(r, 'c'), ['first-out:7'])
})

test('1on1：決勝に進んだ2人がファイナリスト。終了したら勝者だけ優勝になる', () => {
  const entries = [1, 2, 3, 4].map((n) => ({ id: 9, name: '冬の陣', date: '2026-12-20', status: 'running', entry_id: n, player_key: `p${n}` }))
  const matches = [
    { tournament_id: 9, round: 1, player1_entry_id: 1, player2_entry_id: 2, winner_entry_id: 1 },
    { tournament_id: 9, round: 1, player1_entry_id: 3, player2_entry_id: 4, winner_entry_id: 4 },
    { tournament_id: 9, round: 2, player1_entry_id: 1, player2_entry_id: 4, winner_entry_id: null },
  ]
  const running = computeTitles(input({ tourEntries: entries, tourMatches: matches }))
  assert.deepEqual(keys(running, 'p1'), ['tour:9:final'])
  assert.equal(running.get('p1')![0].label, '冬の陣 決勝進出')
  assert.deepEqual(keys(running, 'p4'), ['tour:9:final'])
  assert.equal(running.get('p2'), undefined)
  const done = computeTitles(input({
    tourEntries: entries.map((e) => ({ ...e, status: 'finished' })),
    tourMatches: matches.map((m) => (m.round === 2 ? { ...m, winner_entry_id: 4 } : m)),
  }))
  assert.deepEqual(keys(done, 'p4'), ['tour:9:win'])
  assert.deepEqual(keys(done, 'p1'), ['tour:9:final'])
  assert.equal(done.get('p1')![0].label, '冬の陣 準優勝')
  assert.equal(done.get('p4')![0].label, '冬の陣 優勝')
})

test('ネタ枠：ゾンビ・プラマイゼロ・ゾロ目・ラッキー7・あと一歩・おかえり', () => {
  const days = [
    day('a', '2026-04-01', -800, { rebuys: 5, final_chips: 200 }),
    day('b', '2026-04-01', 0, { final_chips: 200 }),
    day('c', '2026-04-02', 577, { final_chips: 777 }),
    day('d', '2026-04-02', 576, { final_chips: 776 }),
    day('d', '2026-06-01', 0, { final_chips: 200 }),
  ]
  const t = computeTitles(input({ days }))
  assert.ok(keys(t, 'a').includes('zombie'))
  assert.ok(keys(t, 'b').includes('even'))
  assert.ok(keys(t, 'c').includes('seven') && keys(t, 'c').includes('repdigit'))
  assert.ok(keys(t, 'd').includes('so-close'))
  assert.ok(keys(t, 'd').includes('welcome-back')) // 4/2 → 6/1 は60日
  assert.equal(isRepdigit(99), false)
  assert.equal(isRepdigit(1111), true)
})

test('オールラウンダー：月間リング・イベント・1on1 のすべてに出た人だけ', () => {
  const ev = { id: 1, name: 'e', date: '2026-05-01', status: 'finished', player_key: 'a', place: 1, players: 1 }
  const tour = { id: 2, name: 't', date: '2026-06-01', status: 'finished', entry_id: 1, player_key: 'a' }
  const t = computeTitles(input({ days: [day('a', '2026-04-01', 0)], events: [ev], tourEntries: [tour] }))
  assert.ok(keys(t, 'a').includes('all-rounder'))
  assert.ok(!keys(computeTitles(input({ days: [day('a', '2026-04-01', 0)], events: [ev] })), 'a').includes('all-rounder'))
})

test('表示する称号：選んだときだけ出す。外れた・期限切れ・付けないなら出さない', () => {
  const rings = [ring(1, '2026-04')]
  const days = [{ ...day('a', '2026-04-05', 100, { rebuys: null }), ranking_id: 1 }, { ...day('b', '2026-04-05', 50), ranking_id: 1 }]
  const titles = computeTitles(input({ days, rings })).get('a')!
  // 選んでいなければ、称号を持っていても出さない
  assert.equal(pickShown(titles, null, '2026-04-29'), null)
  // 選んだ称号が期間内なら出す
  assert.equal(pickShown(titles, 'ring-king:2026-04', '2026-04-29')!.key, 'ring-king:2026-04')
  // 期間が過ぎたら出さない（ほかの称号に勝手に変えない）
  assert.equal(pickShown(titles, 'ring-king:2026-04', '2026-05-01'), null)
  // 持っていない称号を選んでいても出さない
  assert.equal(pickShown(titles, 'win:50', '2026-05-01'), null)
  assert.equal(pickShown(titles, 'play:1', '2026-05-01')!.key, 'play:1')
  assert.equal(pickShown(titles, 'none', '2026-05-01'), null)
  assert.equal(pickShown([], null, '2026-05-01'), null)
})

test('ネームプレートのキーの確認', () => {
  assert.equal(isPlate('felt'), true)
  assert.equal(isPlate('rainbow'), false)
  assert.equal(isPlate(null), false)
})


test('手で渡した称号：ロイヤルフラッシュと特別賞。半券は渡した年月', () => {
  const t = computeTitles(input({ manual: [
    { id: 1, player_key: 'a', kind: 'royal', label: 'ロイヤルフラッシュ', on: '2026-11-03' },
    { id: 2, player_key: 'a', kind: 'special', label: '運営MVP', on: '2026-12-01' },
  ] }))
  const list = t.get('a')!
  assert.deepEqual(list.map((x) => x.label).sort(), ['ロイヤルフラッシュ', '運営MVP'].sort())
  assert.deepEqual(list.find((x) => x.key === 'manual:1')!.ym, ['2026', '11'])
})

test('図鑑と判定の名前・条件がずれていない（大会・特別のチケット以外は、必ず図鑑にある）', async () => {
  const { TITLE_CATALOG, catalogOf } = await import('../src/lib/titles.ts')
  // いろいろな称号が付く記録を作る
  const rings = [ring(1, '2026-04'), ring(2, '2026-05'), ring(3, '2026-06')]
  const days = rings.flatMap((r) => [`${r.period}-05`, `${r.period}-12`].flatMap((d) => [
    { ...day('a', d, 3000, { rebuys: 0, final_chips: 777 }), ranking_id: r.id },
    { ...day('b', d, 2999, { rebuys: 5, final_chips: 111 }), ranking_id: r.id },
  ]))
  const all = [...computeTitles(input({ days, rings, lateNight: [{ player_key: 'a', on: '2026-04-05' }] })).values()].flat()
  for (const t of all) {
    if (t.family === 'ticket') continue
    const c = catalogOf(t)
    assert.ok(c, `図鑑にない称号：${t.key}`)
    assert.equal(c.family, t.family, t.key)
    if (!c.prefix) {
      assert.equal(c.label, t.label, t.key)
      assert.equal(c.cond, t.cond, t.key)
    }
  }
  // 図鑑のキーは重ならない
  assert.equal(new Set(TITLE_CATALOG.map((c) => c.key)).size, TITLE_CATALOG.length)
})

test('大会の称号の型：選んだ型で付く。選んでいない・おかしな値なら、イベントはチケット（ノーマル）、1on1 は対戦チケット（赤）', () => {
  const base = { id: 3, name: '新歓リング', date: '2026-04-12', status: 'finished', players: 2 }
  const t = computeTitles(input({ events: [
    { ...base, player_key: 'a', place: 1, look: 'sakura' },
    { ...base, player_key: 'b', place: 2, look: 'sakura' },
  ] }))
  assert.deepEqual([t.get('a')![0].family, t.get('a')![0].look, t.get('a')![0].rank], ['ticket', 'sakura', 1])
  assert.deepEqual([t.get('b')![0].look, t.get('b')![0].rank], ['sakura', 2])
  const none = computeTitles(input({ events: [{ ...base, player_key: 'a', place: 1, look: null }] }))
  assert.deepEqual([none.get('a')![0].family, none.get('a')![0].look], ['ticket', 'normal'])
  const bad = computeTitles(input({ events: [{ ...base, player_key: 'a', place: 1, look: 'rainbow' }] }))
  assert.equal(bad.get('a')![0].look, 'normal')
  const tour = computeTitles(input({
    tourEntries: [1, 2].map((n) => ({ id: 5, name: '冬の陣', date: '2026-12-20', status: 'finished', entry_id: n, player_key: `p${n}`, look: null })),
    tourMatches: [{ tournament_id: 5, round: 1, player1_entry_id: 1, player2_entry_id: 2, winner_entry_id: 1 }],
  }))
  assert.deepEqual([tour.get('p1')![0].family, tour.get('p1')![0].look, tour.get('p1')![0].rank], ['vs', 'vs-red', 1])
  assert.deepEqual([tour.get('p2')![0].look, tour.get('p2')![0].rank], ['vs-red', 2])
})

test('作り直しが必要か：記録が変わった・計算のしかたが変わった・称号の日付が変わった', () => {
  const ok = { version: 5, built_version: 5, built_logic: TITLE_LOGIC, built_on: '2026-12-01' }
  assert.equal(needsRebuild(ok, '2026-12-01'), false)
  // 記録が変わったのに作り直せていない（作り直しが途中で失敗した）
  assert.equal(needsRebuild({ ...ok, version: 6 }, '2026-12-01'), true)
  // 計算のしかたを変えて本番に出した（足した列の初期値 0 も含む）
  assert.equal(needsRebuild({ ...ok, built_logic: 0 }, '2026-12-01'), true)
  // 最後の作り直しのあとに日が変わった（朝6時を過ぎた。前の日の戦の順位が決まる・確定日が来る）
  assert.equal(needsRebuild(ok, '2026-12-02'), true)
})

test('順位で決まる称号は、開催日の翌朝6時まで付かない（先に入力した人が仮の1位で取らない）', () => {
  // 12/19 の戦。a が先に入力して1人だけ（仮の1位）
  const alone = [day('a', '2026-12-19', 50, { rebuys: 0 })]
  const during = keys(computeTitles(input({ days: alone, settledBefore: '2026-12-19' })), 'a')
  for (const k of ['win:1', 'oneshot']) assert.ok(!during.includes(k), k)
  // 本人の入力だけで決まる称号と参加の段は、すぐ付く
  assert.ok(during.includes('play:1'))
  // 全員が入力し終え、翌朝6時を過ぎた（称号の日付が 12/20 になった）。本当の1位の b だけが取る
  const all = [...alone, day('b', '2026-12-19', 80, { rebuys: 0 }), day('c', '2026-12-19', 79)]
  const after = computeTitles(input({ days: all, settledBefore: '2026-12-20' }))
  assert.ok(keys(after, 'b').includes('win:1') && keys(after, 'b').includes('oneshot'))
  assert.ok(!keys(after, 'a').includes('win:1'))
  assert.ok(keys(after, 'c').includes('so-close'))
  assert.ok(!keys(computeTitles(input({ days: all, settledBefore: '2026-12-19' })), 'c').includes('so-close'))
})

test('称号の日付は日本時間の朝6時に変わる', () => {
  // 2026-12-20 05:59（日本時間）＝ 12-19 20:59（UTC）
  assert.equal(titleDayJst(new Date('2026-12-19T20:59:00Z')), '2026-12-19')
  assert.equal(titleDayJst(new Date('2026-12-19T21:00:00Z')), '2026-12-20')
})

test('イベントの称号を優勝だけにすると、2位には準優勝が付かない', () => {
  const base = { id: 8, name: '年末リング', date: '2026-12-26', status: 'finished', players: 3, look: null }
  const events = [
    { ...base, player_key: 'a', place: 1, title_places: 1 },
    { ...base, player_key: 'b', place: 2, title_places: 1 },
    { ...base, player_key: 'c', place: 3, title_places: 1 },
  ]
  const t = computeTitles(input({ events }))
  assert.deepEqual(keys(t, 'a'), ['event:8:win'])
  assert.equal(t.get('b'), undefined)
  // 準優勝まで（2）にすると付く
  const two = computeTitles(input({ events: events.map((e) => ({ ...e, title_places: 2 })) }))
  assert.deepEqual(keys(two, 'b'), ['event:8:final'])
})

test('キャッシュゲームのイベント：同じ順位の人はどちらも付く。最下位でも一番槍は付かない', () => {
  const base = { id: 9, name: '聖夜杯', date: '2026-12-24', status: 'finished', players: 4, look: null, format: 'cash' }
  const t = computeTitles(input({ events: [
    { ...base, player_key: 'a', place: 1 },
    { ...base, player_key: 'b', place: 2 },
    { ...base, player_key: 'c', place: 2 },
    { ...base, player_key: 'd', place: 4 },
  ] }))
  assert.deepEqual(keys(t, 'a'), ['event:9:win'])
  assert.deepEqual(keys(t, 'b'), ['event:9:final'])
  assert.deepEqual(keys(t, 'c'), ['event:9:final'])
  assert.equal(t.get('d'), undefined)
  // 確定する前（開催中）は何も付かない
  const running = computeTitles(input({ events: [{ ...base, status: 'running', player_key: 'a', place: null }] }))
  assert.equal(running.get('a'), undefined)
})

test('季節の大会の型：クリスマスはチケット、お正月は祝儀袋の札で付く', () => {
  const base = { id: 4, name: '聖夜杯', date: '2026-12-24', status: 'finished', players: 2 }
  const xmas = computeTitles(input({ events: [{ ...base, player_key: 'a', place: 1, look: 'xmas' }] }))
  assert.deepEqual([xmas.get('a')![0].family, xmas.get('a')![0].look], ['ticket', 'xmas'])
  const noshi = computeTitles(input({ events: [{ ...base, player_key: 'a', place: 2, look: 'noshi' }] }))
  assert.deepEqual([noshi.get('a')![0].family, noshi.get('a')![0].look, noshi.get('a')![0].rank], ['noshi', 'noshi', 2])
})

test('イベントの称号を「称号なし」にすると、優勝にも付かない（一番槍は付く）', () => {
  const base = { id: 10, name: '練習会', date: '2026-12-27', status: 'finished', players: 2, look: null, title_places: 0 }
  const t = computeTitles(input({ events: [{ ...base, player_key: 'a', place: 1 }, { ...base, player_key: 'b', place: 2 }] }))
  assert.equal(t.get('a'), undefined)
  assert.deepEqual(keys(t, 'b'), ['first-out:10'])
})

test('称号の名前に「優勝」を付けない大会は、大会名だけの称号になる', () => {
  const base = { id: 11, name: '聖夜杯', date: '2026-12-25', status: 'finished', players: 2, look: 'xmas', format: 'cash', suffix: 0 }
  const t = computeTitles(input({ events: [{ ...base, player_key: 'a', place: 1 }, { ...base, player_key: 'b', place: 2 }] }))
  assert.equal(t.get('a')!.find((x) => x.key === 'event:11:win')!.label, '聖夜杯')
  assert.equal(t.get('b')!.find((x) => x.key === 'event:11:final')!.label, '聖夜杯')
})
