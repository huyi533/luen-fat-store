import shopKeyArtUrl from '../assets/shop_key_art.jpg';

export function buildAppShellHtml(): string {
  return `
    <div id="canvas-container"></div>

    <!-- Top HUD -->
    <div id="hud-top">
      <div class="sb-card hud-brand-card">
        <div class="shop-title">
          <span>🏮 聯發士多</span>
          <span class="badge-m1" id="hud-day-badge">6月 第1日 · 星期一</span>
          <span class="badge-m1" id="hud-rank-badge" style="background:#7DE5C3;">🌱 新開張</span>
        </div>
        <div class="hud-meta-row">
          <span class="hud-chip" id="hud-clock">🕘 09:00</span>
          <span class="hud-chip" id="hud-weather">☀️ 晴朗</span>
          <span class="hud-chip cash" id="hud-cash">💰 HK$68</span>
          <span class="hud-chip combo" id="hud-combo">🔥 x2 連擊</span>
          <span class="hud-chip cat-buff" id="hud-cat-buff">🐱 波仔招財中</span>
        </div>
      </div>

      <div class="right-hud-col">
        <!-- Prep Checklist (Prep Phase) -->
        <div class="sb-card" id="prep-card">
          <div class="prep-head">
            <span>📋 開舖準備 (+HK$15)</span>
            <button type="button" class="sb-btn" id="btn-prep-toggle" style="padding:2px 8px;font-size:11px;">收起</button>
          </div>
          <div class="prep-list">
            <div class="prep-row" id="prep-row-stock"><span>📦 貨品上架</span><span id="prep-val-stock">0/8</span></div>
            <div class="prep-row" id="prep-row-clean"><span>🧽 抹淨櫃檯</span><span id="prep-val-clean">0/2</span></div>
            <div class="prep-row" id="prep-row-mop"><span>🧹 拖乾地漬</span><span id="prep-val-mop">0/1</span></div>
            <div class="prep-row" id="prep-row-power"><span>💡 開總電掣</span><span id="prep-val-power">未開</span></div>
            <div class="prep-row" id="prep-row-fridge"><span>❄️ 雪櫃製冷</span><span id="prep-val-fridge">未開</span></div>
            <div class="prep-row" id="prep-row-cat"><span>🐱 摸招財貓</span><span id="prep-val-cat">未摸</span></div>
          </div>
          <div class="prep-foot">
            <button type="button" class="sb-btn mint" id="btn-prep-open">🔓 拉起鐵閘開舖</button>
          </div>
        </div>

        <!-- Live Customer Order HUD (Open Phase) -->
        <div class="sb-card" id="order-list-hud">
          <div class="ol-head">
            <span id="ol-cust-name">街坊落單</span>
            <span class="ol-step-pill" id="ol-step-badge">1. 拎貨</span>
          </div>
          <div class="ol-items" id="ol-items"></div>
        </div>
      </div>
    </div>

    <!-- Top-Center Status Stack -->
    <div id="status-stack">
      <button type="button" id="customer-pill">
        <img id="cust-pill-img" alt="街坊頭像" />
        <span id="cust-pill-text">街坊埋緊櫃檯！</span>
        <span class="pill-cta">打開招呼</span>
      </button>
      <div id="holding-banner">
        <span id="holding-text">拎住貨品</span>
        <button type="button" class="sb-btn gold" id="btn-quick-place" style="padding:3px 9px;font-size:11px;">上架</button>
        <button type="button" class="sb-btn" id="btn-drop-cancel" style="padding:3px 9px;font-size:11px;">放回</button>
      </div>
      <div id="toast"></div>
    </div>

    <!-- Off-screen Target Wayfinder -->
    <div id="target-wayfinder"></div>

    <!-- Floating Left-Half 140px Virtual Joystick (LOCKED CONSTRAINT #1) -->
    <div id="joystick-zone"><div id="joystick-knob"></div></div>

    <!-- Optional Perf Pill -->
    <div id="perf-pill">60 FPS</div>

    <!-- Right-Edge Customer Counter Drawer -->
    <div class="sb-card" id="customer-drawer">
      <div class="cust-top">
        <img class="cust-portrait" id="cust-portrait-img" alt="顧客頭像" />
        <div class="cust-info">
          <div class="cust-name-row">
            <span class="cust-name" id="cust-name">夜更的士陳叔</span>
            <button type="button" class="sb-btn" id="btn-cust-collapse" style="padding:2px 8px;font-size:11px;">收起</button>
          </div>
          <div class="cust-sub">
            <span class="cust-tier" id="cust-tier">常客</span>
            <span id="cust-affinity">❤️ 好感 15</span>
            <span id="cust-total-pill" style="margin-left:4px;font-weight:900;color:#B91C1C;">HK$0</span>
          </div>
          <div class="patience-bar"><div class="patience-fill" id="cust-patience-fill" style="width:100%;"></div></div>
        </div>
      </div>

      <div class="cust-quote-box" id="cust-quote">「老闆，唔該幫我執兩樣嘢！」</div>

      <!-- Step A: Pick Status / Sold-out Apology -->
      <div class="cust-section" id="cust-pick-section">
        <div class="cust-section-title">
          <span>🛒 步驟 1：行去店內拎貨</span>
          <span id="cust-pick-progress">0/1</span>
        </div>
        <div style="font-size:11.5px;font-weight:700;color:var(--ink-soft);" id="cust-pick-hint">
          跟住 3D 金黃色光標去雪櫃、貨架、雪糕櫃或魚蛋爐拎貨！
        </div>
        <button type="button" class="sb-btn coral" id="btn-soldout-apology" style="display:none;">
          🙇 賣晒唔好意思（婉拒此單）
        </button>
      </div>

      <!-- Step B: Cantonese Chat (2 choices) -->
      <div class="cust-section" id="cust-chat-section" style="display:none;">
        <div class="cust-section-title">
          <span>💬 街坊傾兩句（加好感＋貼士）</span>
        </div>
        <div class="chat-choices" id="cust-chat-choices"></div>
      </div>

      <!-- Step C: Tactile Workbench (Hot Food / Jar / Bottle / Bag) -->
      <div class="cust-section" id="cust-prep-section" style="display:none;">
        <div class="cust-section-title">
          <span id="cust-prep-label">🍢 現場加工 / 打包</span>
        </div>
        <button type="button" class="sb-btn gold" id="btn-open-workbench">✨ 開始互動準備</button>
      </div>

      <!-- Step D: Credit Tab Request (Optional for Regulars!) -->
      <div class="cust-section" id="cust-credit-section" style="display:none;background:#FEF3C7;">
        <div class="cust-section-title">
          <span>📒 老街坊想記數（賒數簿）</span>
        </div>
        <div style="font-size:11.5px;font-weight:700;" id="cust-credit-msg">
          「老闆今日漏帶散紙，可唔可以寫住數先，聽日連利息還返俾你？」
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="sb-btn mint" id="btn-allow-credit" style="flex:1;">📒 寫數啦！(好感+12)</button>
          <button type="button" class="sb-btn" id="btn-cash-only">💵 收現金先</button>
        </div>
      </div>

      <!-- Step E: 3D Cash Register Change-Making -->
      <div class="cust-section" id="cust-change-section" style="display:none;">
        <div class="cust-section-title">
          <span>🧾 步驟 3：收銀機找續</span>
          <span id="change-paid-badge">街坊俾 HK$20</span>
        </div>
        <div id="reg-lock-banner" style="font-size:11.5px;font-weight:900;color:#B45309;background:#FEF3C7;padding:6px 8px;border-radius:9px;border:2px solid var(--ink);">
          🔒 先點擊櫃檯左邊【3D 收銀機】彈開錢箱！
        </div>
        <div class="change-summary" id="change-summary">
          <span id="change-due-txt">應找：HK$0</span>
          <span id="change-given-txt">已找：HK$0</span>
        </div>
        <div class="coin-grid" id="coin-buttons">
          <button type="button" class="sb-btn gold" data-coin="1">+$1</button>
          <button type="button" class="sb-btn gold" data-coin="2">+$2</button>
          <button type="button" class="sb-btn gold" data-coin="5">+$5</button>
          <button type="button" class="sb-btn gold" data-coin="10">+$10</button>
          <button type="button" class="sb-btn gold" data-coin="20">+$20</button>
          <button type="button" class="sb-btn gold" data-coin="50">+$50</button>
        </div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="sb-btn" id="btn-change-clear">🔄 清零</button>
          <button type="button" class="sb-btn mint" id="btn-serve-cust" style="flex:1;" disabled>✅ 找啱數交貨</button>
        </div>
      </div>
    </div>

    <!-- Bottom Mobile-First Action Bar (STRICTLY NO WASD/Turn/Camera Preset Buttons!) -->
    <div id="hud-bottom">
      <div class="sb-card control-bar">
        <button type="button" class="sb-btn mint" id="btn-shutter-door">🔓 拉起鐵閘開舖</button>
        <button type="button" class="sb-btn gold" id="btn-wholesale">📦 批發 <span class="nav-badge" id="ws-out-badge" style="display:none;">0</span></button>
        <button type="button" class="sb-btn" id="btn-upgrade">🛠️ 升級</button>
        <button type="button" class="sb-btn" id="btn-ledger">📒 賒數簿 <span class="nav-badge" id="ledger-badge" style="display:none;">0</span></button>
        <button type="button" class="sb-btn" id="btn-collectibles">🎁 圖鑑 <span id="coll-count-badge">0/12</span></button>
        <button type="button" class="sb-btn sky" id="btn-lay-newspaper" style="display:none;">📰 門口鋪報紙</button>
        <button type="button" class="sb-btn" id="btn-settings">⚙️</button>
        <button type="button" class="sb-btn" id="btn-audio">🔊</button>
      </div>
    </div>

    <!-- Tactile Workbench Modal -->
    <div class="sb-modal-backdrop" id="workbench-modal">
      <div class="sb-modal" style="width:min(440px, 94vw);">
        <div class="modal-head">
          <div class="modal-title" id="wb-title">🍢 現場準備</div>
          <button type="button" class="sb-btn" id="wb-close-btn">✕</button>
        </div>
        <div class="wb-progress"><div class="wb-progress-fill" id="wb-progress-fill" style="width:15%;"></div></div>
        <div class="info-banner" id="wb-instruction">跟住提示完成準備！</div>
        <div class="wb-stage" id="wb-stage"></div>
        <div style="font-size:11.5px;font-weight:700;color:var(--ink-soft);text-align:center;" id="wb-lore"></div>
      </div>
    </div>

    <!-- Wholesale Ordering Modal -->
    <div class="sb-modal-backdrop" id="wholesale-modal">
      <div class="sb-modal">
        <div class="modal-head">
          <div class="modal-title">📦 聯發士多・批發入貨單</div>
          <button type="button" class="sb-btn" id="btn-close-wholesale">✕</button>
        </div>
        <div class="info-banner" id="ws-trend-banner"></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="sb-btn gold" id="btn-ws-fill-hot">🔥 一鍵補熱賣貨</button>
          <button type="button" class="sb-btn sky" id="btn-ws-fill-out">⚡ 一鍵補缺貨</button>
          <button type="button" class="sb-btn" id="btn-ws-clear">🗑️ 清空</button>
        </div>
        <div class="list-stack" id="ws-item-list"></div>
        <div class="item-card-row" style="border-top:2px dashed rgba(43,31,58,0.25);padding-top:8px;">
          <div style="font-size:12px;font-weight:900;" id="ws-cash-summary">現金：HK$68</div>
          <button type="button" class="sb-btn mint" id="btn-ws-confirm">✅ 確認落單入貨</button>
        </div>
      </div>
    </div>

    <!-- Upgrades Modal -->
    <div class="sb-modal-backdrop" id="upgrade-modal">
      <div class="sb-modal">
        <div class="modal-head">
          <div class="modal-title">🛠️ 舖頭裝修與懷舊升級</div>
          <button type="button" class="sb-btn" id="btn-close-upgrade">✕</button>
        </div>
        <div class="info-banner">升級設備會即時出現喺 3D 士多入面，仲會提升街坊好感、貼士同被動收入！</div>
        <div class="list-stack" id="upgrade-list"></div>
      </div>
    </div>

    <!-- NEW: Neighborhood Credit Ledger Modal (街坊賒數簿) -->
    <div class="sb-modal-backdrop" id="ledger-modal">
      <div class="sb-modal">
        <div class="modal-head">
          <div class="modal-title">📒 紅格仔街坊賒數簿（記數簿）</div>
          <button type="button" class="sb-btn" id="btn-close-ledger">✕</button>
        </div>
        <div class="info-banner">熟客暫時唔夠散紙可以俾佢哋記數，過一兩日就會連 25% 人情利是還返俾你！如果過咗期未還，可以親切提醒收數！</div>
        <div class="list-stack" id="ledger-list"></div>
      </div>
    </div>

    <!-- NEW: Retro HK Collectibles Album Modal (懷舊珍藏冊) -->
    <div class="sb-modal-backdrop" id="collectibles-modal">
      <div class="sb-modal">
        <div class="modal-head">
          <div class="modal-title">🎁 香港懷舊珍藏圖鑑 (<span id="coll-modal-count">0/12</span>)</div>
          <button type="button" class="sb-btn" id="btn-close-collectibles">✕</button>
        </div>
        <div class="info-banner" id="coll-perk-summary">清扭蛋機錢箱、摸店貓「波仔」、打風營業或升滿街坊好感，即可解鎖懷舊香港珍藏同永久舖頭加成！</div>
        <div class="collectibles-grid" id="collectibles-grid"></div>
      </div>
    </div>

    <!-- Day-End Settlement Modal -->
    <div class="sb-modal-backdrop" id="day-end-modal">
      <div class="sb-modal">
        <div class="modal-head">
          <div class="modal-title" id="day-end-title">📊 每日收舖帳目結算單</div>
          <div class="grade-badge" id="day-end-grade">A</div>
        </div>
        <div class="info-banner" id="day-end-sub"></div>
        <div class="ledger-grid" id="day-end-grid"></div>
        <div class="info-banner" style="background:#FFFDF8;">
          <div style="font-weight:900;margin-bottom:5px;" id="next-day-preview-title">📅 聽日市場預告</div>
          <div id="next-day-trend-text" style="margin-bottom:8px;"></div>
          <div style="font-weight:900;margin-bottom:6px;">⏰ 自選聽日營業時間（4 選 1）：</div>
          <div class="hours-grid" id="hours-grid"></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="sb-btn gold" id="btn-settle-wholesale" style="flex:1;">📦 即場批發備貨</button>
          <button type="button" class="sb-btn mint" id="btn-next-day" style="flex:1;">☀️ 迎接下一日</button>
        </div>
      </div>
    </div>

    <!-- Settings Modal -->
    <div class="sb-modal-backdrop" id="settings-modal">
      <div class="sb-modal" style="width:min(400px, 94vw);">
        <div class="modal-head">
          <div class="modal-title">⚙️ 手感、畫面與音效設定</div>
          <button type="button" class="sb-btn" id="btn-close-settings">✕</button>
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>行路速度</span><span id="val-walk-speed">2.35</span></div>
          <input type="range" id="slider-walk-speed" min="1.4" max="3.8" step="0.05" value="2.35" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>視角靈敏度</span><span id="val-look-sens">1.00</span></div>
          <input type="range" id="slider-look-sens" min="0.5" max="2.0" step="0.05" value="1.0" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>左手搖桿大小</span><span id="val-joy-size">140px</span></div>
          <input type="range" id="slider-joy-size" min="110" max="180" step="5" value="140" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>音效音量</span><span id="val-sfx-vol">78%</span></div>
          <input type="range" id="slider-sfx-vol" min="0" max="1" step="0.05" value="0.78" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>懷舊 Lo-Fi 背景音樂</span><span id="val-bgm-vol">32%</span></div>
          <input type="range" id="slider-bgm-vol" min="0" max="0.8" step="0.04" value="0.32" />
        </div>
        <div class="toggle-row">
          <span>✨ 霓虹柔光濾鏡 (Bloom)</span>
          <button type="button" class="sb-btn mint" id="btn-toggle-bloom">開啟</button>
        </div>
        <div class="toggle-row">
          <span>🗣️ 廣東話街坊語音</span>
          <button type="button" class="sb-btn gold" id="btn-voice-mode">廣東話 TTS</button>
        </div>
        <div class="toggle-row">
          <span>📈 顯示效能 FPS</span>
          <button type="button" class="sb-btn" id="btn-perf-toggle">關閉</button>
        </div>
        <div style="display:flex;gap:8px;margin-top:4px;">
          <button type="button" class="sb-btn coral" id="btn-reset-save">🗑️ 重置存檔</button>
          <button type="button" class="sb-btn mint" id="btn-done-settings" style="flex:1;">✅ 完成儲存</button>
        </div>
      </div>
    </div>

    <!-- Opening Cozy Storybook Title Screen -->
    <div id="intro-overlay">
      <div class="intro-card">
        <div class="intro-banner-wrap">
          <img src="${shopKeyArtUrl}" alt="聯發士多懷舊香港街角插畫" />
          <div class="intro-title-pill">
            <div class="intro-title-cn">🏮 聯發士多 · 懷舊升級版</div>
            <div class="intro-title-en">LUEN FAT STORE · HONG KONG RETRO SIM</div>
          </div>
        </div>
        <div style="font-size:12.5px;font-weight:700;line-height:1.55;">
          歡迎接手老街街角嘅《聯發士多》！左手浮動搖桿行路、右手滑動轉視角，體驗最地道嘅 3D 香港人情味士多生活！
        </div>
        <div class="intro-grid">
          <div class="intro-tip"><strong>🍢 魚蛋燒賣熱食爐</strong>睇準火候黃金區即撈咖喱魚蛋同燒賣，淋秘製醬汁！</div>
          <div class="intro-tip"><strong>🍾 汽水樽退按金</strong>街坊退返玻璃樽入紅膠箱，回收即回按金＋批發折扣！</div>
          <div class="intro-tip"><strong>📒 街坊賒數簿 & 🐱 店貓</strong>信得過老街坊俾佢寫數、摸肥橘貓「波仔」拎招財好運！</div>
          <div class="intro-tip"><strong>🌀 八號風球 & 🎁 珍藏冊</strong>打風公仔麵 1.5x 熱賣，收集 12 款懷舊香港珍藏！</div>
        </div>
        <button type="button" class="sb-btn mint" id="start-btn" style="width:100%;padding:12px;font-size:16px;">
          🔓 推門入舖・準備開市！
        </button>
      </div>
    </div>
  `;
}
