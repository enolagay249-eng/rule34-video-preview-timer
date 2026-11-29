// Runs in page context: content-script-created <video> loads are attributed to the extension
// (Sec-Fetch-Site: cross-site) and the CDN 403s them; page-created ones are the site's own requests.
function main() {
  // Reads duration via <video preload="metadata">: browser fetches only the header bytes (Range requests).
  const CONCURRENCY = 2;
  const queue = [];
  let active = 0;

  const fmt = s => {
    s = Math.round(s);
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
  };

  function cacheGet(id) { try { return localStorage.getItem('vt_' + id); } catch { return null; } }
  function cacheSet(id, v) { try { localStorage.setItem('vt_' + id, v); } catch {} }

  function probe(src) {
    return new Promise((resolve, reject) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.muted = true;
      const done = ok => { const d = v.duration; v.removeAttribute('src'); v.load(); ok ? resolve(d) : reject(); };
      v.onloadedmetadata = () => done(isFinite(v.duration));
      v.onerror = () => done(false);
      v.src = src;
    });
  }

  // Don't wrap the img: site CSS sizes it relative to its parent (wrapping blew up vertical thumbs).
  // Anchor the label to the img's bottom-right corner, measured inside the (larger) parent.
  function label(img, text) {
    const p = img.parentElement;
    if (getComputedStyle(p).position === 'static') p.style.position = 'relative';
    const s = document.createElement('span');
    s.textContent = text;
    s.style.cssText = 'position:absolute;transform:translate(-100%,-100%);background:rgba(0,0,0,.75);color:#fff;font:bold 11px/1.2 sans-serif;padding:1px 4px;border-radius:3px;pointer-events:none;white-space:nowrap';
    p.appendChild(s);
    const place = () => {
      const r = img.getBoundingClientRect(), q = p.getBoundingClientRect();
      s.style.left = (r.right - q.left - p.clientLeft - 2) + 'px';
      s.style.top = (r.bottom - q.top - p.clientTop - 2) + 'px';
    };
    img.complete ? place() : img.addEventListener('load', place, { once: true });
  }

  async function handle({ img, id }) {
    // thumbnails/DIR/thumbnail_HASH.jpg -> ws-cdn-video.rule34.xxx//images/DIR/HASH.mp4
    // (page HTML says aws-mp4, but the player actually loads from ws-cdn-video; aws-mp4 403s)
    const m = img.src.match(/thumbnails\/(\d+)\/thumbnail_([0-9a-f]+)\./);
    if (!m) return;
    let d;
    try { d = await probe(`https://ws-cdn-video.rule34.xxx//images/${m[1]}/${m[2]}.mp4?${id}`); } catch { return; }
    const t = fmt(d);
    cacheSet(id, t);
    label(img, t);
  }

  function pump() {
    while (active < CONCURRENCY && queue.length) {
      active++;
      handle(queue.shift()).finally(() => { active--; pump(); });
    }
  }

  // Probe only thumbnails that scroll into view.
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      queue.push(e.target._vt);
    }
    pump();
  }, { rootMargin: '200px' });

  const isVideo = img => (img.alt + ' ' + img.title).split(/\s+/).includes('video');

  for (const img of document.querySelectorAll('img.preview')) {
    if (!isVideo(img)) continue;
    const a = img.closest('a');
    const id = a && a.id.replace(/^p/, '');
    if (!id) continue;
    const cached = cacheGet(id);
    if (cached) { label(img, cached); continue; }
    img._vt = { img, id };
    io.observe(img);
  }
}

const s = document.createElement('script');
s.textContent = '(' + main + ')()';
document.documentElement.appendChild(s);
s.remove();
