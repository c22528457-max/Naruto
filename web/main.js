/* 忍界生存战 v3.7.3 —— 全平台入口与输入（触摸/鼠标摇杆 + 键盘 + 奥义/樱花跃/小技能拖动） */
(function () {
  'use strict';
  // 如果依赖脚本没加载好（例如网络中断/缓存错乱），先给出可读提示而不是直接抛错
  if (!window.NarutoCore || !window.NarutoRender) {
    var el = document.getElementById('err');
    if (el) { el.style.display = 'block'; el.textContent = '游戏脚本未加载完整，请刷新页面重试'; }
    return;
  }
  var C = window.NarutoCore, R = window.NarutoRender, CFG = C.CONFIG, W = CFG.W, H = CFG.H;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var view = { scale: 1, ox: 0, oy: 0, dpr: 1, cssW: W, cssH: H };

  var state = { screen: 'level', hero: 'naruto', level: 0, g: null };
  var keys = {};
  var joy = { active: false, id: null, cx: 0, cy: 0, dx: 0, dy: 0 };
  // 春野樱「樱花跃」拖动瞄准状态（世界坐标）
  var sakuraAim = { active: false, id: null, cx: 0, cy: 0, dx: 0, dy: 0 };
  // 鸣人（方向）/佐助（选定落点）/小樱（方向）奥义拖动瞄准状态
  var ultAim = { active: false, id: null, cx: 0, cy: 0, dx: 0, dy: 0 };
  // 佐助小技能「火遁·豪火球」拖动瞄准状态（世界坐标）
  var miniAim = { active: false, id: null, cx: 0, cy: 0, dx: 0, dy: 0 };
  var madaraUltPress={active:false,id:null,started:0,fired:false};
  var attackHeld = false, skillHeld = false;  // 已废弃：攻击/奥义改为自动，保留变量避免其它引用报错
  var lastT = 0;

  /* ---------------- 视口 ---------------- */

  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    // iOS Safari 的地址栏收缩/弹出用 visualViewport 更准确；其余浏览器回退 innerWidth/Height。
    var vv = window.visualViewport;
    var cw = vv ? vv.width : window.innerWidth, ch = vv ? vv.height : window.innerHeight;
    if (!cw || !ch) { cw = window.innerWidth; ch = window.innerHeight; }
    var scale = Math.min(cw / W, ch / H);
    var ox = Math.round((cw - W * scale) / 2);
    var oy = Math.round((ch - H * scale) / 2);
    view.scale = scale; view.ox = ox; view.oy = oy; view.dpr = dpr;
    view.cssW = cw; view.cssH = ch;
    R.setView(view);   // 关键：让 toWorld 使用与绘制一致的缩放
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 60); setTimeout(resize, 240); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  resize();

  /* ---------------- 游戏控制 ---------------- */

  function startGame(hero) {
    clearAllAims();
    state.hero = hero;
    state.g = C.createGame(hero);
    state.g.input = { x: 0, y: 0 };
    state.screen = 'play';
    joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
    attackHeld = false; skillHeld = false;
  }

  function backToSelect() {
    clearAllAims();
    state.screen = 'select';
    state.g = null;
  }

  function backToLevel() {
    clearAllAims();
    state.screen = 'level';
    state.g = null;
  }

  // 注意：屏幕坐标 ÷ scale = 世界坐标（不是乘）
  function worldFromEvent(e) {
    var rect = canvas.getBoundingClientRect();
    return R.toWorld(e.clientX - rect.left, e.clientY - rect.top);
  }

  /* ---------------- 输入 ---------------- */

  function clearSakuraAim() {
    sakuraAim.active = false; sakuraAim.id = null; sakuraAim.dx = 0; sakuraAim.dy = 0;
    if (state.g && state.g.sakuraAim) {
      state.g.sakuraAim.active = false; state.g.sakuraAim.dx = 0; state.g.sakuraAim.dy = 0;
    }
  }

  function clearUltAim() {
    ultAim.active = false; ultAim.id = null; ultAim.dx = 0; ultAim.dy = 0;
    if (state.g && state.g.skillAim) {
      state.g.skillAim.active = false; state.g.skillAim.dx = 0; state.g.skillAim.dy = 0;
    }
  }

  function clearMiniAim() {
    miniAim.active = false; miniAim.id = null; miniAim.dx = 0; miniAim.dy = 0;
    if (state.g && state.g.fireballAim) {
      state.g.fireballAim.active = false; state.g.fireballAim.dx = 0; state.g.fireballAim.dy = 0;
    }
  }

  function clearAllAims() {
    clearSakuraAim();
    clearUltAim();
    clearMiniAim();
  }

  function setMiniAimFrom(p) {
    miniAim.dx = p.x - miniAim.cx;
    miniAim.dy = p.y - miniAim.cy;
    if (state.g && state.g.fireballAim) {
      state.g.fireballAim.active = true;
      state.g.fireballAim.dx = miniAim.dx;
      state.g.fireballAim.dy = miniAim.dy;
    }
  }

  function setSakuraAimFrom(p) {
    sakuraAim.dx = p.x - sakuraAim.cx;
    sakuraAim.dy = p.y - sakuraAim.cy;
    if (state.g && state.g.sakuraAim) {
      state.g.sakuraAim.active = true;
      state.g.sakuraAim.dx = sakuraAim.dx;
      state.g.sakuraAim.dy = sakuraAim.dy;
    }
  }

  function setUltAimFrom(p) {
    ultAim.dx = p.x - ultAim.cx;
    ultAim.dy = p.y - ultAim.cy;
    if (state.g && state.g.skillAim) {
      state.g.skillAim.active = true;
      state.g.skillAim.dx = ultAim.dx;
      state.g.skillAim.dy = ultAim.dy;
    }
  }

  function onPointerDown(e) {
    var p = worldFromEvent(e);
    if (state.screen === 'level') {
      var li = R.hitLevel(p);
      if (li === 0) { state.level = 0; state.screen = 'select'; }
      return;
    }
    if (state.screen === 'select') {
      var hero = R.hitHero(p);
      if (hero) startGame(hero);
      return;
    }
    if (state.g && state.g.choosing) {
      // 升级三选一：点卡片选择（坐标已换算成 720x1280 世界坐标，和卡片绘制一致）
      var picked = R.hitUpgrade(p, state.g);
      if (picked) { C.chooseUpgrade(state.g, picked); }
      return;
    }
    if (state.screen === 'over' || state.screen === 'win') {
      // 重新挑战 / 换个忍者
      if (p.y > 740 && p.y < 860) {
        if (p.x < 360) startGame(state.hero);
        else backToSelect();
      }
      return;
    }
    // 战斗中：春野樱的「樱花跃」按钮（按住拖动瞄准，松手释放）
    e.preventDefault();
    if (state.g && state.g.hero === 'sakura' && R.hitCircle(p, R.SKILL_BTN, R.SKILL_BTN.r + 8)) {
      if (state.g.sakuraJumpCd <= 0 && !state.g.sakuraDash && !state.g.sakuraUlt && !sakuraAim.active) {
        sakuraAim.active = true; sakuraAim.id = e.pointerId;
        sakuraAim.cx = p.x; sakuraAim.cy = p.y; sakuraAim.dx = 0; sakuraAim.dy = 0;
        if (state.g.sakuraAim) { state.g.sakuraAim.active = true; state.g.sakuraAim.dx = 0; state.g.sakuraAim.dy = 0; }
      }
      return;
    }
    // v3.7.3 小技能按钮：佐助「火遁·豪火球」（按住拖动瞄准，松手发射）、鸣人「影分身之术」（点击释放）。
    if (state.g && (state.g.hero === 'sasuke' || state.g.hero === 'naruto' || state.g.hero === 'madara') &&
        R.hitCircle(p, R.MINI_BTN, R.MINI_BTN.r + 8)) {
      if (state.g.hero === 'madara') { C.castMadaraMini(state.g);
      } else if (state.g.hero === 'sasuke') {
        if ((state.g.fireballCd || 0) <= 0 && state.g.mode === 'play' && !state.g.choosing && !miniAim.active) {
          miniAim.active = true; miniAim.id = e.pointerId;
          miniAim.cx = p.x; miniAim.cy = p.y; miniAim.dx = 0; miniAim.dy = 0;
          if (state.g.fireballAim) { state.g.fireballAim.active = true; state.g.fireballAim.dx = 0; state.g.fireballAim.dy = 0; }
        }
      } else if ((state.g.shadowCloneCd || 0) <= 0 && state.g.mode === 'play' && !state.g.choosing) {
        C.castShadowClones(state.g);
      }
      return;
    }
    // 斑奥义：短按天碍震星，长按 0.5 秒完全体须佐。
    if(state.g&&state.g.hero==='madara'&&R.hitCircle(p,R.ATTACK_BTN,R.ATTACK_BTN.r+8)){if(state.g.skillCd<=0&&state.g.mode==='play'){madaraUltPress.active=true;madaraUltPress.id=e.pointerId;madaraUltPress.started=Date.now();madaraUltPress.fired=false;}return;}
    // 其余角色奥义。
    if (state.g && R.hitCircle(p, R.ATTACK_BTN, R.ATTACK_BTN.r + 8)) {
      if (C.isDragSkill(state.g.hero)) {
        if (state.g.skillCd <= 0 && !state.g.sakuraDash && !ultAim.active) {
          ultAim.active = true; ultAim.id = e.pointerId;
          ultAim.cx = p.x; ultAim.cy = p.y; ultAim.dx = 0; ultAim.dy = 0;
          if (state.g.skillAim) { state.g.skillAim.active = true; state.g.skillAim.dx = 0; state.g.skillAim.dy = 0; }
        }
      } else if (state.g.skillCd <= 0) {
        C.playerSkill(state.g);
      }
      return;
    }
    // 其余战斗区域：虚拟摇杆（普通攻击仍自动，奥义必须手动释放）
    if (!joy.active && (p.x < 340 || p.y > 880) && p.y > 200) {
      joy.active = true; joy.id = e.pointerId;
      joy.cx = p.x; joy.cy = p.y;
      joy.dx = 0; joy.dy = 0;
      return;
    }
    if (joy.active && e.pointerId === joy.id) { joy.dx = 0; joy.dy = 0; }
  }

  function onPointerMove(e) {
    if (miniAim.active && e.pointerId === miniAim.id) {
      setMiniAimFrom(worldFromEvent(e));
      return;
    }
    if (ultAim.active && e.pointerId === ultAim.id) {
      setUltAimFrom(worldFromEvent(e));
      return;
    }
    if (sakuraAim.active && e.pointerId === sakuraAim.id) {
      setSakuraAimFrom(worldFromEvent(e));
      return;
    }
    if (!joy.active || e.pointerId !== joy.id) return;
    var p = worldFromEvent(e);
    var dx = p.x - joy.cx, dy = p.y - joy.cy;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len > 95) { dx = dx / len * 95; dy = dy / len * 95; }
    joy.dx = dx / 95; joy.dy = dy / 95;
  }

  function onPointerUp(e) {
    if(madaraUltPress.active&&e.pointerId===madaraUltPress.id){var held=Date.now()-madaraUltPress.started;if(state.g&&state.g.hero==='madara'&&state.g.mode==='play'&&!state.g.choosing&&state.g.skillCd<=0&&!madaraUltPress.fired){if(held>=500){C.activateMadaraSusanoo(state.g);}else{C.playerSkill(state.g);}}madaraUltPress.active=false;madaraUltPress.id=null;madaraUltPress.fired=false;return;}
    if (miniAim.active && e.pointerId === miniAim.id) {
      var mup = worldFromEvent(e);
      var mdx = mup.x - miniAim.cx, mdy = mup.y - miniAim.cy;
      var mlen = Math.sqrt(mdx * mdx + mdy * mdy);
      if (mlen >= 24 && state.g && state.g.mode === 'play' && !state.g.choosing && (state.g.fireballCd || 0) <= 0) {
        C.castFireball(state.g, mdx, mdy);
      }
      clearMiniAim();
      return;
    }
    if (ultAim.active && e.pointerId === ultAim.id) {
      var up = worldFromEvent(e);
      var udx = up.x - ultAim.cx, udy = up.y - ultAim.cy;
      var ulen = Math.sqrt(udx * udx + udy * udy);
      if (ulen >= 24 && state.g && state.g.mode === 'play' && !state.g.choosing && state.g.skillCd <= 0) {
        C.playerSkill(state.g, udx, udy);
      }
      clearUltAim();
      return;
    }
    if (sakuraAim.active && e.pointerId === sakuraAim.id) {
      var p = worldFromEvent(e);
      var adx = p.x - sakuraAim.cx, ady = p.y - sakuraAim.cy;
      var alen = Math.sqrt(adx * adx + ady * ady);
      if (alen >= 24 && state.g && state.g.mode === 'play' && !state.g.choosing) {
        C.startSakuraDash(state.g, adx, ady);
      }
      clearSakuraAim();
      return;
    }
    if (e.pointerId === joy.id) {
      joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
    }
  }
  function onPointerCancel(e) {
    if(madaraUltPress.active&&e.pointerId===madaraUltPress.id){madaraUltPress.active=false;madaraUltPress.id=null;madaraUltPress.fired=false;return;}
    if (miniAim.active && e.pointerId === miniAim.id) { clearMiniAim(); return; }
    if (ultAim.active && e.pointerId === ultAim.id) { clearUltAim(); return; }
    if (sakuraAim.active && e.pointerId === sakuraAim.id) { clearSakuraAim(); return; }
    if (e.pointerId === joy.id) {
      joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
    }
  }
  function releaseInputs() {
    keys = {};
    joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
    clearAllAims();
    madaraUltPress.active = false; madaraUltPress.id = null; madaraUltPress.fired = false;
    attackHeld = false; skillHeld = false;
  }
  window.addEventListener('blur', releaseInputs);
  window.addEventListener('pagehide', releaseInputs);
  document.addEventListener('visibilitychange', function () { if (document.hidden) releaseInputs(); });

  canvas.addEventListener('pointerdown', function (e) {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件没有活动指针时忽略 */ }
    onPointerDown(e);
  });
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('lostpointercapture', onPointerCancel);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  // 通用手机手势兼容：阻止 iOS Safari 双指缩放/双击放大，不影响正常点击与拖动摇杆。
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturechange', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });

  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (e.code === 'Enter') {
      if (state.screen === 'level') { state.screen = 'select'; }
      else if (state.screen === 'select') startGame(state.hero);
      else if (state.screen === 'over' || state.screen === 'win') startGame(state.hero);
    }
    if (e.code === 'Escape') backToSelect();
    // v3.7.3 小技能快捷键（PC）：Q 火遁·豪火球（朝最近的敌人）/ 影分身之术
    if (e.code === 'KeyQ' && state.g && state.g.mode === 'play' && !state.g.choosing) {
      if (state.g.hero === 'sasuke') {
        if ((state.g.fireballCd || 0) <= 0) C.castFireball(state.g);
      } else if (state.g.hero === 'naruto') {
        if ((state.g.shadowCloneCd || 0) <= 0) C.castShadowClones(state.g);
      }
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });

  function readInput() {
    var x = joy.active ? joy.dx : 0, y = joy.active ? joy.dy : 0;
    if (keys['KeyA'] || keys['ArrowLeft']) x -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) x += 1;
    if (keys['KeyW'] || keys['ArrowUp']) y -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) y += 1;
    var len = Math.sqrt(x * x + y * y);
    if (len > 1) { x /= len; y /= len; }
    return { x: x, y: y };
  }

  /* ---------------- 主循环 ---------------- */

  function frame(t) {
    if (!lastT) lastT = t;
    var dt = Math.min(0.05, (t - lastT) / 1000);
    lastT = t;
    R.setAnimTime(t / 1000);

    if (state.screen === 'play' && state.g) {
      var g = state.g;
      g.input = readInput();
      g.joy = joy.active
        ? { active: true, x: joy.cx, y: joy.cy, dx: joy.dx, dy: joy.dy }
        : { active: false, x: R.JOY_CENTER.x, y: R.JOY_CENTER.y, dx: 0, dy: 0 };
      // 斑奥义长按达到 0.5 秒立即变身，不依赖松手事件，兼容 Android WebView 指针取消。
      if (madaraUltPress.active && !madaraUltPress.fired && Date.now() - madaraUltPress.started >= 500 &&
          g.hero === 'madara' && g.mode === 'play' && !g.choosing && g.skillCd <= 0) {
        madaraUltPress.fired = true;
        C.activateMadaraSusanoo(g);
      }
      // 卡牌选择界面打开时，冻结世界；键盘 1/2/3 也可选
      if (g.choosing) {
        if (sakuraAim.active || ultAim.active) clearAllAims();
        if (keys['Digit1'] && g.choices[0]) { C.chooseUpgrade(g, g.choices[0].id); keys['Digit1'] = false; }
        else if (keys['Digit2'] && g.choices[1]) { C.chooseUpgrade(g, g.choices[1].id); keys['Digit2'] = false; }
        else if (keys['Digit3'] && g.choices[2]) { C.chooseUpgrade(g, g.choices[2].id); keys['Digit3'] = false; }
      }
      C.update(g, dt);
      if (g.mode === 'over') { if (sakuraAim.active || ultAim.active) clearAllAims(); state.screen = 'over'; }
      else if (g.mode === 'win') { if (sakuraAim.active || ultAim.active) clearAllAims(); state.screen = 'win'; }
    } else if (state.g) {
      C.update(state.g, dt);  // 让横幅淡出等
    }

    draw();
    requestAnimationFrame(frame);
  }

  function draw() {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#0d1418';
    ctx.fillRect(0, 0, view.cssW, view.cssH);
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();

    if (state.screen === 'level') {
      R.drawLevelSelect(ctx);
    } else if (state.screen === 'select') {
      R.drawSelect(ctx);
    } else if (state.g) {
      var g = state.g;
      R.drawPlay(ctx, g);   // drawPlay 内部已用当前镜头绘制滚动地图背景
      R.drawHud(ctx, g);
      if (state.screen === 'over') R.drawOver(ctx, g, false);
      else if (state.screen === 'win') R.drawOver(ctx, g, true);
      else if (g.choosing) R.drawLevelUp(ctx, g);
    }
    ctx.restore();
  }

  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    resize();
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') boot();
  window.addEventListener('load', boot);

  // 暴露给调试/自动化测试
  window.__game = {
    start: startGame, back: backToSelect, backToLevel: backToLevel,
    getState: function () { return state; },
    getView: function () { return view; },
    dbgAttack: function () { return state.g ? C.playerAttack(state.g) : false; },
    dbgSkill: function (dx, dy) { return state.g ? C.playerSkill(state.g, dx, dy) : false; },
    dbgSetTime: function (t) { if (state.g) { state.g.time = t; state.g.nextPainAt = Math.ceil((t + 1) / 60) * 60; } }
  };
})();
