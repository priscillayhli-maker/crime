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
const foldsCount = 16;      
const edgeRemain = 0.025;   
const duration = 4500;      
const startDelay = 600;     

let startTime = null;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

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

  ctx.save();
  createCurtainPath(side, rows, baseProgress, time);
  ctx.clip();

  ctx.fillStyle = '#3b0006';
  ctx.fill();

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

  const verticalSpotlight = ctx.createLinearGradient(0, 0, 0, height);
  verticalSpotlight.addColorStop(0.0, 'rgba(15, 0, 2, 0.55)');
  verticalSpotlight.addColorStop(0.22, 'rgba(15, 0, 2, 0.12)');
  verticalSpotlight.addColorStop(0.48, 'rgba(255, 60, 60, 0.08)');
  verticalSpotlight.addColorStop(0.78, 'rgba(15, 0, 2, 0.18)');
  verticalSpotlight.addColorStop(1.0, 'rgba(10, 0, 2, 0.65)');

  ctx.fillStyle = verticalSpotlight;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

function animate(timestamp) {
  if (!startTime) startTime = timestamp;
  const elapsed = timestamp - startTime;

  ctx.clearRect(0, 0, width, height);

  let progress = 0;
  if (elapsed > startDelay) {
    progress = Math.min(1, (elapsed - startDelay) / duration);
  }

  const openCompleteTime = startDelay + duration;
  const stayDuration = 100;
  const fadeDuration = 250;
  const fadeStartTime = openCompleteTime + stayDuration;

  // 當紅布幕完全播完並淡出消失的瞬間
  if (elapsed >= fadeStartTime + fadeDuration) {
    ctx.clearRect(0, 0, width, height);
    canvas.remove();

    // 🎯 觸發信封彈窗：在這裡確保布幕 100% 消失後才彈出信封
    const letterModal = document.getElementById("letterModal");
    if (letterModal) {
      letterModal.classList.add("active");
    }
    return;
  }

  if (elapsed > fadeStartTime) {
    const fadeProgress = (elapsed - fadeStartTime) / fadeDuration;
    ctx.globalAlpha = 1 - fadeProgress;
  } else {
    ctx.globalAlpha = 1;
  }

  drawCurtainSide(-1, progress, elapsed);
  drawCurtainSide(1, progress, elapsed);

  requestAnimationFrame(animate);
}

window.addEventListener('load', () => {
  requestAnimationFrame(animate);
});

// ==========================================
// 多頁式信封彈窗互動邏輯 (Next 頁面切換與關閉)
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const letterModal = document.getElementById("letterModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const nextPageBtn = document.getElementById("nextPageBtn");
  const page1 = document.getElementById("page1");
  const page2 = document.getElementById("page2");

  let currentPage = 1;

  // 1. 點擊 Next 箭頭切換頁面
  if (nextPageBtn) {
    nextPageBtn.addEventListener("click", () => {
      if (currentPage === 1) {
        page1.classList.remove("active-page");
        page2.classList.add("active-page");
        currentPage = 2;
        nextPageBtn.style.display = "none"; // 到最後一頁後隱藏箭頭
      }
    });
  }

  // 2. 點擊關閉按鈕關閉信封
  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", () => {
      letterModal.classList.remove("active");
    });
  }

  // 3. 點擊周圍暗色背景關閉信封
  if (letterModal) {
    letterModal.addEventListener("click", (event) => {
      if (event.target === letterModal) {
        letterModal.classList.remove("active");
      }
    });
  }
});