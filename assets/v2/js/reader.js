// Keep the stock viewer and its native zoom, history and download controls.
(() => {
  const file = new URLSearchParams(location.search).get('file');
  if (!file || !/^\/physics\/[^?#]+\.pdf$/i.test(file)) return;
  let title = file.split('/').pop();
  try { title = decodeURIComponent(title).replace(/\.pdf$/i, ''); } catch {}
  const menu = document.createElement('details');
  menu.id = 'studyMenu';
  menu.lang = 'vi';
  menu.innerHTML = `
    <summary aria-label="Công cụ đọc PhysX"><span>PhysX</span><span data-position></span></summary>
    <div class="studyTools">
      <strong data-name></strong>
      <a href="/library">Về thư viện</a>
      <button type="button" data-mark>Đánh dấu trang</button>
      <nav aria-label="Dấu trang trong tài liệu"></nav>
      <a download>Tải PDF</a>
      <button type="button" data-focus>Đọc tập trung</button>
      <button type="button" data-full>Toàn màn hình</button>
    </div>`;
  document.body.append(menu);
  const [back, download] = menu.querySelectorAll('a');
  const mark = menu.querySelector('[data-mark]');
  const focus = menu.querySelector('[data-focus]');
  const full = menu.querySelector('[data-full]');
  const summary = menu.querySelector('summary');
  const marks = menu.querySelector('nav');
  const position = menu.querySelector('[data-position]');
  menu.querySelector('[data-name]').textContent = title;
  download.href = file;
  if (document.referrer) {
    const source = new URL(document.referrer);
    if (source.origin === location.origin && /^\/library(?:\/|$)/.test(source.pathname)) back.href = source.href;
  }
  function setFocus(active) {
    document.body.classList.toggle('studyFocus', active);
    focus.textContent = active ? 'Hiện thanh công cụ' : 'Đọc tập trung';
    focus.setAttribute('aria-pressed', String(active));
    menu.open = false;
    summary.focus();
    window.dispatchEvent(new Event('resize'));
  }
  focus.onclick = () => setFocus(!document.body.classList.contains('studyFocus'));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (menu.open) {
      menu.open = false;
      summary.focus();
    } else if (document.body.classList.contains('studyFocus')) setFocus(false);
  });
  document.addEventListener('pointerdown', e => {
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  });
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      menu.open = false;
    } catch { full.textContent = 'Không thể đổi chế độ màn hình'; }
  };
  document.addEventListener('fullscreenchange', () => {
    full.textContent = document.fullscreenElement ? 'Thoát toàn màn hình' : 'Toàn màn hình';
  });
  const read = key => {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      return Array.isArray(data) ? data.filter(Boolean) : [];
    } catch { return []; }
  };
  const page = () => Number(document.getElementById('pageNumber')?.value);
  const same = r => r.file === file && r.page === page();
  const update = () => {
    const current = page();
    const total = window.PDFViewerApplication?.pagesCount;
    position.textContent = current > 0 ? current + (total ? ' / ' + total : '') : '';
    if (!menu.open) return;
    mark.disabled = !(current > 0);
    const saved = read('physx-marks').filter(r => r.file === file && Number.isSafeInteger(r.page)
      && r.page > 0 && (!total || r.page <= total)).sort((a,b) => a.page - b.page);
    mark.textContent = saved.some(same) ? 'Bỏ dấu trang' : 'Đánh dấu trang';
    const key = current + ':' + saved.map(r => r.page).join(',');
    if (marks.dataset.key === key) return;
    marks.dataset.key = key;
    marks.replaceChildren();
    marks.hidden = !saved.length;
    for (const entry of saved) {
      const jump = document.createElement('button');
      jump.textContent = 'Trang ' + entry.page;
      if (entry.page === current) jump.setAttribute('aria-current', 'page');
      jump.onclick = () => {
        const viewer = window.PDFViewerApplication?.pdfViewer;
        if (viewer) viewer.currentPageNumber = entry.page;
        else location.hash = 'page=' + entry.page;
        menu.open = false;
        summary.focus();
        schedule();
      };
      marks.append(jump);
    }
  };
  function save(key, records) {
    try { localStorage.setItem(key, JSON.stringify(records)); return true; }
    catch { return false; }
  }
  mark.onclick = () => {
    const records = read('physx-marks');
    if (save('physx-marks', records.some(same) ? records.filter(r => !same(r)) :
      [{file,title,page:page()}, ...records])) update();
    else mark.textContent = 'Không lưu được';
  };
  menu.ontoggle = update;
  let timer;
  const remember = () => {
    if (page() > 0) save('physx-recent', [{ file,title,page:page() },
      ...read('physx-recent').filter(r => r.file !== file)].slice(0, 6));
    update();
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(remember, 450);
  };
  document.getElementById('viewerContainer').addEventListener('scroll', schedule, {passive:true});
  document.getElementById('pageNumber').addEventListener('change', schedule);
  addEventListener('pagehide', remember);
  document.addEventListener('visibilitychange', () => { if (document.hidden) remember(); });
  let listening = false;
  function listen() {
    if (listening || !window.PDFViewerApplication?.initializedPromise) return;
    listening = true;
    window.PDFViewerApplication?.initializedPromise?.then(() => {
      const bus = window.PDFViewerApplication.eventBus;
      bus.on('pagesinit', schedule);
      bus.on('pagechanging', schedule);
      schedule();
    });
  }
  document.addEventListener('webviewerloaded', listen);
  addEventListener('load', listen);
  listen();
})();
