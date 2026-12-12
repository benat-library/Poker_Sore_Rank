// 大会の情報（名前・開催日・募集上限）を変える欄（イベント・トーナメント共通。編集モードでだけ表示する）
// description を付けると説明文の欄も出す
// 入力値の読み込みと保存は common.js の fillInfoForm / bindInfoForm が行う
import { CupLookSelect, TitlePlacesSelect } from './parts'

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
        募集上限（人数・空欄なら上限なし）
        <input id="info-capacity" type="text" inputmode="numeric" pattern="[0-9]*" maxlength={3} autocomplete="off" />
        <small class="note">今の参加人数より少なくしても、すでに申し込んだ人はそのまま残ります</small>
      </label>
      {description && (
        <label>
          説明文（空欄なら表示しない）
          <textarea id="info-description" rows={5} maxlength={1000} placeholder="例：場所・持ち物・ルールなど"></textarea>
          <small class="note">改行はそのまま表示されます（1000文字まで）</small>
        </label>
      )}
      {kind === 'event' && (
        <label>
          形式
          <select id="info-format">
            <option value="tourney">トーナメント</option>
            <option value="cash">キャッシュゲーム</option>
          </select>
          <small class="note">変えられるのは受付中だけです</small>
        </label>
      )}
      {kind === 'event' && (
        <label id="info-start-stack-field" hidden>
          スタートスタック（キャッシュゲーム）
          <input id="info-start-stack" type="text" inputmode="numeric" pattern="[0-9]*" maxlength={8} autocomplete="off" placeholder="例：200" />
          <small class="note">Score ＝ 最終チップ − スタートスタック − Rebuy 回数×スタートスタック です</small>
        </label>
      )}
      {kind === 'event' && <TitlePlacesSelect id="info-title-places" />}
      <label>
        称号に入れる大会名（空欄なら{label}名）
        <input id="info-title-name" type="text" maxlength={10} autocomplete="off" placeholder="例：初心者リング" />
        <small class="note">優勝・準優勝の称号は「この名前＋優勝」になります（10文字まで）。称号は短いほうがスマホで見やすくなります</small>
      </label>
      <label>
        優勝・準優勝の称号の型
        <CupLookSelect id="info-title-look" kind={kind} />
        <small class="note">変えると、もう付いている優勝・準優勝の称号の見た目も変わります</small>
      </label>
      <button type="submit" class="btn btn-primary">保存</button>
    </form>
  </details>
)
