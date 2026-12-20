import { Hono, type Context } from 'hono'
import type { AppEnv } from './types'
import { errorJson, parseId } from './lib/http'
import rankings from './routes/rankings'
import { latestRingChampion, rankingScores, scores } from './routes/scores'
import { renderer } from './pages/layout'
import { HomePage } from './pages/home'
import { listRankings } from './routes/rankings'
import { listTournaments } from './routes/tournaments'
import { halfRanking, listPlayers, playerStats } from './routes/stats'
import { RankingPage } from './pages/ranking'
import { HistoryPage } from './pages/history'
import { MeBody, MyPage } from './pages/me'
import { GuidePage } from './pages/guide'
import { TournamentPage } from './pages/tournament'
import stats from './routes/stats'
import tournaments from './routes/tournaments'
import { exportCsv } from './routes/export'
import auth, { devLoginEnabled } from './routes/auth'
import { LoginPage } from './pages/login'
import { HowtoPage } from './pages/howto'
import { ErrorPage } from './pages/error'
import { BannedPage } from './pages/banned'
import { HalfPage } from './pages/half'
import { AdminPage } from './pages/admin'
import admin from './routes/admin'
import events from './routes/events'
import { EventPage } from './pages/event'
import { optionalLogin, requireAdmin, requireLogin, sameOriginOnly, setMemberView } from './lib/session'
import { foul } from './lib/foul'
import titles from './routes/titles'
import { loadShownTitles, rebuildTitles, refreshTitlesAfterWrite, withTitles } from './lib/title-store'

// アプリ本体（URL末尾の「/」の有無はどちらでも同じ画面にする）
const app = new Hono<AppEnv>({ strict: false })

// 他のサイトから送られてきた書き込み操作を拒否する
app.use('*', sameOriginOnly)
app.use('*', renderer)

// 記録が変わる操作のあとに、称号を作り直す
// 作り直しが終わってから返事を返す（画面が返事を受け取ってすぐ、手に入れた称号のお知らせを出せるように）
// 作り直しに失敗しても、操作そのものは成功しているので、エラーにはしない（次の作り直しで追いつく）
// 書き込み（GET 以外）と、ログイン（ログイン時に過去の記録が自動でひも付くため）が対象。称号の表示の選択・お知らせ・表示の切り替え・ログアウトは記録を変えないので除く
app.use('*', async (c, next) => {
  await next()
  const path = c.req.path
  const write = c.req.method !== 'GET' || path === '/auth/callback'
  const skip = path.startsWith('/api/titles') || path === '/api/member-view' || path === '/auth/logout'
  if (!write || skip || c.res.status >= 400) return
  try {
    await refreshTitlesAfterWrite(c.env.DB)
  } catch (e) {
    console.error('称号の作り直しに失敗しました', e)
  }
})

// ログイン（ここまではログインしていなくても使える）
app.route('/auth', auth)
app.get('/login', (c) =>
  c.render(<LoginPage error={c.req.query('error')} devLogin={devLoginEnabled(c.env, c.req.url)} />, { title: 'ログイン | ポーカー部' })
)
// 新入生向けのポーカーの遊び方（ログイン画面からリンクする）
app.get('/howto', optionalLogin, (c) => c.render(<HowtoPage />, { title: 'テキサスホールデムのルール・役・遊び方 | ポーカー部' }))

// ここから下はすべてログインが必要
app.use('*', requireLogin)
// 退場処分中の人には、どの画面を開いても退場の画面を出す（API は requireLogin が断る）
app.use('*', async (c, next) => {
  if (!c.get('user').banned) return next()
  c.status(403)
  return c.render(<BannedPage />, { title: '退場処分中 | ポーカー部' })
})

// API
app.route('/api/rankings', rankings)
app.route('/api/rankings', rankingScores)
app.route('/api/scores', scores)
app.route('/api/stats', stats)
app.route('/api/tournaments', tournaments)
app.route('/api/events', events)
app.route('/api/titles', titles)
// 管理者の「一般部員として表示」の切り替え（表示中でも戻せるよう、requireAdmin は通さない）
app.post('/api/member-view', setMemberView)
app.use('/api/admin/*', requireAdmin)
app.route('/api/admin', admin)
app.all('/api/*', (c) => errorJson(c, 404, 'APIが見つかりません'))

// CSVエクスポート
app.get('/ranking/:id/export', exportCsv)

// 画面の JS が最初に取りに行く API を、サーバーの中で同じように呼んで、結果を画面に埋め込む（preload）
// API そのものを呼ぶので、権限・エラーの扱い・中身は JS が取りに行ったときと同じ。うまくいかなかったものは埋め込まず、JS がいつもどおり取りに行く
// 1回の画面表示で、ブラウザとサーバーの往復が1回で済む（空の枠が出てから中身が出る、の間がなくなる）
async function preloadApis(c: Context<AppEnv>, paths: string[]) {
  const out: Record<string, unknown> = {}
  await Promise.all(
    paths.map(async (path) => {
      try {
        const res = await app.fetch(new Request(new URL(path, c.req.url), { headers: c.req.raw.headers }), c.env, c.executionCtx)
        if (res.ok) out[path] = await res.json()
      } catch (e) {
        console.error('最初のデータの埋め込みに失敗しました', path, e)
      }
    })
  )
  return out
}

// 画面
// ホームは、一覧をサーバーで埋めて返す（空の画面が一瞬見えないように）
app.get('/', async (c) => {
  const me = c.get('user').discord_id
  const [rankingList, tournamentList, half, champion, shown] = await Promise.all([
    listRankings(c.env.DB, me),
    listTournaments(c.env.DB, me),
    halfRanking(c.env.DB, null),
    latestRingChampion(c.env.DB),
    loadShownTitles(c.env.DB, (task) => c.executionCtx.waitUntil(task)),
  ])
  // 半期の上位と優勝バナーの名前の上に、称号を出す
  const data = {
    rankings: rankingList,
    tournaments: tournamentList,
    half: { ...half, rows: withTitles(half.rows, shown) },
    champion: champion && { ...champion, winners: withTitles(champion.winners, shown) },
  }
  return c.render(<HomePage data={data} me={me} />, { title: 'ポーカー部 スコア集計', script: 'home.js' })
})
app.get('/ranking/:id', async (c) => {
  const id = parseId(c.req.param('id'))
  if (id === null) return c.notFound()
  // イベントは順位で記録する別の画面にする
  const ranking = await c.env.DB.prepare('SELECT kind FROM rankings WHERE id = ?').bind(id).first<{ kind: string }>()
  if (ranking?.kind === 'event') return c.redirect(`/event/${id}`)
  const preload = await preloadApis(c, [`/api/rankings/${id}/summary`, `/api/rankings/${id}/scores`])
  return c.render(<RankingPage id={id} />, { title: 'ランキング | ポーカー部', script: ['chart.js', 'ranking.js'], edit: true, preload })
})
app.get('/ranking/:id/history', async (c) => {
  const id = parseId(c.req.param('id'))
  if (id === null) return c.notFound()
  const preload = await preloadApis(c, [`/api/rankings/${id}/summary`, `/api/rankings/${id}/scores`])
  return c.render(<HistoryPage id={id} />, { title: '入力履歴 | ポーカー部', script: 'history.js', edit: true, preload })
})
app.get('/event/:id', async (c) => {
  const id = parseId(c.req.param('id'))
  if (id === null) return c.notFound()
  const preload = await preloadApis(c, [`/api/events/${id}`])
  return c.render(<EventPage id={id} />, { title: 'イベント | ポーカー部', script: 'event.js', edit: true, preload })
})
app.get('/tournament/:id', async (c) => {
  const id = parseId(c.req.param('id'))
  if (id === null) return c.notFound()
  const preload = await preloadApis(c, [`/api/tournaments/${id}`])
  return c.render(<TournamentPage id={id} />, { title: 'トーナメント | ポーカー部', script: 'tournament.js', edit: true, preload })
})
// 半期は half.js と同じ形のパスにする（?term= があれば付ける）
app.get('/half', async (c) => {
  const term = c.req.query('term')
  const preload = await preloadApis(c, [term ? `/api/stats/half?term=${encodeURIComponent(term)}` : '/api/stats/half'])
  return c.render(<HalfPage />, { title: '半期ランキング | ポーカー部', script: 'half.js', preload })
})
app.get('/guide', (c) => c.render(<GuidePage />, { title: '使い方 | ポーカー部' }))
// 管理者ページ（管理者以外はホームへ戻す）
app.get('/admin', (c) => {
  if (!c.get('user').is_admin) return c.redirect('/')
  return c.render(<AdminPage />, { title: '管理者ページ | ポーカー部', script: 'admin.js' })
})
// マイページは、成績をサーバーで埋めて返す（空の画面が一瞬見えないように）
app.get('/me', async (c) => {
  const user = c.get('user')
  const [data, players] = await Promise.all([
    playerStats(c.env.DB, user.discord_id, user),
    // 他の人に切り替えられるのは管理者だけなので、選択肢も管理者のときだけ
    user.is_admin ? listPlayers(c.env.DB) : Promise.resolve([]),
  ])
  return c.render(<MyPage data={data} players={players} me={{ id: user.discord_id, name: user.username }} />, {
    title: 'マイページ | ポーカー部',
    script: 'me.js',
    edit: true,
  })
})
// マイページで表示する人を切り替えたときの、成績の部分だけのHTML（他の人の成績は管理者だけ）
app.get('/me/stats', async (c) => {
  const user = c.get('user')
  const player = c.req.query('player') || user.discord_id
  if (player !== user.discord_id && !user.is_admin) return foul(c, '他の人の成績の閲覧')
  return c.html(<MeBody data={await playerStats(c.env.DB, player, user)} />)
})

// 見つからないページ（APIは { error } を返し、画面はエラー用の画面を出す）
app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) return errorJson(c, 404, 'APIが見つかりません')
  c.status(404)
  return c.render(<ErrorPage status={404} />, { title: 'ページが見つかりません | ポーカー部' })
})

// 想定外のエラー（詳細はログにだけ出し、利用者には出さない。API 以外（画面やログアウトなどのフォーム送信）はエラー用の画面を出す）
app.onError((err, c) => {
  console.error(err)
  if (c.req.path.startsWith('/api/')) return errorJson(c, 500, 'サーバーでエラーが発生しました')
  c.status(500)
  return c.render(<ErrorPage status={500} />, { title: 'エラー | ポーカー部' })
})

// 週1回の作り直し（月曜 日本時間 0:05）。ふだんは記録が変わったときと、毎朝6時（日本時間）を過ぎて最初に画面が開かれたときに作り直すので、念のための分。wrangler.toml の [triggers]
export default {
  fetch: app.fetch,
  scheduled: (_event: ScheduledController, env: AppEnv['Bindings'], ctx: ExecutionContext) => {
    ctx.waitUntil(rebuildTitles(env.DB))
  },
}
