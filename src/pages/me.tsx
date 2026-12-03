// マイページ：月間リング・イベント・トーナメントの通算成績。サーバーで最初から埋めて返す（空の画面が一瞬見えないように）
// 管理者が「表示する人」を切り替えたときは、成績の部分（MeBody）だけをサーバーで作り直して差し替える（/me/stats。URLは変わらない）
// 一覧の半期ごとの切り替え（‹ 期間 ›）は me.js（common.js の setupTermSwitches）が見せる・隠すで行う。見た目を作るのはこのファイルだけ
import { amountClass, formatAmount, formatDay } from '../lib/format'
import type { PlayerStats, RingGame } from '../routes/stats'
import { RingBadge, TermSwitch, termOfDate } from './parts'
import { PLATES, TITLE_CATALOG, TITLE_TABS, catalogOf, plateClass, type CatalogItem, type Title } from '../lib/titles'

// 称号の札を置く場所（titles.js が札に置き換える）
const TitleSlot = ({ title, expired }: { title: Title | CatalogItem; expired?: boolean }) => (
  <span data-tt={JSON.stringify(title)} data-expired={expired ? '1' : undefined}></span>
)

// 称号とネームプレートの設定（自分のマイページだけ）。押すと me.js が保存する
const TitleSettings = ({ data }: { data: PlayerStats }) => {
  const { titles, plate } = data.titles
  const pressed = (on: boolean) => (on ? 'true' : 'false')
  // タブごとの並び：図鑑の順に、持っている称号はそのまま（期間限定などは取った分すべて）、持っていない称号は取り方と一緒に薄く出す
  type Earned = (typeof titles)[number]
  const tabs = TITLE_TABS.map((tab) => {
    const rows: { earned?: Earned; locked?: CatalogItem }[] = []
    let owned = 0
    let total: number | null = 0
    if (tab.key === 'cup') {
      // 大会・特別：図鑑にない（大会ごとに増える）ので、持っているものだけ
      for (const t of titles) if (!catalogOf(t)) rows.push({ earned: t })
      owned = rows.length
      total = null
    } else {
      for (const c of TITLE_CATALOG.filter((x) => x.tab === tab.key)) {
        const mine = titles.filter((t) => catalogOf(t)?.key === c.key)
        total = (total ?? 0) + 1
        if (mine.length > 0) owned++
        if (mine.length > 0) mine.forEach((t) => rows.push({ earned: t }))
        else rows.push({ locked: c })
      }
    }
    return { ...tab, rows, owned, total }
  })
  // 最初に開くタブ：付けている称号のタブ。なければ「勝ちの段」
  const shownCatalog = data.titles.shown ? catalogOf(data.titles.shown) : undefined
  const openTab = data.titles.shown ? (shownCatalog ? shownCatalog.tab : 'cup') : 'win'
  return (
    <section id="title-settings">
      <h2 class="me-section">称号とネームプレート</h2>

      <div class="card tt-settings">
        <h3 class="tt-settings-title">称号</h3>
        <button type="button" class="tt-choice tt-choice-plain" data-choice="" aria-pressed={pressed(data.titles.shown === null)}>
          付けない
        </button>

        {/* 種類ごとのタブ（押すと me.js が切り替える）。数字は「持っている数 / 全部の数」 */}
        <div class="tt-tabs" role="tablist">
          {tabs.map((tab) => (
            <button type="button" role="tab" class="tt-tab" data-tab={tab.key} aria-selected={tab.key === openTab ? 'true' : 'false'}>
              {tab.name}
              <small>{tab.total === null ? `${tab.owned}` : `${tab.owned}/${tab.total}`}</small>
            </button>
          ))}
        </div>

        {tabs.map((tab) => (
          <div class="tt-panel" role="tabpanel" data-panel={tab.key} hidden={tab.key !== openTab}>
            <div class="tt-choices">
              {tab.rows.length === 0 && <p class="muted">まだありません</p>}
              {tab.rows.map((row) =>
                row.earned ? (
                  <button type="button" class="tt-choice tt-small" data-choice={row.earned.key} aria-pressed={pressed(data.titles.shown?.key === row.earned.key)} disabled={!row.earned.usable}>
                    <TitleSlot title={row.earned} expired={!row.earned.usable} />
                    <small>
                      {row.earned.cond}
                      {row.earned.to && (row.earned.usable ? `（${formatDay(row.earned.to)}まで）` : '（期限切れ）')}
                    </small>
                  </button>
                ) : (
                  <div class="tt-choice tt-small tt-locked">
                    {/* まだ取っていない称号は、札のデザインを見せず、名前だけを無地の枠に入れる */}
                    <span class={row.locked!.sub ? 'tt-unknown tt-unknown-en' : 'tt-unknown'}>{row.locked!.sub ?? row.locked!.label}</span>
                    <small>{row.locked!.secret ? '???' : row.locked!.cond}</small>
                  </div>
                )
              )}
            </div>
          </div>
        ))}
      </div>

      <div class="card tt-settings">
        <h3 class="tt-settings-title">ネームプレート</h3>
        <div class="tt-plates">
          <button type="button" class="tt-plate tt-plate-none" data-plate="" aria-pressed={pressed(plate === null)}>
            なし
          </button>
          {PLATES.map((p) => (
            <button type="button" class={`tt-plate ${plateClass(p.key)}`} data-plate={p.key} aria-pressed={pressed(plate === p.key)}>
              {p.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

// 成績の1行（左に項目名、右に数字と単位）。big は大きく色付きで目立たせる
const Row = ({ id, label, sub, big, value, unit, cls }: {
  id: string
  label: string
  sub?: boolean
  big?: boolean
  value: string
  unit?: string
  cls?: string
}) => (
  <div class={`stat-row${sub ? ' stat-row-sub' : ''}${big ? ' stat-row-big' : ''}`}>
    <span class="stat-label">{label}</span>
    <span id={id} class={`stat-value ${cls ?? ''}`}>
      <span class="stat-num">{value}</span>
      {unit && value !== '-' && <span class="stat-unit">{unit}</span>}
    </span>
  </div>
)

// 割合（%の数字だけ）。分母が0なら「-」
const percent = (part: number, whole: number) => (whole ? String(Math.round((part / whole) * 100)) : '-')
// 平均（小数1桁の数字だけ）。値がなければ「-」
const avg = (value: number | null | undefined) => (value === null || value === undefined ? '-' : value.toFixed(1))

// 月間リングの1戦ごとの棒グラフ（左から古い順。プラスは緑で上、マイナスは赤で下。その日の1位は金の点）
const GameBars = ({ games, scale }: { games: RingGame[]; scale: number }) => {
  const width = 300
  const mid = 24
  const tall = 18
  const step = Math.min(20, width / Math.max(games.length, 1))
  const bar = step * 0.7
  return (
    <svg class="ring-games-bars" viewBox={`0 0 ${width} 44`} preserveAspectRatio="xMinYMid meet" role="img" aria-label="1戦ごとの Score">
      <line class="ring-games-zero" x1="0" x2={String(width)} y1={String(mid)} y2={String(mid)} />
      {games.map((game, i) => {
        const h = Math.max(2, (Math.abs(game.amount) / scale) * tall)
        const x = i * step
        const y = game.amount >= 0 ? mid - h : mid
        return (
          <>
            <rect class={game.amount >= 0 ? 'bar-plus' : 'bar-minus'} x={x.toFixed(1)} y={y.toFixed(1)} width={bar.toFixed(1)} height={h.toFixed(1)} rx="1.5" />
            {game.rank === 1 && <circle class="bar-first" cx={(x + bar / 2).toFixed(1)} cy={(y - 4).toFixed(1)} r="2.6" />}
          </>
        )
      })}
    </svg>
  )
}

// 月間リングの1戦ごとの表（日付・その日の順位と人数・Score・リバイ・最終チップ。分からない値は「—」）
const GameTable = ({ games }: { games: RingGame[] }) => (
  <table class="ring-games-table">
    <thead>
      <tr><th>日付</th><th>順位</th><th>Score</th><th>リバイ</th><th>最終チップ</th></tr>
    </thead>
    <tbody>
      {games.map((game) => (
        <tr>
          <td>{game.played_on.slice(5).replace('-', '/')}</td>
          <td class={`ring-games-rank${game.rank === 1 ? ' first' : ''}`}><b>{game.rank}位</b><small> / {game.players}人</small></td>
          <td class={`ring-games-score ${amountClass(game.amount)}`}>{formatAmount(game.amount)}</td>
          <td class={game.rebuys === null ? 'dim' : ''}>{game.rebuys === null ? '—' : game.rebuys}</td>
          <td class={game.final_chips === null ? 'dim' : ''}>{game.final_chips === null ? '—' : game.final_chips}</td>
        </tr>
      ))}
    </tbody>
  </table>
)

// 選んだ人の成績（名前・印と、記録がある欄だけ）
export const MeBody = ({ data }: { data: PlayerStats }) => {
  const g = data.games
  const r = data.rings
  const ev = data.events
  const tm = data.tournaments
  const draws = Number(g.count) - Number(g.wins) - Number(g.losses)
  const nothing = Number(g.count) + ev.count + tm.count === 0
  // 一覧は半期ごとに切り替える（最初は最新の半期）
  const termsOf = (dates: string[]) => {
    const terms = [...new Set(dates.map(termOfDate))].sort()
    return { terms, latest: terms[terms.length - 1] ?? '' }
  }
  const ringT = termsOf(data.ring_list.map((r) => r.period))
  // 棒グラフの目盛り：同じ半期のリングどうしでそろえる（その半期でいちばん大きい勝ち負けの幅）
  const ringScale = new Map<string, number>()
  for (const ring of data.ring_list) {
    const term = termOfDate(ring.period)
    for (const game of ring.games) ringScale.set(term, Math.max(ringScale.get(term) ?? 1, Math.abs(game.amount)))
  }
  const evT = termsOf(ev.list.map((e) => e.date))
  const tmT = termsOf(tm.list.map((t) => t.date))
  return (
    <>
      {/* プロフィール（ステータス型）。地の色はネームプレート（選んでいなければ黒）。上に名前と LV、称号と印、EXP のゲージ、成績 */}
      <div class={`ps ${plateClass(data.titles.plate ?? 'sumi')} tt-np-cut`}>
        <div class="ps-top">
          <span>PLAYER STATUS</span>
          {data.since && <span>SINCE {data.since.replace('-', '.')}</span>}
        </div>
        <div class="ps-head">
          <p class="ps-name">
            <span id="player-name">{data.name}</span>
            <small>さん</small>
          </p>
          <p class="ps-lv">
            <small>LV</small>
            <strong>{data.level.level}</strong>
          </p>
        </div>
        {(data.titles.shown || data.club_member || data.admin) && (
          <div class="ps-mid tt-small">
            {data.titles.shown && <TitleSlot title={data.titles.shown} />}
            {/* 競技ポーカー部のロールを持っている人・管理者（ポーカー運営サーバーのメンバー） */}
            {data.club_member && <span class="ps-role">部員</span>}
            {data.admin && <span class="ps-role admin">管理者</span>}
          </div>
        )}
        <div class="ps-exp">
          <div class="ps-exp-row">
            <b>EXP</b>
            <span>次のレベルまで あと {data.level.toNext}</span>
          </div>
          <div class="ps-gauge" role="img" aria-label={`次のレベルまで ${data.level.into} / ${data.level.need}`}>
            <i style={`width:${Math.round((data.level.into / data.level.need) * 100)}%`}></i>
          </div>
        </div>
        <div class="ps-stats">
          <div class="ps-stat"><small>参加回数</small><strong>{Number(g.count) + ev.count + tm.count}</strong></div>
          <div class="ps-stat"><small>5位以内</small><strong>{Number(g.top5)}</strong></div>
          <div class="ps-stat"><small>通算Score</small><strong class={amountClass(Number(g.total))}>{formatAmount(Number(g.total))}</strong></div>
        </div>
      </div>

      {nothing && <p class="muted">まだ記録がありません</p>}

      {/* 月間リングの成績（記録がある人だけ） */}
      {Number(g.count) > 0 && (
        <div>
          <h2 class="me-section">1戦ごとの成績</h2>
          <p class="note me-section-note">月間リングの1日を1戦として集計（プラスで終えたら勝ち）</p>
          <div class="stat-list">
            <div class="card stat-card"><Row id="game-count" label="参加" value={String(g.count)} unit="戦" /></div>
            <div class="card stat-card">
              <Row id="game-firsts" label="1位" big value={String(g.firsts)} unit="回" />
              <Row id="game-first-rate" label="1位率" sub value={percent(Number(g.firsts), Number(g.count))} unit="%" />
            </div>
            <div class="card stat-card">
              <Row id="game-avg-rank" label="平均順位" value={avg(g.avg_rank)} unit="位" />
              <Row id="game-avg-players" label="平均参加人数" sub value={avg(g.avg_players)} unit="人" />
            </div>
            <div class="card stat-card">
              <Row id="game-total" label="通算Score" value={formatAmount(Number(g.total))} cls={amountClass(Number(g.total))} />
            </div>
            <div class="card stat-card">
              <Row id="game-winrate" label="勝率" big value={percent(Number(g.wins), Number(g.count))} unit="%" />
              <Row id="game-record" label="勝敗" sub value={`${g.wins}勝 ${g.losses}敗${draws ? ` ${draws}分` : ''}`} />
            </div>
          </div>

          <h2 class="me-section">月間リングの成績</h2>
          <p class="note me-section-note">確定した月間リング戦のみ集計</p>
          <div class="stat-list">
            <div class="card stat-card"><Row id="ring-count" label="参加" value={String(r.count)} unit="回" /></div>
            <div class="card stat-card">
              <Row id="ring-firsts" label="1位" big value={String(r.firsts)} unit="回" />
              <Row id="ring-first-rate" label="1位率" sub value={percent(r.firsts, r.count)} unit="%" />
            </div>
            <div class="card stat-card">
              <Row id="ring-avg-rank" label="平均順位" value={avg(r.avg_rank)} unit="位" />
              <Row id="ring-avg-players" label="平均参加人数" sub value={avg(r.avg_players)} unit="人" />
            </div>
          </div>

          {/* 月間リングごとの順位（確定前のものは暫定） */}
          <h2 class="me-section">月間リングごとの順位</h2>
          <div class="me-term"><TermSwitch target="ring-list" terms={ringT.terms} current={ringT.latest} /></div>
          <ul id="ring-list" class="list term-list">
            {data.ring_list.map((ring) => (
              <li class="card list-item" data-term={termOfDate(ring.period)} hidden={termOfDate(ring.period) !== ringT.latest}>
                {/* 押すと、1戦ごとの表が開く。下の棒グラフはいつも出す */}
                <button type="button" class="ring-games-head" aria-expanded="false" aria-controls={`ring-games-${ring.id}`}>
                  <span class="ring-games-main">
                    <span class="list-title">
                      <RingBadge status={ring.status} />
                      {ring.name}
                    </span>
                    <span class="list-meta">
                      {`${ring.status === 'closed' ? '' : '暫定 '}${ring.rank}位 / ${ring.players}人 ・ ${ring.days}戦`}
                    </span>
                  </span>
                  <span class={`history-amount ${amountClass(ring.total)}`}>{formatAmount(ring.total)}</span>
                  <span class="ring-games-chev" aria-hidden="true">
                    <svg viewBox="0 0 12 12"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
                  </span>
                  <GameBars games={ring.games} scale={ringScale.get(termOfDate(ring.period)) ?? 1} />
                </button>
                <div id={`ring-games-${ring.id}`} class="ring-games-detail" hidden>
                  <GameTable games={ring.games} />
                  <a class="ring-games-link" href={`/ranking/${ring.id}`}>このリングの順位表を見る →</a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* イベント（1日のリングトーナメント）の成績（記録がある人だけ） */}
      {ev.count > 0 && (
        <div>
          <h2 class="me-section">イベントの成績</h2>
          <div class="stat-list">
            <div class="card stat-card"><Row id="event-count" label="参加" value={String(ev.count)} unit="回" /></div>
            <div class="card stat-card">
              <Row id="event-firsts" label="優勝" big value={String(ev.firsts)} unit="回" />
              <Row id="event-top30" label="上位30%" sub value={String(ev.top30)} unit="回" />
            </div>
            <div class="card stat-card">
              <Row id="event-avg-place" label="平均順位" value={avg(ev.avg_place)} unit="位" />
              <Row id="event-avg-players" label="平均参加人数" sub value={avg(ev.avg_players)} unit="人" />
            </div>
          </div>
          <div class="me-term"><TermSwitch target="event-list" terms={evT.terms} current={evT.latest} /></div>
          <ul id="event-list" class="list me-list term-list">
            {ev.list.map((e) => (
              <li class="card list-item ev-card" data-term={termOfDate(e.date)} hidden={termOfDate(e.date) !== evT.latest}>
                <a class="list-link ev-link" href={`/event/${e.id}`}>
                  <div class="ev-main">
                    <div class="list-title">{e.name}</div>
                    <div class="list-meta">{`${e.held_on ? formatDay(e.held_on) : '開催日 未定'} ・ ${e.players}人参加`}</div>
                  </div>
                  <div class="me-place">
                    {e.place <= 3 ? <span class={`rank-chip rank-${e.place}`}>{e.place}</span> : <strong>{e.place}</strong>}
                    <span>位</span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* トーナメント（1対1の勝ち抜き戦）の成績（組み合わせが決まった大会に出た人だけ） */}
      {tm.count > 0 && (
        <div>
          <h2 class="me-section">トーナメントの成績</h2>
          <div class="stat-list">
            <div class="card stat-card"><Row id="tm-count" label="参加" value={String(tm.count)} unit="回" /></div>
            <div class="card stat-card">
              <Row id="tm-firsts" label="優勝" big value={String(tm.firsts)} unit="回" />
              <Row id="tm-seconds" label="準優勝" sub value={String(tm.seconds)} unit="回" />
            </div>
            <div class="card stat-card">
              <Row id="tm-best" label="最高成績" value={tm.best ?? '-'} />
              <Row id="tm-avg-players" label="平均参加人数" sub value={avg(tm.avg_players)} unit="人" />
            </div>
          </div>
          <div class="me-term"><TermSwitch target="tournament-list" terms={tmT.terms} current={tmT.latest} /></div>
          <ul id="tournament-list" class="list me-list term-list">
            {tm.list.map((t) => (
              <li class="tm-card" data-term={termOfDate(t.date)} hidden={termOfDate(t.date) !== tmT.latest}>
                <a class="tm-card-link me-tm-link" href={`/tournament/${t.id}`}>
                  <div class="ev-main">
                    <div class="tm-card-title">{t.name}</div>
                    <div class="tm-card-meta">{`${t.held_on ? formatDay(t.held_on) : '開催日 未定'} ・ ${t.players}人参加`}</div>
                  </div>
                  <div class={t.best === 1 ? 'me-tm-result champion' : 'me-tm-result'}>{t.result}</div>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 称号とネームプレートの設定（自分の成績のときだけ） */}
      {data.own && <TitleSettings data={data} />}
    </>
  )
}

export const MyPage = ({ data, players, me }: { data: PlayerStats; players: { player_key: string; name: string }[]; me: { id: string; name: string } }) => (
  <>
    <div class="me-header">
      <h1>戦績</h1>
    </div>

    {/* 編集モードでだけ、他の人の成績に切り替えられる（選択肢は管理者のときだけサーバーが入れる） */}
    <label class="filter admin-only">
      表示する人（編集モード）
      <select id="user-filter">
        <option value={me.id}>自分（{me.name}）</option>
        {players
          .filter((p) => p.player_key !== me.id)
          .map((p) => (
            <option value={p.player_key}>{p.name}</option>
          ))}
      </select>
    </label>

    {/* 成績の部分（人を切り替えると me.js がここだけ差し替える） */}
    <div id="me-body" class="me-body">
      <MeBody data={data} />
    </div>

    <form method="post" action="/auth/logout" class="page-footer">
      <button type="submit" class="btn btn-small">ログアウト</button>
    </form>
  </>
)
