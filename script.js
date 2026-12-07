// ==========================================
// 📱 裝置判斷：只有「觸控裝置 + 小螢幕」才算手機
// ==========================================
function detectDevice() {
  const isTouch =
    window.matchMedia("(pointer: coarse)").matches &&
    window.matchMedia("(hover: none)").matches;

  // iPadOS 13+ 會偽裝成 Mac，用觸控點數輔助判斷
  const iPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;

  // screen.width/height 是實體螢幕尺寸，電腦縮小視窗不會改變
  const shortSide = Math.min(screen.width, screen.height);

  if (!isTouch && !iPadOS) return "desktop";
  if (iPadOS || shortSide >= 500) return "tablet";
  return "phone";
}

function applyDeviceClass() {
  document.documentElement.dataset.device = detectDevice();
}
applyDeviceClass();
window.addEventListener("resize", applyDeviceClass);
window.addEventListener("orientationchange", applyDeviceClass);

// 手機拿豎的時候，CSS 只會把「找不同遊戲視窗」轉 90° 變成橫版（首頁與信封不受影響）
function isGameRotated() {
  return (
    document.documentElement.dataset.device === "phone" &&
    window.matchMedia("(orientation: portrait)").matches
  );
}

// ==========================================
// 🎭 紅色布幕動畫
// ==========================================
const canvas = document.getElementById("curtainCanvas");
const ctx = canvas.getContext("2d");

let width, height;

function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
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
  let localProgress = baseProgress * 1.28 - delayFactor;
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

  ctx.fillStyle = "#3b0006";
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
  verticalSpotlight.addColorStop(0.0, "rgba(15, 0, 2, 0.55)");
  verticalSpotlight.addColorStop(0.22, "rgba(15, 0, 2, 0.12)");
  verticalSpotlight.addColorStop(0.48, "rgba(255, 60, 60, 0.08)");
  verticalSpotlight.addColorStop(0.78, "rgba(15, 0, 2, 0.18)");
  verticalSpotlight.addColorStop(1.0, "rgba(10, 0, 2, 0.65)");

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

  if (elapsed >= fadeStartTime + fadeDuration) {
    ctx.clearRect(0, 0, width, height);
    canvas.remove();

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

window.addEventListener("load", () => {
  requestAnimationFrame(animate);
});

// ==========================================
// 🎯 統一集中管理所有彈窗與多關卡遊戲邏輯
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  const letterModal = document.getElementById("letterModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const nextPageBtn = document.getElementById("nextPageBtn");
  const page1 = document.getElementById("page1");
  const page2 = document.getElementById("page2");

  const floatingLetterBtn = document.getElementById("floatingLetterBtn");
  const cancelBtn = document.getElementById("cancelBtn");
  const startBtn = document.getElementById("startBtn");
  const ruleActions = document.getElementById("ruleActions");

  // 讀取信封圖片的實際「寬 ÷ 高」，矮螢幕上才能算出正確的信封大小
  const envelopeImg = document.querySelector(".envelope-bg");
  function setEnvelopeRatio() {
    if (envelopeImg && envelopeImg.naturalWidth && envelopeImg.naturalHeight) {
      document.documentElement.style.setProperty(
        "--envelope-ratio",
        (envelopeImg.naturalWidth / envelopeImg.naturalHeight).toFixed(4)
      );
    }
  }
  if (envelopeImg) {
    if (envelopeImg.complete) setEnvelopeRatio();
    else envelopeImg.addEventListener("load", setEnvelopeRatio);
  }

  let currentPage = 1;

  // 左下角信封（遊戲選單）：顯示時加上跳動 + 提示泡泡，玩家點過一次後就不再打擾
  let menuHintDismissed = false;
  let bubbleTimer = null;

  function showFloatingBtn(withBubble) {
    if (!floatingLetterBtn) return;
    floatingLetterBtn.style.setProperty("display", "block", "important");
    if (menuHintDismissed) return;
    floatingLetterBtn.classList.add("attention");
    if (withBubble) {
      floatingLetterBtn.classList.add("show-bubble");
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => floatingLetterBtn.classList.remove("show-bubble"), 9000);
    }
  }

  function dismissMenuHint() {
    menuHintDismissed = true;
    clearTimeout(bubbleTimer);
    if (floatingLetterBtn) floatingLetterBtn.classList.remove("attention", "show-bubble");
  }

  // 「開始遊戲 / 取消」固定在畫面底部：只有規則頁（第 2 頁）才顯示
  function syncRuleActions() {
    if (ruleActions) {
      ruleActions.classList.toggle("show", currentPage === 2);
    }
  }

  // 1. 點擊 Next 箭頭切換頁面
  if (nextPageBtn) {
    nextPageBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (currentPage === 1) {
        page1.classList.remove("active-page");
        page2.classList.add("active-page");
        currentPage = 2;
        nextPageBtn.style.display = "none";
        syncRuleActions();
      }
    });
  }

  // 2. 點擊右上角關閉按鈕
  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", (e) => {
      e.preventDefault();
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

  // 4. 點擊「取消」按鈕
  if (cancelBtn) {
    cancelBtn.addEventListener("click", (e) => {
      e.preventDefault();
      letterModal.classList.remove("active");
      showFloatingBtn(true);
    });
  }

  // 5. 點擊左下角小信封按鈕
  if (floatingLetterBtn) {
    floatingLetterBtn.addEventListener("click", (e) => {
      e.preventDefault();
      dismissMenuHint();
      letterModal.classList.add("active");
      syncRuleActions();
    });
  }

  // ==========================================
  // 🎯 多關卡找不同小遊戲邏輯
  // ==========================================
  const spotGameModal = document.getElementById("spotGameModal");
  const closeGameBtn = document.getElementById("closeGameBtn");
  const levelTitleEl = document.querySelector(".spot-level-title");
  const boardLeft = document.getElementById("boardLeft");
  const boardRight = document.getElementById("boardRight");
  const spotBoardsEl = document.querySelector(".spot-boards");
  const imgLeft = boardLeft.querySelector("img");
  const imgRight = boardRight.querySelector("img");
  const heartsContainer = document.getElementById("heartsContainer");
  const progressDots = document.querySelectorAll("#progressDots .dot");
  const gameResultBanner = document.getElementById("gameResultBanner");
  const resultTitle = document.getElementById("resultTitle");
  const resultDesc = document.getElementById("resultDesc");
  const resultActionBtn = document.getElementById("resultActionBtn");

  // 🗂️ 關卡資料庫
  const levels = [
    {
      title: "Level 1: easy",
      imgA: "fox.jpg",
      imgB: "foxdiff.png",
      differences: [
        { id: 1, x: 20.5, y: 42.5, radius: 8.5, found: false },
        { id: 2, x: 75.0, y: 20.5, radius: 8.5, found: false },
        { id: 3, x: 75.5, y: 58.5, radius: 8.5, found: false }
      ]
    },
    {
      title: "Level 2: medium",
      imgA: "horse.png",
      imgB: "horsediff.png",
      differences: [
        { id: 1, x: 23.0, y: 17.5, radius: 7.5, found: false }, // 左上彩虹馬的眼睛顏色
        { id: 2, x: 42.5, y: 53.5, radius: 7.5, found: false },
        { id: 3, x: 92.5, y: 86.0, radius: 7.5, found: false }  // 右下彩色斑馬的鼻頭顏色
      ]
    },
    {
      title: "Level 3: hard",
      imgA: "painting.jpg",
      imgB: "paintingdiff.png",
      differences: [
        { id: 1, x: 9.0,  y: 19.5, radius: 7.0, found: false }, // 左上角河面帆船
        { id: 2, x: 80.0, y: 6.0,  radius: 7.0, found: false }, // 右上樹叢間的粉紅光點
        { id: 3, x: 28.0, y: 80.9, radius: 6.0, found: false }  // 左下藍帽人物旁的綠色塗抹
      ]
    }
  ];

  // 🖼️ 圖片預先載入並解碼：過關後換下一關時，圖片已經在記憶體裡，不用再等
  const imageCache = {};
  function preloadImage(src) {
    if (!imageCache[src]) {
      const im = new Image();
      im.decoding = "async";
      im.src = src;
      imageCache[src] = im.decode
        ? im.decode().catch(() => {}) // 載入或解碼失敗也不要卡住遊戲
        : new Promise((resolve) => {
            im.onload = im.onerror = resolve;
          });
    }
    return imageCache[src];
  }

  // 依關卡順序預載所有圖片（等網頁本身載完、布幕動畫開始後再做，不跟首頁搶頻寬）
  function preloadAllLevels() {
    levels.forEach((lv) => {
      preloadImage(lv.imgA);
      preloadImage(lv.imgB);
    });
  }
  if (document.readyState === "complete") setTimeout(preloadAllLevels, 500);
  else window.addEventListener("load", () => setTimeout(preloadAllLevels, 500));

  let loadToken = 0; // 防止連續切換關卡時，舊的載入結果蓋掉新的

  let currentLevelIndex = 0;
  let lives = 3;
  let foundCount = 0;
  let isGameOver = false;
  let clearTimer = null; // 過關延遲計時器，換關或關閉時要清掉
  let startedPortrait = false; // 按下「開始遊戲」時手機是不是直的，結束時才知道要不要轉回直的

  function loadLevel(index) {
    clearTimeout(clearTimer);

    currentLevelIndex = index;
    const levelData = levels[currentLevelIndex];

    lives = 3;
    foundCount = 0;
    isGameOver = true; // 圖片準備好之前先不接受點擊，避免點在舊圖或空白上被扣愛心

    if (levelTitleEl) levelTitleEl.textContent = levelData.title;

    // 等兩張圖都載入並解碼完，再一起換上去；預載過的話幾乎是瞬間完成
    const token = ++loadToken;
    spotBoardsEl.classList.add("loading");
    Promise.all([preloadImage(levelData.imgA), preloadImage(levelData.imgB)]).then(() => {
      if (token !== loadToken) return; // 已經切到別關了
      imgLeft.src = levelData.imgA;
      imgRight.src = levelData.imgB;
      spotBoardsEl.classList.remove("loading");
      isGameOver = false;
    });

    // 同時偷偷把下一關的圖也準備好
    const nextLevel = levels[index + 1];
    if (nextLevel) {
      preloadImage(nextLevel.imgA);
      preloadImage(nextLevel.imgB);
    }

    levelData.differences.forEach((d) => (d.found = false));
    document.querySelectorAll(".found-circle, .wrong-mark").forEach((el) => el.remove());

    updateHeartsUI();
    progressDots.forEach((dot) => dot.classList.remove("found"));
    gameResultBanner.style.display = "none";
  }

  function updateHeartsUI() {
    let heartsHTML = "";
    for (let i = 0; i < 3; i++) {
      heartsHTML += i < lives ? "<span>❤️</span>" : "<span style='opacity:0.25'>🖤</span>";
    }
    heartsContainer.innerHTML = heartsHTML;
  }

  // 📱 結束遊戲後：退出全螢幕，並讓手機轉回直的（只對「開始時是直的」的手機）
  function restoreOrientation() {
    try {
      const finish = () => {
        try {
          if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          screen.orientation?.unlock?.();
        } catch (_) {}
      };

      if (
        document.documentElement.dataset.device === "phone" &&
        startedPortrait &&
        document.fullscreenElement &&
        screen.orientation?.lock
      ) {
        // 先鎖回直式，等畫面轉好再退出全螢幕（鎖定會在退出全螢幕時自動解除）
        screen.orientation
          .lock("portrait")
          .catch(() => {})
          .finally(() => setTimeout(finish, 350));
      } else {
        finish();
      }
    } catch (_) {}
  }

  // 離開遊戲：關閉視窗，畫面回到直式
  function closeGame() {
    clearTimeout(clearTimer);
    spotGameModal.classList.remove("active");
    restoreOrientation();
    showFloatingBtn(true);
  }

  // 點擊「開始遊戲 (Start)」按鈕：從第一關開始
  if (startBtn) {
    startBtn.addEventListener("click", (e) => {
      e.preventDefault();
      letterModal.classList.remove("active");
      showFloatingBtn(false);

      // 只有手機才嘗試全螢幕 + 鎖定橫屏（iPhone 不支援，改由 CSS 把遊戲視窗轉成橫版）
      // 一開始首頁與信封都是直的，直到按下「開始遊戲」才變橫
      if (document.documentElement.dataset.device === "phone") {
        startedPortrait = window.matchMedia("(orientation: portrait)").matches;
        try {
          document.documentElement
            .requestFullscreen?.()
            .then(() => screen.orientation?.lock?.("landscape"))
            .catch(() => {});
        } catch (_) {}
      }

      loadLevel(0);
      spotGameModal.classList.add("active");
    });
  }

  // 關閉遊戲視窗
  if (closeGameBtn) {
    closeGameBtn.addEventListener("click", closeGame);
  }

  function drawBothCircles(xPercent, yPercent) {
    [boardLeft, boardRight].forEach((board) => {
      const circle = document.createElement("div");
      circle.className = "found-circle";
      circle.style.left = `${xPercent}%`;
      circle.style.top = `${yPercent}%`;
      board.appendChild(circle);
    });
  }

  function showWrongMark(board, xPercent, yPercent) {
    const mark = document.createElement("div");
    mark.className = "wrong-mark";
    mark.textContent = "✕";
    mark.style.left = `${xPercent}%`;
    mark.style.top = `${yPercent}%`;
    board.appendChild(mark);
    setTimeout(() => mark.remove(), 700);
  }

  function handleBoardClick(e, board) {
    if (isGameOver) return;

    const currentDiffs = levels[currentLevelIndex].differences;

    // 以圖片本身為座標基準，扣掉外框的邊線
    const rect = board.querySelector("img").getBoundingClientRect();
    let clickX, clickY;
    if (isGameRotated()) {
      // 遊戲視窗順時針轉了 90°：圖片的 x 軸朝下、y 軸朝左
      clickX = ((e.clientY - rect.top) / rect.height) * 100;
      clickY = ((rect.right - e.clientX) / rect.width) * 100;
    } else {
      clickX = ((e.clientX - rect.left) / rect.width) * 100;
      clickY = ((e.clientY - rect.top) / rect.height) * 100;
    }

    let hitDiff = null;
    for (const diff of currentDiffs) {
      if (!diff.found) {
        const distance = Math.hypot(clickX - diff.x, clickY - diff.y);
        if (distance <= diff.radius) {
          hitDiff = diff;
          break;
        }
      }
    }

    if (hitDiff) {
      hitDiff.found = true;
      drawBothCircles(hitDiff.x, hitDiff.y);
      progressDots[foundCount].classList.add("found");
      foundCount++;

      if (foundCount === currentDiffs.length) {
        isGameOver = true; // 立刻鎖住，等待期間不能再點擊
        const levelAtClear = currentLevelIndex; // 記住當下關卡

        // 找到最後一個不同處後，等 1 秒再顯示過關訊息
        clearTimer = setTimeout(() => {
          // 如果玩家在這 1 秒內已經關閉或重開遊戲，就不要再彈出訊息
          if (!spotGameModal.classList.contains("active") || currentLevelIndex !== levelAtClear) return;

          if (levelAtClear < levels.length - 1) {
            resultTitle.textContent = `✨ Level Clear!`;
            resultDesc.textContent = "Great job! You found all the differences in this level.";
            resultActionBtn.textContent = `next level`;
            resultActionBtn.onclick = () => loadLevel(levelAtClear + 1);
          } else {
            resultTitle.textContent = "Case Solved!";
            resultDesc.textContent = "Amazing! You uncovered all the fakes and solved the mystery!";
            resultActionBtn.textContent = "Back to Gallery";
            resultActionBtn.onclick = closeGame;
          }

          gameResultBanner.style.display = "flex";
        }, 1000);
      }
    } else {
      lives--;
      updateHeartsUI();
      showWrongMark(board, clickX, clickY);

      if (lives <= 0) {
        isGameOver = true;
        resultTitle.textContent = "Calm down, too many mistakes!";
        resultDesc.textContent = "Please try again. You can do it!";
        resultActionBtn.textContent = "Restart Level";
        resultActionBtn.onclick = () => loadLevel(currentLevelIndex);
        gameResultBanner.style.display = "flex";
      }
    }
  }

  if (boardLeft && boardRight) {
    boardLeft.addEventListener("click", (e) => handleBoardClick(e, boardLeft));
    boardRight.addEventListener("click", (e) => handleBoardClick(e, boardRight));
  }
});