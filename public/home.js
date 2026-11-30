// ホーム画面：一覧を半期ごとに切り替える（動かすのは common.js の setupTermSwitches）
// 一覧の中身と見た目は、サーバーが全件を描いて返す（src/pages/home.tsx）
// 半期ランキングのカードは、切り替えたときにその半期の上位3人を読み込む

setupTermSwitches(document, { 'half-card': showHalf });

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
