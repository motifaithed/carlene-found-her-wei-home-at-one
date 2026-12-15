// A tiny view layer: fills the data-bind, data-text and data-if spots in index.html
class View {
  constructor(props) { this.props = props; }
  mount(root) {
    this.root = root;
    const all = (q) => [root, ...root.querySelectorAll('*')].filter((e) => e.hasAttribute(q));
    this.binds = all('data-bind').map((e) => [e, JSON.parse(e.dataset.bind)]);
    this.texts = all('data-text'); this.ifs = all('data-if');
    all('data-on').forEach((e) => { const [type, name] = e.dataset.on.split(':'); e.addEventListener(type, (ev) => this.vals[name](ev)); });
    this.update(); this.componentDidMount();
  }
  setState(next) { Object.assign(this.state, next); this.update(); }
  update() {
    if (!this.root) return;
    const v = this.vals = this.renderVals();
    this.binds.forEach(([e, list]) => list.forEach(([name, text]) => {
      const out = text.replace(/\{\{(\w+)\}\}/g, (_, k) => v[k]);
      if (e.getAttribute(name) !== out) e.setAttribute(name, out);
    }));
    this.texts.forEach((e) => { const out = String(v[e.dataset.text]); if (e.textContent !== out) e.textContent = out; });
    this.ifs.forEach((e) => { e.hidden = !v[e.dataset.if]; });
  }
}

class Invitation extends View {
  constructor(props) {
    super(props);
    this.state = { open: 'no', vh: 0, now: Date.now(), d1: 'no', d2: 'no', torn: 'no', sound: false, heard: false };
    this.rootRef = (el) => { this.root = el; };
    this.bits = []; this.prog = 0; this.heroT0 = 0; this.fx = 'petal';
  }
  componentDidMount() {
    this.relayout = () => this.layout();
    window.addEventListener('resize', this.relayout);
    this.onHide = () => { if (this.song) { document.hidden ? this.song.pause() : this.state.sound && this.song.play().catch(() => this.setState({ sound: false })); } else if (this.ac) { document.hidden ? this.ac.suspend() : this.state.sound && this.ac.resume(); } };
    document.addEventListener('visibilitychange', this.onHide);
    this.tick = setInterval(() => this.setState({ now: Date.now() }), 20000);
    this.layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(this.relayout);
    if (window.ResizeObserver && this.root) { this.ro = new ResizeObserver(this.relayout); this.ro.observe(this.root); }
    const step = (t) => { this.frame(t); this.raf = requestAnimationFrame(step); };
    this.raf = requestAnimationFrame(step);
  }
  componentWillUnmount() {
    cancelAnimationFrame(this.raf); clearInterval(this.tick); clearInterval(this.bars);
    window.removeEventListener('resize', this.relayout);
    document.removeEventListener('visibilitychange', this.onHide);
    if (this.ro) this.ro.disconnect();
    if (this.song) this.song.pause();
    if (this.ac) this.ac.close();
    document.documentElement.style.overflow = '';
  }
  layout() {
    const root = this.root; if (!root) return;
    const H = window.innerHeight, W = root.offsetWidth;
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.screen = H < 1800;
    this.live = this.screen && !this.calm;
    root.dataset.live = this.live ? 'yes' : 'no';
    document.documentElement.style.overflow = this.live && this.state.open === 'no' ? 'hidden' : '';
    if (this.lastW !== W || this.lastScreen !== this.screen) {
      this.lastW = W; this.lastScreen = this.screen;
      this.setState({ vh: this.screen ? H : 0 });
    }
    const track = root.querySelector('[data-track]'), TH = track.offsetHeight;
    const legs = [...track.querySelectorAll('[data-leg]')];
    const mx = W < 760 ? 26 : Math.max(40, (W - 900) / 2 - 60);
    let x = W / 2, y = 0, d = `M${x} 0`;
    const to = (nx, ny) => { const k = (ny - y) * 0.55; d += ` C${x} ${y + k} ${nx} ${ny - k} ${nx} ${ny}`; x = nx; y = ny; };
    const stops = root.querySelectorAll('#routeInk stop');
    legs.forEach((s, i) => {
      const side = i % 2 ? mx : W - mx, a = s.offsetTop, b = a + s.offsetHeight;
      to(side, a + 8); to(side, b - 8);
      [a, b].forEach((v, j) => { const st = stops[i * 2 + j]; if (st) { st.setAttribute('offset', v / TH); st.setAttribute('stop-color', s.dataset.leg); } });
    });
    to(W / 2, TH);
    root.querySelector('#routeInk').setAttribute('y2', TH);
    root.querySelectorAll('[data-route-path]').forEach((p) => p.setAttribute('d', d));
    this.path = root.querySelector('[data-route-path]');
    this.len = this.path.getTotalLength(); this.legs = legs; this.track = track; this.TH = TH;
    this.stopsEl = [...root.querySelectorAll('[data-stop]')];
    this.heroPath = root.querySelector('[data-hero-path]'); this.heroLen = this.heroPath.getTotalLength();
    const c = root.querySelector('[data-sky]'), r = Math.min(window.devicePixelRatio || 1, 2);
    if (this.live) { if (c.width !== Math.round(innerWidth * r) || c.height !== Math.round(H * r)) { c.width = Math.round(innerWidth * r); c.height = Math.round(H * r); } } else { c.width = c.height = 1; }
    this.cv = c; this.ctx = c.getContext('2d'); this.r = r;
    this.placed = false;
  }
  put(plane, path, len, p) {
    const s = len * p, a = path.getPointAtLength(Math.max(0, s - 2)), b = path.getPointAtLength(Math.min(len, s + 2));
    plane.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90})`);
    return b;
  }
  frame(t) {
    if (!this.root || !this.path) return;
    const root = this.root, hp = root.querySelector('[data-hero-plane]'), ink = root.querySelector('[data-hero-ink]'), pl = root.querySelector('[data-plane]');
    const hero = (p) => {
      ink.style.strokeDasharray = this.heroLen; ink.style.strokeDashoffset = this.heroLen * (1 - p);
      this.put(hp, this.heroPath, this.heroLen, p);
      const one = root.querySelector('[data-one]'); const q = Math.max(0, Math.min(1, (p - 0.62) / 0.2));
      one.style.opacity = q; one.style.transform = `scale(${0.6 + 0.4 * q + 0.12 * Math.sin(q * Math.PI)})`;
    };
    const route = (p) => {
      const b = this.put(pl, this.path, this.len, p);
      root.querySelector('[data-flown]').setAttribute('height', Math.max(0, b.y));
      let col = '#B5636C'; this.legs.forEach((s) => { if (b.y > s.offsetTop - 70) col = s.dataset.leg; });
      pl.setAttribute('fill', col); pl.style.opacity = Math.min(1, (1 - p) * 60);
    };
    if (!this.live) { if (!this.placed) { hero(1); route(0.13); root.querySelector('[data-flown]').setAttribute('height', this.TH); this.placed = true; } return; }
    if (!this.heroT0 && this.state.open === 'yes' && !this.opening) this.heroT0 = t;
    const raw = this.heroT0 ? Math.max(0, Math.min(1, (t - this.heroT0) / 3800)) : 0;
    if (raw < 1 || !this.heroDone) { hero(raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2); this.heroDone = raw >= 1; }
    const vh = window.innerHeight, top = this.track.getBoundingClientRect().top;
    const want = Math.max(0, Math.min(this.TH, vh * 0.56 - top));
    if (want !== this.want) {
      this.want = want; let lo = 0, hi = this.len;
      for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; this.path.getPointAtLength(m).y < want ? lo = m : hi = m; }
      this.goal = lo / this.len;
    }
    this.prog += ((this.goal || 0) - this.prog) * 0.12;
    if (Math.abs(this.prog - this.drawn || 1) > 0.00004 || this.drawn === undefined) { route(this.prog); this.drawn = this.prog; }
    this.fx = 'petal';
    this.stopsEl.forEach((s) => {
      const y = s.getBoundingClientRect().top;
      if (y < vh * 0.7 && this.state.open === 'yes') s.dataset.in = '1';
      if (y < vh * 0.6) this.fx = s.dataset.fx;
    });
    this.paint(t);
  }
  paint(t) {
    const g = this.ctx, w = innerWidth, h = innerHeight, b = this.bits, drift = b.filter((o) => !o.burst).length;
    if (drift < (w < 760 ? 16 : 30) && Math.random() < 0.12) {
      const k = this.fx;
      b.push({ k, x: Math.random() * w, y: k === 'glow' ? Math.random() * h : -20, s: k === 'petal' ? 6 + Math.random() * 7 : 1.5 + Math.random() * 2.5, vx: -0.2 + Math.random() * 0.5, vy: k === 'glow' ? -0.15 : 0.5 + Math.random() * 0.7, a: Math.random() * 6, va: 0.01 + Math.random() * 0.02, life: k === 'glow' ? 320 : 4000, max: 320, c: ['#FFF6F5', '#C9656F', '#F3C6C4', '#B5636C'][Math.floor(Math.random() * 4)] });
    }
    g.setTransform(this.r, 0, 0, this.r, 0, 0); g.clearRect(0, 0, w, h);
    this.bits = b.filter((o) => {
      o.life--; o.a += o.va; o.x += o.vx + (o.burst ? 0 : Math.sin(o.a) * 0.6); o.y += o.vy;
      if (o.burst) { o.vy += 0.07; o.vx *= 0.985; }
      if (!o.burst && o.k !== this.fx) o.life -= 12;
      if (o.life <= 0 || o.y > h + 40) return false;
      g.save(); g.translate(o.x, o.y);
      g.globalAlpha = Math.max(0, Math.min(0.85, o.life / 60)) * (o.k === 'glow' ? Math.max(0, Math.sin(o.life / o.max * Math.PI)) : 1);
      if (o.k === 'heart') { g.rotate(Math.sin(o.a) * 0.5); g.scale(o.s / 10, o.s / 10); g.fillStyle = o.c; g.beginPath(); g.moveTo(0, 9); g.bezierCurveTo(-16, -3, -9, -14, 0, -5); g.bezierCurveTo(9, -14, 16, -3, 0, 9); g.fill(); }
      else if (o.k === 'petal') { g.rotate(o.a); g.scale(1, 0.55 + 0.4 * Math.sin(o.a * 1.7)); g.fillStyle = o.c; g.beginPath(); g.moveTo(0, o.s); g.bezierCurveTo(-o.s, o.s * 0.2, -o.s * 0.7, -o.s, 0, -o.s * 0.7); g.bezierCurveTo(o.s * 0.7, -o.s, o.s, o.s * 0.2, 0, o.s); g.fill(); }
      else { g.fillStyle = o.k === 'snow' ? '#FFFFFF' : '#FFD9A0'; g.beginPath(); g.arc(0, 0, o.s, 0, 7); g.fill(); }
      g.restore(); return true;
    });
  }
  burst(x, y, n, f) {
    if (!this.live) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (0.4 + Math.random()) * f; this.bits.push({ k: 'heart', burst: true, x, y, s: 6 + Math.random() * 9, vx: Math.cos(a) * v, vy: Math.sin(a) * v - f * 0.6, a, va: 0.06, life: 90 + Math.random() * 60, c: ['#FFF6F5', '#E58A94', '#F3C6C4', '#C9505F'][i % 4] }); }
  }
  from(e, n, f) { const r = e.currentTarget.getBoundingClientRect(); this.burst(r.left + r.width / 2, r.top + r.height / 2, n, f); }
  openIt(e) {
    if (this.state.open === 'yes') return;
    this.from(e, 34, 4); this.opening = true; this.setState({ open: 'yes' });
    if (this.props.music !== false) this.play();
    const go = () => {
      this.opening = false; document.documentElement.style.overflow = '';
      const h = this.root.querySelector('[data-hero]');
      h.scrollIntoView({ behavior: this.calm ? 'auto' : 'smooth', block: 'start' });
      this.heroT0 = performance.now() + 700;
    };
    this.live ? setTimeout(go, 2500) : go();
  }
  play() {
    if (this.props.musicFile) {
      if (!this.song) { this.song = new Audio(this.props.musicFile); this.song.loop = true; }
      this.setState({ sound: true, heard: true });
      this.song.play().catch(() => this.setState({ sound: false }));
      return;
    }
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      if (!this.ac) {
        const ac = this.ac = new A(), out = ac.createGain(), echo = ac.createDelay(1), fb = ac.createGain();
        out.gain.value = 0.3; echo.delayTime.value = 0.44; fb.gain.value = 0.28;
        out.connect(ac.destination); out.connect(echo); echo.connect(fb); fb.connect(echo); fb.connect(ac.destination);
        const bars = [[62, 69, 74, 78, 81, 78, 74, 69], [61, 69, 73, 76, 81, 76, 73, 69], [59, 66, 71, 74, 78, 74, 71, 66], [55, 62, 67, 71, 74, 71, 67, 62]]; let n = 0;
        const bar = () => {
          if (ac.state !== 'running') return;
          bars[n++ % 4].forEach((m, i) => [1, 2].forEach((k) => {
            const o = ac.createOscillator(), v = ac.createGain(), at = ac.currentTime + 0.05 + i * 0.44;
            o.frequency.value = 440 * Math.pow(2, (m + 12 - 69) / 12) * k; v.gain.setValueAtTime(0, at);
            v.gain.linearRampToValueAtTime((i ? 0.35 : 0.6) / (k * k * 1.5), at + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, at + 1.7);
            o.connect(v); v.connect(out); o.start(at); o.stop(at + 1.8);
          }));
        };
        Promise.resolve(ac.resume()).then(bar); this.bars = setInterval(bar, 3520);
      } else this.ac.resume();
      this.setState({ sound: true, heard: true });
    } catch (err) { this.setState({ sound: false }); }
  }
  span(ms) {
    const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24, n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`;
    return d ? `${n(d, 'day')}, ${n(h, 'hour')}` : `${n(h, 'hour')}, ${n(m % 60, 'minute')}`;
  }
  renderVals() {
    const s = this.state, p = this.props, left = Date.parse('2026-12-19T14:00:00+08:00') - s.now;
    const sat = (p.saturdayDinner || '').trim(), sun = (p.sundayDinner || '').trim();
    const up = (k) => (e) => { const on = s[k] === 'no'; if (on) this.from(e, 22, 3.4); this.setState({ [k]: on ? 'yes' : 'no' }); };
    return {
      rootRef: this.rootRef, open: s.open, d1: s.d1, d2: s.d2, torn: s.torn,
      coverH: s.vh ? Math.max(s.vh, 560) + 'px' : '800px', heroH: s.vh ? Math.max(s.vh, 640) + 'px' : '760px',
      openIt: (e) => this.openIt(e), sprinkle: (e) => this.burst(e.clientX, e.clientY, 3, 1.4),
      hasSound: s.heard, soundLabel: s.sound ? 'Turn music off' : 'Turn music on', muteLine: s.sound ? 0 : 1,
      toggleSound: () => { if (s.sound) { this.song ? this.song.pause() : this.ac.suspend(); this.setState({ sound: false }); } else this.play(); },
      marriedFor: this.span(s.now - Date.parse('2025-12-20T15:00:00+08:00')),
      peekSaturday: up('d1'), peekSunday: up('d2'),
      saturdayReveal: s.d1 === 'no' ? '' : sat ? `Tonight, a table for two at ${sat}.` : 'Nice try, mylab. You will find out at seven.',
      sundayReveal: s.d2 === 'no' ? '' : sun ? `Our table is waiting at ${sun}.` : 'Patience, mylab. It will be worth the wait.',
      notTorn: s.torn === 'no',
      stubText: s.torn === 'yes' ? 'Checked in. I will see you at the gate, mylab.' : left > 0 ? `Boarding in ${this.span(left)}` : 'Now boarding',
      checkIn: (e) => { this.from(e, 60, 5.5); this.setState({ torn: 'yes' }); }
    };
  }
}

new Invitation(window.SETTINGS || {}).mount(document.getElementById('invitation'));
