// ホーム画面：一覧を半期ごとに切り替える（見出しの右の「‹ 期間 ›」と、スマホの左右スワイプ）
// 一覧の中身と見た目は、サーバーが全件を描いて返す（src/pages/home.tsx）。各項目の data-term で、見せる・隠すを切り替える
// 半期ランキングのカードは、切り替えたときにその半期の上位3人を読み込む

// 「2026-2」→「2026 後期」
const termShort = (term) => {
  const [y, h] = term.split('-');
  return `${y} ${h === '1' ? '前期' : '後期'}`;
};

document.querySelectorAll('.term-sw').forEach((sw) => {
  const terms = sw.dataset.terms.split(',');
  const target = document.getElementById(sw.dataset.target);
  const label = sw.querySelector('.term-sw-label');
  const prev = sw.querySelector('[data-step="-1"]');
  const next = sw.querySelector('[data-step="1"]');
  let index = terms.indexOf(sw.dataset.current);

  const show = async (i, dir) => {
    if (i < 0 || i >= terms.length || i === index) return;
    index = i;
    label.textContent = termShort(terms[i]);
    prev.disabled = i === 0;
    next.disabled = i === terms.length - 1;
    // 切り替えの前後で、見出しの画面上の位置が変わらないようにする（中身の高さが変わっても画面がずれないように）
    const before = sw.getBoundingClientRect().top;
    if (target.id === 'half-card') await showHalf(terms[i]);
    else target.querySelectorAll('[data-term]').forEach((item) => { item.hidden = item.dataset.term !== terms[i]; });
    const moved = sw.getBoundingClientRect().top - before;
    if (Math.abs(moved) > 1) window.scrollBy(0, moved);
    // 切り替えた向きに、少しすべらせて見せる
    target.classList.remove('term-in-left', 'term-in-right');
    void target.offsetWidth;
    target.classList.add(dir > 0 ? 'term-in-right' : 'term-in-left');
  };
  prev.addEventListener('click', () => show(index - 1, -1));
  next.addEventListener('click', () => show(index + 1, 1));

  // スマホ：一覧の上で左右にスワイプしても切り替える（右へスワイプで前の半期、左へで次の半期）
  // 縦のスクロールとまぎれないよう、横に 50px 以上、縦の動きの 1.5 倍以上動いたときだけにする
  let start = null;
  target.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  target.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    start = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const step = dx < 0 ? 1 : -1;
    show(index + step, step);
    // スワイプのあとのタップで、カードのリンクが開かないようにする
    const stop = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
    target.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => target.removeEventListener('click', stop, { capture: true }), 400);
  });
});

// 半期ランキングのカードを、選んだ半期の内容にする
async function showHalf(term) {
  const card = document.getElementById('half-card');
  try {
    const data = await api('GET', `/api/stats/half?term=${encodeURIComponent(term)}`);
    card.href = `/half?term=${encodeURIComponent(term)}`;
    const badge = document.getElementById('half-card-badge');
    badge.className = data.closed ? 'badge badge-closed' : 'badge badge-grace';
    badge.textContent = data.closed ? '確定' : '暫定';
    document.getElementById('half-card-title').textContent = data.title;
    document.getElementById('half-card-count').textContent = data.rows.length ? `${data.rows.length}人参加` : 'まだ記録がありません';
    // 上位3人（同点は同順位）
    let rank = 0;
    const rows = data.rows.slice(0, 3).map((row, i) => {
      if (i === 0 || row.total !== data.rows[i - 1].total) rank = i + 1;
      const badgeEl = window.Titles ? Titles.badge(row.title) : null;
      return el('li', { class: row.player_key === me.id ? 'half-top-row mine' : 'half-top-row' },
        el('span', { class: `rank-chip rank-${rank}` }, rank),
        el('span', { class: 'half-top-name' },
          badgeEl ? el('span', { class: 'tt-small half-top-title' }, badgeEl) : null,
          el('span', null, row.user_name)),
        el('span', { class: `half-top-total ${amountClass(row.total)}` }, formatAmount(row.total)));
    });
    const list = document.getElementById('half-top');
    list.replaceChildren(...rows);
    list.hidden = rows.length === 0;
  } catch (e) {
    showMessage(e.message, true);
  }
}
