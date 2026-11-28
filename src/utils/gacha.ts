import { world, system, Player, Container } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { getMoney, addMoney } from "./core.js";

// ==========================================
//  ログボ定義とヘルパー
// ==========================================
const STARTER_MAX_DAYS = 7;
const CELEBRATE_MAX_DAYS = 60;
const SUMMER_MAX_DAYS = 14;

function getRealDateString(): string {
    const now = new Date();
    // UTC+9 (JST)
    const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    return `${jst.getUTCFullYear()}-${String(jst.getUTCMonth() + 1).padStart(2, '0')}-${String(jst.getUTCDate()).padStart(2, '0')}`;
}

const REGULAR_REWARD = {
    message: "§a【通常ログボ】ガチャチケット ×1 を受け取りました！",
    reward: (player: Player) => {
        player.runCommand("give @s haruneko:gacha_ticket 1");
    }
};

const SUMMER_EVENT_REWARDS: Record<number, { name: string; msg: string; reward: (p: Player) => void }> = {
    1: { name: "ガチャチケット×1", msg: "ガチャチケット×1 を受け取りました！", reward: p => p.runCommand("give @s haruneko:gacha_ticket 1") },
    2: { name: "パン×16", msg: "パン×16 を受け取りました！", reward: p => p.runCommand("give @s bread 16") },
    3: { name: "鉄インゴット×8", msg: "鉄インゴット×8 を受け取りました！", reward: p => p.runCommand("give @s iron_ingot 8") },
    4: { name: "金インゴット×4", msg: "金インゴット×4 を受け取りました！", reward: p => p.runCommand("give @s gold_ingot 4") },
    5: { name: "ダイヤ×2", msg: "ダイヤ×2 を受け取りました！", reward: p => p.runCommand("give @s diamond 2") },
    6: { name: "エメラルド×4", msg: "エメラルド×4 を受け取りました！", reward: p => p.runCommand("give @s emerald 4") },
    7: { name: "ガチャチケット×3", msg: "ガチャチケット×3 を受け取りました！", reward: p => p.runCommand("give @s haruneko:gacha_ticket 3") },
    8: { name: "ステーキ×16", msg: "ステーキ×16 を受け取りました！", reward: p => p.runCommand("give @s cooked_beef 16") },
    9: { name: "金のリンゴ×2", msg: "金のリンゴ×2 を受け取りました！", reward: p => p.runCommand("give @s golden_apple 2") },
    10: { name: "エンダーパール×4", msg: "エンダーパール×4 を受け取りました！", reward: p => p.runCommand("give @s ender_pearl 4") },
    11: { name: "ネザライトスクラップ×1", msg: "ネザライトスクラップ×1 を受け取りました！", reward: p => p.runCommand("give @s netherite_scrap 1") },
    12: { name: "ダイヤ×4", msg: "ダイヤ×4 を受け取りました！", reward: p => p.runCommand("give @s diamond 4") },
    13: { name: "特製チケット×2", msg: "特製チケット×2 を受け取りました！", reward: p => p.runCommand("give @s haruneko:summergacha_ticket 2") },
    14: { name: "神引きチケット×5", msg: "ガチャチケット×5 を受け取りました！完走おめでとう！", reward: p => p.runCommand("give @s haruneko:gacha_ticket 5") },
};

function giveStarterReward(player: Player, day: number): void {
    if (day === 1) player.runCommand("give @s cooked_beef 16");
    else if (day === 2) player.runCommand("give @s iron_pickaxe 1");
    else if (day === 3) player.runCommand("give @s iron_sword 1");
    else if (day === 4) player.runCommand("give @s iron_helmet 1");
    else if (day === 5) player.runCommand("give @s iron_chestplate 1");
    else if (day === 6) player.runCommand("give @s iron_leggings 1");
    else if (day === 7) player.runCommand("give @s iron_boots 1");
    else player.runCommand("give @s bread 8");
}

function giveCelebrateReward(player: Player, day: number): void {
    if (day % 10 === 0) player.runCommand("give @s diamond 2");
    else if (day % 5 === 0) player.runCommand("give @s pumpkin_pie 4");
    else if (day % 3 === 0) player.runCommand("give @s carved_pumpkin 1");
    else if (day % 2 === 0) player.runCommand("give @s red_mushroom 8");
    else player.runCommand("give @s gold_ingot 3");
}

function giveSummerReward(player: Player, day: number): void {
    const item = SUMMER_EVENT_REWARDS[day];
    if (item) item.reward(player);
}

function show_reward_list(player: Player, _starterStreak: number, _celebrateStreak: number, _summerStreak: number): void {
    const form = new ActionFormData();
    form.title("ログボ報酬一覧");
    form.body("【初心者スターター (7日間)】\n1: ステーキ16 / 2: 鉄ツルハシ / 3: 鉄剣 / 4-7: 鉄防具一式\n\n【公開記念 (60日間)】\n10日毎にダイヤ等豪華報酬！\n\n【秋イベント (14日間)】\n各種チケットやレア素材多数！");
    form.button("戻る");
    form.show(player).then(() => show_bonus_menu(player));
}

export function show_bonus_menu(player: Player): void {
    const todayStr = getRealDateString();

    const lastClaimDate = String(player.getDynamicProperty("haruneko:last_claim_date") ?? "");
    const starterStreak = Number(player.getDynamicProperty("haruneko:starter_streak") ?? 0);
    const celebrateStreak = Number(player.getDynamicProperty("haruneko:celebrate_streak") ?? 0);
    const summerStreak = Number(player.getDynamicProperty("haruneko:summer_streak") ?? 0);

    const isAlreadyClaimed = (lastClaimDate === todayStr);
    const isAllCompleted = (starterStreak >= STARTER_MAX_DAYS && celebrateStreak >= CELEBRATE_MAX_DAYS && summerStreak >= SUMMER_MAX_DAYS);

    const form = new ActionFormData();
    form.title("§e べっけいサーバー ログボ ");

    let bodyText = `本日判定の日付: §f${todayStr}\n\n`;
    bodyText += `【通常ログボ】\n状態: ${isAlreadyClaimed ? "§c受取済み" : "§a受取可能"}\n報酬: ガチャチケット ×1\n\n`;

    bodyText += `【 初心者スターター】\n進捗: §e[${starterStreak} / ${STARTER_MAX_DAYS}] 日§r\n`;
    bodyText += `状態: ${starterStreak >= STARTER_MAX_DAYS ? "§dコンプリート！" : (isAlreadyClaimed ? "§c本日受取済み" : "§a受取可能")}\n\n`;

    bodyText += `【 公開おめでとうログボ】\n進捗: §e[${celebrateStreak} / ${CELEBRATE_MAX_DAYS}] 日§r\n`;
    bodyText += `状態: ${celebrateStreak >= CELEBRATE_MAX_DAYS ? "§d60日間コンプリート！" : (isAlreadyClaimed ? "§c本日受取済み" : "§a受取可能")}\n\n`;

    bodyText += `【 秋イベントスタンプカード】\n進捗: §e[${summerStreak} / ${SUMMER_MAX_DAYS}] 日§r\n`;
    bodyText += `状態: ${summerStreak >= SUMMER_MAX_DAYS ? "§d全日程コンプリート！" : (isAlreadyClaimed ? "§c本日受取済み" : "§a受取可能")}`;

    form.body(bodyText);

    if (isAlreadyClaimed) {
        form.button("§c本日は受取済みです\n§8また明日お越しください");
    } else if (isAllCompleted) {
        form.button("全ログインボーナス完走！\n§8ありがとうございました！");
    } else {
        form.button(`§a【ボーナスをまとめて受取】\n§dすべてのログボ進捗が同時に＋1！`);
    }

    form.button("§b【ログボスタンプ一覧を見る】\n全3種類の報酬リストを確認する");

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;

        if (response.selection === 1 || isAlreadyClaimed || isAllCompleted) {
            show_reward_list(player, starterStreak, celebrateStreak, summerStreak);
            return;
        }

        try {
            REGULAR_REWARD.reward(player);
            player.sendMessage(REGULAR_REWARD.message);

            if (starterStreak < STARTER_MAX_DAYS) {
                const targetDay = starterStreak + 1;
                giveStarterReward(player, targetDay);
                player.sendMessage(`§e[初心者] ${targetDay}日目の報酬を獲得しました。`);
                player.setDynamicProperty("haruneko:starter_streak", targetDay);
            }

            if (celebrateStreak < CELEBRATE_MAX_DAYS) {
                const targetDay = celebrateStreak + 1;
                giveCelebrateReward(player, targetDay);
                player.sendMessage(`§e[公開記念] ${targetDay}日目の報酬を獲得しました。`);
                player.setDynamicProperty("haruneko:celebrate_streak", targetDay);
            }

            if (summerStreak < SUMMER_MAX_DAYS) {
                const targetDay = summerStreak + 1;
                giveSummerReward(player, targetDay);
                const item = SUMMER_EVENT_REWARDS[targetDay];
                if (item) player.sendMessage(`§e[秋ログボ] ${targetDay}日目：${item.msg}`);
                player.setDynamicProperty("haruneko:summer_streak", targetDay);
            }

            player.setDynamicProperty("haruneko:last_claim_date", todayStr);
            player.sendMessage("§a本日のログインボーナスをすべて受け取りました！");
            player.playSound("random.levelup");
        } catch (e: any) {
            player.sendMessage("§cエラーが発生しました: " + (e?.message || e));
        }
    });
}

// ==========================================
//  ガチャ機能
// ==========================================
export function execute_gacha_1(player: Player): void {
    const equipment = player.getComponent("minecraft:equippable") as any;
    const mainHandItem = equipment?.getEquipment("Mainhand");

    const isSummerTicket = (mainHandItem && mainHandItem.typeId === "haruneko:summergacha_ticket");
    const isNormalTicket = (mainHandItem && mainHandItem.typeId === "haruneko:gacha_ticket");
    const hasTicketInHand = Boolean(isSummerTicket || isNormalTicket);

    const form = new ActionFormData();
    form.title(" 夏イベントガチャ");

    let description = `持っているお金: ${getMoney(player)} ¥\n`;
    if (hasTicketInHand) {
        const ticketName = isSummerTicket ? "夏イベ特製チケット" : "ガチャチケット";
        description += `§e 手札に「${ticketName}」を持っています！\n【コスト】チケット 1枚（優先消費）\n\n`;
    } else {
        description += "§7※手札にチケットを持っていないためお金を消費します。\n【コスト】1回：300 ¥\n\n";
    }
    description += "【景品】\n§6・滅震刀 (0.05%)\n§d・夏イベ特製チケット (25%)\n§a・スイカの薄切り×16 (70%)";

    form.body(description);
    form.button(hasTicketInHand ? "チケットを消費して引く" : "300 ¥ を消費して引く");

    form.show(player).then((response) => {
        if (response.canceled || !player.isValid) return;

        if (player.hasTag("gacha_rolling")) {
            player.sendMessage("§c現在ガチャ演出中です！");
            return;
        }

        let useTicket = false;
        let usedTicketName = "";

        const currentMainHand = equipment?.getEquipment("Mainhand");
        if (currentMainHand && (currentMainHand.typeId === "haruneko:summergacha_ticket" || currentMainHand.typeId === "haruneko:gacha_ticket")) {
            useTicket = true;
            usedTicketName = currentMainHand.typeId === "haruneko:summergacha_ticket" ? "夏イベ特製チケット" : "ガチャチケット";
        }

        if (useTicket && currentMainHand) {
            if (currentMainHand.amount > 1) {
                currentMainHand.amount -= 1;
                equipment.setEquipment("Mainhand", currentMainHand);
            } else {
                equipment.setEquipment("Mainhand", undefined);
            }
            player.sendMessage(`§d${usedTicketName}を1枚消費しました。`);
        } else {
            if (getMoney(player) < 300) {
                player.sendMessage("§cお金が足りません！ (手札にチケットを持たせるか、300 ¥必要です)");
                return;
            }
            addMoney(player, -300);
        }

        player.addTag("gacha_rolling");
        player.runCommand("playsound tile.piston.out @s ~ ~ ~ 1 1.5");
        player.runCommand("title @s title §e【 夏 】");

        system.runTimeout(() => {
            if (!player.isValid) return;
            player.removeTag("gacha_rolling");

            const random = Math.floor(Math.random() * 100);
            if (random < 1) {
                player.runCommand("give @s haruneko:messhintou 1");
                player.runCommand("playsound random.levelup @s ~ ~ ~ 1 0.5");
                world.sendMessage(`§6【 神 引 報 】 §e${player.name} がガチャから 『滅震刀』 を引き当てた！`);
            } else if (random < 26) {
                player.runCommand("give @s haruneko:summergacha_ticket 1");
                player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.2");
                player.sendMessage("§d夏イベ特製チケット が当たりました！");
            } else {
                player.runCommand("give @s melon_slice 16");
                player.runCommand("playsound random.pop @s ~ ~ ~ 1 1");
                player.sendMessage("§aスイカの薄切り ×16 が当たりました！");
            }
        }, 15);
    });
}

export function execute_gacha_2(player: Player): void {
    const equipment = player.getComponent("minecraft:equippable") as any;
    const mainHandItem = equipment?.getEquipment("Mainhand");
    const hasTicketInHand = Boolean(mainHandItem && mainHandItem.typeId === "haruneko:gacha_ticket");

    const form = new ActionFormData();
    form.title(" 公開記念スロット");

    let description = `持っているお金: ${getMoney(player)} ¥\n`;
    if (hasTicketInHand) {
        description += `§e 手札に「ガチャチケット」を持っています！\n【コスト】チケット 1枚（優先消費）\n\n`;
    } else {
        description += "§7※手札にチケットを持っていないためお金を消費します。\n【コスト】1回：300 ¥\n\n";
    }
    description += "【景品】\n§6・記念メダル (1%)\n§d・ガチャチケット (20%)\n§a・鉄インゴット×8 (79%)";

    form.body(description);
    form.button(hasTicketInHand ? "チケットを消費して引く" : "300 ¥ を消費して引く");

    form.show(player).then((response) => {
        if (response.canceled || !player.isValid) return;

        if (player.hasTag("gacha_rolling")) {
            player.sendMessage("§c現在ガチャ演出中です！");
            return;
        }

        const currentMainHand = equipment?.getEquipment("Mainhand");
        const useTicket = Boolean(currentMainHand && currentMainHand.typeId === "haruneko:gacha_ticket");

        if (useTicket && currentMainHand) {
            if (currentMainHand.amount > 1) {
                currentMainHand.amount -= 1;
                equipment.setEquipment("Mainhand", currentMainHand);
            } else {
                equipment.setEquipment("Mainhand", undefined);
            }
            player.sendMessage("§dガチャチケットを1枚消費しました。");
        } else {
            if (getMoney(player) < 300) {
                player.sendMessage("§cお金が足りません！");
                return;
            }
            addMoney(player, -300);
        }

        player.addTag("gacha_rolling");
        player.runCommand("playsound tile.piston.out @s ~ ~ ~ 1 1.5");

        system.runTimeout(() => {
            if (!player.isValid) return;
            player.removeTag("gacha_rolling");

            const random = Math.floor(Math.random() * 100);
            if (random < 1) {
                player.runCommand("give @s gold_block 1");
                player.runCommand("playsound random.levelup @s ~ ~ ~ 1 0.5");
                world.sendMessage(`§6【 大 当 り 】 §e${player.name} がスロットから金ブロックを引き当てました！`);
            } else if (random < 21) {
                player.runCommand("give @s haruneko:gacha_ticket 1");
                player.sendMessage("§dガチャチケット が当たりました！");
            } else {
                player.runCommand("give @s iron_ingot 8");
                player.sendMessage("§a鉄インゴット ×8 が当たりました！");
            }
        }, 15);
    });
}

export function execute_gacha_3(player: Player): void {
    execute_gacha_2(player);
}
