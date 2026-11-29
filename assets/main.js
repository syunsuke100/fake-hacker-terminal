/*
 * main.js — fake-hacker-terminal
 *
 * キー入力を受けて、corpus.js の架空テキストを画面に流すだけのスクリプト。
 * 外部との通信、Cookie、ストレージ、アクセス解析は一切使わない。
 *
 * 画面の中には次の窓を開ける。どれもタイトルバーをドラッグすると移動できる。
 * - プロンプト: クリック（または Tab）で選んだ窓に、キーを叩くたびに出力が追加される
 * - ポート総当たり / パスワード攻撃: 開くと自動で「それっぽい攻撃画面」が動き続ける。
 *   実際には何も通信しておらず、数字もすべて画面の中だけの演出
 * - フォルダ: 中のファイルをクリックすると、上の窓を開ける
 */
(function () {
  'use strict';

  const C = window.FHT_CORPUS;
  if (!C) return;

  /* ================= 設定値 ================= */

  const MAX_LINES = 500;          // 1 つのプロンプトに残す最大行数
  const TOOL_LINES = 160;         // 自動で動く窓に残す最大行数
  const MAX_WINDOWS = 8;          // 同時に開けるプロンプトの数（自動で動く窓を含む。フォルダは数えない）
  const GOAL = 600;               // エンディングまでの打鍵数
  const AUTH_SUCCESS_RATE = 0.6;  // Enter でアクセスが成功する確率
  const PORTS_TOTAL = 65535;
  const THEMES = [
    { id: 'green', label: 'GREEN' },
    { id: 'amber', label: 'AMBER' },
    { id: 'cyan',  label: 'CYAN'  }
  ];
  const SPEEDS = [
    { label: '遅い', min: 1,  max: 2,  tool: 0.6 },
    { label: '普通', min: 3,  max: 5,  tool: 1   },
    { label: '速い', min: 6,  max: 10, tool: 1.7 },
    { label: '爆速', min: 16, max: 28, tool: 3   }
  ];
  const REDUCED_MOTION = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const DRAW_MS = REDUCED_MOTION ? 250 : 50; // 自動で動く窓を描き直す間隔
  const NOISE = 'abcdefghijklmnopqrstuvwxyz0123456789_#$%&@!?';

  /* フォルダの中身。open: 開く窓の種類、title: プロンプトのタイトル（省略時はランダム） */
  const FILES = [
    { name: 'terminal.sh', icon: '>_',  type: 'doc', open: 'prompt', desc: 'プロンプト' },
    { name: 'port_brute',  icon: ':80', type: 'exe', open: 'port',   desc: 'ポート総当たり' },
    { name: 'pass_crack',  icon: '***', type: 'exe', open: 'pass',   desc: 'パスワード攻撃' },
    { name: 'decrypt.sh',  icon: '{}',  type: 'doc', open: 'prompt', desc: '暗号の復号',       title: 'Decrypting Mainframe' },
    { name: 'kmod.c',      icon: '.c',  type: 'doc', open: 'prompt', desc: 'カーネル解析',     title: 'Kernel Debugger' },
    { name: 'sniffer.py',  icon: 'py',  type: 'doc', open: 'prompt', desc: 'パケット監視',     title: 'Packet Monitor' }
  ];

  /* ================= 小さな道具 ================= */

  const rand = (n) => Math.floor(Math.random() * n);
  const randInt = (a, b) => a + rand(b - a + 1);
  const pick = (arr) => arr[rand(arr.length)];
  const chance = (p) => Math.random() < p;
  const now = () => performance.now();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const num = (n) => Math.floor(n).toLocaleString('en-US');

  function hex(n) {
    let s = '';
    for (let i = 0; i < n; i++) s += '0123456789abcdef'.charAt(rand(16));
    return s;
  }
  function weighted(list) {
    let total = 0;
    for (const it of list) total += it.w;
    let r = Math.random() * total;
    for (const it of list) {
      r -= it.w;
      if (r < 0) return it;
    }
    return list[list.length - 1];
  }
  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      const x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }
  /* 等幅フォントでの表示幅（日本語などの全角文字は 2 桁ぶん） */
  function dw(s) {
    let w = 0;
    for (let i = 0; i < s.length; i++) w += s.charCodeAt(i) > 0x2e7f ? 2 : 1;
    return w;
  }
  function mmss(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function ip() {
    return pick(['192.0.2.', '198.51.100.', '203.0.113.']) + randInt(1, 254);
  }
  function makeButton(cls, text, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    b.title = label;
    b.setAttribute('aria-label', label);
    return b;
  }
  function makeSpan(cls, text) {
    const s = document.createElement('span');
    s.className = cls;
    s.textContent = text;
    return s;
  }

  const $ = (id) => document.getElementById(id);
  const el = {
    screen: $('screen'), desk: $('desk'), start: $('start'),
    alert: $('alert'), alertTitle: $('alert-title'), toast: $('toast'),
    ending: $('ending'), endKeys: $('end-keys'), endTime: $('end-time'),
    btnRestart: $('btn-restart'), btnContinue: $('btn-continue'),
    stFill: $('st-fill'), stPct: $('st-pct'), stKeys: $('st-keys'),
    btnNew: $('btn-new'), btnFolder: $('btn-folder'),
    btnAuto: $('btn-auto'), btnSound: $('btn-sound'), btnRain: $('btn-rain'),
    btnTheme: $('btn-theme'), btnSpeed: $('btn-speed'), btnFull: $('btn-full'), btnKbd: $('btn-kbd'),
    btnShare: $('btn-share'), shareMenu: $('share-menu'),
    shareCopy: $('share-copy'), shareX: $('share-x'), shareInsta: $('share-insta'),
    kbd: $('kbd'), rain: $('rain')
  };

  /* ================= 状態（画面全体で 1 つ） ================= */

  const settings = { theme: 0, speed: 1 };

  const S = {
    started: false,
    host: '',            // 接続先（ログの中にだけ出る架空のホスト）
    t0: 0,
    keys: 0,
    nextEventAt: 0,
    lastEvent: '',
    finaleQueued: false,
    finalePrompt: null,  // 最終段階を流しているプロンプト
    free: false,         // エンディング後も叩き続けるモード
    endShownAt: 0,
    ts: 0,               // ログのタイムスタンプ
    typed: '',           // 隠しコマンド検出用
    lastKeyAt: 0,
    shownKeys: -1,
    booted: false,       // 最初のログインが済んだか（免責表示は最初の 1 回だけ）
    alertAt: 0,
    alertTimer: 0,
    toastTimer: 0,
    autoRestartTimer: 0,
    glitchAt: 0
  };

  /* ================= プレースホルダーの置き換え ================= */

  function ts() {
    S.ts += 0.001 + Math.random() * 0.08;
    return '[' + S.ts.toFixed(6).padStart(11) + ']';
  }
  const GEN = {
    TARGET: () => S.host,
    HOST: () => pick(C.hosts),
    IP: ip,
    PORT: () => String(chance(0.3) ? pick([443, 8080, 2222, 9999]) : randInt(1024, 65535)),
    MS: () => (Math.random() * 90 + 0.5).toFixed(2),
    TS: ts,
    N: () => String(randInt(2, 99)),
    HEX8: () => hex(8),
    HASH: () => hex(64)
  };
  function fill(str) {
    return str.replace(/\{([A-Z][A-Z0-9]*)\}/g, (m, key) => (GEN[key] ? GEN[key]() : m));
  }
  function classify(line) {
    const t = line.replace(/^\s+/, '');
    if (/^(\/\/|\/\*|\*|# |#$|;|--|REM|"""|<\?php \/\/)/.test(t)) return 'dim';
    if (/^\[\+\]/.test(t)) return 'ok';
    if (/^\[!\]|^warning:/.test(t)) return 'warn';
    if (/^\$ /.test(t)) return 'hi';
    return null;
  }

  /* ================= 窓（すべての窓に共通する部分） ================= */

  class Win {
    constructor(id, kind, title) {
      this.id = id;
      this.kind = kind;                 // 'prompt' | 'port' | 'pass' | 'folder'
      this.title = title;
      this.input = kind !== 'folder';   // キー入力を受け付ける窓か
      this.max = false;                 // 最大化中か
      this.x = 0;                       // 最大化していないときの位置（desk の左上からの px）
      this.y = 0;

      this.win = document.createElement('section');
      this.win.className = 'win win--' + kind;
      this.win.setAttribute('aria-label', this.input ? 'プロンプト #' + id + ' ' + title : 'フォルダ ' + title);

      this.bar = document.createElement('div');
      this.bar.className = 'win__bar';
      this.titleEl = makeSpan('win__title', title);
      const ctrl = document.createElement('div');
      ctrl.className = 'win__ctrl';
      if (this.input) {
        this.maxBtn = makeButton('win__btn', '□', '最大化');
        ctrl.append(this.maxBtn);
      }
      this.closeBtn = makeButton('win__btn', '×', this.input ? 'このプロンプトを閉じる' : 'フォルダを閉じる');
      ctrl.append(this.closeBtn);
      this.bar.append(this.titleEl, ctrl);
      this.win.append(this.bar);
      this.buildBody();
    }
    buildBody() {}
    measure() {}
    busy() { return false; }
    step() { return false; }

    applyPos() {
      this.win.style.left = Math.round(this.x) + 'px';
      this.win.style.top = Math.round(this.y) + 'px';
    }
    /* 画面（desk）の外にはみ出さないようにする */
    clampToDesk() {
      if (this.max) return;
      const W = el.desk.clientWidth;
      const H = el.desk.clientHeight;
      if (this.win.offsetWidth > W) this.win.style.width = W + 'px';
      if (this.win.offsetHeight > H) this.win.style.height = H + 'px';
      this.x = clamp(this.x, 0, Math.max(0, W - this.win.offsetWidth));
      this.y = clamp(this.y, 0, Math.max(0, H - this.win.offsetHeight));
      this.applyPos();
    }
    setMax(v) {
      if (!this.maxBtn) return;
      this.max = v;
      this.win.classList.toggle('is-max', v);
      const label = v ? '元の大きさに戻す' : '最大化';
      this.maxBtn.textContent = v ? '▣' : '□';
      this.maxBtn.title = label;
      this.maxBtn.setAttribute('aria-label', label);
      if (!v) this.clampToDesk();
      raise(this);
    }
  }

  /* ================= プロンプト（キーを叩くとコードが流れる窓） ================= */

  class Prompt extends Win {
    constructor(id, title, host, kind) {
      super(id, kind || 'prompt', title);
      this.host = host;
      this.cols = 80;     // 1 行に入る文字数
      this.maxLines = MAX_LINES;
      this.src = '';      // 流しているコード
      this.pos = 0;
      this.lastSnippet = -1;
      this.queue = [];    // 順番に出す行 / 処理 { text, cls, wait } または { fn }
      this.queueReadyAt = 0;
      this.active = null; // 実行中の演出（プログレスバーなど）
      this.pending = 0;   // 次のフレームで出す文字数
      this.authPending = false;
      this.clear();
    }

    buildBody() {
      this.out = document.createElement('pre');
      this.out.className = 'out';
      this.out.setAttribute('aria-hidden', 'true');
      this.win.append(this.out);
      this.cursor = makeSpan('cursor', '');
    }

    /* ---------- 描画 ---------- */

    newLine() {
      const ln = document.createElement('span');
      ln.className = 'ln';
      const t = document.createTextNode('');
      ln.append(t, this.cursor); // カーソルを新しい行へ移動
      this.out.appendChild(ln);
      this.line = ln;
      this.text = t;
    }
    setClass(cls) {
      this.line.className = cls ? 'ln ln--' + cls : 'ln';
    }
    write(str) {
      this.text.appendData(str);
    }
    /* 1 行まるごと出力して、その行の要素を返す（あとから書き換えられる） */
    putLine(str, cls) {
      if (this.text.length) this.newLine();
      this.setClass(cls);
      this.text.data = str;
      const done = this.line;
      this.newLine();
      return done;
    }
    clear() {
      this.out.textContent = '';
      this.newLine();
    }
    /* 古い行を消して、DOM が膨らみ続けないようにする */
    trim() {
      let extra = this.out.childElementCount - this.maxLines;
      if (extra < 40) return;
      while (extra-- > 0) this.out.removeChild(this.out.firstChild);
    }
    /* 1 行に何文字入るかを測る（プログレスバーや 16 進ダンプの幅に使う） */
    measure() {
      const probe = makeSpan('probe', '0000000000');
      this.out.appendChild(probe);
      const cw = probe.getBoundingClientRect().width / 10 || 9;
      this.out.removeChild(probe);
      const cs = getComputedStyle(this.out);
      const inner = this.out.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      this.cols = Math.max(16, Math.floor(inner / cw));
    }
    reset() {
      this.queue = [];
      this.queueReadyAt = 0;
      this.active = null;
      this.pending = 0;
      this.authPending = false;
      this.src = '';
      this.pos = 0;
      this.win.classList.remove('is-glitch');
      this.clear();
    }

    /* ---------- コードの流し込み ---------- */

    nextSnippet() {
      let i;
      do { i = rand(C.snippets.length); } while (C.snippets.length > 1 && i === this.lastSnippet);
      this.lastSnippet = i;
      this.src = fill(C.snippets[i]) + '\n\n';
      this.pos = 0;
    }
    peekLine() {
      const nl = this.src.indexOf('\n', this.pos);
      return this.src.slice(this.pos, nl === -1 ? this.src.length : nl);
    }
    emit(n) {
      while (n > 0) {
        if (this.pos >= this.src.length) this.nextSnippet();
        if (this.src.charAt(this.pos) === '\n') {
          this.pos++;
          n--;
          this.newLine();
          continue;
        }
        if (this.text.length === 0) this.setClass(classify(this.peekLine()));
        const nl = this.src.indexOf('\n', this.pos);
        const end = nl === -1 ? this.src.length : nl;
        const take = Math.min(n, end - this.pos);
        this.write(this.src.slice(this.pos, this.pos + take));
        this.pos += take;
        n -= take;
      }
    }
    /* 今の行を最後まで一気に出して改行する */
    finishLine() {
      if (this.pos >= this.src.length) this.nextSnippet();
      let nl = this.src.indexOf('\n', this.pos);
      if (nl === -1) nl = this.src.length;
      if (nl > this.pos) {
        if (this.text.length === 0) this.setClass(classify(this.peekLine()));
        this.write(this.src.slice(this.pos, nl));
      }
      this.pos = Math.min(nl + 1, this.src.length);
      if (this.text.length) this.newLine();
    }

    /* ---------- 行のキュー ---------- */

    enqueue(item) { this.queue.push(item); }
    say(text, cls, wait) { this.enqueue({ text: text, cls: cls || null, wait: wait || 0 }); }
    /* fn の中で積んだ行をキューの先頭に入れる（演出の続きを、あとから積まれた行より先に出す） */
    front(fn) {
      const rest = this.queue;
      this.queue = [];
      fn();
      this.queue = this.queue.concat(rest);
    }
    enqueueLogs(n) {
      if (this.queue.length > 200) return; // Enter 連打でキューが膨らみすぎないように
      for (let i = 0; i < n; i++) {
        const l = logLine(this);
        this.say(l.text, l.cls, 0);
      }
    }

    busy() { return !!(this.active || this.queue.length || this.pending); }

    /* 1 フレームぶん進める。まだ続きがあれば true を返す */
    step(t) {
      if (this.active) {
        this.active.tick(t);
      } else {
        let n = 0;
        while (this.queue.length && n < 3 && t >= this.queueReadyAt) {
          const it = this.queue.shift();
          // 書きかけのコード行があれば、途中で切らずに最後まで出してから差し込む
          if (this.text.length) this.finishLine();
          if (it.fn) {
            it.fn(t);
            if (this.active) break;
            continue;
          }
          this.putLine(it.text, it.cls);
          this.queueReadyAt = it.wait ? t + it.wait : 0;
          n++;
        }
        if (!this.active && !this.queue.length && this.pending > 0) {
          this.emit(this.pending);
          this.pending = 0;
        }
      }
      this.trim();
      this.out.scrollTop = this.out.scrollHeight;
      return this.busy();
    }
  }

  /* ================= 自動で動く窓（共通部分） ================= */

  /*
   * 上に固定の表示（進み具合など）、下に流れるログ。
   * 開いているあいだはずっと自動で進み、終わると少し待って次の相手で最初からやり直す。
   * 選んでいるときにキーを叩くと速く進む。
   */
  class Tool extends Prompt {
    constructor(id, kind, title) {
      super(id, title, pick(C.hosts), kind);
      this.maxLines = TOOL_LINES;
      this.phase = 'idle';  // 'run' | 'done'
      this.t0 = 0;
      this.lastT = 0;
      this.drawAt = 0;
      this.logAt = 0;
      this.doneAt = 0;
      this.dirty = false;
    }
    buildBody() {
      super.buildBody();
      this.win.classList.add('win--tool');
      this.head = document.createElement('div');
      this.head.className = 'tool__head';
      this.head.setAttribute('aria-hidden', 'true');
      this.win.insertBefore(this.head, this.out);
    }
    headLine(cls) {
      const ln = makeSpan(cls ? 'ln ln--' + cls : 'ln', '');
      ln.append(document.createTextNode(''));
      this.head.append(ln);
      return ln;
    }
    log(text, cls) {
      this.putLine(text, cls);
      this.dirty = true;
    }
    /* いちばん下の行。終わったときは反転した帯（ACCESS SUCCESS など）にする */
    status(text, banner) {
      this.hStat.firstChild.data = text;
      this.hStat.className = banner ? 'ln ln--sys' : 'ln';
    }
    meter(frac, w) {
      const f = Math.round(clamp(frac, 0, 1) * w);
      return '[' + '#'.repeat(f) + '.'.repeat(w - f) + ']';
    }
    speed() { return SPEEDS[settings.speed].tool; }
    elapsed(t) {
      const dt = clamp(t - this.lastT, 0, 200); // タブが裏にあったあとで一気に進まないように
      this.lastT = t;
      return dt;
    }
    reset() {
      super.reset();
      this.newRun(now());
    }
    busy() { return true; }
    step(t) {
      this.tick(t);
      if (this.queue.length || this.active) super.step(t); // Enter の判定などの行
      else if (this.dirty) {
        this.trim();
        this.out.scrollTop = this.out.scrollHeight;
      }
      this.dirty = false;
      return true;
    }
  }

  /* ---------- ポート総当たり ---------- */

  class PortScan extends Tool {
    constructor(id) {
      super(id, 'port', 'Port Bruteforce');
      this.mapW = 0;
      this.cells = [];
    }
    buildBody() {
      super.buildBody();
      this.hHost = this.headLine(null);
      this.hBar = this.headLine(null);
      this.hMap = [this.headLine(null), this.headLine(null), this.headLine(null)];
      this.hStat = this.headLine(null);
    }
    newRun(t) {
      this.target = ip();
      this.hostName = pick(C.hosts);
      // 「開いていた」ことにするポートと、それが見つかるタイミング（進み具合 0〜1）
      this.opens = shuffled(C.ports).slice(0, randInt(3, 6))
        .map((o) => ({ o: o, at: 0.04 + Math.random() * 0.9 }))
        .sort((a, b) => a.at - b.at);
      this.found = [];
      this.scanned = 0;
      this.extra = 0;
      this.rate = 0;
      this.dur = randInt(18000, 26000);
      this.phase = 'run';
      this.t0 = this.lastT = t;
      this.logAt = t + 500;
      this.drawAt = 0;
      this.mapW = 0; // 次の描画で作り直す
      this.log('guest@' + this.host + ':~$ fhtscan --ports 1-65535 ' + this.target, 'hi');
      this.log('Brute-forcing every port on ' + this.target + ' (' + this.hostName + ') ...', null);
      this.log('  scan type: tcp connect / ports: 65,535 / timing: aggressive / retries: 2', 'dim');
      this.status('', false);
    }
    key() {
      if (this.phase === 'run') this.extra += PORTS_TOTAL / this.dur * randInt(150, 260);
    }
    tick(t) {
      const dt = this.elapsed(t);
      if (this.phase === 'run') {
        const before = this.scanned;
        this.scanned = Math.min(PORTS_TOTAL, this.scanned + PORTS_TOTAL / this.dur * dt * this.speed() + this.extra);
        this.extra = 0;
        if (dt > 0) this.rate += ((this.scanned - before) / dt * 1000 - this.rate) * 0.1;
        const frac = this.scanned / PORTS_TOTAL;
        while (this.found.length < this.opens.length && this.opens[this.found.length].at <= frac) {
          this.reportOpen(this.opens[this.found.length].o);
        }
        if (t >= this.logAt) {
          this.logAt = t + (REDUCED_MOTION ? 400 : randInt(70, 160));
          this.logProbe();
        }
        if (this.scanned >= PORTS_TOTAL) this.finish(t);
      } else if (this.phase === 'done' && t - this.doneAt > 4000) {
        this.log('', null);
        this.newRun(t);
      }
      if (t - this.drawAt >= DRAW_MS) {
        this.drawAt = t;
        this.draw(t);
      }
    }
    logProbe() {
      if (chance(0.03)) {
        const g = pick(C.portNotes);
        this.log(fill(g.text), g.cls);
        return;
      }
      let port;
      do { port = randInt(1, PORTS_TOTAL); } while (this.opens.some((x) => x.o.port === port));
      this.log(('tcp/' + port).padEnd(11) + (chance(0.85) ? 'closed' : 'filtered'), 'dim');
    }
    reportOpen(o) {
      this.found.push(o);
      this.log(('tcp/' + o.port).padEnd(11) + 'OPEN     ' + o.svc.padEnd(11) + o.note, 'ok');
      if (chance(0.6)) this.log('           ' + fill(pick(C.portDetails)), 'dim');
      if (focused === this) Sound.play('ok');
    }
    finish(t) {
      this.phase = 'done';
      this.doneAt = t;
      const ports = this.found.map((o) => o.port).sort((a, b) => a - b);
      this.log('---- scan complete: 65,535 ports / ' + ((t - this.t0) / 1000).toFixed(1) + ' s ----', 'hi');
      this.log('  open: ' + ports.join(', '), 'ok');
      this.log('[+] ' + ports.length + ' open ports on ' + this.target + ', report saved to scan_' + hex(6) + '.log', 'ok');
      this.draw(t);
      this.status(' SCAN COMPLETE — ' + ports.length + ' OPEN ', true);
    }
    draw(t) {
      const frac = this.scanned / PORTS_TOTAL;
      this.hHost.firstChild.data = 'HOST  ' + this.target + '  (' + this.hostName + ')';
      const tail = ' ' + String(Math.floor(frac * 100)).padStart(3) + '%  ' +
        num(this.scanned).padStart(6) + ' / 65,535';
      this.hBar.firstChild.data = 'SCAN  ' + this.meter(frac, clamp(this.cols - 8 - tail.length, 6, 40)) + tail;

      // ポートの地図。調べ終わったマスが、ばらばらの順番で埋まっていく
      const w = clamp(this.cols - 6, 10, 80);
      if (w !== this.mapW) {
        this.mapW = w;
        this.cells = [];
        for (let i = 0; i < w * 3; i++) this.cells.push(Math.random());
      }
      const open = new Set(this.found.map((o) => Math.floor(o.port / 65536 * this.cells.length)));
      for (let r = 0; r < 3; r++) {
        let s = r === 0 ? 'MAP   ' : '      ';
        for (let c = 0; c < w; c++) {
          const i = r * w + c;
          s += open.has(i) ? '#' : (this.cells[i] <= frac ? ':' : '.');
        }
        this.hMap[r].firstChild.data = s;
      }
      if (this.phase === 'run') {
        this.status('RATE  ' + num(this.rate) + ' ports/s   OPEN ' + this.found.length +
          '   TIME ' + mmss(t - this.t0), false);
      }
    }
  }

  /* ---------- パスワード攻撃 ---------- */

  class PassCrack extends Tool {
    constructor(id) {
      super(id, 'pass', 'Password Attack');
      this.account = '';
      this.pw = '';
    }
    buildBody() {
      super.buildBody();
      this.hUser = this.headLine(null);
      this.hMode = this.headLine('dim');
      this.big = makeSpan('tool__big', '');
      this.bigLock = makeSpan('tool__lock', '');   // 確定した文字
      this.bigNoise = makeSpan('tool__noise', ''); // まだ回っている文字
      this.bigLock.append(document.createTextNode(''));
      this.bigNoise.append(document.createTextNode(''));
      this.big.append(this.bigLock, this.bigNoise);
      this.head.append(this.big);
      this.hBar = this.headLine(null);
      this.hStat = this.headLine(null);
    }
    newRun(t) {
      this.account = pick(C.accounts.filter((a) => a !== this.account));
      this.pw = pick(C.passwords.filter((p) => p !== this.pw));
      this.solved = 0;
      this.vt = 0;      // 進み具合（ms）。キーを叩くと増える
      this.tried = 0;
      this.rate = 0;
      this.dur = randInt(10000, 15000);
      this.phase = 'run';
      this.t0 = this.lastT = t;
      this.logAt = t + 500;
      this.drawAt = 0;
      this.big.classList.remove('is-found');
      this.log('guest@' + this.host + ':~$ fhtcrack --user ' + this.account + ' --wordlist common.txt --rules mutate', 'hi');
      this.log('Loaded ' + num(randInt(20000, 90000)) + ' candidates from common.txt (+ mutation rules)', 'dim');
      this.log('Trying passwords one by one ...', null);
      this.status('', false);
    }
    key() {
      if (this.phase !== 'run') return;
      this.vt += this.dur / this.pw.length * 0.25; // 4 回叩くと 1 文字ぶん進む
      this.tried += randInt(2000, 8000);
    }
    guess() {
      let s = pick(C.dictionary);
      if (chance(0.15)) s = s.charAt(0).toUpperCase() + s.slice(1);
      if (chance(0.2)) s = s.replace(/[aeios]/g, (c) => ({ a: '4', e: '3', i: '1', o: '0', s: '5' })[c]);
      return s + pick(C.suffixes);
    }
    tick(t) {
      const dt = this.elapsed(t);
      if (this.phase === 'run') {
        const len = this.pw.length;
        this.vt += dt * this.speed();
        const target = Math.min(len, Math.floor(this.vt / this.dur * len));
        while (this.solved < target) {
          this.solved++;
          this.log('[+] partial match: position ' + this.solved + '/' + len + ' = "' + this.pw.charAt(this.solved - 1) + '"', 'ok');
        }
        const r = (38000 + rand(24000)) * this.speed();
        this.tried += r * dt / 1000;
        this.rate += (r - this.rate) * 0.1;
        if (t >= this.logAt) {
          this.logAt = t + (REDUCED_MOTION ? 400 : randInt(60, 140));
          if (chance(0.025)) {
            const g = pick(C.passNotes);
            this.log(fill(g.text), g.cls);
          } else {
            this.log('  try  ' + this.guess().padEnd(18) + ' FAIL', 'dim');
          }
        }
        if (this.solved >= len) this.finish(t);
      } else if (this.phase === 'done' && t - this.doneAt > 4500) {
        this.log('', null);
        this.newRun(t);
      }
      if (t - this.drawAt >= DRAW_MS) {
        this.drawAt = t;
        this.draw(t);
      }
    }
    finish(t) {
      this.phase = 'done';
      this.doneAt = t;
      this.big.classList.add('is-found');
      this.log('[+] PASSWORD FOUND: ' + this.pw, 'ok');
      this.log('    ' + pick(C.passFound), 'dim');
      this.draw(t);
      this.status(' ACCESS SUCCESS ', true);
      if (focused === this) Sound.play('success');
    }
    draw(t) {
      const len = this.pw.length;
      this.hUser.firstChild.data = 'USER  ' + this.account;
      this.hMode.firstChild.data = 'MODE  hybrid: wordlist + mutation rules';
      this.bigLock.firstChild.data = this.pw.slice(0, this.solved);
      let noise = '';
      if (this.phase === 'run') {
        for (let i = this.solved; i < len; i++) noise += NOISE.charAt(rand(NOISE.length));
      }
      this.bigNoise.firstChild.data = noise;
      const frac = this.phase === 'run' ? Math.min(1, this.vt / this.dur) : 1;
      const tail = ' ' + String(Math.floor(frac * 100)).padStart(3) + '%';
      this.hBar.firstChild.data = 'PROG  ' + this.meter(frac, clamp(this.cols - 8 - tail.length, 6, 40)) + tail;
      if (this.phase === 'run') {
        this.status('TRIED ' + num(this.tried) + '   RATE ' + num(this.rate) + '/s   TIME ' + mmss(t - this.t0), false);
      }
    }
  }

  /* ================= フォルダ（ファイルをクリックすると窓が開く） ================= */

  class Folder extends Win {
    constructor() {
      super(0, 'folder', '~/hack_tools');
    }
    buildBody() {
      const grid = document.createElement('div');
      grid.className = 'folder';
      for (const f of FILES) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'file';
        b.title = f.name + ' — ' + f.desc;
        b.setAttribute('aria-label', f.name + '（' + f.desc + '）を開く');
        const ico = makeSpan('file__ico file__ico--' + f.type, f.icon);
        ico.setAttribute('aria-hidden', 'true');
        b.append(ico, makeSpan('file__name', f.name), makeSpan('file__desc', f.desc));
        b.addEventListener('click', (e) => {
          openWin(f.open, f.title);
          if (e.detail > 0) b.blur(); // マウスで押したあと、Enter でもう一度開かないように
        });
        grid.append(b);
      }
      const foot = document.createElement('p');
      foot.className = 'folder__foot';
      foot.textContent = FILES.length + ' 個のファイル — クリックで開く';
      this.win.append(grid, foot);
    }
  }

  /* ================= ログ行 ================= */

  function logLine(p) {
    const r = Math.random();
    if (r < 0.12) return { text: ts() + ' digest: ' + hex(64), cls: 'dim' };
    if (r < 0.24) {
      return { text: ts() + ' ' + ip() + ' -> ' + ip() + '  ' + randInt(12, 4096) + ' packets  OK', cls: null };
    }
    if (r < 0.30) {
      return { text: ts() + ' threads: ' + randInt(8, 512) + '  temp: ' + randInt(40, 92) + '°C', cls: 'dim' };
    }
    const st = weighted(C.statuses);
    const head = ts() + ' ' + pick(C.verbs) + ' ' + fill(pick(C.objects)) + ' ';
    const dots = '.'.repeat(Math.max(3, Math.min(24, p.cols - dw(head) - dw(st.text) - 2)));
    return { text: head + dots + ' ' + st.text, cls: st.cls };
  }

  /* ================= 演出 ================= */

  /* プログレスバー。キーを叩くと速く進む */
  function progressEvent(p, label, dur, onDone) {
    return {
      fn(t0) {
        const line = p.putLine('', null);
        const w = Math.max(8, Math.min(30, p.cols - dw(label) - 14));
        let boost = 0;
        p.active = {
          key() { boost += randInt(3, 7); },
          tick(t) {
            const pct = Math.min(100, (t - t0) / dur * 100 + boost);
            const f = Math.round(pct / 100 * w);
            const s = label + ' [' + '#'.repeat(f) + '.'.repeat(w - f) + '] ' +
              String(Math.floor(pct)).padStart(3) + '%';
            if (pct >= 100) {
              line.firstChild.data = s + '  OK';
              line.className = 'ln ln--ok';
              p.active = null;
              Sound.play('ok');
              if (onDone) p.front(onDone);
            } else {
              line.firstChild.data = s;
            }
          }
        };
      }
    };
  }

  /* 偽のパスワード解析。ランダムな文字が 1 文字ずつ確定していく */
  function crackEvent(p) {
    return {
      fn(t0) {
        const pw = pick(C.passwords);
        const line = p.putLine('', 'hi');
        const head = 'Cracking password: ';
        let solved = 0;
        let nextAt = t0 + 150;
        let lastDraw = 0;
        p.active = {
          key() { if (solved < pw.length) solved++; },
          tick(t) {
            while (t >= nextAt && solved < pw.length) { solved++; nextAt += 150; }
            if (solved >= pw.length) {
              line.firstChild.data = head + pw + '   [ CRACKED ]';
              line.className = 'ln ln--ok';
              p.active = null;
              showAlert('success', 1800);
              return;
            }
            if (t - lastDraw < 45) return;
            lastDraw = t;
            let noise = '';
            for (let i = solved; i < pw.length; i++) noise += NOISE.charAt(rand(NOISE.length));
            line.firstChild.data = head + pw.slice(0, solved) + noise;
          }
        };
      }
    };
  }

  function hexLine(addr, bytesPerRow, msg) {
    const bytes = [];
    let ascii = '';
    for (let i = 0; i < bytesPerRow; i++) {
      const b = msg && i < msg.length ? msg.charCodeAt(i) : rand(256);
      bytes.push(b.toString(16).padStart(2, '0'));
      ascii += b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.';
    }
    const half = bytesPerRow / 2;
    return '0x' + addr.toString(16).padStart(8, '0') + '  ' +
      bytes.slice(0, half).join(' ') + '  ' + bytes.slice(half).join(' ') + '  |' + ascii + '|';
  }

  const EVENTS = {
    progress(p) {
      p.enqueue(progressEvent(p, pick(C.progressLabels), randInt(1800, 3200), () => {
        if (chance(0.25)) showAlert('success', 1600);
      }));
    },
    download(p) {
      const file = pick(C.files);
      p.say('Downloading ' + file + ' from ' + pick(C.hosts) + ' (' + randInt(2, 999) + ' MB)', null, 80);
      p.enqueue(progressEvent(p, '  recv', randInt(1500, 2600), () => {
        p.say('  saved to /var/tmp/fht/' + file + ' (sha256 OK)', 'dim', 0);
      }));
    },
    hex(p) {
      const per = p.cols >= 78 ? 16 : 8;
      const base = rand(0x7fffffff) & 0x7ffffff0;
      const rows = randInt(10, 16);
      const secret = rand(rows);
      p.say('>>> memory dump @ 0x' + base.toString(16).padStart(8, '0'), 'hi', 60);
      for (let i = 0; i < rows; i++) {
        const msg = i === secret ? pick(['SESSION', 'AUTHKEY', 'ROOT:0:', 'PRIVKEY']).slice(0, per) : null;
        p.say(hexLine(base + i * per, per, msg), 'dim', 30);
      }
    },
    crack(p) {
      p.say('Target hash: ' + hex(32), 'dim', 120);
      p.enqueue(crackEvent(p));
    },
    trace(p) {
      p.say('Tracing route to ' + S.host + ' ...', null, 120);
      const hops = randInt(4, 7);
      for (let i = 1; i <= hops; i++) {
        p.say('  ' + String(i).padStart(2) + '  ' + ip().padEnd(15) + '  ' +
          (Math.random() * 40 + i * 3).toFixed(2).padStart(6) + ' ms  ' + pick(C.hops), null, 140);
      }
      p.say('  route locked: ' + hops + ' hops', 'ok', 140);
    },
    glitch(p) {
      glitch(p);
      p.say('!! signal interference — reconnecting ...', 'warn', 300);
      p.say('   link restored (packet loss ' + (Math.random() * 2).toFixed(1) + '%)', 'ok', 0);
    }
  };
  const EVENT_WEIGHTS = [
    { id: 'progress', w: 4 }, { id: 'download', w: 2 }, { id: 'hex', w: 3 },
    { id: 'crack', w: 2 }, { id: 'trace', w: 2 }, { id: 'glitch', w: 1 }
  ];

  function runRandomEvent(p) {
    let e;
    do { e = weighted(EVENT_WEIGHTS); } while (e.id === S.lastEvent);
    S.lastEvent = e.id;
    EVENTS[e.id](p);
  }

  function glitch(p) {
    if (now() - S.glitchAt < 2000) return; // 連続で出さない
    S.glitchAt = now();
    p.win.classList.remove('is-glitch');
    void p.win.offsetWidth; // アニメーションを最初から再生する
    p.win.classList.add('is-glitch');
    setTimeout(() => p.win.classList.remove('is-glitch'), 400);
  }

  function maybeEvent(p) {
    if (!S.finaleQueued && !S.free && S.keys >= GOAL) { startFinale(promptFor(p)); return; }
    if (S.finaleQueued || p.kind !== 'prompt') return; // 自動で動く窓にはランダム演出を出さない
    if (S.keys >= S.nextEventAt && !p.active && p.queue.length === 0) {
      runRandomEvent(p);
      S.nextEventAt = S.keys + randInt(28, 55);
    }
  }

  /* ---------- ACCESS SUCCESS / DENIED ---------- */

  function showAlert(kind, autoMs) {
    if (!el.ending.hidden) return;
    clearTimeout(S.alertTimer);
    el.alert.className = 'alert alert--' + kind;
    el.alertTitle.textContent = kind === 'success' ? 'ACCESS SUCCESS' : 'ACCESS DENIED';
    el.alert.hidden = false;
    S.alertAt = now();
    const box = el.alert.firstElementChild;
    box.style.animation = 'none';
    void box.offsetWidth; // 揺れアニメーションを毎回再生する
    box.style.animation = '';
    if (autoMs) S.alertTimer = setTimeout(hideAlert, autoMs);
    Sound.play(kind);
  }
  function hideAlert() {
    clearTimeout(S.alertTimer);
    el.alert.hidden = true;
  }

  /* ---------- Enter: アクセスを試みて、成功か失敗かを出す ---------- */

  function queueAuth(p) {
    if (p.authPending) return;                 // 前の判定がまだ出ていない
    if (S.finaleQueued && !S.free) return;     // 最終段階の演出を邪魔しない
    // 連打で成功 / 失敗の表示がチカチカ切り替わらないよう、表示直後は判定しない
    if (!el.alert.hidden && now() - S.alertAt < 900) return;
    p.authPending = true;
    p.say('> authenticating as guest@' + S.host + ' ...', 'dim', 300);
    p.enqueue({ fn() {
      p.authPending = false;
      if (chance(AUTH_SUCCESS_RATE)) {
        p.putLine('[+] ACCESS SUCCESS — ' + pick(C.authSuccess), 'ok');
        showAlert('success', 1800);
      } else {
        p.putLine('[!] ACCESS DENIED — ' + pick(C.authDenied), 'err');
        showAlert('denied', 1800);
      }
    } });
  }

  /* ---------- 一時的なお知らせ ---------- */

  function showToast(text, ms) {
    clearTimeout(S.toastTimer);
    el.toast.textContent = text;
    el.toast.hidden = false;
    S.toastTimer = setTimeout(() => { el.toast.hidden = true; }, ms);
  }

  /* ---------- 3 連打の検出 ---------- */

  function tripleDetector(onTriple) {
    let times = [];
    return (t) => {
      times = times.filter((x) => t - x < 1200);
      times.push(t);
      if (times.length >= 3) { times = []; onTriple(); }
    };
  }
  const altTriple = tripleDetector(() => {
    ensureStarted();
    inputTarget(false).say('[+] ACCESS SUCCESS — welcome back, guest', 'ok', 0);
    showAlert('success', 0);
    schedule();
  });
  const capsTriple = tripleDetector(() => {
    ensureStarted();
    inputTarget(false).say('[!] ACCESS DENIED — permission denied (EACCES)', 'err', 0);
    showAlert('denied', 0);
    schedule();
  });

  /* ---------- 隠しコマンド ---------- */

  const COMMANDS = [
    { word: 'help', run(p) {
      p.say('', null, 0);
      p.say('---- HELP ------------------------------', 'hi', 0);
      p.say('  なにかキー   それっぽいコードが流れる', null, 0);
      p.say('  Enter        アクセスを試みる（成功 / 失敗）', null, 0);
      p.say('  Tab          次のプロンプトに切り替える', null, 0);
      p.say('  Alt x3       ACCESS SUCCESS', null, 0);
      p.say('  CapsLock x3  ACCESS DENIED', null, 0);
      p.say('  Esc          演出を閉じる / オートを止める', null, 0);
      p.say('  フォルダ     ファイルをクリックして開く', null, 0);
      p.say('  ＋プロンプト 新しいプロンプトを開く', null, 0);
      p.say('  クリック     プロンプトを選ぶ / タイトルバーで移動', null, 0);
      p.say('  一部のコマンドはここに載っていません', 'dim', 0);
      p.say('----------------------------------------', 'hi', 0);
    } },
    { word: 'whoami', run(p) {
      p.say('uid=1001(guest) gid=1001(guest) groups=1001(guest),27(ops),110(netadmin)', null, 0);
    } },
    { word: 'uname', args: ' -a', run(p) {
      p.say('FHT-OS ' + p.host + ' 0.9.1-lts #1 SMP PREEMPT x86_64', null, 0);
    } },
    { word: 'uptime', run(p) {
      const d = new Date();
      const hhmmss = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
      const load = () => (Math.random() * 0.8 + 0.1).toFixed(2);
      p.say(' ' + hhmmss + ' up ' + randInt(30, 900) + ' days, ' + randInt(0, 23) + ':' +
        String(randInt(0, 59)).padStart(2, '0') + ',  ' + randInt(1, 4) + ' users,  load average: ' +
        load() + ', ' + load() + ', ' + load(), null, 0);
    } },
    { word: 'netstat', args: ' -tn', run(p) {
      const self = ip();
      const row = (proto, local, foreign, state) =>
        proto.padEnd(6) + '0'.padStart(6) + String(state === 'ESTABLISHED' ? randInt(0, 64) : 0).padStart(7) + ' ' +
        local.padEnd(22) + ' ' + foreign.padEnd(22) + ' ' + state;
      p.say('Active Internet connections (servers and established)', null, 60);
      p.say('Proto Recv-Q Send-Q Local Address          Foreign Address        State', 'dim', 60);
      p.say(row('tcp', self + ':22', '*:*', 'LISTEN'), null, 60);
      p.say(row('tcp', self + ':443', '*:*', 'LISTEN'), null, 60);
      for (let i = randInt(2, 4); i > 0; i--) {
        p.say(row('tcp', self + ':' + randInt(32768, 60999), ip() + ':' + pick([22, 443, 8443]), 'ESTABLISHED'), null, 60);
      }
      p.say(row('tcp', self + ':' + randInt(32768, 60999), ip() + ':443', 'TIME_WAIT'), null, 0);
    } },
    { word: 'history', run(p) {
      const cmds = [
        'fhtctl connect --target ' + S.host,
        'fhtscan --ports 1-65535 ' + ip(),
        'fhtcrack --user ' + pick(C.accounts) + ' --wordlist common.txt --rules mutate',
        'fhtctl keys rotate --node node-0' + randInt(1, 4) + ' --target ' + S.host,
        'tail -f /var/log/fht/session.log',
        'history'
      ];
      const base = randInt(380, 520);
      cmds.forEach((c, i) => p.say(String(base + i).padStart(5) + '  ' + c, null, i < cmds.length - 1 ? 40 : 0));
    } },
    { word: 'sudo', args: ' -i', run(p) {
      for (let i = 0; i < 3; i++) {
        p.say('[sudo] password for guest: ', null, 500);
        if (i < 2) p.say('Sorry, try again.', null, 200);
      }
      p.say('sudo: 3 incorrect password attempts', 'err', 0);
    } },
    { word: 'exit', run(p) {
      p.say('logout', null, 150);
      p.say('Connection to ' + S.host + ' closed.', 'dim', 500);
      p.say('[*] reconnecting to ' + S.host + ' ...', null, 600);
      p.say('[+] session restored (' + hex(8) + ')', 'ok', 0);
    } },
    { word: 'rain', run(p) {
      Rain.set(!Rain.on);
      renderButtons();
      p.say('background renderer: ' + (Rain.on ? 'enabled' : 'disabled'), 'dim', 0);
    } }
  ];

  function trackTyped(ch) {
    S.typed = (S.typed + ch.toLowerCase()).slice(-12);
    for (const c of COMMANDS) {
      if (S.typed.slice(-c.word.length) === c.word) {
        S.typed = '';
        const p = inputTarget(false);
        p.say('guest@' + p.host + ':~$ ' + c.word + (c.args || ''), 'hi', 80); // 本物のシェルのように、打ったコマンドを表示する
        c.run(p);
        return;
      }
    }
  }

  /* ================= 窓の管理 ================= */

  const wins = [];
  const winOf = new WeakMap(); // 窓の要素 → Win
  let focused = null;          // 選択中の窓
  let lastInput = null;        // 最後に選んだ、キー入力を受け付ける窓（フォルダを選んでいるときの出力先）
  let folder = null;
  let zTop = 1;
  let nextId = 1;

  function unusedFrom(list, used) {
    const rest = list.filter((x) => used.indexOf(x) < 0);
    return pick(rest.length ? rest : list);
  }
  const inputs = () => wins.filter((w) => w.input);

  /* いちばん手前にある窓（条件に合うもの） */
  function topWin(pred) {
    let top = null;
    for (const w of wins) {
      if (pred(w) && (!top || +w.win.style.zIndex > +top.win.style.zIndex)) top = w;
    }
    return top;
  }
  function promptFor(w) {
    return w && w.kind === 'prompt' ? w : topWin((x) => x.kind === 'prompt');
  }

  /*
   * キー入力の出力先。フォルダを選んでいるときは、最後に使っていた窓に出す。
   * bring が true なら、その窓を選び直して手前に出す（キーを叩いた本人に見えるように）。
   */
  function inputTarget(bring) {
    if (focused && focused.input) return focused;
    const p = lastInput && wins.indexOf(lastInput) >= 0 ? lastInput : topWin((w) => w.input);
    if (bring) {
      const a = document.activeElement;
      if (a && focused && focused.win.contains(a)) a.blur(); // フォルダのボタンから Enter で開き直さないように
      focusWin(p);
    }
    return p;
  }

  function addWin(w) {
    winOf.set(w.win, w);
    el.desk.appendChild(w.win);
    wins.push(w);

    w.bar.addEventListener('pointerdown', (e) => startDrag(w, e));
    if (w.maxBtn) {
      w.bar.addEventListener('dblclick', (e) => {
        if (!e.target.closest('button')) w.setMax(!w.max);
      });
      w.maxBtn.addEventListener('click', (e) => {
        w.setMax(!w.max);
        focusWin(w);
        if (e.detail > 0) w.maxBtn.blur();
      });
    }
    w.closeBtn.addEventListener('click', () => closeWin(w));
    w.win.addEventListener('focusin', () => focusWin(w)); // キーボードでボタンに来たときも選ぶ
    if (w.out && window.ResizeObserver) {
      w.ro = new ResizeObserver(() => {
        w.measure();
        w.out.scrollTop = w.out.scrollHeight;
      });
      w.ro.observe(w.out);
    }
    return w;
  }

  function focusWin(w) {
    if (focused && focused !== w) focused.win.classList.remove('is-focused');
    focused = w;
    w.win.classList.add('is-focused');
    if (w.input) lastInput = w;
    raise(w);
  }
  /*
   * いちばん手前に出す。ただし最大化している窓は「背景のターミナル」として扱い、
   * 選んでも浮いている窓より後ろにいる（でないと、ほかが全部隠れてしまう）。
   */
  function raise(w) {
    zTop++;
    w.win.style.zIndex = String(w.max ? zTop : 1000000 + zTop);
  }

  /* Tab: 次のプロンプト（開いた順）に切り替える。フォルダは飛ばす */
  function cycleWin() {
    const list = inputs();
    let next;
    if (focused && focused.input) {
      if (list.length < 2) return;
      next = list[(list.indexOf(focused) + 1) % list.length];
    } else {
      next = lastInput && list.indexOf(lastInput) >= 0 ? lastInput : list[0];
    }
    const a = document.activeElement;
    if (a && focused && focused.win.contains(a)) a.blur();
    focusWin(next);
  }

  function updateChrome() {
    const prompts = wins.filter((w) => w.kind === 'prompt');
    // 普通のプロンプトの最後の 1 つは閉じられない（自動で動く窓とフォルダはいつでも閉じられる）
    for (const w of wins) w.closeBtn.hidden = w.kind === 'prompt' && prompts.length <= 1;
    el.btnNew.setAttribute('aria-disabled', inputs().length >= MAX_WINDOWS ? 'true' : 'false');
  }

  function greet(p) {
    p.say('Last login: ' + new Date().toString().slice(0, 24) + ' from ' + ip(), 'dim', 120);
    p.say('guest@' + p.host + ':~$ fhtctl attach --target ' + S.host, 'hi', 200);
    p.say('[ OK ] prompt #' + p.id + ' attached', 'ok', 0);
    p.say('', null, 0);
  }

  /* kind: 'prompt'（普通のプロンプト）| 'port'（ポート総当たり）| 'pass'（パスワード攻撃） */
  function openWin(kind, title) {
    const n = inputs().length;
    if (n >= MAX_WINDOWS) {
      showToast('プロンプトは最大 ' + MAX_WINDOWS + ' 個までです（× で閉じてから開いてください）', 2500);
      return null;
    }
    ensureStarted();
    let w;
    if (kind === 'port') w = new PortScan(nextId++);
    else if (kind === 'pass') w = new PassCrack(nextId++);
    else {
      w = new Prompt(nextId++,
        title || unusedFrom(C.windowTitles, wins.map((q) => q.title)),
        unusedFrom(C.hosts, inputs().map((q) => q.host)));
    }
    addWin(w);

    const tool = w.kind !== 'prompt';
    const W = el.desk.clientWidth;
    const H = el.desk.clientHeight;
    const narrow = W < 640;
    const ww = narrow ? Math.round(W * 0.94) : Math.round(Math.min(tool ? 600 : 640, W * 0.55));
    const hh = narrow ? Math.round(H * (tool ? 0.52 : 0.48)) : Math.round(Math.min(tool ? 440 : 420, H * 0.6));
    w.win.style.width = ww + 'px';
    w.win.style.height = hh + 'px';
    const k = (n - 1) % 5; // 少しずつずらして重ねる
    w.x = narrow ? (W - ww) / 2 : W * 0.12 + k * 36;
    w.y = (narrow ? H * 0.34 : H * 0.08) + k * 30;
    w.clampToDesk();
    w.measure();
    focusWin(w);
    if (tool) w.newRun(now());
    else greet(w);
    updateChrome();
    schedule();
    return w;
  }

  function placeFolder() {
    const W = el.desk.clientWidth;
    const w = Math.min(W - 16, 336);
    folder.win.style.width = w + 'px';
    // スマホでは上に置く（プロンプトの新しい行は下に出るので、そこを隠さない）
    folder.x = W < 640 ? (W - w) / 2 : W - w - 16;
    folder.y = W < 640 ? 8 : 16;
    folder.clampToDesk();
  }
  function openFolder(focusIt) {
    if (!folder) {
      folder = addWin(new Folder());
      placeFolder();
    }
    if (focusIt) focusWin(folder);
    else raise(folder);
    updateChrome();
  }

  function closeWin(w) {
    if (w.kind === 'prompt' && wins.filter((x) => x.kind === 'prompt').length <= 1) return;
    wins.splice(wins.indexOf(w), 1);
    if (w.ro) w.ro.disconnect();
    w.win.remove();
    if (w === folder) folder = null;
    // 最終段階の途中で閉じたら、次のキーで選択中のプロンプトからやり直す
    if (S.finalePrompt === w) { S.finaleQueued = false; S.finalePrompt = null; }
    if (lastInput === w) lastInput = topWin((x) => x.input);
    if (focused === w) {
      focused = null;
      focusWin(topWin((x) => x.input));
    }
    updateChrome();
  }

  /* ---------- ドラッグで移動 ---------- */

  function startDrag(w, e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('button')) return;
    focusWin(w);
    const desk = el.desk.getBoundingClientRect();
    if (w.max) {
      // 最大化中にドラッグしたら、元の大きさに戻してポインターの下に持ってくる
      const r = w.win.getBoundingClientRect();
      const rx = (e.clientX - r.left) / r.width;
      w.setMax(false);
      w.x = e.clientX - desk.left - w.win.offsetWidth * rx;
      w.y = e.clientY - desk.top - 16;
      w.clampToDesk();
    }
    const offX = e.clientX - desk.left - w.x;
    const offY = e.clientY - desk.top - w.y;
    const bar = w.bar;
    try { bar.setPointerCapture(e.pointerId); } catch (err) { /* 古いブラウザ */ }
    w.win.classList.add('is-dragging');

    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      w.x = ev.clientX - desk.left - offX;
      w.y = ev.clientY - desk.top - offY;
      w.clampToDesk();
    };
    const end = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', end);
      bar.removeEventListener('pointercancel', end);
      w.win.classList.remove('is-dragging');
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  }

  /* ================= 起動・終了 ================= */

  function boot(p) {
    p.say('FHT-OS 0.9.1 LTS — tty0', 'hi', 120);
    if (!S.booted) {
      // 免責表示は最初のログインのときだけ出す
      S.booted = true;
      p.say('NOTICE: これはジョークサイトです。実際の通信・ハッキングは一切行っていません。', 'warn', 400);
    }
    p.say('[ OK ] Loading kernel modules (' + randInt(30, 60) + ')', 'ok', 90);
    p.say('[ OK ] Mounting encrypted volume /dev/mapper/vault0', 'ok', 90);
    p.say('[ OK ] Started ' + randInt(64, 256) + ' worker threads', 'ok', 90);
    p.say('[ .. ] Resolving ' + S.host + ' -> ' + ip(), null, 220);
    p.say('[ OK ] Connected to ' + S.host, 'ok', 120);
    p.say('Session ready. キーを叩き続けてください。', null, 200);
    p.say('', null, 0);
  }

  function resetSession() {
    S.keys = 0;
    S.nextEventAt = randInt(22, 36);
    S.lastEvent = '';
    S.finaleQueued = false;
    S.finalePrompt = null;
    S.free = false;
    S.ts = Math.random() * 3;
    S.typed = '';
    S.shownKeys = -1;
    S.t0 = now();
    for (const w of inputs()) w.reset();
  }

  function start() {
    S.started = true;
    el.start.hidden = true;
    resetSession();
    boot(promptFor(focused));
    schedule();
  }
  function ensureStarted() { if (!S.started) start(); }

  function startFinale(p) {
    S.finaleQueued = true;
    S.finalePrompt = p;
    if (focused !== p) focusWin(p); // 自動で動く窓を選んでいたときも、最終段階が見えるように
    p.say('', null, 0);
    p.say(' FINAL STAGE ', 'sys', 250);
    p.enqueue(progressEvent(p, 'Taking over ' + S.host, 3200, () => {
      p.say('[+] root access acquired', 'ok', 200);
      p.say(' MISSION COMPLETE ', 'sys', 600);
      p.enqueue({ fn: showEnding });
    }));
  }

  function showEnding() {
    hideAlert();
    // 最終段階の前に溜まっていた文字を、エンディングの後ろに出さない
    for (const w of inputs()) w.pending = 0;
    el.endKeys.textContent = S.keys.toLocaleString('ja-JP') + ' 回';
    el.endTime.textContent = mmss(now() - S.t0);
    el.ending.hidden = false;
    S.endShownAt = now();
    // 連打の勢いでボタンを押してしまわないように、少しだけ押せなくする
    el.btnRestart.disabled = el.btnContinue.disabled = true;
    setTimeout(() => { el.btnRestart.disabled = el.btnContinue.disabled = false; }, 900);
    Sound.play('complete');
    if (Auto.on) S.autoRestartTimer = setTimeout(restart, 7000);
  }
  function endingReady() { return now() - S.endShownAt > 900; }

  /* もう一度: 窓の配置はそのままで、中身だけ新しくする */
  function restart() {
    clearTimeout(S.autoRestartTimer);
    hideAlert();
    el.ending.hidden = true;
    S.host = unusedFrom(C.targetHosts, [S.host]);
    S.started = true;
    el.start.hidden = true;
    resetSession();
    const main = promptFor(focused);
    for (const w of wins) if (w.kind === 'prompt' && w !== main) greet(w);
    boot(main);
    schedule();
  }

  function continueFree() {
    clearTimeout(S.autoRestartTimer);
    el.ending.hidden = true;
    S.free = true;
    S.finaleQueued = false; // ランダム演出は続ける（エンディングは二度出さない）
    S.finalePrompt = null;
    promptFor(focused).say('-- free mode: 好きなだけ叩いてください --', 'dim', 0);
    schedule();
  }

  /* ================= 入力 ================= */

  /* 1 回の入力（キー・タップ・オート）を、選択中の窓に出す */
  function press(kind, auto) {
    if (!el.ending.hidden) {
      if (kind === 'enter' && endingReady()) restart();
      return;
    }
    if (!S.started) { start(); return; }

    const p = inputTarget(!auto); // オートのときは、フォルダを見ている人の邪魔をしない
    S.keys++;
    Sound.blip();

    if (p.kind !== 'prompt') {
      p.key(kind);                        // 自動で動く窓は、キーを叩くと速く進む
    } else if (p.active) {
      p.active.key();                     // 演出中はキーで演出が速く進む
    } else if (p.queue.length) {
      p.queueReadyAt = 0;                 // 待ち時間を飛ばす
    } else if (kind === 'enter') {
      p.finishLine();
      p.enqueueLogs(randInt(2, 4));
    } else {
      const sp = SPEEDS[settings.speed];
      p.pending = Math.min(p.pending + randInt(sp.min, sp.max), 4000);
    }
    if (kind === 'enter') queueAuth(p);   // 演出中に押しても、終わったあとに判定する
    maybeEvent(p);
    schedule();
  }

  function onEscape() {
    if (!el.shareMenu.hidden) {
      // メニューの中にフォーカスがあったときは、共有ボタンに戻す（キーボードで操作している人のため）
      Share.close(el.shareMenu.contains(document.activeElement));
      return;
    }
    if (!el.ending.hidden) { if (endingReady()) continueFree(); return; }
    if (!el.alert.hidden) { hideAlert(); return; }
    if (Auto.on) { Auto.set(false); renderButtons(); }
  }

  /* 何もしないキー（押しても出力しない、ブラウザの動作も止めない） */
  const PASS_KEYS = new Set([
    'Shift', 'Control', 'Meta', 'OS', 'Hyper', 'Super', 'Fn', 'FnLock',
    'ContextMenu', 'NumLock', 'ScrollLock', 'Pause', 'PrintScreen', 'Insert',
    'AudioVolumeUp', 'AudioVolumeDown', 'AudioVolumeMute',
    'MediaPlayPause', 'MediaTrackNext', 'MediaTrackPrevious', 'MediaStop',
    'BrowserBack', 'BrowserForward', 'BrowserRefresh', 'BrowserHome'
  ]);

  /*
   * CapsLock は OS によってイベントの出方が違う。
   * - Windows など: 押すたびに keydown → keyup
   * - macOS: ON になるとき keydown、OFF になるとき keyup だけ
   * そこで「CapsLock の状態が変わったら 1 回」と数え、状態が読めない環境では
   * keydown → keyup の組を 1 回と数える。
   */
  let capsState = null;
  let capsPending = false;
  function onCaps(e) {
    const st = e.getModifierState ? e.getModifierState('CapsLock') : null;
    const changed = st !== null && capsState !== null && st !== capsState;
    if (e.type === 'keydown') {
      if (st === null || capsState === null || changed) { capsTriple(e.timeStamp); capsPending = false; }
      else capsPending = true; // まだ状態が変わっていない → keyup で判断する
    } else {
      if (changed || capsPending) capsTriple(e.timeStamp);
      capsPending = false;
    }
    if (st !== null) capsState = st;
  }

  function isControl(node) {
    return node && node !== document.body && node !== el.kbd &&
      /^(BUTTON|A|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(node.tagName);
  }

  function onKeyDown(e) {
    const k = e.key;

    // IME が ON のとき、Android のソフトキーボードなど
    if (e.isComposing || k === 'Process' || k === 'Unidentified' || e.keyCode === 229) {
      S.lastKeyAt = now();
      press('key');
      return; // 変換の邪魔をしないよう preventDefault しない
    }
    if (k === 'Escape') { if (!e.repeat) onEscape(); return; }
    if (k === 'Alt') {
      e.preventDefault(); // Firefox などでメニューバーが出ないように
      if (!e.repeat) altTriple(e.timeStamp);
      return;
    }
    if (k === 'CapsLock') { if (!e.repeat) onCaps(e); return; }
    if (e.getModifierState) capsState = e.getModifierState('CapsLock');

    // ブラウザや OS のショートカットは邪魔しない（AltGr での文字入力は除く）
    const altGr = e.getModifierState && e.getModifierState('AltGraph');
    if ((e.ctrlKey || e.metaKey || e.altKey) && !altGr) return;
    if (PASS_KEYS.has(k) || /^F\d{1,2}$/.test(k)) return;

    // ボタンにフォーカスがあるときは、Tab / Enter / Space を本来の動作に任せる
    if (isControl(document.activeElement) && (k === 'Tab' || k === 'Enter' || k === ' ')) return;
    // Shift+Tab は操作ボタンへ移動するための逃げ道として残す
    if (k === 'Tab' && e.shiftKey) return;

    e.preventDefault(); // スクロール、ページ内検索、Tab でのフォーカス移動などを止める
    Share.close();      // 共有メニューを開いたまま叩き始めたら閉じる
    if (k === 'Tab') {
      // 押しっぱなしで窓の光る枠が激しく切り替わらないよう、長押しの連続入力は無視する
      if (!S.started) start();
      else if (!e.repeat && el.ending.hidden) cycleWin();
      return;
    }
    S.lastKeyAt = now();
    if (!el.ending.hidden) {
      if (k === 'Enter') press('enter');
      return;
    }
    if (k.length === 1 && S.started) trackTyped(k);
    press(k === 'Enter' ? 'enter' : 'key');
  }

  function onKeyUp(e) {
    if (e.key === 'Alt') e.preventDefault();
    else if (e.key === 'CapsLock') onCaps(e);
  }

  /* ---------- タップ・クリック ---------- */

  function onScreenPointer(e, count) {
    const tgt = e.target;
    if (tgt.closest && tgt.closest('button, .ending')) return;
    e.preventDefault(); // フォーカスを動かさない（キーボードを出したままにする）
    if (!el.alert.hidden) { hideAlert(); return; }
    if (!S.started) { press('key'); return; }
    const winEl = tgt.closest && tgt.closest('.win');
    if (winEl) {
      if (tgt.closest('.win__bar')) return;            // ドラッグは startDrag が受け持つ
      const w = winOf.get(winEl);
      // フォルダは選ぶだけ。ほかの窓も、1 回目のクリックは選ぶだけ
      if (w && (!w.input || w !== focused)) { focusWin(w); return; }
    }
    for (let i = 0; i < count; i++) press('key');
  }

  /* 右下の角（大きさを変えるつまみ）を押したときはブラウザに任せる */
  function onResizeGrip(e) {
    const winEl = e.target.closest && e.target.closest('.win');
    if (!winEl || winEl.classList.contains('is-max')) return false;
    const r = winEl.getBoundingClientRect();
    if (e.clientX < r.right - 18 || e.clientY < r.bottom - 18) return false;
    const w = winOf.get(winEl);
    focusWin(w);
    // 大きさを変え終わったら、画面からはみ出していないか確かめる
    window.addEventListener('mouseup', () => w.clampToDesk(), { once: true });
    return true;
  }

  /* ---------- スマホの見えない入力欄 ---------- */

  function onKbdInput(e) {
    // keydown で処理済みなら二重に数えない
    if (now() - S.lastKeyAt > 80) press('key');
    if (!e.isComposing) el.kbd.value = '';
  }

  /* ================= 描画ループ ================= */

  let rafId = 0;
  function schedule() {
    if (!rafId) rafId = requestAnimationFrame(frame);
  }

  function frame(t) {
    rafId = 0;
    let busy = false;
    for (const w of wins) {
      if (w.busy() && w.step(t)) busy = true;
    }
    updateStatus();
    if (busy) schedule();
  }

  function updateStatus() {
    if (S.shownKeys === S.keys) return;
    S.shownKeys = S.keys;
    const pct = Math.min(1, S.keys / GOAL);
    el.stKeys.textContent = String(S.keys);
    el.stPct.textContent = Math.floor(pct * 100) + '%';
    el.stFill.style.transform = 'scaleX(' + pct + ')';
  }

  /* ================= 効果音（Web Audio で合成。初期状態は OFF） ================= */

  const Sound = {
    ctx: null,
    on: false,
    last: 0,
    enable() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    },
    set(v) {
      if (v && !this.enable()) return;
      this.on = v;
    },
    beep(freq, dur, type, vol, delay) {
      const c = this.ctx;
      const t = c.currentTime + (delay || 0);
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    blip() {
      if (!this.on) return;
      const t = this.ctx.currentTime;
      if (t - this.last < 0.03) return;
      this.last = t;
      this.beep(900 + rand(1400), 0.03, 'square', 0.02);
    },
    play(kind) {
      if (!this.on) return;
      if (kind === 'success') {
        this.beep(880, 0.12, 'sine', 0.08);
        this.beep(1320, 0.18, 'sine', 0.08, 0.12);
      } else if (kind === 'denied') {
        this.beep(220, 0.18, 'sawtooth', 0.05);
        this.beep(165, 0.26, 'sawtooth', 0.05, 0.18);
      } else if (kind === 'complete') {
        [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.16, 'triangle', 0.08, i * 0.11));
      } else if (kind === 'ok') {
        this.beep(1200, 0.06, 'sine', 0.04);
      }
    }
  };

  /* ================= 背景の文字の雨（canvas、低負荷） ================= */

  const Rain = {
    on: false,
    raf: 0,
    last: 0,
    fs: 16,
    w: 0, h: 0, cols: 0,
    drops: [],
    color: '#3dff7f',
    chars: '0123456789abcdef<>/{}[]=+*#',
    ctx: null,
    set(v) {
      this.on = v;
      el.rain.hidden = !v;
      if (v) {
        if (!this.ctx) this.ctx = el.rain.getContext('2d');
        this.resize();
        if (!this.raf) this.loop();
      } else if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
    },
    resize() {
      if (!this.on) return;
      const r = el.rain.getBoundingClientRect();
      this.w = el.rain.width = Math.max(1, Math.round(r.width));
      this.h = el.rain.height = Math.max(1, Math.round(r.height));
      this.cols = Math.ceil(this.w / this.fs);
      this.drops = [];
      for (let i = 0; i < this.cols; i++) this.drops.push(-rand(Math.ceil(this.h / this.fs)));
      this.updateColor();
    },
    updateColor() {
      const c = getComputedStyle(document.documentElement).getPropertyValue('--fg').trim();
      if (c) this.color = c;
    },
    loop() {
      this.raf = requestAnimationFrame((t) => this.frame(t));
    },
    frame(t) {
      this.loop();
      if (t - this.last < 66) return; // 約 15fps に抑える
      this.last = t;
      const c = this.ctx;
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = 'rgba(0, 0, 0, 0.14)';
      c.fillRect(0, 0, this.w, this.h);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = this.color;
      c.font = this.fs + 'px monospace';
      for (let i = 0; i < this.cols; i++) {
        const y = this.drops[i] * this.fs;
        if (y > 0) c.fillText(this.chars.charAt(rand(this.chars.length)), i * this.fs, y);
        if (y > this.h && Math.random() > 0.97) this.drops[i] = -rand(12);
        this.drops[i]++;
      }
    }
  };

  /* ================= オートモード ================= */

  const Auto = {
    on: false,
    timer: 0,
    set(v) {
      this.on = v;
      clearTimeout(this.timer);
      if (!v) { clearTimeout(S.autoRestartTimer); return; }
      ensureStarted();
      this.loop();
    },
    loop() {
      this.timer = setTimeout(() => {
        if (!this.on) return;
        if (el.ending.hidden) press(chance(0.01) ? 'enter' : 'key', true);
        this.loop();
      }, randInt(55, 125));
    }
  };

  /* ================= 全画面 ================= */

  const root = document.documentElement;
  const canFullscreen = !!(root.requestFullscreen || root.webkitRequestFullscreen) &&
    (document.fullscreenEnabled !== false) && (document.webkitFullscreenEnabled !== false);
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  function toggleFullscreen() {
    let p;
    if (fsElement()) p = (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    if (p && p.catch) p.catch(() => {});
  }

  /* ================= 共有（URL のコピー・X・Instagram） ================= */

  /*
   * ページ自体はどこにも通信しない。X はボタンを押したときに投稿画面を新しいタブで開くだけ。
   * Instagram には URL を投稿する仕組みがないので、OGP 画像を端末の共有メニューに渡す
   * （PC では画像を保存する）。どちらの場合も URL はクリップボードにコピーしておく。
   */
  function copyText(text) {
    const legacy = () => {
      const ta = document.createElement('textarea');
      ta.className = 'copybuf';
      ta.value = text;
      ta.setAttribute('readonly', '');
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { /* 使えないブラウザ */ }
      ta.remove();
      return ok;
    };
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true, legacy);
    }
    return Promise.resolve(legacy());
  }

  const Share = {
    url: '',
    text: 'キーを叩くだけで映画のハッカー気分になれるジョークサイト',
    file: null,       // 共有メニューに渡す画像（スマホ用）
    preparing: null,
    init() {
      // 共有する URL は og:url から取る（file:// や手元のサーバーで開いていても、公開 URL を共有する）
      const meta = document.querySelector('meta[property="og:url"]');
      this.url = (meta && meta.content) || location.href;
      el.shareX.href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(this.text) +
        '&url=' + encodeURIComponent(this.url);
    },
    isOpen() { return !el.shareMenu.hidden; },
    open(byKey) {
      el.shareMenu.hidden = false;
      el.btnShare.setAttribute('aria-expanded', 'true');
      this.prepareFile(); // Instagram を押す前に画像を用意しておく（押してから待つと共有メニューが開けない端末がある）
      if (byKey) el.shareCopy.focus();
    },
    close(returnFocus) {
      if (el.shareMenu.hidden) return;
      el.shareMenu.hidden = true;
      el.btnShare.setAttribute('aria-expanded', 'false');
      if (returnFocus) el.btnShare.focus();
    },
    /* OGP 画像を File にする。通信は使わず（CSP で禁止している）、同じサイトの画像を canvas 経由で読む */
    prepareFile() {
      if (this.preparing) return this.preparing;
      this.preparing = new Promise((resolve) => {
        if (!window.File || !navigator.canShare) { resolve(null); return; }
        const img = new Image();
        img.onload = () => {
          try {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            c.toBlob((blob) => {
              if (!blob) { resolve(null); return; }
              const f = new File([blob], 'fake-hacker-terminal.jpg', { type: 'image/jpeg' });
              resolve(navigator.canShare({ files: [f] }) ? f : null);
            }, 'image/jpeg', 0.92);
          } catch (err) {
            resolve(null); // file:// で開いているときなど
          }
        };
        img.onerror = () => resolve(null);
        img.src = 'ogp.jpg';
      }).then((f) => { this.file = f; return f; });
      return this.preparing;
    },
    copy() {
      copyText(this.url).then((ok) => {
        showToast(ok ? 'URL をコピーしました' : 'コピーできませんでした。URL: ' + this.url, ok ? 2500 : 6000);
      });
      this.close();
    },
    saveImage() {
      const a = document.createElement('a');
      a.href = 'ogp.jpg';
      a.download = 'fake-hacker-terminal.jpg';
      // 保存できない環境（file:// など）では、遊んでいる画面を置き換えずに新しいタブで画像を開く
      a.target = '_blank';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    instagram() {
      const copied = copyText(this.url);
      const touch = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
      if (touch && this.file) {
        // 押した直後に呼ばないと共有メニューが開けないので、ここでは待たない
        navigator.share({ files: [this.file] }).catch((err) => {
          if (err && err.name !== 'AbortError') this.saveImage();
        });
        showToast('共有メニューで Instagram を選んでください。URL はコピー済みなので、キャプションに貼り付けられます', 6000);
      } else {
        this.saveImage();
        copied.then((ok) => {
          showToast(ok
            ? '画像を保存し、URL をコピーしました。Instagram のアプリで画像を投稿し、URL を貼り付けてください'
            : '画像を保存しました。Instagram のアプリで画像を投稿してください', 6000);
        });
      }
      this.close();
    }
  };

  /* ================= 上のバーのボタン ================= */

  function setState(btn, text) {
    btn.querySelector('.btn__state').textContent = text;
  }
  function setToggle(btn, on) {
    setState(btn, on ? 'ON' : 'OFF');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function renderButtons() {
    setToggle(el.btnAuto, Auto.on);
    setToggle(el.btnSound, Sound.on);
    setToggle(el.btnRain, Rain.on);
    setState(el.btnTheme, THEMES[settings.theme].label);
    setState(el.btnSpeed, SPEEDS[settings.speed].label);
    el.btnFull.textContent = fsElement() ? '全画面を解除' : '全画面';
  }
  function applyTheme() {
    root.setAttribute('data-theme', THEMES[settings.theme].id);
    Rain.updateColor();
  }

  function onButton(btn, fn) {
    btn.addEventListener('click', (e) => {
      fn();
      renderButtons();
      // マウスで押したあとはフォーカスを外す（次の Space でまた押されないように）
      if (e.detail > 0 && document.activeElement === btn) btn.blur();
    });
  }

  /* ================= 初期化 ================= */

  function init() {
    S.host = pick(C.targetHosts);

    // 最初のプロンプトは画面いっぱいに広げておく（ドラッグすると元の大きさに戻る）
    const main = addWin(new Prompt(nextId++, 'Main Console', S.host));
    const W = el.desk.clientWidth;
    const H = el.desk.clientHeight;
    main.win.style.width = Math.round(W * 0.7) + 'px';
    main.win.style.height = Math.round(H * 0.7) + 'px';
    main.x = W * 0.04;
    main.y = H * 0.05;
    main.applyPos();
    main.setMax(true);
    focusWin(main);
    main.measure();
    openFolder(false); // フォルダは最初から開いておく（選択はしない）

    onButton(el.btnNew, () => openWin('prompt'));
    onButton(el.btnFolder, () => { ensureStarted(); openFolder(true); });
    onButton(el.btnAuto, () => Auto.set(!Auto.on));
    onButton(el.btnSound, () => { Sound.set(!Sound.on); if (Sound.on) Sound.play('ok'); });
    onButton(el.btnRain, () => Rain.set(!Rain.on));
    onButton(el.btnTheme, () => {
      settings.theme = (settings.theme + 1) % THEMES.length;
      applyTheme();
    });
    onButton(el.btnSpeed, () => { settings.speed = (settings.speed + 1) % SPEEDS.length; });
    onButton(el.btnFull, toggleFullscreen);
    onButton(el.btnKbd, () => {
      if (document.activeElement === el.kbd) el.kbd.blur();
      else el.kbd.focus();
    });
    Share.init();
    el.btnShare.addEventListener('click', (e) => {
      if (Share.isOpen()) Share.close();
      else Share.open(e.detail === 0); // キーボードで開いたら、最初の項目にフォーカスを移す
      if (e.detail > 0) el.btnShare.blur();
    });
    el.shareCopy.addEventListener('click', () => Share.copy());
    el.shareInsta.addEventListener('click', () => Share.instagram());
    el.shareX.addEventListener('click', () => setTimeout(() => Share.close(), 0));
    // メニューの外を押したら閉じる
    document.addEventListener('pointerdown', (e) => {
      if (Share.isOpen() && !el.shareMenu.contains(e.target) && !el.btnShare.contains(e.target)) Share.close();
    }, true);
    el.btnRestart.addEventListener('click', () => { if (endingReady()) restart(); });
    el.btnContinue.addEventListener('click', () => { if (endingReady()) continueFree(); });
    if (!canFullscreen) el.btnFull.hidden = true;
    const onFullscreenChange = () => {
      renderButtons();
      if (fsElement()) showToast('全画面表示中 — Esc で戻れます', 3500);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    el.screen.addEventListener('touchstart', (e) => {
      onScreenPointer(e, e.changedTouches ? e.changedTouches.length : 1);
    }, { passive: false });
    el.screen.addEventListener('mousedown', (e) => {
      if (e.button === 0 && !onResizeGrip(e)) onScreenPointer(e, 1);
    });

    el.kbd.addEventListener('input', onKbdInput);
    el.kbd.addEventListener('compositionend', () => {
      setTimeout(() => { el.kbd.value = ''; }, 0);
    });

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        for (const w of wins) { w.clampToDesk(); w.measure(); }
        Rain.resize();
      }, 150);
    });

    Rain.set(!REDUCED_MOTION);
    renderButtons();
    updateStatus();

    // テスト用の小さな窓口（外部には何も送らない）
    window.FHT = {
      state: S,
      press: press,
      prompts: () => inputs().length,
      kinds: () => wins.map((w) => w.kind),
      focused: () => focused,
      focusedId: () => focused.id,
      focusedKind: () => focused.kind,
      busy: () => wins.some((w) => w.kind === 'prompt' && w.busy()),
      lines: () => (focused.out ? focused.out.childElementCount : 0),
      share: Share
    };
  }

  init();
})();
