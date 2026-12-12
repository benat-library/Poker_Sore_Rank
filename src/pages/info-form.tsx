// 大会の情報（名前・開催日・募集上限）を変える欄（イベント・トーナメント共通。編集モードでだけ表示する）
// description を付けると説明文の欄も出す
// 入力値の読み込みと保存は common.js の fillInfoForm / bindInfoForm が行う
import { CupLookSelect, FieldTitle, TitlePlacesSelect, TitleSuffixCheck } from './parts'

export const InfoForm = ({ label, kind, description = false }: { label: string; kind: 'event' | 'tour'; description?: boolean }) => (
  <details class="admin-only fold-section info-fold">
    <summary>
      <h2>{label}の情報を変える（編集モード）</h2>
    </summary>
    <form id="info-form" class="card form-row" novalidate>
      <label>
        {label}名
        <input id="info-name" type="text" maxlength={50} />
      </label>
      <label>
        開催日（未定なら空欄）
        <input id="info-date" type="date" />
      </label>
      <label>
        <FieldTitle title="募集上限（人数・空欄なら上限なし）">今の参加人数より少なくしても、<b>すでに申し込んだ人はそのまま</b>残ります。</FieldTitle>
        <input id="info-capacity" type="text" inputmode="numeric" pattern="[0-9]*" maxlength={3} autocomplete="off" />
      </label>
      {description && (
        <label>
          <FieldTitle title="説明文（空欄なら表示しない）"><b>改行はそのまま</b>表示されます（1000文字まで）。</FieldTitle>
          <textarea id="info-description" rows={5} maxlength={1000} placeholder="例：場所・持ち物・ルールなど"></textarea>
        </label>
      )}
      {kind === 'event' && (
        <label>
          <FieldTitle title="形式">変えられるのは<b>受付中だけ</b>です。</FieldTitle>
          <select id="info-format">
            <option value="tourney">トーナメント</option>
            <option value="cash">キャッシュゲーム</option>
          </select>
        </label>
      )}
      {kind === 'event' && (
        <label id="info-start-stack-field" hidden>
          <FieldTitle title="スタートスタック">
            <b>Score ＝ 最終チップ − スタートスタック − Rebuy 回数 × スタートスタック</b> で計算します。確定したあとは変えられません。
          </FieldTitle>
          <input id="info-start-stack" type="text" inputmode="numeric" pattern="[0-9]*" maxlength={8} autocomplete="off" placeholder="例：200" />
        </label>
      )}
      {kind === 'event' && <TitlePlacesSelect id="info-title-places" />}
      <label>
        <FieldTitle title={`称号に入れる大会名（空欄なら${label}名）`}>
          称号は<b>「この名前＋優勝」</b>になります（<b>10文字まで</b>）。下のチェックを外すと、<b>この名前だけ</b>になります（優勝と準優勝は札の色で分かります）。短いほうがスマホで見やすくなります。
        </FieldTitle>
        <input id="info-title-name" type="text" maxlength={10} autocomplete="off" placeholder="例：初心者リング" />
      </label>
      <TitleSuffixCheck id="info-title-suffix" />
      <label>
        <FieldTitle title="優勝・準優勝の称号の型">変えると、<b>もう付いている称号の見た目も</b>変わります。</FieldTitle>
        <CupLookSelect id="info-title-look" kind={kind} />
      </label>
      <button type="submit" class="btn btn-primary">保存</button>
    </form>
  </details>
)
