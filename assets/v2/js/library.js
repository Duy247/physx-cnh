(async () => {
  const root = document.querySelector('[data-library]');
  if (!root) return;
  const loading = root.querySelector('[data-loading]');
  const yieldForInput = () => window.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
  const controls = root.querySelectorAll('select, [data-view], [data-open]');
  for (const control of controls) control.disabled = true;
  let documents;
  try {
    const response = await fetch(location.pathname + '?index=1');
    if (!response.ok) throw Error(response.status);
    const raw = await response.text();
    await yieldForInput();
    documents = JSON.parse(raw);
    await yieldForInput();
    if (!Array.isArray(documents)) throw Error('Invalid index');
  } catch {
    loading.innerHTML = 'Không tải được bộ tìm kiếm. <button type="button">Thử lại</button>';
    loading.querySelector('button').onclick = () => location.reload();
    return;
  }
  loading.hidden = true;
  for (const control of controls) control.disabled = false;
  const input = root.querySelector('[data-search]');
  const kindSelect = root.querySelector('[data-kind]');
  const languageSelect = root.querySelector('[data-language]');
  const competitionSelect = root.querySelector('[data-competition]');
  const yearSelect = root.querySelector('[data-year]');
  const paperFilters = root.querySelector('[data-paper-filters]');
  const sortSelect = root.querySelector('[data-sort]');
  const grid = root.querySelector('[data-results]');
  const count = root.querySelector('[data-result-count]');
  const heading = document.querySelector('[data-library-title]');
  const clear = root.querySelector('[data-clear]');
  const more = root.querySelector('[data-more]');
  const empty = root.querySelector('[data-empty]');
  const reset = root.querySelector('[data-reset]');

  const labels = { book: 'Sách', material: 'Chuyên đề', paper: 'Đề thi', magazine: 'Tạp chí' };
  const roleLabels = { problem: 'Đề bài', solution: 'Lời giải', reference: 'Tham khảo', marking: 'Thang điểm' };
  const roleBar = root.querySelector('[data-roles]');
  const roleButtons = [...roleBar.querySelectorAll('button')];
  let role = 'all';
  let visible = Math.min(documents.length + 30, history.state?.visible || 30);

  const params = new URLSearchParams(location.search);
  if (roleButtons.some(b => b.dataset.role === params.get('role'))) role = params.get('role');
  // Preserve text entered while the network request was in flight.
  if (input.value === input.defaultValue) input.value = params.get('q') || input.value;
  if (navigator.platform.includes('Mac')) root.querySelector('kbd').textContent = '⌘ K';
  function restore(select, key) {
    const value = params.get(key);
    if (value && [...select.options].some(option => option.value === value)) select.value = value;
    else select.selectedIndex = 0;
  }
  restore(kindSelect, 'kind');
  restore(languageSelect, 'language');
  restore(sortSelect, 'sort');

  const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');
  const escape = (value) => String(value || '').replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
  const yearLabel = year => year === 'Collection' ? 'Tuyển tập' : year;
  const addedDate = value => value.split('-').reverse().join('/');
  let filtersReady = false;
  function paperOptions() {
    if (filtersReady) return;
    const years = new Set();
    const competitions = new Map();
    for (const d of documents) {
      if (d.kind !== 'paper' || !d.competition || !d.year) continue;
      years.add(String(d.year));
      competitions.set(d.competition, d.competitionLabel || d.competition);
    }
    const byName = new Intl.Collator('vi');
    competitionSelect.append(...[...competitions]
      .sort((a,b) => byName.compare(a[1], b[1]))
      .map(([id, label]) => new Option(label, id)));
    yearSelect.append(...[...years]
      .sort((a,b) => (b === 'Collection') - (a === 'Collection') || Number(b) - Number(a))
      .map(year => new Option(yearLabel(year), year)));
    filtersReady = true;
  }
  if (kindSelect.value === 'paper') {
    paperOptions();
    restore(competitionSelect, 'competition');
    restore(yearSelect, 'year');
  }
  const fileIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>';
  const arrow = '<svg class="arrow" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M7 17 17 7M7 7h10v10"/></svg>';

  const state = () => ({
    q: input.value.trim(),
    kind: kindSelect?.value || 'all',
    language: languageSelect?.value || 'all',
    competition: (kindSelect?.value) === 'paper' ? competitionSelect?.value || 'all' : 'all',
    year: (kindSelect?.value) === 'paper' ? yearSelect?.value || 'all' : 'all',
    role: kindSelect.value === 'paper' ? role : 'all',
    sort: sortSelect.value,
  });
  const syncUrl = ({ q, kind, language, competition, year, role, sort }) => {
    const url = new URL(location.href);
    [['q', q], ['kind', kind === 'all' ? '' : kind], ['language', language === 'all' ? '' : language], ['competition', competition === 'all' ? '' : competition], ['year', year === 'all' ? '' : year], ['role', role === 'all' ? '' : role], ['sort', sort === 'catalog' ? '' : sort]].forEach(([key, value]) => value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
    if (kind !== root.dataset.initialKind || kind === 'all') url.searchParams.delete('orbit');
    history.replaceState({ visible }, '', url);
  };
  const orders = new Map([['catalog', documents]]);
  const searchKey = d => d.searchText ??= normalize([d.title, ...(d.authors || []), d.description, d.competitionLabel, d.competition, d.year].join(' '));
  // Normalize in short batches during spare time. A query can fill any remaining keys.
  if ('requestIdleCallback' in window) {
    let next = 0;
    const warm = deadline => {
      const end = Math.min(next + 48, documents.length);
      while (next < end && deadline.timeRemaining() > 4) searchKey(documents[next++]);
      if (next < documents.length) requestIdleCallback(warm);
    };
    requestIdleCallback(warm);
  }
  let sorter;
  function compare(a,b) {
    sorter ??= new Intl.Collator('vi', { numeric:true });
    return sorter.compare(a,b);
  }
  function ordered(sort) {
    if (!orders.has(sort)) {
      const key = d => sort === 'author' ? d.authors?.[0] || d.title : d.title;
      orders.set(sort, [...documents].sort((a,b) => compare(key(a), key(b))));
    }
    return orders.get(sort);
  }
  function matches(d, tokens) {
    if (!tokens.length) return true;
    const value = searchKey(d);
    return tokens.every(token => value.includes(token));
  }
  const pairs = new Map();
  const pairKey = d => JSON.stringify([d.competition, d.year, d.paperType, d.problemNumber, d.scope, d.language]);
  let paired = false;
  function companionGroup(doc) {
    if (!paired) {
      for (const d of documents) {
        if (d.kind !== 'paper' || !d.competition || !d.year || !d.paperType ||
            d.problemNumber == null || !['problem','solution'].includes(d.role)) continue;
        const key = pairKey(d);
        if (!pairs.has(key)) pairs.set(key, []);
        pairs.get(key).push(d);
      }
      paired = true;
    }
    return pairs.get(pairKey(doc));
  }
  const card = (document) => {
    const visual = document.cover
      ? `<span class="cardVisual hasCover"><img src="${escape(document.cover)}" alt="" loading="lazy" decoding="async" width="82" height="112"></span>`
      : `<span class="cardVisual">${fileIcon}</span>`;
    const authors = (document.authors || []).join(', ');
    const pair = document.kind === 'paper' ? companionGroup(document) : null;
    const partner = pair?.length === 2 && pair[0].role !== pair[1].role
      ? pair.find(d => d.slug !== document.slug) : null;
    const linked = partner ? `<a class="companion" href="/document/${encodeURIComponent(partner.slug)}">${partner.role === 'solution' ? 'Mở lời giải' : 'Mở đề bài'} ↗</a>` : '';
    const paperType = document.paperType ? (document.paperType === 'theoretical' ? 'Lý thuyết' : document.paperType === 'experimental' ? 'Thực nghiệm' : document.paperType) : '';
    const type = document.kind === 'paper' && roleLabels[document.role] || labels[document.kind] || 'Tài liệu';
    const facts = [paperType, document.role && !roleLabels[document.role] ? document.role : '', String(document.language).toUpperCase(), document.pages ? `${document.pages} trang` : '', document.addedAt ? `thêm ${addedDate(document.addedAt)}` : ''].filter(Boolean).join(' · ');
    return `<article class="card" data-type="${escape(document.kind)}" data-part="${escape(document.role)}" data-slug="${escape(document.slug)}">${visual}<div><p class="meta"><span>${escape(type)}</span> ${escape(facts)}</p><h2><a href="/document/${encodeURIComponent(document.slug)}">${escape(document.title)}</a></h2>${authors ? `<p class="author">${escape(authors)}</p>` : ''}${document.description ? `<p class="description">${escape(document.description)}</p>` : ''}${linked}</div>${arrow}</article>`;
  };
  let results = [];
  let drawn = 0;
  const groups = new Map();
  const draw = () => {
    const page = results.slice(drawn, visible);
    if (kindSelect.value === 'paper') {
      for (const d of page) {
        const label = [d.competitionLabel || 'Khác', yearLabel(d.year || 'Collection')].join(' · ');
        if (!groups.has(label)) {
          const section = document.createElement('section');
          section.className = 'paperGroup';
          section.innerHTML = '<h2>' + escape(label) + '</h2>';
          groups.set(label, section);
          grid.append(section);
        }
        groups.get(label).insertAdjacentHTML('beforeend', card(d));
      }
    } else grid.insertAdjacentHTML('beforeend', page.map(card).join(''));
    drawn += page.length;
    more.hidden = drawn >= results.length;
  };
  const render = (initial = false) => {
    if (kindSelect.value !== 'paper') role = 'all';
    const current = state();
    roleBar.hidden = current.kind !== 'paper';
    for (const button of roleButtons) button.setAttribute('aria-pressed', String(current.role === button.dataset.role));
    syncUrl(current);
    const tokens = normalize(current.q).split(/\s+/).filter(Boolean);
    const unfiltered = !tokens.length && current.kind === 'all' && current.language === 'all';
    results = unfiltered ? ordered(current.sort) : ordered(current.sort).filter(d =>
      (current.kind === 'all' || d.kind === current.kind) &&
      (current.role === 'all' || d.role === current.role) &&
      (current.language === 'all' || d.language === current.language) &&
      (current.competition === 'all' || d.competition === current.competition) &&
      (current.year === 'all' || String(d.year) === current.year) && matches(d, tokens));
    if (current.kind === 'paper' && current.sort === 'catalog') {
      results.sort((a,b) => compare(a.competitionLabel || '', b.competitionLabel || '') ||
        compare(String(b.year || ''), String(a.year || '')) ||
        compare(a.paperType || '', b.paperType || '') ||
        compare(String(a.problemNumber ?? ''), String(b.problemNumber ?? '')) ||
        compare(a.role || '', b.role || ''));
    }
    groups.clear();
    const previews = initial ? [...grid.querySelectorAll('.preview')] : [];
    const reuse = previews.length && current.kind !== 'paper' && !current.q &&
      previews.every((el, i) => el.dataset.slug === results[i]?.slug);
    if (!reuse) grid.replaceChildren();
    drawn = reuse ? previews.length : 0;
    draw();
    if (!initial || current.kind !== root.dataset.initialKind) heading.textContent = heading.dataset.collection ||
      ({ all: 'Thư viện Vật lý', paper: 'Đề thi & đáp án' })[current.kind] || labels[current.kind];
    root.querySelector('[data-active]').textContent =
      [kindSelect, competitionSelect, yearSelect, languageSelect]
        .filter(select => select.value !== 'all' && (current.kind === 'paper' || ![competitionSelect, yearSelect].includes(select)))
        .map(select => select.selectedOptions[0]?.textContent).join(' · ');
    count.textContent = String(results.length);
    root.querySelector('[data-close]').textContent = 'Xem kết quả (' + results.length + ')';

    more.hidden = results.length <= visible;
    empty.hidden = results.length !== 0;
    grid.hidden = results.length === 0;
    if (paperFilters) paperFilters.hidden = current.kind !== 'paper';
    clear.hidden = !(current.q || current.language !== 'all' || current.competition !== 'all' || current.year !== 'all' || (current.kind !== 'all'));
  };
  let timer;
  const update = () => {
    clearTimeout(timer);
    visible = 30;
    render();
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(update, 140);
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') update(); });
  kindSelect.addEventListener('change', () => {
    if (kindSelect.value === 'paper') paperOptions();
    else {
      competitionSelect.value = 'all';
      yearSelect.value = 'all';
    }
    update();
  });
  languageSelect?.addEventListener('change', update);
  competitionSelect?.addEventListener('change', update);
  yearSelect?.addEventListener('change', update);
  sortSelect?.addEventListener('change', update);
  more.addEventListener('click', () => { visible += 30; draw(); syncUrl(state()); });
  for (const button of roleButtons) button.onclick = () => {
    role = button.dataset.role;
    update();
  };
  const resetAll = () => {
    role = 'all';
    input.value = '';
    if (kindSelect) kindSelect.value = 'all';
    languageSelect.value = 'all';
    if (competitionSelect) competitionSelect.value = 'all';
    if (yearSelect) yearSelect.value = 'all';
    sortSelect.value = 'catalog';
    update();
  };
  root.querySelector('[data-filter-clear]').onclick = () => {
    role = 'all';
    kindSelect.value = languageSelect.value = competitionSelect.value = yearSelect.value = 'all';
    sortSelect.value = 'catalog';
    update();
  };
  clear.addEventListener('click', resetAll);
  reset.addEventListener('click', resetAll);
  document.addEventListener('keydown', (event) => {
    if (!dialog.open && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); input.focus(); }
  });
  const view = root.querySelector('[data-view]');
  function layout(list) {
    grid.classList.toggle('list', list);
    view.setAttribute('aria-pressed', String(list));
    view.textContent = list ? 'Dạng lưới' : 'Danh sách';
  }
  try { layout(localStorage.getItem('physx-list') === '1'); } catch {}
  view.onclick = () => {
    layout(!grid.classList.contains('list'));
    try { localStorage.setItem('physx-list', grid.classList.contains('list') ? '1' : '0'); } catch {}
  };
  const panel = root.querySelector('.controls');
  const slot = document.createComment('filters');
  panel.before(slot);
  const dialog = document.createElement('dialog');
  dialog.className = 'filterSheet';
  dialog.setAttribute('aria-label', 'Bộ lọc');
  root.append(dialog);
  root.querySelector('[data-open]').onclick = () => {
    dialog.append(panel);
    dialog.showModal();
  };
  dialog.onclose = () => slot.after(panel);
  root.querySelector('[data-close]').onclick = () => dialog.close();
  matchMedia('(max-width: 760px)').onchange = () => dialog.close();
  root.dataset.ready = 'true';
  render(true);
})();
