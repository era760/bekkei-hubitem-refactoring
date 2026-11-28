import { world, system, Player, Container } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
// @ts-ignore ChestFormData
import { ChestFormData } from "../extensions/forms.js";
import { getMoney, addMoney, checkAndConsumeItems, getItemCount, show_smartphone_menu } from "./core.js";

// ==========================================
// 1. 中央取引所：常設アイテム
// ==========================================
export interface MarketPriceConfig {
    name: string;
    buy: number | null;
    sell: number;
    buttonText: string;
    initStock: number;
    maxStock: number;
    texture: string;
}

export const MARKET_PRICES: Record<string, MarketPriceConfig> = {
    "minecraft:netherite_ingot": {
        name: "ネザライトインゴット",
        buy: 150000,
        sell: 50000,
        buttonText: "§5ネザライトインゴット",
        initStock: 3,
        maxStock: 10,
        texture: "textures/items/netherite_ingot"
    },
    "minecraft:diamond": {
        name: "ダイヤモンド",
        buy: 10000,
        sell: 2500,
        buttonText: "§3ダイヤモンド",
        initStock: 20,
        maxStock: 100,
        texture: "textures/items/diamond"
    },
    "minecraft:emerald": {
        name: "エメラルド",
        buy: 20000,
        sell: 5000,
        buttonText: "§aエメラルド",
        initStock: 20,
        maxStock: 100,
        texture: "textures/items/emerald"
    },
    "minecraft:gold_ingot": {
        name: "金インゴット",
        buy: 3000,
        sell: 800,
        buttonText: "§e金インゴット",
        initStock: 50,
        maxStock: 250,
        texture: "textures/items/gold_ingot"
    },
    "minecraft:iron_ingot": {
        name: "鉄インゴット",
        buy: 1000,
        sell: 250,
        buttonText: "§f鉄インゴット",
        initStock: 100,
        maxStock: 500,
        texture: "textures/items/iron_ingot"
    },
    "minecraft:copper_ingot": {
        name: "銅インゴット",
        buy: 300,
        sell: 80,
        buttonText: "§6銅インゴット",
        initStock: 200,
        maxStock: 1000,
        texture: "textures/items/copper_ingot"
    }
};

function getSystemStock(itemId: string): number {
    const config = MARKET_PRICES[itemId];
    if (!config) return 0;
    const stock = world.getDynamicProperty(`market_stock_${itemId}`);
    return typeof stock === "number" ? stock : config.initStock;
}

function setSystemStock(itemId: string, amount: number): void {
    world.setDynamicProperty(`market_stock_${itemId}`, amount);
}

export function showMainMenu(player: Player): void {
    const items = Object.entries(MARKET_PRICES);
    const form = new ChestFormData("large").title("§0§l中央取引所 - 銘柄選択");
    const slotMap: Record<number, any> = {};

    form.button(
        4,
        "§e§lあなたの口座情報",
        [
            `§f現在の所持金: §a${getMoney(player).toLocaleString()} ¥`,
            `§7取引したいアイテムをクリックしてください`,
            `§8(クリックで画面を更新)`
        ],
        "minecraft:gold_nugget"
    );
    slotMap[4] = "reload";

    for (let i = 0; i < 9; i++) {
        if (i === 4) continue;
        form.button(i, " ", [], "minecraft:gray_stained_glass_pane");
        slotMap[i] = "reload";
    }

    let lastItemSlot = 8;
    items.forEach(([id, config], index) => {
        const slot = index + 9;
        if (slot >= 53) return;

        const buyText = config.buy !== null ? `§c売り上限: ${config.buy.toLocaleString()}円` : `§8システム販売なし`;
        const sellText = `§e買い下限: ${config.sell.toLocaleString()}円`;
        const stockText = config.buy !== null ? `§7現在庫: ${getSystemStock(id)}個` : `§7買取上限: 無制限`;

        form.button(
            slot,
            config.buttonText,
            [buyText, sellText, stockText, "", "§a▶ クリックして取引画面へ"],
            config.texture
        );

        slotMap[slot] = { id, config };
        lastItemSlot = slot;
    });

    for (let slot = lastItemSlot + 1; slot < 53; slot++) {
        form.button(slot, " ", [], "minecraft:gray_stained_glass_pane");
        slotMap[slot] = "reload";
    }

    form.button(53, "§c§l戻る", ["§7前の画面に戻ります"], "minecraft:barrier");
    slotMap[53] = "back";

    form.show(player).then((res: any) => {
        if (res.canceled || res.selection === undefined) return;
        const selected = slotMap[res.selection];

        if (selected === "reload") {
            showMainMenu(player);
            return;
        }
      if (selected === "back" || !selected) {
        show_smartphone_menu(player);
        return;
      };

        const { id, config } = selected;
        openSingleItemTradeMenu(player, id, config);
    });
}

function openSingleItemTradeMenu(player: Player, itemId: string, config: MarketPriceConfig): void {
    const form = new ActionFormData();
    form.title(config.name);
    form.body(`現在の所持金: ${getMoney(player)} ¥\n取引を選択してください。`);

    if (config.buy !== null) {
        form.button(`買う (1個あたり ${config.buy} ¥)`);
    }
    form.button(`売る (1個あたり ${config.sell} ¥)`);
    form.button("戻る");

    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined) return;

        if (config.buy !== null) {
            if (res.selection === 0) {
                // 買い処理
                const currentMoney = getMoney(player);
                const stock = getSystemStock(itemId);
                if (currentMoney < config.buy || stock <= 0) {
                    player.sendMessage("§c所持金が足りないか、在庫がありません。");
                    return;
                }
                addMoney(player, -config.buy);
                setSystemStock(itemId, stock - 1);
                player.runCommand(`give @s ${itemId} 1`);
                player.sendMessage(`§a${config.name} を1個購入しました！`);
                player.playSound("random.orb");
            } else if (res.selection === 1) {
                // 売り処理
                const req = [{ id: itemId, amount: 1 }];
                if (checkAndConsumeItems(player, req)) {
                    addMoney(player, config.sell);
                    const stock = getSystemStock(itemId);
                    setSystemStock(itemId, Math.min(config.maxStock, stock + 1));
                    player.sendMessage(`§e${config.name} を1個売却し、${config.sell} ¥ を獲得しました！`);
                    player.playSound("random.orb");
                } else {
                    player.sendMessage(`§c売却するための ${config.name} を持っていません！`);
                }
            } else {
                showMainMenu(player);
            }
        } else {
            if (res.selection === 0) {
                const req = [{ id: itemId, amount: 1 }];
                if (checkAndConsumeItems(player, req)) {
                    addMoney(player, config.sell);
                    player.sendMessage(`§e${config.name} を1個売却し、${config.sell} ¥ を獲得しました！`);
                    player.playSound("random.orb");
                } else {
                    player.sendMessage(`§c売却するための ${config.name} を持っていません！`);
                }
            } else {
                showMainMenu(player);
            }
        }
    });
}

// ==========================================
// 2. 公式日替わり買取所
// ==========================================
export interface BuybackItem {
    id: string;
    name: string;
    buy: number;
    sell: number;
    buttonText: string;
    initStock: number;
    maxStock: number;
    limit: number;
    texture: string;
}

export interface DayMarketConfig {
    title: string;
    desc: string;
    items: BuybackItem[];
}

export const SEVEN_DAYS_BUYBACK_MARKETS: Record<string, DayMarketConfig> = {
    "月": {
        title: "§l§b【月曜セクター】海産物・トレジャー市場",
        desc: "§b魚介類やお宝を高価買取中！",
        items: [
            { id: "minecraft:salmon", name: "生のサケ", buy: 150, sell: 30, buttonText: "§b生のサケ", initStock: 100, maxStock: 500, limit: 64, texture: "textures/items/fish_salmon_raw" },
            { id: "minecraft:cod", name: "生のタラ", buy: 120, sell: 25, buttonText: "§b生のタラ", initStock: 100, maxStock: 500, limit: 64, texture: "textures/items/fish_raw" },
            { id: "minecraft:nautilus_shell", name: "オウムガイの殻", buy: 2500, sell: 500, buttonText: "§3オウムガイの殻", initStock: 20, maxStock: 100, limit: 16, texture: "textures/items/nautilus" },
            { id: "minecraft:name_tag", name: "名札", buy: 2000, sell: 400, buttonText: "§f名札", initStock: 30, maxStock: 150, limit: 16, texture: "textures/items/name_tag" }
        ]
    },
    "火": {
        title: "§l§b【火曜セクター】海産物・トレジャー市場",
        desc: "§b魚介類やお宝を高価買取中！",
        items: [
            { id: "minecraft:salmon", name: "生のサケ", buy: 150, sell: 30, buttonText: "§b生のサケ", initStock: 100, maxStock: 500, limit: 64, texture: "textures/items/fish_salmon_raw" },
            { id: "minecraft:cod", name: "生のタラ", buy: 120, sell: 25, buttonText: "§b生のタラ", initStock: 100, maxStock: 500, limit: 64, texture: "textures/items/fish_raw" }
        ]
    },
    "水": {
        title: "§l§b【水曜セクター】海産物・トレジャー市場",
        desc: "§b魚介類やお宝を高価買取中！",
        items: [
            { id: "minecraft:salmon", name: "生のサケ", buy: 150, sell: 30, buttonText: "§b生のサケ", initStock: 100, maxStock: 500, limit: 64, texture: "textures/items/fish_salmon_raw" }
        ]
    },
    "木": {
        title: "§l§a【木曜セクター】新鮮大農園",
        desc: "§a小麦や野菜を高価買取中！",
        items: [
            { id: "minecraft:wheat", name: "小麦", buy: 75, sell: 15, buttonText: "§a小麦", initStock: 500, maxStock: 2000, limit: 128, texture: "textures/items/wheat" },
            { id: "minecraft:carrot", name: "ニンジン", buy: 60, sell: 12, buttonText: "§aニンジン", initStock: 500, maxStock: 2000, limit: 128, texture: "textures/items/carrot" }
        ]
    },
    "金": {
        title: "§l§a【金曜セクター】新鮮大農園",
        desc: "§a小麦や野菜を高価買取中！",
        items: [
            { id: "minecraft:wheat", name: "小麦", buy: 75, sell: 15, buttonText: "§a小麦", initStock: 500, maxStock: 2000, limit: 128, texture: "textures/items/wheat" }
        ]
    },
    "土": {
        title: "§l§5【土曜セクター】黒鉄基本金属",
        desc: "§5鉱石やインゴットを高価買取中！",
        items: [
            { id: "minecraft:coal", name: "石炭", buy: 150, sell: 30, buttonText: "§8石炭", initStock: 500, maxStock: 2000, limit: 64, texture: "textures/items/coal" },
            { id: "minecraft:iron_ingot", name: "鉄インゴット", buy: 500, sell: 100, buttonText: "§f鉄インゴット", initStock: 300, maxStock: 1000, limit: 32, texture: "textures/items/iron_ingot" }
        ]
    },
    "日": {
        title: "§l§d【日曜セクター】神話・超希少資源",
        desc: "§dレア素材を限界買取！",
        items: [
            { id: "minecraft:netherite_ingot", name: "ネザライトインゴット", buy: 60000, sell: 12000, buttonText: "§5ネザライトインゴット", initStock: 10, maxStock: 50, limit: 2, texture: "textures/items/netherite_ingot" },
            { id: "minecraft:diamond", name: "ダイヤモンド", buy: 10000, sell: 2500, buttonText: "§bダイヤモンド", initStock: 50, maxStock: 200, limit: 16, texture: "textures/items/diamond" }
        ]
    }
};

function getJSTDateTimeInfo(): { dateStr: string; dayName: string } {
    const days = ["日", "月", "火", "水", "木", "金", "土"];
    const now = new Date();
    const jstOffset = 9 * 60 * 60 * 1000;
    const jstDate = new Date(now.getTime() + jstOffset);

    return {
        dateStr: `${jstDate.getUTCFullYear()}-${jstDate.getUTCMonth() + 1}-${jstDate.getUTCDate()}`,
        dayName: days[jstDate.getUTCDay()]
    };
}

export function openOfficialBuybackMenu(player: Player): void {
    const timeInfo = getJSTDateTimeInfo();
    const market = SEVEN_DAYS_BUYBACK_MARKETS[timeInfo.dayName] || SEVEN_DAYS_BUYBACK_MARKETS["月"];

    const form = new ActionFormData();
    form.title(market.title);
    form.body(`${market.desc}\n\n本日の買取対象品を選んでください。`);

    for (const item of market.items) {
        form.button(`${item.name} を売却\n§81個: ${item.sell} ¥ (上限: ${item.limit}個)`);
    }
    form.button("戻る");

    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined || res.selection === market.items.length) return;
        const selectedItem = market.items[res.selection];
        if (!selectedItem) return;

        const invCount = getItemCount(player, selectedItem.id);
        if (invCount <= 0) {
            player.sendMessage(`§c[買取エラー] ${selectedItem.name} を持っていません！`);
            return;
        }

        const sellAmount = Math.min(invCount, selectedItem.limit);
        const req = [{ id: selectedItem.id, amount: sellAmount }];

        if (checkAndConsumeItems(player, req)) {
            const totalPrice = sellAmount * selectedItem.sell;
            addMoney(player, totalPrice);
            player.sendMessage(`§a[買取完了] ${selectedItem.name} × ${sellAmount}個 を売却し、${totalPrice} ¥ を獲得しました！`);
            player.playSound("random.orb");
        }
    });
}
