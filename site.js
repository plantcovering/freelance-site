// 오프닝: 연두 물결이 차오르고(Anna) → 연도가 2024에서 2027까지 올라가고(Paul Fey)
// → 이름과 한 줄 → 물결이 위로 쓸려 올라가며 첫 화면이 보인다. 누르면 바로 건너뜀.
(function () {
  var intro = document.getElementById('intro');
  if (!intro || !intro.classList.contains('is-on')) return;
  var timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function finish() {
    timers.forEach(clearTimeout);
    intro.classList.add('is-out');
    document.documentElement.classList.remove('intro-lock');
    document.dispatchEvent(new Event('intro:done'));
    setTimeout(function () { intro.classList.remove('is-on'); }, 1000);
  }
  intro.addEventListener('click', finish);
  requestAnimationFrame(function () { requestAnimationFrame(function () { intro.classList.add('is-up'); }); });
  // 물결이 다 차오른 뒤(0.9초) 마지막 자리가 4→7로 1.8초 동안 굴러 올라간다
  later(function () { intro.classList.add('is-count'); }, 900);
  later(function () { intro.classList.add('is-name'); }, 900 + 1800 + 350);
  later(finish, 900 + 1800 + 350 + 1300);
})();

// 마우스 빛: 마우스를 따라다니는 작은 빛 동그라미. 검정 칸에서는 빛나고, 흰 칸에서는 검정 점
(function () {
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce) return;
  var light = document.createElement('div');
  light.className = 'mouse-light';
  light.setAttribute('aria-hidden', 'true');
  document.body.appendChild(light);
  var x = -999, y = -999, tx = -999, ty = -999, mx = 0, my = 0, pending = false;

  function bgIsLight(el) {
    // 마우스 아래 요소에서 위로 올라가며 처음 만나는 바탕색의 밝기를 본다
    while (el && el !== document.documentElement) {
      var c = getComputedStyle(el).backgroundColor;
      var m = c.match(/[\d.]+/g);
      if (m && (m.length < 4 || parseFloat(m[3]) > 0.5)) {
        return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255 > 0.5;
      }
      el = el.parentElement;
    }
    return true;
  }
  function check() {
    pending = false;
    var el = document.elementFromPoint(mx, my);
    // 첫 화면 드래그 칸에서는 DRAG 동그라미가 있으니 빛을 숨긴다
    light.classList.toggle('is-hidden', !!(el && el.closest('.hero')));
    light.classList.toggle('on-white', bgIsLight(el));
  }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    tx = mx; ty = my;
    if (x < -900) { x = tx; y = ty; }
    light.classList.add('is-on');
    if (!pending) { pending = true; requestAnimationFrame(check); }
  });
  window.addEventListener('scroll', function () { if (!pending) { pending = true; requestAnimationFrame(check); } }, { passive: true });
  document.addEventListener('pointerleave', function () { light.classList.remove('is-on'); });
  document.documentElement.addEventListener('mouseleave', function () { light.classList.remove('is-on'); });
  // 빛이 마우스를 살짝 늦게 따라오고, 빨리 움직이면 움직이는 방향으로 늘어난다
  (function follow() {
    var dx = (tx - x) * 0.25, dy = (ty - y) * 0.25;
    x += dx; y += dy;
    var speed = Math.min(Math.sqrt(dx * dx + dy * dy) / 40, 0.45);
    var angle = Math.atan2(dy, dx) * 180 / Math.PI;
    light.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + angle.toFixed(1) + 'deg) scale(' + (1 + speed).toFixed(3) + ',' + (1 - speed).toFixed(3) + ')';
    requestAnimationFrame(follow);
  })();
})();

// 폰 메뉴(햄버거) 열고 닫기
document.querySelectorAll('.gnb-toggle').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var gnb = btn.closest('.gnb');
    var open = gnb.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = open ? '✕' : '☰';
  });
});

// 작업 카드 뒤집기 — 마우스가 있으면 올리기만 해도, 폰에서는 카드를 눌러서
var canHover = window.matchMedia('(hover: hover)').matches;
document.querySelectorAll('.flip').forEach(function (card) {
  card.addEventListener('click', function (e) {
    if (canHover || e.target.closest('a')) return;
    card.classList.toggle('is-flipped');
  });
});

// 첫 화면: 드래그하면 카드 판이 끝없이 이어지며 움직인다
(function () {
  var hero = document.querySelector('.hero');
  var world = hero && hero.querySelector('.drag-world');
  if (!world) return;
  hero.setAttribute('data-drag', '');
  var cards = Array.prototype.slice.call(world.querySelectorAll('.drag-card'));
  var cursor = hero.querySelector('.drag-cursor');
  var offX = 0, offY = 0, velX = 0, velY = 0;
  var tileW = 0, tileH = 0;
  var dragging = false, moved = 0, lastX = 0, lastY = 0, pid = null;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function size() {
    // 판 한 장의 크기: 화면보다 커야 카드가 사라졌다 반대편에서 나타날 때 빈 곳이 안 보인다
    var small = hero.clientWidth < 720;
    tileW = Math.max(hero.clientWidth + (small ? 220 : 320), small ? 0 : 1400);
    tileH = Math.max(hero.clientHeight + (small ? 260 : 420), small ? 0 : 1000);
  }
  function wrap(v, m, pad) { return ((v + pad) % m + m) % m - pad; }
  function place() {
    cards.forEach(function (c) {
      var x = wrap(parseFloat(c.dataset.x) * tileW + offX, tileW, 300);
      var y = wrap(parseFloat(c.dataset.y) * tileH + offY, tileH, 420);
      c.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    });
  }
  function loop() {
    if (!dragging && (Math.abs(velX) > 0.1 || Math.abs(velY) > 0.1)) {
      offX += velX; offY += velY;
      velX *= 0.94; velY *= 0.94;
      place();
    }
    requestAnimationFrame(loop);
  }

  hero.addEventListener('pointerdown', function (e) {
    if (e.target.closest('.btn')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true; moved = 0; pid = e.pointerId;
    lastX = e.clientX; lastY = e.clientY; velX = velY = 0;
    hero.classList.add('is-dragging');
  });
  window.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect();
    if (cursor) cursor.style.left = (e.clientX - r.left) + 'px', cursor.style.top = (e.clientY - r.top) + 'px';
    if (!dragging || e.pointerId !== pid) return;
    var dx = e.clientX - lastX, dy = e.clientY - lastY;
    // 폰에서는 가로로만 (세로는 페이지 스크롤)
    if (e.pointerType !== 'mouse') dy = 0;
    lastX = e.clientX; lastY = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    offX += dx; offY += dy; velX = dx; velY = dy;
    place();
  });
  function end() {
    if (!dragging) return;
    dragging = false; pid = null;
    hero.classList.remove('is-dragging');
    if (reduce) velX = velY = 0;
  }
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  // 드래그한 뒤에는 카드 링크가 열리지 않게
  world.addEventListener('click', function (e) {
    if (moved > 6) { e.preventDefault(); moved = 0; }
  }, true);
  hero.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hero.classList.add('show-cursor'); });
  hero.addEventListener('pointerleave', function () { hero.classList.remove('show-cursor'); });
  hero.addEventListener('dragstart', function (e) { e.preventDefault(); });

  // 처음엔 카드가 가운데 한 군데에 모여 있다가 → 제자리로 퍼진다 (Anna Kurilets)
  function gather() {
    var cx = hero.clientWidth / 2, cy = hero.clientHeight / 2;
    cards.forEach(function (c, i) {
      var jx = (i % 3 - 1) * 24, jy = (Math.floor(i / 3) - 1) * 18; // 살짝 엇갈리게 겹침
      c.style.transition = 'none';
      c.style.opacity = '0';
      c.style.transform = 'translate3d(' + (cx - c.offsetWidth / 2 + jx) + 'px,' + (cy - c.offsetHeight / 2 + jy) + 'px,0) scale(.6)';
    });
  }
  function spread() {
    cards.forEach(function (c, i) {
      c.style.transition = 'transform 1.2s cubic-bezier(.2, .8, .2, 1) ' + (i * 0.05) + 's, opacity .5s ease ' + (i * 0.05) + 's';
      c.style.opacity = '1';
    });
    place();
    // 다 퍼진 뒤에는 드래그가 바로 따라오도록 움직임 효과를 끈다
    setTimeout(function () { cards.forEach(function (c) { c.style.transition = ''; }); }, 1200 + cards.length * 50 + 100);
  }

  size();
  if (reduce) { place(); }
  else {
    gather();
    var intro = document.getElementById('intro');
    if (intro && intro.classList.contains('is-on')) {
      // 물결이 올라가기 시작할 때 함께 퍼진다
      document.addEventListener('intro:done', function () { setTimeout(spread, 250); }, { once: true });
    } else {
      setTimeout(spread, 200);
    }
  }
  window.addEventListener('resize', function () { size(); place(); });
  requestAnimationFrame(loop);
})();

// REEL: 스크롤 진행도(0~1)에 따라
//   0.00~0.10  흰 바탕에 WORK 글자(속에 작업 사진이 바뀌며 비침) + 맡길 일 세 개
//   0.10~0.72  글자가 'O'를 중심으로 점점 커지며 그 속으로 들어감
//   0.60~0.78  작업 사진이 화면을 가득 채움
//   0.78~1.00  화면이 검정으로 바뀌고, 그대로 검정 바탕 작업 칸으로 이어짐
(function () {
  var reel = document.getElementById('reel');
  if (!reel) return;
  var word = reel.querySelector('.reel-word');
  var o = reel.querySelector('.reel-o');
  var imgs = ['assets/w01_dior_card.jpg', 'assets/w03_hsc_poster.jpg', 'assets/w02_greenpocket_card.jpg', 'assets/etc_galaxy.jpg', 'assets/etc_hanbok.jpg'];
  imgs.forEach(function (src) { var i = new Image(); i.src = src; });
  var k = 0;
  function setImg() { reel.style.setProperty('--reel-img', 'url("' + imgs[k] + '")'); }
  setImg();
  setInterval(function () { k = (k + 1) % imgs.length; setImg(); }, 900);

  function origin() {
    // 'O' 글자 가운데를 확대 중심으로
    var wr = word.getBoundingClientRect(), s = parseFloat(getComputedStyle(reel).getPropertyValue('--s')) || 1;
    var or = o.getBoundingClientRect();
    // 'O' 가운데는 비어 있으니(흰색) 왼쪽 굵은 획을 중심으로 → 확대하면 사진이 화면을 채움
    var ox = ((or.left + or.width * 0.12) - wr.left) / wr.width * 100;
    var oy = ((or.top + or.height * 0.55) - wr.top) / wr.height * 100;
    if (s === 1) word.style.transformOrigin = ox + '% ' + oy + '%';
  }
  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  var ticking = false;
  function update() {
    ticking = false;
    var r = reel.getBoundingClientRect();
    var p = clamp(-r.top / (r.height - window.innerHeight));
    var z = clamp((p - 0.10) / 0.62);           // 확대 구간 0~1
    var s = 1 + Math.pow(z, 3) * 90;            // 처음엔 천천히, 끝에서 빠르게
    reel.style.setProperty('--s', s.toFixed(3));
    reel.style.setProperty('--photo', clamp((p - 0.60) / 0.18).toFixed(3));
    reel.style.setProperty('--dark', clamp((p - 0.80) / 0.18).toFixed(3));
    reel.classList.toggle('is-zooming', p > 0.08);
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', function () { reel.style.setProperty('--s', 1); origin(); update(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(origin);
  origin(); update();
})();
// WORK: 작업 이미지 띠가 천천히 왼쪽으로 흘러가며 끝없이 반복된다 (henrysodyssey 히어로)
//   마우스로 끌거나 폰에서 손가락으로 넘기면 그만큼 움직이고, 놓으면 미끄러지다 다시 천천히 흐른다
//   움직임 줄이기 설정이면 저절로 흐르지 않고 끌기만 된다
(function () {
  var strip = document.querySelector('.strip');
  if (!strip) return;
  var track = strip.querySelector('.strip-track');
  var rail = strip.querySelector('.strip-rail');
  var items = Array.prototype.slice.call(rail.children);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SPEED = reduce ? 0 : 40;          // 저절로 흐르는 속도 (px/초)

  // 한 바퀴가 끊기지 않게 같은 작업들을 한 벌 더 붙인다 (읽기 프로그램 · 탭 이동에서는 숨김)
  items.forEach(function (it) {
    var c = it.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.setAttribute('tabindex', '-1');
    rail.appendChild(c);
  });
  Array.prototype.forEach.call(rail.querySelectorAll('img'), function (im) {
    im.draggable = false;
    im.loading = 'eager';
  });

  var setW = 1, x = 0, vel = 0, dragging = false, moved = false, startX = 0, startOff = 0, lastX = 0, lastT = 0, paused = false, visible = true;
  function measure() { setW = rail.children[items.length].offsetLeft - rail.children[0].offsetLeft || 1; }
  function wrap(v) { v = v % setW; return v > 0 ? v - setW : v; }

  var prev = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    if (!dragging && visible) {
      x -= (paused ? 0 : SPEED) * dt;
      x += vel * dt;
      vel *= Math.pow(0.04, dt);              // 놓은 뒤 미끄러지다 멈춤
      if (Math.abs(vel) < 2) vel = 0;
    }
    x = wrap(x);
    rail.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
    requestAnimationFrame(frame);
  }

  track.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true; moved = false; vel = 0;
    startX = lastX = e.clientX; startOff = x; lastT = performance.now();
  });
  window.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 6) { moved = true; track.classList.add('is-dragging'); }
    if (!moved) return;
    var now = performance.now();
    vel = (e.clientX - lastX) / Math.max(0.016, (now - lastT) / 1000);
    lastX = e.clientX; lastT = now;
    x = startOff + dx;
  });
  function release() {
    if (!dragging) return;
    dragging = false; track.classList.remove('is-dragging');
    vel = Math.max(-2500, Math.min(2500, vel));
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  // 끌었을 때는 링크가 열리지 않게
  track.addEventListener('click', function (e) { if (moved) { e.preventDefault(); moved = false; } }, true);
  // 마우스를 올리거나 탭으로 고르면 잠깐 멈춤
  track.addEventListener('mouseenter', function () { paused = true; });
  track.addEventListener('mouseleave', function () { paused = false; });
  track.addEventListener('focusin', function (e) {
    paused = true;
    var it = e.target.closest('.strip-item');
    if (it) { x = wrap(-(it.offsetLeft - track.clientWidth / 2 + it.offsetWidth / 2)); vel = 0; }
  });
  track.addEventListener('focusout', function () { paused = false; });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(strip);
  }

  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  Array.prototype.forEach.call(rail.querySelectorAll('img'), function (im) { if (!im.complete) im.addEventListener('load', measure); });
  measure();
  // 첫 이미지가 제목과 같은 왼쪽 줄에서 출발
  x = wrap(strip.querySelector('.strip-title').getBoundingClientRect().left);
  requestAnimationFrame(frame);
})();
// CONTACT 양식: 보내기를 누르면 적은 내용으로 메일 창을 연다 (서버 없이)
(function () {
  var form = document.getElementById('contact-form');
  if (!form) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(form);
    var subject = '[작업 문의] ' + (d.get('name') || '이름') + ' · ' + (d.get('job') || '맡기고 싶은 일');
    var body = '이름 · 회사: ' + (d.get('name') || '') +
      '\n제품 이름: ' + (d.get('product') || '') +
      '\n출시일: ' + (d.get('date') || '') +
      '\n맡기고 싶은 일: ' + (d.get('job') || '') +
      '\n\n' + (d.get('msg') || '');
    window.location.href = 'mailto:' + (form.dataset.email || '') +
      '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });
})();
