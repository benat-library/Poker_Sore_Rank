// ランキング詳細画面：順位表・推移グラフ・入力フォーム（データは ranking.js が取得・描画する）
export const RankingPage = ({ id }: { id: number }) => (
  <div id="page" data-ranking-id={String(id)}>
    <header class="page-header">
      <a href="/" class="btn btn-small">← 一覧</a>
      <a href={`/ranking/${id}/history`} class="btn btn-small">入力履歴</a>
    </header>
    <h1>
      <span id="ranking-badge"></span>
      <span id="ranking-name">読み込み中…</span>
    </h1>

    {/* 月間リングの注意事項（ranking.js が締め日などを入れて表示する） */}
    <div id="notice" class="notice" hidden></div>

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
      <p id="empty" class="muted empty-note" hidden>まだ入力がありません</p>
    </div>

    <section id="chart-section" hidden>
      <h2>累計Scoreの推移</h2>
      <div class="card chart-card">
        <div id="chart-legend" class="chart-legend"></div>
        <div id="chart" class="chart"></div>
        <p id="chart-wait" class="muted chart-help">2日分以上の記録があるとグラフを表示します</p>
        <p id="chart-help" class="note chart-help">
          上位5人と自分を色付きで表示します。<span class="sp-break">順位表の名前をタップすると、その人の線を強調します</span>
        </p>
      </div>
    </section>

    <section id="input-section">
      <h2>Scoreを入力</h2>
      <form id="score-form" class="card form-row" novalidate>
        <p class="input-user">
          入力者：<strong id="input-user-name"></strong>
        </p>
        {/* 編集モードでは、名前を手入力して他の人の分も登録できる（空欄なら自分の記録） */}
        <label class="admin-only">
          入力する人のintra名（編集モード・空欄なら自分）
          <input id="input-for" type="text" maxlength={30} autocomplete="off" placeholder="intra名" />
          <small class="note">intra名は完全一致で判定します（大文字・小文字も区別）。違う名前で入れると、別の人として登録されます</small>
        </label>

        {/* 月間リング：最終チップ数とRebuy回数を入力し、Scoreは自動で計算する */}
        <div id="chip-fields" hidden>
          <label>
            最終チップ数
            <input id="final-chips" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="例：350" autocomplete="off" />
          </label>
          <label class="check-row">
            <input id="rebuy-check" type="checkbox" />
            Rebuyした
          </label>
          <div id="rebuy-row" class="stepper-row" hidden>
            Rebuy回数
            <div class="stepper">
              <button type="button" id="rebuy-minus" class="stepper-btn" aria-label="Rebuy回数を減らす">−</button>
              <input id="rebuys" type="text" inputmode="numeric" pattern="[0-9]*" value="1" aria-label="Rebuy回数" />
              <button type="button" id="rebuy-plus" class="stepper-btn" aria-label="Rebuy回数を増やす">＋</button>
            </div>
          </div>
          <p id="rebuy-note" class="rebuy-note" hidden>Rebuy分、evaluation pointの寄付をお願いします！！</p>
          <div class="score-preview">
            Score <strong id="score-preview">-</strong>
            <span id="score-formula" class="note"></span>
          </div>
        </div>

        {/* イベント：Scoreを直接入力する */}
        <div id="score-fields" hidden>
          Score
          <div class="amount-row">
            <div class="sign-toggle" role="group" aria-label="符号">
              <button type="button" class="sign-btn active" data-sign="1" aria-pressed="true">＋</button>
              <button type="button" class="sign-btn" data-sign="-1" aria-pressed="false">−</button>
            </div>
            <input id="amount" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="例：150" autocomplete="off" />
          </div>
        </div>
        <small class="note">※同じ日に登録したScoreは上書きされます</small>

        <label>
          日付
          <div class="date-row">
            <input id="played-on" type="date" required />
            <span id="played-on-weekday" class="weekday"></span>
          </div>
        </label>

        <button type="submit" class="btn btn-primary">送信</button>
      </form>
    </section>
    <p id="closed-note" class="card muted" hidden>このランキングは確定済みのため、入力・修正はできません</p>

    <div class="page-footer">
      <button id="export-csv" type="button" class="btn btn-small">CSVダウンロード</button>
    </div>
  </div>
)
