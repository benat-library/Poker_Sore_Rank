// マイページ：表示する人の切り替え（管理者・編集モード）と、一覧の10件ずつの切り替え
// 成績の中身と見た目は、サーバーが作って返す（src/pages/me.tsx）。ここでは差し替えと、見せる・隠すだけを行う

const filterEl = document.getElementById('user-filter');
const bodyEl = document.getElementById('me-body');

// 成績の部分にある一覧を、10件ずつの切り替えにする
function paginateBody() {
  bodyEl.querySelectorAll('ul.list').forEach((listEl) => paginateList(listEl));
}

// 選んだ人の成績の部分を、サーバーで作り直してもらって差し替える（URLは変えない）
async function loadStats() {
  const target = filterEl.value || me.id;
  try {
    const res = await request('GET', `/me/stats?player=${encodeURIComponent(target)}`);
    // サーバーが JSX でエスケープ済みの HTML なので、そのまま入れてよい
    const template = document.createElement('template');
    template.innerHTML = await res.text();
    bodyEl.replaceChildren(template.content);
    paginateBody();
    Titles.hydrate(bodyEl);
  } catch (e) {
    showMessage(e.message, true);
  }
}
filterEl.addEventListener('change', loadStats);
// 編集モードをオフにしたら自分の成績に戻す
document.addEventListener('adminmodechange', () => {
  if (!isAdminMode() && filterEl.value !== me.id) {
    filterEl.value = me.id;
    loadStats();
  }
});

paginateBody();

// 称号とネームプレートを選ぶ（自分のマイページだけに出る欄）。保存したら成績の部分を作り直して、名前の上の表示も変える
async function saveTitleSettings(change) {
  try {
    await api('PUT', '/api/titles/me', change);
    await loadStats();
    showMessage('保存しました');
  } catch (e) {
    showMessage(e.message, true);
  }
}
bodyEl.addEventListener('click', (event) => {
  // 称号の種類のタブ
  const tab = event.target.closest('[data-tab]');
  if (tab) {
    bodyEl.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    bodyEl.querySelectorAll('[data-panel]').forEach((panel) => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
    Titles.centerAll(bodyEl);
    return;
  }
  const choice = event.target.closest('[data-choice]');
  if (choice && !choice.disabled) {
    saveTitleSettings({ shown_title: choice.dataset.choice || null });
    return;
  }
  const plate = event.target.closest('[data-plate]');
  if (plate) saveTitleSettings({ plate: plate.dataset.plate || null });
});
