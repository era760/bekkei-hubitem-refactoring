import { world, Player, Container } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { ItemRequirement } from "../types.js";
import { openNationMainMenu } from "../nation.js";

// ========================================================
//  スコアボード関連ヘルパー
// ========================================================
export function getScore(player: Player, objectiveId: string): number {
    const objective = world.scoreboard.getObjective(objectiveId);
    if (!objective) return 0;
    try {
        return objective.getScore(player) ?? 0;
    } catch {
        return 0;
    }
}

export function setScore(player: Player, objectiveName: string, value: number): void {
    const objective = world.scoreboard.getObjective(objectiveName);
    if (objective) {
        objective.setScore(player, value);
    }
}

// ========================================================
//  所持金関連ヘルパー
// ========================================================
export function getMoney(player: Player): number {
    return getScore(player, "player_money");
}

export function addMoney(player: Player, amount: number): void {
    const objective = world.scoreboard.getObjective("player_money");
    if (objective) {
        objective.addScore(player, amount);
    }
}

// ========================================================
//  インベントリ・アイテム操作ヘルパー
// ========================================================
export function checkAndConsumeItems(player: Player, requirements: ItemRequirement[]): boolean {
    const container = (player.getComponent("minecraft:inventory") as any)?.container as Container | undefined;
    if (!container) return false;

    // 1. 所持数のチェック
    for (const req of requirements) {
        let count = 0;
        for (let i = 0; i < container.size; i++) {
            const item = container.getItem(i);
            if (item && item.typeId === req.id) {
                if (req.name && item.nameTag !== req.name) continue;
                count += item.amount;
            }
        }
        if (count < req.amount) return false;
    }

    // 2. 消費処理
    for (const req of requirements) {
        let needed = req.amount;
        for (let i = 0; i < container.size; i++) {
            if (needed <= 0) break;
            const item = container.getItem(i);
            if (item && item.typeId === req.id) {
                if (req.name && item.nameTag !== req.name) continue;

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

export function getItemCount(player: Player, itemTypeId: string): number {
    const container = (player.getComponent("minecraft:inventory") as any)?.container as Container | undefined;
    if (!container) return 0;

    let total = 0;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId === itemTypeId) {
            total += item.amount;
        }
    }
    return total;
}

export function getInvItemCount(player: Player, typeId: string): number {
    return getItemCount(player, typeId);
}

// ========================================================
//  多機能スマホ メインメニュー
// ========================================================
// 他モジュールへの委譲関数用のレジストリ（循環参照回避）
type MenuHandler = (player: Player) => void;
type AtmMenuHandler = (player: Player, money: number) => void;

interface SmartphoneMenuHandlers {
    openwarpmenu?: MenuHandler;
    openFriendSelectMenu?: MenuHandler;
    showMainMenu?: MenuHandler;
    openItemBankMenu?: MenuHandler;
    openMarketMainMenu?: MenuHandler;
    openQuestMainMenu?: MenuHandler;
    openAtmMainMenu?: AtmMenuHandler;
    show_bonus_menu?: MenuHandler;
    show_shop_menu?: MenuHandler;
    openOfficialBuybackMenu?: MenuHandler;
    show_job_menu?: MenuHandler;
}

export const smartphoneHandlers: SmartphoneMenuHandlers = {};

export function registerSmartphoneHandlers(handlers: Partial<SmartphoneMenuHandlers>): void {
    Object.assign(smartphoneHandlers, handlers);
}

export function show_smartphone_menu(player: Player): void {
    const form = new ActionFormData();
    form.title(" 多機能スマホ");

    let jobText = "§7未就職(Novice)";
    if (player.hasTag("job_miner")) jobText = "§6マイナー(採掘師)";
    else if (player.hasTag("job_hunter")) jobText = "§cハンター(討伐職)";
    else if (player.hasTag("job_farmer")) jobText = "§aファーマー(農家)";
    else if (player.hasTag("job_crafter")) jobText = "§bクラフター(匠の職人)";

    form.body(`現在の所持金: ${getMoney(player)} ¥\n職業: ${jobText}`);

    form.button("§e§lワープ！\n§2[ハブや資源ワールドへ瞬間移動します]"); // case 0
    form.button("§e§lmineチャットアプリ\n§2[友だち申請や個人のトークルームを開きます]"); // case 1    
    form.button("§e§l中央取引所\n§2[資源をリアルタイムの市場相場で売買します]"); // case 2
    form.button("§e§lアイテムバンク\n§2[インベントリを圧迫するブロックを無限に保管]"); // case 3
    form.button("§e§l通販アプリ「マイカラン」\n§2[プレイヤー同士でアイテムを出品・購入できます]"); // case 4
    form.button("§e§lおつかいアプリ\n§2[掲示板の依頼をこなして報酬をゲット！]"); // case 5
    form.button("§e§l銀行\n§2[手持ちの現金を入金・口座から引き出します]"); // case 6
    form.button("§e§lログインボーナス\n§2[毎日の進捗を進めて限定の豪華報酬を獲得]"); // case 7
    form.button("§e§l公式ショップ\n§2[需要と供給で価格が変動する公式の取引所]"); // case 8
    form.button("§l§e公式日替わり買取所§r\n§2[曜日ごとに種類が切り替わります]"); // case 9
    form.button("§e§lギルド・転職所\n§2[職人素材コストを消費して転職します]"); // case 10
    form.button("§e§l建国・戦争メニュー\n§2[国家の設立、参加、宣戦布告を行います]"); // case 11

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;

        switch (response.selection) {
            case 0: smartphoneHandlers.openwarpmenu?.(player); break;
            case 1: smartphoneHandlers.openFriendSelectMenu?.(player); break;
            case 2: smartphoneHandlers.showMainMenu?.(player); break;
            case 3: smartphoneHandlers.openItemBankMenu?.(player); break;
            case 4: smartphoneHandlers.openMarketMainMenu?.(player); break;
            case 5: smartphoneHandlers.openQuestMainMenu?.(player); break;
            case 6: smartphoneHandlers.openAtmMainMenu?.(player, getMoney(player)); break;
            case 7: smartphoneHandlers.show_bonus_menu?.(player); break;
            case 8: smartphoneHandlers.show_shop_menu?.(player); break;
            case 9: smartphoneHandlers.openOfficialBuybackMenu?.(player); break;
            case 10: smartphoneHandlers.show_job_menu?.(player); break;
            case 11: openNationMainMenu(player); break;
        }
    }).catch(err => player.sendMessage("エラーが発生しました: " + (err instanceof Error ? err.message : String(err))));
}
