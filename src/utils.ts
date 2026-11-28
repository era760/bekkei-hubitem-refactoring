// ========================================================
//  utils.ts - 各種ユーティリティモジュールの集約 & 再エクスポート
// ========================================================

export * from "./utils/core.js";
export * from "./utils/warp.js";
export * from "./utils/job.js";
export * from "./utils/shop.js";
export * from "./utils/gacha.js";
export * from "./utils/quest.js";
export * from "./utils/bank.js";
export * from "./utils/market.js";
export * from "./utils/exchange.js";

// スマホメニューのハンドラ初期化
import { registerSmartphoneHandlers } from "./utils/core.js";
import { openwarpmenu } from "./utils/warp.js";
import { showMainMenu, openOfficialBuybackMenu } from "./utils/exchange.js";
import { openItemBankMenu, openAtmMainMenu } from "./utils/bank.js";
import { openMarketMainMenu } from "./utils/market.js";
import { openQuestMainMenu } from "./utils/quest.js";
import { show_bonus_menu } from "./utils/gacha.js";
import { show_shop_menu } from "./utils/shop.js";
import { show_job_menu } from "./utils/job.js";

registerSmartphoneHandlers({
    openwarpmenu,
    showMainMenu,
    openItemBankMenu,
    openMarketMainMenu,
    openQuestMainMenu,
    openAtmMainMenu,
    show_bonus_menu,
    show_shop_menu,
    openOfficialBuybackMenu,
    show_job_menu,
});
