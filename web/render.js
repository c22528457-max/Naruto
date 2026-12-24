/* 忍界生存战 —— Canvas 渲染（与 Godot 版同一套数值与布局） */
(function (root) {
  'use strict';

  var C = root.NarutoCore;
  var CFG = C.CONFIG, W = CFG.W, H = CFG.H;
  var FONT = '"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei","Heiti SC",sans-serif';

  var JOY_CENTER = { x: 170, y: 1070 };
  var ATTACK_BTN = { x: 590, y: 1060, r: 82 };
  var SKILL_BTN = { x: 590, y: 850, r: 82 };
  // v3.7.3：小技能按钮（佐助 火遁·豪火球 / 鸣人 影分身之术）；小樱的樱花跃沿用 SKILL_BTN。
  var MINI_BTN = { x: 430, y: 820, r: 62 };
  var CARD_NARUTO = { x: 55, y: 520, w: 280, h: 180 };
  var CARD_HASHI = { x: 385, y: 520, w: 280, h: 180 };

  var view = { scale: 1, ox: 0, oy: 0, dpr: 1, cssW: W, cssH: H };
  var mapImage = null;
  var mapReady = false;
  var mapChunkImg = [];
  var mapChunkReady = [];
  var mapChunksReady = false;
  // v3.7：佐助奥义「麒麟头」雷电造型（同一张素材也随 Godot 工程打包）。
  var qilinHeadImg = new Image();
  var qilinHeadReady = false;
  qilinHeadImg.onload = function () { qilinHeadReady = true; };
  qilinHeadImg.onerror = function () { qilinHeadReady = false; };
  qilinHeadImg.src = 'assets/fx/qilin_head.png';
  function fxAssetsReady() { return qilinHeadReady === true; }

  // ---------- 精灵图（同人原创素材） ----------
  var SPRITES = {
    naruto: C.HERO_SPRITES.naruto,
    sasuke: C.HERO_SPRITES.sasuke,
    sakura: C.HERO_SPRITES.sakura,
    hashirama: C.HERO_SPRITES.hashirama,
    madara: C.HERO_SPRITES.madara,
    summons: C.SUMMON_SPRITES.map(function (name) {
      return ['assets/sprites/' + name + '_0.png', 'assets/sprites/' + name + '_1.png'];
    })
  };
  var spriteImg = {};     // path -> Image
  var spriteReady = {};
  // 角色立绘（可选）：assets/portraits/<heroId>.png，用户传图后自动显示
  var portraitImg = {};
  var portraitReady = {};
  (function loadPortraits() {
    var ids = ['naruto', 'sasuke', 'sakura', 'hashirama', 'madara'];
    for (var i = 0; i < ids.length; i++) {
      (function (id) {
        var im = new Image();
        im.onload = function () { portraitReady[id] = true; };
        im.onerror = function () { portraitReady[id] = false; };
        im.src = 'assets/portraits/' + id + '.png';
        portraitImg[id] = im;
      })(ids[i]);
    }
  })();
  function portraitCount() {
    var loaded = 0;
    for (var i = 0; i < 5; i++) if (portraitReady[['naruto', 'sasuke', 'sakura', 'hashirama', 'madara'][i]]) loaded++;
    return loaded;
  }
  function loadSprite(path) {
    if (spriteImg[path]) return;
    var im = new Image();
    im.onload = function () { spriteReady[path] = true; };
    im.src = path;
    spriteImg[path] = im;
  }
  (function preload() {
    for (var k in SPRITES) {
      if (k === 'summons') { for (var i = 0; i < SPRITES.summons.length; i++) loadSprite(SPRITES.summons[i][0]), loadSprite(SPRITES.summons[i][1]); }
      else { loadSprite(SPRITES[k].idle); for (var j = 0; j < SPRITES[k].run.length; j++) loadSprite(SPRITES[k].run[j]); }
    }
  })();
  try {
    mapImage = new Image();
    mapImage.onload = function () { mapReady = true; };
    mapImage.src = 'assets/leaf_map.png';
  } catch (e) { mapReady = false; }
  (function loadMapChunks() {
    for (var ci = 0; ci < CFG.MAP_CHUNKS; ci++) {
      (function (idx) {
        var im = new Image();
        im.onload = function () {
          mapChunkReady[idx] = true;
          mapChunksReady = true;
          for (var q = 0; q < CFG.MAP_CHUNKS; q++) if (!mapChunkReady[q]) mapChunksReady = false;
        };
        im.onerror = function () { mapChunkReady[idx] = false; };
        im.src = 'assets/map_chunks/chunk_' + idx + '.png';
        mapChunkImg[idx] = im;
      })(ci);
    }
  })();
  function mapChunkIndex(gx, gy) {
    var n = CFG.MAP_CHUNKS;
    return ((gx * 73856093 + gy * 19349663 + 83492791) % n + n) % n;
  }
  function mapChunkFor(gx, gy) { return mapChunkImg[mapChunkIndex(gx, gy)]; }
  function mapChunkCount() {
    var loaded = 0;
    for (var i = 0; i < CFG.MAP_CHUNKS; i++) if (mapChunkReady[i]) loaded++;
    return loaded;
  }
  function setMapImage(img) { mapImage = img; mapReady = true; }

  function text(ctx, s, x, y, size, color, align, stroke) {
    ctx.font = '700 ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    if (stroke) {
      ctx.lineWidth = Math.max(2, size * 0.18);
      ctx.strokeStyle = stroke;
      ctx.lineJoin = 'round';
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }

  function center(ctx, s, x, y, size, color, stroke) {
    text(ctx, s, x, y, size, color, 'center', stroke);
  }

  // 居中文字并按可视宽度限制左右边界，避免长技能提示被屏幕裁掉。
  function centerFit(ctx, s, x, y, size, color, stroke, left, right) {
    ctx.font = '700 ' + size + 'px ' + FONT;
    var half = ctx.measureText(s).width / 2;
    var cx = Math.max(left + half, Math.min(right - half, x));
    center(ctx, s, cx, y, size, color, stroke);
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------------- 场景 ---------------- */

  var animTime = 0;
  function setAnimTime(t) { animTime = t; }

  // 画一张居中的精灵图（src 尺寸 96，缩放到 r*2.6 左右）
  function drawSprite(ctx, path, x, y, r) {
    var im = spriteImg[path];
    if (im && spriteReady[path]) {
      var sz = r * 2.9;
      ctx.drawImage(im, x - sz / 2, y - sz / 2, sz, sz);
      return true;
    }
    return false;
  }

  // 局内角色立绘：直接复用局外选人卡片的同一张立绘，并按移动方向转身。
  var portraitFacing = {};
  function drawHeroPortrait(ctx, heroId, x, y, moving, dx, dy) {
    var im = portraitImg[heroId];
    if (!im || !portraitReady[heroId]) return false;
    var angle = portraitFacing[heroId] || 0;
    if (moving && (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001)) {
      // 立绘默认头朝上：上=0、右=90°、下=180°、左=-90°。
      angle = Math.atan2(dx, -dy);
      portraitFacing[heroId] = angle;
    }
    var phase = animTime * 14;
    var stride = moving ? Math.sin(phase) : Math.sin(animTime * 3.2) * 0.12;
    var hop = moving ? Math.abs(Math.sin(phase)) * 2.8 : 0;
    var lean = moving ? Math.sin(phase) * 0.045 : 0;
    var squash = moving ? Math.abs(Math.sin(phase)) * 0.035 : 0;
    var w = 68 * (1 + squash);
    var h = 56 * (1 - squash);
    ctx.save();
    ctx.translate(x, y - hop);
    ctx.rotate(angle + lean);
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
    return true;
  }

  // v3.7.8：统一骨架的四向角色模型。头、躯干、手臂、腿始终属于同一身体朝向；
  // 向下为正面、向上为背面、左右为侧面，绝不再单独旋转上半身造成腰部扭折。
  function drawHeroModel(ctx, heroId, x, y, moving, dx, dy) {
    var styles = {
      naruto: { suit:'#ef7b22', suit2:'#ff9a35', dark:'#202b3b', hair:'#f6c928', skin:'#f2c39e', band:'#263e59', metal:'#bfc9d2', accent:'#f7e4ad' },
      sasuke: { suit:'#343d50', suit2:'#536078', dark:'#171d29', hair:'#24232b', skin:'#edc19f', band:'#343e52', metal:'#aab6c7', accent:'#c9d6e9' },
      sakura: { suit:'#d94d79', suit2:'#f07da0', dark:'#304052', hair:'#ed91b0', skin:'#f3c7a7', band:'#8a3d5b', metal:'#c7cbd0', accent:'#ffe1ed' },
      hashirama: { suit:'#526d58', suit2:'#718b68', dark:'#332b27', hair:'#3c302b', skin:'#dca980', band:'#554b43', metal:'#b7b8ae', accent:'#d6c7a6' },
      madara: { suit:'#762b35', suit2:'#a7444c', dark:'#17151b', hair:'#090a10', skin:'#f0d4c4', band:'#30232b', metal:'#c8b9b2', accent:'#d9b66f' }
    };
    var s = styles[heroId] || styles.naruto;
    var dir = 0;
    if (Math.abs(dx) + Math.abs(dy) > 0.05) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    var side = dir === 1 || dir === 3;
    var back = dir === 0;
    var phase = animTime * 13.5;
    var stride = moving ? Math.sin(phase) : 0;
    var lift = moving ? Math.abs(Math.sin(phase)) * 2.2 : 0;
    var bob = moving ? Math.abs(Math.sin(phase * 2)) * 1.15 : Math.sin(animTime * 2.4) * 0.18;
    var facing = dir === 3 ? -1 : 1;
    ctx.save();
    ctx.translate(x, y - bob);
    // 脚下阴影保持在世界平面，不跟随身体转向。
    ctx.fillStyle = 'rgba(0,0,0,.32)';
    ctx.beginPath(); ctx.ellipse(0, 19, 13, 4.2, 0, 0, Math.PI * 2); ctx.fill();

    // 所有肢体都在同一身体局部坐标内：髋部、膝部、脚踝连续摆动。
    function drawLeg(sign, phaseOffset, far) {
      var swing = moving ? Math.sin(phase + phaseOffset) * 0.48 : 0.025;
      var knee = moving ? Math.max(0, Math.sin(phase + phaseOffset)) * 0.28 : 0;
      ctx.save();
      if (side) {
        if (far) ctx.globalAlpha *= 0.48;
        ctx.translate(facing * (far ? -1.5 : 1.5), 5);
        ctx.rotate(swing * facing);
      } else {
        ctx.translate(sign * 4.7, 5);
        ctx.rotate(swing); // 两腿相位相差半周期，不能再按 far 额外反转，否则会同向摆动。
      }
      ctx.lineCap = 'round';
      ctx.strokeStyle = s.dark; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 7); ctx.stroke();
      ctx.translate(0, 7); ctx.rotate(knee);
      ctx.strokeStyle = s.suit; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 7.2); ctx.stroke();
      ctx.fillStyle = '#202631'; ctx.beginPath(); ctx.ellipse(side ? facing * 2.5 : 1, 8, 4.8, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#aeb7c0'; ctx.fillRect(side ? facing * 1.5 : -1.8, 6.8, 3.5, 1.1);
      ctx.restore();
    }
    drawLeg(-1, Math.PI, true);
    drawLeg(1, 0, false);

    // 后侧手臂先画，肩关节与躯干同向，肘部有独立弯曲。
    function drawArm(sign, offset, far) {
      var swing = moving ? Math.sin(phase + offset) * 0.62 : 0.035;
      ctx.save();
      if (far) ctx.globalAlpha *= 0.68;
      ctx.translate(side ? facing * 4.8 : sign * 7.3, -5.5);
      ctx.rotate(swing * (side ? facing : 1));
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = s.dark; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sign * 1.1, 6.5); ctx.stroke();
      ctx.strokeStyle = s.suit2; ctx.lineWidth = 5.1;
      ctx.beginPath(); ctx.moveTo(sign * 1.1, 6.5); ctx.lineTo(sign * 0.4, 12.2); ctx.stroke();
      ctx.fillStyle = s.skin; ctx.beginPath(); ctx.arc(sign * 0.4, 13.4, 2.7, 0, Math.PI * 2); ctx.fill();
      if (heroId === 'madara' && sign < 0) {
        // 左臂写轮眼绷带：交错浅灰缠绕线与红色眼纹护符。
        ctx.strokeStyle = '#c7b9b2'; ctx.lineWidth = 1.45;
        for (var bandI=0; bandI<4; bandI++) {
          ctx.beginPath(); ctx.moveTo(-2.1,4.2+bandI*2); ctx.lineTo(2.0,6.1+bandI*2); ctx.stroke();
        }
        ctx.fillStyle = '#8f1827'; ctx.beginPath(); ctx.arc(0.2,10.8,1.8,0,Math.PI*2); ctx.fill();
        ctx.fillStyle = '#e2c5a0'; ctx.fillRect(-1.5,12.5,1,3); ctx.fillRect(0.2,12.5,1,3);
      }
      ctx.restore();
    }
    drawArm(-1, Math.PI, true);

    // 身体不再做 180° 半身旋转；方向变化由正/背/侧面造型整体表达。
    var bodyW = side ? 11.5 : 17.5;
    ctx.fillStyle = s.dark;
    ctx.beginPath(); ctx.moveTo(-bodyW/2-1, -8); ctx.lineTo(bodyW/2+1, -8); ctx.lineTo(bodyW/2+2, 8); ctx.lineTo(-bodyW/2-2, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.suit;
    ctx.beginPath(); ctx.moveTo(-bodyW/2, -9); ctx.lineTo(bodyW/2, -9); ctx.lineTo(bodyW/2-1, 7); ctx.lineTo(-bodyW/2+1, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.suit2; ctx.fillRect(-bodyW/2+1, -7, bodyW-2, 3);
    ctx.fillStyle = s.dark; ctx.fillRect(-bodyW/2, 4, bodyW, 4);
    // 拉链/胸甲、腰带与角色专属标记。
    if (!back && !side) {
      ctx.strokeStyle = s.accent; ctx.lineWidth = 1.35;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 3); ctx.stroke();
      ctx.fillStyle = s.metal; ctx.fillRect(-1, -5, 2, 1.5);
    } else if (back) {
      ctx.fillStyle = s.dark; ctx.fillRect(-2.5, -5, 5, 7);
      ctx.strokeStyle = s.accent; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, -1.5, 2.1, 0, Math.PI * 2); ctx.stroke();
    }
    if (heroId === 'naruto') {
      ctx.fillStyle = '#f4dfb1'; ctx.fillRect(-bodyW/2+1, -2, 2, 3);
    } else if (heroId === 'sasuke') {
      ctx.fillStyle = '#d8dce4'; ctx.fillRect(-bodyW/2+1, -4, 2, 5);
    } else if (heroId === 'sakura') {
      ctx.fillStyle = '#f6c3d2'; ctx.fillRect(-2, -6, 4, 2);
    } else if (heroId === 'hashirama') {
      ctx.fillStyle = '#463a32'; ctx.fillRect(-bodyW/2-2, -6, 3, 13); ctx.fillRect(bodyW/2-1, -6, 3, 13);
      ctx.strokeStyle = s.accent; ctx.lineWidth = 1; ctx.strokeRect(-bodyW/2+2, -5, bodyW-4, 8);
    } else if (heroId === 'madara') {
      // 深红羽织叠穿黑色战甲，金色滚边沿肩线和下摆走向。
      ctx.fillStyle = '#17151b';
      ctx.fillRect(-bodyW/2-3, -8, 5, 16); ctx.fillRect(bodyW/2-2, -8, 5, 16);
      ctx.fillStyle = '#842d38';
      ctx.beginPath(); ctx.moveTo(-bodyW/2-3,-9); ctx.lineTo(-bodyW/2+2,-11); ctx.lineTo(-2,7); ctx.lineTo(-bodyW/2-2,9); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bodyW/2+3,-9); ctx.lineTo(bodyW/2-2,-11); ctx.lineTo(2,7); ctx.lineTo(bodyW/2+2,9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e0bd72'; ctx.lineWidth = 1.15;
      ctx.beginPath(); ctx.moveTo(-bodyW/2-2,-8); ctx.lineTo(-bodyW/2+1,-5); ctx.lineTo(-2,8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bodyW/2+2,-8); ctx.lineTo(bodyW/2-1,-5); ctx.lineTo(2,8); ctx.stroke();
      ctx.fillStyle = '#11131a'; ctx.fillRect(-bodyW/2+2,-5,bodyW-4,10);
      // 腰带、刀鞘与带日向纹样的原创小挂饰。
      ctx.fillStyle = '#27232b'; ctx.fillRect(-bodyW/2-1,3,bodyW+2,3);
      ctx.fillStyle = '#d4b56d'; ctx.fillRect(3,3,3,2);
      ctx.save(); ctx.translate(side ? facing*5.5 : 8,5); ctx.rotate(-0.22*facing);
      ctx.fillStyle = '#211b20'; ctx.fillRect(-1,-1,3,12);
      ctx.fillStyle = '#d8c18a'; ctx.fillRect(-1,0,3,1.5);
      ctx.fillStyle = '#b9c3cb'; ctx.beginPath(); ctx.moveTo(-0.5,11); ctx.lineTo(1.5,11); ctx.lineTo(0.5,16); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    drawArm(1, 0, false);

    // 斑的后束长发：侧面沿后颈垂落，背面顺着脊背下垂；不随跑步甩成上扬尖刺。
    if (heroId === 'madara' && (side || back)) {
      ctx.save();
      ctx.fillStyle = '#080910';
      ctx.strokeStyle = '#25232d';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      if (side) {
        ctx.moveTo(-facing*1.5, -25);
        ctx.quadraticCurveTo(-facing*9, -22, -facing*10, -14);
        ctx.quadraticCurveTo(-facing*12, -5, -facing*8, 8);
        ctx.quadraticCurveTo(-facing*4, 4, -facing*4, -6);
        ctx.quadraticCurveTo(-facing*5, -17, -facing*1.5, -25);
      } else {
        ctx.moveTo(-3.5, -27);
        ctx.quadraticCurveTo(-7, -19, -6, -9);
        ctx.quadraticCurveTo(-5, 1, 0, 9);
        ctx.quadraticCurveTo(5, 1, 6, -9);
        ctx.quadraticCurveTo(7, -19, 3.5, -27);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#302d37'; ctx.lineWidth = 0.8;
      ctx.beginPath();
      if (side) {
        ctx.moveTo(-facing*3, -20);
        ctx.quadraticCurveTo(-facing*8, -9, -facing*6, 3);
      } else {
        ctx.moveTo(-1, -21); ctx.quadraticCurveTo(-3, -5, 0, 5);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 颈部与头部始终位于肩部上方；向下时看到脸，向上时看到后脑。
    ctx.fillStyle = s.skin; ctx.fillRect(-2.6, -13, 5.2, 5);
    ctx.fillStyle = s.skin;
    ctx.beginPath(); ctx.ellipse(side ? facing * 0.8 : 0, -19, side ? 6.2 : 7.7, 8.1, 0, 0, Math.PI * 2); ctx.fill();
    // 耳朵
    if (!side) { ctx.beginPath(); ctx.arc(-7.2, -18.5, 1.8, 0, Math.PI * 2); ctx.arc(7.2, -18.5, 1.8, 0, Math.PI * 2); ctx.fill(); }
    // 发型轮廓：斑改为贴头的自然长发，不再使用上冲的火焰尖刺。
    ctx.fillStyle = s.hair;
    ctx.beginPath();
    if (heroId === 'naruto') {
      ctx.moveTo(-8,-22); ctx.lineTo(-12,-29); ctx.lineTo(-6,-27); ctx.lineTo(-5,-34);
      ctx.lineTo(0,-29); ctx.lineTo(4,-35); ctx.lineTo(6,-28); ctx.lineTo(12,-31);
      ctx.lineTo(9,-22); ctx.lineTo(7,-14); ctx.lineTo(-7,-14); ctx.closePath();
    } else if (heroId === 'sasuke') {
      ctx.moveTo(-8,-22); ctx.lineTo(-12,-31); ctx.lineTo(-5,-28); ctx.lineTo(-1,-35);
      ctx.lineTo(2,-28); ctx.lineTo(9,-34); ctx.lineTo(8,-24); ctx.lineTo(7,-14); ctx.lineTo(-7,-14); ctx.closePath();
    } else if (heroId === 'sakura') {
      ctx.moveTo(-9,-21); ctx.lineTo(-10,-30); ctx.lineTo(-4,-27); ctx.lineTo(0,-31);
      ctx.lineTo(8,-28); ctx.lineTo(10,-20); ctx.lineTo(8,-14); ctx.lineTo(-8,-14); ctx.closePath();
    } else if (heroId === 'madara') {
      // 圆顺的头顶轮廓，发量沿头型向后收，不向上炸开。
      ctx.moveTo(-9,-19);
      ctx.quadraticCurveTo(-12,-25,-9,-30);
      ctx.quadraticCurveTo(-6,-34,0,-33);
      ctx.quadraticCurveTo(8,-33,10,-27);
      ctx.quadraticCurveTo(12,-22,8,-16);
      ctx.lineTo(6,-14); ctx.quadraticCurveTo(0,-17,-6,-14);
      ctx.closePath();
    } else {
      ctx.moveTo(-9,-21); ctx.lineTo(-13,-30); ctx.lineTo(-7,-28); ctx.lineTo(-4,-35);
      ctx.lineTo(1,-29); ctx.lineTo(6,-35); ctx.lineTo(12,-30); ctx.lineTo(9,-20);
      ctx.lineTo(8,-13); ctx.lineTo(-8,-13); ctx.closePath();
    }
    ctx.fill();

    if (heroId === 'hashirama') {
      ctx.fillRect(-10, -18, 3, 13); ctx.fillRect(7, -18, 3, 13);
    } else if (heroId === 'madara') {
      // 两侧长发顺着脸颊自然垂下；正面额发短而服帖，不遮挡红瞳。
      ctx.fillStyle = '#080910';
      ctx.beginPath();
      ctx.moveTo(-8,-23); ctx.quadraticCurveTo(-11,-17,-9,-10);
      ctx.lineTo(-6,-12); ctx.quadraticCurveTo(-7,-19,-4,-23); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8,-23); ctx.quadraticCurveTo(11,-17,9,-10);
      ctx.lineTo(6,-12); ctx.quadraticCurveTo(7,-19,4,-23); ctx.closePath(); ctx.fill();
      if (!back) {
        ctx.beginPath();
        ctx.moveTo(-8,-25);
        ctx.quadraticCurveTo(-6,-22,-4,-21);
        ctx.quadraticCurveTo(-2,-22,-1,-25);
        ctx.quadraticCurveTo(1,-22,3,-21);
        ctx.quadraticCurveTo(5,-22,8,-25);
        ctx.lineTo(8,-27); ctx.closePath(); ctx.fill();
      }
      // 发丝只保留细微纹理，不做上扬或火焰状分叉。
      ctx.strokeStyle = '#292833'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-6,-29); ctx.quadraticCurveTo(-1,-32,5,-29); ctx.stroke();
      if (side || back) {
        ctx.fillStyle = '#742633';
        ctx.beginPath(); ctx.ellipse(back ? 0 : -facing*1.5, -29, 2.4, 1.25, 0, 0, Math.PI*2); ctx.fill();
      }
    }
    // 护额：正面和侧面可见金属叶标，背面只见绑带。
    ctx.fillStyle = s.band; ctx.fillRect(side ? -5 : -7, -24, side ? 10 : 14, 3.2);
    ctx.fillStyle = s.metal;
    if (!back) { ctx.fillRect(side ? -1 : -3, -23.7, side ? 3 : 6, 2.2); ctx.fillStyle = '#596675'; ctx.fillRect(side ? 0 : -1, -23.2, 1.5, 1.2); }
    // 眼睛与鸣人脸颊三道胡须；背面不绘制五官。
    if (!back) {
      ctx.fillStyle = '#252832';
      if (side) { ctx.fillRect(facing * 2.5 - 0.7, -19, 1.5, 1.7); }
      else { ctx.fillRect(-4, -19, 2, 1.8); ctx.fillRect(2, -19, 2, 1.8); }
      if (heroId === 'naruto') {
        ctx.strokeStyle = '#a85b4b'; ctx.lineWidth = 1;
        for (var q = -1; q <= 1; q++) {
          ctx.beginPath(); ctx.moveTo(q * 3.8 - 1.2, -15); ctx.lineTo(q * 3.8 + 1.2, -13.6); ctx.stroke();
        }
      }
      if (heroId === 'sasuke') {
        ctx.strokeStyle = '#4a5365'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-5,-21); ctx.lineTo(5,-21); ctx.stroke();
      }
      if (heroId === 'madara') {
        // 凌厉红瞳与勾玉点，右脸（画面左侧）保留对决刀疤。
        ctx.fillStyle = '#a31325';
        if (side) { ctx.fillRect(facing*2.5-1,-19,2.2,2); }
        else { ctx.fillRect(-4,-19,2.2,2); ctx.fillRect(2,-19,2.2,2); }
        ctx.fillStyle = '#080910';
        ctx.beginPath(); ctx.arc(side ? facing*2.8 : -3,-18,0.65,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle = '#8f4b48'; ctx.lineWidth = 1.15;
        ctx.beginPath(); ctx.moveTo(-6,-17); ctx.lineTo(-4,-14); ctx.lineTo(-5,-12); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 镜头可见区域左上角（世界坐标）
  // 屏幕震动偏移（世界坐标单位）：奥义演出期走“三下震屏”节奏；
  // 其它时候沿用原来的单次衰减震屏。
  function shakeOffset(g) {
    var amp = 0;
    if (g && g.settings && g.settings.screenShake === false) return { x: 0, y: 0, amp: 0 };
    if (g.ultBg) {
      var ua = C.ultShakeAmp ? C.ultShakeAmp(g) : 0;   // 0~1.25，三下节奏带间隙
      amp = ua * 1.0;
      var hz = CFG.ULT_FX_SHAKE_HZ || 9;
      return { x: Math.sin(animTime * hz * 9.1) * 26 * amp, y: Math.cos(animTime * hz * 7.3) * 20 * amp, amp: amp };
    }
    if (g.screenShake > 0) {
      var k = Math.min(1, g.screenShake / Math.max(0.001, g.screenShakeMax));
      var ss = g.screenShakeStrength === undefined ? 1 : g.screenShakeStrength;
      amp = k * k * ss;
      return { x: Math.sin(animTime * 91) * 15 * amp, y: Math.cos(animTime * 73) * 11 * amp, amp: amp };
    }
    return { x: 0, y: 0, amp: 0 };
  }

  function camPos(g) {
    var vw = W / CFG.MAP_SCALE;
    var vh = CFG.VIEW_H / CFG.MAP_SCALE;
    var so = shakeOffset(g);
    return { x: g.player.x - vw / 2 + so.x / CFG.MAP_SCALE, y: g.player.y - vh / 2 + so.y / CFG.MAP_SCALE };
  }

  /* ---------------- v3.7.3：奥义全屏背景（佐助·千鸟麒麟 / 小樱·怪力认真一拳） ---------------- */

  // 全屏背景：铺满游戏区域，再把角色、怪物一起按震屏节奏抖动。
  // 角色和怪物画在背景之上，所以“全屏背景包括角色和怪都震动两三下”三层叠在一起。
  function drawUltBackdrop(ctx, g) {
    var u = g.ultBg;
    if (!u) return;
    var a = C.ultBgAlpha ? C.ultBgAlpha(g) : 1;
    if (a <= 0) return;
    var top = CFG.HUD_H, hh = H - CFG.HUD_H;
    // 背景也随震屏节奏抖动（比角色/怪物稍轻，避免出画）。用屏幕像素偏移。
    var so = shakeOffset(g);
    var sx = so.x, sy = so.y;
    ctx.save();
    // 先把原场景压暗，让专属背景更突出
    ctx.fillStyle = 'rgba(5,9,16,' + (0.16 * a).toFixed(3) + ')';
    ctx.fillRect(0, top, W, hh);
    ctx.beginPath(); ctx.rect(0, top, W, hh); ctx.clip();
    ctx.save();
    ctx.translate(sx * 0.75, sy * 0.75);
    if (u.kind === 'sasuke') drawKirinBackdrop(ctx, g, a, top - 30, hh + 60);
    else if (u.kind === 'sakura') drawSakuraBackdrop(ctx, g, a, top - 30, hh + 60);
    ctx.restore();
    ctx.restore();
  }

  // 佐助·千鸟麒麟背景：蓝白雷云、垂直雷柱、地面落点雷场与麒麟头剪影。
  function drawKirinBackdrop(ctx, g, a, top, hh) {
    var t = animTime;
    // 深蓝夜空渐变
    var bg = ctx.createLinearGradient(0, top, 0, top + hh);
    bg.addColorStop(0, 'rgba(12,26,48,' + (0.18 * a).toFixed(3) + ')');
    bg.addColorStop(0.5, 'rgba(20,48,86,' + (0.14 * a).toFixed(3) + ')');
    bg.addColorStop(1, 'rgba(10,20,38,' + (0.18 * a).toFixed(3) + ')');
    ctx.fillStyle = bg;
    ctx.fillRect(0, top, W, hh);
    // 顶部雷云：几团半透明云块
    for (var ci = 0; ci < 6; ci++) {
      var cx0 = (ci / 6) * W + Math.sin(t * 0.4 + ci) * 30;
      var cy0 = top + 70 + (ci % 3) * 34;
      var cg = ctx.createRadialGradient(cx0, cy0, 10, cx0, cy0, 220);
      cg.addColorStop(0, 'rgba(150,205,255,' + (0.20 * a).toFixed(3) + ')');
      cg.addColorStop(1, 'rgba(80,140,220,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(cx0, cy0, 220, 0, Math.PI * 2); ctx.fill();
    }
    // 垂直雷柱：从顶部贯下，周期性闪动
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var bi = 0; bi < 4; bi++) {
      var bx = 90 + bi * 180 + Math.sin(t * 9 + bi * 2) * 24;
      var flash = 0.35 + 0.65 * Math.abs(Math.sin(t * 13 + bi * 1.7));
      drawKirinBolt(ctx, bx, top, bx + Math.sin(t * 17 + bi) * 50, top + hh * 0.92, 900 + bi * 53 + Math.floor(t * 30),
        bi % 2 === 0 ? '#bdefff' : '#e7fbff', 3 + (bi % 2) * 1.5, 0.85 * a * flash);
    }
    ctx.restore();
    // 地面雷场圆
    var gy = top + hh * 0.68;
    var rg = ctx.createRadialGradient(W / 2, gy, 20, W / 2, gy, 340);
    rg.addColorStop(0, 'rgba(160,225,255,' + (0.20 * a).toFixed(3) + ')');
    rg.addColorStop(0.6, 'rgba(60,130,220,' + (0.12 * a).toFixed(3) + ')');
    rg.addColorStop(1, 'rgba(40,100,220,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(W / 2, gy, 340, 0, Math.PI * 2); ctx.fill();
    // 麒麟头剪影（半透明、缓慢下压）
    if (typeof drawQilinEmblem === 'function') {
      var hover = (Math.sin(t * 1.6) * 0.5 + 0.5);
      drawQilinEmblem(ctx, W / 2, top + hh * 0.5 - hover * 26, 0.72, 0.075 * a);
    }
    // 角落雷光
    for (var si = 0; si < 8; si++) {
      var sa = si / 8 * Math.PI * 2 + t * 0.15;
      drawKirinBolt(ctx, W / 2 + Math.cos(sa) * 420, gy + Math.sin(sa) * 300,
        W / 2 + Math.cos(sa) * 300, gy + Math.sin(sa) * 220, 1200 + si * 17 + Math.floor(t * 20), '#bcefff', 2, 0.4 * a);
    }
  }

  // 小樱·怪力认真一拳背景：粉红霞光、放射速度线、聚气旋涡。
  function drawSakuraBackdrop(ctx, g, a, top, hh) {
    var t = animTime;
    var bg = ctx.createLinearGradient(0, top, 0, top + hh);
    bg.addColorStop(0, 'rgba(70,28,54,' + (0.9 * a).toFixed(3) + ')');
    bg.addColorStop(0.5, 'rgba(120,44,84,' + (0.8 * a).toFixed(3) + ')');
    bg.addColorStop(1, 'rgba(40,18,30,' + (0.92 * a).toFixed(3) + ')');
    ctx.fillStyle = bg;
    ctx.fillRect(0, top, W, hh);
    var cx = W / 2, cy = top + hh * 0.52;
    // 中心粉白光晕
    var glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 420);
    glow.addColorStop(0, 'rgba(255,235,245,' + (0.32 * a).toFixed(3) + ')');
    glow.addColorStop(0.5, 'rgba(255,130,185,' + (0.18 * a).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(255,70,145,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, 420, 0, Math.PI * 2); ctx.fill();
    // 放射速度线（向中心收束）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 28; i++) {
      var ang = i / 28 * Math.PI * 2 + t * 0.25;
      var inner = 130 + Math.sin(t * 9 + i) * 14;
      var outer = 620;
      ctx.strokeStyle = 'rgba(255,225,240,' + ((0.10 + 0.16 * ((i % 3) / 2)) * a).toFixed(3) + ')';
      ctx.lineWidth = 3 + (i % 3) * 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
      ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer);
      ctx.stroke();
    }
    ctx.restore();
    // 聚气旋涡环
    for (var r = 0; r < 3; r++) {
      var rr = 180 + r * 70 + Math.sin(t * 5 + r) * 12;
      ctx.strokeStyle = 'rgba(255,160,205,' + ((0.24 - r * 0.05) * a).toFixed(3) + ')';
      ctx.lineWidth = 3;
      ctx.setLineDash([24, 18]); ctx.lineDashOffset = -t * 160 - r * 20;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawBackground(ctx, top, cam) {
    top = top || 0;
    // 世界底色
    ctx.fillStyle = '#2f5a3a';
    ctx.fillRect(0, 0, W, H);
    if (mapChunksReady || (mapReady && mapImage)) {
      // 把无限地图分成 1024×1024 的网格；每个格按世界坐标哈希选一张随机生成地块。
      // 同一坐标始终选同一张，走回头路时地图不会瞬变；从不镜像或翻转。
      var ms = CFG.MAP_SCALE;
      var T = CFG.MAP_TILE * ms;          // 贴图在屏幕上的显示尺寸
      var wx = cam ? cam.x : 0, wy = cam ? cam.y : 0;   // 镜头左上角（世界坐标）
      // 可见世界范围
      var vw = W / ms, vh = H / ms;
      var startX = Math.floor(wx / CFG.MAP_TILE) * CFG.MAP_TILE;
      var startY = Math.floor(wy / CFG.MAP_TILE) * CFG.MAP_TILE;
      for (var ty = startY; ty < wy + vh; ty += CFG.MAP_TILE) {
        for (var tx = startX; tx < wx + vw; tx += CFG.MAP_TILE) {
          // 世界实体从 HUD 下方开始绘制，地图瓦片也要加上同一个 top 偏移，
          // 否则人物和地图背景在竖直方向会错开一个 HUD 的高度。
          var tileImg = mapChunksReady ? mapChunkFor(Math.round(tx / CFG.MAP_TILE), Math.round(ty / CFG.MAP_TILE)) : mapImage;
          if (tileImg) ctx.drawImage(tileImg, (tx - wx) * ms, top + (ty - wy) * ms, T, T);
        }
      }
      // 轻微暗角，让 HUD 区域与场景过渡自然
      var grad0 = ctx.createLinearGradient(0, top, 0, top + 70);
      grad0.addColorStop(0, 'rgba(8,14,17,0.55)');
      grad0.addColorStop(1, 'rgba(8,14,17,0)');
      ctx.fillStyle = grad0;
      ctx.fillRect(0, top, W, 70);
    } else {
      // 贴图加载失败时退回旧网格底色
      ctx.strokeStyle = '#263b3d';
      ctx.lineWidth = 2;
      for (var x = 0; x <= 800; x += 80) {
        ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - 120, H); ctx.stroke();
      }
      for (var y = top + 30; y < 1300; y += 80) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
    }
  }

  // 简笔忍者：影子、腿、身体、手臂、脸、头发、护额、眼睛、名字
  function drawNinja(ctx, x, y, r, bodyColor, label, opts) {
    opts = opts || {};
    var hat = opts.hair || bodyColor;
    var headband = opts.headband !== false;
    var skin = '#f2c49b';
    var dark = '#20252b';
    // 影子
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.88, r * 0.78, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    // 腿
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(5, r * 0.22); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 0.25, y + r * 0.48); ctx.lineTo(x - r * 0.38, y + r * 0.92); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + r * 0.25, y + r * 0.48); ctx.lineTo(x + r * 0.38, y + r * 0.92); ctx.stroke();
    // 身体
    ctx.fillStyle = shade(bodyColor, -0.12);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.58, y - r * 0.05); ctx.lineTo(x + r * 0.58, y - r * 0.05);
    ctx.lineTo(x + r * 0.48, y + r * 0.62); ctx.lineTo(x - r * 0.48, y + r * 0.62);
    ctx.closePath(); ctx.fill();
    // 手臂
    ctx.strokeStyle = bodyColor; ctx.lineWidth = Math.max(5, r * 0.2);
    ctx.beginPath(); ctx.moveTo(x - r * 0.48, y + r * 0.12); ctx.lineTo(x - r * 0.82, y + r * 0.48); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + r * 0.48, y + r * 0.12); ctx.lineTo(x + r * 0.82, y + r * 0.48); ctx.stroke();
    // 脸
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(x, y - r * 0.28, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = Math.max(2, r * 0.07); ctx.stroke();
    // 头发
    ctx.fillStyle = lighten(hat, 0.25);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.58, y - r * 0.38); ctx.lineTo(x - r * 0.48, y - r * 0.85);
    ctx.lineTo(x - r * 0.18, y - r * 0.66); ctx.lineTo(x, y - r * 0.96);
    ctx.lineTo(x + r * 0.2, y - r * 0.68); ctx.lineTo(x + r * 0.52, y - r * 0.82);
    ctx.lineTo(x + r * 0.58, y - r * 0.32);
    ctx.closePath(); ctx.fill();
    // 护额
    if (headband) {
      ctx.fillStyle = '#303b45';
      rr(ctx, x - r * 0.48, y - r * 0.48, r * 0.96, r * 0.18, 3); ctx.fill();
      ctx.strokeStyle = '#c7cbd0'; ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.beginPath(); ctx.moveTo(x - r * 0.2, y - r * 0.39); ctx.lineTo(x + r * 0.2, y - r * 0.39); ctx.stroke();
    }
    // 眼睛（天道佩恩：轮回眼）
    if (opts.rinnegan) {
      ctx.fillStyle = '#b9a3d6';
      ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.18, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.22, y - r * 0.18, r * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#20252b';
      ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.18, r * 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.22, y - r * 0.18, r * 0.05, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.18, Math.max(1.8, r * 0.07), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.22, y - r * 0.18, Math.max(1.8, r * 0.07), 0, Math.PI * 2); ctx.fill();
    }
    // 名字
    if (label) {
      text(ctx, label, x, y - r - 14, 16, '#ffffff', 'center', 'rgba(0,0,0,0.75)');
    }
  }

  // 简易颜色调整
  function parseColor(c) {
    if (c.indexOf('#') !== 0) c = '#f0a34b';
    var v = c.slice(1);
    if (v.length === 3) v = v[0] + v[0] + v[1] + v[1] + v[2] + v[2];
    return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
  }
  function shade(c, k) {
    var p = parseColor(c);
    var f = function (x) { return Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k); };
    return 'rgb(' + f(p[0]) + ',' + f(p[1]) + ',' + f(p[2]) + ')';
  }
  function lighten(c, k) { return shade(c, k); }

  /* ---------------- 选关卡界面 ---------------- */

  // 关卡卡片（可竖排，最多 3 个）
  function levelRect(i) { return { x: 70, y: 430 + i * 150, w: 580, h: 120 }; }

  function drawLevelSelect(ctx) {
    drawBackground(ctx, 0, { x: 120, y: 60 });
    ctx.fillStyle = 'rgba(8,14,18,0.55)';
    ctx.fillRect(0, 0, W, H);
    center(ctx, '忍界生存战', W / 2, 250, 66, '#f2d28b', 'rgba(0,0,0,0.6)');
    center(ctx, '选择关卡', W / 2, 330, 34, '#ffffff', 'rgba(0,0,0,0.5)');

    var L = C.LEVELS || [];
    for (var i = 0; i < L.length; i++) {
      var r = levelRect(i);
      var lv = L[i];
      var locked = i > 0;
      ctx.fillStyle = locked ? 'rgba(40,52,58,0.92)' : 'rgba(28,56,70,0.95)';
      rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.strokeStyle = locked ? 'rgba(120,140,150,0.4)' : '#e8c46a'; ctx.lineWidth = 2;
      rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke();
      text(ctx, '第' + ['一','二','三','四','五'][i] + '关', r.x + 28, r.y + 56, 32, locked ? 'rgba(180,190,196,0.5)' : '#ffd66e');
      text(ctx, lv.name, r.x + 160, r.y + 56, 30, locked ? 'rgba(180,190,196,0.5)' : '#ffffff');
      text(ctx, locked ? '未解锁' : lv.desc, r.x + 28, r.y + 98, 17, locked ? 'rgba(160,172,178,0.5)' : '#9fbfca');
      if (!locked) {
        center(ctx, '点击开始', r.x + r.w - 62, r.y + 56, 20, '#9fe8ff');
      }
    }
  }

  /* ---------------- 选人界面 ---------------- */

  // 5 个角色的半身像立绘框（空框，等图）
  function heroRect(i) {
    // 两列排版：左 2 个、右 2 个、下排中间 1 个
    var col = i % 2, row = Math.floor(i / 2);
    var w = 250, h = 270;
    var x = col === 0 ? 62 : 408;
    var y = 250 + row * 290;
    if (i === 4) { x = 235; y = 250 + 2 * 290; }
    return { x: x, y: y, w: w, h: h };
  }

  function drawSelect(ctx) {
    drawBackground(ctx, 0, { x: 120, y: 60 });
    ctx.fillStyle = 'rgba(8,14,18,0.62)';
    ctx.fillRect(0, 0, W, H);
    center(ctx, '忍界生存战', W / 2, 120, 54, '#f2d28b', 'rgba(0,0,0,0.6)');
    center(ctx, '选择你的忍者', W / 2, 178, 30, '#ffffff', 'rgba(0,0,0,0.5)');

    var order = ['naruto', 'sasuke', 'sakura', 'hashirama', 'madara'];
    for (var i = 0; i < order.length; i++) {
      drawHeroCard(ctx, i, order[i]);
    }
    center(ctx, '点击角色卡片开始（WASD 移动；普攻自动，奥义手动释放）', W / 2, 1160, 19, '#8fa5a2');
    center(ctx, '客户端版本 v3.9.5', W / 2, 1210, 15, '#7da3ae');
  }

  function drawHeroCard(ctx, i, heroId) {
    var r = heroRect(i);
    var h = C.HEROES[heroId];
    // 卡片底
    ctx.fillStyle = 'rgba(20,34,42,0.92)';
    rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
    ctx.strokeStyle = h.color; ctx.lineWidth = 2; ctx.globalAlpha = 0.75;
    rr(ctx, r.x, r.y, r.w, r.h, 16); ctx.stroke(); ctx.globalAlpha = 1;

    // 半身像立绘框（留空：等用户提供图片）
    var pr = { x: r.x + 16, y: r.y + 14, w: r.w - 32, h: r.h - 118 };
    ctx.fillStyle = 'rgba(12,20,26,0.85)';
    rr(ctx, pr.x, pr.y, pr.w, pr.h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(160,190,200,0.35)'; ctx.lineWidth = 1.5;
    rr(ctx, pr.x, pr.y, pr.w, pr.h, 10); ctx.stroke();
    // 立绘占位提示（等图）；用户把图片放到 assets/portraits/<id>.png 后自动显示
    var port = portraitImg[heroId];
    if (port && portraitReady[heroId]) {
      ctx.drawImage(port, pr.x, pr.y, pr.w, pr.h);
    } else {
      center(ctx, h.name, pr.x + pr.w / 2, pr.y + pr.h / 2 - 6, 22, 'rgba(200,214,220,0.55)');
      center(ctx, '立绘待放入', pr.x + pr.w / 2, pr.y + pr.h / 2 + 26, 16, 'rgba(150,170,180,0.5)');
    }

    // 名字（下方）
    center(ctx, h.name, r.x + r.w / 2, r.y + r.h - 52, 28, '#ffffff', 'rgba(0,0,0,0.6)');
    center(ctx, h.skillName, r.x + r.w / 2, r.y + r.h - 28, 16, h.color);
    // v3.7.3：小技能提示（佐助/鸣人/小樱）
    var mini = h.miniName || (h.jumpName ? h.jumpName : '');
    if (mini) center(ctx, '小技能：' + mini, r.x + r.w / 2, r.y + r.h - 8, 14, '#ffd9a0', 'rgba(0,0,0,0.55)');
  }

  function hitHero(p) {
    var order = ['naruto', 'sasuke', 'sakura', 'hashirama', 'madara'];
    for (var i = 0; i < order.length; i++) {
      if (hitRect(p, heroRect(i))) return order[i];
    }
    return null;
  }

  function hitLevel(p) {
    var L = C.LEVELS || [];
    for (var i = 0; i < L.length; i++) {
      if (hitRect(p, levelRect(i))) return i;
    }
    return -1;
  }

  /* ---------------- HUD ---------------- */

  function drawHud(ctx, g) {
    var info = C.hudInfo(g);
    ctx.fillStyle = '#10191f';
    ctx.fillRect(0, 0, W, CFG.HUD_H);

    // 第一行：标题 + 生存时间
    text(ctx, '忍界生存战', 28, 44, 26, '#ffffff');
    var mm = Math.floor(info.time / 60), ss = Math.floor(info.time % 60);
    var timeStr = '生存 ' + pad2(mm) + ':' + pad2(ss);
    center(ctx, timeStr, 430, 44, 26, '#f1d28c', 'rgba(0,0,0,0.5)');
    text(ctx, '击败 ' + g.killCount, 692, 44, 17, '#c5d3d0', 'right');

    // 第二行：HP 条 + 英雄名（靠右，避免压在进度文字上）
    var hx = 28, hy = 58, hw = 230, hh = 20;
    ctx.fillStyle = '#4a252c';
    rr(ctx, hx, hy, hw, hh, 8); ctx.fill();
    var hpf = Math.max(0, Math.min(1, info.hp / info.hpMax));
    ctx.fillStyle = hpf > 0.35 ? '#df5555' : '#ff7a45';
    rr(ctx, hx, hy, Math.max(6, hw * hpf), hh, 8); ctx.fill();
    text(ctx, 'HP ' + info.hp, hx + hw + 12, hy + 16, 18, '#ffffff');
    text(ctx, info.heroName, 692, hy + 16, 18, C.HEROES[g.hero].color, 'right');
    text(ctx, 'v3.9.5', 692, 165, 12, '#829a9a', 'right');
    if(g.hero==='madara')center(ctx,g.madaraSusanooT>0?'完全体须佐：双刀横斩 / 双刀地裂斩':'短按奥义：天碍震星 · 长按奥义：完全体须佐',W/2,166,13,'#79caff');

    // 等级 + 经验条（第三行左）
    text(ctx, 'Lv.' + g.level, 28, 112, 18, '#9fe8ff');
    var xf = Math.max(0, Math.min(1, g.xp / g.xpNext));
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, 84, 97, 300, 10, 5); ctx.fill();
    ctx.fillStyle = '#5fd0ff';
    rr(ctx, 84, 97, Math.max(8, 300 * xf), 10, 5); ctx.fill();

    // 第三行：下一名佩恩 + 进度条
    drawLineProgress(ctx, 28, 142, 360, 12, g);
    // 佩恩战期间：能量条位置显示 Boss 血条
    var boss = null;
    for (var bi = 0; bi < g.enemies.length; bi++) {
      if (g.enemies[bi].boss) { boss = g.enemies[bi]; break; }
    }
    if (boss && g.painIndex < 5) {
      // 前五名佩恩：能量条位置显示 Boss 血条（天道佩恩改用血条在倒计时条下方，避免遮挡倒计时）
      var bx = 28, by = 110, bwd = 400, bht = 14;
      ctx.fillStyle = '#452b31';
      rr(ctx, bx, by, bwd, bht, bht / 2); ctx.fill();
      ctx.fillStyle = '#e34b4b';
      rr(ctx, bx, by, Math.max(bht, bwd * Math.max(0, boss.hp / boss.maxHp)), bht, bht / 2); ctx.fill();
      text(ctx, boss.name + '  ' + Math.ceil(boss.hp) + '/' + boss.maxHp, bx + bwd + 12, by + 13, 17, '#ffb3a1');
    }
    if (boss && g.painIndex >= 5) {
      // 天道佩恩被击杀后才进入胜利界面，不会同时出现名字与血条
      var bx2 = 28, by2 = 240, bwd2 = 480, bht2 = 14;
      ctx.fillStyle = '#452b31';
      rr(ctx, bx2, by2, bwd2, bht2, bht2 / 2); ctx.fill();
      ctx.fillStyle = '#e34b4b';
      rr(ctx, bx2, by2, Math.max(bht2, bwd2 * Math.max(0, boss.hp / boss.maxHp)), bht2, bht2 / 2); ctx.fill();
      text(ctx, boss.name + '  ' + Math.ceil(boss.hp) + '/' + boss.maxHp, bx2 + bwd2 + 8, by2 + 14, 16, '#ffb3a1');
    }

    // 天道佩恩倒计时显眼条
    if (info.deva) {
      ctx.fillStyle = 'rgba(227,75,75,0.20)';
      rr(ctx, 40, 196, 640, 46, 10); ctx.fill();
      center(ctx, '天道佩恩降临倒计时  ' + Math.ceil(info.deva.left) + ' 秒', W / 2, 228, 24, '#ff9b9b');
    }
    var hpRatio = Math.max(0, Math.min(1, g.player.hp / Math.max(1, g.player.maxHp)));
    var danger = Math.max(0, (0.75 - hpRatio) / 0.75);
    if (danger > 0) {
      var edgeAlpha = 0.08 + danger * 0.58;
      var tg = ctx.createLinearGradient(0,0,0,105); tg.addColorStop(0,'rgba(255,20,35,'+edgeAlpha+')'); tg.addColorStop(1,'rgba(255,20,35,0)'); ctx.fillStyle=tg; ctx.fillRect(0,0,W,105);
      var bg = ctx.createLinearGradient(0,H-105,0,H); bg.addColorStop(0,'rgba(255,20,35,0)'); bg.addColorStop(1,'rgba(255,20,35,'+edgeAlpha+')'); ctx.fillStyle=bg; ctx.fillRect(0,H-105,W,105);
      var lg = ctx.createLinearGradient(0,0,90,0); lg.addColorStop(0,'rgba(255,20,35,'+edgeAlpha+')'); lg.addColorStop(1,'rgba(255,20,35,0)'); ctx.fillStyle=lg; ctx.fillRect(0,0,90,H);
      var rg = ctx.createLinearGradient(W-90,0,W,0); rg.addColorStop(0,'rgba(255,20,35,0)'); rg.addColorStop(1,'rgba(255,20,35,'+edgeAlpha+')'); ctx.fillStyle=rg; ctx.fillRect(W-90,0,90,H);
    }
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function drawLineProgress(ctx, x, y, w, h, g) {
    ctx.font = '600 17px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f1d28c';
    var line;
    var info = C.hudInfo(g);
    if (g.victory) line = '天道佩恩已被击败！点击重新挑战';
    else if (info.deva) line = '天道倒计时 ' + Math.ceil(info.deva.left) + 's';
    else if (g.devaSpawned) line = '天道佩恩已降临';
    else if (info.nextPain) line = '下一名佩恩：' + info.nextPain.name + '  ' + Math.ceil(info.nextPain.left) + 's';
    else line = '等待天道佩恩';
    ctx.fillText(line, x, y - 8);
    // 进度条
    var f = 0;
    if (info.deva) f = 1 - info.deva.left / CFG.DEVA_DELAY;
    else if (g.devaSpawned) f = 1;
    else if (info.nextPain) f = 1 - info.nextPain.left / CFG.PAIN_INTERVAL;
    f = Math.max(0, Math.min(1, f));
    ctx.fillStyle = '#23343a';
    rr(ctx, x, y + 4, w, h, h / 2); ctx.fill();
    ctx.fillStyle = (info.deva || g.devaSpawned) ? '#e34b4b' : '#f1d28c';
    rr(ctx, x, y + 4, Math.max(h, w * f), h, h / 2); ctx.fill();
  }

  /* ---------------- 战斗画面 ---------------- */

  // 四向须佐独立轮廓：不对整张模型做旋转或镜像。
  function madaraDirection(g){var m=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>.05,x=m?g.input.x:(g.madaraFacingX!==undefined?g.madaraFacingX:(g.facingX||0)),y=m?g.input.y:(g.madaraFacingY!==undefined?g.madaraFacingY:(g.facingY===undefined?1:g.facingY));return Math.abs(x)>Math.abs(y)?(x<0?'left':'right'):(y<0?'up':'down');}
  function drawMadaraOtherView(ctx,g,d){
    var p=g.player,walk=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>.05,t=animTime*(walk?8.2:1.8),bob=walk?Math.abs(Math.sin(t*.5))*4:0,s=d==='left'?-1:1;
    ctx.save();ctx.translate(p.x,p.y-14+bob);
    var aura=ctx.createRadialGradient(0,-40,8,0,-40,150);aura.addColorStop(0,'rgba(50,150,255,.18)');aura.addColorStop(1,'rgba(20,60,170,0)');ctx.fillStyle=aura;ctx.beginPath();ctx.ellipse(0,-40,140,175,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#071a3b';ctx.strokeStyle='#58baff';ctx.lineWidth=4;
    if(d==='up'){
      ctx.beginPath();ctx.moveTo(-30,-130);ctx.lineTo(-90,-185);ctx.lineTo(-158,-195);ctx.lineTo(-120,-130);ctx.lineTo(-165,-100);ctx.lineTo(-92,-65);ctx.lineTo(-55,48);ctx.lineTo(0,78);ctx.lineTo(55,48);ctx.lineTo(92,-65);ctx.lineTo(165,-100);ctx.lineTo(120,-130);ctx.lineTo(158,-195);ctx.lineTo(90,-185);ctx.lineTo(30,-130);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#174779';ctx.beginPath();ctx.moveTo(-50,-115);ctx.lineTo(0,-145);ctx.lineTo(50,-115);ctx.lineTo(65,-25);ctx.lineTo(0,48);ctx.lineTo(-65,-25);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle='#8bdcff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,-125);ctx.lineTo(0,62);ctx.moveTo(-42,-65);ctx.lineTo(-20,-20);ctx.lineTo(-38,20);ctx.moveTo(42,-65);ctx.lineTo(20,-20);ctx.lineTo(38,20);ctx.stroke();
      ctx.fillStyle='#06152f';ctx.beginPath();ctx.moveTo(-42,-142);ctx.lineTo(-72,-195);ctx.lineTo(-20,-175);ctx.lineTo(0,-215);ctx.lineTo(20,-175);ctx.lineTo(72,-195);ctx.lineTo(42,-142);ctx.lineTo(0,-92);ctx.closePath();ctx.fill();ctx.stroke();
    }else{
      ctx.beginPath();ctx.moveTo(-22,-135);ctx.lineTo(s*35,-150);ctx.lineTo(s*68,-105);ctx.lineTo(s*78,-48);ctx.lineTo(s*48,42);ctx.lineTo(s*18,78);ctx.lineTo(-s*42,55);ctx.lineTo(-s*62,-12);ctx.lineTo(-s*45,-85);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#174779';ctx.beginPath();ctx.moveTo(-12,-96);ctx.lineTo(s*42,-112);ctx.lineTo(s*58,-58);ctx.lineTo(s*30,18);ctx.lineTo(-s*30,-12);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#0a2853';ctx.beginPath();ctx.moveTo(s*24,-118);ctx.lineTo(s*85,-108);ctx.lineTo(s*116,-58);ctx.lineTo(s*72,-25);ctx.lineTo(s*25,-55);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#061936';ctx.beginPath();ctx.moveTo(-s*25,-142);ctx.lineTo(s*8,-188);ctx.lineTo(s*48,-164);ctx.lineTo(s*40,-120);ctx.lineTo(0,-100);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#ff4be3';ctx.shadowColor='#ff3de0';ctx.shadowBlur=14;ctx.beginPath();ctx.ellipse(s*27,-135,5,3,0,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    }
    // 转向时保留须佐的厚重肩甲、肩部关节和发光装甲分层。
    ctx.fillStyle='#0b2b59';ctx.strokeStyle='#70caff';ctx.lineWidth=4;
    if(d==='up'){for(var sh=-1;sh<=1;sh+=2){ctx.beginPath();ctx.moveTo(sh*42,-105);ctx.lineTo(sh*82,-126);ctx.lineTo(sh*116,-91);ctx.lineTo(sh*92,-55);ctx.lineTo(sh*48,-65);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#b1eaff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sh*58,-99);ctx.lineTo(sh*91,-111);ctx.stroke();ctx.strokeStyle='#70caff';ctx.lineWidth=4;}}
    else{ctx.beginPath();ctx.moveTo(s*24,-108);ctx.lineTo(s*76,-126);ctx.lineTo(s*111,-91);ctx.lineTo(s*84,-54);ctx.lineTo(s*38,-67);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#174779';ctx.beginPath();ctx.moveTo(-s*19,-99);ctx.lineTo(-s*48,-112);ctx.lineTo(-s*65,-79);ctx.lineTo(-s*38,-54);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#b1eaff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s*43,-104);ctx.lineTo(s*88,-111);ctx.stroke();}
    ctx.fillStyle='#061a39';ctx.strokeStyle='#58baff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-42,46);ctx.lineTo(0,66);ctx.lineTo(42,46);ctx.lineTo(34,92);ctx.lineTo(0,108);ctx.lineTo(-34,92);ctx.closePath();ctx.fill();ctx.stroke();
    for(var i=0;i<2;i++){var x=d==='up'?(i?29:-29):(i?s*27:-s*28),y=(i?1:-1)*Math.sin(t)* (walk?12:1);ctx.save();ctx.translate(x,88+y);ctx.fillStyle=i?'#081d40':'#123d70';ctx.strokeStyle='#65c5ff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-17,-8);ctx.lineTo(17,-8);ctx.lineTo(20,45);ctx.lineTo(13,78);ctx.lineTo(-14,78);ctx.lineTo(-21,42);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#061630';ctx.beginPath();ctx.moveTo(-17,72);ctx.lineTo(13,72);ctx.lineTo(27,91);ctx.lineTo(25,104);ctx.lineTo(-23,101);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
    ctx.restore();
  }
  function drawMadaraFourWayArms(ctx,g,d){
    var p=g.player,walk=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>.05,st=walk?Math.sin(animTime*8.2)*.1:0,pr=g.madaraAttackAnim>0?1-g.madaraAttackAnim/.72:0,e=pr*pr*(3-2*pr);
    // 左手向右横斩，右手向左横斩；两侧分别绘制，不再镜像同一手臂。
    var A=d==='left'?[[-30,-85,-76,-40,-112,0,-.55], [25,-78,48,-25,72,8,.55]]:d==='right'?[[30,-85,76,-40,112,0,.55],[-25,-78,-48,-25,-72,8,-.55]]:[[-62,-85,-103,-42,-112,4,-1.08+.88*e],[62,-85,103,-42,112,4,1.08-.88*e]];
    if(d!=='left'&&d!=='right'&&g.madaraAttackAnim<=0){A[0][6]=-.18+st;A[1][6]=.18-st;}
    ctx.save();
    // 调用方已将画布平移到玩家位置；这里使用局部坐标，避免双重平移把手臂和双刀画出屏幕。
    for(var i=0;i<2;i++){var a=A[i],ang=a[6];ctx.save();ctx.lineCap='round';ctx.strokeStyle='#04142f';ctx.lineWidth=42;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(a[2],a[3]);ctx.lineTo(a[4],a[5]);ctx.stroke();ctx.strokeStyle='#2778bd';ctx.lineWidth=28;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(a[2],a[3]);ctx.lineTo(a[4],a[5]);ctx.stroke();ctx.fillStyle='#0b2d5d';ctx.strokeStyle='#b6edff';ctx.lineWidth=4;ctx.beginPath();ctx.arc(a[4],a[5],20,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.translate(a[4],a[5]);ctx.rotate(ang);ctx.fillStyle='#16253d';ctx.fillRect(-7,-8,14,32);ctx.strokeStyle='#e8f7ff';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-15,22);ctx.lineTo(15,22);ctx.stroke();var gr=ctx.createLinearGradient(-15,25,15,215);gr.addColorStop(0,'#effbff');gr.addColorStop(.3,'#8edcff');gr.addColorStop(1,'#092e68');ctx.fillStyle=gr;ctx.strokeStyle='#d5f5ff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-10,25);ctx.lineTo(10,25);ctx.lineTo(21,180);ctx.lineTo(0,218);ctx.lineTo(-21,180);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
    ctx.restore();
  }

  // v3.9.3：斑的完全体须佐能乎，按用户参考图重做为实体铠甲武神。
  // 采用深蓝实体装甲、尖角头盔、紫红眼、发光裂纹与厚重肩甲，不再使用空心线框。
  function drawMadaraSusanoo(ctx,g){
    var p=g.player, walking=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05, pulse=0.5+0.5*Math.sin(animTime*7.5), flick=0.7+0.3*Math.sin(animTime*17);
    ctx.save();
    ctx.translate(p.x,p.y-14);
    var faceMoving=!!(g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05);
    var faceX=faceMoving?g.input.x:(g.madaraFacingX!==undefined?g.madaraFacingX:(g.facingX||0));
    var faceY=faceMoving?g.input.y:(g.madaraFacingY!==undefined?g.madaraFacingY:(g.facingY||1));
    var faceLen=Math.sqrt(faceX*faceX+faceY*faceY)||1;faceX/=faceLen;faceY/=faceLen;
    // 采用上、下、左、右四向模型朝向，停下后继续保持最后的朝向。
    if(Math.abs(faceX)>Math.abs(faceY)){faceY=0;faceX=faceX<0?-1:1;}else{faceX=0;faceY=faceY<0?-1:1;}
    var madaraDir=madaraDirection(g);if(madaraDir!=='down'){ctx.restore();drawMadaraOtherView(ctx,g,madaraDir);return;}
    ctx.globalCompositeOperation='source-over';
    // 背后的电弧与能量晕
    var aura=ctx.createRadialGradient(0,-52,18,0,-52,178);
    aura.addColorStop(0,'rgba(50,145,255,0.06)');
    aura.addColorStop(0.55,'rgba(35,115,235,0.24)');
    aura.addColorStop(1,'rgba(15,55,150,0)');
    ctx.fillStyle=aura;ctx.beginPath();ctx.ellipse(0,-52,178,190,0,0,Math.PI*2);ctx.fill();
    ctx.globalCompositeOperation='lighter';
    for(var arc=0;arc<7;arc++){
      var ax=Math.sin(animTime*2.1+arc*2.4)*132, ay=-125+arc*39;
      ctx.strokeStyle='rgba(80,185,255,'+(0.24+0.34*flick)+')';ctx.lineWidth=2.2;
      ctx.beginPath();ctx.moveTo(ax,ay-34);ctx.lineTo(ax+Math.sin(arc*8+animTime*5)*18,ay-10);ctx.lineTo(ax-10,ay+8);ctx.lineTo(ax+8,ay+25);ctx.stroke();
    }
    ctx.globalCompositeOperation='source-over';
    // 蓝色须佐羽翼：替代原先厚重的龟壳状背甲，羽片分层并随步态扇动。
    var wingFlap=Math.sin(animTime*8.2+(walking?0:0.35))*0.16;
    for(var wingSide=-1;wingSide<=1;wingSide+=2){
      ctx.save();ctx.scale(wingSide,1);ctx.rotate(-wingFlap);
      ctx.fillStyle='#071b43';ctx.strokeStyle='#55baff';ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(28,-116);ctx.quadraticCurveTo(92,-188,178,-204);ctx.quadraticCurveTo(158,-148,132,-112);ctx.quadraticCurveTo(185,-145,220,-142);ctx.quadraticCurveTo(190,-85,139,-63);ctx.quadraticCurveTo(180,-75,194,-39);ctx.quadraticCurveTo(126,-28,76,-57);ctx.lineTo(30,-70);ctx.closePath();ctx.fill();ctx.stroke();
      for(var feather=0;feather<5;feather++){var fy=-183+feather*25,fx=155-feather*12;ctx.fillStyle=feather%2?'#1760a5':'#247fc4';ctx.strokeStyle='#8cdbff';ctx.lineWidth=2.2;ctx.beginPath();ctx.moveTo(34,-93+feather*8);ctx.quadraticCurveTo(fx-18,fy-12,fx+35,fy+4);ctx.quadraticCurveTo(fx-5,fy+18,34,-70+feather*7);ctx.closePath();ctx.fill();ctx.stroke();}
      ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(135,220,255,.8)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(42,-91);ctx.quadraticCurveTo(112,-146,188,-169);ctx.stroke();ctx.restore();
    }
    // 胸甲主体与分层腹甲
    ctx.fillStyle='#0b2550';ctx.strokeStyle='#4caeff';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(-73,-93);ctx.lineTo(-48,-125);ctx.lineTo(0,-139);ctx.lineTo(48,-125);ctx.lineTo(73,-93);ctx.lineTo(61,-4);ctx.lineTo(40,55);ctx.lineTo(0,77);ctx.lineTo(-40,55);ctx.lineTo(-61,-4);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#17447a';ctx.beginPath();ctx.moveTo(-52,-83);ctx.lineTo(0,-111);ctx.lineTo(52,-83);ctx.lineTo(41,-25);ctx.lineTo(0,-10);ctx.lineTo(-41,-25);ctx.closePath();ctx.fill();
    for(var plate=0;plate<3;plate++){
      var py=4+plate*19, pw=48-plate*7;
      ctx.fillStyle=plate%2?'#123663':'#1a4c83';ctx.strokeStyle='#4a9fe7';ctx.lineWidth=2.4;
      ctx.beginPath();ctx.moveTo(-pw,py);ctx.lineTo(0,py+10);ctx.lineTo(pw,py);ctx.lineTo(pw-7,py+18);ctx.lineTo(0,py+26);ctx.lineTo(-pw+7,py+18);ctx.closePath();ctx.fill();ctx.stroke();
    }
    // 头盔与两侧高耸角冠
    ctx.fillStyle='#061936';ctx.strokeStyle='#66c4ff';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(-58,-137);ctx.lineTo(-76,-184);ctx.lineTo(-48,-173);ctx.lineTo(-31,-214);ctx.lineTo(-10,-179);ctx.lineTo(0,-194);ctx.lineTo(10,-179);ctx.lineTo(31,-214);ctx.lineTo(48,-173);ctx.lineTo(76,-184);ctx.lineTo(58,-137);ctx.lineTo(44,-113);ctx.lineTo(0,-99);ctx.lineTo(-44,-113);ctx.closePath();ctx.fill();ctx.stroke();
    // 面甲：额心宝石、眉骨、鼻梁与下颌形成实体武神面孔
    ctx.fillStyle='#123d72';ctx.strokeStyle='#8ad8ff';ctx.lineWidth=2.8;
    ctx.beginPath();ctx.moveTo(-43,-143);ctx.lineTo(-27,-163);ctx.lineTo(0,-170);ctx.lineTo(27,-163);ctx.lineTo(43,-143);ctx.lineTo(34,-111);ctx.lineTo(20,-91);ctx.lineTo(0,-82);ctx.lineTo(-20,-91);ctx.lineTo(-34,-111);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#8fe5ff';ctx.beginPath();ctx.moveTo(-11,-156);ctx.lineTo(0,-166);ctx.lineTo(11,-156);ctx.lineTo(0,-143);ctx.closePath();ctx.fill();
    // 凶狠眉骨
    ctx.fillStyle='#06152f';ctx.beginPath();ctx.moveTo(-38,-139);ctx.lineTo(-9,-130);ctx.lineTo(-3,-119);ctx.lineTo(-32,-124);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(38,-139);ctx.lineTo(9,-130);ctx.lineTo(3,-119);ctx.lineTo(32,-124);ctx.closePath();ctx.fill();
    // 紫红发光眼睛
    ctx.save();ctx.globalCompositeOperation='lighter';
    ctx.shadowColor='#ff3de0';ctx.shadowBlur=18+12*pulse;ctx.fillStyle='#ff4be3';
    ctx.beginPath();ctx.moveTo(-31,-132);ctx.lineTo(-8,-125);ctx.lineTo(-17,-116);ctx.lineTo(-34,-121);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(31,-132);ctx.lineTo(8,-125);ctx.lineTo(17,-116);ctx.lineTo(34,-121);ctx.closePath();ctx.fill();
    ctx.restore();
    // 鼻梁、獠牙式口部与下颌刻线
    ctx.strokeStyle='#8bdcff';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,-122);ctx.lineTo(-7,-105);ctx.lineTo(0,-99);ctx.lineTo(7,-105);ctx.stroke();
    ctx.fillStyle='#06162f';ctx.beginPath();ctx.moveTo(-20,-105);ctx.lineTo(0,-96);ctx.lineTo(20,-105);ctx.lineTo(13,-91);ctx.lineTo(0,-86);ctx.lineTo(-13,-91);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(130,220,255,.9)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-24,-111);ctx.lineTo(-18,-98);ctx.lineTo(-8,-91);ctx.moveTo(24,-111);ctx.lineTo(18,-98);ctx.lineTo(8,-91);ctx.stroke();
    // 蓝白能量裂纹沿额甲、胸甲向外扩散
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(125,220,255,'+(0.65+0.3*pulse)+')';ctx.lineWidth=2.4;
    var cracks=[[-5,-142,-18,-107],[-18,-107,-32,-83],[7,-139,22,-106],[22,-106,38,-82],[-48,-72,-30,-44],[-30,-44,-38,-13],[48,-72,30,-44],[30,-44,38,-13],[-24,10,-8,35],[24,10,8,35]];
    for(var ci=0;ci<cracks.length;ci++){ctx.beginPath();ctx.moveTo(cracks[ci][0],cracks[ci][1]);ctx.lineTo(cracks[ci][2],cracks[ci][3]);ctx.stroke();}
    ctx.restore();
    // 斑本体在巨型须佐胸前，强化“须佐包覆斑”的层次
    ctx.fillStyle='#090d18';ctx.beginPath();ctx.ellipse(0,28,17,29,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#8d2d3b';ctx.beginPath();ctx.moveTo(-20,5);ctx.lineTo(-27,17);ctx.lineTo(-21,51);ctx.lineTo(0,61);ctx.lineTo(21,51);ctx.lineTo(27,17);ctx.lineTo(20,5);ctx.closePath();ctx.fill();ctx.strokeStyle='#d49b69';ctx.lineWidth=1.8;ctx.stroke();
    ctx.fillStyle='#080a12';ctx.beginPath();ctx.ellipse(0,-2,10,13,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#080a12';ctx.beginPath();ctx.moveTo(-11,-8);ctx.quadraticCurveTo(-18,-28,-7,-36);ctx.quadraticCurveTo(0,-42,9,-32);ctx.quadraticCurveTo(17,-20,10,-8);ctx.closePath();ctx.fill();
    ctx.fillStyle='#a92f48';ctx.fillRect(-8,13,16,5);
    // v3.9.5：实体下半身包含髋甲、膝甲、胫甲和分趾战靴，双腿交替迈步。
    var walking=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05;
    var gait=animTime*(walking?8.2:1.8),stride=walking?Math.sin(gait)*27:Math.sin(gait)*1.8;
    var bodyBob=walking?Math.abs(Math.sin(gait*0.5))*5.5:Math.sin(gait)*1.2;
    ctx.translate(0,bodyBob);
    ctx.fillStyle='#061a39';ctx.strokeStyle='#55baff';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(-58,48);ctx.lineTo(-35,65);ctx.lineTo(0,72);ctx.lineTo(35,65);ctx.lineTo(58,48);ctx.lineTo(49,92);ctx.lineTo(0,108);ctx.lineTo(-49,92);ctx.closePath();ctx.fill();ctx.stroke();
    for(var leg=-1;leg<=1;leg+=2){
      ctx.save();ctx.translate(leg*43,83);ctx.rotate(leg*stride*0.014);
      ctx.fillStyle='#0a2853';ctx.strokeStyle='#63c5ff';ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(-23,-17);ctx.lineTo(22,-17);ctx.lineTo(26,35);ctx.lineTo(18,66);ctx.lineTo(-18,66);ctx.lineTo(-27,35);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#1b4d84';ctx.beginPath();ctx.moveTo(-18,-5);ctx.lineTo(18,-5);ctx.lineTo(14,25);ctx.lineTo(-14,25);ctx.closePath();ctx.fill();
      ctx.fillStyle='#123e74';ctx.strokeStyle='#8bdcff';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(-22,43);ctx.lineTo(-10,33);ctx.lineTo(10,33);ctx.lineTo(23,43);ctx.lineTo(17,61);ctx.lineTo(0,69);ctx.lineTo(-17,61);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#071c3e';ctx.strokeStyle='#4ca9ee';ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(-18,63);ctx.lineTo(18,63);ctx.lineTo(22,120);ctx.lineTo(14,151);ctx.lineTo(-15,151);ctx.lineTo(-23,120);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#1a4b83';ctx.beginPath();ctx.moveTo(-13,75);ctx.lineTo(13,75);ctx.lineTo(11,111);ctx.lineTo(-11,111);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(151,224,255,.95)';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-9,79);ctx.lineTo(8,100);ctx.lineTo(-4,132);ctx.stroke();
      ctx.fillStyle='#061630';ctx.strokeStyle='#69c8ff';ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(-19,143);ctx.lineTo(15,143);ctx.lineTo(31,162);ctx.lineTo(36,181);ctx.lineTo(22,190);ctx.lineTo(-29,185);ctx.lineTo(-34,169);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#1a4d85';ctx.beginPath();ctx.moveTo(-22,164);ctx.lineTo(24,164);ctx.lineTo(30,177);ctx.lineTo(-26,176);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    // 底部能量收束
    ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(100,195,255,'+(0.45+0.35*pulse)+')';ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(0,65,65+8*pulse,18,0,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }


  // v3.9.5：双臂和双长刀作为前景独立绘制，确保两把刀不会被斑本体遮住。
  function drawMadaraSusanooForeground(ctx,g){
    var p=g.player,walking=g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05;
    var gait=animTime*(walking?8.2:1.8),stride=walking?Math.sin(gait)*0.17:Math.sin(gait)*0.025;
    var attackProgress=g.madaraAttackAnim>0?1-g.madaraAttackAnim/0.72:0;
    var attackEase=attackProgress*attackProgress*(3-2*attackProgress);
    var attackPhase=g.madaraAttackAnim>0?(-1.38+2.76*attackEase):0;
    ctx.save();ctx.translate(p.x,p.y-8);
    var faceMoving=!!(g.input&&Math.abs(g.input.x)+Math.abs(g.input.y)>0.05);
    var faceX=faceMoving?g.input.x:(g.madaraFacingX!==undefined?g.madaraFacingX:(g.facingX||0));
    var faceY=faceMoving?g.input.y:(g.madaraFacingY!==undefined?g.madaraFacingY:(g.facingY||1));
    var faceLen=Math.sqrt(faceX*faceX+faceY*faceY)||1;faceX/=faceLen;faceY/=faceLen;
    // 采用上、下、左、右四向模型朝向，停下后继续保持最后的朝向。
    if(Math.abs(faceX)>Math.abs(faceY)){faceY=0;faceX=faceX<0?-1:1;}else{faceX=0;faceY=faceY<0?-1:1;}
    var madaraDir=madaraDirection(g);
    // 四个方向分别绘制对应视角的手臂与双刀，不旋转整张手臂图层。
    drawMadaraFourWayArms(ctx,g,madaraDir);
    ctx.restore();return;
    for(var side=-1;side<=1;side+=2){
      ctx.save();ctx.scale(side,1);ctx.translate(78,-78);ctx.rotate(0.10+stride+side*attackPhase);ctx.lineCap='round';ctx.lineJoin='round';
      ctx.strokeStyle='#061936';ctx.lineWidth=39;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(35,47);ctx.lineTo(54,91);ctx.stroke();
      ctx.strokeStyle='#2778bd';ctx.lineWidth=27;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(35,47);ctx.lineTo(54,91);ctx.stroke();
      ctx.strokeStyle='#8bdcff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(5,4);ctx.lineTo(38,51);ctx.lineTo(58,91);ctx.stroke();
      ctx.fillStyle='#0c2e60';ctx.strokeStyle='#70caff';ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(18,34);ctx.lineTo(52,42);ctx.lineTo(76,79);ctx.lineTo(67,109);ctx.lineTo(38,113);ctx.lineTo(20,82);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#10294a';ctx.strokeStyle='#b8e9ff';ctx.lineWidth=3;ctx.fillRect(43,80,29,36);ctx.strokeRect(43,80,29,36);
      ctx.save();ctx.translate(58,107);ctx.rotate(-0.06+stride*0.65+side*attackPhase*0.72);
      ctx.fillStyle='#16253d';ctx.fillRect(-8,-8,16,35);ctx.strokeStyle='#d6efff';ctx.lineWidth=2;ctx.strokeRect(-8,-8,16,35);
      ctx.strokeStyle='#e8f7ff';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-15,20);ctx.lineTo(15,20);ctx.stroke();
      var bladeGrad=ctx.createLinearGradient(-16,25,16,244);
      bladeGrad.addColorStop(0,'#effbff');bladeGrad.addColorStop(.22,'#8edcff');bladeGrad.addColorStop(.58,'#2d8bd1');bladeGrad.addColorStop(1,'#092e68');
      ctx.fillStyle=bladeGrad;ctx.strokeStyle='#d5f5ff';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(-11,24);ctx.lineTo(11,24);ctx.lineTo(24,205);ctx.lineTo(0,244);ctx.lineTo(-24,205);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,.88)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,29);ctx.lineTo(0,220);ctx.stroke();
      ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(92,195,255,.8)';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(0,35);ctx.lineTo(0,215);ctx.stroke();
      ctx.restore();ctx.restore();
    }
    ctx.restore();
  }

  // 须佐手臂：肩甲、上臂骨段、肘关节、前臂骨段和腕甲分节绘制。
  function drawMadaraRigidArm(ctx, side, shoulderX, shoulderY, elbowX, elbowY, wristX, wristY, scale) {
    ctx.save();ctx.scale(side,1);ctx.scale(scale||1,scale||1);ctx.lineCap='butt';ctx.lineJoin='miter';
    function bone(x1,y1,x2,y2,w){
      ctx.strokeStyle='#04142f';ctx.lineWidth=w+16;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
      ctx.strokeStyle='#174f87';ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
      ctx.strokeStyle='#9cddff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x1-w*.2,y1-3);ctx.lineTo(x2-w*.2,y2-3);ctx.stroke();
      ctx.strokeStyle='#d4f4ff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x1+w*.18,y1+3);ctx.lineTo(x2+w*.18,y2+3);ctx.stroke();
    }
    bone(shoulderX,shoulderY,elbowX,elbowY,34);
    ctx.fillStyle='#0a2853';ctx.strokeStyle='#a5e5ff';ctx.lineWidth=5;ctx.beginPath();ctx.arc(elbowX,elbowY,25,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#2a79b5';ctx.beginPath();ctx.arc(elbowX,elbowY,12,0,Math.PI*2);ctx.fill();
    bone(elbowX,elbowY,wristX,wristY,31);
    ctx.fillStyle='#0b2d5d';ctx.strokeStyle='#b6edff';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(wristX-24,wristY-23);ctx.lineTo(wristX+22,wristY-28);ctx.lineTo(wristX+34,wristY+5);ctx.lineTo(wristX+18,wristY+34);ctx.lineTo(wristX-27,wristY+25);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#d8f7ff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(wristX-14,wristY-10);ctx.lineTo(wristX+15,wristY-13);ctx.stroke();ctx.restore();
  }

  // 半身须佐：腰部以下截断，双臂使用分节骨架与硬质护甲。
  function drawMadaraHalfSlamEffect(ctx,ef,prog){
    var phase=Math.max(0,Math.min(1,prog/0.88)),lift=phase<0.48?phase/0.48:1,slam=phase<0.48?0:(phase-0.48)/0.52;
    var armY=-285+slam*235,armSpread=105-lift*28+slam*18;
    ctx.save();ctx.translate(ef.x,ef.y);ctx.globalCompositeOperation='lighter';
    var aura=ctx.createRadialGradient(0,-120,12,0,-120,260);aura.addColorStop(0,'rgba(55,160,255,.34)');aura.addColorStop(1,'rgba(35,105,220,0)');
    ctx.fillStyle=aura;ctx.beginPath();ctx.ellipse(0,-120,220,260,0,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='#071b3f';ctx.strokeStyle='#65c5ff';ctx.lineWidth=9;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(-145,-82);ctx.lineTo(-178,-190);ctx.lineTo(-126,-275);ctx.lineTo(-55,-315);ctx.lineTo(0,-294);ctx.lineTo(55,-315);ctx.lineTo(126,-275);ctx.lineTo(178,-190);ctx.lineTo(145,-82);ctx.lineTo(92,-20);ctx.lineTo(0,18);ctx.lineTo(-92,-20);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#0d2d5b';ctx.strokeStyle='#8bdcff';ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(-65,-245);ctx.lineTo(-91,-300);ctx.lineTo(-43,-284);ctx.lineTo(-18,-337);ctx.lineTo(0,-300);ctx.lineTo(18,-337);ctx.lineTo(43,-284);ctx.lineTo(91,-300);ctx.lineTo(65,-245);ctx.lineTo(0,-215);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#bff0ff';ctx.shadowColor='#66caff';ctx.shadowBlur=18;ctx.fillRect(-43,-245,25,10);ctx.fillRect(18,-245,25,10);ctx.shadowBlur=0;
    for(var arm=-1;arm<=1;arm+=2){
      var shoulderX=arm*128,elbowX=arm*(150-lift*18),wristX=arm*(130-lift*12);
      var elbowY=-205-lift*105+slam*145,wristY=-365+slam*275;
      drawMadaraRigidArm(ctx,arm,Math.abs(shoulderX),-215,Math.abs(elbowX),elbowY,Math.abs(wristX),wristY,1);
    }
    if(slam>0.05){ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(139,220,255,'+(0.92-slam*.35)+')';ctx.lineWidth=11;
      for(var crack=0;crack<12;crack++){var a=crack*Math.PI/6;ctx.beginPath();ctx.moveTo(0,22);ctx.lineTo(Math.cos(a)*105*(.35+slam),22+Math.sin(a)*72*(.35+slam));ctx.stroke();}
      ctx.strokeStyle='rgba(230,250,255,'+(0.78-slam*.3)+')';ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(0,22,145+slam*120,34+slam*38,0,0,Math.PI*2);ctx.stroke();}
    ctx.restore();
  }

  // 天碍震星：超大蓝白陨石从视野上方穿过火焰尾迹坠落。
  function drawMadaraMeteorEffect(ctx,ef,prog){
    var mx=ef.x; // 陨石始终从斑的正上方垂直落下，不横向漂移。
    var my=ef.startY+(ef.targetY-ef.startY)*prog;
    var scale=7.6,rot=Math.sin(prog*1.7)*0.018;
    // 大气层冲击波：多层压缩气环、超长等离子尾焰和蓝白色破空流线。
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    var trail=ctx.createLinearGradient(mx,my-2050,mx,my+650);
    trail.addColorStop(0,'rgba(110,20,0,0)');trail.addColorStop(.24,'rgba(255,75,12,.18)');
    trail.addColorStop(.58,'rgba(255,145,28,.48)');trail.addColorStop(1,'rgba(255,244,190,.98)');
    ctx.strokeStyle=trail;ctx.lineWidth=560;ctx.beginPath();ctx.moveTo(mx,my-1950);ctx.bezierCurveTo(mx-210,my-1050,mx+170,my-300,mx,my+620);ctx.stroke();
    for(var streak=0;streak<18;streak++){
      var sx=mx+Math.sin(streak*2.37+animTime*1.8)*340;
      var sy=my-1650+streak*118;
      ctx.strokeStyle='rgba(255,155,55,'+(0.18+0.035*(streak%5))+')';ctx.lineWidth=7+(streak%4)*3;
      ctx.beginPath();ctx.moveTo(sx-26,sy-240);ctx.quadraticCurveTo(sx+Math.sin(animTime*3+streak)*55,sy-70,sx,sy+150);ctx.stroke();
    }
    for(var ring=0;ring<3;ring++){
      var rr=360+ring*210+Math.sin(animTime*2+ring)*18;
      ctx.strokeStyle='rgba(255,190,95,'+(0.52-ring*.11)+')';ctx.lineWidth=16-ring*3;
      ctx.beginPath();ctx.ellipse(mx,my-1450+ring*150,rr,rr*.24,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
    // 巨石直径约 2,900 世界单位；落点时中心仍在玩家上方 1,180，屏幕内只露出下方约三分之一，底缘正好撞上须佐。
    ctx.save();ctx.translate(mx,my);ctx.scale(scale,scale);ctx.rotate(rot);ctx.globalCompositeOperation='source-over';
    var rock=ctx.createRadialGradient(-55,-85,12,0,0,190);
    rock.addColorStop(0,'#75604b');rock.addColorStop(.16,'#574333');rock.addColorStop(.48,'#30251f');rock.addColorStop(.78,'#191614');rock.addColorStop(1,'#080707');
    ctx.fillStyle=rock;ctx.strokeStyle='#ff9a32';ctx.lineWidth=7;
    ctx.beginPath();ctx.moveTo(-115,-35);ctx.lineTo(-98,-135);ctx.lineTo(-36,-177);ctx.lineTo(50,-184);ctx.lineTo(128,-126);ctx.lineTo(174,-35);ctx.lineTo(144,79);ctx.lineTo(66,158);ctx.lineTo(-42,181);ctx.lineTo(-135,112);ctx.lineTo(-176,24);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='rgba(8,18,34,.62)';
    for(var crater=0;crater<9;crater++){var ca=crater*2.399,cr=45+(crater%3)*36;ctx.beginPath();ctx.ellipse(Math.cos(ca)*cr,Math.sin(ca)*cr,17+(crater%4)*5,12+(crater%3)*4,ca,0,Math.PI*2);ctx.fill();}
    // 岩层裂隙透出熔岩橙黄光，参照视频中的灼热龟裂陨石。
    ctx.globalCompositeOperation='lighter';ctx.shadowColor='#ff6a16';ctx.shadowBlur=42;
    ctx.strokeStyle='rgba(255,174,48,.98)';ctx.lineWidth=8;ctx.beginPath();
    ctx.moveTo(-78,-112);ctx.lineTo(-35,-55);ctx.lineTo(-52,8);ctx.lineTo(8,55);ctx.lineTo(28,128);
    ctx.moveTo(42,-156);ctx.lineTo(22,-92);ctx.lineTo(91,-38);ctx.lineTo(72,38);ctx.stroke();ctx.shadowBlur=0;
    ctx.restore();
  }

  // 双面须佐短暂现身，双重面甲和举臂托举陨石。
  function drawMadaraDoubleSusanooEffect(ctx,ef,prog){
    var fade=Math.min(1,prog*5+.25)*Math.min(1,(1-prog)*5+.25);
    ctx.save();ctx.translate(ef.x,ef.y-12);ctx.globalAlpha=fade;ctx.globalCompositeOperation='lighter';
    var aura=ctx.createRadialGradient(0,-110,10,0,-110,310);aura.addColorStop(0,'rgba(85,185,255,.32)');aura.addColorStop(1,'rgba(20,65,160,0)');
    ctx.fillStyle=aura;ctx.beginPath();ctx.ellipse(0,-120,270,300,0,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='#071b3e';ctx.strokeStyle='#67c7ff';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(-155,-58);ctx.lineTo(-188,-175);ctx.lineTo(-126,-265);ctx.lineTo(-44,-300);ctx.lineTo(0,-272);ctx.lineTo(44,-300);ctx.lineTo(126,-265);ctx.lineTo(188,-175);ctx.lineTo(155,-58);ctx.lineTo(90,63);ctx.lineTo(0,104);ctx.lineTo(-90,63);ctx.closePath();ctx.fill();ctx.stroke();
    for(var face=-1;face<=1;face+=2){ctx.save();ctx.translate(face*61,-215);ctx.scale(face,1);ctx.fillStyle='#123c70';ctx.strokeStyle='#a0e5ff';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-51,-23);ctx.lineTo(-70,-71);ctx.lineTo(-34,-61);ctx.lineTo(-15,-103);ctx.lineTo(0,-73);ctx.lineTo(15,-103);ctx.lineTo(34,-61);ctx.lineTo(70,-71);ctx.lineTo(51,-23);ctx.lineTo(34,28);ctx.lineTo(0,52);ctx.lineTo(-34,28);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#e4fbff';ctx.fillRect(-30,-18,18,7);ctx.fillRect(12,-18,18,7);ctx.restore();}
    for(var ultSide=-1;ultSide<=1;ultSide+=2) drawMadaraRigidArm(ctx,ultSide,145,-115,ultSide*190,-178,ultSide*225,-230,1.05);
    ctx.restore();
  }

  function drawMadaraCinematic(ctx,g){
    var c=g.madaraCinematic;if(!c)return;var t=c.t,W=CFG.W,H=CFG.H;
    ctx.save();var shake=t>2.62&&t<3.05?7:((t>3.58&&t<4.12)?10:0);if(shake)ctx.translate(Math.sin(t*77)*shake,Math.cos(t*69)*shake);ctx.fillStyle='#171827';ctx.fillRect(0,0,W,H);
    var sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#17142b');sky.addColorStop(.48,'#51415c');sky.addColorStop(1,'#171a25');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    // 暴风云与远山：以层叠剪影建立电影式远景纵深。
    ctx.save();ctx.globalAlpha=.58;for(var cloud=0;cloud<7;cloud++){var cx=cloud*132-35,cy=155+(cloud%3)*58;var cg=ctx.createRadialGradient(cx,cy,8,cx,cy,170);cg.addColorStop(0,'rgba(112,83,145,.34)');cg.addColorStop(1,'rgba(20,18,37,0)');ctx.fillStyle=cg;ctx.beginPath();ctx.ellipse(cx,cy,180,86,0,0,Math.PI*2);ctx.fill();}ctx.restore();
    function ridge(points,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(var q=1;q<points.length;q++)ctx.lineTo(points[q][0],points[q][1]);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fill();}
    ridge([[0,590],[90,420],[180,535],[280,350],[380,520],[495,390],[610,535],[720,420]],'#302d42');
    ridge([[0,710],[115,550],[205,665],[330,505],[455,670],[575,535],[720,690]],'#242535');
    ridge([[0,870],[120,760],[230,845],[360,720],[500,850],[620,745],[720,830]],'#1b202d');
    // 山谷地面透视线与碎石。
    var ground=ctx.createLinearGradient(0,760,0,H);ground.addColorStop(0,'#39313a');ground.addColorStop(1,'#10151d');ctx.fillStyle=ground;ctx.beginPath();ctx.moveTo(0,790);ctx.lineTo(720,790);ctx.lineTo(720,H);ctx.lineTo(0,H);ctx.fill();
    ctx.strokeStyle='rgba(177,143,139,.18)';ctx.lineWidth=2;for(var li=0;li<11;li++){var lx=li*82-40;ctx.beginPath();ctx.moveTo(360,790);ctx.lineTo(lx,H);ctx.stroke();}
    for(var rock=0;rock<34;rock++){var rx=(rock*97+31)%720,ry=825+(rock*67)%420;ctx.fillStyle=rock%3?'rgba(8,11,18,.62)':'rgba(139,108,103,.22)';ctx.beginPath();ctx.moveTo(rx,ry);ctx.lineTo(rx+12+(rock%5)*5,ry-5-(rock%4)*4);ctx.lineTo(rx+30,ry+5);ctx.lineTo(rx+7,ry+11);ctx.closePath();ctx.fill();}
    // 斑站在谷地中央，举手召唤；镜头构图保持人物处于陨石落点前景。
    ctx.save();ctx.globalAlpha=1;drawHeroModel(ctx,'madara',360,1052,false,0,-1);ctx.restore();
    // 漫画式标题框从左侧高速切入，停留后淡出。
    var titleIn=Math.max(0,Math.min(1,(t-.08)/.42)),titleOut=t>3.7?Math.max(0,1-(t-3.7)/.55):1;
    if(titleIn>0&&titleOut>0){ctx.save();ctx.globalAlpha=titleOut;var tx=-270+Math.pow(titleIn,0.55)*292;ctx.translate(tx,0);ctx.rotate(-.035);ctx.fillStyle='#f1e9d9';ctx.strokeStyle='#17131c';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(22,255);ctx.lineTo(270,225);ctx.lineTo(248,430);ctx.lineTo(208,402);ctx.lineTo(175,454);ctx.lineTo(151,405);ctx.lineTo(26,425);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#8c1f2d';ctx.font='900 55px sans-serif';ctx.textAlign='center';ctx.shadowColor='#32151b';ctx.shadowBlur=8;ctx.fillText('天碍震星',145,340);ctx.restore();}
    function meteor(x,y,r,alpha,cracked,rotation,trailScale){
      ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(rotation||0);
      // 圆形陨石的火焰尾迹，始终朝上。
      ctx.save();ctx.globalCompositeOperation='lighter';
      trailScale=trailScale===undefined?1:trailScale;
      for(var trail=0;trail<9;trail++){
        var tx=(trail-4)*r*.105*trailScale,ty=-r*(.72+trail*.19)*trailScale;
        var tw=r*(.10+(trail%3)*.025)*trailScale,th=r*(.34+(trail%4)*.08)*trailScale;
        var tg=ctx.createLinearGradient(tx,ty+th,tx,ty-th*.18);
        tg.addColorStop(0,'rgba(255,92,28,0)');
        tg.addColorStop(.52,'rgba(255,126,48,.22)');
        tg.addColorStop(1,'rgba(255,226,157,.72)');
        ctx.fillStyle=tg;ctx.beginPath();ctx.ellipse(tx,ty,tw,th,.04*(trail-4),0,Math.PI*2);ctx.fill();
      }
      var auraRadius=r*1.9*trailScale;
      var aura=ctx.createRadialGradient(0,0,r*.18*trailScale,0,0,auraRadius);
      aura.addColorStop(0,'rgba(255,143,62,.62)');aura.addColorStop(.48,'rgba(255,92,29,.2)');aura.addColorStop(1,'rgba(255,85,20,0)');
      ctx.fillStyle=aura;ctx.beginPath();ctx.arc(0,0,auraRadius,0,Math.PI*2);ctx.fill();ctx.restore();
      // 完整圆形岩体：球面明暗、环形岩层与陨坑，不再使用多边形轮廓。
      var rg=ctx.createRadialGradient(-r*.34,-r*.42,r*.035,r*.08,r*.12,r*1.08);
      rg.addColorStop(0,'#b7a08a');rg.addColorStop(.18,'#88705b');rg.addColorStop(.48,'#55463e');rg.addColorStop(.78,'#29252a');rg.addColorStop(1,'#10121b');
      ctx.fillStyle=rg;ctx.strokeStyle='#c08a5c';ctx.lineWidth=Math.max(4,r*.025);
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.save();ctx.beginPath();ctx.arc(0,0,r*.97,0,Math.PI*2);ctx.clip();
      // 受压时球体逐渐被压扁，裂缝随压力从接触中心向外扩展。
      var crackProgress=typeof cracked==='number'?Math.max(0,Math.min(1,cracked)):(cracked?1:0);
      ctx.strokeStyle='rgba(205,166,128,.22)';ctx.lineWidth=Math.max(3,r*.018);
      for(var band=0;band<4;band++){ctx.beginPath();ctx.ellipse(-r*.08,r*.05,r*(.42+band*.13),r*(.28+band*.14),-.35+band*.18,Math.PI*.08,Math.PI*1.78);ctx.stroke();}
      for(var crater=0;crater<16;crater++){
        var ca=crater*2.399,cr=r*(.16+(crater%5)*.12),cx=Math.cos(ca)*cr,cy=Math.sin(ca)*cr;
        ctx.fillStyle='rgba(8,9,15,.5)';ctx.beginPath();ctx.ellipse(cx,cy,r*.075,r*.052,ca,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='rgba(211,171,132,.28)';ctx.lineWidth=Math.max(2,r*.009);ctx.beginPath();ctx.arc(cx-r*.012,cy-r*.012,r*.07,Math.PI*1.05,Math.PI*1.85);ctx.stroke();
      }
      // 圆形岩体的放射裂纹。
      if(crackProgress>0){
        ctx.save();ctx.globalCompositeOperation='lighter';ctx.shadowColor='#ff9d45';ctx.shadowBlur=10+crackProgress*28;
        ctx.strokeStyle='rgba(255,224,160,'+(.35+.65*crackProgress)+')';
        ctx.lineWidth=Math.max(3,r*(.008+.016*crackProgress));ctx.lineCap='round';ctx.beginPath();
        for(var crack=0;crack<12;crack++){
          var ca2=crack*Math.PI*2/12+(crack%2)*.12;
          var reach=r*(.18+.78*crackProgress);
          var ex=Math.cos(ca2)*reach,ey=Math.sin(ca2)*reach;
          var mx2=Math.cos(ca2+.16)*reach*.48,my2=Math.sin(ca2+.16)*reach*.48;
          ctx.moveTo(0,0);ctx.lineTo(mx2,my2);ctx.lineTo(ex,ey);
          if(crackProgress>.28){var branch=r*(.22+.42*crackProgress);ctx.moveTo(mx2,my2);ctx.lineTo(Math.cos(ca2-.22)*branch,Math.sin(ca2-.22)*branch);}
        }
        ctx.stroke();
        // 裂缝内部的熔光由暗转亮，强化岩体正在承受挤压的感觉。
        ctx.strokeStyle='rgba(255,130,58,'+(.12+.58*crackProgress)+')';
        ctx.lineWidth=Math.max(2,r*.009);ctx.stroke();ctx.restore();
      }
      ctx.restore();
      // 圆形外缘的热熔光边。
      ctx.strokeStyle='rgba(255,164,91,.58)';ctx.lineWidth=Math.max(3,r*.012);
      ctx.beginPath();ctx.arc(0,0,r*.985,-Math.PI*.88,Math.PI*.78);ctx.stroke();
      ctx.restore();
    }
    // 第一颗陨石：半径从 120 增至 240，完整圆形垂直落下并停留在撞击位置。
    var firstFall=Math.max(0,Math.min(1,(t-.52)/.48)),firstY=80+firstFall*675;
    var press=Math.max(0,Math.min(1,(t-2.65)/.40));
    var smallY=firstY+press*150;
    var crumble=Math.max(0,Math.min(1,(t-3.05)/.52));
    // 大陨石持续下压时，小陨石先缓慢压缩，再由接触点向外逐级开裂。
    var squeeze=Math.max(0,Math.min(1,(t-2.56)/.78));
    var smallCrack=Math.max(0,Math.min(1,(t-2.52)/.78));
    if(t>.52&&t<3.62){
      ctx.save();ctx.translate(360,smallY);ctx.scale(1,1-squeeze*.22);ctx.translate(-360,-smallY);
      meteor(360,smallY,240,Math.max(.04,1-crumble*.96),smallCrack,0);
      ctx.restore();
    }
    // 小陨石被大陨石压裂后逐渐崩解：碎块向下挤出、向两侧散落并逐渐消失。
    if(t>=2.78&&t<3.68){
      var cp=Math.max(0,Math.min(1,(t-2.78)/.82));
      for(var shard=0;shard<20;shard++){
        var sa=shard*2.399,spread=cp*(24+(shard%5)*16),fall=cp*(18+(shard%6)*23);
        var sx=360+Math.cos(sa)*spread,sy=smallY+Math.sin(sa)*spread*.72+fall;
        ctx.save();ctx.globalAlpha=(1-cp*.88)*(.72+(shard%4)*.07);ctx.translate(sx,sy);ctx.rotate(sa+cp*2.4);
        ctx.fillStyle=shard%3?'#695447':'#b18a68';ctx.strokeStyle='rgba(255,184,112,.72)';ctx.lineWidth=3;
        ctx.beginPath();ctx.moveTo(-18,-10);ctx.lineTo(9,-21);ctx.lineTo(22,3);ctx.lineTo(2,19);ctx.lineTo(-20,9);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
      }
    }
    // 第二颗陨石：完整圆形，仍从正上方垂直落下；先压住小陨石，再继续砸向地面。
    var secondApproach=Math.max(0,Math.min(1,(t-1.88)/.77));
    var secondPress=Math.max(0,Math.min(1,(t-2.65)/1.0));
    var secondY=-234+secondApproach*504+secondPress*485;
    if(t>1.88&&t<3.78){meteor(360,secondY,390,Math.min(1,(t-1.88)*2),false,0,.28);}
    // 撞击后裂纹由中心向外扩散；冲击波与岩屑在爆炸前短暂喷出。
    if(t>=2.70&&t<3.78){
      var impact=Math.min(1,(t-2.70)/.42),fracture=Math.min(1,(t-2.82)/.58);
      ctx.save();ctx.globalCompositeOperation='lighter';
      ctx.strokeStyle='rgba(255,210,142,'+(.25+.72*impact)+')';ctx.lineWidth=5+fracture*5;ctx.shadowColor='#ff8a32';ctx.shadowBlur=18+fracture*20;
      ctx.beginPath();
      ctx.moveTo(360,625);ctx.lineTo(338,650);ctx.lineTo(354,675);ctx.lineTo(326,705);
      ctx.moveTo(375,632);ctx.lineTo(397,655);ctx.lineTo(382,681);ctx.lineTo(410,710);
      ctx.moveTo(360,668);ctx.lineTo(345,690);ctx.lineTo(360,716);ctx.lineTo(350,739);
      ctx.moveTo(368,668);ctx.lineTo(386,690);ctx.lineTo(375,715);ctx.stroke();
      for(var ring=0;ring<3;ring++){var rp=Math.max(0,Math.min(1,(t-2.72-ring*.075)/.62));ctx.strokeStyle='rgba(255,156,83,'+((1-rp)*.72)+')';ctx.lineWidth=5-ring;ctx.beginPath();ctx.ellipse(360,720,35+rp*(180+ring*42),13+rp*(58+ring*12),0,0,Math.PI*2);ctx.stroke();}
      // 碎岩从撞击点向外飞散，随后被最终爆炸吞没。
      for(var debris=0;debris<18;debris++){var da=debris*2.399,dp=Math.max(0,Math.min(1,(t-2.92)/.62)),dd=dp*(35+(debris%6)*15);ctx.save();ctx.translate(360+Math.cos(da)*dd,700+Math.sin(da)*dd*.62);ctx.rotate(da+dp*1.8);ctx.fillStyle='rgba(255,'+(105+(debris%4)*28)+', '+(48+(debris%3)*20)+','+(1-dp*.25)+')';ctx.beginPath();ctx.moveTo(-5,-8);ctx.lineTo(8,-4);ctx.lineTo(5,9);ctx.lineTo(-7,5);ctx.closePath();ctx.fill();ctx.restore();}
      ctx.restore();
    }
    if(t>=3.58){var ep=Math.min(1,(t-3.58)/.78),er=100+ep*490;ctx.save();ctx.globalCompositeOperation='lighter';var eg=ctx.createRadialGradient(360,720,12,360,720,er);eg.addColorStop(0,'rgba(255,255,235,'+(1-ep*.55)+')');eg.addColorStop(.2,'rgba(255,190,100,'+(1-ep*.4)+')');eg.addColorStop(.55,'rgba(245,75,32,'+(1-ep*.65)+')');eg.addColorStop(1,'rgba(80,25,35,0)');ctx.fillStyle=eg;ctx.beginPath();ctx.arc(360,720,er,0,Math.PI*2);ctx.fill();for(var shard=0;shard<34;shard++){var sa=shard*2.399,sd=er*(.38+(.42*Math.sin(shard*4)));ctx.strokeStyle='rgba(255,190,112,'+(.9*(1-ep*.55))+')';ctx.lineWidth=3+(shard%5);ctx.beginPath();ctx.moveTo(360+Math.cos(sa)*sd*.18,720+Math.sin(sa)*sd*.18);ctx.lineTo(360+Math.cos(sa)*sd,720+Math.sin(sa)*sd);ctx.stroke();}ctx.restore();ctx.fillStyle='rgba(31,27,37,'+Math.min(.72,ep*.78)+')';ctx.beginPath();ctx.ellipse(360,715,er*.92,er*.42,0,0,Math.PI*2);ctx.fill();}
    // 冲击时的镜头震动与白热闪光，限制在爆点阶段避免持续遮蔽画面。
    if(t>3.58&&t<4.0){ctx.fillStyle='rgba(255,245,220,'+(1-(t-3.58)/.42)*.68+')';ctx.fillRect(0,0,W,H);}
    ctx.restore();
  }

  function drawPlay(ctx, g) {
    var cam = camPos(g);
    var ms = CFG.MAP_SCALE;
    drawBackground(ctx, CFG.HUD_H, cam);
    // v3.7.3：奥义全屏背景（含角色、怪物一起震动）。放在世界层之前铺满，
    // 之后的角色/怪物/特效都画在它上面并跟着一起抖。
    drawUltBackdrop(ctx, g);
    ctx.save();
    // 世界 -> 屏幕：先平移到 HUD 下方，再按 MAP_SCALE 放大
    ctx.translate(0, CFG.HUD_H);
    ctx.scale(ms, ms);
    ctx.translate(-cam.x, -cam.y);

    // 范围技能光效（仅柱间/斑的自中心范围奥义；佐助落点/小樱冲击波有专属视效）
    var h = C.HEROES[g.hero];
    if (g.skillFlash > 0 && (g.hero === 'hashirama' || g.hero === 'madara')) {
      var k = g.skillFlash / 0.35;
      ctx.fillStyle = hexA(h.color, 0.08 + 0.22 * k);
      ctx.beginPath(); ctx.arc(g.player.x, g.player.y, h.skillRadius, 0, Math.PI * 2); ctx.fill();
    }

    // 地面预警：蜈蚣红圈、犀牛锁定路径/冲刺走廊（画在怪物和角色下方）。
    drawEnemyWarnings(ctx, g);

    // 通灵兽（畜生道召唤的小怪）
    for (var i = 0; i < g.minions.length; i++) {
      var m = g.minions[i];
      if (!drawSprite(ctx, SPRITES.summons[0][Math.floor(animTime * 6) % 2], m.x, m.y, 18)) {
        drawSummon(ctx, 0, m.x, m.y, 15);
      }
    }

    // 敌人（先画小怪再画 Boss，Boss 名字最后统一画，避免互相盖住）
    for (var j = 0; j < g.enemies.length; j++) {
      var e = g.enemies[j];
      if (e.boss) continue;
      // 蜈蚣遁地/红圈预警期间隐藏且不可选中；变色龙隐身时只留下淡淡轮廓。
      if (e.summon === 3 && (e.burrowState || 0) !== 0) continue;
      var ghost = e.summon === 1 && e.stealthed;
      ctx.save();
      if (ghost) ctx.globalAlpha = 0.18;
      var sid = e.summon === undefined ? 0 : e.summon;
      var frames = SPRITES.summons[sid] || SPRITES.summons[0];
      var sframe = frames[Math.floor(animTime * 7 + sid) % 2];
      if (!drawSprite(ctx, sframe, e.x, e.y, e.radius * 1.15)) {
        drawSummon(ctx, sid, e.x, e.y, e.radius, e.color);
      }
      if (e.hp < e.maxHp) {
        ctx.fillStyle = '#452b31';
        rr(ctx, e.x - 20, e.y - e.radius - 14, 40, 6, 3); ctx.fill();
        ctx.fillStyle = '#e34b4b';
        rr(ctx, e.x - 20, e.y - e.radius - 14, Math.max(2, 40 * e.hp / e.maxHp), 6, 3); ctx.fill();
      }
      ctx.restore();
    }

    // 血包：红色医疗包，拾取后恢复 10% 最大生命值。
    for (var bi = 0; bi < (g.bloodPacks || []).length; bi++) {
      var bp = g.bloodPacks[bi], pulse = 1 + Math.sin(animTime * 5 + bp.id) * 0.10;
      ctx.save(); ctx.translate(bp.x,bp.y); ctx.scale(pulse,pulse);
      ctx.fillStyle = 'rgba(255,70,85,0.22)'; ctx.beginPath(); ctx.arc(0,0,25,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#d9364b'; ctx.strokeStyle = '#ffd8dc'; ctx.lineWidth = 3; rr(ctx,-14,-18,28,36,7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; rr(ctx,-5,-12,10,24,2); ctx.fill(); rr(ctx,-11,-5,22,10,2); ctx.fill(); ctx.restore();
    }
    // 经验球
    for (var oi = 0; oi < g.orbs.length; oi++) {
      var o = g.orbs[oi];
      var bob = Math.sin(o.bob + o.t * 6) * 2;
      ctx.fillStyle = 'rgba(120,220,255,0.25)';
      ctx.beginPath(); ctx.arc(o.x, o.y + bob, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fe3ff';
      ctx.beginPath(); ctx.arc(o.x, o.y + bob, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(o.x - 2, o.y + bob - 2, 2, 0, Math.PI * 2); ctx.fill();
    }
    for (var j2 = 0; j2 < g.enemies.length; j2++) {
      var e2 = g.enemies[j2];
      if (!e2.boss) continue;
      drawNinja(ctx, e2.x, e2.y, e2.radius, e2.color, '', { rinnegan: e2.kind === 5 });
      var bw = e2.kind === 5 ? 170 : 96;
      ctx.fillStyle = '#452b31';
      rr(ctx, e2.x - bw / 2, e2.y - e2.radius - 26, bw, 9, 4); ctx.fill();
      ctx.fillStyle = '#e34b4b';
      rr(ctx, e2.x - bw / 2, e2.y - e2.radius - 26, Math.max(2, bw * Math.max(0, e2.hp / e2.maxHp)), 9, 4); ctx.fill();
    }

    if(g.hero==='madara'&&g.madaraSusanooT>0)drawMadaraSusanoo(ctx,g);

    // 玩家（名字统一在最后画一次）；跑动时播 4 帧跑步动画
    var p = g.player;
    var blink = g.hitFlash > 0 && Math.floor(g.hitFlash * 30) % 2 === 0;
    // 完全体须佐已经包覆斑本体；不要再把普通斑模型画在须佐胸甲前面遮住躯干。
    if (!blink && !(g.hero === 'madara' && g.madaraSusanooT > 0)) {
      var moving = g.input && (Math.abs(g.input.x) > 0.05 || Math.abs(g.input.y) > 0.05);
      var heroId = heroKey(g);
      var sp = SPRITES[heroId];
      var path = sp.idle;
      var hop = 0;
      if (moving) { path = sp.run[Math.floor(animTime * 10) % 4]; hop = Math.abs(Math.sin(animTime * 15)) * 2; }
      // 使用有四向朝向和跑步摆臂/摆腿的独立人物模型，不再旋转平面立绘。
      drawHeroModel(ctx, heroId, p.x, p.y, !!moving, moving ? g.input.x : (g.facingX || 0), moving ? g.input.y : (g.facingY === undefined ? 1 : g.facingY));
    }
    if(g.hero==='madara'&&g.madaraSusanooT>0)drawMadaraSusanooForeground(ctx,g);

    // v3.7.3：鸣人「影分身之术」的分身（半透明鸣人形象，只有普攻，敌人优先锁定它们）。
    if (g.hero === 'naruto' && g.shadowClones && g.shadowClones.length) {
      var nsp = SPRITES.naruto;
      for (var cli = 0; cli < g.shadowClones.length; cli++) {
        var cl = g.shadowClones[cli];
        ctx.save();
        ctx.globalAlpha = 0.62;
        var clMoving = !!cl.moving;
        drawHeroModel(ctx, 'naruto', cl.x, cl.y, clMoving,
          cl.facingX || 0, cl.facingY === undefined ? 1 : cl.facingY);
        ctx.restore();
        // 分身血条
        if (cl.hp < cl.maxHp) {
          ctx.fillStyle = '#4a2c1c';
          rr(ctx, cl.x - 16, cl.y - 34, 32, 5, 2.5); ctx.fill();
          ctx.fillStyle = '#f0a34b';
          rr(ctx, cl.x - 16, cl.y - 34, Math.max(2, 32 * Math.max(0, cl.hp / cl.maxHp)), 5, 2.5); ctx.fill();
        }
        // 分身小标记
        center(ctx, '分身', cl.x, cl.y + 40, 12, '#ffe1b0', 'rgba(0,0,0,0.7)');
      }
    }

    // 特效
    for (var k2 = 0; k2 < g.effects.length; k2++) {
      var ef = g.effects[k2];
      var prog = 1 - ef.t / ef.ttl;
      if (ef.type === 'slash') {
        ctx.strokeStyle = hexA(ef.color, 1 - prog);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 60 + 30 * prog, -0.9, 0.9);
        ctx.stroke();
      } else if (ef.type === 'nova') {
        ctx.strokeStyle = hexA(ef.color, 1 - prog);
        ctx.lineWidth = 8 * (1 - prog) + 2;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * (0.55 + 0.45 * prog), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = hexA(ef.color, 0.12 * (1 - prog));
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2); ctx.fill();
      } else if (ef.type === 'rasengan') {
        // 螺旋丸：从玩家飞向目标的一团蓝色旋转球
        var cx = ef.x + (ef.tx - ef.x) * prog;
        var cy = ef.y + (ef.ty - ef.y) * prog;
        drawRasengan(ctx, cx, cy, 15, animTime * 14 + prog * 6, 1 - prog * 0.4);
      } else if (ef.type === 'chidori') {
        // 千鸟：一条电弧 + 落点电光
        ctx.strokeStyle = hexA('#bfe4ff', 1 - prog);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        var seg = 6;
        for (var e1 = 1; e1 <= seg; e1++) {
          var f1 = e1 / seg;
          ctx.lineTo(ef.x + (ef.tx - ef.x) * f1 + (Math.random() - 0.5) * 18,
                     ef.y + (ef.ty - ef.y) * f1 + (Math.random() - 0.5) * 18);
        }
        ctx.stroke();
        ctx.strokeStyle = hexA('#ffffff', 1 - prog);
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ef.tx, ef.ty, 16 + 10 * prog, 0, Math.PI * 2); ctx.stroke();
      } else if (ef.type === 'punch') {
        // 怪力拳：一圈粉色冲击波
        ctx.strokeStyle = hexA('#ff9ec4', 1 - prog);
        ctx.lineWidth = 6 * (1 - prog) + 2;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, 40 + 70 * prog, 0, Math.PI * 2); ctx.stroke();
      } else if (ef.type === 'wood') {
        // 木遁：从地面伸出的树根
        for (var w1 = 0; w1 < 6; w1++) {
          var wa = w1 / 6 * Math.PI * 2 + animTime;
          var wr = ef.r * 0.5 * Math.min(1, prog * 2);
          ctx.strokeStyle = hexA('#5da66c', 1 - prog);
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(ef.x + Math.cos(wa) * 8, ef.y + Math.sin(wa) * 8);
          ctx.lineTo(ef.x + Math.cos(wa) * (8 + wr), ef.y + Math.sin(wa) * (8 + wr));
          ctx.stroke();
        }
        ctx.strokeStyle = hexA('#5da66c', 0.7 * (1 - prog));
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * 0.75, 0, Math.PI * 2); ctx.stroke();
      } else if (ef.type === 'blood_heal') {
        ctx.strokeStyle = 'rgba(100,255,160,' + (1-prog) + ')'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(ef.x,ef.y,28+70*prog,0,Math.PI*2); ctx.stroke();
      } else if(ef.type==='madara_scythe'){var sx=ef.dx||1,sy=ef.dy||0;ctx.save();ctx.translate(ef.x,ef.y);ctx.rotate(Math.atan2(sy,sx));ctx.strokeStyle='#182c4b';ctx.lineWidth=24;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(72,-20);ctx.lineTo(120,18);ctx.stroke();ctx.strokeStyle='#b9c3cc';ctx.lineWidth=9;ctx.stroke();ctx.restore();
      } else if(ef.type==='madara_arm_sweep'){var ap=1-ef.t/ef.ttl,ae=ap*ap*(3-2*ap),handX=-145+290*ae,handY=-35-Math.sin(ap*Math.PI)*52;ctx.save();ctx.translate(ef.x,ef.y);ctx.rotate(Math.atan2(ef.dy,ef.dx));drawMadaraRigidArm(ctx,1,28,-48,handX*.52,-65+ae*18,handX,handY,0.82);ctx.restore();
      } else if(ef.type==='madara_blade_fan'){var ap2=1-ef.t/ef.ttl,ae2=ap2*ap2*(3-2*ap2);ctx.save();ctx.translate(ef.x,ef.y);ctx.rotate(Math.atan2(ef.dy,ef.dx));ctx.globalCompositeOperation='lighter';for(var handSide=-1;handSide<=1;handSide+=2){ctx.save();ctx.globalAlpha=0.95-ap2*.45;var fromX=handSide<0?-225:225,toX=handSide<0?225:-225,fromY=handSide<0?-82:82,toY=handSide<0?-18:18;var startX=fromX+(toX-fromX)*ae2*.22,endX=fromX+(toX-fromX)*Math.min(1,ae2+.22);var trail=ctx.createLinearGradient(startX,fromY,endX,toY);trail.addColorStop(0,'rgba(205,245,255,.95)');trail.addColorStop(.48,'rgba(75,174,255,.82)');trail.addColorStop(1,'rgba(35,115,245,0)');ctx.strokeStyle=trail;ctx.lineWidth=31;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(startX,fromY);ctx.quadraticCurveTo((startX+endX)*.5,handSide<0?-155:155,endX,toY);ctx.stroke();ctx.strokeStyle='rgba(235,252,255,.95)';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(startX,fromY);ctx.quadraticCurveTo((startX+endX)*.5,handSide<0?-155:155,endX,toY);ctx.stroke();ctx.restore();}ctx.restore();
      } else if(ef.type==='madara_double_burst'){ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(80,185,255,'+(0.95*(1-prog))+')';ctx.lineWidth=12*(1-prog)+2;ctx.beginPath();ctx.arc(ef.x,ef.y,ef.r*(0.25+0.75*prog),0,Math.PI*2);ctx.stroke();ctx.strokeStyle='rgba(210,245,255,'+(0.75*(1-prog))+')';ctx.lineWidth=4;ctx.beginPath();ctx.arc(ef.x,ef.y,ef.r*(0.15+0.7*prog),0,Math.PI*2);ctx.stroke();ctx.restore();
      } else if(ef.type==='madara_ground_crack'){var crp=Math.max(0,Math.min(1,ef.t/ef.ttl)),cnx=-ef.dy,cny=ef.dx;ctx.save();ctx.lineCap='round';ctx.strokeStyle='rgba(35,45,58,'+(0.95*crp)+')';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(ef.x,ef.y);ctx.lineTo(ef.x+ef.dx*ef.len,ef.y+ef.dy*ef.len);ctx.stroke();ctx.strokeStyle='rgba(110,190,255,'+(0.85*crp)+')';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ef.x+cnx*ef.halfWidth,ef.y+cny*ef.halfWidth);ctx.lineTo(ef.x+ef.dx*ef.len+cnx*ef.halfWidth*0.35,ef.y+ef.dy*ef.len+cny*ef.halfWidth*0.35);ctx.moveTo(ef.x-cnx*ef.halfWidth,ef.y-cny*ef.halfWidth);ctx.lineTo(ef.x+ef.dx*ef.len-cnx*ef.halfWidth*0.35,ef.y+ef.dy*ef.len-cny*ef.halfWidth*0.35);ctx.stroke();ctx.restore();
      } else if(ef.type==='madara_susanoo_slash'){var snx=-ef.dy,sny=ef.dx;ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='rgba(105,195,255,'+(0.95*(1-prog))+')';ctx.lineWidth=ef.halfWidth*1.2;ctx.beginPath();ctx.moveTo(ef.x,ef.y);ctx.lineTo(ef.x+ef.dx*ef.len,ef.y+ef.dy*ef.len);ctx.stroke();ctx.strokeStyle='rgba(235,250,255,'+(0.95*(1-prog))+')';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(ef.x,ef.y);ctx.lineTo(ef.x+ef.dx*ef.len,ef.y+ef.dy*ef.len);ctx.stroke();ctx.restore();
      } else if(ef.type==='madara_ult_half_susanoo'){drawMadaraHalfSlamEffect(ctx,ef,0.4);
      } else if(ef.type==='madara_double_susanoo_ult'){drawMadaraDoubleSusanooEffect(ctx,ef,prog);
      } else if(ef.type==='madara_meteor'){drawMadaraMeteorEffect(ctx,ef,prog);
      } else if(ef.type==='madara_half_slam'){drawMadaraHalfSlamEffect(ctx,ef,prog);
      } else if(ef.type==='madara_half_slam'){drawMadaraHalfSlamEffect(ctx,ef,prog);      } else if(ef.type==='madara_half_impact'||ef.type==='madara_meteor_impact'){ctx.save();ctx.globalCompositeOperation='lighter';var blastR=ef.r*(0.18+0.82*prog);if(ef.type==='madara_meteor_impact'){var bloom=ctx.createRadialGradient(ef.x,ef.y,8,ef.x,ef.y,blastR);bloom.addColorStop(0,'rgba(255,255,255,'+(0.98*(1-prog*.35))+')');bloom.addColorStop(.16,'rgba(255,250,225,'+(0.88*(1-prog))+')');bloom.addColorStop(.42,'rgba(255,170,82,'+(0.52*(1-prog))+')');bloom.addColorStop(1,'rgba(80,170,255,0)');ctx.fillStyle=bloom;ctx.beginPath();ctx.arc(ef.x,ef.y,blastR,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(255,255,245,'+(0.98*(1-prog))+')';ctx.lineWidth=52*(1-prog)+8;ctx.beginPath();ctx.arc(ef.x,ef.y,blastR*.72,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='rgba(110,205,255,'+(0.92*(1-prog))+')';ctx.lineWidth=28*(1-prog)+5;ctx.beginPath();ctx.arc(ef.x,ef.y,blastR,0,Math.PI*2);ctx.stroke();}else{ctx.strokeStyle='rgba(125,210,255,'+(1-prog)+')';ctx.lineWidth=14;ctx.beginPath();ctx.arc(ef.x,ef.y,blastR,0,Math.PI*2);ctx.stroke();}ctx.strokeStyle='rgba(235,250,255,'+(0.85*(1-prog))+')';ctx.lineWidth=5;for(var spi=0;spi<16;spi++){var sa=spi*Math.PI/8;ctx.beginPath();ctx.moveTo(ef.x+Math.cos(sa)*ef.r*0.16,ef.y+Math.sin(sa)*ef.r*0.16);ctx.lineTo(ef.x+Math.cos(sa)*ef.r*(0.65+0.35*prog),ef.y+Math.sin(sa)*ef.r*(0.65+0.35*prog));ctx.stroke();}ctx.restore();
      } else if(ef.type==='madara_susanoo_on'||ef.type==='madara_rebirth'){ctx.save();ctx.strokeStyle='rgba(85,185,255,'+(0.9*(1-prog))+')';ctx.lineWidth=9*(1-prog)+2;for(var rr2=0;rr2<3;rr2++){ctx.beginPath();ctx.arc(ef.x,ef.y,40+rr2*30+prog*90,0,Math.PI*2);ctx.stroke();}ctx.restore();
      } else if (ef.type === 'susanoo') {
        // 须佐能乎：暗红色巨臂横扫
        ctx.strokeStyle = hexA('#9a4a4a', 1 - prog);
        ctx.lineWidth = 14 * (1 - prog) + 4;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, 90, -1.1 + prog * 1.4, 0.4 + prog * 1.4);
        ctx.stroke();
        ctx.strokeStyle = hexA('#ffb3b3', 0.8 * (1 - prog));
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, 90, -1.1 + prog * 1.4, 0.4 + prog * 1.4); ctx.stroke();
      } else if (ef.type === 'swing') {
        // 空挥
        ctx.strokeStyle = hexA(ef.color, 0.6 * (1 - prog));
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, 45 + 25 * prog, -0.8, 0.8); ctx.stroke();
      } else if (ef.type === 'big_boom') {
        // 大螺旋丸爆炸：蓝白冲击环
        ctx.fillStyle = hexA('#8fd8ff', 0.25 * (1 - prog));
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * 1.5 * (0.5 + 0.5 * prog), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = hexA('#d8f4ff', 1 - prog);
        ctx.lineWidth = 10 * (1 - prog) + 2;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * 1.5 * (0.5 + 0.6 * prog), 0, Math.PI * 2); ctx.stroke();
      } else if (ef.type === 'kirin_bolt') {
        // 麒麟落雷：从天而降的锯齿闪电
        drawKirinBolt(ctx, ef.x, ef.y, ef.tx, ef.ty, ef.seed, ef.color, 3.2, Math.max(0, 1 - prog));
      } else if (ef.type === 'sakura_throw') {
        // 丢出苦无时的粉色小弧光
        ctx.strokeStyle = hexA('#ffc0da', 1 - prog);
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, 26 + 30 * prog, -0.9, 0.9); ctx.stroke();
      } else if (ef.type === 'hellhound_split') {
        // 地狱犬分裂：橙红色烟圈与三枚小犬虚影。
        ctx.strokeStyle = hexA('#f08b6e', 1 - prog);
        ctx.lineWidth = 6 * (1 - prog) + 2;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, 22 + 44 * prog, 0, Math.PI * 2); ctx.stroke();
        for (var hs = 0; hs < 3; hs++) {
          var ha = hs / 3 * Math.PI * 2 + 0.5;
          ctx.fillStyle = hexA('#7a342a', 0.75 * (1 - prog));
          ctx.beginPath(); ctx.arc(ef.x + Math.cos(ha) * (18 + 22 * prog), ef.y + Math.sin(ha) * (18 + 22 * prog), 7, 0, Math.PI * 2); ctx.fill();
        }
      } else if (ef.type === 'centipede_emerge') {
        // 蜈蚣钻出：红橙圈内翻起尘土。
        ctx.strokeStyle = hexA('#ff6b4a', 1 - prog);
        ctx.lineWidth = 8 * (1 - prog) + 2;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * (0.25 + 0.75 * prog), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = hexA('#e07b2a', 0.18 * (1 - prog));
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * (0.35 + 0.65 * prog), 0, Math.PI * 2); ctx.fill();
      } else if (ef.type === 'panda_summon') {
        // 熊猫召唤同伴：白金色扩散环。
        ctx.strokeStyle = hexA('#fff1c9', 1 - prog);
        ctx.lineWidth = 5 * (1 - prog) + 2;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, 24 + 54 * prog, 0, Math.PI * 2); ctx.stroke();
      } else if (ef.type === 'fire_explosion') {
        // 豪火球爆炸：橙色火球膨胀 + 冲击环 + 火星。
        var fprog = 1 - ef.t / ef.ttl;
        var fa = Math.pow(1 - fprog, 1.2);
        var fr = ef.r * (0.35 + 0.85 * fprog);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var fg = ctx.createRadialGradient(ef.x, ef.y, fr * 0.08, ef.x, ef.y, fr);
        fg.addColorStop(0, 'rgba(255,250,220,' + (0.95 * fa).toFixed(3) + ')');
        fg.addColorStop(0.35, 'rgba(255,180,70,' + (0.75 * fa).toFixed(3) + ')');
        fg.addColorStop(0.72, 'rgba(255,90,30,' + (0.36 * fa).toFixed(3) + ')');
        fg.addColorStop(1, 'rgba(180,40,10,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, fr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,150,' + (0.9 * fa).toFixed(3) + ')';
        ctx.lineWidth = 7 * (1 - fprog) + 1.5;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * (0.4 + 1.0 * fprog), 0, Math.PI * 2); ctx.stroke();
        for (var fi = 0; fi < 12; fi++) {
          var fang = fi / 12 * Math.PI * 2 + fprog * 1.4;
          var fd = ef.r * (0.5 + 1.1 * fprog);
          ctx.fillStyle = 'rgba(255,' + (140 + (fi % 3) * 30) + ',50,' + (0.8 * fa).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(ef.x + Math.cos(fang) * fd, ef.y + Math.sin(fang) * fd, 4 + (fi % 3), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } else if (ef.type === 'fire_breathe') {
        // 喷出火球的一小段火舌。
        var bprog = 1 - ef.t / ef.ttl;
        var ba = 1 - bprog;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,170,60,' + (0.8 * ba).toFixed(3) + ')';
        ctx.lineWidth = 9 * ba + 2; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ef.x + (ef.dx || 0) * 22, ef.y + (ef.dy || 0) * 22);
        ctx.lineTo(ef.x + (ef.dx || 0) * (50 + 60 * bprog), ef.y + (ef.dy || 0) * (50 + 60 * bprog));
        ctx.stroke();
        ctx.restore();
      } else if (ef.type === 'clone_puff') {
        // 影分身烟雾。
        var pprog = 1 - ef.t / ef.ttl;
        var pa = Math.pow(1 - pprog, 1.1);
        for (var pi2 = 0; pi2 < 6; pi2++) {
          var pang = pi2 / 6 * Math.PI * 2 + 0.3;
          var pdist = 16 + 46 * pprog;
          ctx.fillStyle = 'rgba(235,230,220,' + (0.55 * pa).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(ef.x + Math.cos(pang) * pdist, ef.y + Math.sin(pang) * pdist, 12 - 4 * pprog, 0, Math.PI * 2); ctx.fill();
        }
      } else if (ef.type === 'sakura_ult_impact') {
        // 认真一拳命中点：由白到粉的爆裂星芒与多重冲击环。
        var ia = Math.pow(1 - prog, 1.35);
        var ir = ef.r * (0.25 + 1.15 * prog);
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.globalCompositeOperation = 'lighter';
        var ig = ctx.createRadialGradient(0, 0, 2, 0, 0, ir);
        ig.addColorStop(0, 'rgba(255,255,255,' + (0.95 * ia).toFixed(3) + ')');
        ig.addColorStop(0.28, 'rgba(255,214,232,' + (0.72 * ia).toFixed(3) + ')');
        ig.addColorStop(0.7, 'rgba(255,116,175,' + (0.28 * ia).toFixed(3) + ')');
        ig.addColorStop(1, 'rgba(255,70,150,0)');
        ctx.fillStyle = ig;
        ctx.beginPath(); ctx.arc(0, 0, ir, 0, Math.PI * 2); ctx.fill();
        // 放射状爆裂尖刺
        ctx.fillStyle = 'rgba(255,246,251,' + (0.92 * ia).toFixed(3) + ')';
        for (var sp = 0; sp < 16; sp++) {
          var sa = sp / 16 * Math.PI * 2 + ef.t * 0.8;
          var sr = ir * (sp % 2 === 0 ? 1.55 : 1.02);
          ctx.beginPath();
          ctx.moveTo(Math.cos(sa - 0.055) * ir * 0.12, Math.sin(sa - 0.055) * ir * 0.12);
          ctx.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
          ctx.lineTo(Math.cos(sa + 0.055) * ir * 0.12, Math.sin(sa + 0.055) * ir * 0.12);
          ctx.closePath(); ctx.fill();
        }
        for (var ic = 0; ic < 3; ic++) {
          var irp = Math.min(1, prog * 1.2 + ic * 0.16);
          ctx.strokeStyle = (ic === 0 ? 'rgba(255,255,255,' : 'rgba(255,157,202,') + ((1 - irp) * 0.9).toFixed(3) + ')';
          ctx.lineWidth = 10 * (1 - irp) + 1.5;
          ctx.beginPath(); ctx.arc(0, 0, ef.r * (0.36 + 1.05 * irp), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 春野樱：奥义蓄力、认真一拳冲击波与冲击速度线
    if (g.hero === 'sakura') drawSakuraUltWorld(ctx, g);

    // 大螺旋丸弹道（飞行 → 落地旋转 → 变大 → 爆炸）
    for (var pi = 0; pi < g.projectiles.length; pi++) {
      var pr = g.projectiles[pi];
      if (pr.kind === 'sakura_kunai') {
        drawKunai(ctx, pr);
        continue;
      }
      if (pr.kind === 'crab_shot') {
        drawCrabShot(ctx, pr);
        continue;
      }
      if (pr.kind === 'fireball') {
        drawFireball(ctx, pr);
        continue;
      }
      if (pr.phase === 'fly') {
        (g.hero === 'naruto' ? drawRasenshuriken(ctx, pr.x, pr.y, pr.radius * 0.667, animTime * 16, 1) : drawRasengan(ctx, pr.x, pr.y, pr.radius, animTime * 16, 1));
        // 拖尾
        ctx.fillStyle = 'rgba(143,216,255,0.25)';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2); ctx.fill();
      } else {
        // 落地旋转：球体 + 旋转弧线 + 逐渐变大
        (g.hero === 'naruto' ? drawRasenshuriken(ctx, pr.x, pr.y, pr.radius * 0.667, animTime * 20, 1) : drawRasengan(ctx, pr.x, pr.y, pr.radius, animTime * 20, 1));
        ctx.strokeStyle = 'rgba(216,244,255,0.8)';
        ctx.lineWidth = 3;
        for (var a1 = 0; a1 < 3; a1++) {
          var ang = animTime * 7 + a1 * 2.1;
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.radius * 1.25, ang, ang + 1.1);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(143,216,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.radius * 1.7, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // 麒麟从天而降 / 落地后的持续雷电场
    if (g.kirin) drawKirinWorld(ctx, g);
    // 春野樱：樱花跃拖尾与拖动瞄准箭头
    if (g.hero === 'sakura') drawSakuraWorld(ctx, g);
    // 鸣人/佐助/小樱：奥义按住拖动时显示方向/选点/冲击波走廊预览
    if (C.isDragSkill(g.hero) && g.skillAim && g.skillAim.active) drawUltAimWorld(ctx, g);
    // 佐助小技能：按住拖动火球瞄准方向
    if (g.hero === 'sasuke' && g.fireballAim && g.fireballAim.active) drawFireballAim(ctx, g);

    // 角色名（保证在玩家附近可见，不被敌人挡住）
    if (g.mode === 'play') {
      text(ctx, h.name, p.x, p.y + 46, 14, '#ffffff', 'center', 'rgba(0,0,0,0.75)');
      for (var j3 = 0; j3 < g.enemies.length; j3++) {
        var e3 = g.enemies[j3];
        // 天道佩恩的血条已显示名字，不再重复画
        if (e3.boss && e3.kind !== 5) text(ctx, e3.name, e3.x, e3.y - e3.radius - 30, 15, '#ffe3a6', 'center', 'rgba(0,0,0,0.85)');
        if (e3.paralyzeT > 0) text(ctx, '麻痹 ' + e3.paralyzeT.toFixed(1) + 's', e3.x, e3.y + e3.radius + 20, 14, '#ffe57a', 'center', 'rgba(0,0,0,0.82)');
      }
    }
    ctx.restore();

    // 认真一拳出拳瞬间的全屏白闪（只闪游戏区域，不盖住 HUD）。
    if (g.screenFlash > 0) {
      var sf = Math.min(1, g.screenFlash / Math.max(0.001, g.screenFlashMax));
      var flashOpacity = g.hero === 'madara' ? 0.96 : 0.58;
      ctx.fillStyle = 'rgba(255,250,242,' + (sf * sf * flashOpacity).toFixed(3) + ')';
      ctx.fillRect(0, CFG.HUD_H, W, H - CFG.HUD_H);
    }
    // 天碍震星撞击后的核爆式强光：先纯白过曝，再缓慢回落到暖白。
    if (g.hero === 'madara' && g.madaraMeteorFlash > 0) {
      var blast = Math.min(1, g.madaraMeteorFlash / 0.22);
      // 爆炸只保留短促强光，随后快速淡出，不再持续覆盖整个战场。
      var blastAlpha = Math.min(0.72, Math.pow(blast, 0.72) * 0.72);
      ctx.fillStyle = 'rgba(255,255,255,' + blastAlpha.toFixed(3) + ')';
      ctx.fillRect(0, CFG.HUD_H, W, H - CFG.HUD_H);
    }

    // 斑天碍震星：覆盖战场切换为独立荒野山谷远景演出。
    if(g.hero==='madara'&&g.madaraCinematic){drawMadaraCinematic(ctx,g);return;}
    // 操作与提示横幅属于屏幕层，不随镜头平移
    drawControls(ctx, g);
    // 麒麟下落时暂时让出横幅位置，避免盖住从天而降的麒麟；落地后再显示横幅余下时间。
    var kirinFallBanner = g.hero === 'sasuke' && g.kirin && g.kirin.age < g.kirin.fallDuration;
    if (g.banner && g.banner.t > 0 && !kirinFallBanner) drawBanner(ctx, g);
  }

  function drawControls(ctx, g) {
    // 摇杆底座：手指按在哪，底座就出现在哪（左下）
    var jc = (g.joy && g.joy.active) ? g.joy : JOY_CENTER;
    ctx.fillStyle = 'rgba(180,204,204,0.12)';
    ctx.beginPath(); ctx.arc(jc.x, jc.y, 105, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(180,204,204,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(jc.x, jc.y, 105, 0, Math.PI * 2); ctx.stroke();

    var input = g.input || { x: 0, y: 0 };
    ctx.fillStyle = 'rgba(205,230,230,0.32)';
    ctx.beginPath();
    ctx.arc(jc.x + input.x * 75, jc.y + input.y * 75, 42, 0, Math.PI * 2);
    ctx.fill();

    // 右下角奥义按钮：全部手动释放；鸣人/佐助/小樱按住拖动、松手释放，柱间/斑点击立即释放。
    var h = C.HEROES[g.hero];
    var ready = g.skillCd <= 0.001;
    var cdMax = g.skillCdMax || h.skillCd;
    var dragSkill = C.isDragSkill(g.hero);
    var ultAiming = dragSkill && g.skillAim && g.skillAim.active;
    var bx = ATTACK_BTN.x, by = ATTACK_BTN.y;
    ctx.fillStyle = ultAiming ? 'rgba(80,131,168,0.96)' : (ready ? 'rgba(56,107,138,0.85)' : 'rgba(36,64,79,0.85)');
    ctx.beginPath(); ctx.arc(bx, by, 76, 0, Math.PI * 2); ctx.fill();
    if (!ready) {
      var frac = g.skillCd / cdMax;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.arc(bx, by, 76, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = ultAiming ? '#e1f5ff' : (ready ? 'rgba(160,220,255,0.7)' : 'rgba(255,255,255,0.18)'); ctx.lineWidth = ultAiming ? 4 : 3;
    ctx.beginPath(); ctx.arc(bx, by, 76, 0, Math.PI * 2); ctx.stroke();
    center(ctx, ready ? '奥义' : (g.skillCd.toFixed(1) + 's'), bx, by + 8, 24, '#ffffff', 'rgba(0,0,0,0.35)');
    var ultHint = ready ? (g.hero==='madara' ? '短按天碍震星 / 长按完全体双刀须佐' : (dragSkill ? (ultAiming ? '松手释放' : '按住拖动') : '点击释放')) : '冷却中';
    if (dragSkill && ready) {
      if (g.hero === 'sasuke') ultHint = ultAiming ? '松手落雷' : '拖动选点';
      else if (g.hero === 'sakura') ultHint = ultAiming ? '松手出拳' : '拖动瞄准';
    }
    center(ctx, ultHint, bx, by + 43, 16, ultAiming ? '#ffffff' : '#d8e7ed', 'rgba(0,0,0,0.5)');
    if (g.hero === 'sakura') {
      // 主动技能「樱花跃」：按住按钮拖动瞄准，松手释放。
      var sx = SKILL_BTN.x, sy = SKILL_BTN.y, sr = 74;
      var jumpReady = g.sakuraJumpCd <= 0 && !g.sakuraDash;
      var aiming = g.sakuraAim && g.sakuraAim.active;
      ctx.save();
      ctx.fillStyle = aiming ? 'rgba(196,82,126,0.96)' : (jumpReady ? 'rgba(141,64,97,0.90)' : 'rgba(64,47,57,0.88)');
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      if (!jumpReady && g.sakuraJumpCd > 0) {
        var jfrac = g.sakuraJumpCd / CFG.SAKURA_JUMP_CD;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.arc(sx, sy, sr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * jfrac);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = aiming ? '#ffe1ef' : (jumpReady ? 'rgba(255,170,205,0.9)' : 'rgba(255,255,255,0.18)');
      ctx.lineWidth = aiming ? 4 : 3;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.stroke();
      center(ctx, jumpReady ? '樱花跃' : (Math.max(0, g.sakuraJumpCd).toFixed(1) + 's'), sx, sy + 8, 23, '#ffffff', 'rgba(0,0,0,0.40)');
      center(ctx, aiming ? '松手释放' : (jumpReady ? '拖动瞄准' : '冷却中'), sx, sy + 47, 14, '#ffe0ed', 'rgba(0,0,0,0.5)');
      ctx.restore();

      // 自动蓄力条：最多4秒，满蓄力时变色。
      var ch = Math.min(CFG.SAKURA_CHARGE_MAX, g.sakuraCharge || 0);
      var cf = ch / CFG.SAKURA_CHARGE_MAX;
      var cbx = 260, cby = 994, cbw = 220, cbh = 13;
      ctx.save();
      ctx.fillStyle = 'rgba(8,13,18,0.68)';
      rr(ctx, cbx - 3, cby - 3, cbw + 6, cbh + 6, 8); ctx.fill();
      ctx.fillStyle = cf >= 0.999 ? '#ffd66e' : '#ff8fbd';
      if (cf > 0.001) { rr(ctx, cbx, cby, Math.max(4, cbw * cf), cbh, 6); ctx.fill(); }
      ctx.strokeStyle = cf >= 0.999 ? 'rgba(255,225,150,0.95)' : 'rgba(255,170,205,0.45)';
      ctx.lineWidth = 1.5; rr(ctx, cbx - 3, cby - 3, cbw + 6, cbh + 6, 8); ctx.stroke();
      center(ctx, cf >= 0.999 ? '蓄力已满 · 下次近身拳范围伤害' : ('自动蓄力 ' + ch.toFixed(1) + ' / ' + CFG.SAKURA_CHARGE_MAX.toFixed(1) + 's（仅近身拳）'), 370, 978, 15, cf >= 0.999 ? '#ffe38a' : '#d7c5cc', 'rgba(0,0,0,0.55)');
      ctx.restore();

      if (g.sakuraUlt) {
        var su = g.sakuraUlt;
        var suText = su.phase === 'charge'
          ? '认真一拳 · 蓄力中 ' + Math.min(1, su.t / su.chargeDuration).toFixed(1)
          : '认真一拳！';
        var suCol = su.phase === 'charge' ? '#ffe7f0' : '#fff4b8';
        ctx.save();
        ctx.fillStyle = 'rgba(12,18,25,0.72)';
        rr(ctx, 205, 922, 310, 30, 12); ctx.fill();
        center(ctx, suText, 360, 944, 21, suCol, 'rgba(0,0,0,0.85)');
        ctx.restore();
      }
    }

    // v3.7.3：小技能（佐助 火遁·豪火球 / 鸣人 影分身之术），按住拖动松手释放。
    if (g.hero === 'sasuke' || g.hero === 'naruto' || g.hero === 'madara') drawMiniButton(ctx, g);
  }

  // 小技能按钮：同样“按住拖动、松手释放”；冷却时显示倒计时。
  function drawMiniButton(ctx, g) {
    var mx = MINI_BTN.x, my = MINI_BTN.y, mr = 58;
    var isSasuke = g.hero === 'sasuke', isMadara = g.hero === 'madara';
    var cd = isSasuke ? (g.fireballCd || 0) : (isMadara ? (g.madaraMiniCd || 0) : (g.shadowCloneCd || 0));
    var cdMax = isSasuke ? CFG.FIREBALL_CD : (isMadara ? CFG.MADARA_MINI_CD : CFG.SHADOW_CLONE_CD);
    var ready = cd <= 0.001;
    var aiming = isSasuke && g.fireballAim && g.fireballAim.active;
    ctx.save();
    ctx.fillStyle = aiming ? 'rgba(214,96,32,0.96)' : (isSasuke ? (ready ? 'rgba(150,70,30,0.9)' : 'rgba(60,42,34,0.86)')
      : (ready ? 'rgba(140,96,36,0.9)' : 'rgba(52,46,40,0.86)'));
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    if (!ready && cd > 0) {
      var frac = cd / cdMax;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.moveTo(mx, my);
      ctx.arc(mx, my, mr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = aiming ? '#ffd9a6' : (ready ? (isSasuke ? 'rgba(255,170,90,0.85)' : 'rgba(255,220,150,0.85)') : 'rgba(255,255,255,0.18)');
    ctx.lineWidth = aiming ? 4 : 3;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.stroke();
    center(ctx, isSasuke ? '火球' : (isMadara ? (g.madaraSusanooT>0?'须佐地裂斩':'半身须佐') : '分身'), mx, my - 2, isMadara ? 15 : 22, '#ffffff', 'rgba(0,0,0,0.45)');
    var hint = ready ? (isSasuke ? (aiming ? '松手发射' : '拖动瞄准') : '点击释放') : (cd.toFixed(1) + 's');
    center(ctx, hint, mx, my + 24, 14, aiming ? '#ffffff' : (ready ? '#ffe0b8' : '#cfc6bb'), 'rgba(0,0,0,0.5)');
    // 鸣人：显示当前分身数量与继承比例
    if (!isSasuke) {
      var cnt = C.shadowCloneCount ? C.shadowCloneCount(g) : 2;
      var inh = C.shadowCloneInherit ? Math.round(C.shadowCloneInherit(g) * 100) : 50;
      center(ctx, cnt + '个·' + inh + '%', mx, my + 43, 12, '#ffe6c4', 'rgba(0,0,0,0.55)');
    }
    ctx.restore();
  }

  function drawBanner(ctx, g) {
    var b = g.banner;
    var fade = Math.min(1, b.t / 0.35);
    // 天道佩恩阶段：血条在 240-254，横幅下移到 280
    var by = (g.painIndex >= 5 && g.enemies.some(function (e) { return e.kind === 5; })) ? 284 : 250;
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(13,20,26,0.88)';
    rr(ctx, 40, by, 640, 62, 14); ctx.fill();
    var col = b.kind === 'bad' ? '#ff9b9b' : (b.kind === 'pain' ? '#ffb3a1' : (b.kind === 'good' ? '#a9e7b0' : '#ffe3a6'));
    center(ctx, b.text, 360, by + 40, 24, col);
    ctx.globalAlpha = 1;
  }

  /* ---------------- 升级三选一 ---------------- */

  function drawLevelUp(ctx, g) {
    ctx.fillStyle = 'rgba(0,0,0,0.66)';
    ctx.fillRect(0, 0, W, H);
    center(ctx, '升级！ Lv.' + g.level, W / 2, 330, 52, '#ffe38a', 'rgba(0,0,0,0.6)');
    center(ctx, '选择一项强化（重复选择可继续加强）', W / 2, 390, 24, '#cfe6ef');

    var cards = g.choices || [];
    for (var i = 0; i < cards.length; i++) {
      var r = CARD_RECT(i);
      var c = cards[i];
      ctx.fillStyle = 'rgba(24,42,52,0.95)';
      rr(ctx, r.x, r.y, r.w, r.h, 18); ctx.fill();
      ctx.strokeStyle = '#4dc4e0'; ctx.lineWidth = 2;
      rr(ctx, r.x, r.y, r.w, r.h, 18); ctx.stroke();
      var lv = (g.upgrades[c.id] || 0);
      center(ctx, c.name, r.x + r.w / 2, r.y + 56, 32, '#ffffff');
      center(ctx, c.desc, r.x + r.w / 2, r.y + 104, 20, '#b9d9e4');
      center(ctx, '等级 ' + lv + '/' + c.max, r.x + r.w / 2, r.y + 140, 18, '#8fd7ff');
    }
    center(ctx, '点击卡片选择', W / 2, 1140, 20, '#9fb6b2');
  }

  function CARD_RECT(i) {
    return { x: 60, y: 460 + i * 210, w: 600, h: 180 };
  }

  function hitUpgrade(p, g) {
    var cards = g.choices || [];
    for (var i = 0; i < cards.length; i++) {
      if (hitRect(p, CARD_RECT(i))) return cards[i].id;
    }
    return null;
  }

  /* ---------------- 结算界面 ---------------- */

  function drawOver(ctx, g, win) {
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(0, 0, W, H);
    center(ctx, win ? '胜利！' : '挑战结束', W / 2, 500, 64, win ? '#ffe38a' : '#ffffff', 'rgba(0,0,0,0.6)');
    center(ctx, win ? '你击败了天道佩恩' : (g.deathMessage || ('你被' + (g.killerName || '未知敌人') + '击杀')), W / 2, 560, 28, '#f5d18a');
    var mm = Math.floor(g.time / 60), ss = Math.floor(g.time % 60);
    center(ctx, '生存时间 ' + pad2(mm) + ':' + pad2(ss) + ' · 击败 ' + g.killCount + ' 个敌人', W / 2, 625, 22, '#c5d3d0');
    center(ctx, '击败佩恩 ' + g.painKilled + '/6', W / 2, 660, 22, '#c5d3d0');

    // 两个按钮
    var r1 = { x: 80, y: 760, w: 260, h: 84 }, r2 = { x: 380, y: 760, w: 260, h: 84 };
    ctx.fillStyle = '#294b59'; rr(ctx, r1.x, r1.y, r1.w, r1.h, 16); ctx.fill();
    center(ctx, '重新挑战', r1.x + r1.w / 2, r1.y + 53, 30, '#ffffff');
    ctx.fillStyle = '#31523d'; rr(ctx, r2.x, r2.y, r2.w, r2.h, 16); ctx.fill();
    center(ctx, '换个忍者', r2.x + r2.w / 2, r2.y + 53, 30, '#ffffff');
  }

  /* ---------------- 佐助奥义：千鸟·麒麟 ---------------- */

  function kirinRand(seed) {
    var v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  function drawKirinBolt(ctx, x1, y1, x2, y2, seed, color, width, alpha) {
    if (alpha <= 0) return;
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len, ny = dx / len;
    var baseAlpha = ctx.globalAlpha;
    ctx.save();
    ctx.globalAlpha = baseAlpha * Math.max(0, Math.min(1, alpha));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.beginPath(); ctx.moveTo(x1, y1);
      for (var i = 1; i < 8; i++) {
        var t = i / 8;
        var jitter = (kirinRand(seed + i * 3.71) * 2 - 1) * Math.min(24, len * 0.08);
        ctx.lineTo(x1 + dx * t + nx * jitter, y1 + dy * t + ny * jitter);
      }
      ctx.lineTo(x2, y2);
      if (pass === 0) {
        ctx.shadowColor = '#72d8ff'; ctx.shadowBlur = 14;
        ctx.strokeStyle = '#5bbcff'; ctx.lineWidth = width * 2.4;
      } else {
        ctx.shadowBlur = 0; ctx.strokeStyle = color; ctx.lineWidth = width;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function kirinOval(ctx, cx, cy, rx, ry, fill, stroke, lw) {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }

  // 麒麟：龙首、鹿角、马身、雷尾；头朝下扑向目标，由雷光包围。
  function drawKirinBeastFallback(ctx, cx, cy, scale, t, alpha) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(scale, scale);
    ctx.globalAlpha = baseAlpha(ctx.globalAlpha, alpha);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // 周身电光
    for (var q = 0; q < 3; q++) {
      drawKirinBolt(ctx, -96 + q * 64, -130, -28 + q * 27, 44 + q * 14,
        120 + q * 17 + Math.floor(t * 12), '#88e3ff', 2.4, 0.72);
    }
    // 尾巴：一道翻卷的雷光
    ctx.strokeStyle = '#77d8ff'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(0, -48); ctx.bezierCurveTo(-20, -88, 28, -112, 8, -148); ctx.stroke();
    drawKirinBolt(ctx, 8, -134, 18 + Math.sin(t * 18) * 12, -190,
      240 + Math.floor(t * 12), '#d6f8ff', 2.6, 0.9);
    // 鹿角
    ctx.strokeStyle = '#ffe39a'; ctx.lineWidth = 4;
    var antlers = [
      [[-11, 18], [-24, 2], [-27, -19], [-35, -25]],
      [[-24, 2], [-39, -4], [-45, -16]],
      [[11, 18], [24, 2], [27, -19], [35, -25]],
      [[24, 2], [39, -4], [45, -16]]
    ];
    for (var a = 0; a < antlers.length; a++) {
      ctx.beginPath(); ctx.moveTo(antlers[a][0][0], antlers[a][0][1]);
      for (var b = 1; b < antlers[a].length; b++) ctx.lineTo(antlers[a][b][0], antlers[a][b][1]);
      ctx.stroke();
    }
    // 后腿 / 前爪
    ctx.strokeStyle = '#5bbcec'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(-22, -24); ctx.lineTo(-38, 19); ctx.moveTo(22, -24); ctx.lineTo(38, 19); ctx.stroke();
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(-21, 23); ctx.lineTo(-36, 67); ctx.moveTo(21, 23); ctx.lineTo(36, 67); ctx.stroke();
    ctx.strokeStyle = '#e6fbff'; ctx.lineWidth = 3;
    for (var side = -1; side <= 1; side += 2) {
      for (var claw = -1; claw <= 1; claw++) {
        ctx.beginPath(); ctx.moveTo(side * 36, 66); ctx.lineTo(side * (36 + claw * 6), 77); ctx.stroke();
      }
    }
    // 躯干与腹部高光
    var bodyGrad = ctx.createLinearGradient(0, -60, 0, 62);
    bodyGrad.addColorStop(0, '#3d87d6'); bodyGrad.addColorStop(0.55, '#72d8ff'); bodyGrad.addColorStop(1, '#dcf8ff');
    kirinOval(ctx, 0, -4, 34, 57, bodyGrad, '#e3faff', 3);
    kirinOval(ctx, 0, 7, 16, 34, 'rgba(224,249,255,0.68)');
    // 鬃毛（闪电状鬃刺）
    ctx.fillStyle = '#a9edff';
    for (var ms = -1; ms <= 1; ms += 2) {
      ctx.beginPath();
      ctx.moveTo(ms * 18, 26); ctx.lineTo(ms * 50, 11); ctx.lineTo(ms * 29, 39); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(ms * 16, 16); ctx.lineTo(ms * 48, -5); ctx.lineTo(ms * 29, 27); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7adfff';
      ctx.beginPath();
      ctx.moveTo(ms * 12, 6); ctx.lineTo(ms * 39, -22); ctx.lineTo(ms * 24, 13); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a9edff';
    }
    // 龙首与口鼻
    var headGrad = ctx.createLinearGradient(0, 10, 0, 62);
    headGrad.addColorStop(0, '#9ae8ff'); headGrad.addColorStop(1, '#e4faff');
    kirinOval(ctx, 0, 36, 27, 23, headGrad, '#ecfcff', 2.7);
    kirinOval(ctx, 0, 55, 15, 12, '#d2f5ff', '#f0fdff', 2);
    // 眼睛与额心雷玉
    for (var es = -1; es <= 1; es += 2) {
      ctx.fillStyle = '#fff6c4'; ctx.beginPath(); ctx.arc(es * 10, 32, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#174674'; ctx.beginPath(); ctx.arc(es * 10, 33, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#285b78'; ctx.beginPath(); ctx.arc(es * 4, 59, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffe38a'; ctx.beginPath(); ctx.arc(0, 20, 4.5, 0, Math.PI * 2); ctx.fill();
    // 长须
    ctx.strokeStyle = '#ecfcff'; ctx.lineWidth = 2;
    for (var ws = -1; ws <= 1; ws += 2) {
      ctx.beginPath(); ctx.moveTo(ws * 10, 57); ctx.quadraticCurveTo(ws * 31, 66, ws * 48, 55); ctx.stroke();
    }
    ctx.restore();
  }

  function baseAlpha(a, b) { return a * Math.max(0, Math.min(1, b)); }

  // v3.7 麒麟头落雷：优先使用 assets/fx/qilin_head.png（龙面、分叉鹿角、闪电鬃毛、
  // 獠牙、长须），缺图时退回纯矢量麒麟。chinY 为下颌尖端落点，整颗头在其上方。
  function drawQilinEmblem(ctx, cx, chinY, scale, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = baseAlpha(ctx.globalAlpha, alpha);
    if (qilinHeadReady && qilinHeadImg && qilinHeadImg.width) {
      var w = 690 * scale, h = w * 1000 / 900;
      ctx.shadowColor = 'rgba(73, 181, 255, 0.82)';
      ctx.shadowBlur = 26;
      ctx.drawImage(qilinHeadImg, cx - w / 2, chinY - h * 0.917, w, h);
      ctx.shadowBlur = 0;
    } else {
      drawKirinBeastFallback(ctx, cx, chinY - 350 * scale, 1.25 * scale, animTime, alpha);
    }
    ctx.restore();
  }

  function drawKirinWorld(ctx, g) {
    var k = g.kirin;
    if (!k) return;
    var x = k.x, y = k.y, r = k.radius, age = k.age;
    ctx.save();
    if (age < k.fallDuration) {
      var p = Math.max(0, Math.min(1, age / k.fallDuration));
      // 固定落点预警：始终显示完整 330 范围，麒麟头会垂直砸进这个圆心。
      drawGroundReticle(ctx, x, y, r, '#69baff', animTime, true);
      ctx.strokeStyle = 'rgba(190,240,255,' + (0.20 + 0.35 * p).toFixed(3) + ')';
      ctx.lineWidth = 6;
      var gatherR = r * (1.04 - 0.20 * p);
      ctx.beginPath(); ctx.arc(x, y, gatherR, 0, Math.PI * 2); ctx.stroke();

      // 落雷天柱：从视野上方垂直贯下，麒麟头带着雷尾加速砸落。
      var startY = y - 460;
      var chinY = startY + (y + 24 - startY) * Math.pow(p, 2.05);
      var emScale = 0.70 + 0.50 * p;
      var emW = 690 * emScale, emH = emW * 1000 / 900;
      var centerY = chinY - emH * 0.46;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var halo = ctx.createRadialGradient(x, centerY, 8, x, centerY, emW * 0.67);
      halo.addColorStop(0, 'rgba(180,245,255,' + (0.22 + 0.24 * p).toFixed(3) + ')');
      halo.addColorStop(0.45, 'rgba(75,175,255,' + (0.15 + 0.14 * p).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(40,100,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(x, centerY, emW * 0.67, 0, Math.PI * 2); ctx.fill();
      // 多条锯齿雷柱穿过麒麟头，形成“雷电凝聚成头”的视觉
      for (var tb = 0; tb < 5; tb++) {
        var tx0 = x + (tb - 2) * 42;
        var tyEnd = chinY - emH * (0.74 - 0.09 * Math.abs(tb - 2)) + Math.sin(animTime * 38 + tb) * 13;
        drawKirinBolt(ctx, tx0 + Math.sin(animTime * 21 + tb) * 16, y - 720, tx0 * 0.72 + x * 0.28, tyEnd,
          610 + tb * 53 + Math.floor(animTime * 34), tb % 2 === 0 ? '#bdefff' : '#e7fbff', tb === 2 ? 5.0 : 3.0, 0.92);
      }
      ctx.restore();
      drawQilinEmblem(ctx, x + Math.sin(animTime * 28) * 4, chinY, emScale, 0.45 + 0.55 * p);
      // 头的两侧与下颌处逸散的短电弧
      for (var fk = 0; fk < 4; fk++) {
        var side = fk < 2 ? -1 : 1;
        var fa = (fk % 2 === 0 ? 0.55 : 0.94) + Math.sin(animTime * 16 + fk) * 0.06;
        drawKirinBolt(ctx, x + side * emW * 0.32, centerY + emH * (fa - 0.5),
          x + side * emW * (0.47 + 0.05 * Math.sin(animTime * 18 + fk)), centerY + emH * (fa - 0.43),
          720 + fk * 37 + Math.floor(animTime * 30), '#d9f8ff', 2.6, 0.88);
      }
      if (p > 0.72) {
        var ip = (p - 0.72) / 0.28;
        ctx.fillStyle = 'rgba(220,250,255,' + (0.14 * ip).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      var elapsed = age - k.fallDuration;
      var fade = Math.max(0, Math.min(1, (k.endAge - age) / 0.55));
      // 雷电场：径向蓝光 + 脉冲圈 + 旋转雷纹 + 边缘短雷
      var grad = ctx.createRadialGradient(x, y, 10, x, y, r);
      grad.addColorStop(0, 'rgba(152,231,255,' + (0.30 * fade).toFixed(3) + ')');
      grad.addColorStop(0.55, 'rgba(80,180,255,' + (0.11 * fade).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(50,120,255,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, r * 1.02, 0, Math.PI * 2); ctx.fill();
      for (var i = 0; i < 3; i++) {
        var pr = ((animTime * 0.9 + i / 3) % 1);
        ctx.strokeStyle = 'rgba(175,238,255,' + ((1 - pr) * 0.55 * fade).toFixed(3) + ')';
        ctx.lineWidth = 4 * (1 - pr) + 1.2;
        ctx.beginPath(); ctx.arc(x, y, r * (0.35 + 0.62 * pr), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(160,235,255,' + (0.42 * fade).toFixed(3) + ')'; ctx.lineWidth = 3;
      ctx.setLineDash([18, 14]); ctx.lineDashOffset = -animTime * 32;
      ctx.beginPath(); ctx.arc(x, y, r * 0.95, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      // 雷纹：八道向外分叉的小电弧，持续跳动的雷场边界
      for (var sb = 0; sb < 8; sb++) {
        var sa = sb / 8 * Math.PI * 2 + animTime * 0.16;
        var sx1 = x + Math.cos(sa) * r * 0.55, sy1 = y + Math.sin(sa) * r * 0.55;
        var sx2 = x + Math.cos(sa + 0.12) * r * 0.98, sy2 = y + Math.sin(sa + 0.12) * r * 0.98;
        drawKirinBolt(ctx, sx1, sy1, sx2, sy2, 810 + sb * 29 + Math.floor(animTime * 16), '#bdefff', 2.4, 0.42 * fade);
      }
      if (elapsed < 0.25) {
        var fp = elapsed / 0.25;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(220,250,255,' + (0.34 * (1 - fp)).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, r * (0.35 + 0.68 * fp), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(240,253,255,' + (0.85 * (1 - fp)).toFixed(3) + ')';
        ctx.lineWidth = 9 * (1 - fp) + 2;
        ctx.beginPath(); ctx.arc(x, y, r * (0.20 + 0.9 * fp), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      // 落地后的 0.42 秒内，让巨大的麒麟头残影压在雷场上方，再化进雷电里。
      if (elapsed < 0.42) {
        var hp = elapsed / 0.42;
        drawQilinEmblem(ctx, x, y + 24, 1.14 + 0.12 * hp, Math.pow(1 - hp, 1.35));
      }
    }
    ctx.restore();
  }

  /* ---------------- 春野樱：苦无、樱花跃瞄准与拖尾 ---------------- */

  function drawKunai(ctx, p) {
    var ang = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(ang);
    // 粉色尾迹
    ctx.strokeStyle = 'rgba(255,160,200,0.32)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(-11, 0); ctx.stroke();
    // 握柄与圆环
    ctx.strokeStyle = '#4b2d23'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-3, 0); ctx.stroke();
    ctx.strokeStyle = '#d8d6cf'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-17, 0, 4, 0, Math.PI * 2); ctx.stroke();
    // 苦无刃
    ctx.fillStyle = '#e8f0f4'; ctx.strokeStyle = '#27343c'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(3, -5); ctx.lineTo(-4, 0); ctx.lineTo(3, 5); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(1, 0); ctx.stroke();
    ctx.restore();
  }

  function drawSakuraWorld(ctx, g) {
    var p = g.player;
    if (g.sakuraDash) {
      var d = g.sakuraDash;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,130,180,0.38)'; ctx.lineWidth = 36;
      ctx.beginPath(); ctx.moveTo(d.startX, d.startY); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,227,240,0.86)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(d.startX, d.startY); ctx.lineTo(p.x, p.y); ctx.stroke();
      for (var k = 1; k <= 3; k++) {
        var t = k / 4;
        ctx.fillStyle = 'rgba(255,190,216,' + (0.42 - k * 0.07) + ')';
        ctx.beginPath(); ctx.arc(d.startX + (p.x - d.startX) * t, d.startY + (p.y - d.startY) * t, 18 - k * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      // v3.7.3：樱花跃冲刺期间无敌——身上套一层金粉色护罩。
      if (C.isPlayerInvulnerable && C.isPlayerInvulnerable(g)) {
        var ipulse = 0.5 + 0.5 * Math.sin(animTime * 22);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,238,170,' + (0.55 + 0.35 * ipulse).toFixed(3) + ')';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, 40 + ipulse * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,150,200,' + (0.35 + 0.2 * ipulse).toFixed(3) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 52 - ipulse * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    if (g.sakuraAim && g.sakuraAim.active) {
      var dx = g.sakuraAim.dx, dy = g.sakuraAim.dy;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > 4) {
        dx /= len; dy /= len;
        var dist = CFG.SAKURA_JUMP_DIST;
        var ex = p.x + dx * dist, ey = p.y + dy * dist;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,165,204,0.92)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.setLineDash([16, 12]);
        ctx.beginPath(); ctx.moveTo(p.x + dx * 36, p.y + dy * 36); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.setLineDash([]);
        // 箭头
        var nx = -dy, ny = dx;
        ctx.fillStyle = 'rgba(255,165,204,0.96)';
        ctx.beginPath();
        ctx.moveTo(ex + dx * 20, ey + dy * 20);
        ctx.lineTo(ex - dx * 8 + nx * 14, ey - dy * 8 + ny * 14);
        ctx.lineTo(ex - dx * 8 - nx * 14, ey - dy * 8 - ny * 14);
        ctx.closePath(); ctx.fill();
        // 落点预览圈
        ctx.strokeStyle = 'rgba(255,220,235,0.72)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ex, ey, 24, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
  }

  /* ---------------- 春野樱奥义：认真一拳（蓄力 → 冲击波） ---------------- */

  function drawSakuraUltWorld(ctx, g) {
    var p = g.player;
    var s = g.sakuraUlt;

    // A. 蓄力阶段：粉白能量向拳心收束、地面龟裂、聚气环与速度线。
    if (s && s.phase === 'charge') {
      var tp = Math.max(0, Math.min(1, s.t / s.chargeDuration));
      var dx = s.dirX, dy = s.dirY, nx = -dy, ny = dx;
      var fx = p.x + dx * 48, fy = p.y + dy * 48;
      var pulse = 0.5 + 0.5 * Math.sin(animTime * 42);
      ctx.save();
      // 压暗周围的“蓄力收束”暗晕（让粉白拳光更聚焦）
      var dark = ctx.createRadialGradient(fx, fy, 24, fx, fy, 190);
      dark.addColorStop(0, 'rgba(7,10,18,0)');
      dark.addColorStop(0.58, 'rgba(7,10,18,' + (0.16 * tp).toFixed(3) + ')');
      dark.addColorStop(1, 'rgba(7,10,18,0)');
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(fx, fy, 190, 0, Math.PI * 2); ctx.fill();
      // 脚下地裂
      var cracks = [[-2.9, 70], [-2.2, 92], [-1.55, 112], [-1.0, 78], [2.75, 88], [1.8, 130], [0.8, 85]];
      for (var ci = 0; ci < cracks.length; ci++) {
        var ca = cracks[ci][0], cl = cracks[ci][1] * (0.45 + 0.55 * Math.min(1, tp * 1.6));
        var px0 = p.x + Math.cos(ca) * 22, py0 = p.y + Math.sin(ca) * 22;
        var px1 = p.x + Math.cos(ca + 0.10) * cl * 0.45, py1 = p.y + Math.sin(ca + 0.10) * cl * 0.45;
        var px2 = p.x + Math.cos(ca - 0.08) * cl, py2 = p.y + Math.sin(ca - 0.08) * cl;
        ctx.strokeStyle = 'rgba(255,220,236,' + (0.66 * tp).toFixed(3) + ')';
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px1, py1); ctx.lineTo(px2, py2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,116,174,' + (0.34 * tp).toFixed(3) + ')';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(px1, py1);
        ctx.lineTo(px1 + Math.cos(ca + 0.52) * cl * 0.24, py1 + Math.sin(ca + 0.52) * cl * 0.24); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      // 向拳心收拢的聚气环（从外到内）
      for (var ci2 = 0; ci2 < 4; ci2++) {
        var cf = ((tp * 1.65 + ci2 / 4) % 1);
        var cr = 128 * (1 - cf) + 18;
        ctx.strokeStyle = 'rgba(255,194,224,' + ((0.16 + 0.52 * cf) * (0.55 + 0.45 * tp)).toFixed(3) + ')';
        ctx.lineWidth = 2 + 4.5 * cf;
        ctx.beginPath(); ctx.arc(fx, fy, cr, 0, Math.PI * 2); ctx.stroke();
      }
      // 向拳头汇聚的速度线
      for (var li = 0; li < 12; li++) {
        var lo = ((li * 37) % 91) - 45;
        var back = 48 + ((li * 23) % 74) + 30 * (1 - tp);
        ctx.strokeStyle = 'rgba(255,224,239,' + (0.26 + 0.42 * tp).toFixed(3) + ')';
        ctx.lineWidth = 2 + (li % 3);
        ctx.beginPath();
        ctx.moveTo(fx - dx * back + nx * lo * 1.25, fy - dy * back + ny * lo * 1.25);
        ctx.lineTo(fx - dx * 20 + nx * lo * 0.45, fy - dy * 20 + ny * lo * 0.45);
        ctx.stroke();
      }
      // 拳心能量球：由小到大，越接近满蓄力越白
      var orb = 21 + 28 * tp + pulse * 2.4;
      var og = ctx.createRadialGradient(fx, fy, 1, fx, fy, orb * 2.4);
      og.addColorStop(0, 'rgba(255,255,255,' + (0.96 * (0.35 + 0.65 * tp)).toFixed(3) + ')');
      og.addColorStop(0.22, 'rgba(255,231,243,' + (0.88 * (0.28 + 0.72 * tp)).toFixed(3) + ')');
      og.addColorStop(0.55, 'rgba(255,129,185,' + (0.52 * tp).toFixed(3) + ')');
      og.addColorStop(1, 'rgba(255,70,145,0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(fx, fy, orb * 2.4, 0, Math.PI * 2); ctx.fill();
      // 四条电弧状光丝绕着拳头旋转
      for (var ai = 0; ai < 4; ai++) {
        var aa = animTime * (7 + ai) + ai * 1.57;
        ctx.strokeStyle = 'rgba(255,247,252,' + (0.68 + 0.28 * tp).toFixed(3) + ')';
        ctx.lineWidth = 3.4 - ai * 0.3;
        ctx.beginPath();
        ctx.ellipse(fx, fy, orb * (1.15 + ai * 0.16), orb * 0.42, aa, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 进度环
      ctx.strokeStyle = 'rgba(255,231,243,0.92)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 54, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tp); ctx.stroke();
      ctx.restore();
    }

    // B. 出拳后的冲击波：白热核心 + 粉色外压锥 + 多层气环 + 地面裂纹。
    for (var ei = 0; ei < g.effects.length; ei++) {
      var ef = g.effects[ei];
      if (ef.type === 'sakura_speedlines') {
        // 全方向速度线：蓄力结束瞬间从玩家周围炸开（前方留给冲击波）。
        var sa = Math.max(0, Math.min(1, ef.t / ef.ttl));
        var fwx = Math.atan2(ef.dy, ef.dx);
        ctx.save();
        ctx.lineCap = 'round';
        for (var sl = 0; sl < 20; sl++) {
          var angle = sl / 20 * Math.PI * 2 + fwx + 0.24;
          var delta = Math.atan2(Math.sin(angle - fwx), Math.cos(angle - fwx));
          if (Math.abs(delta) < 0.42) continue;
          var reach = 120 + ((sl * 29) % 112) + 90 * (1 - sa);
          var r0 = 46 + ((sl * 17) % 48) + 50 * (1 - sa);
          ctx.strokeStyle = 'rgba(255,244,250,' + (0.62 * sa).toFixed(3) + ')';
          ctx.lineWidth = 2 + (sl % 3);
          ctx.beginPath();
          ctx.moveTo(ef.x + Math.cos(angle) * r0, ef.y + Math.sin(angle) * r0);
          ctx.lineTo(ef.x + Math.cos(angle) * reach, ef.y + Math.sin(angle) * reach);
          ctx.stroke();
        }
        ctx.restore();
      } else if (ef.type === 'sakura_shockwave') {
        var prog = Math.max(0, Math.min(1, 1 - ef.t / ef.ttl));
        var ux = ef.dx, uy = ef.dy, nx = -uy, ny = ux;
        var hw = ef.halfWidth, total = ef.len;
        var growRaw = Math.min(1, prog * 4.4);
        var grow = 1 - Math.pow(1 - growRaw, 2.4);
        var waveLen = Math.max(22, total * grow);
        var ox = ef.x, oy = ef.y;
        var ex = ox + ux * waveLen, ey = oy + uy * waveLen;
        var fade = Math.pow(Math.max(0, 1 - prog), 0.72);
        var ang = Math.atan2(uy, ux);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // 路径两旁的粉色地面冲击带
        ctx.fillStyle = 'rgba(255,93,164,' + (0.15 * fade).toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(ox + nx * hw * 1.02, oy + ny * hw * 1.02);
        ctx.lineTo(ex + nx * hw * 1.32, ey + ny * hw * 1.32);
        ctx.lineTo(ex - nx * hw * 1.32, ey - ny * hw * 1.32);
        ctx.lineTo(ox - nx * hw * 1.02, oy - ny * hw * 1.02);
        ctx.closePath(); ctx.fill();
        // 外压锥（粉 → 白）
        var wg = ctx.createLinearGradient(ox, oy, ex + ux * 60, ey + uy * 60);
        wg.addColorStop(0, 'rgba(255,238,247,' + (0.82 * fade).toFixed(3) + ')');
        wg.addColorStop(0.24, 'rgba(255,191,221,' + (0.72 * fade).toFixed(3) + ')');
        wg.addColorStop(0.62, 'rgba(255,121,179,' + (0.46 * fade).toFixed(3) + ')');
        wg.addColorStop(1, 'rgba(255,68,144,' + (0.16 * fade).toFixed(3) + ')');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(ox + nx * hw * 0.42, oy + ny * hw * 0.42);
        ctx.lineTo(ex + nx * hw * 0.93, ey + ny * hw * 0.93);
        ctx.quadraticCurveTo(ex + ux * 48 + nx * hw * 0.22, ey + uy * 48 + ny * hw * 0.22, ex + ux * 66, ey + uy * 66);
        ctx.quadraticCurveTo(ex + ux * 48 - nx * hw * 0.22, ey + uy * 48 - ny * hw * 0.22, ex - nx * hw * 0.93, ey - ny * hw * 0.93);
        ctx.lineTo(ox - nx * hw * 0.42, oy - ny * hw * 0.42);
        ctx.closePath(); ctx.fill();
        // 白热核心
        var cg = ctx.createLinearGradient(ox, oy, ex + ux * 58, ey + uy * 58);
        cg.addColorStop(0, 'rgba(255,255,255,' + (0.98 * fade).toFixed(3) + ')');
        cg.addColorStop(0.5, 'rgba(255,247,251,' + (0.9 * fade).toFixed(3) + ')');
        cg.addColorStop(1, 'rgba(255,220,236,' + (0.16 * fade).toFixed(3) + ')');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(ox + nx * hw * 0.16, oy + ny * hw * 0.16);
        ctx.lineTo(ex + nx * hw * 0.43, ey + ny * hw * 0.43);
        ctx.quadraticCurveTo(ex + ux * 52, ey + uy * 52, ex + ux * 72, ey + uy * 72);
        ctx.quadraticCurveTo(ex + ux * 52, ey + uy * 52, ex - nx * hw * 0.43, ey - ny * hw * 0.43);
        ctx.lineTo(ox - nx * hw * 0.16, oy - ny * hw * 0.16);
        ctx.closePath(); ctx.fill();
        // 横向白色气浪丝线
        var lanes = [-0.72, -0.52, -0.31, -0.10, 0.12, 0.33, 0.54, 0.74];
        for (var ln = 0; ln < lanes.length; ln++) {
          var ly = lanes[ln] * hw;
          var lstart = total * (0.04 + 0.045 * (ln % 3));
          if (lstart > waveLen - 28) continue;
          ctx.strokeStyle = 'rgba(255,250,253,' + ((0.28 + (ln % 2) * 0.20) * fade).toFixed(3) + ')';
          ctx.lineWidth = 2.2 + (ln % 3) * 1.4;
          ctx.beginPath();
          ctx.moveTo(ox + ux * lstart + nx * ly, oy + uy * lstart + ny * ly);
          ctx.lineTo(ex - ux * 22 + nx * ly * 0.72, ey - uy * 22 + ny * ly * 0.72);
          ctx.stroke();
        }
        // 沿路径推进的椭圆气浪环，像连续空气墙
        for (var ri = 0; ri < 4; ri++) {
          var rp = growRaw * 1.35 - ri * 0.13;
          if (rp <= 0 || rp > 1) continue;
          var rcx = ox + ux * waveLen * Math.max(0.05, 1 - ri * 0.11);
          var rcy = oy + uy * waveLen * Math.max(0.05, 1 - ri * 0.11);
          ctx.save();
          ctx.translate(rcx, rcy); ctx.rotate(ang);
          ctx.strokeStyle = 'rgba(255,231,244,' + ((1 - rp) * 0.62 * fade).toFixed(3) + ')';
          ctx.lineWidth = 5 * (1 - rp) + 2;
          ctx.beginPath(); ctx.ellipse(0, 0, hw * (0.35 + 0.48 * ri), hw * (0.92 + 0.10 * ri), 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        // 冲击波前端：竖向月牙形高压面
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.96 * fade).toFixed(3) + ')';
        ctx.lineWidth = 9 * fade + 2;
        ctx.beginPath();
        ctx.moveTo(ex + nx * hw * 0.94, ey + ny * hw * 0.94);
        ctx.quadraticCurveTo(ex + ux * 78, ey + uy * 78, ex - nx * hw * 0.94, ey - ny * hw * 0.94);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,147,194,' + (0.82 * fade).toFixed(3) + ')';
        ctx.lineWidth = 17 * fade + 3;
        ctx.beginPath();
        ctx.moveTo(ex + nx * hw * 1.03, ey + ny * hw * 1.03);
        ctx.quadraticCurveTo(ex + ux * 108, ey + uy * 108, ex - nx * hw * 1.03, ey - ny * hw * 1.03);
        ctx.stroke();
        // 出发点的贴地爆环与四散星屑
        var br = 34 + prog * 132;
        ctx.strokeStyle = 'rgba(255,214,235,' + ((1 - prog) * 0.82).toFixed(3) + ')';
        ctx.lineWidth = 8 * (1 - prog) + 2;
        ctx.beginPath(); ctx.arc(ox, oy, br, 0, Math.PI * 2); ctx.stroke();
        if (prog < 0.7) {
          for (var dsp = 0; dsp < 12; dsp++) {
            var da = dsp / 12 * Math.PI * 2 + 0.26;
            if (Math.abs(Math.atan2(Math.sin(da - ang), Math.cos(da - ang))) < 0.38) continue;
            var dr = 40 + prog * (110 + (dsp % 3) * 42);
            ctx.fillStyle = 'rgba(255,242,250,' + ((1 - prog / 0.7) * 0.9).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(ox + Math.cos(da) * dr, oy + Math.sin(da) * dr, 3 + (dsp % 3), 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }
    }
  }

  /* ---------------- 鸣人/佐助/小樱：奥义拖动瞄准 ---------------- */

  // 佐助落点圆盘：可旋转刻度 + 内圈 + 中心菱形，明确“这里是麒麟头落下的位置”。
  function drawGroundReticle(ctx, x, y, r, color, spin, strong) {
    ctx.save();
    var rg = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
    rg.addColorStop(0, hexA(color, 0.23));
    rg.addColorStop(0.7, hexA(color, 0.10));
    rg.addColorStop(1, hexA(color, 0.025));
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(color, strong ? 0.96 : 0.8); ctx.lineWidth = strong ? 5 : 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(228,247,255,0.76)'; ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]); ctx.lineDashOffset = -spin * 26;
    ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = hexA(color, 0.48); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r * 0.44, 0, Math.PI * 2); ctx.stroke();
    for (var ti = 0; ti < 16; ti++) {
      var ta = ti / 16 * Math.PI * 2 + spin * 0.42;
      var r1 = r * 1.012, r2 = r * (ti % 4 === 0 ? 1.065 : 1.038);
      ctx.strokeStyle = hexA(ti % 4 === 0 ? '#f0fbff' : color, ti % 4 === 0 ? 0.9 : 0.72);
      ctx.lineWidth = ti % 4 === 0 ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ta) * r1, y + Math.sin(ta) * r1);
      ctx.lineTo(x + Math.cos(ta) * r2, y + Math.sin(ta) * r2);
      ctx.stroke();
    }
    // 中心菱形落点标记
    ctx.fillStyle = 'rgba(245,253,255,0.96)';
    ctx.beginPath();
    ctx.moveTo(x, y - 17); ctx.lineTo(x + 11, y); ctx.lineTo(x, y + 17); ctx.lineTo(x - 11, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = hexA(color, 1);
    ctx.beginPath();
    ctx.moveTo(x, y - 8); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 5, y);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // 佐助小技能「火遁·豪火球」的拖动瞄准：橙色虚线 + 方向箭头 + 爆炸范围预览圈。
  function drawFireballAim(ctx, g) {
    var aim = g.fireballAim;
    if (!aim || !aim.active) return;
    var dx = aim.dx, dy = aim.dy;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len <= 4) return;
    var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    var p = g.player;
    var range = C.fireballRange ? C.fireballRange(g) : CFG.FIREBALL_RANGE;
    var ex = p.x + ux * range, ey = p.y + uy * range;
    var rad = C.fireballExplosionRadius ? C.fireballExplosionRadius(g) : CFG.FIREBALL_EXPLOSION_RADIUS;
    ctx.save();
    // 爆炸范围预览圈（远端点）
    ctx.strokeStyle = 'rgba(255,170,80,0.35)'; ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.arc(ex, ey, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // 瞄准虚线
    ctx.strokeStyle = 'rgba(255,190,90,0.95)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.setLineDash([16, 12]); ctx.lineDashOffset = -animTime * 90;
    ctx.beginPath(); ctx.moveTo(p.x + ux * 34, p.y + uy * 34); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.setLineDash([]);
    // 方向箭头
    ctx.fillStyle = 'rgba(255,210,120,0.98)';
    ctx.beginPath();
    ctx.moveTo(ex + ux * 24, ey + uy * 24);
    ctx.lineTo(ex - ux * 6 + nx * 14, ey - uy * 6 + ny * 14);
    ctx.lineTo(ex - ux * 6 - nx * 14, ey - uy * 6 - ny * 14);
    ctx.closePath(); ctx.fill();
    // 玩家脚下的小火圈
    ctx.strokeStyle = 'rgba(255,180,80,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawUltAimWorld(ctx, g) {
    var aim = g.skillAim;
    if (!aim || !aim.active) return;
    var dx = aim.dx, dy = aim.dy;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len <= 4) return;
    var h = C.HEROES[g.hero];
    var ux = dx / len, uy = dy / len;
    var nx = -uy, ny = ux;
    var p = g.player;
    var avw = W / CFG.MAP_SCALE, avh = CFG.VIEW_H / CFG.MAP_SCALE;
    var acam = { x: p.x - avw / 2, y: p.y - avh / 2 };
    ctx.save();

    if (g.hero === 'sakura') {
      // 小樱：沿锁定方向预览整条冲击波走廊（长度、半宽、首个命中全额的提示）。
      var range = g.skillRadius;
      var hw = C.sakuraUltHalfWidth(g);
      var ex = p.x + ux * range, ey = p.y + uy * range;
      var lg = ctx.createLinearGradient(p.x, p.y, ex, ey);
      lg.addColorStop(0, 'rgba(255,213,232,0.26)');
      lg.addColorStop(0.55, 'rgba(255,137,190,0.13)');
      lg.addColorStop(1, 'rgba(255,137,190,0.03)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(p.x + nx * hw, p.y + ny * hw);
      ctx.lineTo(ex + nx * hw, ey + ny * hw);
      ctx.lineTo(ex - nx * hw, ey - ny * hw);
      ctx.lineTo(p.x - nx * hw, p.y - ny * hw);
      ctx.closePath(); ctx.fill();
      // 路径两侧虚线
      ctx.strokeStyle = 'rgba(255,196,223,0.85)'; ctx.lineWidth = 4; ctx.setLineDash([20, 14]);
      ctx.lineDashOffset = -animTime * 48;
      ctx.beginPath();
      ctx.moveTo(p.x + nx * hw, p.y + ny * hw); ctx.lineTo(ex + nx * hw, ey + ny * hw);
      ctx.moveTo(p.x - nx * hw, p.y - ny * hw); ctx.lineTo(ex - nx * hw, ey - ny * hw);
      ctx.stroke();
      // 中心引导线与方向箭头
      ctx.strokeStyle = 'rgba(255,251,253,0.92)'; ctx.lineWidth = 4;
      ctx.setLineDash([14, 18]); ctx.lineDashOffset = -animTime * 118;
      ctx.beginPath(); ctx.moveTo(p.x + ux * 36, p.y + uy * 36); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,249,252,0.98)';
      for (var ch = 1; ch <= 4; ch++) {
        var ct = range * (0.18 + ch * 0.17);
        var qx = p.x + ux * ct, qy = p.y + uy * ct;
        ctx.beginPath();
        ctx.moveTo(qx + ux * 17, qy + uy * 17);
        ctx.lineTo(qx - ux * 8 + nx * hw * 0.23, qy - uy * 8 + ny * hw * 0.23);
        ctx.lineTo(qx - ux * 8 - nx * hw * 0.23, qy - uy * 8 - ny * hw * 0.23);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,222,237,0.98)';
      ctx.beginPath();
      ctx.moveTo(ex + ux * 34, ey + uy * 34);
      ctx.lineTo(ex - ux * 10 + nx * 22, ey - uy * 10 + ny * 22);
      ctx.lineTo(ex - ux * 10 - nx * 22, ey - uy * 10 - ny * 22);
      ctx.closePath(); ctx.fill();
      // 玩家脚下聚气圈
      var cpulse = 0.5 + 0.5 * Math.sin(animTime * 8);
      ctx.strokeStyle = 'rgba(255,224,239,0.85)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, 34 + cpulse * 5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,143,190,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 52 - cpulse * 6, 0, Math.PI * 2); ctx.stroke();

      // 方向提示放在游戏区域上方居中，避免压住角色名、技能按钮或蓄力条。
      var labelX = acam.x + avw / 2;
      var labelY = acam.y + 158;
      centerFit(ctx, '怪力·认真一拳 · 松手蓄力出拳', labelX, labelY, 20, '#ffffff', 'rgba(0,0,0,0.86)',
        acam.x + 14, acam.x + avw - 14);
      centerFit(ctx, '蓄力 ' + CFG.SAKURA_ULT_CHARGE.toFixed(2) + ' 秒 · 首个命中全额 · 身后 80% 溅射', labelX, labelY + 25, 16, '#ffe0ed', 'rgba(0,0,0,0.82)',
        acam.x + 14, acam.x + avw - 14);
      ctx.restore();
      return;
    }

    if (g.hero === 'sasuke') {
      // 佐助：拖动到任意指定位置；落点圆盘以选中的位置为圆心，蓝白雷电主题。
      var sp = C.skillAimPoint(g, dx, dy);
      if (!sp) { ctx.restore(); return; }
      // 最大可达范围（淡圈）与玩家→落点引导线
      var maxCast = C.kirinCastRange(g);
      ctx.strokeStyle = 'rgba(155,211,255,0.27)'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 15]);
      ctx.beginPath(); ctx.arc(p.x, p.y, maxCast, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      drawGroundReticle(ctx, sp.x, sp.y, sp.r, '#739bff', animTime, true);
      // 引导折线：从玩家到落点圆盘边缘
      var ang = Math.atan2(sp.y - p.y, sp.x - p.x);
      var sdx = Math.cos(ang), sdy = Math.sin(ang), snx = -sdy, sny = sdx;
      var arrive = Math.min(maxCast, Math.max(0, Math.sqrt((sp.x - p.x) * (sp.x - p.x) + (sp.y - p.y) * (sp.y - p.y)) - sp.r * 0.88));
      ctx.strokeStyle = 'rgba(219,245,255,0.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.setLineDash([16, 13]); ctx.lineDashOffset = -animTime * 95;
      ctx.beginPath();
      ctx.moveTo(p.x + sdx * 34, p.y + sdy * 34);
      ctx.lineTo(p.x + sdx * Math.max(40, arrive), p.y + sdy * Math.max(40, arrive));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(240,252,255,0.97)';
      var ax = p.x + sdx * Math.max(42, arrive), ay = p.y + sdy * Math.max(42, arrive);
      ctx.beginPath();
      ctx.moveTo(ax + sdx * 18, ay + sdy * 18);
      ctx.lineTo(ax - sdx * 7 + snx * 11, ay - sdy * 7 + sny * 11);
      ctx.lineTo(ax - sdx * 7 - snx * 11, ay - sdy * 7 - sny * 11);
      ctx.closePath(); ctx.fill();
      // 落点上的小闪电装饰
      for (var bi = 0; bi < 4; bi++) {
        var ba = bi / 4 * Math.PI * 2 + 0.4;
        var b1x = sp.x + Math.cos(ba) * sp.r * 0.83, b1y = sp.y + Math.sin(ba) * sp.r * 0.83;
        drawKirinBolt(ctx, b1x, b1y, b1x + Math.cos(ba) * 34, b1y + Math.sin(ba) * 34, 430 + bi * 31 + Math.floor(animTime * 8),
          '#d6f8ff', 2.7, 0.9);
      }
      var slabelX = Math.max(acam.x + 20, Math.min(acam.x + avw - 20, sp.x));
      var slabelY = Math.max(acam.y + 50, Math.min(acam.y + avh - 58, sp.y + sp.r + 30));
      centerFit(ctx, '千鸟·麒麟 · 选定落点 · 松手落雷', slabelX, slabelY, 21, '#eefaff', 'rgba(0,0,0,0.88)',
        acam.x + 14, acam.x + avw - 14);
      centerFit(ctx, '最远 ' + Math.round(maxCast) + ' · 雷电范围 ' + Math.round(sp.r) + (sp.clamped ? ' · 已达最远' : ''), slabelX, slabelY + 25, 16,
        sp.clamped ? '#ffe2a6' : '#c7e8ff', 'rgba(0,0,0,0.84)', acam.x + 14, acam.x + avw - 14);
      ctx.restore();
      return;
    }

    // 鸣人（原规则）：方向固定距离，落点圆为奥义爆炸范围。
    var pt = C.skillAimPoint(g, dx, dy);
    if (!pt) { ctx.restore(); return; }
    var startX = p.x + ux * 40, startY = p.y + uy * 40;
    drawGroundReticle(ctx, pt.x, pt.y, pt.r, h.color, animTime, false);
    ctx.strokeStyle = hexA(h.color, 0.96); ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.moveTo(startX, startY); ctx.lineTo(pt.x, pt.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.moveTo(pt.x + ux * 26, pt.y + uy * 26);
    ctx.lineTo(pt.x - ux * 6 + nx * 13, pt.y - uy * 6 + ny * 13);
    ctx.lineTo(pt.x - ux * 6 - nx * 13, pt.y - uy * 6 - ny * 13);
    ctx.closePath(); ctx.fill();
    var labelX = Math.max(acam.x + 20, Math.min(acam.x + avw - 20, pt.x));
    centerFit(ctx, h.skillName + ' · 松手释放', labelX, pt.y + 8, 20, '#ffffff', 'rgba(0,0,0,0.82)',
      acam.x + 14, acam.x + avw - 14);
    ctx.restore();
  }

  /* ---------------- 新通灵兽：地面红圈/路径预警与螃蟹弹道 ---------------- */

  function drawEnemyWarnings(ctx, g) {
    ctx.save();
    // 蜈蚣红圈预警：2 秒倒计时，钻出时仅圈内玩家受到 20 伤害。
    for (var ci = 0; ci < g.enemies.length; ci++) {
      var ce = g.enemies[ci];
      if (ce.boss || ce.summon !== 3 || (ce.burrowState || 0) !== 2) continue;
      var cr = CFG.CENTIPEDE_BURROW_RADIUS;
      var remain = Math.max(0, ce.burrowT || 0);
      var cp = 1 - Math.min(1, remain / CFG.CENTIPEDE_WARNING_TIME);
      var pulse = 0.5 + 0.5 * Math.sin(animTime * 8);
      ctx.fillStyle = 'rgba(255,58,48,' + (0.12 + 0.10 * cp).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(ce.x, ce.y, cr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,78,62,' + (0.72 + 0.25 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(ce.x, ce.y, cr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,180,150,0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([14, 12]); ctx.lineDashOffset = -animTime * 32;
      ctx.beginPath(); ctx.arc(ce.x, ce.y, cr * Math.max(0.05, 1 - cp), 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,120,80,0.7)';
      ctx.beginPath(); ctx.arc(ce.x, ce.y, 12 + 5 * pulse, 0, Math.PI * 2); ctx.fill();
      center(ctx, '蜈蚣钻出 ' + remain.toFixed(1) + 's', ce.x, ce.y + 5, 18, '#fff0e0', 'rgba(0,0,0,0.82)');
    }
    // 犀牛锁定路径：锁定时方向跟随玩家，wait 阶段冻结；红色走廊宽度为犀牛身体宽度。
    var lockLabel = '';
    for (var ri = 0; ri < g.enemies.length; ri++) {
      var re = g.enemies[ri];
      if (re.boss || re.summon !== 5) continue;
      var rs = re.rhinoState || 'lock';
      if (rs !== 'lock' && rs !== 'wait') continue;
      var dirX = re.rhinoDirX || 0, dirY = re.rhinoDirY || 0;
      if (Math.abs(dirX) + Math.abs(dirY) < 0.001) continue;
      var pd = Math.hypot(g.player.x - re.x, g.player.y - re.y);
      var waiting = rs === 'wait';
      // 冲刺只到锁定落点为止，冲出终点后犀牛仍留在场内，所以预警也只画到该落点。
      var pathLen = waiting ? (re.rhinoLockDistance !== undefined ? re.rhinoLockDistance : pd) : pd;
      var ex = re.x + dirX * pathLen, ey = re.y + dirY * pathLen;
      ctx.strokeStyle = waiting ? 'rgba(255,60,60,0.22)' : 'rgba(255,55,52,0.15)';
      ctx.lineWidth = Math.max(30, re.radius * 2); ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(re.x, re.y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = waiting ? 'rgba(255,126,104,0.96)' : 'rgba(255,116,96,0.78)';
      ctx.lineWidth = 4;
      ctx.setLineDash(waiting ? [12, 10] : [24, 18]);
      ctx.lineDashOffset = -animTime * (waiting ? 130 : 46);
      ctx.beginPath(); ctx.moveTo(re.x, re.y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.setLineDash([]);
      // 在玩家附近的路径段绘制方向箭头，明确“向前冲刺”的朝向。
      for (var ao = pathLen - 180; ao <= pathLen + 40; ao += 100) {
        if (ao < 12) continue;
        var ax = re.x + dirX * ao, ay = re.y + dirY * ao;
        var nx = -dirY, ny = dirX;
        ctx.fillStyle = waiting ? 'rgba(255,170,145,0.96)' : 'rgba(255,130,105,0.88)';
        ctx.beginPath();
        ctx.moveTo(ax + dirX * 18, ay + dirY * 18);
        ctx.lineTo(ax - dirX * 7 + nx * 10, ay - dirY * 7 + ny * 10);
        ctx.lineTo(ax - dirX * 7 - nx * 10, ay - dirY * 7 - ny * 10);
        ctx.closePath(); ctx.fill();
      }
      if (!lockLabel) {
        lockLabel = (waiting ? '犀牛蓄势 ' : '犀牛锁定 ') + Math.max(0, re.rhinoT || 0).toFixed(1) + 's';
      }
    }
    if (lockLabel) center(ctx, lockLabel, g.player.x, g.player.y - 64, 19, '#ffd7c8', 'rgba(0,0,0,0.85)');
    // 犀牛冲刺中的拖尾（虚线预警阶段结束后仍提示正在冲锋）。
    for (var ti = 0; ti < g.enemies.length; ti++) {
      var te = g.enemies[ti];
      if (te.boss || te.summon !== 5 || te.rhinoState !== 'charge') continue;
      ctx.strokeStyle = 'rgba(255,104,80,0.36)'; ctx.lineWidth = te.radius * 1.5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(te.x - (te.rhinoDirX || 0) * 150, te.y - (te.rhinoDirY || 0) * 150);
      ctx.lineTo(te.x, te.y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawCrabShot(ctx, p) {
    var r = p.radius || 9;
    var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,166,120,0.34)';
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx / sp * 26, p.y - p.vy / sp * 26);
    ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.fillStyle = '#c58b68';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffe3c6'; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,246,232,0.9)';
    ctx.beginPath(); ctx.arc(p.x - r * 0.28, p.y - r * 0.3, r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 佐助小技能「火遁·豪火球」的火球：大团橙色火焰 + 旋转火舌 + 拖尾。
  function drawFireball(ctx, p) {
    var x = p.x, y = p.y, r = p.radius || 34;
    var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
    var ang = Math.atan2(p.vy, p.vx);
    // 飞行时产生轻微上下摆动、脉冲缩放与持续旋转，让火球有明显的运动感。
    var pulse = 1 + Math.sin(animTime * 18) * 0.075;
    var bob = Math.sin(animTime * 22) * 2.5;
    var spin = animTime * 8;
    y += bob;
    r *= pulse;
    ctx.save();
    // 多层动态尾焰：随飞行速度拉长，火舌不断抖动并向后喷射。
    ctx.translate(x, y); ctx.rotate(ang);
    var tailLen = r * (3.1 + Math.sin(animTime * 20) * 0.35);
    var tail = ctx.createLinearGradient(0, 0, -tailLen, 0);
    tail.addColorStop(0, 'rgba(255,235,130,0.98)');
    tail.addColorStop(0.28, 'rgba(255,150,45,0.82)');
    tail.addColorStop(0.68, 'rgba(255,75,18,0.38)');
    tail.addColorStop(1, 'rgba(200,35,5,0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.88);
    ctx.quadraticCurveTo(-tailLen * 0.38, -r * (0.9 + Math.sin(animTime * 17) * 0.16), -tailLen, Math.sin(animTime * 13) * r * 0.18);
    ctx.quadraticCurveTo(-tailLen * 0.38, r * (0.9 + Math.cos(animTime * 16) * 0.16), 0, r * 0.88);
    ctx.closePath(); ctx.fill();
    // 两道短促的喷射火舌。
    for (var t = 0; t < 2; t++) {
      var flick = Math.sin(animTime * 25 + t * 2.4);
      ctx.fillStyle = t ? 'rgba(255,90,20,0.55)' : 'rgba(255,220,100,0.75)';
      ctx.beginPath();
      ctx.ellipse(-r * (1.25 + t * 0.7), flick * r * 0.25, r * (1.15 + Math.abs(flick) * 0.25), r * (0.2 + t * 0.06), flick * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // 火球本体持续旋转，外圈火焰沿切线流动。
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin);
    var g1 = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r * 1.35);
    g1.addColorStop(0, '#fffbe0');
    g1.addColorStop(0.3, '#ffd75e');
    g1.addColorStop(0.62, '#ff8a2a');
    g1.addColorStop(1, 'rgba(190,45,10,0.5)');
    ctx.fillStyle = g1;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2); ctx.fill();
    for (var i = 0; i < 9; i++) {
      var a = animTime * 5 + i * Math.PI * 2 / 9;
      var len = r * (1.18 + 0.42 * Math.abs(Math.sin(animTime * 12 + i)));
      ctx.strokeStyle = i % 2 ? 'rgba(255,115,35,0.8)' : 'rgba(255,220,105,0.9)';
      ctx.lineWidth = 4 + (i % 3);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,252,235,0.96)';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.32, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 风遁·螺旋手里剑：中心螺旋丸 + 多层风刃/旋风翼片，持续高速旋转。
  // 仅改变鸣人奥义的视觉表现，不改弹道、碰撞、伤害或冷却。
  function drawRasenshuriken(ctx, x, y, r, spin, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(spin * 0.72);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    var pulse = 1 + Math.sin(animTime * 17) * 0.045;
    var outer = r * 2.55 * pulse;
    var halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, outer);
    halo.addColorStop(0, 'rgba(235,252,255,0.52)');
    halo.addColorStop(0.42, 'rgba(113,211,255,0.22)');
    halo.addColorStop(1, 'rgba(75,160,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, outer, 0, Math.PI * 2); ctx.fill();
    for (var wi = 0; wi < 8; wi++) {
      var wa = wi * Math.PI / 4;
      var wobble = Math.sin(animTime * 20 + wi * 1.7) * r * 0.10;
      var inner = r * 0.48;
      var tip = outer * (0.92 + 0.06 * Math.sin(animTime * 13 + wi));
      ctx.save(); ctx.rotate(wa);
      var blade = ctx.createLinearGradient(inner, 0, tip, 0);
      blade.addColorStop(0, 'rgba(245,255,255,0.92)');
      blade.addColorStop(0.45, 'rgba(154,226,255,0.76)');
      blade.addColorStop(1, 'rgba(75,166,255,0.04)');
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(inner, -r * 0.20);
      ctx.quadraticCurveTo(r * 0.95, -r * (0.55 + wobble / r), tip, 0);
      ctx.quadraticCurveTo(r * 0.98, r * (0.52 + wobble / r), inner, r * 0.20);
      ctx.quadraticCurveTo(r * 0.78, 0, inner, -r * 0.20);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(224,249,255,0.82)';
      ctx.lineWidth = Math.max(1.5, r * 0.045); ctx.stroke();
      ctx.restore();
    }
    for (var wr = 0; wr < 3; wr++) {
      ctx.strokeStyle = 'rgba(213,247,255,' + (0.62 - wr * 0.13) + ')';
      ctx.lineWidth = Math.max(2, r * (0.075 - wr * 0.012));
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.82 + wr * 0.24), spin * (wr % 2 ? -1 : 1) + wr, spin * (wr % 2 ? -1 : 1) + wr + 2.15);
      ctx.stroke();
    }
    ctx.restore();
    drawRasengan(ctx, x, y, r * 0.72, spin * 1.35, alpha);
  }

  // 螺旋丸（蓝色旋转球）：球体 + 3 条旋转弧线 + 高光
  function drawRasengan(ctx, x, y, r, spin, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    var g1 = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g1.addColorStop(0, '#f2fbff');
    g1.addColorStop(0.45, '#9fe0ff');
    g1.addColorStop(1, 'rgba(80,170,230,0.55)');
    ctx.fillStyle = g1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = Math.max(2, r * 0.12);
    for (var i = 0; i < 3; i++) {
      var a = spin + i * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, a, a + 1.4);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function heroKey(g) {
    var k = g.hero || 'naruto';
    return SPRITES[k] ? k : 'naruto';
  }

  // 通灵兽：蛤蟆/蛇/犬/鸟/水牛/犀牛/龙虾/蛞蝓（简笔，色块 + 轮廓）
  function drawSummon(ctx, id, x, y, r, color) {
    var c = color || '#9b8571';
    // 影子
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.72, r * 0.8, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.strokeStyle = 'rgba(24,32,26,0.85)';
    if (id === 0 || id === 4 || id === 5) {
      // 蛤蟆 / 水牛 / 犀牛：敦实身体 + 眼睛
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.95, r * 0.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (id === 0) {
        ctx.fillStyle = '#b9d27a';
        ctx.beginPath(); ctx.ellipse(x, y + r * 0.18, r * 0.6, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(x - r * 0.36, y - r * 0.35, r * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + r * 0.36, y - r * 0.35, r * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#20301f';
        ctx.beginPath(); ctx.arc(x - r * 0.36, y - r * 0.35, r * 0.11, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + r * 0.36, y - r * 0.35, r * 0.11, 0, Math.PI * 2); ctx.fill();
      } else {
        // 牛角
        ctx.strokeStyle = '#e8dcc0';
        ctx.beginPath();
        ctx.moveTo(x - r * 0.55, y - r * 0.5); ctx.quadraticCurveTo(x - r * 1.05, y - r * 0.9, x - r * 0.75, y - r * 1.15);
        ctx.moveTo(x + r * 0.55, y - r * 0.5); ctx.quadraticCurveTo(x + r * 1.05, y - r * 0.9, x + r * 0.75, y - r * 1.15);
        ctx.stroke();
        ctx.fillStyle = '#2a2a2a';
        ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.12, r * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.12, r * 0.1, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 1) {
      // 蛇：盘绕的 S 形
      ctx.strokeStyle = c;
      ctx.lineWidth = r * 0.55;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.8, y + r * 0.45);
      ctx.bezierCurveTo(x - r * 0.3, y - r * 0.5, x + r * 0.1, y + r * 0.4, x + r * 0.55, y - r * 0.15);
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(x + r * 0.8, y - r * 0.28, r * 0.26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1d2a1d';
      ctx.beginPath(); ctx.arc(x + r * 0.86, y - r * 0.34, r * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e04b4b';
      ctx.lineWidth = r * 0.1;
      ctx.beginPath(); ctx.moveTo(x + r * 1.0, y - r * 0.3); ctx.lineTo(x + r * 1.25, y - r * 0.42); ctx.stroke();
    } else if (id === 2) {
      // 犬：侧身狗形
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.85, r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x - r * 0.78, y - r * 0.35, r * 0.44, r * 0.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2c2a25';
      ctx.beginPath(); ctx.moveTo(x - r * 1.02, y - r * 0.66); ctx.lineTo(x - r * 0.72, y - r * 0.66); ctx.lineTo(x - r * 0.9, y - r * 0.95); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.66); ctx.lineTo(x - r * 0.24, y - r * 0.8); ctx.lineTo(x - r * 0.34, y - r * 0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1e1e1e';
      ctx.beginPath(); ctx.arc(x - r * 0.95, y - r * 0.42, r * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = r * 0.16;
      ctx.beginPath(); ctx.moveTo(x + r * 0.68, y - r * 0.3); ctx.lineTo(x + r * 1.15, y - r * 0.72); ctx.stroke();
    } else if (id === 3) {
      // 鸟：展开翅膀
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.2);
      ctx.lineTo(x - r * 1.15, y - r * 0.62);
      ctx.lineTo(x - r * 0.45, y + r * 0.18);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.2);
      ctx.lineTo(x + r * 1.15, y - r * 0.62);
      ctx.lineTo(x + r * 0.45, y + r * 0.18);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.05, r * 0.34, r * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f2a24d';
      ctx.beginPath(); ctx.moveTo(x, y - r * 0.36); ctx.lineTo(x + r * 0.2, y - r * 0.62); ctx.lineTo(x - r * 0.08, y - r * 0.56); ctx.closePath(); ctx.fill();
    } else if (id === 6) {
      // 龙虾：钳子
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.12, r * 0.5, r * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (var sx = -1; sx <= 1; sx += 2) {
        ctx.strokeStyle = c; ctx.lineWidth = r * 0.3;
        ctx.beginPath(); ctx.moveTo(x + sx * r * 0.36, y - r * 0.2); ctx.lineTo(x + sx * r * 0.85, y - r * 0.62); ctx.stroke();
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(x + sx * r * 0.95, y - r * 0.75, r * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2a1a14';
        ctx.beginPath(); ctx.moveTo(x + sx * r * 1.15, y - r * 0.9); ctx.lineTo(x + sx * r * 1.35, y - r * 0.72); ctx.lineTo(x + sx * r * 1.0, y - r * 0.66); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#1e1e1e';
      ctx.beginPath(); ctx.arc(x - r * 0.18, y - r * 0.3, r * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.18, y - r * 0.3, r * 0.09, 0, Math.PI * 2); ctx.fill();
    } else {
      // 蛞蝓：圆润身体 + 触角
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.15, r * 0.8, r * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c9b45a';
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.3, r * 0.55, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.2, y - r * 0.35); ctx.lineTo(x - r * 0.36, y - r * 0.9);
      ctx.moveTo(x + r * 0.2, y - r * 0.35); ctx.lineTo(x + r * 0.36, y - r * 0.9);
      ctx.stroke();
      ctx.fillStyle = '#2a2a2a';
      ctx.beginPath(); ctx.arc(x - r * 0.36, y - r * 0.95, r * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.36, y - r * 0.95, r * 0.11, 0, Math.PI * 2); ctx.fill();
    }
  }

  function hexA(hex, a) {
    var p = parseColor(hex);
    return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + a + ')';
  }

  /* ---------------- 坐标换算 ---------------- */

  function setView(v) { view = v; }

  function toWorld(cssX, cssY) {
    return { x: (cssX - view.ox) / view.scale, y: (cssY - view.oy) / view.scale };
  }

  function hitCircle(p, c, r) {
    var dx = p.x - c.x, dy = p.y - c.y;
    return dx * dx + dy * dy <= r * r;
  }
  function hitRect(p, r) {
    return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  var render = {
    W: W, H: H, JOY_CENTER: JOY_CENTER, ATTACK_BTN: ATTACK_BTN, SKILL_BTN: SKILL_BTN, MINI_BTN: MINI_BTN,
    CARD_NARUTO: CARD_NARUTO, CARD_HASHI: CARD_HASHI,
    drawLevelSelect: drawLevelSelect, drawSelect: drawSelect, drawHud: drawHud, drawPlay: drawPlay, drawOver: drawOver,
    drawLevelUp: drawLevelUp, hitUpgrade: hitUpgrade, hitHero: hitHero, hitLevel: hitLevel,
    drawBackground: drawBackground, setView: setView, toWorld: toWorld, setAnimTime: setAnimTime,
    hitCircle: hitCircle, hitRect: hitRect, mapChunksReady: function () { return mapChunksReady; },
    mapChunkCount: mapChunkCount, mapChunkIndex: mapChunkIndex, portraitCount: portraitCount,
    fxAssetsReady: fxAssetsReady
  };
  root.NarutoRender = render;
})(typeof window !== 'undefined' ? window : this);
