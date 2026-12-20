// Keep the stock viewer and its native zoom, history and download controls.
(() => {
  const file = new URLSearchParams(location.search).get('file');
  if (!file || !/^\/physics\/[^?#]+\.pdf$/i.test(file)) return;
  let title = file.split('/').pop();
  try { title = decodeURIComponent(title).replace(/\.pdf$/i, ''); } catch {}
  const menu = document.createElement('details');
  menu.id = 'studyMenu';
  menu.innerHTML = '<summary>PhysX</summary><a href="/library">Về thư viện</a><button type="button">Đánh dấu trang</button><a download>Tải PDF</a><button type="button">Toàn màn hình</button>';
  document.body.append(menu);
  const [back, download] = menu.querySelectorAll('a');
  const [mark, focus] = menu.querySelectorAll('button');
  download.href = file;
  if (document.referrer) {
    const source = new URL(document.referrer);
    if (source.origin === location.origin && /^\/library(?:\/|$)/.test(source.pathname)) {
      back.href = source.href;
      back.onclick = e => {
        if (history.length > 1 && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          history.back();
        }
      };
    }
  }
  focus.hidden = !document.fullscreenEnabled;
  focus.onclick = async () => {
    menu.open = false;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  const read = key => {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      return Array.isArray(data) ? data.filter(Boolean) : [];
    } catch { return []; }
  };
  const page = () => Number(document.getElementById('pageNumber')?.value);
  const same = r => r.file === file && r.page === page();
  const update = () => {
    mark.disabled = !(page() > 0);
    mark.textContent = read('physx-marks').some(same) ? 'Bỏ dấu trang' : 'Đánh dấu trang';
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
    if (menu.open) update();
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(remember, 450);
  };
  document.getElementById('viewerContainer').addEventListener('scroll', schedule, {passive:true});
  document.getElementById('pageNumber').addEventListener('change', schedule);
  addEventListener('pagehide', remember);
  document.addEventListener('visibilitychange', () => { if (document.hidden) remember(); });
  document.addEventListener('webviewerloaded', () => {
    window.PDFViewerApplication?.initializedPromise?.then(() => {
      const bus = window.PDFViewerApplication.eventBus;
      bus.on('pagesinit', schedule);
      bus.on('pagechanging', schedule);
    });
  });
})();
