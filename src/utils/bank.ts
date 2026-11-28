import { world, system, Player, Container } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
// @ts-ignore ChestFormData
import { ChestFormData } from "../extensions/forms.js";
import { getMoney, addMoney, checkAndConsumeItems, show_smartphone_menu } from "./core.js";

// ==========================================
//  オフライン受取用保管庫
// ==========================================
export function getPlayerStorage(playerName: string): Record<string, number> {
    const rawData = world.getDynamicProperty ? world.getDynamicProperty("quest:storage_data") : undefined;
    if (typeof rawData !== "string") return {};
    try {
        const allStorage = JSON.parse(rawData);
        return allStorage[playerName] || {};
    } catch {
        return {};
    }
}

export function savePlayerStorage(playerName: string, storageData: Record<string, number>): void {
    let rawData = world.getDynamicProperty ? world.getDynamicProperty("quest:storage_data") : undefined;
    let allStorage: Record<string, any> = {};
    if (typeof rawData === "string") {
        try { allStorage = JSON.parse(rawData); } catch {}
    }
    allStorage[playerName] = storageData;
    if (world.setDynamicProperty) {
        world.setDynamicProperty("quest:storage_data", JSON.stringify(allStorage));
    }
}

export function addItemToStorage(playerName: string, itemId: string, amount: number): void {
    const storage = getPlayerStorage(playerName);
    storage[itemId] = (storage[itemId] || 0) + amount;
    savePlayerStorage(playerName, storage);
}

// ==========================================
//  現金データ定義（IDと価値の紐付け）
// ==========================================
export interface CashConfigItem {
    id: string;
    value: number;
    text: string;
}

export const CASH_CONFIG: CashConfigItem[] = [
    { id: "haruneko:100kyen", value: 100000, text: "10万¥札" },
    { id: "haruneko:10kyen", value: 10000, text: "1万¥札" },
    { id: "haruneko:1000yen", value: 1000, text: "1000¥札" },
    { id: "haruneko:100yen", value: 100, text: "100¥硬貨" },
    { id: "haruneko:10yen", value: 10, text: "10¥硬貨" }
];

export function depositSpecificCash(player: Player, cashId: string, count: number, valueEach: number): boolean {
    const req = [{ id: cashId, amount: count }];
    const success = checkAndConsumeItems(player, req);
    if (!success) return false;

    const totalAmount = count * valueEach;
    addMoney(player, totalAmount);
    return true;
}

export function withdrawSmartCash(player: Player, totalWithdrawAmount: number): boolean {
    const currentMoney = getMoney(player);
    if (currentMoney < totalWithdrawAmount) return false;

    addMoney(player, -totalWithdrawAmount);

    let remainingAmount = totalWithdrawAmount;
    for (const cash of CASH_CONFIG) {
        if (remainingAmount >= cash.value) {
            const count = Math.floor(remainingAmount / cash.value);
            remainingAmount -= count * cash.value;
            player.runCommand(`give @s ${cash.id} ${count}`);
        }
    }
    return true;
}

export function openAtmMainMenu(player: Player): void {
    const form = new ActionFormData();
    form.title("§l§9中央銀行・ATM");

    const currentBalance = getMoney(player);
    let totalWalletAmount = 0;
    let bodyText = `§7【電子マネー口座】\n§e残高: §6${currentBalance} ¥\n\n§7【手持ちの現金内訳】\n`;

    const invComponent = player.getComponent("minecraft:inventory") as any;
    const container = invComponent?.container as Container | undefined;
    const myCashCounts: Record<string, number> = {};

    if (container) {
        for (const cash of CASH_CONFIG) {
            let count = 0;
            for (let i = 0; i < container.size; i++) {
                const item = container.getItem(i);
                if (item && item.typeId === cash.id) {
                    count += item.amount;
                }
            }
            myCashCounts[cash.id] = count;
            totalWalletAmount += count * cash.value;

            if (count > 0) {
                bodyText += `・${cash.text} × §a${count}枚§f\n`;
            } else {
                bodyText += `・§7${cash.text} × 0枚§f\n`;
            }
        }
    }

    bodyText += `\n§7【手持ちの現金合計】: §a${totalWalletAmount} ¥`;
    form.body(bodyText);

    form.button("§a選択して一括入金する\n§8複数のお金を選んでまとめて入金します");
    form.button("§2手持ちの現金をすべて入金する\n§8すべての現金を一瞬で口座にチャージします");
    form.button("§c出金する (口座 → お札/硬貨)\n§8口座から指定した金額を引き出します");
    form.button("§8戻る");

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;

        if (response.selection === 0) {
            openDepositSelectorForm(player, myCashCounts);
        } else if (response.selection === 1) {
            executeAllDeposit(player, myCashCounts, totalWalletAmount);
        } else if (response.selection === 2) {
            openWithdrawAmountForm(player, currentBalance);
        }
    });
}

export function openDepositSelectorForm(player: Player, myCashCounts: Record<string, number>): void {
    const form = new ModalFormData();
    form.title("入金する現金の選択");

    for (const cash of CASH_CONFIG) {
        const count = myCashCounts[cash.id] || 0;
        form.slider(`${cash.text} (所持: ${count}枚)`, 0, Math.max(1, count));
    }

    form.show(player).then((res) => {
        if (res.canceled || !res.formValues) return;

        let totalDeposit = 0;
        const depositPlan: { cash: CashConfigItem; amount: number }[] = [];

        CASH_CONFIG.forEach((cash, index) => {
            const amount = Math.floor(Number(res.formValues?.[index] ?? 0));
            if (amount > 0) {
                depositPlan.push({ cash, amount });
                totalDeposit += amount * cash.value;
            }
        });

        if (totalDeposit === 0) {
            player.sendMessage("§c入金する現金が選択されていません。");
            return;
        }

        for (const plan of depositPlan) {
            depositSpecificCash(player, plan.cash.id, plan.amount, plan.cash.value);
        }

        player.sendMessage(`§a[ATM] 合計 ${totalDeposit} ¥ を口座に入金しました！`);
        player.playSound("random.levelup");
    });
}

export function executeAllDeposit(player: Player, myCashCounts: Record<string, number>, totalWalletAmount: number): void {
    if (totalWalletAmount <= 0) {
        player.sendMessage("§c手持ちに入金できる現金がありません。");
        return;
    }

    for (const cash of CASH_CONFIG) {
        const count = myCashCounts[cash.id] || 0;
        if (count > 0) {
            depositSpecificCash(player, cash.id, count, cash.value);
        }
    }

    player.sendMessage(`§a[ATM] 手持ちの現金全額（${totalWalletAmount} ¥）を入金しました！`);
    player.playSound("random.levelup");
}

export function openWithdrawAmountForm(player: Player, currentBalance: number): void {
    const form = new ModalFormData();
    form.title("口座から引き出し");
    form.textField(`引き出す金額を入力 (口座残高: ${currentBalance} ¥)`, "例: 50000");

    form.show(player).then((res) => {
        if (res.canceled || !res.formValues) return;
        const amount = parseInt(String(res.formValues[0] ?? ""), 10);

        if (isNaN(amount) || amount <= 0 || amount > currentBalance) {
            player.sendMessage("§c不正な金額か、口座残高を超えています。");
            return;
        }

        if (withdrawSmartCash(player, amount)) {
            player.sendMessage(`§a[ATM] 口座から ${amount} ¥ を引き出しました。`);
            player.playSound("random.orb");
        }
    });
}

// ==========================================
//  アイテム無限金庫
// ==========================================
export interface BankItemConfig {
    id: string;
    name: string;
    texture: string;
}

export const BANK_ITEMS: BankItemConfig[] = [
    { id: "minecraft:diamond", name: "§bダイヤモンド", texture: "minecraft:diamond" },
    { id: "minecraft:emerald", name: "§aエメラルド", texture: "minecraft:emerald" },
    { id: "minecraft:iron_ingot", name: "鉄インゴット", texture: "minecraft:iron_ingot" },
    { id: "minecraft:coal", name: "§8石炭", texture: "minecraft:coal" },
    { id: "minecraft:gold_ingot", name: "§e金インゴット", texture: "minecraft:gold_ingot" },
    { id: "minecraft:redstone_block", name: "§cレッドストーンブロック", texture: "minecraft:redstone" },
    { id: "minecraft:netherite_ingot", name: "§5ネザライトインゴット", texture: "textures/items/netherite_ingot" },
    { id: "minecraft:cobblestone", name: "丸石", texture: "minecraft:cobblestone" },
    { id: "minecraft:cobbled_deepslate", name: "§8深層岩の丸石", texture: "minecraft:cobbled_deepslate" },
    { id: "minecraft:dirt", name: "§6土ブロック", texture: "minecraft:dirt" },
    { id: "minecraft:sand", name: "§e砂ブロック", texture: "minecraft:sand" },
    { id: "minecraft:smooth_stone", name: "§f滑らかな石", texture: "minecraft:smooth_stone" },
    { id: "minecraft:quartz", name: "§dクォーツ", texture: "minecraft:quartz" },
    { id: "minecraft:oak_log", name: "§6オークの原木", texture: "minecraft:oak_log" },
    { id: "minecraft:spruce_log", name: "§2マツの原木", texture: "minecraft:spruce_log" },
    { id: "minecraft:dark_oak_log", name: "§5ダークオークの原木", texture: "minecraft:dark_oak_log" },
    { id: "minecraft:slime_ball", name: "§aスライムボール", texture: "minecraft:slime_ball" },
    { id: "minecraft:leather", name: "§6革", texture: "minecraft:leather" },
    { id: "minecraft:glowstone", name: "§eグロウストーン", texture: "minecraft:glowstone" },
    { id: "minecraft:obsidian", name: "§5黒曜石", texture: "minecraft:obsidian" },
    { id: "minecraft:cooked_beef", name: "§6ステーキ", texture: "minecraft:cooked_beef" },
    { id: "haruneko:play_coin", name: "§bプレイコイン", texture: "textures/items/play_coin" },
];

export function getBankStorage(player: Player): Record<string, number> {
    if (!player || typeof player.getDynamicProperty !== "function") return {};
    const json = player.getDynamicProperty("item_bank_data");
    if (typeof json === "string") {
        try { return JSON.parse(json); } catch { return {}; }
    }
    return {};
}

export function saveBankStorage(player: Player, data: Record<string, number>): void {
    if (!player || typeof player.setDynamicProperty !== "function") return;
    try {
        player.setDynamicProperty("item_bank_data", JSON.stringify(data));
    } catch {}
}

export function openItemBankMenu(player: Player): void {
    system.run(() => {
        const form = new ActionFormData();
        form.title("§l§9中央銀行：アイテム無限金庫");

        const storage = getBankStorage(player);
        let bodyText = "§7【あなたの預託アイテム一覧】\n";

        for (const item of BANK_ITEMS) {
            const storedCount = storage[item.id] || 0;
            bodyText += `・${item.name}: §e${storedCount} 個\n`;
        }
        form.body(bodyText);

        form.button("§aアイテムを預ける\n§8インベントリから金庫へ保管します");
        form.button("§cアイテムを引き出す\n§8金庫から手持ちへ戻します");
        form.button("§8戻る");

        form.show(player).then((response) => {
            if (response.canceled || response.selection === undefined) return;
            if (response.selection === 0) openBankDepositMenu(player);
            if (response.selection === 1) openBankWithdrawMenu(player);
            if (response.selection === 2) show_smartphone_menu(player);
        });
    });
}

export function openBankDepositMenu(player: Player): void {
    system.run(() => {
        const form = new ChestFormData("large").title("§l§a金庫：預け入れ");
        const slotMap: Record<number, any> = {};
        const storage = getBankStorage(player);

        form.button(4, "§a§lアイテム預け入れ窓口", ["§7インベントリから金庫へ保管します", "§f預けたいアイテムをクリックしてください", "", "§8(クリックで画面を更新)"], "minecraft:gold_nugget");
        slotMap[4] = "reload";

        for (let i = 0; i < 9; i++) {
            if (i === 4) continue;
            form.button(i, " ", [], "minecraft:gray_stained_glass_pane");
            slotMap[i] = "reload";
        }

        let lastItemSlot = 8;
        BANK_ITEMS.forEach((item, index) => {
            const slot = index + 9;
            if (slot >= 53) return;

            const invComponent = player.getComponent("minecraft:inventory") as any;
            const container = invComponent?.container as Container | undefined;
            let invCount = 0;
            if (container) {
                for (let i = 0; i < container.size; i++) {
                    const it = container.getItem(i);
                    if (it && it.typeId === item.id) invCount += it.amount;
                }
            }

            const storedCount = storage[item.id] || 0;
            const hasItems = invCount > 0;

            form.button(
                slot,
                hasItems ? item.name : `§8${item.name.replace(/§[0-9a-fk-or]/g, "")}`,
                [
                    `§f手持ちの数: ${hasItems ? `§a${invCount.toLocaleString()}` : "§c0"} 個`,
                    `§7現在の保管数: §e${storedCount.toLocaleString()} 個`,
                    "",
                    hasItems ? "§a▶ クリックして預ける" : "§c[手持ちがありません]"
                ],
                item.texture
            );

            slotMap[slot] = item;
            lastItemSlot = slot;
        });

        for (let slot = lastItemSlot + 1; slot < 53; slot++) {
            form.button(slot, " ", [], "minecraft:gray_stained_glass_pane");
            slotMap[slot] = "reload";
        }

        form.button(53, "§c§l銀行メニューに戻る", ["§7メインメニューに戻ります"], "minecraft:barrier");
        slotMap[53] = "back";

        form.show(player).then((response: any) => {
            if (response.canceled || response.selection === undefined) return;
            const selected = slotMap[response.selection];

            if (selected === "reload") {
                openBankDepositMenu(player);
                return;
            }
            if (selected === "back") {
                openItemBankMenu(player);
                return;
            }
            if (!selected) return;

            const selectedItem = selected as BankItemConfig;
            const invComponent = player.getComponent("minecraft:inventory") as any;
            const container = invComponent?.container as Container | undefined;
            let invCount = 0;
            if (container) {
                for (let i = 0; i < container.size; i++) {
                    const it = container.getItem(i);
                    if (it && it.typeId === selectedItem.id) invCount += it.amount;
                }
            }
            const currentStorage = getBankStorage(player);
            const storedCount = currentStorage[selectedItem.id] || 0;

            if (invCount <= 0) {
                player.sendMessage(`§c[金庫エラー] 預けるための ${selectedItem.name} を持っていません！`);
                return;
            }

            system.run(() => {
                const countForm = new ModalFormData();
                countForm.title(`${selectedItem.name} を預ける`);
                countForm.slider(`現在の保管数: ${storedCount}個\n手持ちの数: ${invCount}個`, 1, invCount);

                countForm.show(player).then((res) => {
                    if (res.canceled || !res.formValues) {
                        openBankDepositMenu(player);
                        return;
                    }
                    const amount = Math.floor(Number(res.formValues[0] ?? 1));
                    const req = [{ id: selectedItem.id, amount }];

                    if (checkAndConsumeItems(player, req)) {
                        currentStorage[selectedItem.id] = storedCount + amount;
                        saveBankStorage(player, currentStorage);
                        player.sendMessage(`§a[預入完了] ${selectedItem.name} を ${amount} 個預けました！`);
                        player.playSound("random.orb");
                    }
                    openBankDepositMenu(player);
                });
            });
        });
    });
}

export function openBankWithdrawMenu(player: Player): void {
    system.run(() => {
        const form = new ChestFormData("large").title("§l§c金庫：引き出し");
        const slotMap: Record<number, any> = {};
        const storage = getBankStorage(player);

        form.button(4, "§c§lアイテム引き出し窓口", ["§7金庫からインベントリへ引き出します", "§f引き出したいアイテムをクリックしてください", "", "§8(クリックで画面を更新)"], "minecraft:gold_nugget");
        slotMap[4] = "reload";

        for (let i = 0; i < 9; i++) {
            if (i === 4) continue;
            form.button(i, " ", [], "minecraft:gray_stained_glass_pane");
            slotMap[i] = "reload";
        }

        let lastItemSlot = 8;
        BANK_ITEMS.forEach((item, index) => {
            const slot = index + 9;
            if (slot >= 53) return;

            const storedCount = storage[item.id] || 0;
            const hasStored = storedCount > 0;

            form.button(
                slot,
                hasStored ? item.name : `§8${item.name.replace(/§[0-9a-fk-or]/g, "")}`,
                [
                    `§f金庫内の保管数: ${hasStored ? `§e${storedCount.toLocaleString()}` : "§c0"} 個`,
                    "",
                    hasStored ? "§a▶ クリックして引き出す" : "§c[金庫に在庫がありません]"
                ],
                item.texture
            );

            slotMap[slot] = item;
            lastItemSlot = slot;
        });

        for (let slot = lastItemSlot + 1; slot < 53; slot++) {
            form.button(slot, " ", [], "minecraft:gray_stained_glass_pane");
            slotMap[slot] = "reload";
        }

        form.button(53, "§c§l銀行メニューに戻る", ["§7メインメニューに戻ります"], "minecraft:barrier");
        slotMap[53] = "back";

        form.show(player).then((response: any) => {
            if (response.canceled || response.selection === undefined) return;
            const selected = slotMap[response.selection];

            if (selected === "reload") {
                openBankWithdrawMenu(player);
                return;
            }
            if (selected === "back") {
                openItemBankMenu(player);
                return;
            }
            if (!selected) return;

            const selectedItem = selected as BankItemConfig;
            const currentStorage = getBankStorage(player);
            const storedCount = currentStorage[selectedItem.id] || 0;

            if (storedCount <= 0) {
                player.sendMessage(`§c[金庫エラー] 金庫の中に ${selectedItem.name} がありません。`);
                return;
            }

            const maxWithdrawable = Math.min(2304, storedCount);

            system.run(() => {
                const countForm = new ModalFormData();
                countForm.title(`${selectedItem.name} を引き出す`);
                countForm.slider(`金庫内の保管数: ${storedCount}個 (最大2304個)`, 1, maxWithdrawable);

                countForm.show(player).then((res) => {
                    if (res.canceled || !res.formValues) {
                        openBankWithdrawMenu(player);
                        return;
                    }

                    const amount = Math.floor(Number(res.formValues[0] ?? 1));
                    currentStorage[selectedItem.id] = storedCount - amount;
                    saveBankStorage(player, currentStorage);

                    player.runCommand(`give @s ${selectedItem.id} ${amount}`);
                    player.sendMessage(`§e[引出完了] 金庫から ${selectedItem.name} を ${amount} 個引き出しました。`);
                    player.playSound("random.pop");

                    openBankWithdrawMenu(player);
                });
            });
        });
    });
}
