/* ============ RISTO TEMPLATE JS ============ */
document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);

  /* Hide broken images (khali jagah) until you add your own */
  document.querySelectorAll('img').forEach(img => {
    img.addEventListener('error', () => (img.style.visibility = 'hidden'));
  });

  /* Sticky header shrink + back to top */
  const header = $('header');
  const toTop = $('toTop');
  const hero = $('scroll-section');
  const updateHeaderVisibility = () => {
    const heroBounds = hero?.getBoundingClientRect();
    const heroActive = window.scrollY > 0 &&
      heroBounds &&
      heroBounds.top <= (header?.offsetHeight ?? 0) &&
      heroBounds.bottom > 0;
    header?.classList.toggle('hero-scrolling', Boolean(heroActive));
  };
  window.addEventListener('scroll', () => {
    header?.classList.toggle('scrolled', window.scrollY > 40);
    updateHeaderVisibility();
    toTop?.classList.toggle('show', window.scrollY > 600);
  });
  updateHeaderVisibility();
  toTop?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* Side menu (null-safe: missing elements no longer stop the script) */
  const menu = $('sideMenu');
  const overlay = $('overlay');
  const toggleMenu = open => {
    menu?.classList.toggle('open', open);
    overlay?.classList.toggle('show', open);
  };
  $('menuBtn')?.addEventListener('click', () => toggleMenu(true));
  $('closeMenu')?.addEventListener('click', () => toggleMenu(false));
  overlay?.addEventListener('click', () => toggleMenu(false));
  menu?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => toggleMenu(false)));

  /* Sliders (hero + couple) */
  const dotsHolders = document.querySelectorAll('[data-dots-for]');
  document.querySelectorAll('[data-slider]').forEach((slider, idx) => {
    const slides = slider.querySelectorAll('.slide');
    if (!slides.length) return;
    const holder = [...dotsHolders].find(d => d.dataset.dotsFor == idx);
    let current = 0, timer;

    slides.forEach((_, i) => {
      const dot = document.createElement('span');
      dot.onclick = () => { go(i); restart(); };
      holder && holder.appendChild(dot);
    });
    const dots = holder ? holder.querySelectorAll('span') : [];

    function go(n) {
      slides[current].classList.remove('active');
      dots[current] && dots[current].classList.remove('active');
      current = (n + slides.length) % slides.length;
      slides[current].classList.add('active');
      dots[current] && dots[current].classList.add('active');
    }
    function restart() {
      clearInterval(timer);
      timer = setInterval(() => go(current + 1), +slider.dataset.autoplay || 5000);
    }
    go(0); restart();

    /* swipe support */
    let sx = 0;
    slider.addEventListener('touchstart', e => (sx = e.touches[0].clientX), { passive: true });
    slider.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) { go(current + (dx < 0 ? 1 : -1)); restart(); }
    });
  });

  /* Countdown – change this date to your offer end date */
  const END = new Date('2026-12-31T23:59:59').getTime();
  const els = { d: $('tD'), h: $('tH'), m: $('tM'), s: $('tS') };
  const pad = n => String(n).padStart(2, '0');
  function setVal(el, v) {
    if (el && el.textContent !== v) {
      el.textContent = v;
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
    }
  }
  function tick() {
    let diff = Math.max(0, END - Date.now());
    const d = Math.floor(diff / 864e5); diff %= 864e5;
    const h = Math.floor(diff / 36e5);  diff %= 36e5;
    const m = Math.floor(diff / 6e4);
    const s = Math.floor((diff % 6e4) / 1000);
    setVal(els.d, pad(d)); setVal(els.h, pad(h)); setVal(els.m, pad(m)); setVal(els.s, pad(s));
  }
  tick(); setInterval(tick, 1000);

  /* ============ GSAP ANIMATIONS ============ */
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    const has = sel => document.querySelector(sel);

    /* split heading into words → letters (words never break mid-word) */
    const splitChars = el => {
      const words = el.textContent.trim().split(' '); el.textContent = '';
      const chars = [];
      words.forEach((w, i) => {
        const word = document.createElement('span');
        word.style.cssText = 'display:inline-block;white-space:nowrap';
        [...w].forEach(c => {
          const s = document.createElement('span');
          s.style.display = 'inline-block'; s.textContent = c;
          word.appendChild(s); chars.push(s);
        });
        el.appendChild(word);
        if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      });
      return chars;
    };

    /* scroll progress bar */
    has('#progress') && gsap.to('#progress', { scaleX: 1, ease: 'none',
      scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

    /* page intro */
    const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
    has('.header .logo') && intro.from('.header .logo', { opacity: 0, filter: 'blur(10px)', duration: 1.2, clearProps: 'filter,opacity' });
    intro.from('.header .icon-btn', { opacity: 0, stagger: 0.1, duration: 0.6, clearProps: 'opacity' }, '-=0.8');
    intro.from('.brand', { y: 60, opacity: 0, stagger: 0.12, duration: 0.8, clearProps: 'transform,opacity' }, '-=0.5');
    has('.nav-links a') && gsap.from('.nav-links a', { opacity: 0, y: -15, stagger: 0.08, duration: 0.6, delay: 0.5, clearProps: 'all' });

    /* offer header + timer circles */
    const offerST = { trigger: '.offer-head', start: 'top 88%' };
    gsap.from('.offer-title', { x: -50, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: offerST });
    gsap.from('.timer-text', { x: 40, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: offerST });
    gsap.from('.t-box', { scale: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(2.2)', clearProps: 'transform', scrollTrigger: offerST });

    /* product cards – staggered per grid */
    gsap.utils.toArray('.grid').forEach(grid => {
      const cards = grid.querySelectorAll('.card');
      gsap.from(cards, {
        y: 90, opacity: 0, scale: 0.92, rotate: 1.5,
        duration: 1, stagger: 0.16, ease: 'power3.out',
        clearProps: 'transform,opacity',
        onComplete: () => cards.forEach(c => c.classList.add('ready')),
        scrollTrigger: { trigger: grid, start: 'top 85%' }
      });
    });

    /* For Him / For Her */
    gsap.utils.toArray('.gender').forEach((g, i) => {
      const st = { trigger: '.gender-grid', start: 'top 85%' };
      gsap.from(g, { clipPath: i ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)',
        duration: 1.2, ease: 'power4.inOut', clearProps: 'clipPath', scrollTrigger: st });
      gsap.from(g.querySelector('.gender-text'), { opacity: 0, duration: 0.9, delay: 0.7,
        ease: 'power3.out', clearProps: 'opacity', scrollTrigger: st });
    });

    /* section headings: letters + subtitle + line */
    gsap.utils.toArray('.sec-head').forEach(h => {
      const chars = splitChars(h.querySelector('h2'));
      gsap.timeline({ scrollTrigger: { trigger: h, start: 'top 85%' } })
        .from(chars, { y: 45, opacity: 0, rotateX: -80, stagger: 0.03, duration: 0.7, ease: 'back.out(1.6)' })
        .from(h.querySelector('p'), { y: 20, opacity: 0, duration: 0.6 }, '-=0.3')
        .from(h.querySelector('.line'), { scaleX: 0, duration: 0.8, ease: 'power2.out' }, '-=0.2');
    });

    /* couple collection */
    gsap.timeline({ scrollTrigger: { trigger: '.couple', start: 'top 75%' } })
      .from('.couple-img', { clipPath: 'inset(0 100% 0 0)', duration: 1.3, ease: 'power4.inOut', clearProps: 'clipPath' })
      .from('.couple-text > *', { y: 40, opacity: 0, stagger: 0.15, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity' }, '-=0.6');

    /* features */
    const featST = { trigger: '.features', start: 'top 90%' };
    gsap.from('.feature', { y: 50, opacity: 0, stagger: 0.15, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: featST });
    gsap.from('.feature i', { scale: 0, rotate: -180, stagger: 0.15, duration: 0.9, ease: 'back.out(2)', clearProps: 'transform', scrollTrigger: featST });

    /* footer */
    gsap.from('.footer-grid > *', { y: 50, opacity: 0, stagger: 0.15, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity',
      scrollTrigger: { trigger: '.footer', start: 'top 85%' } });
    gsap.from('.copy', { opacity: 0, duration: 1, scrollTrigger: { trigger: '.copy', start: 'top 100%' } });

    /* images load hone ke baad positions dobara naapo */
    window.addEventListener('load', () => ScrollTrigger.refresh());

  } else {
    /* GSAP not loaded – just enable hover transitions */
    document.querySelectorAll('.card').forEach(c => c.classList.add('ready'));
  }

  /* Add to cart (demo counter) */
  const cartCount = $('cartCount');
  let count = 0;
  document.querySelectorAll('.add-btn:not([disabled])').forEach(btn => {
    btn.addEventListener('click', () => {
      if (cartCount) {
        cartCount.textContent = ++count;
        cartCount.classList.remove('bump'); void cartCount.offsetWidth; cartCount.classList.add('bump');
      }
      const old = btn.textContent; btn.textContent = 'Added ✓';
      setTimeout(() => (btn.textContent = old), 1200);
    });
  });

  /* Newsletter */
  $('nlForm')?.addEventListener('submit', e => {
    e.preventDefault(); e.target.reset(); alert('Thanks for subscribing!');
  });
});