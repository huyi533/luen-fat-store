import type { PrepTask } from '../data/types';
import type { ShopAudioEngine } from '../systems/audio';

export interface WorkbenchResult {
  perfect: boolean;
  bonusTip: number;
  summary: string;
}

/**
 * Interactive Tactile Workbenches:
 * 1. 🔥 Curry Fishball / Fish Siu Mai Street Food Warmer (timing heat gauge + sauce drizzle!)
 * 2. 🍬 Nostalgic Glass Snack Jar (open lid -> scoop 3 -> close lid)
 * 3. 🍾 Glass Bottle Opener & Frost Wipe
 * 4. 🛍️ Retro HK Tuck Shop Plastic Bag Packing
 */
export function runTactileWorkbench(
  modalEl: HTMLElement,
  task: PrepTask,
  audio: ShopAudioEngine,
  cookWindowBonusPct: number,
  onComplete: (res: WorkbenchResult) => void,
): void {
  const titleEl = modalEl.querySelector<HTMLElement>('#wb-title')!;
  const instrEl = modalEl.querySelector<HTMLElement>('#wb-instruction')!;
  const stageEl = modalEl.querySelector<HTMLElement>('#wb-stage')!;
  const progEl = modalEl.querySelector<HTMLElement>('#wb-progress-fill')!;
  const loreEl = modalEl.querySelector<HTMLElement>('#wb-lore')!;

  titleEl.textContent = task.title;
  loreEl.textContent = task.lore;
  progEl.style.width = '10%';
  stageEl.innerHTML = '';
  modalEl.classList.add('open');

  let cleanupAnim: (() => void) | null = null;
  const closeBtn = modalEl.querySelector<HTMLButtonElement>('#wb-close-btn')!;
  closeBtn.onclick = () => {
    if (cleanupAnim) cleanupAnim();
    modalEl.classList.remove('open');
  };

  const finish = (res: WorkbenchResult) => {
    if (cleanupAnim) cleanupAnim();
    progEl.style.width = '100%';
    audio.playSuccess();
    setTimeout(() => {
      modalEl.classList.remove('open');
      onComplete(res);
    }, 260);
  };

  if (task.kind === 'hotfood') {
    // 🔥 NEW: Hong Kong Street-Food Curry Fishball & Siu Mai Cooking Minigame!
    const isCurry = task.hotFoodId !== 'fish_siumai';
    const dishName = isCurry ? '秘製咖喱魚蛋' : '豉油皇魚肉燒賣';
    const emoji = isCurry ? '🍢' : '🥟';
    const sweetHalf = Math.min(26, 13 + cookWindowBonusPct * 0.5);
    const sweetStart = 55 - sweetHalf;
    const sweetEnd = 55 + sweetHalf;

    let step = 0; // 0: timing cook, 1: add sauce
    let needlePos = 10;
    let needleDir = 1;
    let rafId = 0;
    let perfectCook = false;

    instrEl.textContent = `步驟 1/2：睇準火候指針入綠色黃金區，即刻撳「撈起${dishName}」！`;
    stageEl.innerHTML = `
      <div class="pot-visual">${emoji}🔥</div>
      <div style="width:100%;max-width:340px;">
        <div class="heat-gauge-track">
          <div class="heat-sweet-zone" style="left:${sweetStart}%;width:${sweetEnd - sweetStart}%;"></div>
          <div class="heat-needle" id="wb-heat-needle" style="left:10%;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;margin-top:5px;">
          <span>未夠熱</span>
          <span style="color:#047857;">★ 彈牙入味黃金區 ★</span>
          <span style="color:#BE123C;">煮過火</span>
        </div>
      </div>
      <button type="button" class="sb-btn gold" id="wb-cook-btn" style="font-size:14px;padding:10px 22px;">
        ${emoji} 撈起串好！
      </button>
    `;

    const needleEl = stageEl.querySelector<HTMLElement>('#wb-heat-needle')!;
    const cookBtn = stageEl.querySelector<HTMLButtonElement>('#wb-cook-btn')!;

    let lastT = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (step === 0) {
        needlePos += needleDir * dt * 88;
        if (needlePos >= 96) {
          needlePos = 96;
          needleDir = -1;
        } else if (needlePos <= 4) {
          needlePos = 4;
          needleDir = 1;
        }
        needleEl.style.left = `${needlePos.toFixed(1)}%`;
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    cleanupAnim = () => cancelAnimationFrame(rafId);

    cookBtn.onclick = () => {
      if (step === 0) {
        step = 1;
        cancelAnimationFrame(rafId);
        audio.playSizzle();
        perfectCook = needlePos >= sweetStart && needlePos <= sweetEnd;
        progEl.style.width = '58%';
        instrEl.textContent = perfectCook
          ? `火候完美！步驟 2/2：快手淋上${isCurry ? '秘製陳皮咖喱辣油' : '香甜豉油皇＋菜脯辣油'}！`
          : `熱辣辣起鍋！步驟 2/2：快手淋上醬汁遞俾街坊！`;
        cookBtn.className = 'sb-btn mint';
        cookBtn.textContent = isCurry ? '🌶️ 淋秘製咖喱汁＋辣油！' : '🥣 淋甜豉油皇＋辣油！';
      } else {
        audio.playSizzle();
        finish({
          perfect: perfectCook,
          bonusTip: perfectCook ? 4 : 1,
          summary: perfectCook ? `🔥 黃金火候${dishName} (+HK$4 貼士)` : `${dishName}上碟！`,
        });
      }
    };
    return;
  }

  if (task.kind === 'jar') {
    let stageStep = 0; // 0: open lid, 1-3: scoop pieces, 4: close lid
    const updateJar = () => {
      const labels = [
        '步驟 1/3：撳一下扭開紅色大玻璃樽蓋！',
        '步驟 2/3：用鐵夾夾 3 粒懷舊零食入紙袋！（已夾 0/3）',
        '步驟 2/3：繼續夾！（已夾 1/3）',
        '步驟 2/3：差最後 1 粒！（已夾 2/3）',
        '步驟 3/3：冚返實玻璃樽蓋防潮！',
      ];
      const btnText = [
        '🔴 扭開玻璃樽蓋',
        '🍬 夾第 1 粒入紙袋',
        '🍬 夾第 2 粒入紙袋',
        '🍬 夾第 3 粒入紙袋',
        '✅ 冚實樽蓋交貨',
      ];
      instrEl.textContent = labels[stageStep];
      progEl.style.width = `${15 + stageStep * 20}%`;
      stageEl.innerHTML = `
        <div style="font-size:48px;">${stageStep === 0 ? '🫙' : stageStep < 4 ? '🍬🛍️' : '✨🫙'}</div>
        <button type="button" class="sb-btn ${stageStep === 4 ? 'mint' : 'gold'}" id="wb-jar-act" style="font-size:14px;padding:10px 20px;">
          ${btnText[stageStep]}
        </button>
      `;
      stageEl.querySelector<HTMLButtonElement>('#wb-jar-act')!.onclick = () => {
        audio.playPop();
        stageStep++;
        if (stageStep >= 5) {
          finish({ perfect: true, bonusTip: 2, summary: `🫙 夾好懷舊${task.itemName} (+HK$2)` });
        } else {
          updateJar();
        }
      };
    };
    updateJar();
    return;
  }

  if (task.kind === 'bottle') {
    let step = 0;
    const renderBottle = () => {
      instrEl.textContent =
        step === 0
          ? '步驟 1/2：用牆邊掛牆開瓶器「啪」一聲開玻璃樽蓋！'
          : '步驟 2/2：用毛巾抹乾樽身凍水珠，插支飲管交俾街坊！';
      progEl.style.width = step === 0 ? '28%' : '68%';
      stageEl.innerHTML = `
        <div style="font-size:50px;">${step === 0 ? '🍾🔧' : '🧊🥤✨'}</div>
        <button type="button" class="sb-btn ${step === 0 ? 'gold' : 'mint'}" id="wb-bottle-act" style="font-size:14px;padding:10px 22px;">
          ${step === 0 ? '💥 啪！撬開樽蓋' : '🧻 抹乾水珠插飲管'}
        </button>
      `;
      stageEl.querySelector<HTMLButtonElement>('#wb-bottle-act')!.onclick = () => {
        audio.playBottleClink();
        if (step === 0) {
          step = 1;
          renderBottle();
        } else {
          finish({ perfect: true, bonusTip: 2, summary: '🍾 冰凍開樽零滴水 (+HK$2)' });
        }
      };
    };
    renderBottle();
    return;
  }

  // Default: Retro HK Tuck Shop Plastic Bag Packing
  let count = 0;
  const renderBag = () => {
    instrEl.textContent =
      count < 2
        ? `步驟 ${count + 1}/2：將貨品整齊放入懷舊士多膠袋 (${count}/2)`
        : '打好蝴蝶結交俾街坊！';
    progEl.style.width = `${20 + count * 35}%`;
    stageEl.innerHTML = `
      <div style="font-size:48px;">${count === 0 ? '🛍️' : count === 1 ? '🛍️🥤' : '🎁✨'}</div>
      <button type="button" class="sb-btn ${count < 2 ? 'gold' : 'mint'}" id="wb-bag-act" style="font-size:14px;padding:10px 22px;">
        ${count === 0 ? '📥 放入飲品／零食' : count === 1 ? '🎀 打結入袋打包' : '✅ 打包完成'}
      </button>
    `;
    stageEl.querySelector<HTMLButtonElement>('#wb-bag-act')!.onclick = () => {
      audio.playPop();
      count++;
      if (count >= 2) {
        finish({ perfect: true, bonusTip: 2, summary: '🛍️ 打包企理有禮 (+HK$2)' });
      } else {
        renderBag();
      }
    };
  };
  renderBag();
}
