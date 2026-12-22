// 半期ランキング画面：半期（前期4〜9月・後期10〜3月）の月間リングの合計で並べた順位表（データは half.js が取得・描画する）
export const HalfPage = () => (
  <div id="page">
    <header class="page-header">
      <a href="/" class="btn btn-small">← 一覧</a>
    </header>
    <h1>
      <span id="half-badge"></span>
      <span id="half-title">読み込み中…</span>
    </h1>

    <label class="filter">
      表示する半期
      <select id="term-filter"></select>
    </label>

    <div class="notice">
      <p>半期内の月間リングのScoreを合計した順位です。参加回数は、参加した日数です。</p>
      <p id="half-provisional" hidden>集計中の半期は暫定です。最後の月の月間リングが確定すると、この半期の順位も確定します。</p>
    </div>

    <h2>順位表</h2>
    <div class="card table-card rank-card">
      {/* 順位表（行は ranking.js・half.js が common.js の standingRow で作る）。称号は名前の上、ネームプレートは行の背景 */}
      <div class="rank-list" role="table" aria-label="順位表">
        <div class="rank-head" role="row">
          <span role="columnheader">順位</span>
          <span role="columnheader">名前</span>
          <span role="columnheader" class="rr-num">合計Score</span>
          <span role="columnheader" class="rr-num">参加</span>
        </div>
        <div id="standings-body" class="rank-rows" role="rowgroup"></div>
      </div>
      <p id="empty" class="muted empty-note" hidden>この半期の記録はまだありません</p>
    </div>
  </div>
)
