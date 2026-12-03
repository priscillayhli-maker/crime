const canvas = document.getElementById('curtainCanvas');
const ctx = canvas.getContext('2d');

let width, height;

function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// 動畫參數設定
const foldsCount = 16;      // 單側布幕的皺褶數量
const edgeRemain = 0.025;   // 拉開後左右兩側保留的布邊比例 (2.5%)
const duration = 4500;      // 拉開總時間（4.5秒）
const startDelay = 600;     // 進場停留時間（0.6秒）

let startTime = null;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// 計算單一點位的座標
function getPoint(side, u, v, baseProgress, time) {
  const halfW = width / 2;
  const delayFactor = v * 0.28;
  let localProgress = (baseProgress * 1.28) - delayFactor;
  localProgress = Math.max(0, Math.min(1, localProgress));
  const eased = easeInOutCubic(localProgress);

  let sway = 0;
  if (baseProgress >= 0.85) {
    const settleTime = (time - duration) * 0.004;
    sway = Math.sin(settleTime + v * 3) * (width * 0.004) * Math.sin(v * Math.PI);
  }

  const targetEdgeX = halfW * (1 - edgeRemain);
  const currentShift = eased * targetEdgeX + sway;
  const availableWidth = halfW - currentShift;
  const foldRipple = Math.sin(u * Math.PI * foldsCount) * (1 - eased * 0.6) * 6;

  let x;
  if (side === -1) {
    x = availableWidth * (1 - u) + foldRipple * (1 - u);
  } else {
    x = width - (availableWidth * (1 - u) + foldRipple * (1 - u));
  }
  return { x, y: v * height };
}

// 建立單側布幕的完整輪廓路徑（供底色與裁切聚光燈使用）
function createCurtainPath(side, rows, baseProgress, time) {
  ctx.beginPath();
  for (let j = 0; j <= rows; j++) {
    const p = getPoint(side, 0, j / rows, baseProgress, time);
    if (j === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  for (let j = rows; j >= 0; j--) {
    const p = getPoint(side, 1, j / rows, baseProgress, time);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function drawCurtainSide(side, baseProgress, time) {
  const rows = 45;
  const cols = 120;

  ctx.save(); // 儲存畫布狀態，確保 clip() 只作用在當前這片布幕上

  // 1. 建立布幕輪廓並設為裁切區域 (Clip)，確保光影不溢出到中間網頁
  createCurtainPath(side, rows, baseProgress, time);
  ctx.clip();

  // 2. 填滿 100% 不透明深酒紅底色
  ctx.fillStyle = '#3b0006';
  ctx.fill();

  // 3. 繪製鮮艷高光與深邃陰影皺褶
  for (let i = 0; i < cols; i++) {
    const u1 = i / cols;
    const u2 = Math.min(1, (i + 1) / cols + 0.002);

    const wave1 = Math.sin(u1 * Math.PI * foldsCount);
    const wave2 = Math.sin(u1 * Math.PI * (foldsCount * 0.5) + 1.2);
    const light = wave1 * 0.7 + wave2 * 0.3;

    let r, g, b;
    if (light >= 0) {
      r = Math.floor(175 + light * 80);
      g = Math.floor(8 + Math.pow(light, 2) * 45);
      b = Math.floor(12 + Math.pow(light, 2) * 35);
    } else {
      const shadow = 1 + light;
      r = Math.floor(35 + shadow * 140);
      g = Math.floor(0 + shadow * 8);
      b = Math.floor(4 + shadow * 8);
    }

    ctx.beginPath();
    for (let j = 0; j <= rows; j++) {
      const p = getPoint(side, u1, j / rows, baseProgress, time);
      if (j === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    for (let j = rows; j >= 0; j--) {
      const p = getPoint(side, u2, j / rows, baseProgress, time);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fill();
  }

  // 4. 【新增】舞台上下漸暗聚光燈層（頂部與底部較暗、中間受光亮麗）
  const verticalSpotlight = ctx.createLinearGradient(0, 0, 0, height);
  verticalSpotlight.addColorStop(0.0, 'rgba(15, 0, 2, 0.55)');   // 最頂部：頂燈照不到的陰影
  verticalSpotlight.addColorStop(0.22, 'rgba(15, 0, 2, 0.12)');  // 上半部過渡
  verticalSpotlight.addColorStop(0.48, 'rgba(255, 60, 60, 0.08)'); // 舞台中央聚光燈微微提亮
  verticalSpotlight.addColorStop(0.78, 'rgba(15, 0, 2, 0.18)');  // 下半部過渡
  verticalSpotlight.addColorStop(1.0, 'rgba(10, 0, 2, 0.65)');   // 最底部：地板垂墜陰影

  ctx.fillStyle = verticalSpotlight;
  ctx.fillRect(0, 0, width, height);

  ctx.restore(); // 恢復畫布裁切狀態
}

function animate(timestamp) {
  if (!startTime) startTime = timestamp;
  const elapsed = timestamp - startTime;

  ctx.clearRect(0, 0, width, height);

  // 1. 計算拉開進度（0 到 1）
  let progress = 0;
  if (elapsed > startDelay) {
    progress = Math.min(1, (elapsed - startDelay) / duration);
  }

  // 2. 計算完全打開後的停留與消失時間
  const openCompleteTime = startDelay + duration; // 布幕完全拉開的時間點 (5100ms)
  const stayDuration = 100;                      // 邊邊布幕停留 3 秒 (3000ms)
  const fadeDuration = 3500;                       // 花 0.8 秒平滑淡出消失，不會太突兀
  const fadeStartTime = openCompleteTime + stayDuration;

  // 3. 如果已經完全淡出，直接清空畫布、移除元素並停止動畫（釋放效能）
  if (elapsed >= fadeStartTime + fadeDuration) {
    ctx.clearRect(0, 0, width, height);
    canvas.remove();
    return; // 結束 requestAnimationFrame 迴圈
  }

  // 4. 若進入淡出階段，動態降低畫布透明度 (1 -> 0)
  if (elapsed > fadeStartTime) {
    const fadeProgress = (elapsed - fadeStartTime) / fadeDuration;
    ctx.globalAlpha = 1 - fadeProgress;
  } else {
    ctx.globalAlpha = 1;
  }

  // 繪製左右兩片布幕
  drawCurtainSide(-1, progress, elapsed);
  drawCurtainSide(1, progress, elapsed);

  requestAnimationFrame(animate);
}

window.addEventListener('load', () => {
  requestAnimationFrame(animate);
});
