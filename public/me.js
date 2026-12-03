// マイページ：表示する人の切り替え（管理者・編集モード）と、一覧の半期ごとの切り替え
// 成績の中身と見た目は、サーバーが作って返す（src/pages/me.tsx）。ここでは差し替えと、見せる・隠すだけを行う

const filterEl = document.getElementById('user-filter');
const bodyEl = document.getElementById('me-body');

// 成績の部分にある一覧を、半期ごとの切り替えにする（common.js の setupTermSwitches）
function paginateBody() {
  setupTermSwitches(bodyEl);
}

// 選んだ人の成績の部分を、サーバーで作り直してもらって差し替える（URLは変えない）
async function loadStats() {
  const target = filterEl.value || me.id;
  try {
    const res = await request('GET', `/me/stats?player=${encodeURIComponent(target)}`);
    // サーバーが JSX でエスケープ済みの HTML なので、そのまま入れてよい
    const template = document.createElement('template');
    template.innerHTML = await res.text();
    // 差し替えのあいだにページの高さが一瞬縮んで、スクロール位置がずれないようにする
    bodyEl.style.minHeight = `${bodyEl.offsetHeight}px`;
    bodyEl.replaceChildren(template.content);
    paginateBody();
    Titles.hydrate(bodyEl);
    bodyEl.style.minHeight = '';
  } catch (e) {
    showMessage(e.message, true);
  }
}
filterEl.addEventListener('change', loadStats);

// 月間リングごとの順位：カードを押すと、1戦ごとの表を開く・閉じる（成績の部分は差し替わるので、外側で受ける）
bodyEl.addEventListener('click', (e) => {
  const head = e.target.closest('.ring-games-head');
  if (!head) return;
  const open = head.getAttribute('aria-expanded') !== 'true';
  head.setAttribute('aria-expanded', String(open));
  document.getElementById(head.getAttribute('aria-controls')).hidden = !open;
});
// 編集モードをオフにしたら自分の成績に戻す
document.addEventListener('adminmodechange', () => {
  if (!isAdminMode() && filterEl.value !== me.id) {
    filterEl.value = me.id;
    loadStats();
  }
});

paginateBody();

// 称号とネームプレートを選ぶ（自分のマイページだけに出る欄）。保存したら成績の部分を作り直して、名前の上の表示も変える
// 称号とネームプレートを保存し、変わったところ（上のプロフィールと、選択中の印）だけを書き換える
// 成績の部分は作り直さないので、開いていたタブ・一覧で選んでいた半期・スクロール位置はそのまま
// 上のプロフィールの高さは称号で変わるので、押したボタンの画面上の位置だけは合わせ直す
async function saveTitleSettings(change, button) {
  const before = button.getBoundingClientRect().top;
  try {
    const data = await api('PUT', '/api/titles/me', change);
    updateProfile(data.shown, data.plate);
    bodyEl.querySelectorAll('[data-choice]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.choice || null) === (data.shown?.key ?? null))));
    bodyEl.querySelectorAll('[data-plate]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.plate || null) === (data.plate ?? null))));
    window.scrollBy(0, button.getBoundingClientRect().top - before);
    showMessage('保存しました');
  } catch (e) {
    showMessage(e.message, true);
  }
}

// 上のプロフィールの、称号の札と板の色を書き換える（ネームプレートを選んでいなければ黒の板。src/pages/me.tsx と同じ）
function updateProfile(shown, plate) {
  const card = bodyEl.querySelector('.ps');
  if (!card) return;
  card.className = `ps ${Titles.plateClass(plate ?? 'sumi')} tt-np-cut`;
  let mid = card.querySelector('.ps-mid');
  mid?.querySelector('.tt-slot')?.remove();
  const badge = Titles.badge(shown);
  if (badge) {
    if (!mid) {
      mid = el('div', { class: 'ps-mid tt-small' });
      card.querySelector('.ps-head').after(mid);
    }
    mid.prepend(badge);
  } else if (mid && !mid.children.length) {
    // 称号も部員・管理者の印もなければ、段ごとなくす
    mid.remove();
  }
}
bodyEl.addEventListener('click', (event) => {
  // 称号の種類のタブ
  const tab = event.target.closest('[data-tab]');
  if (tab) {
    selectTab(tab.dataset.tab);
    return;
  }
  const choice = event.target.closest('[data-choice]');
  if (choice && !choice.disabled) {
    saveTitleSettings({ shown_title: choice.dataset.choice || null }, choice);
    return;
  }
  const plate = event.target.closest('[data-plate]');
  if (plate) saveTitleSettings({ plate: plate.dataset.plate || null }, plate);
});

// 称号の種類のタブを開く
function selectTab(key) {
  bodyEl.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === key)));
  bodyEl.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== key; });
  Titles.centerAll(bodyEl);
}
