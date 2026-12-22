// 基本導覽和下載連結不依賴 JavaScript。
// 獨立檔案模式按下個別 PDF 時才載入該份 PDF，網站模式使用瀏覽器原生下載。
if (location.protocol === 'file:') {
  document.querySelectorAll('.save[data-local]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.hasAttribute('aria-busy')) return;
      link.setAttribute('aria-busy','true');
      const source = document.createElement('script');
      source.src = link.dataset.local;
      source.toFile = base64 => {
        const bytes = typeof Uint8Array.fromBase64 === 'function'
          ? Uint8Array.fromBase64(base64) : Uint8Array.from(atob(base64), c => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
        const save = document.createElement('a');
        save.href = url;
        save.download = link.download;
        save.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      };
      source.onload = () => {
        link.removeAttribute('aria-busy');
        source.remove();
      };
      source.onerror = () => {
        source.onload();
        location.assign(link.href);
      };
      document.head.append(source);
    });
  });
}
const film = document.querySelector('#film');
if (film && typeof film.showModal === 'function') {
  const trigger = document.querySelector('.clip');
  const video = film.querySelector('video');
  trigger.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    film.showModal();
    if (!video.src) video.src = trigger.href;
    video.play().catch(() => {}); // 由原生控制列接手
  });
  const stopFilm = () => {
    video.pause();
    video.currentTime = 0;
  };
  film.addEventListener('cancel',stopFilm);
  film.querySelector('form').addEventListener('submit',stopFilm);
  film.addEventListener('close', () => {
    if (film.open) return;
    stopFilm();
    trigger.focus({preventScroll:true});
  });
  film.addEventListener('click', e => {
    if (e.target === film) {
      stopFilm();
      film.close();
    }
  });
}
const nav = document.querySelector('.jump');
if (nav) {
  const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  let scheduled = false;
  function update() {
    scheduled = false;
    const line = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 12;
    let current = 0;
    sections.forEach((section, index) => {
      if (section && section.getBoundingClientRect().top <= line) current = index;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 3) {
      const anchor = links.findIndex(link => link.hash === location.hash);
      current = anchor >= 0 && sections[anchor].getBoundingClientRect().top >= 0 ? anchor : links.length - 1;
    }
    links.forEach((link, i) => {
      if (current === i) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  }
  function schedule() {
    if (!scheduled) requestAnimationFrame(update);
    scheduled = true;
  }
  for (let event of ['scroll','resize','hashchange','load']) addEventListener(event,schedule,{passive:true});
  update();
}
const search = document.querySelector('#lookup');
if (search) {
  const results = document.querySelector('#count');
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s/g,'');
  // 學期和冊次按頁面實際編號比對，未收錄某冊時仍能查其他冊。
  const terms = Array.from(document.querySelectorAll('.video-term'));
  const blocks = Array.from(document.querySelectorAll('.directory'), block => ({
    block, back:block.querySelector('.unit-top'), title:normalize(block.querySelector('h2').textContent),
    semester:block.closest('.video-term').querySelector('.term-head strong').textContent,
    book:block.closest('.video-term').id,
    items:Array.from(block.querySelectorAll('li'), row => ({
      row, name:normalize(row.firstElementChild.textContent), alias:normalize(row.dataset.alias || ''),
      planned:row.classList.contains('planned')
    }))
  }));
  function filter() {
    let matches = 0, writing = 0;
    const q = normalize(search.value);
    // 例如「高一下 變異數」或「第二册 方差」。四碼集號不當成冊次。
    const term = q.match(/^(高[一二][上下]?)(?:[學学]期)?/);
    const volume = q.match(/^第?0?([一二三四1-4])[冊册]/);
    const bookNo = volume && (Number(volume[1]) || '〇一二三四'.indexOf(volume[1]));
    const keyword = q.slice((term || volume || [''])[0].length);
    for (const {block,back,title,items,semester,book} of blocks) {
      const skip = (term && !semester.startsWith(term[1])) || (volume && book !== 'book'+bookNo);
      const all = title.includes(keyword);
      const before = matches;
      for (const {row,name,alias,planned} of items) {
        const hide = Boolean(skip) || (!all && !name.includes(keyword) && !alias.includes(keyword));
        if (row.hidden !== hide) row.hidden = hide;
        if (!hide) {
          matches++;
          if (planned) writing++;
        }
      }
      block.hidden = matches === before;
      // 首個可見的單元緊接在搜尋欄之後。
      if (back) back.hidden = before === 0;
    }
    terms.forEach(term => {
      term.hidden = !term.querySelector('.directory:not([hidden])');
    });
    const status = writing ? (writing === matches ? '（編寫中）' : '，其中 ' + writing + ' 個編寫中') : '';
    results.textContent = !q ? '' : matches ? '找到 ' + matches + ' 個觀念' + status + '。'
      : '找不到這個觀念，請換個關鍵字再試一次。';
  }
  search.closest('.search').hidden = false;
  document.querySelector('#search-tip').hidden = false;
  search.addEventListener('input',filter);
  document.querySelectorAll('.movie-nav a[href^="#"]').forEach(link => link.addEventListener('click',() => {
    search.value = '';
    filter();
  }));
  filter();
}
