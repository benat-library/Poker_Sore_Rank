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
// 編集モードをオフにしたら自分の成績に戻す
document.addEventListener('adminmodechange', () => {
  if (!isAdminMode() && filterEl.value !== me.id) {
    filterEl.value = me.id;
    loadStats();
  }
});

paginateBody();

// 称号とネームプレートを選ぶ（自分のマイページだけに出る欄）。保存したら成績の部分を作り直して、名前の上の表示も変える
// 作り直したあとも、開いていた称号のタブと、押したボタンの画面上の位置をそのまま保つ
// （上のプロフィールの高さは、称号の有無や種類で変わるので、スクロール量ではなく押したボタンの位置で合わせる）
async function saveTitleSettings(change, button) {
  const openTab = bodyEl.querySelector('[data-tab][aria-selected="true"]')?.dataset.tab;
  // 一覧（月間リングごとの順位など）で選んでいた半期
  const terms = [...bodyEl.querySelectorAll('.term-sw')].map((sw) => [sw.dataset.target, sw.dataset.current]);
  const key = button.dataset.choice !== undefined ? `[data-choice="${CSS.escape(button.dataset.choice)}"]` : `[data-plate="${CSS.escape(button.dataset.plate)}"]`;
  const before = button.getBoundingClientRect().top;
  try {
    await api('PUT', '/api/titles/me', change);
    await loadStats();
    if (openTab) selectTab(openTab);
    for (const [target, term] of terms) bodyEl.querySelector(`.term-sw[data-target="${CSS.escape(target)}"]`)?.showTerm?.(term);
    const after = bodyEl.querySelector(key);
    if (after) window.scrollBy(0, after.getBoundingClientRect().top - before);
    showMessage('保存しました');
  } catch (e) {
    showMessage(e.message, true);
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
