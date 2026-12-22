// イベント画面：申し込み・進行・順位（データは event.js が取得・描画する）
// トーナメント：受付中：申し込み → 開催中：管理者が飛んだ順にタップ → 終了：順位を表示
// キャッシュゲーム：受付中：申し込み → 開催中：本人か管理者がチップを暫定で入れる → 管理者が確定 → 終了：順位を表示

import { InfoForm } from './info-form'
import { FieldTitle, Help } from './parts'
import { BlindStructure } from './blinds'

// 星の絵（イベントの印。線で描く）
export const Star = ({ size = 28 }: { size?: number }) => (
  <svg class="ev-star" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
  </svg>
)

export const EventPage = ({ id }: { id: number }) => (
  <div id="page" data-event-id={String(id)}>
    <header class="page-header">
      <a href="/" class="btn btn-small">← 一覧</a>
    </header>

    {/* イベントの見出し（名前・開催日・説明文・状態・募集の埋まり具合） */}
    <section class="ev-hero">
      <div class="tm-hero-top">
        <span id="event-badge"></span>
        <span id="event-kind" class="ev-hero-kind">イベント</span>
      </div>
      <h1 class="ev-hero-title">
        <Star />
        <span id="event-name">読み込み中…</span>
      </h1>
      <p id="event-date" class="ev-hero-meta"></p>
      <p id="event-description" class="ev-hero-desc" hidden></p>
      <div class="tm-capacity">
        <div class="tm-capacity-text">
          <span>参加者</span>
          <strong id="entry-count"></strong>
        </div>
        <div id="capacity-bar" class="tm-capacity-bar" hidden>
          <span id="capacity-fill"></span>
        </div>
      </div>
    </section>

    <InfoForm label="イベント" kind="event" description />

    {/* ブラインドはトーナメントだけ（キャッシュゲームでは event.js が隠す） */}
    <div id="blind-wrap">
      <BlindStructure />
    </div>

    {/* 申し込み受付中 */}
    <section id="entry-section" hidden>
      <div class="card tm-entry-card">
        <p id="entry-status" class="tm-entry-status"></p>
        <button id="entry-btn" type="button" class="btn btn-primary tm-entry-btn"></button>
      </div>

      <h2>参加者</h2>
      <ul id="entry-list" class="tm-entries entries-vertical"></ul>
      <p id="entry-empty" class="muted" hidden>まだ申し込みはありません</p>

      {/* 編集モードでは、intra名を手入力して参加者を追加できる */}
      <form id="add-entry-form" class="card form-row admin-only" novalidate>
        <label>
          <FieldTitle title="intra名で参加者を追加（編集モード）">
            intra名は<b>完全一致</b>で判定します（大文字・小文字も区別）。ログインしたことのある部員と一致すれば、その部員として登録します（一致しないときは、追加の前に注意が出ます）。<b>募集上限を超えても</b>追加できます。
          </FieldTitle>
          <input id="add-entry-name" type="text" maxlength={30} autocomplete="off" placeholder="intra名" />
        </label>
        <button type="submit" class="btn">追加</button>
      </form>

      <div class="admin-only admin-actions">
        <button id="close-btn" type="button" class="btn btn-primary">受付を締め切って開始する</button>
      </div>
    </section>

    {/* キャッシュゲームの開催中：チップの入力と暫定の順位 */}
    <section id="cash-section" hidden>
      <h2 class="with-help">
        チップの入力
        <Help>
          <b>確定するまでは、何度でも入れ直せます</b>。長い時間遊ぶときは、途中のチップを入れておくと暫定の順位に出ます。
        </Help>
      </h2>
      <form id="cash-form" class="card form-row" novalidate>
        <p id="cash-rule" class="note"></p>
        <label id="cash-who-field" class="admin-only">
          入力する人（編集モード）
          <select id="cash-who"></select>
        </label>
        <p id="cash-me" class="cash-me"></p>
        <label>
          最終チップ数
          <input id="cash-chips" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="例：350" autocomplete="off" />
        </label>
        <div class="stepper-row">
          Rebuy回数
          <div class="stepper">
            <button type="button" id="cash-rebuy-minus" class="stepper-btn" aria-label="Rebuy回数を減らす">−</button>
            <input id="cash-rebuys" type="text" inputmode="numeric" pattern="[0-9]*" value="0" aria-label="Rebuy回数" />
            <button type="button" id="cash-rebuy-plus" class="stepper-btn" aria-label="Rebuy回数を増やす">＋</button>
          </div>
        </div>
        <div class="score-preview">
          Score <strong id="cash-score">-</strong>
          <span id="cash-formula" class="note"></span>
        </div>
        <button type="submit" class="btn btn-primary">保存（暫定）</button>
      </form>
      <p id="cash-not-entered" class="muted" hidden>チップを入れられるのは、参加者だけです</p>

      <h2 class="with-help">
        暫定の順位
        <span class="admin-only">
          <Help>
            <ul>
              <li><b>名前を押す</b>と、その人のチップを入力できます。</li>
              <li>来なかった人は、右の <b>×</b> で外します。</li>
            </ul>
          </Help>
        </span>
      </h2>
      <div class="card table-card rank-card">
        <div class="rank-list" role="table" aria-label="暫定の順位">
          <div class="rank-head ev-head" role="row">
            <span role="columnheader">順位</span>
            <span role="columnheader">名前</span>
            <span role="columnheader" class="rr-num">Score</span>
            <span role="columnheader"></span>
          </div>
          <div id="cash-body" class="rank-rows"></div>
        </div>
      </div>

      {/* 遅れて来た人を足す（編集モード） */}
      <form id="late-entry-form" class="card form-row admin-only" novalidate>
        <label>
          <FieldTitle title="intra名で参加者を追加（編集モード）">開催中でも、<b>遅れて来た人</b>を足せます。</FieldTitle>
          <input id="late-entry-name" type="text" maxlength={30} autocomplete="off" placeholder="intra名" />
        </label>
        <button type="submit" class="btn">追加</button>
      </form>

      <div class="admin-only admin-actions">
        <button id="confirm-btn" type="button" class="btn btn-primary">チップを確定して順位を出す</button>
        <button id="cash-reopen-btn" type="button" class="btn">受付に戻す</button>
        <div class="help-line"><Help text="説明">
          <ul>
            <li>確定できるのは、<b>全員のチップが入っているとき</b>だけです。</li>
            <li>受付に戻せるのは、<b>まだ誰もチップを入れていないとき</b>だけです。</li>
          </ul>
        </Help></div>
      </div>
    </section>

    {/* 開催中：残っている人と、飛んだ人の順位 */}
    <section id="running-section" hidden>
      <h2>
        残り <span id="remaining-count"></span>人
      </h2>
      <ul id="remaining-list" class="tm-entries entries-vertical ev-remaining"></ul>
      <div class="admin-only admin-actions">
        <button id="undo-btn" type="button" class="btn">1つ戻す</button>
        <button id="reopen-btn" type="button" class="btn">受付に戻す</button>
        <div class="help-line"><Help text="説明">
          <ul>
            <li><b>飛んだ人をタップ</b>します。最初に飛んだ人が最下位になり、最後の1人が決まると自動で1位になって終了します。</li>
            <li>受付に戻せるのは、<b>まだ誰も飛んでいないとき</b>だけです。</li>
          </ul>
        </Help></div>
      </div>
    </section>

    {/* 終了：表彰台 */}
    <div id="podium" class="tm-podium" hidden></div>

    {/* 順位（開催中は飛んだ人、終了後は全員） */}
    <section id="places-section" hidden>
      <h2>順位</h2>
      <div class="card table-card rank-card">
        <div class="rank-list" role="table" aria-label="順位">
          <div id="places-body" class="rank-rows"></div>
        </div>
      </div>
      <div id="finished-actions" class="admin-only admin-actions" hidden>
        <button id="undo-finished-btn" type="button" class="btn">1つ戻す（開催中に戻す）</button>
      </div>
    </section>
  </div>
)
