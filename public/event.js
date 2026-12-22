// イベント画面：申し込み・参加者一覧、開催中の「飛んだ」の記録（トーナメント）・チップの入力と確定（キャッシュゲーム）、順位の表示

const eventId = document.getElementById('page').dataset.eventId;
let data = null; // { event, entries, can_enter }

const STATUS_LABELS = { entry: ['受付中', 'badge-open'], running: ['開催中', 'badge-grace'], finished: ['終了', 'badge-closed'] };

async function load() {
  try {
    data = await api('GET', `/api/events/${eventId}`);
    render();
  } catch (e) {
    document.getElementById('event-name').textContent = '';
    showMessage(e.message, true);
  }
}
// 編集モードを切り替えたら、「飛んだ」を押せるかどうかの表示を変える
document.addEventListener('adminmodechange', () => { if (data) render(); });

function render() {
  const ev = data.event;
  const [label, cls] = STATUS_LABELS[ev.status];
  document.getElementById('event-badge').replaceChildren(el('span', { class: `badge ${cls}` }, label));
  document.getElementById('event-name').textContent = ev.name;
  document.getElementById('event-date').textContent = ev.held_on ? `開催日 ${formatDay(ev.held_on)}` : '開催日 未定';
  const desc = document.getElementById('event-description');
  desc.textContent = ev.description || '';
  desc.hidden = !ev.description;
  document.title = `${ev.name} | ポーカー部`;
  const cash = ev.format === 'cash';
  document.getElementById('event-kind').textContent = cash ? 'イベント・キャッシュゲーム' : 'イベント・トーナメント';
  fillInfoForm(ev);
  showBlinds(ev);
  // キャッシュゲームにはブラインドがないので、ブラインドの欄を隠す
  document.getElementById('blind-wrap').hidden = cash;
  renderCapacity();
  document.getElementById('entry-section').hidden = ev.status !== 'entry';
  document.getElementById('running-section').hidden = ev.status !== 'running' || cash;
  document.getElementById('cash-section').hidden = ev.status !== 'running' || !cash;
  if (ev.status === 'entry') renderEntries();
  if (ev.status === 'running' && !cash) renderRemaining();
  if (ev.status === 'running' && cash) renderCash();
  renderPlaces();
}

// 参加人数と募集上限（上限があれば埋まり具合のバーを出す）
function renderCapacity() {
  const { capacity } = data.event;
  const count = data.entries.length;
  document.getElementById('entry-count').textContent = capacity ? `${count} / ${capacity}人` : `${count}人`;
  const bar = document.getElementById('capacity-bar');
  bar.hidden = !capacity || data.event.status !== 'entry';
  if (capacity) {
    document.getElementById('capacity-fill').style.width = `${Math.min(100, (count / capacity) * 100)}%`;
    bar.classList.toggle('full', count >= capacity);
  }
}

// ---- 申し込み受付中 ----

function myEntry() {
  return data.entries.find((e) => e.discord_id === me.id);
}

function renderEntries() {
  const mine = myEntry();
  const { capacity } = data.event;
  const full = capacity !== null && data.entries.length >= capacity;
  const button = document.getElementById('entry-btn');
  const status = document.getElementById('entry-status');
  // 申し込めない理由があれば、ボタンを押せなくして理由を出す
  if (mine) {
    status.textContent = '申し込み済みです';
    button.textContent = '申し込みを取り消す';
    button.className = 'btn tm-entry-btn';
    button.disabled = false;
  } else if (!data.can_enter) {
    status.textContent = '申し込めるのは競技ポーカー部の部員だけです（ロールを付けてもらった直後なら、ログインし直してください）';
    button.textContent = '申し込む';
    button.className = 'btn btn-primary tm-entry-btn';
    button.disabled = true;
  } else if (full) {
    status.textContent = '定員に達したため、受付を終了しました';
    button.textContent = '定員に達しました';
    button.className = 'btn btn-primary tm-entry-btn';
    button.disabled = true;
  } else {
    status.textContent = 'まだ申し込んでいません';
    button.textContent = '申し込む';
    button.className = 'btn btn-primary tm-entry-btn';
    button.disabled = false;
  }

  document.getElementById('entry-empty').hidden = data.entries.length > 0;
  document.getElementById('entry-list').replaceChildren(...data.entries.map((entry, i) =>
    el('li', { class: entryClass(entry) },
      el('span', { class: 'tm-entry-no' }, String(i + 1)),
      Titles.who(entry.name, entry.title, 'tm-entry-name'),
      el('button', { type: 'button', class: 'tm-entry-remove admin-only', 'aria-label': `${entry.name} さんを削除`, onclick: () => removeEntry(entry) }, '×')
    )
  ));
}

document.getElementById('entry-btn').addEventListener('click', async (event) => {
  const mine = myEntry();
  const button = event.currentTarget;
  button.disabled = true;
  try {
    if (mine) {
      if (!confirm('申し込みを取り消しますか？')) return;
      await api('DELETE', `/api/events/${eventId}/entries/${mine.id}`);
      showMessage('申し込みを取り消しました');
    } else {
      await api('POST', `/api/events/${eventId}/entries`, {});
      showMessage('申し込みました');
    }
  } catch (e) {
    showMessage(e.message, true);
  } finally {
    load();
  }
});

// 編集モード：intra名で参加者を追加
document.getElementById('add-entry-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = document.getElementById('add-entry-name');
  if (!input.value.trim()) {
    showMessage('intra名を入力してください', true);
    return;
  }
  try {
    // アプリにログインしたことのない名前なら、注意を出して確認する
    if (!(await confirmLinkedUser(input.value.trim()))) return;
    const result = await api('POST', `/api/events/${eventId}/entries`, { user_name: input.value.trim() });
    showMessage(`${result.name} さんを追加しました`);
    input.value = '';
    load();
  } catch (e) {
    showMessage(e.message, true);
  }
});

async function removeEntry(entry) {
  if (!confirm(`${entry.name} さんの申し込みを削除しますか？`)) return;
  try {
    await api('DELETE', `/api/events/${eventId}/entries/${entry.id}`);
    showMessage('削除しました');
    load();
  } catch (e) {
    showMessage(e.message, true);
  }
}

// 参加者の札のクラス（自分の札と、ネームプレートを選んだ人の色）
function entryClass(entry) {
  const plate = Titles.plateClass(entry.plate);
  return ['tm-entry', entry.discord_id === me.id ? 'mine' : '', plate, plate ? 'tt-np-cut' : ''].filter(Boolean).join(' ');
}

// 順位の1行（月間リングの順位表と同じ形）。名前の真上に小さな称号（称号がない人は名前を上下の真ん中に。行の高さは同じ）
// キャッシュゲームは右に Score、その下に小さくチップと Rebuy を出す（名前の列は称号＋名前の2段で、月間リングの行と同じ高さ）
// ネームプレートを選んだ人は、行全体がその色の板になる
// pick：名前を押したとき（編集モードでチップを入れる人を選ぶ）、remove：× を押したとき（来なかった人を外す）
function eventRow(e, rank, { pick = null, remove = null, picked = false } = {}) {
  const cash = data.event.format === 'cash';
  const plate = Titles.plateClass(e.plate);
  const badge = Titles.badge(e.title);
  const name = pick ? el('button', { type: 'button', class: 'name-btn', onclick: pick }, e.name) : el('span', null, e.name);
  const chips = cash ? el('small', { class: 'ev-chips' }, e.final_chips === null ? 'チップ未入力' : `チップ ${e.final_chips.toLocaleString('ja-JP')}・Rebuy ${e.rebuys ?? 0}`) : null;
  const score = cash && e.score !== null ? el('span', { class: amountClass(e.score) }, formatAmount(e.score)) : null;
  return el('div', { class: ['rrow', 'ev-row', plate, plate ? 'tt-np-cut' : '', e.player_key === me.id ? 'mine' : '', picked ? 'picked' : '', badge ? '' : 'no-title'].filter(Boolean).join(' '), role: 'row' },
    el('div', { class: 'rr-title tt-small tt-mini' }, badge),
    el('span', { class: 'rr-rank', role: 'cell' }, rank ? el('span', { class: rank <= 3 ? `rank-chip rank-${rank}` : 'rank-chip' }, rank) : el('span', { class: 'rank-chip' }, '-')),
    el('span', { class: 'rr-name', role: 'cell' }, name),
    el('span', { class: 'rr-num rr-score', role: 'cell' }, score, chips),
    el('span', { class: 'rr-act', role: 'cell' }, remove ? el('button', { type: 'button', class: 'ev-remove', 'aria-label': `${e.name} さんを外す`, onclick: remove }, '×') : null));
}

// ---- 開催中 ----

// 残っている人（編集モードでは、タップで「飛んだ」を記録する）
function renderRemaining() {
  const remaining = data.entries.filter((e) => e.place === null);
  document.getElementById('remaining-count').textContent = String(remaining.length);
  const admin = isAdminMode();
  document.getElementById('remaining-list').replaceChildren(...remaining.map((entry) => {
    const cls = entryClass(entry);
    const content = [el('span', { class: 'tm-entry-name' }, entry.name)];
    if (!admin) return el('li', { class: cls }, ...content);
    return el('li', { class: cls },
      el('button', { type: 'button', class: 'ev-bust-btn', onclick: () => bust(entry, remaining.length) },
        ...content, el('span', { class: 'ev-bust-label' }, '飛んだ')));
  }));
}

async function bust(entry, remaining) {
  const last = remaining === 2;
  const question = last
    ? `${entry.name} さんが飛んで ${remaining}位、残りの1人が優勝で終了します。よろしいですか？`
    : `${entry.name} さんが飛んで ${remaining}位で記録しますか？`;
  if (!confirm(question)) return;
  try {
    const result = await api('POST', `/api/events/${eventId}/bust`, { entry_id: entry.id });
    showMessage(result.winner ? `${result.winner} さんが優勝しました！` : `${entry.name} さん ${result.place}位`);
    load();
  } catch (e) {
    showMessage(e.message, true);
  }
}

// 編集モード：締め切り・受付に戻す・1つ戻す
async function postAction(path, question, done) {
  if (!confirm(question)) return;
  try {
    await api('POST', `/api/events/${eventId}/${path}`, {});
    showMessage(done);
    load();
  } catch (e) {
    showMessage(e.message, true);
  }
}
document.getElementById('close-btn').addEventListener('click', () =>
  postAction('close', '申し込みを締め切って、イベントを開始しますか？', '開始しました'));
document.getElementById('reopen-btn').addEventListener('click', () =>
  postAction('reopen', '申し込みの受付に戻しますか？', '受付に戻しました'));
document.getElementById('undo-btn').addEventListener('click', () =>
  postAction('undo', '最後に記録した「飛んだ」を取り消しますか？', '1つ戻しました'));
document.getElementById('undo-finished-btn').addEventListener('click', () => {
  if (data.event.format === 'cash') postAction('undo', '確定を取り消して、開催中に戻しますか？（チップはそのまま残り、入れ直せるようになります）', '開催中に戻しました');
  else postAction('undo', '優勝と2位の記録を取り消して、開催中に戻しますか？', '開催中に戻しました');
});

// ---- キャッシュゲームの開催中：チップの入力と暫定の順位 ----

let cashTarget = null; // チップを入れる参加者の ID
let cashDirty = false; // 入力欄を書きかけか（書きかけのときは、読み直しても欄を入れ直さない）
const cashChips = document.getElementById('cash-chips');
const cashRebuys = document.getElementById('cash-rebuys');
keepDigitsOnly(cashChips);
keepDigitsOnly(cashRebuys);

// Score の大きい順（同じ Score は同じ順位）。チップがまだの人は下に並べる
function cashRanked() {
  const done = data.entries.filter((e) => e.score !== null).sort((a, b) => b.score - a.score);
  const rest = data.entries.filter((e) => e.score === null);
  return [...done.map((e) => ({ ...e, rank: 1 + done.filter((o) => o.score > e.score).length })), ...rest.map((e) => ({ ...e, rank: null }))];
}

function renderCash() {
  const rule = data.event.chips;
  document.getElementById('cash-rule').textContent = rule
    ? `Score ＝ 最終チップ − スタート ${rule.start} − Rebuy ${rule.rebuy}×回数`
    : 'スタートスタックが決まっていません。編集モードの「イベントの情報を変える」で入れてください';
  const admin = isAdminMode();
  const mine = myEntry();
  // 入力する人：編集モードならだれでも（最初は自分か、いちばん上の人）、それ以外は自分だけ
  if (!admin) cashTarget = mine ? mine.id : null;
  else if (!data.entries.some((e) => e.id === cashTarget)) cashTarget = mine ? mine.id : data.entries[0]?.id ?? null;
  const target = data.entries.find((e) => e.id === cashTarget);
  document.getElementById('cash-form').hidden = !target;
  document.getElementById('cash-not-entered').hidden = !!target;
  document.getElementById('cash-me').hidden = admin;
  document.getElementById('cash-me').textContent = target ? `${target.name} さんのチップ` : '';
  const who = document.getElementById('cash-who');
  who.replaceChildren(...data.entries.map((e) => el('option', { value: String(e.id) }, `${e.name}${e.score === null ? '（未入力）' : ''}`)));
  if (target) who.value = String(target.id);
  if (target && !cashDirty) fillCashForm(target);
  updateCashPreview();

  // 暫定の順位（編集モードでは、名前を押すとその人を入力の欄に入れ、× で外せる）
  document.getElementById('cash-body').replaceChildren(...cashRanked().map((e) =>
    eventRow(e, e.rank, admin ? { pick: () => pickCash(e.id), remove: () => removeEntry(e), picked: e.id === cashTarget } : {})));
}

function fillCashForm(entry) {
  cashChips.value = entry.final_chips === null ? '' : String(entry.final_chips);
  cashRebuys.value = String(entry.rebuys ?? 0);
}

function pickCash(id) {
  cashTarget = id;
  cashDirty = false;
  renderCash();
  document.getElementById('cash-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.getElementById('cash-who').addEventListener('change', (event) => {
  cashTarget = Number(event.target.value);
  cashDirty = false;
  renderCash();
});

// Score の見込み（入力に合わせて計算して見せる）
function updateCashPreview() {
  const rule = data.event.chips;
  if (!rule) return;
  const chips = cashChips.value === '' ? null : Number(cashChips.value);
  const rebuys = Number(cashRebuys.value) || 0;
  document.getElementById('cash-score').textContent = chips === null ? '-' : formatAmount(scoreFromChips(rule, chips, rebuys));
  document.getElementById('cash-formula').textContent = chips === null ? '' : chipFormula(rule, chips, rebuys);
}
[cashChips, cashRebuys].forEach((input) => input.addEventListener('input', () => { cashDirty = true; updateCashPreview(); }));
const stepRebuys = (d) => {
  cashRebuys.value = String(Math.min(50, Math.max(0, (Number(cashRebuys.value) || 0) + d)));
  cashDirty = true;
  updateCashPreview();
};
document.getElementById('cash-rebuy-minus').addEventListener('click', () => stepRebuys(-1));
document.getElementById('cash-rebuy-plus').addEventListener('click', () => stepRebuys(1));

document.getElementById('cash-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (cashChips.value === '') {
    showMessage('最終チップ数を入力してください', true);
    return;
  }
  const button = event.target.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const target = data.entries.find((e) => e.id === cashTarget);
    const result = await api('PUT', `/api/events/${eventId}/chips`, { entry_id: cashTarget, final_chips: Number(cashChips.value), rebuys: Number(cashRebuys.value) || 0 });
    cashDirty = false;
    showMessage(`${target ? target.name : ''} さんのチップを保存しました（Score ${formatAmount(result.score)}）`);
    load();
  } catch (e) {
    showMessage(e.message, true);
  } finally {
    button.disabled = false;
  }
});

// 編集モード：遅れて来た人を足す
document.getElementById('late-entry-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = document.getElementById('late-entry-name');
  if (!input.value.trim()) {
    showMessage('intra名を入力してください', true);
    return;
  }
  try {
    if (!(await confirmLinkedUser(input.value.trim()))) return;
    const result = await api('POST', `/api/events/${eventId}/entries`, { user_name: input.value.trim() });
    showMessage(`${result.name} さんを追加しました`);
    input.value = '';
    load();
  } catch (e) {
    showMessage(e.message, true);
  }
});

document.getElementById('confirm-btn').addEventListener('click', () => {
  const missing = data.entries.filter((e) => e.score === null);
  if (missing.length > 0) {
    showMessage(`まだチップが入っていない人がいます（${missing.map((e) => e.name).join('、')}）`, true);
    return;
  }
  const top = cashRanked().filter((e) => e.rank === 1).map((e) => e.name).join('・');
  postAction('confirm', `今のチップで確定して、順位を出しますか？（1位は ${top} さん）`, '確定しました');
});
document.getElementById('cash-reopen-btn').addEventListener('click', () =>
  postAction('reopen', '申し込みの受付に戻しますか？', '受付に戻しました'));

// ---- 順位（開催中は飛んだ人、終了後は全員と表彰台） ----

function renderPlaces() {
  const placed = data.entries.filter((e) => e.place !== null).sort((a, b) => a.place - b.place);
  const finished = data.event.status === 'finished';
  // キャッシュゲームは、チップ・Rebuy・Score も出す（eventRow）
  const cash = data.event.format === 'cash';
  document.getElementById('places-section').hidden = placed.length === 0;
  document.getElementById('finished-actions').hidden = !finished;
  document.getElementById('undo-finished-btn').textContent = cash ? '確定を取り消す（開催中に戻す）' : '1つ戻す（開催中に戻す）';
  document.getElementById('places-body').replaceChildren(...placed.map((e) => eventRow(e, e.place)));

  // 表彰台（終了後だけ。トーナメント画面と同じ見た目）
  const podium = document.getElementById('podium');
  podium.hidden = !finished;
  if (!finished) return;
  const STEP = { 1: 'first', 2: 'second', 3: 'third' };
  // キャッシュゲームは同じ順位が2人以上のこともあるので、その順位の人を全員出す
  podium.replaceChildren(...[2, 1, 3].map((place) => {
    const rs = placed.filter((e) => e.place === place);
    return el('div', { class: `tm-podium-step ${STEP[place]}${rs.length ? '' : ' empty'}` },
      el('div', { class: 'tm-podium-names' }, ...rs.map((r) => el('div', { class: r.player_key === me.id ? 'mine' : '' }, r.name))),
      el('div', { class: 'tm-podium-block' }, `${place}位`));
  }));
}

bindInfoForm(`/api/events/${eventId}`, load);
bindBlindForm(`/api/events/${eventId}/blinds`, load);
load();
