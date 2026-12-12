import { CupLookSelect, FieldTitle, Help, TitlePlacesSelect, TitleSuffixCheck } from './parts'
// 管理者ページ：リング・大会の作成と削除、過去の記録のひも付け、削除したものの復元、操作履歴（データは admin.js が取得・描画する）
// 他の人の記録の修正や結果入力は、それぞれの画面で「編集モード」をオンにして行う
export const AdminPage = () => (
  <>
    <h1>管理者ページ</h1>

    {/* 管理者の一覧と、管理者の決まり方 */}
    <h2 class="with-help">
      管理者
      <Help>
        <ul>
          <li><b>管理者になる人</b>：42のサーバーと<b>ポーカー運営サーバー</b>の両方に入っている人です。交代するときは、運営サーバーに招待する（抜けてもらう）だけです。反映されるのは<b>その人の次のログインから</b>です。</li>
          <li><b>一般部員として表示</b>：管理者ではない部員の画面を確かめられます（その間は、サーバーも一般部員として扱います）。戻すときは、画面上部の「管理者に戻る」を押します。</li>
          <li><b>記録の修正・代理入力・1on1 の結果入力</b>：それぞれの画面で、右下の「編集モード」をオンにして行います。</li>
        </ul>
      </Help>
    </h2>
    <div class="card">
      <ul id="admin-list" class="admin-names"></ul>
      <button type="button" id="member-view-on" class="btn btn-small">一般部員として表示</button>
    </div>

    <h2 class="with-help">
      月間リング・イベントの作成
      <Help>
        <ul>
          <li>イベントは、<b>作成すると申し込みの受付が始まります</b>。</li>
          <li>当日は、イベントの画面で編集モードをオンにして「受付を締め切って開始する」を押します。</li>
          <li><b>トーナメント</b>：飛んだ（抜けた）人を順にタップすると、順位が決まります。</li>
          <li><b>キャッシュゲーム</b>：本人か管理者がチップを入れます（途中で何度でも入れ直せます）。最後に管理者が「チップを確定して順位を出す」を押すと、順位が決まります。</li>
        </ul>
      </Help>
    </h2>
    <form id="create-form" class="card form-row" novalidate>
      <div class="segmented" role="group" aria-label="ランキングの種類">
        <button type="button" class="segment active" data-kind="monthly" aria-pressed="true">月間リング</button>
        <button type="button" class="segment" data-kind="event" aria-pressed="false">イベント</button>
      </div>
      <label id="period-field">
        対象の年月
        <input id="ranking-period" type="month" />
      </label>
      <label id="name-field" hidden>
        イベント名
        <input id="ranking-name" type="text" maxlength={50} placeholder="例：秋の部内イベント" />
      </label>
      <label id="format-field" hidden>
        形式
        <select id="ranking-format">
          <option value="tourney">トーナメント</option>
          <option value="cash">キャッシュゲーム</option>
        </select>
      </label>
      <label id="start-stack-field" hidden>
        <FieldTitle title="スタートスタック">
          <b>Score ＝ 最終チップ − スタートスタック − Rebuy 回数 × スタートスタック</b> で計算します。
        </FieldTitle>
        <input id="ranking-start-stack" type="text" inputmode="numeric" pattern="[0-9]*" maxlength={8} placeholder="例：200" autocomplete="off" />
      </label>
      <label id="held-on-field" hidden>
        開催日（未定なら空欄）
        <input id="ranking-held-on" type="date" />
      </label>
      <label id="capacity-field" hidden>
        募集上限（人数・空欄なら上限なし）
        <input id="ranking-capacity" type="text" inputmode="numeric" pattern="[0-9]*" maxlength={3} placeholder="例：9" autocomplete="off" />
      </label>
      <label id="description-field" hidden>
        <FieldTitle title="説明文（空欄なら表示しない）">
          イベント画面の見出しの下に出ます。<b>改行はそのまま</b>表示されます（1000文字まで）。あとからイベント画面の編集モードでも変えられます。
        </FieldTitle>
        <textarea id="ranking-description" rows={4} maxlength={1000} placeholder="例：場所・持ち物・ルールなど"></textarea>
      </label>
      <label id="title-look-field" hidden>
        優勝・準優勝の称号の型
        <CupLookSelect id="ranking-title-look" kind="event" />
      </label>
      <div id="title-places-field" hidden>
        <TitlePlacesSelect id="ranking-title-places" />
      </div>
      <label id="title-name-field" hidden>
        <FieldTitle title="称号に入れる大会名（空欄ならイベント名）">
          称号は<b>「この名前＋優勝」</b>になります（<b>10文字まで</b>）。下のチェックを外すと、<b>この名前だけ</b>になります（優勝と準優勝は札の色で分かります）。短いほうがスマホで見やすくなります。あとからイベント画面の編集モードでも変えられます。
        </FieldTitle>
        <input id="ranking-title-name" type="text" maxlength={10} autocomplete="off" placeholder="例：初心者リング" />
      </label>
      <TitleSuffixCheck id="ranking-title-suffix" wrapId="title-suffix-field" />
      <button type="submit" class="btn btn-primary">作成</button>
    </form>

    <h2>1on1 トーナメントの作成</h2>
    <form id="tournament-form" class="card form-row" novalidate>
      <label>
        大会名
        <input id="tournament-name" type="text" maxlength={50} placeholder="例：新歓1on1トーナメント" />
      </label>
      <label>
        開催日（未定なら空欄）
        <input id="tournament-date" type="date" />
      </label>
      <label>
        募集上限（人数・空欄なら上限なし）
        <input id="tournament-capacity" type="text" inputmode="numeric" pattern="[0-9]*" maxlength={3} placeholder="例：16" autocomplete="off" />
      </label>
      <label>
        <FieldTitle title="説明文（空欄なら表示しない）">
          大会画面の見出しに出ます。<b>改行はそのまま</b>表示されます（1000文字まで）。あとから大会画面の編集モードでも変えられます。
        </FieldTitle>
        <textarea id="tournament-description" rows={4} maxlength={1000} placeholder="例：場所・持ち物・ルールなど"></textarea>
      </label>
      <label>
        優勝・準優勝の称号の型
        <CupLookSelect id="tournament-title-look" kind="tour" />
      </label>
      <label>
        <FieldTitle title="称号に入れる大会名（空欄なら大会名）">
          称号は<b>「この名前＋優勝」</b>になります（<b>10文字まで</b>）。下のチェックを外すと、<b>この名前だけ</b>になります（優勝と準優勝は札の色で分かります）。短いほうがスマホで見やすくなります。あとから大会画面の編集モードでも変えられます。
        </FieldTitle>
        <input id="tournament-title-name" type="text" maxlength={10} autocomplete="off" placeholder="例：冬の陣" />
      </label>
      <TitleSuffixCheck id="tournament-title-suffix" />
      <button type="submit" class="btn btn-primary">作成</button>
    </form>

    <h2>称号を手で渡す</h2>
    <form id="title-form" class="card form-row" novalidate>
      <label>
        <FieldTitle title="渡す部員"><b>ログインしたことのある部員</b>から選べます。</FieldTitle>
        <select id="title-user"></select>
      </label>
      <label>
        称号
        <select id="title-kind">
          <option value="royal">ロイヤルフラッシュ</option>
          <option value="special">特別賞（文字を入れる）</option>
        </select>
      </label>
      <label id="title-label-field" hidden>
        称号の文字（12文字まで）
        <input id="title-label" type="text" maxlength={12} autocomplete="off" placeholder="例：運営MVP" />
      </label>
      <label>
        <FieldTitle title="渡した日"><b>チケットの半券</b>に、この日の年と月が入ります。</FieldTitle>
        <input id="title-date" type="date" />
      </label>
      <button type="submit" class="btn btn-primary">渡す</button>
    </form>
    <ul id="manual-title-list" class="list"></ul>
    <p id="manual-title-empty" class="muted" hidden>まだ渡した称号はありません</p>

    {/* ここから下は長くなるので、見出しをタップしたときだけ開く */}
    <details class="fold-section">
      <summary>
        <h2>月間リング・イベント・1on1 トーナメントの削除</h2>
      </summary>
      <div class="help-line"><Help text="説明">削除したものは、下の<b>「削除したものを戻す」</b>から元に戻せます。</Help></div>
      <h3 class="admin-sub">月間リング・イベント</h3>
      <ul id="ranking-list" class="list"></ul>
      <p id="ranking-empty" class="muted" hidden>まだありません</p>
      <h3 class="admin-sub">1on1 トーナメント</h3>
      <ul id="tournament-list" class="list"></ul>
      <p id="tournament-empty" class="muted" hidden>まだありません</p>
    </details>

    <details id="claim-section" class="fold-section">
      <summary>
        <h2>過去の記録のひも付け</h2>
      </summary>
      <div class="help-line">
        <Help text="説明">
          <ul>
            <li>取り込んだ過去の記録の、<b>名前ごとのひも付け先</b>です。</li>
            <li><b>付け替え</b>：ひも付け先を選び直して「変更」を押すと、元のひも付けは外れて、新しい部員の記録になります。「未ひも付け」を選ぶと解除されます。</li>
            <li>月間リングの記録と一緒に、<b>管理者が同じ名前で登録したイベント・1on1 の参加記録</b>もまとめて付け替えます（本人が申し込んだ記録はそのままです）。</li>
            <li>ひも付けられるのは<b>1人につき1つの名前まで</b>です。選べるのは、一度ログインしたことのある部員です。</li>
            <li>並びは、まだひも付いていない名前が先です。その中は、名前のアルファベット順です（大文字・小文字は区別しません）。</li>
          </ul>
        </Help>
      </div>
      <ul id="claim-list" class="list"></ul>
      <p id="claim-empty" class="muted" hidden>取り込んだ過去の記録はありません</p>
    </details>

    <details class="fold-section">
      <summary>
        <h2>削除したものを戻す</h2>
      </summary>
      <h3 class="admin-sub">月間リング・イベント</h3>
      <ul id="deleted-rankings" class="list"></ul>
      <h3 class="admin-sub">記録（新しい順に100件まで）</h3>
      <ul id="deleted-scores" class="list"></ul>
      <h3 class="admin-sub">1on1 トーナメント</h3>
      <ul id="deleted-tournaments" class="list"></ul>
    </details>

    <details id="log-section" class="fold-section">
      <summary>
        <h2>操作履歴</h2>
      </summary>
      <div class="help-line"><Help text="説明"><b>誰が・いつ・何をしたか</b>の記録です（新しい順に20件ずつ）。</Help></div>
      <form id="log-search" class="log-search" role="search">
        <input id="log-q" type="search" maxlength={50} placeholder="名前・リング名・大会名で探す" aria-label="操作履歴を検索" autocomplete="off" />
      </form>
      <p id="log-count" class="note" hidden></p>
      <ul id="log-list" class="card log-list"></ul>
      <nav id="log-pager" class="pager" aria-label="操作履歴のページ切り替え" hidden></nav>
    </details>
  </>
)
