import { CUP_TYPES, DEFAULT_EVENT_LOOK, DEFAULT_TOUR_LOOK } from '../lib/titles'
import { termOf } from '../lib/period'
// 複数の画面で使う部品（サーバーで画面を作るとき用）

// 受付中・開催中・終了のラベル（イベント・トーナメント共通）
export const ENTRY_STATUS = { entry: ['受付中', 'badge-open'], running: ['開催中', 'badge-grace'], finished: ['終了', 'badge-closed'] } as const

// 月間リングの状態ラベル（開催中・締め間近・確定）
export const RingBadge = ({ status }: { status: string }) =>
  status === 'open' ? (
    <span class="badge badge-open">開催中</span>
  ) : status === 'grace' ? (
    <span class="badge badge-grace">締め間近</span>
  ) : (
    <span class="badge badge-closed">確定</span>
  )

// 機能ごとのアイコン（ホームの見出し・使い方ページで使う。線で描き、色は CSS の .home-icon-* で付ける）
const Svg = ({ children }: { children: unknown }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    {children}
  </svg>
)
// ポーカーチップ（月間リング）
export const IconRing = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
  </Svg>
)
// 星（イベント）
export const IconEvent = () => (
  <Svg>
    <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
  </Svg>
)
// トロフィー（トーナメント）
export const IconTournament = () => (
  <Svg>
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" />
  </Svg>
)
// 表彰台（半期ランキング）
export const IconHalf = () => (
  <Svg>
    <path d="M3 21h18M5 21v-6h4v6M10 21V9h4v12M15 21v-9h4v9M12 3l1 2 2 .3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L9 5.3l2-.3z" />
  </Svg>
)
// 勲章のリボン（称号・ネームプレート・レベル）。金で塗りつぶしたメダルに、紺の星（色は CSS の .home-icon-title）
export const IconTitle = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8.2 13.2 6.6 22.2l5.4-2.8 5.4 2.8-1.6-9z" fill="currentColor" opacity="0.8" />
    <circle cx="12" cy="9" r="6.6" fill="currentColor" />
    <path d="M12 5.2l1.15 2.35 2.6.38-1.88 1.83.44 2.58L12 11.12l-2.31 1.22.44-2.58-1.88-1.83 2.6-.38z" fill="var(--title-icon-star)" />
  </svg>
)
// 人（マイページ）
export const IconMe = () => (
  <Svg>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
  </Svg>
)

// 大会の称号の型を選ぶプルダウン。最初はイベントならチケット（ノーマル）、1on1 なら対戦チケット（赤）を選んだ状態にする
// data-default：型がまだ決まっていない大会を「情報を変える」で開いたときに選ぶ型（common.js の fillInfoForm）
export const CupLookSelect = ({ id, kind }: { id: string; kind: 'event' | 'tour' }) => {
  const def = kind === 'event' ? DEFAULT_EVENT_LOOK : DEFAULT_TOUR_LOOK
  return (
    <select id={id} data-default={def}>
      {CUP_TYPES.map((t) => (
        <option value={t.key} selected={t.key === def}>{t.name}</option>
      ))}
    </select>
  )
}

// 説明の「?」アイコン。押すと、すぐ下に説明が開く（もう一度押すと閉じる。開け閉めは common.js）
// 見出しや入力欄の名前の横に置く。text を付けると「? 説明」のような横長のボタンになる（折りたたみの中の説明用）
export const Help = ({ children, text }: { children: unknown; text?: string }) => (
  <>
    <button type="button" class={text ? 'help-btn help-btn-wide' : 'help-btn'} aria-expanded="false" aria-label={text ?? '説明を見る'}>
      <span aria-hidden="true">?</span>
      {text && <span class="help-btn-text">{text}</span>}
    </button>
    <span class="help-pop" hidden>{children}</span>
  </>
)

// 入力欄の名前と「?」を1行に並べる（説明は名前の下に開く）
export const FieldTitle = ({ title, children }: { title: string; children?: unknown }) => (
  <span class="field-title">
    {title}
    {children ? <Help>{children}</Help> : null}
  </span>
)

// 大会の称号の名前に「優勝」「準優勝」を付けるかのチェック（外すと大会名だけの称号になる）
export const TitleSuffixCheck = ({ id, wrapId }: { id: string; wrapId?: string }) => (
  <label class="check-row" id={wrapId} hidden={wrapId ? true : undefined}>
    <input id={id} type="checkbox" checked />
    称号の名前に「優勝」「準優勝」を付ける
  </label>
)

// イベントの称号を何位まで渡すか（準優勝まで・優勝だけ・称号なし）を選ぶ欄
export const TitlePlacesSelect = ({ id }: { id: string }) => (
  <label>
    称号を渡す順位
    <select id={id}>
      <option value="2">準優勝まで（1位と2位）</option>
      <option value="1">優勝だけ（1位）</option>
      <option value="0">称号なし</option>
    </select>
  </label>
)

// ---- ホームの一覧の、半期ごとの切り替え（見出しの右の「‹ 期間 ›」。動かすのは public/home.js） ----
// 日付（YYYY-MM-DD）または年月（YYYY-MM）が属する半期（例：2026-2）
export const termOfDate = (date: string) => termOf(date.slice(0, 7))
// 半期の短い名前（例：2026-2 → 2026 後期）
export const termShort = (term: string) => {
  const [y, h] = term.split('-')
  return `${y} ${h === '1' ? '前期' : '後期'}`
}
// 切り替え（terms は古い順。最初は最新を選んだ状態。1つしかないときは出さない）
// target：切り替える一覧の id（その中の [data-term] の項目を見せる・隠す）。half を付けると半期ランキングのカード用
export const TermSwitch = ({ target, terms, current }: { target: string; terms: string[]; current: string }) => {
  if (terms.length <= 1) return null
  const i = terms.indexOf(current)
  return (
    <div class="term-sw" data-target={target} data-terms={terms.join(',')} data-current={current}>
      <button type="button" class="term-sw-btn" data-step="-1" aria-label="前の半期" disabled={i <= 0}>‹</button>
      <span class="term-sw-label" aria-live="polite">{termShort(current)}</span>
      <button type="button" class="term-sw-btn" data-step="1" aria-label="次の半期" disabled={i >= terms.length - 1}>›</button>
    </div>
  )
}
