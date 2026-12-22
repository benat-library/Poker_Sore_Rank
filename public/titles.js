// 称号の札とネームプレートを描く（見た目は titles.css）
// サーバーから受け取った称号（{ key, label, family, look, icon, seal, sub, ym, ... }）を札の要素にする
// 使い方：Titles.badge(title) で要素を作る。Titles.hydrate(root) で root の中の [data-tt] を札に置き換える

(() => {
  // 札の型と色ごとのフォント（Google Fonts の指定と、CSS の font-family 名）
  const FONTS = {
    'Zen Old Mincho': 'Zen+Old+Mincho:wght@900',
    'Shippori Mincho B1': 'Shippori+Mincho+B1:wght@800',
    'Zen Antique': 'Zen+Antique',
    Cinzel: 'Cinzel:wght@700',
    'Yuji Mai': 'Yuji+Mai',
    'Shippori Antique B1': 'Shippori+Antique+B1',
    'Yuji Boku': 'Yuji+Boku',
    'Yuji Syuku': 'Yuji+Syuku',
    'Kaisei Tokumin': 'Kaisei+Tokumin:wght@800',
    Murecho: 'Murecho:wght@500;800', // 500 は順位表の小さなメダルの札用
    'Yusei Magic': 'Yusei+Magic',
    'Zen Maru Gothic': 'Zen+Maru+Gothic:wght@500',
    'New Tegomin': 'New+Tegomin',
    DotGothic16: 'DotGothic16',
    'Shippori Mincho': 'Shippori+Mincho:wght@800',
    'Zen Kaku Gothic New': 'Zen+Kaku+Gothic+New:wght@900',
    Anton: 'Anton',
  };
  // 称号ごとに使うフォント
  function fontsOf(t) {
    switch (t.family) {
      case 'metal':
        // 勝利数の札は英字だけ（Cinzel）。英字がない札（大会の称号の古い形など）は日本語の明朝
        return t.sub ? ['Cinzel'] : [{ bronze: 'Zen Old Mincho', crimson: 'Zen Old Mincho', silver: 'Shippori Mincho B1', king: 'Shippori Mincho B1' }[t.look] || 'Zen Antique'];
      case 'wa':
        return [{ paper: 'Yuji Mai', indigo: 'Shippori Antique B1', goldleaf: 'Yuji Syuku' }[t.look] || 'Yuji Boku', 'Yuji Boku'];
      case 'ribbon': return ['Kaisei Tokumin'];
      case 'prism': return ['Murecho'];
      case 'wappen': return ['Yusei Magic'];
      case 'neon': return ['Zen Maru Gothic'];
      case 'ticket': return t.look === 'royal' ? ['New Tegomin', 'Cinzel'] : ['New Tegomin'];
      case 'vs': return ['Zen Kaku Gothic New', 'Anton', 'Cinzel'];
      case 'plaque': return ['Zen Old Mincho', 'Cinzel'];
      case 'pennant': return ['Zen Kaku Gothic New', 'Cinzel'];
      case 'medal': return ['Murecho', 'Cinzel'];
      case 'noshi': return ['Zen Old Mincho', 'Cinzel'];
      case 'dot': return ['DotGothic16'];
      case 'sash': return ['Shippori Mincho'];
      default: return [];
    }
  }

  // ネームプレートの色（src/lib/titles.ts の PLATES と同じ並び）
  const PLATES = [
    ['felt', '緑', 'dark'], ['enji', '赤', 'dark'], ['ai', '青', 'dark'], ['sumi', '黒', 'dark'],
    ['shikon', '紫', 'dark'], ['seiji', '青緑', 'dark'], ['yuyake', 'オレンジ', 'dark'], ['yozora', '紺', 'dark'],
    ['kin', '金', 'light'], ['gin', '銀', 'light'], ['sakura', 'ピンク', 'light'], ['wakakusa', '黄緑', 'light'],
  ].map(([key, name, tone]) => ({ key, name, tone }));
  // ネームプレートのクラス名（なければ空）
  function plateClass(key) {
    const p = PLATES.find((x) => x.key === key);
    return p ? `tt-np tt-${p.tone} tt-np-${p.key}` : '';
  }

  // アイコンの部品（最初に1回だけページに入れる）
  const SPRITE = `<linearGradient id="tt-g-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".45" stop-color="#f0c450"/><stop offset=".75" stop-color="#b88410"/><stop offset="1" stop-color="#f6dc8e"/></linearGradient>
<linearGradient id="tt-g-holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd0f0"/><stop offset=".3" stop-color="#b9e6ff"/><stop offset=".55" stop-color="#fff6c8"/><stop offset=".8" stop-color="#c7b5ff"/><stop offset="1" stop-color="#9ff5d6"/></linearGradient>
<symbol id="tt-f-cards" viewBox="0 0 24 24"><path fill-rule="evenodd" transform="rotate(-8 12 12)" d="M6.5 2.5h10a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM11.5 16.6c-2.6-2-4.2-3.5-4.2-5.4 0-1.3 1-2.3 2.2-2.3.9 0 1.6.5 2 1.2.4-.7 1.1-1.2 2-1.2 1.2 0 2.2 1 2.2 2.3 0 1.9-1.6 3.4-4.2 5.4z"/></symbol>
<symbol id="tt-f-chip" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0zM5.5 12a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0zM8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0zM11 2.6h2v2.8h-2zM11 18.6h2v2.8h-2zM2.6 11h2.8v2H2.6zM18.6 11h2.8v2h-2.8z"/></symbol>
<symbol id="tt-f-diamond" viewBox="0 0 24 24"><path d="M12 2l7.5 10L12 22 4.5 12z"/></symbol>
<symbol id="tt-f-fin" viewBox="0 0 24 24"><path d="M3 17.5c5-1.2 9-6.5 9.6-13.5 3.6 4 6.6 9.3 7.6 13.5zM2 19.5h20v2H2z"/></symbol>
<symbol id="tt-f-crown" viewBox="0 0 24 24"><path d="M3 17 4.6 7.5l4.6 4.3L12 4.5l2.8 7.3 4.6-4.3L21 17zM3 18.2h18v2.6H3z"/><circle cx="12" cy="4" r="1.6"/><circle cx="4.5" cy="7" r="1.4"/><circle cx="19.5" cy="7" r="1.4"/></symbol>
<symbol id="tt-f-bolt" viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.5h6L9 22l10-12.5h-6.2z"/></symbol>
<symbol id="tt-f-flame" viewBox="0 0 24 24"><path d="M12 1c.6 3.2 3.2 4.6 4.6 7.2.8-1 .9-2.2.8-3.4C19.6 7 21 9.8 21 13a9 9 0 0 1-18 0c0-3.4 1.8-6 4-7.6-.2 1.6.3 3 1.3 4C8.6 6 10.4 3.6 12 1z"/></symbol>
<symbol id="tt-f-stars" viewBox="0 0 24 24"><path d="M12 2l2 4.2 4.5.6-3.3 3.1.8 4.5L12 12.2l-4 2.2.8-4.5L5.5 6.8l4.5-.6zM5 13l1.2 2.5 2.7.4-2 1.9.5 2.7L5 19.2l-2.4 1.3.5-2.7-2-1.9 2.7-.4zM19 13l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z"/></symbol>
<linearGradient id="tt-g-tin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6d0c0"/><stop offset=".5" stop-color="#8f897a"/><stop offset=".8" stop-color="#5e594f"/><stop offset="1" stop-color="#a39c8b"/></linearGradient>
<linearGradient id="tt-g-mud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8955f"/><stop offset=".5" stop-color="#7a5c36"/><stop offset="1" stop-color="#4a3620"/></linearGradient>
<symbol id="tt-f-chartdown" viewBox="0 0 24 24"><path d="M3 20h18v1.6H3zM5 9h3v10H5zM10.5 12h3v7h-3zM16 15.5h3v3.5h-3zM3.6 4.6l1-1.2 5.4 4.6 4-2 4.3 3.7.5-2 1.3 4.8-4.8-1.1 1.9-.9-3.5-3-4 2z"/></symbol>
<symbol id="tt-f-rowboat" viewBox="0 1.8 24 24"><path fill-rule="evenodd" d="M1.2 11.2 22.8 9.2c-.9 4.4-3 8.6-6.1 9.2H7.1c-2.6 0-4.7-3.1-5.9-7.2zM3.4 13.4l17.6-1.3-.4 1.1-16.8 1.2zM5 16.1l14.4-.9-.6 1-13 .8z"/></symbol>
<symbol id="tt-f-chart" viewBox="0 0 24 24"><path d="M3 20h18v1.6H3zM5 14h3v5H5zM10.5 11h3v8h-3zM16 8h3v11h-3zM3.6 11.2 9 6.8l4 2 6.3-5.3 1 1.2-7 5.9-4-2-4.6 3.7z"/></symbol>
<symbol id="tt-f-stack" viewBox="0 0 24 24"><path d="M4 17v2c0 1.7 3.6 3 8 3s8-1.3 8-3v-2c0 1.7-3.6 3-8 3s-8-1.3-8-3zM4 12v2c0 1.7 3.6 3 8 3s8-1.3 8-3v-2c0 1.7-3.6 3-8 3s-8-1.3-8-3zM12 4c4.4 0 8 1.3 8 3v2c0 1.7-3.6 3-8 3s-8-1.3-8-3V7c0-1.7 3.6-3 8-3z"/></symbol>
<symbol id="tt-f-coin" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0zM4.2 12a7.8 7.8 0 1 0 15.6 0a7.8 7.8 0 1 0-15.6 0zM8 6.5h2.2l1.8 3.3 1.8-3.3H16l-2.5 4.3h2v1.6h-2.4v1h2.4V15h-2.4v2.5h-2.2V15H8.5v-1.6h2.4v-1H8.5v-1.6h2z"/></symbol>
<symbol id="tt-f-gift" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M3 8.5h18v4.5H3zM4.5 13h15v8.5h-15zM11 8.5h2v13h-2z"/><path d="M12 8.5C9 8.5 6.4 7.3 7.3 5.3 8.2 3.4 11 4.6 12 8.5zM12 8.5c3 0 5.6-1.2 4.7-3.2-.9-1.9-3.7-.7-4.7 3.2z"/></symbol>
<symbol id="tt-f-anchor" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M12 1.5a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2zM12 3a1.1 1.1 0 1 0 0 2.2A1.1 1.1 0 0 0 12 3z"/><path d="M11 6.5h2v2h3.5v2H13v9.2c3-.4 5.2-2.5 5.8-5.3l-2.3.6 3.7-4.2 1.4 5.4-1.1-1c-1 4.3-4.8 7.3-8.5 7.3S4.5 19.5 3.5 15.2l-1.1 1 1.4-5.4 3.7 4.2-2.3-.6c.6 2.8 2.8 4.9 5.8 5.3v-9.2H7.5v-2H11z"/></symbol>
<symbol id="tt-f-gem" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M6.5 3h11l4.5 6L12 21.5 2 9zM7.3 4.6 4.8 8.2h4.3zM16.7 4.6l-1.8 3.6h4.3zM10.5 4.6l-.6 3.6h4.2l-.6-3.6z"/></symbol>
<symbol id="tt-f-cal" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M3 5h18v16H3zM3 8.6h18v1H3zM6 11.5h3v3H6zM10.5 11.5h3v3h-3zM15 11.5h3v3h-3zM6 16h3v3H6zM10.5 16h3v3h-3z"/><path d="M7 2h2v4.5H7zM15 2h2v4.5h-2z"/></symbol>
<symbol id="tt-f-star" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></symbol>
<symbol id="tt-f-trophy" viewBox="0 0 24 24"><path d="M7 3h10v5.5a5 5 0 0 1-10 0zM7 4.5H3.5V6c0 2.6 1.6 4.4 4 4.6V9.1C6 8.9 5.1 7.7 5.1 6.1H7zM17 4.5h3.5V6c0 2.6-1.6 4.4-4 4.6V9.1c1.5-.2 2.4-1.4 2.4-3H17zM10.8 13.3h2.4l.6 3.7h-3.6zM7.5 18h9v3h-9z"/></symbol>
<symbol id="tt-f-xtree" viewBox="0 0 24 28"><path style="fill:var(--ttree)" d="M12 4.5 6.2 11.5h3L4.2 18h3.6L2.5 24.5h19L16.2 18h3.6l-5-6.5h3z"/><rect style="fill:var(--ttrunk)" x="10.4" y="24.5" width="3.2" height="3.2"/><path style="fill:var(--tstar)" d="M12 0l1.1 2.3 2.5.3-1.8 1.7.5 2.5L12 5.6 9.7 6.8l.5-2.5L8.4 2.6l2.5-.3z"/><g style="fill:var(--tball)"><circle cx="10" cy="10.5" r="1"/><circle cx="14.2" cy="14.6" r="1.1"/><circle cx="8.6" cy="16.6" r="1.1"/><circle cx="15.6" cy="21.2" r="1.2"/><circle cx="10.2" cy="22.2" r="1.2"/></g></symbol>
<symbol id="tt-n-crown" viewBox="0 0 24 24"><path d="M3.5 17 5 8l4.4 4L12 5l2.6 7L19 8l1.5 9zM3.5 19.5h17"/></symbol>`;
  function ensureSprite() {
    if (document.getElementById('tt-sprite')) return;
    const holder = document.createElement('div');
    holder.innerHTML = `<svg id="tt-sprite" class="tt-sprite" aria-hidden="true"><defs>${SPRITE}</defs></svg>`;
    document.body.prepend(holder.firstChild);
  }

  // ドット絵のアイコン（1文字 = 1マス。. は透明）
  const PX_COLORS = { '#': '#111', w: '#fff', r: '#e2373f', y: '#ffd23f', g: '#cfd8e3', b: '#5b8cff', o: '#b0643a' };
  const PX = {
    'first-out': ['.......gg', '......ggg', '.....ggg.', '....og...', '...o.....', '..o......', '.o.......', 'o........', '.........'],
    zombie: ['..wwwww..', '.wwwwwww.', 'wwwwwwwww', 'ww##w##ww', 'ww##w##ww', 'wwwwwwwww', '.www#www.', '..wwwww..', '..w.w.w..'],
    'welcome-back': ['....r....', '...rrr...', '..rrrrr..', '.rrrrrrr.', 'rrrrrrrrr', '.yyyyyyy.', '.y##yyyy.', '.y##y##y.', '.y##yyyy.'],
    even: ['..bbbbb..', '.bb...bb.', '.bb..bbb.', '.bb.b.bb.', '.bbb..bb.', '.bb...bb.', '..bbbbb..', '.........', '.........'],
    repdigit: ['#########', '#wwwwwww#', '#w#www#w#', '#wwwwwww#', '#www#www#', '#wwwwwww#', '#w#www#w#', '#wwwwwww#', '#########'],
    seven: ['rrrrrrrr.', 'rrrrrrrr.', '......rr.', '.....rr..', '....rr...', '...rr....', '...rr....', '...rr....', '.........'],
    'so-close': ['..ggggg..', '.gg...gg.', '......gg.', '.....gg..', '....gg...', '...gg....', '..gg.....', '.ggggggg.', '.........'],
    'night-owl': ['...yyy..w', '..yy.....', '.yy....w.', '.yy......', '.yy......', '.yy......', '..yy.....', '...yyy...', '.........'],
  };
  function pixelSvg(name) {
    const rows = PX[name];
    if (!rows) return '';
    let svg = `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">`;
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '.') svg += `<rect x="${x}" y="${y}" width="1" height="1" fill="${PX_COLORS[ch]}"/>`;
    }));
    return svg + '</svg>';
  }

  // 文字をそのまま HTML に入れないためのエスケープ（大会名など、入力された文字が入るため）
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  // 色の名前は英小文字・数字・- だけを使う（クラス名に入れるため）
  const safe = (s) => String(s ?? '').replace(/[^a-z0-9-]/g, '');
  // 華やかリボンのダメ版の色（titles.css の .tt-rd-dame）
  const DAME = new Set(['bolo', 'doro']);
  const icon = (name) => `<svg aria-hidden="true"><use href="#tt-f-${safe(name)}"/></svg>`;

  // 型ごとの札の HTML
  function html(t) {
    const L = esc(t.label);
    const look = safe(t.look);
    switch (t.family) {
      case 'metal':
        {
          // 勝利数の札は英字をメインにする（例：KING）。英字がなければ日本語
          const text = t.sub ? esc(t.sub) : L;
          return `<span class="tt-tm tt-m-${look}"><span class="tt-tm-rim"><span class="tt-tm-in"><span class="tt-tm-coin">${icon(t.icon)}</span><span class="tt-c tt-t${t.sub ? ' tt-tm-en' : ''}" data-t="${text}">${text}</span></span></span></span>`;
        }
      case 'wa':
        return `<span class="tt-tw tt-w-${look}"><span class="tt-tw-seal"><span class="tt-c">${esc(t.seal)}</span></span><span class="tt-c tt-tw-txt">${L}</span></span>`;
      case 'ribbon':
        if (DAME.has(look)) {
          // ダメ版（ボロ株・泥船）：文字を1字ずつ分けて、右へ行くほど沈める。泥船は泥はね・泥水・泡を重ねる
          const sink = [...String(t.label ?? '')].map((ch, i) => `<span class="tt-sk" style="--i:${i}">${esc(ch)}</span>`).join('');
          const mud = look === 'doro' ? '<span class="tt-dm-mud"></span><span class="tt-dm-water"></span><span class="tt-dm-bubbles"></span>' : '';
          return `<span class="tt-rd tt-rd-dame tt-rd-${look}"><span class="tt-rd-ico">${icon(t.icon)}</span><span class="tt-rd-swoosh"></span><span class="tt-c tt-rd-txt" data-t="${L}">${sink}</span>${mud}</span>`;
        }
        return `<span class="tt-rd tt-rd-${look}"><span class="tt-rd-ico">${icon(t.icon)}</span><span class="tt-rd-swoosh"></span><span class="tt-c tt-rd-txt">${L}</span></span>`;
      case 'prism':
        return `<span class="tt-rx tt-x-${look}"><span class="tt-rx-in"><span class="tt-rx-gem">${icon(t.icon)}</span><span class="tt-c tt-t" data-t="${L}">${L}</span></span></span>`;
      case 'wappen':
        return `<span class="tt-rw tt-rw-${look}"><span class="tt-rw-in"><span class="tt-rw-ico">${icon(t.icon)}</span><span class="tt-c tt-t" data-t="${L}">${L}</span></span></span>`;
      case 'neon':
        return `<span class="tt-rn tt-rn-${look}"><svg aria-hidden="true"><use href="#tt-n-crown"/></svg><span class="tt-c tt-rn-txt">${L}</span></span>`;
      case 'sash':
        return `<span class="tt-sa tt-sa-${look}"><span class="tt-sa-in"><span class="tt-sa-med">${icon(t.icon)}</span><span class="tt-c tt-t tt-sa-txt" data-t="${L}">${L}</span></span></span>`;
      case 'ticket': {
        const [y, m] = t.ym || ['', ''];
        // ロイヤルフラッシュ：金の箔押しの文字と、10・J・Q・K・A のトランプの扇
        const royal = look === 'royal';
        // クリスマス：文字の右にツリー
        const tree = look === 'xmas' ? `<span class="tt-rt-tree" aria-hidden="true">${icon('xtree')}</span>` : '';
        const text = royal ? `<span class="tt-c tt-t tt-rt-txt" data-t="${L}">${L}</span><span class="tt-rt-fan" aria-hidden="true"><i>10</i><i>J</i><i>Q</i><i>K</i><i>A</i></span>` : `<span class="tt-c tt-rt-txt">${L}</span>${tree}`;
        // 大会の称号の型（紙の色と柄）。ノーマルは優勝がクリーム色、準優勝が青い紙。tt-rk-1・2 で金と銀を分ける
        const TICKET = { normal: [t.rank === 2 ? 'blue' : 'cream', ''], sakura: ['sakura', 'sakura'], hanabi: ['hanabi', 'hanabi'], momiji: ['momiji', 'momiji'], yuki: ['yuki', 'yuki'], trump: ['cream', 'trump'], 'navy-stripe': ['navy', 'stripe'], xmas: ['xmas', 'xmas'] };
        const [paper, pat] = TICKET[look] || [look, ''];
        const cls = `tt-rt tt-rt-${paper}${pat ? ` tt-rt-p-${pat}` : ''}${t.rank ? ` tt-rk-${t.rank}` : ''}`;
        return `<span class="${cls}"><span class="tt-rt-in"><span class="tt-rt-stub"><span class="tt-c tt-rt-y">${esc(y)}</span><span class="tt-c tt-rt-m">${esc(m)}</span></span><span class="tt-rt-main">${text}</span></span></span>`;
      }
      case 'vs': {
        // 1on1 の対戦チケット。VS は半券と大会名の境目に重ねる
        const [y, m] = t.ym || ['', ''];
        const color = look.replace(/^vs-/, '');
        return `<span class="tt-rv tt-rv-${color} tt-rk-${t.rank || 1}"><span class="tt-rv-in"><span class="tt-rv-stub"><span class="tt-c tt-rv-y">${esc(y)}</span><span class="tt-c tt-rv-m">${esc(m)}</span></span><span class="tt-rv-main"><span class="tt-c tt-rv-txt">${L}</span></span><span class="tt-rv-vs">VS</span></span></span>`;
      }
      case 'plaque': {
        const [y, m] = t.ym || ['', ''];
        return `<span class="tt-pq tt-pq-${t.rank === 2 ? 'silver' : 'gold'}"><span class="tt-pq-in"><span class="tt-c tt-pq-txt">${L}</span><span class="tt-pq-date"><span class="tt-c">${esc(y)}</span><span class="tt-c">${esc(m)}</span></span></span></span>`;
      }
      case 'pennant': {
        const [y, m] = t.ym || ['', ''];
        return `<span class="tt-pn tt-pn-${t.rank === 2 ? 'navy' : 'red'}"><span class="tt-pn-pole"></span><span class="tt-pn-in"><span class="tt-pn-date"><span class="tt-c">${esc(y)}</span><span class="tt-c">${esc(m)}</span></span><span class="tt-c tt-pn-txt">${L}</span></span></span>`;
      }
      case 'medal': {
        const [y, m] = t.ym || ['', ''];
        const rank = t.rank === 2 ? 2 : 1;
        return `<span class="tt-md tt-md-${rank}"><span class="tt-md-coin"><span class="tt-c">${rank}</span></span><span class="tt-md-band"><span class="tt-c tt-md-txt">${L}</span><span class="tt-c tt-md-date">${esc(y)}.${esc(m)}</span></span></span>`;
      }
      case 'noshi': {
        // 祝儀袋（お正月）：熨斗・大会名・水引・年月
        const [y, m] = t.ym || ['', ''];
        return `<span class="tt-ns tt-ns-${t.rank === 2 ? 2 : 1}"><span class="tt-ns-in"><span class="tt-ns-noshi"></span><span class="tt-c tt-ns-txt">${L}</span><span class="tt-ns-mizu"></span><span class="tt-ns-date"><span class="tt-c">${esc(y)}</span><span class="tt-c">${esc(m)}</span></span></span></span>`;
      }
      case 'dot':
        return `<span class="tt-rp tt-rp-${look}"><span class="tt-rp-w"><span class="tt-rp-b"><span class="tt-rp-ico">${pixelSvg(t.icon)}</span><span class="tt-c tt-rp-txt">${L}</span></span></span></span>`;
      default:
        return '';
    }
  }

  // フォントを読み込む（使う文字だけを頼む）。同じ組み合わせは1回だけ
  const requested = new Set();
  function loadFonts(titles) {
    const families = new Set();
    let text = '';
    for (const t of titles) {
      fontsOf(t).forEach((f) => families.add(f));
      text += `${t.label}${t.seal || ''}${t.sub || ''}${(t.ym || []).join('')}${t.look === 'royal' ? '10JQKA' : ''}${t.family === 'vs' ? 'VS' : ''}${t.rank || ''}.`;
    }
    if (families.size === 0) return;
    const chars = [...new Set([...text])].sort().join('');
    const url = `https://fonts.googleapis.com/css2?${[...families].map((f) => `family=${FONTS[f]}`).join('&')}&display=swap&text=${encodeURIComponent(chars)}`;
    if (requested.has(url)) return;
    requested.add(url);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url;
    link.onload = () => Promise.all([...families].map((f) => document.fonts.load(`16px "${f}"`, chars).catch(() => null))).then(() => centerAll());
    document.head.append(link);
  }

  // 文字を枠の真ん中に置く
  // ・字間は最後の字の後ろにも付くので、その分を右から引く
  // ・字の形（インク）の上下の中心を測り、行の箱の中心とのずれだけ動かす
  const ctx = document.createElement('canvas').getContext('2d');
  function center(node) {
    const cs = getComputedStyle(node);
    const ls = parseFloat(cs.letterSpacing);
    node.style.marginRight = Number.isFinite(ls) && ls ? `${-ls}px` : '';
    const size = parseFloat(cs.fontSize);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = ctx.measureText(node.dataset.t || node.textContent);
    if (!m.fontBoundingBoxAscent) return;
    const baseline = (size - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
    const inkMiddle = baseline - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    node.style.transform = `translateY(${(size / 2 - inkMiddle).toFixed(2)}px)`;
  }
  function centerAll(root = document) {
    root.querySelectorAll('.tt-c').forEach(center);
  }
  if (document.fonts) document.fonts.ready.then(() => centerAll());

  // 札の要素を作る（title が空なら null）
  function badge(title, { expired = false } = {}) {
    if (!title || !title.family) return null;
    ensureSprite();
    loadFonts([title]);
    const wrap = document.createElement('span');
    wrap.className = `tt-slot${expired ? ' tt-expired' : ''}`;
    wrap.innerHTML = html(title);
    wrap.title = title.cond || '';
    requestAnimationFrame(() => centerAll(wrap));
    return wrap;
  }

  // root の中の <span data-tt="称号の JSON"> を札に置き換える（サーバーで作った画面で使う）
  function hydrate(root = document) {
    const slots = [...root.querySelectorAll('[data-tt]')];
    const titles = [];
    for (const slot of slots) {
      try {
        const title = JSON.parse(slot.dataset.tt);
        titles.push(title);
        const el = badge(title, { expired: slot.dataset.expired === '1' });
        if (el) slot.replaceWith(el);
      } catch {
        slot.remove();
      }
    }
    loadFonts(titles);
  }

  // 名前の上に称号を重ねた要素（一覧で使う。称号がなければ名前だけ）
  // 称号は名前の上に、順位表と同じ 0.58 倍の大きさで出す。称号がない人は名前だけ（札の高さは CSS でそろえ、名前を上下の真ん中に置く）
  function who(name, title, nameClass) {
    const nameEl = document.createElement('span');
    nameEl.className = nameClass;
    nameEl.textContent = name;
    const box = document.createElement('span');
    box.className = 'tt-who';
    const b = badge(title);
    if (b) {
      const slot = document.createElement('span');
      slot.className = 'tt-who-title tt-small tt-mini';
      slot.append(b);
      box.append(slot);
    }
    box.append(nameEl);
    return box;
  }

  // ---- 称号のお知らせ（手に入れた・外れた） ----
  // 画面を開いたときと、記録を変える操作のあとに確かめる。まだ見せていないものがあれば、ポップで出す
  let checking = false;
  async function checkNews() {
    if (checking || !document.body.dataset.userId || document.querySelector('.tt-pop')) return;
    checking = true;
    try {
      const news = await api('GET', '/api/titles/news');
      if (news.gained.length > 0 || news.lost.length > 0) showNews(news);
    } catch {
      // お知らせが出せなくても、画面の操作には関係ないので何もしない
    } finally {
      checking = false;
    }
  }

  function showNews(news) {
    const all = [...news.gained, ...news.lost];
    loadFonts(all);
    const close = async () => {
      pop.remove();
      try {
        await api('POST', '/api/titles/news/seen', { keys: news.snapshot });
      } catch {
        // 保存できなくても、次に開いたときにもう一度出るだけ
      }
    };
    // 手に入れた称号を、その場で名前の上に付ける
    const wear = async (title, button) => {
      button.disabled = true;
      try {
        await api('PUT', '/api/titles/me', { shown_title: title.key });
        button.textContent = '付けました';
      } catch (e) {
        button.disabled = false;
        showMessage(e.message, true);
      }
    };
    // 期間限定で期限が過ぎたもの・外れたものは薄く出し、「付ける」ボタンは出さない
    const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    const item = (title, lost) => {
      const usable = !lost && (!title.from || title.from <= today) && (!title.to || title.to >= today);
      const row = el('li', { class: 'tt-pop-item' }, badge(title, { expired: !usable }), el('p', { class: 'tt-pop-cond' }, title.cond));
      if (usable) {
        const button = el('button', { type: 'button', class: 'btn btn-small' }, 'この称号を付ける');
        button.addEventListener('click', () => wear(title, button));
        row.append(button);
      }
      return row;
    };
    // 最初（これまでの記録からまとめて付いたとき）も、ふだんと同じ案内にする
    const heading = news.gained.length > 0 ? '新しい称号を手に入れました' : '称号が外れました';
    const card = el('div', { class: 'tt-pop-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tt-pop-heading' },
      el('p', { class: 'tt-pop-eyebrow' }, 'TITLE'),
      el('h2', { id: 'tt-pop-heading', class: 'tt-pop-heading' }, heading),
      news.gained.length > 0 ? el('ul', { class: 'tt-pop-list' }, ...news.gained.map((t) => item(t, false))) : null,
      news.lost.length > 0 ? el('p', { class: 'tt-pop-lead' }, '記録が直されたため、次の称号が外れました。') : null,
      news.lost.length > 0 ? el('ul', { class: 'tt-pop-list' }, ...news.lost.map((t) => item(t, true))) : null,
      el('div', { class: 'tt-pop-actions' },
        el('a', { href: '/me#title-settings', class: 'btn btn-small' }, 'マイページで選ぶ'),
        el('button', { type: 'button', class: 'btn btn-primary tt-pop-close', onclick: close }, '閉じる'))
    );
    const pop = el('div', { class: 'tt-pop' }, card);
    pop.addEventListener('click', (e) => { if (e.target === pop) close(); });
    document.addEventListener('keydown', function onKey(e) {
      if (e.key !== 'Escape' || !pop.isConnected) return;
      document.removeEventListener('keydown', onKey);
      close();
    });
    document.body.append(pop);
    card.querySelector('.tt-pop-close').focus({ preventScroll: true });
    card.scrollTop = 0;
    requestAnimationFrame(() => centerAll(pop));
  }

  window.Titles = { badge, hydrate, plateClass, PLATES, centerAll, who, checkNews };
  document.addEventListener('DOMContentLoaded', () => {
    hydrate();
    checkNews();
  });
})();
