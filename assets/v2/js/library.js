(async () => {
  const root = document.querySelector('[data-library]');
  if (!root) return;
  const loading = root.querySelector('[data-loading]');
  const yieldForInput = () => window.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
  const controls = root.querySelectorAll('select');
  for (const control of controls) control.disabled = true;
  let documents, titleSorted;
  try {
    const response = await fetch(location.pathname + '?index=1');
    if (!response.ok) throw Error(response.status);
    titleSorted = response.headers.get('X-Catalog-Order') === 'title';
    const raw = await response.text();
    await yieldForInput();
    documents = JSON.parse(raw);
    await yieldForInput();
    if (!Array.isArray(documents)) throw Error('Invalid index');
  } catch {
    loading.hidden = false;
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
  const total = document.querySelector('[data-library-total]');
  const clear = root.querySelector('[data-clear]');
  const more = root.querySelector('[data-more]');
  const empty = root.querySelector('[data-empty]');
  const reset = root.querySelector('[data-reset]');
  const lockedKind = root.dataset.orbit === '1' ? root.dataset.initialKind : '';
  const labels = { book: 'Sách', material: 'Chuyên đề', paper: 'Đề thi', magazine: 'Tạp chí' };
  const roleLabels = { problem: 'Đề', solution: 'Đáp án' };
  let visible = Math.min(documents.length + 30, history.state?.visible || 30);

  const params = new URLSearchParams(location.search);
  // Preserve text entered while the network request was in flight.
  if (input.value === input.defaultValue) input.value = params.get('q') || input.value;
  function restore(select, key) {
    const value = params.get(key);
    if (value && [...select.options].some(option => option.value === value)) select.value = value;
    else select.selectedIndex = 0;
  }
  if (kindSelect) restore(kindSelect, 'kind');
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
  if ((lockedKind || kindSelect?.value) === 'paper') {
    paperOptions();
    restore(competitionSelect, 'competition');
    restore(yearSelect, 'year');
  }
  const fileIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>';
  const arrow = '<svg class="arrow" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M7 17 17 7M7 7h10v10"/></svg>';

  const state = () => ({
    q: input.value.trim(),
    kind: lockedKind || kindSelect?.value || 'all',
    language: languageSelect?.value || 'all',
    competition: (lockedKind || kindSelect?.value) === 'paper' ? competitionSelect?.value || 'all' : 'all',
    year: (lockedKind || kindSelect?.value) === 'paper' ? yearSelect?.value || 'all' : 'all',
    sort: sortSelect?.value || 'title',
  });
  const syncUrl = ({ q, kind, language, competition, year, sort }) => {
    const url = new URL(location.href);
    [['q', q], ['kind', kind === 'all' ? '' : kind], ['language', language === 'all' ? '' : language], ['competition', competition === 'all' ? '' : competition], ['year', year === 'all' ? '' : year], ['sort', sort === 'title' ? '' : sort]].forEach(([key, value]) => value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
    if (!lockedKind) url.searchParams.delete('orbit');
    history.replaceState({ visible }, '', url);
  };
  const orders = new Map();
  if (titleSorted) orders.set('title', documents);
  const searchKey = d => d.searchText ??= normalize([d.title, ...(d.authors || []), d.description, d.competitionLabel, d.competition, d.year].join(' '));
  // Normalize in short batches during spare time. A query can fill any remaining keys.
  if ('requestIdleCallback' in window) {
    let next = 0;
    const warm = deadline => {
      const end = Math.min(next + 24, documents.length);
      while (next < end && deadline.timeRemaining() > 4) searchKey(documents[next++]);
      if (next < documents.length) requestIdleCallback(warm);
    };
    requestIdleCallback(warm);
  }
  let sorter;
  function compare(a,b) {
    sorter ??= new Intl.Collator('vi');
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
  const card = (document) => {
    const visual = document.cover
      ? `<span class="cardVisual hasCover"><img src="${escape(document.cover)}" alt="" loading="lazy" decoding="async" width="82" height="112"></span>`
      : `<span class="cardVisual">${fileIcon}</span>`;
    const authors = (document.authors || []).join(', ');
    const paperType = document.paperType ? (document.paperType === 'theoretical' ? 'Lý thuyết' : document.paperType === 'experimental' ? 'Thực nghiệm' : document.paperType) : '';
    const facts = [paperType, roleLabels[document.role] || document.role || '', String(document.language).toUpperCase(), document.pages ? `${document.pages} trang` : '', document.addedAt ? `thêm ${addedDate(document.addedAt)}` : ''].filter(Boolean).join(' · ');
    return `<article class="card">${visual}<div><p class="meta"><span>${escape(labels[document.kind] || 'Tài liệu')}</span> ${escape(facts)}</p><h2><a href="/document/${encodeURIComponent(document.slug)}">${escape(document.title)}</a></h2>${authors ? `<p class="author">${escape(authors)}</p>` : ''}${document.description ? `<p class="description">${escape(document.description)}</p>` : ''}</div>${arrow}</article>`;
  };
  let results = [];
  let drawn = 0;
  const groups = new Map();
  const draw = () => {
    const page = results.slice(drawn, visible);
    if ((lockedKind || kindSelect?.value) === 'paper') {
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
    const current = state();
    syncUrl(current);
    const tokens = normalize(current.q).split(/\s+/).filter(Boolean);
    const unfiltered = !tokens.length && current.kind === 'all' && current.language === 'all';
    results = unfiltered ? ordered(current.sort) : ordered(current.sort).filter(d =>
      (current.kind === 'all' || d.kind === current.kind) &&
      (current.language === 'all' || d.language === current.language) &&
      (current.competition === 'all' || d.competition === current.competition) &&
      (current.year === 'all' || String(d.year) === current.year) && matches(d, tokens));
    groups.clear();
    const previews = initial ? [...grid.querySelectorAll('.preview')] : [];
    const reuse = previews.length && current.kind !== 'paper' && !current.q &&
      previews.every((el, i) => el.dataset.slug === results[i]?.slug && results[i].cover);
    if (!reuse) grid.replaceChildren();
    drawn = reuse ? previews.length : 0;
    draw();
    count.textContent = String(results.length);
    if (total) total.textContent = String(results.length);
    more.hidden = results.length <= visible;
    empty.hidden = results.length !== 0;
    grid.hidden = results.length === 0;
    if (paperFilters) paperFilters.hidden = current.kind !== 'paper';
    clear.hidden = !(current.q || current.language !== 'all' || current.competition !== 'all' || current.year !== 'all' || (!lockedKind && current.kind !== 'all'));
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
  kindSelect?.addEventListener('change', () => {
    if (kindSelect.value === 'paper') paperOptions();
    update();
  });
  languageSelect?.addEventListener('change', update);
  competitionSelect?.addEventListener('change', update);
  yearSelect?.addEventListener('change', update);
  sortSelect?.addEventListener('change', update);
  more.addEventListener('click', () => { visible += 30; draw(); syncUrl(state()); });
  const resetAll = () => {
    input.value = '';
    if (kindSelect) kindSelect.value = lockedKind || 'all';
    languageSelect.value = 'all';
    if (competitionSelect) competitionSelect.value = 'all';
    if (yearSelect) yearSelect.value = 'all';
    sortSelect.value = 'title';
    update();
  };
  clear.addEventListener('click', resetAll);
  reset.addEventListener('click', resetAll);
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); input.focus(); }
  });
  root.dataset.ready = 'true';
  render(true);
})();
