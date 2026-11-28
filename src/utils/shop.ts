import { world, system, Player } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { getMoney, addMoney, getItemCount, checkAndConsumeItems } from "./core.js";

export interface ShopItemConfig {
    id: string;
    name: string;
    basePrice: number;
    currentPrice: number;
    tradedVolume: number;
    mode: "BUY" | "SELL" | "BOTH";
}

export const SHOP_ITEMS: ShopItemConfig[] = [
    { id: "minecraft:shulker_box", name: "§dシュルカーボックス", basePrice: 10000, currentPrice: 10000, tradedVolume: 0, mode: "BUY" },
    { id: "minecraft:ender_chest", name: "§5エンダーチェスト", basePrice: 25000, currentPrice: 25000, tradedVolume: 0, mode: "BUY" },
    { id: "minecraft:sponge", name: "§e吸水スポンジ", basePrice: 2000, currentPrice: 2000, tradedVolume: 0, mode: "BUY" },
];

const MAX_TRADE_LIMIT = 99999999999999999;
const VOLATILITY_FACTOR = 1000;
const MAX_PRICE_MULTIPLIER = 5.0;
const MIN_PRICE_MULTIPLIER = 0.1;

function simulateSinglePrice(item: ShopItemConfig, simulatedVolume: number): number {
    const multiplier = Math.exp(simulatedVolume / VOLATILITY_FACTOR);
    const finalMultiplier = Math.max(MIN_PRICE_MULTIPLIER, Math.min(MAX_PRICE_MULTIPLIER, multiplier));
    return Math.round(item.basePrice * finalMultiplier * 100) / 100;
}

export function calculateBulkPrice(item: ShopItemConfig, amount: number, type: "BUY" | "SELL"): number {
    let totalPrice = 0;
    let tempVolume = item.tradedVolume;

    for (let i = 0; i < amount; i++) {
        if (type === "BUY") {
            tempVolume += 1;
            totalPrice += simulateSinglePrice(item, tempVolume);
        } else if (type === "SELL") {
            tempVolume -= 1;
            totalPrice += simulateSinglePrice(item, tempVolume);
        }
    }
    return Math.round(totalPrice * 100) / 100;
}

export function finalizeTradePrice(item: ShopItemConfig, amount: number, type: "BUY" | "SELL"): void {
    if (type === "BUY") item.tradedVolume += amount;
    else if (type === "SELL") item.tradedVolume -= amount;

    item.currentPrice = simulateSinglePrice(item, item.tradedVolume);
    world.setDynamicProperty(`shop_v_${item.id}`, item.tradedVolume);
}

system.runTimeout(() => {
    for (const item of SHOP_ITEMS) {
        const savedVolume = world.getDynamicProperty(`shop_v_${item.id}`);
        item.tradedVolume = typeof savedVolume === "number" ? savedVolume : 0;
        item.currentPrice = simulateSinglePrice(item, item.tradedVolume);
    }
}, 40);

export function setEconomyVolume(itemId: string, volume: number): ShopItemConfig | null {
    const item = SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return null;

    item.tradedVolume = volume;
    item.currentPrice = simulateSinglePrice(item, item.tradedVolume);
    world.setDynamicProperty(`shop_v_${item.id}`, item.tradedVolume);
    return item;
}

export function resetAllEconomy(): void {
    for (const item of SHOP_ITEMS) {
        item.tradedVolume = 0;
        item.currentPrice = item.basePrice;
        world.setDynamicProperty(`shop_v_${item.id}`, 0);
    }
}

export function show_shop_menu(player: Player): void {
    const form = new ActionFormData();
    form.title("公式ショップ");
    form.body("何をしますか？");
    form.button("アイテムを買う");
    form.button("アイテムを売る");

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;

        if (response.selection === 0) {
            show_buy_menu(player);
        } else if (response.selection === 1) {
            show_sell_menu(player);
        }
    });
}

export function show_buy_menu(player: Player): void {
    const form = new ActionFormData();
    form.title("ショップ：購入");
    form.body(`所持金: ${getMoney(player)} ¥\n購入したいアイテムを選んでください。`);

    const buyableItems = SHOP_ITEMS.filter(item => item.mode !== "SELL");

    for (const item of buyableItems) {
        form.button(`${item.name}を買う\n§81個あたり: ${item.currentPrice} ¥`);
    }

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;
        const selected = buyableItems[response.selection];
        if (selected) show_trade_amount_menu(player, selected, "BUY");
    });
}

export function show_sell_menu(player: Player): void {
    const form = new ActionFormData();
    form.title("ショップ：売却");
    form.body(`所持金: ${getMoney(player)} ¥\n売却したいアイテムを選んでください。`);

    const sellableItems = SHOP_ITEMS.filter(item => item.mode !== "BUY");

    for (const item of sellableItems) {
        form.button(`${item.name}を売る\n§81個あたり: ${item.currentPrice} ¥`);
    }

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;
        const selected = sellableItems[response.selection];
        if (selected) show_trade_amount_menu(player, selected, "SELL");
    });
}

export function show_trade_amount_menu(player: Player, item: ShopItemConfig, type: "BUY" | "SELL"): void {
    const currentMoney = getMoney(player);
    const itemInventoryCount = getItemCount(player, item.id);
    const isBuy = type === "BUY";
    const activePrice = item.currentPrice;

    let maxLimit = MAX_TRADE_LIMIT;

    if (isBuy) {
        const maxAffordable = Math.floor(currentMoney / (activePrice || 1));
        maxLimit = Math.min(MAX_TRADE_LIMIT, maxAffordable);
    } else {
        maxLimit = Math.min(MAX_TRADE_LIMIT, itemInventoryCount);
    }

    if (maxLimit <= 0) {
        if (isBuy) {
            player.sendMessage(`§c[ショップエラー] お金が足りないため、${item.name} を1個も購入できません。(単価: ${activePrice} ¥ / 所持金: ${currentMoney} ¥)`);
        } else {
            player.sendMessage(`§c[ショップエラー] 売却できる ${item.name} を持っていません！`);
        }
        player.runCommand("playsound note.bass @s");
        return;
    }

    const form = new ModalFormData();
    form.title(`${item.name}${isBuy ? "購入" : "売却"}：個数選択`);

    form.textField(
        `現在の所持金: ${currentMoney} ¥\n${item.name}の所持数: ${itemInventoryCount} 個\n単価: 1個あたり ${activePrice} ¥\n\n下のスライダーで個数を指定してください。`,
        ""
    );

    form.slider("取引する個数", 1, maxLimit);

    form.show(player).then((response) => {
        if (response.canceled || !response.formValues) return;

        const countVal = Number(response.formValues[1] ?? 1);
        const selectedAmount = Math.max(1, Math.floor(countVal));
        const totalPrice = calculateBulkPrice(item, selectedAmount, type);

        if (isBuy) {
            if (currentMoney < totalPrice) {
                player.sendMessage(`§cお金が足りません！売買による高騰を含め、 ${selectedAmount} 個買うには ${totalPrice} ¥ 必要です。(所持金: ${currentMoney} ¥)`);
                return;
            }
            addMoney(player, -totalPrice);
            player.runCommand(`give @s ${item.id} ${selectedAmount}`);

            finalizeTradePrice(item, selectedAmount, "BUY");

            player.sendMessage(`§a${item.name}を ${selectedAmount} 個を合計 ${totalPrice} ¥ で購入しました！`);
            player.sendMessage(`§7[経済変動] 現在の単価は §e${item.currentPrice} ¥ §7に高騰しました。`);
            player.runCommand("playsound random.levelup @s ~ ~ ~ 1 1.5");
        } else {
            const req = [{ id: item.id, amount: selectedAmount }];
            if (checkAndConsumeItems(player, req)) {
                addMoney(player, totalPrice);

                finalizeTradePrice(item, selectedAmount, "SELL");

                player.sendMessage(`§e${item.name}を ${selectedAmount} 個売却し、合計 ${totalPrice} ¥ を獲得しました！`);
                player.sendMessage(`§7[経済変動] 大量売却により、現在の単価は §e${item.currentPrice} ¥ §7に暴落しました。`);
                player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.4");
            } else {
                player.sendMessage(`§c売却するための「${item.name}」が ${selectedAmount} 個足りません！(現在: ${itemInventoryCount}個)`);
            }
        }
    });
}

system.afterEvents.scriptEventReceive.subscribe((event) => {
    const { id, message, sourceEntity } = event;

    if (id === "shop:economy" && message === "reset") {
        resetAllEconomy();
        world.sendMessage("§e[経済ニュース] 国際市場が安定し、すべての商品価格が基準値に戻りました。");
        return;
    }

    if (id === "shop:economy" && message.startsWith("set ")) {
        const args = message.split(" ");
        if (args.length < 3) {
            if (sourceEntity && sourceEntity instanceof Player) {
                sourceEntity.sendMessage("§c[エラー] 引数が足りません。書式: /scriptevent shop:economy set <アイテムID> <数値>");
            }
            return;
        }

        const itemId = args[1];
        const volume = parseInt(args[2], 10);

        if (isNaN(volume)) {
            if (sourceEntity && sourceEntity instanceof Player) {
                sourceEntity.sendMessage("§c[エラー] 数値の指定が不正です。");
            }
            return;
        }

        const updatedItem = setEconomyVolume(itemId, volume);

        if (updatedItem) {
            world.sendMessage(`§s[経済ニュース] §f[${updatedItem.name}§f]の取引量が調整され、現在価格が §e[${updatedItem.currentPrice}] ¥ §fになりました。`);
        } else {
            if (sourceEntity && sourceEntity instanceof Player) {
                sourceEntity.sendMessage(`§c[エラー] アイテムID 「${itemId}」 がショップ設定に見つかりません。`);
            }
        }
        return;
    }

    if (id === "shop:init_economy") {
        for (const item of SHOP_ITEMS) {
            const savedVolume = world.getDynamicProperty(`shop_v_${item.id}`);
            item.tradedVolume = typeof savedVolume === "number" ? savedVolume : 0;
            item.currentPrice = simulateSinglePrice(item, item.tradedVolume);
        }
        if (sourceEntity && sourceEntity instanceof Player) {
            sourceEntity.sendMessage("§g[システム] 前回の価格セーブデータを裏で自動読み込みしました。");
        }
        return;
    }
});

export function updateItemPriceDirect(item: ShopItemConfig, volume: number): void {
    item.tradedVolume = volume;
    const factor = 500;
    const maxMul = 5.0;
    const minMul = 0.1;

    const multiplier = Math.exp(item.tradedVolume / factor);
    const finalMultiplier = Math.max(minMul, Math.min(maxMul, multiplier));

    item.currentPrice = Math.round(item.basePrice * finalMultiplier * 100) / 100;
}
