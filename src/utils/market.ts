import { world, Player } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { getMoney, addMoney } from "./core.js";
import { consumeQuestItem, giveQuestReward } from "./quest.js";

export interface MarketItemData {
    id: string;
    seller: string;
    itemTypeId: string;
    amount: number;
    displayName: string;
    price: number;
}

export function getMarketItems(): Record<string, MarketItemData> {
    const json = world.getDynamicProperty("market_items");
    if (typeof json === "string") {
        try {
            return JSON.parse(json);
        } catch {
            return {};
        }
    }
    return {};
}

export function getMarketItemCount(playerName: string): number {
    const items = getMarketItems();
    let count = 0;
    for (const key in items) {
        if (items[key]?.seller === playerName) count++;
    }
    return count;
}

export function addMarketItem(sellerName: string, itemTypeId: string, amount: number, displayName: string, price: number): string {
    const items = getMarketItems();
    const id = `m_item_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    items[id] = {
        id,
        seller: sellerName,
        itemTypeId,
        amount,
        displayName,
        price
    };

    world.setDynamicProperty("market_items", JSON.stringify(items));
    return id;
}

export function removeMarketItem(itemId: string): boolean {
    const items = getMarketItems();
    if (items[itemId]) {
        delete items[itemId];
        world.setDynamicProperty("market_items", JSON.stringify(items));
        return true;
    }
    return false;
}

export function getLocalizedItemName(itemTypeId: string): string {
    let rawId = itemTypeId.toLowerCase().trim();
    if (rawId.includes(":")) {
        rawId = rawId.split(":")[1];
    }

    const jpDictionary: Record<string, string> = {
        "dirt": "土", "stone": "石", "cobblestone": "丸石", "smooth_stone": "滑らかな石",
        "sand": "砂", "gravel": "砂利", "obsidian": "黒曜石", "bedrock": "岩盤",
        "oak_log": "オークの原木", "birch_log": "白樺の原木", "spruce_log": "松の原木", "jungle_log": "ジャングルの原木",
        "iron_ingot": "鉄インゴット", "gold_ingot": "金インゴット", "diamond": "ダイヤモンド", "emerald": "エメラルド",
        "netherite_ingot": "ネザライトインゴット", "lapis_lazuli": "ラピスラズリ", "coal": "石炭", "charcoal": "木炭",
        "raw_iron": "鉄の原石", "raw_gold": "金の原石", "raw_copper": "銅の原石",
        "wheat": "小麦", "bread": "パン", "apple": "リンゴ", "carrot": "ニンジン", "potato": "ジャガイモ",
        "porkchop": "生の豚肉", "cooked_porkchop": "焼き豚", "beef": "生の牛肉", "cooked_beef": "ステーキ",
        "chicken": "生の鶏肉", "cooked_chicken": "焼き鳥", "rotten_flesh": "腐った肉", "bone": "骨",
        "leather": "革", "string": "糸", "feather": "羽根", "gunpowder": "火薬", "arrow": "矢",
        "torch": "松明", "paper": "紙", "book": "本", "sugar": "砂糖", "clay_ball": "粘土玉", "brick": "レンガ"
    };

    if (jpDictionary[rawId]) return jpDictionary[rawId];
    return rawId.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export function openMarketMainMenu(player: Player): void {
    const form = new ActionFormData();
    form.title("§l§bネット通販「マイカラン」");

    const myItemCount = getMarketItemCount(player.name);
    const myMoney = getMoney(player);

    form.body(`§7いつでもどこでも売り買いできるグローバルマーケットです。\n§7[あなたの出品数: ${myItemCount} / 10個]  [所持金: §6${myMoney}円§7]\n\n購入した商品はその場でインベントリに届きます。`);

    const displayKeys: { id: string; type: string }[] = [];

    form.button("§e 手持ちのアイテムを出品する\n§8売りたいアイテムをシステムに預けます");
    displayKeys.push({ id: "CREATE_SALE", type: "action" });

    const items = getMarketItems();
    const itemKeys = Object.keys(items);

    if (itemKeys.length === 0) {
        form.button("§e§l現在出品されている商品はありません\n§f最初の出品者になってみましょう！");
        displayKeys.push({ id: "EMPTY", type: "border" });
    } else {
        for (const key of itemKeys) {
            const marketItem = items[key];
            if (!marketItem) continue;
            const prefix = (marketItem.seller === player.name) ? "§d【あなた】" : "§b";
            form.button(`${prefix}${marketItem.displayName} × ${marketItem.amount}個\n§e価格: §6${marketItem.price}円 §e 出品者: ${marketItem.seller}`);
            displayKeys.push({ id: key, type: "shop_item" });
        }
    }

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;
        const selected = displayKeys[response.selection];
        if (!selected) return;

        if (selected.type === "border") {
            openMarketMainMenu(player);
            return;
        }

        if (selected.id === "CREATE_SALE") {
            openCreateSaleForm(player);
            return;
        }

        const marketItem = items[selected.id];
        if (!marketItem) return;
        openMarketDetailMenu(player, selected.id, marketItem);
    });
}

export function openMarketDetailMenu(player: Player, itemId: string, marketItem: MarketItemData): void {
    const form = new ActionFormData();
    form.title(`§l${marketItem.displayName}`);

    let bodyText = `【商品名】\n・${marketItem.displayName} × ${marketItem.amount}個\n\n` +
                   `【購入価格】\n・§6${marketItem.price} ¥§f\n\n` +
                   `【出品者】\n・${marketItem.seller}`;
    form.body(bodyText);

    if (marketItem.seller === player.name) {
        form.button("§cこの出品を取り下げる\n§8アイテムが手元に返却されます");
        form.button("§8戻る");
    } else {
        form.button("§aこの商品を購入する\n§8口座残高から支払って引き取ります");
        form.button("§8戻る");
    }

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;
        const selection = response.selection;

        if (selection === 1) {
            openMarketMainMenu(player);
            return;
        }

        if (marketItem.seller === player.name) {
            if (selection === 0) {
                giveQuestReward(player, marketItem.itemTypeId, marketItem.amount);
                removeMarketItem(itemId);
                player.sendMessage(`§e[通販] 出品を取り下げ、商品がインベントリに返却されました。`);
                player.playSound("random.click");
            }
        } else {
            if (selection === 0) {
                const currentMoney = getMoney(player);
                if (currentMoney < marketItem.price) {
                    player.sendMessage(`§c[購入失敗] お金が足りません！ (必要: ${marketItem.price}¥ / 所持: ${currentMoney}¥)`);
                    player.playSound("note.bass");
                    return;
                }

                addMoney(player, -marketItem.price);
                giveQuestReward(player, marketItem.itemTypeId, marketItem.amount);

                const allPlayers = world.getAllPlayers();
                const sellerPlayer = allPlayers.find(p => p.name === marketItem.seller);

                if (sellerPlayer) {
                    addMoney(sellerPlayer, marketItem.price);
                    sellerPlayer.sendMessage(`§e[マイカラン通販] あなたの出品した「${marketItem.displayName}」が、${player.name}さんによって購入されました！`);
                    sellerPlayer.sendMessage(`§a 売上金として §6${marketItem.price}円§a が口座に直接振り込まれました。`);
                    sellerPlayer.playSound("random.levelup");
                } else {
                    const sellerSavedMoney = Number(world.getDynamicProperty(`uncollected_sales_${marketItem.seller}`) ?? 0);
                    world.setDynamicProperty(`uncollected_sales_${marketItem.seller}`, sellerSavedMoney + marketItem.price);
                }

                removeMarketItem(itemId);
                player.runCommand(`title @s title §b購入完了！`);
                player.sendMessage(`§a[通販] ${marketItem.displayName} を §6${marketItem.price}¥§a で購入しました！`);
                player.playSound("random.levelup");
            }
        }
    });
}

export function openCreateSaleForm(player: Player): void {
    const myItemCount = getMarketItemCount(player.name);
    if (myItemCount >= 10) {
        player.sendMessage("§c[出品エラー] あなたはすでに最大数の10個の商品を出品しています。これ以上登録できません。");
        player.playSound("note.bass");
        return;
    }

    const equippable = player.getComponent("minecraft:equippable") as any;
    const handItem = equippable?.getEquipment("Mainhand");

    if (!handItem || handItem.typeId === "minecraft:air") {
        player.sendMessage("§c[出品エラー] 売りたいアイテムを右手に持った状態でメニューを開いてください。");
        player.playSound("note.bass");
        return;
    }

    const itemTypeId = handItem.typeId;
    const maxAmount = handItem.amount;
    const displayName = getLocalizedItemName(itemTypeId);

    const form = new ModalFormData();
    form.title("§l§eマイカラン・商品の出品");
    form.textField(`売る個数 (手持ち最大: ${maxAmount}個)`, "1");
    form.textField("販売価格 (¥)", "100");

    form.show(player).then((response) => {
        if (response.canceled || !response.formValues) return;

        const amountVal = String(response.formValues[0] ?? "1");
        const priceStr = String(response.formValues[1] ?? "100");

        const amount = parseInt(amountVal, 10) || 1;
        const price = parseInt(priceStr, 10) || 100;

        if (isNaN(price) || price <= 0 || amount <= 0 || amount > maxAmount) {
            player.sendMessage("§c[出品エラー] 個数または価格の入力が不正です。");
            player.playSound("note.bass");
            return;
        }

        const depositSuccess = consumeQuestItem(player, itemTypeId, amount);
        if (!depositSuccess) {
            player.sendMessage(`§c[出品失敗] 出品しようとしたアイテムが不足しています。`);
            player.playSound("note.bass");
            return;
        }

        addMarketItem(player.name, itemTypeId, amount, displayName, price);
        player.sendMessage(`§a[出品完了] 右手の「${displayName}」を ${amount}個 で出品しました！希望価格: §6${price}円`);
        player.playSound("random.levelup");
    });
}

export function openSaleConfirmForm(player: Player, amount: number, price: number): void {
    if (amount <= 0 || price <= 0) {
        player.sendMessage("§c[出品エラー] 正しい数値を指定してください。");
        return;
    }

    const myItemCount = getMarketItemCount(player.name);
    if (myItemCount >= 10) {
        player.sendMessage("§c[出品エラー] すでに出品上限（10個）に達しています。");
        return;
    }

    const equippable = player.getComponent("minecraft:equippable") as any;
    const handItem = equippable?.getEquipment("Mainhand");

    if (!handItem || handItem.typeId === "minecraft:air") {
        player.sendMessage("§c[出品エラー] 売りたいアイテムを右手に持ってください。");
        return;
    }

    if (amount > handItem.amount) {
        player.sendMessage(`§c[出品エラー] 手持ちの個数を超えています。`);
        return;
    }

    const itemTypeId = handItem.typeId;
    const displayName = getLocalizedItemName(itemTypeId);

    const form = new ActionFormData();
    form.title("出品確認");
    form.body(`以下の内容で出品しますか？\n\nアイテム: ${displayName}\n個数: ${amount}\n価格: ${price} ¥`);
    form.button("出品を確定する");
    form.button("キャンセル");

    form.show(player).then((res) => {
        if (res.canceled || res.selection !== 0) return;
        executeHandItemSale(player, itemTypeId, amount, displayName, price);
    });
}

export function executeHandItemSale(player: Player, itemTypeId: string, amount: number, displayName: string, price: number): void {
    const equippable = player.getComponent("minecraft:equippable") as any;
    const handItem = equippable?.getEquipment("Mainhand");

    if (!handItem || handItem.typeId !== itemTypeId || handItem.amount < amount) {
        player.sendMessage(`§c[出品失敗] 手持ちのアイテムが不足しています。`);
        return;
    }

    const depositSuccess = consumeQuestItem(player, itemTypeId, amount);
    if (!depositSuccess) {
        player.sendMessage(`§c[出品失敗] アイテムの消費に失敗しました。`);
        return;
    }

    addMarketItem(player.name, itemTypeId, amount, displayName, price);
    player.sendMessage(`§a[出品完了] 「${displayName}」×${amount} を出品しました！価格: ${price} ¥`);
    player.playSound("random.levelup");
}
