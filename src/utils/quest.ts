import { world, system, Player, ItemStack, Container } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
// @ts-ignore QUEST_POOL は main.js から供給
import { QUEST_POOL } from "../main.js";
import { PlayerQuest } from "../types.js";
import { getPlayerStorage } from "./bank.js";

// ==========================================
//  掲示板・プレイヤー出品おつかいロジック
// ==========================================
export function getBoardQuests(): string[] {
    const json = world.getDynamicProperty("board_quests");
    if (typeof json === "string") {
        try {
            return JSON.parse(json) as string[];
        } catch {
            return [];
        }
    }
    return [];
}

export function refreshAllBoardQuests(): void {
    const pool: Record<string, any> = (typeof QUEST_POOL === "object" && QUEST_POOL) ? QUEST_POOL as Record<string, any> : {};
    const poolKeys = Object.keys(pool);
    const selected: string[] = [];
    while (selected.length < 3 && poolKeys.length > 0) {
        const randomIndex = Math.floor(Math.random() * poolKeys.length);
        selected.push(poolKeys.splice(randomIndex, 1)[0]);
    }
    world.setDynamicProperty("board_quests", JSON.stringify(selected));
    world.setDynamicProperty("next_board_update", Date.now() + (10 * 60 * 1000));
}

export function updateBoardIfNeeded(): boolean {
    const now = Date.now();
    const nextUpdate = Number(world.getDynamicProperty("next_board_update") ?? 0);

    if (now >= nextUpdate) {
        refreshAllBoardQuests();
        return true;
    }
    return false;
}

export function getNextUpdateTime(): string {
    const nextUpdate = Number(world.getDynamicProperty("next_board_update") ?? 0);
    const remaining = Math.max(0, Math.floor((nextUpdate - Date.now()) / 1000));
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    return `${mins}分 ${secs}秒`;
}

system.runInterval(() => {
    updateBoardIfNeeded();
}, 400);

export function replaceAcceptedQuest(acceptedQuestId: string): void {
    let boardQuests = getBoardQuests();
    if (!boardQuests.includes(acceptedQuestId)) return;

    boardQuests = boardQuests.filter(id => id !== acceptedQuestId);
    const pool: Record<string, any> = (typeof QUEST_POOL === "object" && QUEST_POOL) ? QUEST_POOL as Record<string, any> : {};
    const availablePool = Object.keys(pool).filter(id => !boardQuests.includes(id));

    if (availablePool.length > 0) {
        const randomIndex = Math.floor(Math.random() * availablePool.length);
        boardQuests.push(availablePool[randomIndex]);
    }

    world.setDynamicProperty("board_quests", JSON.stringify(boardQuests));
}

export function giveQuestReward(player: Player, rewardId: string, amount: number): void {
    const invComponent = player.getComponent("minecraft:inventory") as any;
    const container = invComponent?.container as Container | undefined;
    if (!container) return;

    const rewardItem = new ItemStack(rewardId, amount);
    container.addItem(rewardItem);
}

export function getPlayerQuests(): Record<string, PlayerQuest & { title?: string; description?: string }> {
    const json = world.getDynamicProperty("player_quests");
    if (typeof json === "string") {
        try {
            return JSON.parse(json);
        } catch {
            return {};
        }
    }
    return {};
}

export function getPlayerQuestCount(playerName: string): number {
    const quests = getPlayerQuests();
    let count = 0;
    for (const key in quests) {
        if (quests[key]?.creator === playerName) count++;
    }
    return count;
}

export function addPlayerQuest(
    creatorName: string,
    targetId: string,
    targetAmount: number,
    targetText: string,
    rewardId: string,
    rewardAmount: number,
    rewardText: string
): string {
    const quests = getPlayerQuests();
    const id = `p_quest_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    quests[id] = {
        id,
        creator: creatorName,
        title: `${creatorName}の依頼`,
        description: `${creatorName}からの個人的なおつかい要求だ。`,
        targetId,
        targetAmount,
        targetText,
        rewardId,
        rewardAmount,
        rewardText
    };

    world.setDynamicProperty("player_quests", JSON.stringify(quests));
    return id;
}

export function removePlayerQuest(questId: string): boolean {
    const quests = getPlayerQuests();
    if (quests[questId]) {
        delete quests[questId];
        world.setDynamicProperty("player_quests", JSON.stringify(quests));
        return true;
    }
    return false;
}

export function consumeQuestItem(player: Player, itemId: string, amount: number): boolean {
    const invComponent = player.getComponent("minecraft:inventory") as any;
    const container = invComponent?.container as Container | undefined;
    if (!container) return false;

    let targetName = itemId.toLowerCase().trim();
    if (targetName.includes(":")) {
        targetName = targetName.split(":")[1];
    }

    let totalCount = 0;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item) {
            const itemTypeId = item.typeId.toLowerCase().replace("minecraft:", "");
            if (itemTypeId === targetName) {
                totalCount += item.amount;
            }
        }
    }

    if (totalCount < amount) return false;

    let needed = amount;
    for (let i = 0; i < container.size; i++) {
        if (needed <= 0) break;
        const item = container.getItem(i);
        if (item) {
            const itemTypeId = item.typeId.toLowerCase().replace("minecraft:", "");
            if (itemTypeId === targetName) {
                if (item.amount > needed) {
                    item.amount -= needed;
                    container.setItem(i, item);
                    needed = 0;
                } else {
                    needed -= item.amount;
                    container.setItem(i, undefined);
                }
            }
        }
    }
    return true;
}

export function getActiveQuest(player: Player): string | undefined {
    const q = player.getDynamicProperty("active_quest");
    return typeof q === "string" ? q : undefined;
}

export function setActiveQuest(player: Player, questId: string): void {
    player.setDynamicProperty("active_quest", questId);
}

export function clearActiveQuest(player: Player): void {
    player.setDynamicProperty("active_quest", undefined);
}

export function openQuestMainMenu(player: Player): void {
    const form = new ActionFormData();
    form.title("§l§0おつかい総合掲示板");

    const activeQuestId = getActiveQuest(player);
    const timeLeft = getNextUpdateTime();
    const myQuestCount = getPlayerQuestCount(player.name);

    let bodyText = `§7[次更新まで: ${timeLeft}]\n§7[あなたの現在の出品数: ${myQuestCount} / 3個]\n\n`;

    const pool: Record<string, any> = (typeof QUEST_POOL === "object" && QUEST_POOL) ? QUEST_POOL as Record<string, any> : {};

    if (activeQuestId) {
        const isPlayerQuest = activeQuestId.startsWith("p_quest_");
        const currentQuest = isPlayerQuest ? getPlayerQuests()[activeQuestId] : pool[activeQuestId];
        if (currentQuest) {
            bodyText += `§e【現在進行中】 ${currentQuest.title}\n§7集めたら一番上の窓口ボタンから報告してください。`;
        }
    } else {
        bodyText += `システム依頼、または他のプレイヤーの依頼を受注できます。`;
    }
    form.body(bodyText);

    const displayKeys: { id: string; type: string }[] = [];

    if (activeQuestId) {
        const isPlayerQuest = activeQuestId.startsWith("p_quest_");
        const currentQuest = isPlayerQuest ? getPlayerQuests()[activeQuestId] : pool[activeQuestId];
        if (currentQuest) {
            form.button(`§6[進行中] ${currentQuest.title}\n§8ここを押して報告・辞退`);
            displayKeys.push({ id: activeQuestId, type: isPlayerQuest ? "player" : "system" });
        }
    }

    form.button("§d おつかいを掲示板に出す\n§8手持ちのアイテムで報酬と依頼を設定");
    displayKeys.push({ id: "CREATE_QUEST", type: "action" });

    const myStorage = getPlayerStorage(player.name);
    const hasItems = Object.keys(myStorage).length > 0;
    const storageColor = hasItems ? "§e" : "§0";
    const storageSub = hasItems ? "§6未受け取りのアイテムがあります！" : "§8おつかいの成果物を受け取ります";

    form.button(`${storageColor} おつかい成果物の受け取り箱\n${storageSub}`);
    displayKeys.push({ id: "OPEN_STORAGE", type: "action" });

    const boardQuestKeys = getBoardQuests();
    for (const key of boardQuestKeys) {
        if (key === activeQuestId) continue;
        const quest = pool[key];
        if (!quest) continue;
        form.button(`§1${quest.title}\n§8【求】${quest.targetText} × ${quest.targetAmount}  【報】${quest.rewardText}`);
        displayKeys.push({ id: key, type: "system" });
    }

    form.button("§8=================");
    displayKeys.push({ id: "BORDER", type: "border" });

    const pQuests = getPlayerQuests();
    const pQuestKeys = Object.keys(pQuests);

    if (pQuestKeys.length === 0) {
        form.button("§e§l現在、プレイヤーの依頼はありません\n§fみんなの依頼を待っています！");
        displayKeys.push({ id: "EMPTY", type: "border" });
    } else {
        for (const key of pQuestKeys) {
            if (key === activeQuestId) continue;
            const quest = pQuests[key];
            if (!quest) continue;
            form.button(`§a${quest.title}\n§8【求】${quest.targetText} × ${quest.targetAmount}  【報】${quest.rewardText}`);
            displayKeys.push({ id: key, type: "player" });
        }
    }

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;
        const selected = displayKeys[response.selection];
        if (!selected) return;

        if (selected.type === "border") {
            openQuestMainMenu(player);
            return;
        }

        if (selected.id === "CREATE_QUEST") {
            openCreateQuestForm(player);
            return;
        }

        if (selected.type === "system" || selected.type === "player") {
            const isPlayer = selected.type === "player";
            const questData = isPlayer ? getPlayerQuests()[selected.id] : pool[selected.id];
            if (questData) {
                openQuestDetailMenu(player, selected.id, questData, isPlayer ? "player" : "system");
            }
        }
    });
}

export function openQuestDetailMenu(player: Player, questId: string, quest: any, type: "player" | "system"): void {
    const isOngoing = getActiveQuest(player) === questId;
    const form = new ActionFormData();
    form.title(quest.title);

    let body = `【依頼内容】\n${quest.description || "指定のアイテムを集めてください。"}\n\n`;
    body += `【必要アイテム】\n${quest.targetText} × ${quest.targetAmount}個\n\n`;
    body += `【報酬】\n${quest.rewardText}`;

    form.body(body);

    if (isOngoing) {
        form.button("§a§l納品して報酬を受け取る");
        form.button("§c依頼を辞退する");
    } else {
        form.button("§aこの依頼を受注する");
    }
    form.button("戻る");

    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined) return;

        if (isOngoing) {
            if (res.selection === 0) {
                if (consumeQuestItem(player, quest.targetId, quest.targetAmount)) {
                    giveQuestReward(player, quest.rewardId, quest.rewardAmount);
                    clearActiveQuest(player);

                    if (type === "system") {
                        replaceAcceptedQuest(questId);
                    } else {
                        giveQuestTargetToCreator(quest.creator, quest.targetId, quest.targetAmount, quest.title);
                        removePlayerQuest(questId);
                    }

                    player.sendMessage("§a[おつかい完了] 依頼のアイテムを納品し、報酬を獲得しました！");
                    player.playSound("random.levelup");
                } else {
                    player.sendMessage(`§c[納品失敗] 「${quest.targetText}」が ${quest.targetAmount}個 足りません！`);
                    player.playSound("note.bass");
                }
            } else if (res.selection === 1) {
                clearActiveQuest(player);
                player.sendMessage("§e[おつかい] 依頼を辞退しました。");
            } else {
                openQuestMainMenu(player);
            }
        } else {
            if (res.selection === 0) {
                if (getActiveQuest(player)) {
                    player.sendMessage("§cすでに別の依頼を受注しています！1度に受けられる依頼は1つまでです。");
                    return;
                }
                setActiveQuest(player, questId);
                player.sendMessage(`§a[おつかい受注] 「${quest.title}」を受注しました！`);
            } else {
                openQuestMainMenu(player);
            }
        }
    });
}

export function openCreateQuestForm(player: Player): void {
    const myQuestCount = getPlayerQuestCount(player.name);
    if (myQuestCount >= 3) {
        player.sendMessage("§c[出品上限] あなたが出品できるおつかいは最大3個までです！");
        return;
    }

    const form = new ModalFormData();
    form.title("新規おつかい出品");
    form.textField("集めてほしいアイテムID (例: minecraft:diamond)", "minecraft:iron_ingot");
    form.textField("集めてほしい個数", "32");
    form.textField("表示名 (例: 鉄インゴット)", "鉄インゴット");
    form.textField("報酬アイテムID (例: minecraft:emerald)", "minecraft:emerald");
    form.textField("報酬の個数", "10");
    form.textField("報酬の表示名 (例: エメラルド)", "エメラルド");

    form.show(player).then((res) => {
        if (res.canceled || !res.formValues) return;

        const targetId = String(res.formValues[0] ?? "").trim();
        const targetAmount = parseInt(String(res.formValues[1] ?? "0"), 10);
        const targetText = String(res.formValues[2] ?? "").trim() || targetId;
        const rewardId = String(res.formValues[3] ?? "").trim();
        const rewardAmount = parseInt(String(res.formValues[4] ?? "0"), 10);
        const rewardText = String(res.formValues[5] ?? "").trim() || rewardId;

        if (!targetId || targetAmount <= 0 || !rewardId || rewardAmount <= 0) {
            player.sendMessage("§c入力内容が正しくありません。");
            return;
        }

        // 報酬アイテムを手持ちから預かる
        if (!consumeQuestItem(player, rewardId, rewardAmount)) {
            player.sendMessage(`§c[出品失敗] 報酬として渡す「${rewardText}」が手持ちに ${rewardAmount}個 ありません！`);
            return;
        }

        addPlayerQuest(player.name, targetId, targetAmount, targetText, rewardId, rewardAmount, rewardText);
        player.sendMessage(`§a[おつかい出品完了] 「${targetText}」×${targetAmount} のおつかいを出品しました！`);
        player.playSound("random.orb");
    });
}

export function giveQuestTargetToCreator(creatorName: string, itemId: string, amount: number, _questTitle?: string): void {
    const targetPlayer = world.getAllPlayers().find(p => p.name === creatorName);
    if (targetPlayer) {
        giveQuestReward(targetPlayer, itemId, amount);
        targetPlayer.sendMessage(`§a[おつかい完了通知] あなたが出品した依頼が達成され、アイテムがインベントリに届きました！`);
    } else {
        // オフラインの場合は保管庫へ
        const storage = getPlayerStorage(creatorName);
        storage[itemId] = (storage[itemId] || 0) + amount;
        world.setDynamicProperty(`player_storage_${creatorName}`, JSON.stringify(storage));
    }
}
