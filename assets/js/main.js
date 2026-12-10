/* Etkileşim: ilerleme, sabit başlık, giriş animasyonu, hizmet arama,
   referans isimlerinin sırayla yanması, iletişim formu. */

const head = document.getElementById('head');
const progress = document.getElementById('progress');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- mobil menü ---- */
const burger = document.getElementById('burger');
const menu = document.getElementById('nav');

if (burger && menu) {
  const setOpen = (open) => {
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
    menu.classList.toggle('is-open', open);
  };

  burger.addEventListener('click', () => {
    setOpen(burger.getAttribute('aria-expanded') !== 'true');
  });

  menu.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      burger.focus();
    }
  });

  /* menü dışına dokununca kapan */
  document.addEventListener('pointerdown', (e) => {
    if (burger.getAttribute('aria-expanded') !== 'true') return;
    if (menu.contains(e.target) || burger.contains(e.target)) return;
    setOpen(false);
  });

  /* masaüstüne geçince kapan */
  matchMedia('(min-width: 901px)').addEventListener('change', (e) => {
    if (e.matches) setOpen(false);
  });
}

/* ---- tema: açık / koyu, hatırlanır ---- */
const themeBtn = document.getElementById('themeBtn');
const root = document.documentElement;
const metaTheme = document.querySelector('meta[name="theme-color"]');

function applyTheme(mode, persist) {
  const dark = mode === 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    themeBtn.setAttribute('aria-label', dark ? 'Açık temaya geç' : 'Koyu temaya geç');
  }
  if (metaTheme) metaTheme.content = dark ? '#0e1210' : '#f6f5f2';
  if (persist) { try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {} }
}

applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light', false);

if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
  });
}
/* sistem tercihi değişirse, kullanıcı seçim yapmadıysa uy */
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  let stored = null;
  try { stored = localStorage.getItem('theme'); } catch (err) {}
  if (!stored) applyTheme(e.matches ? 'dark' : 'light', false);
});

/* ---- ilerleme + başlık zemini ---- */
let raf = 0;
function onScroll() {
  const y = scrollY;
  const docH = Math.max(document.documentElement.scrollHeight, innerHeight);
  if (progress) progress.style.width = ((y / Math.max(1, docH - innerHeight)) * 100).toFixed(2) + '%';
  if (head) head.classList.toggle('is-solid', y > 24);
  raf = 0;
}
addEventListener('scroll', () => {
  // başlık zemini anında güncellensin (rAF kısıtlı ortamlarda gecikmesin)
  if (head) head.classList.toggle('is-solid', scrollY > 24);
  if (!raf) raf = requestAnimationFrame(onScroll);
}, { passive: true });
addEventListener('resize', onScroll, { passive: true });
onScroll();

/* ---- kademeli giriş ---- */
if (!reduced) {
  const groups = [
    ['.hero__title', '.hero__lead', '.hero__acts', '.hero__facts'],
    ['#buro .h2', '.buro__lead', '.principle'],
    ['#hizmetler .h2', '.hiz__intro', '.search', '.areas'],
    ['#referans .ref__h', '.ref__names'],
    ['#hakkimizda .h2', '.about__lede p', '.office'],
    ['#sss .h2', '.faq__row'],
    ['#iletisim .h2', '.contact__lead', '.form'],
  ];
  groups.forEach((g) => g.forEach((sel) => {
    document.querySelectorAll(sel).forEach((el, i) => {
      el.classList.add('rv');
      el.style.transitionDelay = (Math.min(i, 6) * 70) + 'ms';
    });
  }));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
  document.querySelectorAll('.rv').forEach((el) => io.observe(el));

  /* güvenlik ağı: hızlı atlama, hash, geri yükleme veya
     IntersectionObserver'ın kaçırdığı her durumda içerik görünür kalsın */
  function revealStale() {
    document.querySelectorAll('.rv:not(.in)').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.92 && r.bottom > 0) el.classList.add('in');
    });
  }
  addEventListener('load', revealStale);
  document.addEventListener('visibilitychange', revealStale);
  setInterval(revealStale, 250);
}

/* ---- referanslar: hover/focus ile işaret görseli ---- */
const reflist = document.getElementById('reflist');
const refplate = document.getElementById('refplate');
if (reflist && refplate) {
  const names = [...reflist.querySelectorAll('.ref__name')];
  const plates = [...refplate.querySelectorAll('img')];
  let active = -1;

  function activate(i) {
    if (i === active) return;
    active = i;
    names.forEach((n, k) => {
      n.classList.toggle('is-on', k === i);
      n.setAttribute('aria-pressed', k === i ? 'true' : 'false');
    });
    /* yalnızca aktif levha görünür: görünürlük CSS'te (.is-on) yönetilir */
    plates.forEach((p, k) => p.classList.toggle('is-on', k === i));
  }

  names.forEach((btn, i) => {
    btn.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    btn.addEventListener('pointerenter', () => activate(i));
    btn.addEventListener('focus', () => activate(i));
    btn.addEventListener('click', () => activate(i));
  });
  names[0]?.classList.add('is-on');
  activate(0);
}

/* ---- hizmet arama ---- */
const q = document.getElementById('q');
const areas = document.getElementById('areas');
const qcount = document.getElementById('qcount');
const qempty = document.getElementById('qempty');

function fold(s) {
  return s.toLocaleLowerCase('tr-TR')
    .replaceAll('ı', 'i').replaceAll('İ', 'i')
    .replaceAll('ş', 's').replaceAll('ğ', 'g')
    .replaceAll('ü', 'u').replaceAll('ö', 'o').replaceAll('ç', 'c');
}

if (q && areas) {
  const items = [...areas.querySelectorAll('li')];
  const total = items.length;
  q.addEventListener('input', () => {
    const term = fold(q.value.trim());
    let shown = 0;
    items.forEach((li) => {
      const hit = !term || fold(li.textContent).includes(term);
      li.hidden = !hit;
      if (hit) shown++;
    });
    if (qcount) qcount.textContent = term ? `${shown} alan gösteriliyor` : `${total} alan gösteriliyor`;
    if (qempty) qempty.hidden = shown !== 0;
  });
}

/* ---- iletişim formu: doğrula, mailto hazırla ---- */
const form = document.getElementById('form');
const status = document.getElementById('fstatus');

if (form) {
  const showError = (field, on) => field.closest('.field')?.classList.toggle('is-bad', on);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = form.elements.namedItem('name');
    const phone = form.elements.namedItem('phone');
    const subject = form.elements.namedItem('subject');
    const message = form.elements.namedItem('message');
    let ok = true;

    const check = (el, test) => {
      const good = test(el.value.trim());
      showError(el, !good);
      if (!good) ok = false;
    };
    check(name, (v) => v.length >= 3);
    check(phone, (v) => v.replace(/\D/g, '').length >= 10);
    check(subject, (v) => v.length > 0);
    check(message, (v) => v.length >= 10);

    if (!ok) {
      if (status) { status.textContent = 'Lütfen işaretli alanları tamamlayın.'; status.className = 'form__status err'; }
      form.querySelector('.is-bad input, .is-bad select, .is-bad textarea')?.focus();
      return;
    }

    const body = [
      `Ad Soyad: ${name.value.trim()}`,
      `Telefon: ${phone.value.trim()}`,
      `Konu: ${subject.value}`,
      '',
      message.value.trim(),
    ].join('\n');

    const href = 'mailto:info@asaroglucan.av.tr'
      + `?subject=${encodeURIComponent('Randevu talebi · ' + subject.value)}`
      + `&body=${encodeURIComponent(body)}`;

    if (status) {
      status.className = 'form__status';
      status.textContent = 'E-posta uygulamanız hazır bir mesajla açılıyor. Açılmazsa info@asaroglucan.av.tr adresine yazın.';
    }
    location.href = href;
  });

  form.querySelectorAll('input,select,textarea').forEach((el) => {
    el.addEventListener('input', () => showError(el, false));
    el.addEventListener('change', () => showError(el, false));
  });
}
