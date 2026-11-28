import { world, ItemStack, system, GameMode  } from "@minecraft/server";
import * as ui from "@minecraft/server-ui";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { QUEST_POOL, CAM_TAG } from "./main.js"
import * as server from '@minecraft/server';
import { openNationMainMenu, getPlayerNation,  handleTerritoryItemUse } from "./nation.js"; // ファイルの先頭にインポートしておく
    import { ChestFormData } from './extensions/forms.js';
    //  これを1つ置いておけば、標準のめんどくさい処理を全部身代わりしてくれる
export function getScore(player, objectiveId) {
    const objective = world.scoreboard.getObjective(objectiveId);
    if (!objective) return 0; // スコアボードがなくてもエラーにせず「0」にする
    try {
        return objective.getScore(player) ?? 0; // 安全に数字を読み取る
    } catch {
        return 0; // プレイヤーが未登録でも「0」にする
    }
}

// ---  便利関数: お金の取得・変更 ---
export function getMoney(player) {
    const objective = server.world.scoreboard.getObjective("player_money");
    try {
        return objective.getScore(player) ?? 0;
    } catch {
        return 0;
    }
}
export function addMoney(player, amount) {
    const objective = server.world.scoreboard.getObjective("player_money");
    if (objective) {
        objective.addScore(player, amount);
    }
}

// ---  便利関数: インベントリ内のアイテムをチェック・消費する ---
export function checkAndConsumeItems(player, requirements) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (!container) return false;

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

// ---  便利関数: インベントリ内の特定のアイテムの総数を数える ---
export function getItemCount(player, itemTypeId) {
    const container = player.getComponent("minecraft:inventory")?.container;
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

// ---  ① メインメニュー（全ボタン説明文追加版） ---
export function show_smartphone_menu(player) {
    const form = new ui.ActionFormData();
    form.title(" 多機能スマホ");
    // 現在の就職状態を認識して切り替え
    let jobText = "§7未就職(Novice)";
    if (player.hasTag("job_miner")) jobText = "§6マイナー(採掘師)";
    else if (player.hasTag("job_hunter")) jobText = "§cハンター(討伐職)";
    else if (player.hasTag("job_farmer")) jobText = "§aファーマー(農家)";
    else if (player.hasTag("job_crafter")) jobText = "§bクラフター(匠の職人)";
    
    form.body(`現在の所持金: ${getMoney(player)} ¥\n職業: ${jobText}`);

    // 🌟 すべてのボタンに分かりやすい説明文を追加しました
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
    form.button("§e§l建国・戦争メニュー\n§2[国家の設立、参加、宣戦布告を行います]"); // 最後の行あたりに追加

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        switch(response.selection) {
            case 0: openwarpmenu(player); break; // ワープ
            case 1: openFriendSelectMenu(player);break;//mine
            case 2: showMainMenu(player); break;//CE
            case 3: openItemBankMenu(player); break; // アイテムバンク
            case 4: openMarketMainMenu(player); break; // マイカラン通販のメイン画面を開く
            case 5: openQuestMainMenu(player); break;//おつかい
            case 6: openAtmMainMenu(player, getMoney(player)); break; // 銀行
            case 7: show_bonus_menu(player); break;//ろぐぼ
            case 8: show_shop_menu(player); break;//公式ショップ
            case 9: openOfficialBuybackMenu(player); break; // 公式日替わり買取所を起動！
            case 10: show_job_menu(player); break; // ギルド転職画面へ直行！
            case 11: openNationMainMenu(player); break; // （※ボタンの順番に合わせて番号を調整してください）
        }
    }).catch(err => player.sendMessage("エラーが発生しました: " + err.message));
}


// --- ワープメニュー ---
export function openwarpmenu(player) {
    const form = new ui.ActionFormData();
    form.title("ワープメニュー");
    form.button("ハブにワープ");
    form.button("ランダムテレポート！");
    form.button("テレポートセット");

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        switch(response.selection) {
            case 0: player.runCommand(`hub`); break;
            case 1: player.runCommand(`shigen`); break;
            case 2: opensetwarpmenu(player); break;
        }
    }).catch(err => player.sendMessage("エラーが発生しました: " + err.message));
}
// 設定（金額はお好みで調整してください）
const UNLOCK_PRICE = 20000;   // 4,5番スロットの枠購入費用
export const WAIT_TIME = 5;       // 5秒（20ティック × 5）

// --- ワープメニュー ---
export function opensetwarpmenu(player, waitTime = WAIT_TIME) {
    const slotsData = [];

    // スロット1〜5を処理
    for (let slot = 1; slot <= 5; slot++) {
        const homeKey = `home_slot_${slot}`;
        const lockKey = `home_lock_${slot}`; // 枠の解放状態を保存するキー
        
        const rawHomeData = player.getDynamicProperty(homeKey);
        
        // 1〜3番は最初から解放。4,5番は購入済み（true）なら解放
        const isUnlocked = (slot <= 3) || (player.getDynamicProperty(lockKey) === true);

        // 【ケース1: まだ枠を購入していない場合（4,5番のみ）】
        if (!isUnlocked) {
            slotsData.push({ 
                status: "locked", 
                slotNumber: slot, 
                text: `§6 スロット ${slot} を解放する\n(必要: ${UNLOCK_PRICE}円)` 
            });
            continue;
        }

        // 【ケース2: 枠は解放済みで、ホームが設定されている場合】
        if (rawHomeData) {
            try {
                const homeData = JSON.parse(rawHomeData);
                const dimName = homeData.dim.replace("minecraft:", "");
                slotsData.push({ 
                    status: "set", 
                    slotNumber: slot, 
                    data: homeData, 
                    text: `§eスロット ${slot} を管理する\n(X:${homeData.x} Y:${homeData.y} Z:${homeData.z} / ${dimName})` 
                });
            } catch (e) {
                slotsData.push({ status: "unset", slotNumber: slot, text: `§a今の座標をスロット ${slot} にセットする\n(データ破損リセット)` });
            }
        } 
        // 【ケース3: 枠は解放済みだが、ホームがまだ未設定の場合】
        else {
            slotsData.push({ status: "unset", slotNumber: slot, text: `§a今の座標をスロット ${slot} にセットする\n(未設定)` });
        }
    }

    server.system.run(() => {
        const form = new ui.ActionFormData();
        form.title("セットワープ");

        for (const slotInfo of slotsData) {
            form.button(slotInfo.text);
        }

        form.show(player).then((response) => {
            if (response.canceled) return;
            
            const selectIndex = response.selection;
            const targetSlot = slotsData[selectIndex];
            if (!targetSlot) return;

            const slotDataCopy = JSON.parse(JSON.stringify(targetSlot));

            // 状態に応じて呼び出す関数を完全に分離
            if (slotDataCopy.status === "locked") {
                // 枠の購入処理へ
                executeSlotUnlock(player, slotDataCopy, waitTime);
            } else if (slotDataCopy.status === "set") {
                // 管理メニュー（ワープ or 削除）へ
                openSlotManageSubMenu(player, slotDataCopy, waitTime);
            } else if (slotDataCopy.status === "unset") {
                // 新規セット処理へ
                executeSlotSave(player, slotDataCopy, waitTime);
            }
        }).catch(err => player.sendMessage("エラーが発生しました: " + err.message));
    });
}

// 【新規追加】枠をアンロック（購入）する関数
function executeSlotUnlock(player, slotInfo, waitTime) {
    server.system.run(() => {
        const slot = slotInfo.slotNumber;
        const currentMoney = getMoney(player);

        if (currentMoney < UNLOCK_PRICE) {
            player.sendMessage(`§c[Home] お金が足りません！スロット${slot}の解放には ${UNLOCK_PRICE}円 必要です。(現在: ${currentMoney}円)`);
            return;
        }

        // お金を引いてロック解除フラグを保存
        addMoney(player, -UNLOCK_PRICE);
        const lockKey = `home_lock_${slot}`;
        player.setDynamicProperty(lockKey, true);

        player.sendMessage(`§6[Home] スロット [${slot}] を解放しました！今後はいつでも自由に使用できます。`);
        
        // 購入完了後にメニューを再開
        server.system.run(() => {
            opensetwarpmenu(player, waitTime);
        });
    });
}

//  設定済みスロットの管理サブメニュー（解放後は完全無料）
function openSlotManageSubMenu(player, slotInfo, waitTime) {
    server.system.run(() => {
        const subForm = new ui.ActionFormData();
        subForm.title(`スロット ${slotInfo.slotNumber} の操作`);
        subForm.button(" テレポートする");
        subForm.button("§c このセットを削除する");
        subForm.button("↩ 戻る");

        subForm.show(player).then((subResponse) => {
            if (subResponse.canceled || subResponse.selection === 2) {
                opensetwarpmenu(player, waitTime);
                return;
            }

            //  ワープを実行
            if (subResponse.selection === 0) {
                server.system.run(() => {
                    try {
                        startWarpCountdown(player, waitTime, () => {
                            player.teleport(
                                { x: slotInfo.data.x, y: slotInfo.data.y, z: slotInfo.data.z },
                                { dimension: world.getDimension(slotInfo.data.dim) }
                            );
                            player.sendMessage(`§e[Home] ホーム [${slotInfo.slotNumber}] へテレポートしました！`);
                        });
                    } catch (error) {
                        player.sendMessage(`§c[Home] テレポートに失敗しました。理由: ${error.message || error}`);
                    }
                });
            } 
            //  削除を実行（削除しても枠の解放状態は維持されます）
            else if (subResponse.selection === 1) {
                server.system.run(() => {
                    const propertyKey = `home_slot_${slotInfo.slotNumber}`;
                    player.setDynamicProperty(propertyKey, undefined);
                    player.sendMessage(`§c[Home] ホーム [${slotInfo.slotNumber}] の設定を削除しました。`);
                    
                    server.system.run(() => {
                        opensetwarpmenu(player, waitTime);
                    });
                });
            }
        }).catch(err => player.sendMessage("エラーが発生しました: " + err.message));
    });
}

//  新規セット処理を実行する関数（解放後は完全無料）
function executeSlotSave(player, slotInfo, waitTime) {
    server.system.run(() => {
        const location = player.location;
        const dimension = player.dimension.id;
        const propertyKey = `home_slot_${slotInfo.slotNumber}`;

        const newHomeData = {
            x: Math.floor(location.x),
            y: Math.floor(location.y),
            z: Math.floor(location.z),
            dim: dimension
        };

        player.setDynamicProperty(propertyKey, JSON.stringify(newHomeData));
        player.sendMessage(`§a[Home] 現在の座標をホーム [${slotInfo.slotNumber}] に設定しました！`);
        
        server.system.run(() => {
            opensetwarpmenu(player, waitTime);
        });
    });
}

//  全ての職業タグとエフェクトを一括でリセットする補助関数
export function clearAllJobTags(player) {
    player.runCommand("effect @s clear");
    
    const allJobTags = [
        "job_miner"
    ];
    
    for (const tag of allJobTags) {
        if (player.hasTag(tag)) {
            player.removeTag(tag);
        }
    }
}



// ---  ③ 夏イベントガチャ画面 ---
export function execute_gacha_1(player) {
    const equipment = player.getComponent("minecraft:equippable");
    const mainHandItem = equipment?.getEquipment("Mainhand");
    
    // チケット判定（夏イベチケット、または通常チケット）
    const isSummerTicket = (mainHandItem && mainHandItem.typeId === "haruneko:summergacha_ticket");
    const isNormalTicket = (mainHandItem && mainHandItem.typeId === "haruneko:gacha_ticket");
    const hasTicketInHand = (isSummerTicket || isNormalTicket);

    const form = new ui.ActionFormData();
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

        if (useTicket) {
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

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.5");
            player.runCommand("title @s title §b【 祭 】");
        }, 3);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.6");
            player.runCommand("title @s title §d【 灯 】");
        }, 6);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.7");
            player.runCommand("title @s title §a【 涼 】");
        }, 9);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.8");
            player.runCommand("title @s title §c【 満 】");
        }, 12);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.removeTag("gacha_rolling");
            
            const random = Math.floor(Math.random() * 100);
            
            if (random < 1) {
                player.runCommand("give @s haruneko:messhintou 1");
                player.runCommand("playsound random.levelup @s ~ ~ ~ 1 0.5"); 
                player.runCommand("particle minecraft:totem_particle ~ ~1 ~"); 
                player.runCommand("particle minecraft:conduit_particle ~ ~1.5 ~"); 

                for (const p of world.getAllPlayers()) {
                    if (!p || !p.isValid) continue;
                    p.runCommand(`title @s title §6【 神 引 報 】`);
                    p.runCommand(`title @s subtitle §e${player.name} がガチャから 『滅震刀』 を引き当てた！`);
                    p.sendMessage(`§6サーバー告知 §e${player.name}§fさんが夏イベガチャから激レア武器§6『滅震刀』§fを引き当てました！おめでとうございます！`);
                }
            } 
            else if (random < 30) {
                player.runCommand("give @s haruneko:summergacha_ticket 1");
                player.sendMessage("§b【レア】§d夏イベ特製チケットをゲット！もう一回遊べるドン！");
                player.runCommand("title @s title §b【 レ ア 】");
                player.runCommand("title @s subtitle §d限定アイテム：特製チケット 獲得");
                player.runCommand("playsound random.levelup @s ~ ~ ~ 1 1.2"); 
                player.runCommand("particle minecraft:star_particle ~ ~1 ~");
            } 
            else {
                player.runCommand("give @s melon_slice 16");
                player.sendMessage("§e【通常】§a水分補給！スイカ×16をゲット！");
                player.runCommand("title @s title §e｜【 通 常 】｜");
                player.runCommand("title @s subtitle §a夏といえばこれ：スイカの薄切り 獲得");
                player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.2"); 
                player.runCommand("particle minecraft:water_wake_particle ~ ~1 ~"); 
            }
        }, 16); 
    });
}


// ---  ⑥ べっけいサーバー公開記念スロット画面（1回：300 ¥） ---
export function execute_gacha_2(player) {
    const equipment = player.getComponent("minecraft:equippable");
    const mainHandItem = equipment?.getEquipment("Mainhand");
    
    // チケット判定（通常ガチャチケット）
    const hasTicketInHand = (mainHandItem && mainHandItem.typeId === "haruneko:gacha_ticket");

    const form = new ui.ActionFormData();
    form.title(" 公開記念スロット ");
    
    let description = `持っているお金: ${getMoney(player)} ¥\n`;
    if (hasTicketInHand) {
        description += "§e 手札に「ガチャチケット」を持っています！\n【コスト】チケット 1枚（優先消費）\n\n";
    } else {
        description += "§7※手札にチケットを持っていないためお金を消費します。\n【コスト】1回：300 ¥\n\n";
    }
    // ⬇ 説明文を初期実用アイテムの内容に書き換え
    description += "§bサーバー公開記念！ロケットスタート応援ガチャ\n【景品】\n§6・ダイヤのツルハシ(1%)\n§e・鉄のインゴット×8 or 経験値の瓶×16 (35%)\n§a・原木詰合せ×16 or 焼き鳥×16 or 松明×32 (55%)";
    
    form.body(description);
    form.button(hasTicketInHand ? "チケットを消費して回す！" : "300 ¥ を消費して回す！");

    form.show(player).then((response) => {
        if (response.canceled || !player.isValid) return;

        if (player.hasTag("gacha_rolling")) {
            player.sendMessage("§c現在ガチャ演出中です！");
            return;
        }

        let useTicket = false;

        const currentMainHand = equipment?.getEquipment("Mainhand");
        if (currentMainHand && currentMainHand.typeId === "haruneko:gacha_ticket") {
            useTicket = true;
        }

        if (useTicket) {
            if (currentMainHand.amount > 1) {
                currentMainHand.amount -= 1;
                equipment.setEquipment("Mainhand", currentMainHand);
            } else {
                equipment.setEquipment("Mainhand", undefined);
            }
            player.sendMessage("§dガチャチケットを1枚消費しました。");
        } else {
            if (getMoney(player) < 300) {
                player.sendMessage("§cお金が足りません！ (手札にチケットを持たせるか、300 ¥必要です)");
                return;
            }
            addMoney(player, -300);
        }

        player.addTag("gacha_rolling");

        // 演出のテキスト「祝・開・催・記・念」
        player.runCommand("playsound tile.piston.out @s ~ ~ ~ 1 1.5");
        player.runCommand("title @s title §e【 祝 】");

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.5");
            player.runCommand("title @s title §b【 開 】");
        }, 3);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.6");
            player.runCommand("title @s title §d【 催 】");
        }, 6);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.7");
            player.runCommand("title @s title §a【 記 】");
        }, 9);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.8");
            player.runCommand("title @s title §c【 念 】");
        }, 12);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.removeTag("gacha_rolling");
            
            const random = Math.floor(Math.random() * 100);
            
            //  確率10%：超大当り（序盤に手に入ると超絶嬉しいロマン装備）
            if (random < 1) {
                    player.runCommand("give @s diamond_pickaxe 1");
                    player.sendMessage("§6【記念神引き】§bダイヤモンドのツルハシをゲット！一気にダイヤ層へ！");
                player.runCommand("title @s title §b【 超 大 当 た り 】");
                player.runCommand("title @s subtitle §eスタートダッシュ最強のお宝！");
                player.runCommand("playsound random.levelup @s ~ ~ ~ 1 0.5"); 
                player.runCommand("particle minecraft:totem_particle ~ ~1 ~");
                player.runCommand("particle minecraft:dragon_breath_trail ~ ~1 ~");
                
            //  確率35%（10〜44）：大当り（何本あっても足りない鉄素材や、エンチャ用の経験値）
            } else if (random < 45) {
                const subRandom = Math.floor(Math.random() * 2);
                if (subRandom === 0) {
                    player.runCommand("give @s iron_ingot 8");
                    player.sendMessage("§e【記念大当り】§7鉄のインゴット×8をゲット！全身鉄装備を作ろう！");
                } else {
                    player.runCommand("give @s experience_bottle 16");
                    player.sendMessage("§e【記念大当り】§a経験値の瓶×16をゲット！レベルを上げて即エンチャ！");
                }
                player.runCommand("title @s title §e【 大 当 た り 】");
                player.runCommand("title @s subtitle §6サバイバル序盤の大本命物資！");
                player.runCommand("playsound random.levelup @s ~ ~ ~ 1 1.2");
                
            //  確率55%（45〜99）：通常（拠点作りや洞窟探検で一瞬で溶けるリアルな必需品）
            } else {
                const subRandom = Math.floor(Math.random() * 3);
                if (subRandom === 0) {
                    // 序盤の建築用にオーク、松、白樺の原木をまとめて16個
                    const woods = ["oak_log", "spruce_log", "birch_log"];
                    const chosenWood = woods[Math.floor(Math.random() * woods.length)];
                    player.runCommand(`give @s ${chosenWood} 16`);
                    player.sendMessage("§a【記念通常】§6建築用原木×16をゲット！拠点を広げよう！");
                } else if (subRandom === 1) {
                    player.runCommand("give @s cooked_chicken 16");
                    player.sendMessage("§a【記念通常】§e美味しい焼き鳥×16をゲット！しばらくお腹には困らない！");
                } else {
                    player.runCommand("give @s torch 32");
                    player.sendMessage("§a【記念通常】§f松明×32をゲット！湧き潰しと洞窟探検へGO！");
                }
                player.runCommand("title @s title §e｜【 通 常 】｜");
                player.runCommand("title @s subtitle §f初心者もベテランも今すぐ欲しい消耗品！");
                player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.2");
            }
        }, 16); 
    });
}

// ---  ③ 飽きイベントガチャ画面 ---
export function execute_gacha_3(player) {
    const equipment = player.getComponent("minecraft:equippable");
    const mainHandItem = equipment?.getEquipment("Mainhand");
    
    // チケット判定（通常ガチャチケット）
    const hasTicketInHand = (mainHandItem && mainHandItem.typeId === "haruneko:gacha_ticket");

    const form = new ui.ActionFormData();
    form.title(" 秋イベントガチャ");
    
    let description = `持っているお金: ${getMoney(player)} ¥\n`;
    if (hasTicketInHand) {
        description += "§e 手札に「ガチャチケット」を持っています！\n【コスト】チケット 1枚（優先消費）\n\n";
    } else {
        description += "§7※手札にチケットを持っていないためお金を消費します。\n【コスト】1回：300 ¥\n\n";
    }
    description += "【景品】\n§6・§6§l【深淵の骸鎌】ハロウィンサイス§r (0.05%)\n§d・石焼き芋×2 (25%)\n§a・落ち葉×64 (70%)";
    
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

        if (useTicket) {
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
        player.runCommand("title @s title §e【 秋 】");

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.5");
            player.runCommand("title @s title §b【 食 】");
        }, 3);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.6");
            player.runCommand("title @s title §d【 運 】");
        }, 6);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.7");
            player.runCommand("title @s title §a【 読 】");
        }, 9);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.runCommand("playsound random.click @s ~ ~ ~ 0.8 1.8");
            player.runCommand("title @s title §c【 完 】");
        }, 12);

        server.system.runTimeout(() => {
            if (!player.isValid) return;
            player.removeTag("gacha_rolling");
            
            const random = Math.floor(Math.random() * 100);
            
            if (random < 1) {
                player.runCommand("give @s haruneko:halloween_scythe 1");
                player.runCommand("playsound random.levelup @s ~ ~ ~ 1 0.5"); 
                player.runCommand("particle minecraft:totem_particle ~ ~1 ~"); 
                player.runCommand("particle minecraft:conduit_particle ~ ~1.5 ~"); 

                for (const p of world.getAllPlayers()) {
                    if (!p || !p.isValid) continue;
                    p.runCommand(`title @s title §6【 神 引 報 】`);
                    p.runCommand(`title @s subtitle §e${player.name} がガチャから 『§6§l【深淵の骸鎌】ハロウィンサイス§r』 を引き当てた！`);
                    p.sendMessage(`§6サーバー告知 §e${player.name}§fさんが秋イベガチャから激レア武器§6『§6§l【深淵の骸鎌】ハロウィンサイス§r§6』§fを引き当てました！おめでとうございます！`);
                }
            } 
            else if (random < 30) {
                player.runCommand("give @s haruneko:hotsweet_potato 2");
                player.sendMessage("§b【レア】§5あっつあっつの石焼き芋2個ゲット！いしや～きいも～おいも");
                player.runCommand("title @s title §b【 レ ア 】");
                player.runCommand("title @s subtitle §d限定アイテム：石焼き芋2個 獲得");
                player.runCommand("playsound random.levelup @s ~ ~ ~ 1 1.2"); 
                player.runCommand("particle minecraft:star_particle ~ ~1 ~");
            } 
            else {
                player.runCommand("give @s leaf_litter 64");
                player.sendMessage("§e【通常】§6落ち葉64個！");
                player.runCommand("title @s title §e｜【 通 常 】｜");
                player.runCommand("title @s subtitle §a紅葉が出てくるよ：落ち葉×64 獲得");
                player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.2"); 
                player.runCommand("particle minecraft:water_wake_particle ~ ~1 ~"); 
            }
        }, 16); 
    });
}
// ==========================================
//  ① 現実世界の日付取得 (JST換算・完全文字列化)
// ==========================================
function getRealDateString() {
    const now = new Date();
    // 日本時間 (JST: +9時間) を計算
    const jstOffset = 9 * 60 * 60 * 1000;
    const jstDate = new Date(now.getTime() + jstOffset);
    
    const year = jstDate.getFullYear();
    const month = jstDate.getMonth() + 1;
    const date = jstDate.getDate();
    
    // "2026-7-8" のような純粋な文字列を確実に返します
    return `${year}-${month}-${date}`;
}

// コマンドを安全に実行するための共通関数
function executeCommand(player, commandStr) {
    system.run(() => {
        try {
            player.runCommand(commandStr);
        } catch (e) {
            console.warn(`コマンド実行失敗: ${commandStr}`, e);
        }
    });
}

// ==========================================
//  ② ログインボーナス報酬データ設定
// ==========================================
const REGULAR_REWARD = {
    message: "§b[通常ログボ] ガチャチケット ×1 を獲得！",
    reward: (player) => executeCommand(player, "give @s haruneko:gacha_ticket 1")
};

const SUMMER_EVENT_REWARDS = {};
for (let i = 1; i <= 60; i++) {
    if (i === 60) {
        SUMMER_EVENT_REWARDS[i] = { name: "§6ハロウィンサイズ", msg: "§660日目コンプリート！ハロウィンサイズを獲得！", reward: (player) => executeCommand(player, "give @s haruneko:halloweenscythe 1") };
    } else if (i === 59) {
        SUMMER_EVENT_REWARDS[i] = { name: "§dもみじ扇", msg: "§d59日目！限定装備のもみじ扇を獲得！", reward: (player) => executeCommand(player, "give @s haruneko:momiji_ougi 1") };
    } else if (i === 40) {
        SUMMER_EVENT_REWARDS[i] = { name: "§e不死のトーテム ×1", msg: "§e40日目記念！貴重な不死のトーテムを獲得！", reward: (player) => executeCommand(player, "give @s totem_of_undying 1") };
    } else if (i % 10 === 0) {
        SUMMER_EVENT_REWARDS[i] = { name: "§cキャンプファイア ×2", msg: "§c節目報酬！秋の夜長を照らす焚き火を獲得！", reward: (player) => executeCommand(player, "give @s campfire 2") };
    } else if (i % 5 === 0) {
        SUMMER_EVENT_REWARDS[i] = { name: "§e特製パンプキンパイ ×4", msg: "§e5日ごとのご褒美！パンプキンパイを獲得！", reward: (player) => executeCommand(player, "give @s pumpkin_pie 4") };
    } else if (i % 3 === 0) {
        SUMMER_EVENT_REWARDS[i] = { name: "§6ジャック・オ・ランタンの素 ×1", msg: "§6秋といえばこれ！くり抜かれたカボチャを獲得！", reward: (player) => executeCommand(player, "give @s carved_pumpkin 1") };
    } else if (i % 2 === 0) {
        SUMMER_EVENT_REWARDS[i] = { name: "§a収穫された赤キノコ ×8", msg: "§a秋の味覚！赤キノコを獲得！", reward: (player) => executeCommand(player, "give @s red_mushroom 8") };
    } else {
        SUMMER_EVENT_REWARDS[i] = { name: "金インゴット ×3", msg: "実りの秋！金インゴットを獲得！", reward: (player) => executeCommand(player, "give @s gold_ingot 3") };
    }
}


// ==========================================
//  各ログインボーナスの最大日数と報酬処理の定義
// ==========================================
const STARTER_MAX_DAYS = 30;
const CELEBRATE_MAX_DAYS = 60;
const SUMMER_MAX_DAYS = 60;

//  ① 初心者スターター報酬 (30日)
function giveStarterReward(player, day) {
    if (day === 30) {
        addMoney(player, 5000);
        player.runCommand("give @s diamond 2");
        player.runCommand("give @s haruneko:gacha_ticket 3");
    } else if (day === 10 || day === 20) {
        addMoney(player, 1000);
        player.runCommand("give @s iron_ingot 4");
        player.runCommand("give @s haruneko:gacha_ticket 1");
    } else {
        addMoney(player, 300);
        player.runCommand("give @s cooked_chicken 4");
        player.runCommand("give @s torch 8");
    }
}

//  ② 公開記念ログボ報酬 (60日)
function giveCelebrateReward(player, day) {
    if (day === 60) {
        addMoney(player, 10000);
        player.runCommand("give @s shulker_box 1");
        player.runCommand("give @s haruneko:gacha_ticket 5");
    } else if (day === 15 || day === 30 || day === 45) {
        addMoney(player, 2000);
        player.runCommand("give @s gold_ingot 2");
        player.runCommand("give @s haruneko:gacha_ticket 2");
    } else {
        addMoney(player, 500);
        player.runCommand("give @s cooked_beef 4");
        player.runCommand("give @s firework_rocket 4");
    }
}

//  ③ 秋イベントログボ報酬 (60日)
function giveSummerReward(player, day) {
    if (day === 60) player.runCommand("give @s haruneko:halloweenscythe 1");
    else if (day === 59) player.runCommand("give @s haruneko:momiji_ougi 1");
    else if (day === 40) player.runCommand("give @s totem_of_undying 1"); // 不死のトーテム
    else if (day % 10 === 0) player.runCommand("give @s campfire 2"); // 焚き火
    else if (day % 5 === 0) player.runCommand("give @s pumpkin_pie 4"); // パンプキンパイ
    else if (day % 3 === 0) player.runCommand("give @s carved_pumpkin 1"); // くり抜かれたカボチャ
    else if (day % 2 === 0) player.runCommand("give @s red_mushroom 8"); // 赤キノコ
    else player.runCommand("give @s gold_ingot 3"); // 金インゴット
}


// ==========================================
//  メインのログインボーナス画面
// ==========================================
export function show_bonus_menu(player) {
    const todayStr = getRealDateString();
    
    // すべての名前空間付きデータを取得
    const lastClaimDate = player.getDynamicProperty("haruneko:last_claim_date") ?? "";
    const starterStreak = player.getDynamicProperty("haruneko:starter_streak") ?? 0;
    const celebrateStreak = player.getDynamicProperty("haruneko:celebrate_streak") ?? 0;
    const summerStreak = player.getDynamicProperty("haruneko:summer_streak") ?? 0;
    
    const isAlreadyClaimed = (lastClaimDate === todayStr);
    
    // 全て完走しているかチェック
    const isAllCompleted = (starterStreak >= STARTER_MAX_DAYS && celebrateStreak >= CELEBRATE_MAX_DAYS && summerStreak >= SUMMER_MAX_DAYS);

    const form = new ActionFormData();
    form.title("§e べっけいサーバー ログボ ");

    let bodyText = `本日判定の日付: §f${todayStr}\n\n`;
    bodyText += `【通常ログボ】\n状態: ${isAlreadyClaimed ? "§c受取済み" : "§a受取可能"}\n報酬: ガチャチケット ×1\n\n`;
    
    //  1. 初心者スターターの表示
    bodyText += `【 初心者スターター】\n`;
    bodyText += `現在の進捗: §e[${starterStreak} / ${STARTER_MAX_DAYS}] 日§r\n`;
    if (starterStreak >= STARTER_MAX_DAYS) {
        bodyText += `状態: §dコンプリート！卒業おめでとう！\n\n`;
    } else {
        bodyText += `状態: ${isAlreadyClaimed ? "§c本日は受取済み" : "§aセットで進捗＋1！"}\n\n`;
    }

    //  2. 公開記念の表示
    bodyText += `【 公開おめでとうログボ】\n`;
    bodyText += `現在の進捗: §e[${celebrateStreak} / ${CELEBRATE_MAX_DAYS}] 日§r\n`;
    if (celebrateStreak >= CELEBRATE_MAX_DAYS) {
        bodyText += `状態: §d60日間コンプリート！感謝！\n\n`;
    } else {
        bodyText += `状態: ${isAlreadyClaimed ? "§c本日は受取済み" : "§aセットで進捗＋1！"}\n\n`;
    }

    //  3. 夏イベントスタンプの表示
    bodyText += `【 秋イベントスタンプカード】\n`;
    bodyText += `現在の進捗: §e[${summerStreak} / ${SUMMER_MAX_DAYS}] 日§r\n`;
    if (summerStreak >= SUMMER_MAX_DAYS) {
        bodyText += `状態: §d全日程コンプリート！`;
    } else {
        const nextDay = summerStreak + 1;
        bodyText += `次回( ${nextDay}日目 )の報酬: ${SUMMER_EVENT_REWARDS[nextDay].name}\n`;
        bodyText += `状態: ${isAlreadyClaimed ? "§c本日は受取済み" : "§aセットで進捗＋1！"}`;
    }

    form.body(bodyText);

    // ボタンの出し分け
    if (isAlreadyClaimed) {
        form.button("§c本日は受取済みです\n§8また明日お越しください");
    } else if (isAllCompleted) {
        form.button("全ログインボーナス完走！\n§8ありがとうございました！");
    } else {
        form.button(`§【ボーナスをまとめて受取】\n§dすべてのログボ進捗が同時に＋1！`);
    }

    form.button("§【ログボスタンプ一覧を見る】\n全3種類の報酬リストを確認する");

    form.show(player).then((response) => {
        if (response.canceled) return;

        // 一覧を見る画面へ移動
        if (response.selection === 1 || (isAlreadyClaimed && response.selection === 1) || (isAllCompleted && response.selection === 1)) {
            show_reward_list(player, starterStreak, celebrateStreak, summerStreak);
            return;
        }

        if (isAlreadyClaimed || isAllCompleted) return;

        try {
            // 0. 通常ログボの配布
            REGULAR_REWARD.reward(player);
            player.sendMessage(REGULAR_REWARD.message);

            // 1. 初心者スターターログボの配布
            if (starterStreak < STARTER_MAX_DAYS) {
                const targetDay = starterStreak + 1;
                giveStarterReward(player, targetDay);
                player.sendMessage(`§e[初心者] ${targetDay}日目の報酬を獲得しました。`);
                player.setDynamicProperty("haruneko:starter_streak", targetDay);
            }

            // 2. 公開記念ログボの配布
            if (celebrateStreak < CELEBRATE_MAX_DAYS) {
                const targetDay = celebrateStreak + 1;
                giveCelebrateReward(player, targetDay);
                player.sendMessage(`§e[公開記念] ${targetDay}日目の報酬を獲得しました。`);
                player.setDynamicProperty("haruneko:celebrate_streak", targetDay);
            }

            // 3. 夏イベントログボの配布
            if (summerStreak < SUMMER_MAX_DAYS) {
                const targetDay = summerStreak + 1;
                giveSummerReward(player, targetDay);
                player.sendMessage(`§e[秋ログボ] ${targetDay}日目：${SUMMER_EVENT_REWARDS[targetDay].msg}`);
                player.setDynamicProperty("haruneko:summer_streak", targetDay);
            }

            // 日付をロック
            player.setDynamicProperty("haruneko:last_claim_date", String(todayStr));
            
            executeCommand(player, "playsound random.levelup @s");
            executeCommand(player, "particle minecraft:villager_happy ~ ~1 ~");
        } catch (error) {
            player.sendMessage("§cエラー：報酬の配布に失敗しました。");
            console.error(error);
        }
    });
}

//  進捗一覧を表示するサブ画面（通常日の具体的な中身がパッと見える修正版）
function show_reward_list(player, starterStreak, celebrateStreak, summerStreak) {
    const listForm = new ActionFormData();
    listForm.title("§ ログボスタンプ進捗一覧 ");

    // ---  ① 初心者スターターのリスト ---
    let listText = `【 初心者スターター進捗】: §e${starterStreak} / 30 日§r\n`;
    for (let i = 1; i <= 30; i++) {
        const check = i <= starterStreak ? "§a[済]" : "[未]";
        let type = "300¥ + 焼き鳥4 + 松明8"; // 通常日の中身
        if (i === 30) type = "5,000¥ + ダイヤ2 + ガチャチケ3";
        else if (i === 10 || i === 20) type = "1,000¥ + 鉄4 + ガチャチケ1";
        listText += `${check} ${i}日目: ${type}\n`;
    }

    listText += `\n--------------------------------\n\n`;

    // ---  ② 公開記念ログボのリスト ---
    let listText2 = `【 公開記念ログボ進捗】: §e${celebrateStreak} / 60 日§r\n`;
    for (let j = 1; j <= 60; j++) {
        const check = j <= celebrateStreak ? "§a[済]" : "[未]";
        let type = "500¥ + ステーキ4 + 花火4"; // 通常日の中身
        if (j === 60) type = "10,000¥ + シュルカー箱 + ガチャチケ5";
        else if (j === 15 || j === 30 || j === 45) type = "2,000¥ + 金2 + ガチャチケ2";
        listText2 += `${check} ${j}日目: ${type}\n`;
    }

    // ---  ③ 夏ログボのリスト（既存の動きを維持） ---
    let listText3 = `\n--------------------------------\n\n`;
    listText3 += `【秋ログボスタンプ進捗】: §e${summerStreak} / 60 日§r\n`;
    for (let k = 1; k <= 60; k++) {
        const check = k <= summerStreak ? "§a[済]" : "[未]";
        let dayText = `${check} ${k}日目: ${SUMMER_EVENT_REWARDS[k].name}`;
        if (k === 40 || k === 60) dayText += " 注目!";
        listText3 += dayText + "\n";
    }

    listForm.body(listText + listText2 + listText3);
    listForm.button("§◀ メニューに戻る");

    listForm.show(player).then((res) => {
        if (!res.canceled) {
            show_bonus_menu(player);
        }
    });
}

// ==========================================
//  ④ テスト・開発用デバッグコマンド (最新仕様・3大ログボ完全対応版)
// ==========================================
system.afterEvents.scriptEventReceive.subscribe((event) => {
    const { id, message, sourceEntity } = event;

    if (!sourceEntity || sourceEntity.typeId !== "minecraft:player") return;
    const player = sourceEntity;
    const arg = message?.trim().toLowerCase();

    // 1. 一括全受け取りコマンド（ラグ皆無・全種類報酬一括取得版）
    if (id === "login_bonus:all") {
        // ---  夏イベントの一括受け取り ---
        if (arg === "summer") {
            const currentStreak = player.getDynamicProperty("haruneko:summer_streak") ?? 0;
            if (currentStreak >= 60) { player.sendMessage("§c[デバッグ] 既に秋イベントは60日まで完了しています。"); return; }

            let scytheCount = 0; let ougiCount = 0; let totemCount = 0; let campfireCount = 0; let pieCount = 0; let pumpkinCount = 0; let mushroomCount = 0; let goldCount = 0;

            for (let i = currentStreak + 1; i <= 60; i++) {
                if (i === 60) scytheCount += 1; // 60日目: ハロウィンサイズ
                else if (i === 59) ougiCount += 1; // 59日目: もみじ扇
                else if (i === 40) totemCount += 1; // 40日目: 不死のトーテム
                else if (i % 10 === 0) campfireCount += 2; // 10日ごと: 焚き火 ×2
                else if (i % 5 === 0) pieCount += 4; // 5日ごと: パンプキンパイ ×4
                else if (i % 3 === 0) pumpkinCount += 1; // 3日ごと: くり抜かれたカボチャ ×1
                else if (i % 2 === 0) mushroomCount += 8; // 2日ごと: 赤キノコ ×8
                else goldCount += 3; // その他: 金インゴット ×3
            }
            
            if (scytheCount > 0) executeCommand(player, `give @s haruneko:halloween_scythe ${scytheCount}`);
            if (ougiCount > 0) executeCommand(player, `give @s haruneko:momiji_ougi ${ougiCount}`);
            if (totemCount > 0) executeCommand(player, `give @s totem_of_undying ${totemCount}`);
            if (campfireCount > 0) executeCommand(player, `give @s campfire ${campfireCount}`);
            if (pieCount > 0) executeCommand(player, `give @s pumpkin_pie ${pieCount}`);
            if (pumpkinCount > 0) executeCommand(player, `give @s carved_pumpkin ${pumpkinCount}`);
            if (mushroomCount > 0) executeCommand(player, `give @s red_mushroom ${mushroomCount}`);
            if (goldCount > 0) executeCommand(player, `give @s gold_ingot ${goldCount}`);
            
            player.setDynamicProperty("haruneko:summer_streak", 60);
            player.sendMessage("§a[デバッグ] 秋イベント(60日分)の未受取報酬を一括配布しました！");

        // ---  初心者スターターの一括受け取り ---
        } else if (arg === "starter") {
            const currentStreak = player.getDynamicProperty("haruneko:starter_streak") ?? 0;
            if (currentStreak >= 30) { player.sendMessage("§c[デバッグ] 既に初心者スターターは30日まで完了しています。"); return; }

            let totalMoney = 0; let chickenCount = 0; let torchCount = 0; let ironCount = 0; let ticketCount = 0; let diamondCount = 0;
            for (let i = currentStreak + 1; i <= 30; i++) {
                if (i === 30) { totalMoney += 5000; diamondCount += 2; ticketCount += 3; }
                else if (i === 10 || i === 20) { totalMoney += 1000; ironCount += 4; ticketCount += 1; }
                else { totalMoney += 300; chickenCount += 4; torchCount += 8; }
            }
            if (totalMoney > 0) addMoney(player, totalMoney);
            if (diamondCount > 0) executeCommand(player, `give @s diamond ${diamondCount}`);
            if (ticketCount > 0) executeCommand(player, `give @s haruneko:gacha_ticket ${ticketCount}`);
            if (ironCount > 0) executeCommand(player, `give @s iron_ingot ${ironCount}`);
            if (chickenCount > 0) executeCommand(player, `give @s cooked_chicken ${chickenCount}`);
            if (torchCount > 0) executeCommand(player, `give @s torch ${torchCount}`);

            player.setDynamicProperty("haruneko:starter_streak", 30);
            player.sendMessage("§a[デバッグ] 初心者スターター(30日分)の未受取報酬を一括配布しました！");

        // ---  公開記念ログボの一括受け取り ---
        } else if (arg === "celebrate") {
            const currentStreak = player.getDynamicProperty("haruneko:celebrate_streak") ?? 0;
            if (currentStreak >= 60) { player.sendMessage("§c[デバッグ] 既に公開記念ログボは60日まで完了しています。"); return; }

            let totalMoney = 0; let beefCount = 0; let rocketCount = 0; let goldCount = 0; let ticketCount = 0; let boxCount = 0;
            for (let i = currentStreak + 1; i <= 60; i++) {
                if (i === 60) { totalMoney += 10000; boxCount += 1; ticketCount += 5; }
                else if (i === 15 || i === 30 || i === 45) { totalMoney += 2000; goldCount += 2; ticketCount += 2; }
                else { totalMoney += 500; beefCount += 4; rocketCount += 4; }
            }
            if (totalMoney > 0) addMoney(player, totalMoney);
            if (boxCount > 0) executeCommand(player, `give @s shulker_box ${boxCount}`);
            if (ticketCount > 0) executeCommand(player, `give @s haruneko:gacha_ticket ${ticketCount}`);
            if (goldCount > 0) executeCommand(player, `give @s gold_ingot ${goldCount}`);
            if (beefCount > 0) executeCommand(player, `give @s cooked_beef ${beefCount}`);
            if (rocketCount > 0) executeCommand(player, `give @s firework_rocket ${rocketCount}`);

            player.setDynamicProperty("haruneko:celebrate_streak", 60);
            player.sendMessage("§a[デバッグ] 公開記念ログボ(60日分)の未受取報酬を一括配布しました！");

        } else if (arg === "regular") {
            REGULAR_REWARD.reward(player);
            player.sendMessage("§a[デバッグ] 通常ログインボーナス報酬(ガチャ券)を付与しました。");
        } else {
            player.sendMessage("§c使用方法: /scriptevent login_bonus:all [regular | starter | celebrate | summer]");
        }
    }

    // 2. 進捗初期化コマンド
    if (id === "login_bonus:reset") {
        if (arg === "starter") {
            player.setDynamicProperty("haruneko:starter_streak", 0);
            player.sendMessage("§e[デバッグ] 初心者スターターのスタンプ進捗を 0日 にリセットしました。");
        } else if (arg === "celebrate") {
            player.setDynamicProperty("haruneko:celebrate_streak", 0);
            player.sendMessage("§e[デバッグ] 公開記念ログボのスタンプ進捗を 0日 にリセットしました。");
        } else if (arg === "summer") {
            player.setDynamicProperty("haruneko:summer_streak", 0);
            player.sendMessage("§e[デバッグ] 秋イベントのスタンプ進捗を 0日 にリセットしました。");
        } else if (arg === "all") {
            player.setDynamicProperty("haruneko:starter_streak", 0);
            player.setDynamicProperty("haruneko:celebrate_streak", 0);
            player.setDynamicProperty("haruneko:summer_streak", 0);
            player.setDynamicProperty("haruneko:last_claim_date", "");
            player.sendMessage("§e[デバッグ] すべてのログボ進捗と受取履歴を完全に初期化しました。");
        } else {
            player.sendMessage("§c使用方法: /scriptevent login_bonus:reset [starter | celebrate | summer | all]");
        }
    }

    // 3. 当日の受取フラグ解除コマンド (共通)
    if (id === "login_bonus:dayreset") {
        player.setDynamicProperty("haruneko:last_claim_date", "");
        player.sendMessage("§e[デバッグ] 本日のログインボーナス受取フラグを解除しました。");
    }
});


// ---  ⑤ 公式ショップメニュー ---
export function show_shop_menu(player) {
    const form = new ui.ActionFormData();
    form.title("公式ショップ");
    form.body("何をしますか？");
    form.button("アイテムを買う");
    form.button("アイテムを売る");

    form.show(player).then((response) => {
        if (response.canceled) return;

        if (response.selection === 0) {
            show_buy_menu(player); 
        } else if (response.selection === 1) {
            show_sell_menu(player); 
        }
    });
}

// ==========================================
//  ショップのアイテム設定（価格変動対応版）
// ==========================================
export const SHOP_ITEMS = [
    // ---  国土開発・インフラ（買うほど高騰） ---
    { id: "minecraft:shulker_box", name: "§dシュルカーボックス", basePrice: 10000, currentPrice: 10000, tradedVolume: 0, mode: "BUY" },
    { id: "minecraft:ender_chest", name: "§5エンダーチェスト", basePrice: 25000, currentPrice: 25000, tradedVolume: 0, mode: "BUY" },
    { id: "minecraft:sponge", name: "§e吸水スポンジ", basePrice: 2000, currentPrice: 2000, tradedVolume: 0, mode: "BUY" },
];

// 取引する個数の最大値
const MAX_TRADE_LIMIT = 99999999999999999;

// ==========================================
//  価格変動 ＆ ワールド自動保存システム
// ==========================================
// ==========================================
//  超本格・リアルタイム需要供給変動システム
// ==========================================
const VOLATILITY_FACTOR = 1000; // 数値を小さくすると、数個の売買で大暴落・大高騰します
const MAX_PRICE_MULTIPLIER = 5.0; // 本来の価格の最大5倍まで高騰
const MIN_PRICE_MULTIPLIER = 0.1; // 本来の価格の最小0.1倍（10%）まで暴落

/**
 * 内部用：取引量（1個分）から「その時点の単価」をシミュレートする関数
 */
function simulateSinglePrice(item, simulatedVolume) {
    const multiplier = Math.exp(simulatedVolume / VOLATILITY_FACTOR);
    const finalMultiplier = Math.max(MIN_PRICE_MULTIPLIER, Math.min(MAX_PRICE_MULTIPLIER, multiplier));
    return Math.round(item.basePrice * finalMultiplier * 100) / 100;
}

/**
 * 【超重要】1個ずつの変動をすべて合計して「合計金額」を計算する関数
 * これにより「まとめて売ると途中で大暴落して損する」リアルな経済になります！
 */
export function calculateBulkPrice(item, amount, type) {
    let totalPrice = 0;
    let tempVolume = item.tradedVolume;

    for (let i = 0; i < amount; i++) {
        if (type === "BUY") {
            // 買うときは、1個買うごとに取引量がプラス（高騰）していく
            tempVolume += 1;
            totalPrice += simulateSinglePrice(item, tempVolume);
        } else if (type === "SELL") {
            // 売るときは、1個売るごとに取引量がマイナス（暴落）していく
            tempVolume -= 1;
            totalPrice += simulateSinglePrice(item, tempVolume);
        }
    }
    return Math.round(totalPrice * 100) / 100;
}

/**
 * 取引が成立した後に、価格データを確定させてセーブデータに保存する関数
 */
export function finalizeTradePrice(item, amount, type) {
    if (type === "BUY") item.tradedVolume += amount;
    else if (type === "SELL") item.tradedVolume -= amount;

    // 現在の最新の単価を決定
    item.currentPrice = simulateSinglePrice(item, item.tradedVolume);

    // セーブデータ（DynamicProperty）に自動保存
    world.setDynamicProperty(`shop_v_${item.id}`, item.tradedVolume);
}

// ---  ワールド起動時のデータ自動ロード処理 ---
system.runTimeout(() => {
    for (const item of SHOP_ITEMS) {
        const savedVolume = world.getDynamicProperty(`shop_v_${item.id}`);
        item.tradedVolume = savedVolume !== undefined ? savedVolume : 0;
        item.currentPrice = simulateSinglePrice(item, item.tradedVolume);
    }
}, 40);

// ---  実行ファイル（scriptevent）から呼ばれる管理用関数群 ---
export function setEconomyVolume(itemId, volume) {
    const item = SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return null;

    item.tradedVolume = volume;
    item.currentPrice = simulateSinglePrice(item, item.tradedVolume);
    world.setDynamicProperty(`shop_v_${item.id}`, item.tradedVolume);
    return item;
}

export function resetAllEconomy() {
    for (const item of SHOP_ITEMS) {
        item.tradedVolume = 0;
        item.currentPrice = item.basePrice;
        world.setDynamicProperty(`shop_v_${item.id}`, 0);
    }
}
// ==========================================
//  購入メニュー（メイン）
// ==========================================
export function show_buy_menu(player) {
    const form = new ui.ActionFormData();
    form.title("ショップ：購入");
    form.body(`所持金: ${getMoney(player)} ¥\n購入したいアイテムを選んでください。`);

    const buyableItems = SHOP_ITEMS.filter(item => item.mode !== "SELL");

    for (const item of buyableItems) {
        // currentPrice を表示
        form.button(`${item.name}を買う\n§81個あたり: ${item.currentPrice} ¥`);
    }

    form.show(player).then((response) => {
        if (response.canceled) return;
        show_trade_amount_menu(player, buyableItems[response.selection], "BUY");
    });
}

// ==========================================
//  売却メニュー（メイン）
// ==========================================
export function show_sell_menu(player) {
    const form = new ui.ActionFormData();
    form.title("ショップ：売却");
    form.body(`所持金: ${getMoney(player)} ¥\n売却したいアイテムを選んでください。`);

    const sellableItems = SHOP_ITEMS.filter(item => item.mode !== "BUY");

    for (const item of sellableItems) {
        // currentPrice を表示
        form.button(`${item.name}を売る\n§81個あたり: ${item.currentPrice} ¥`);
    }

    form.show(player).then((response) => {
        if (response.canceled) return;
        show_trade_amount_menu(player, sellableItems[response.selection], "SELL");
    });
}

// ==========================================
//  個数選択メニュー（スライダー式）
// ==========================================
export function show_trade_amount_menu(player, item, type) {
    const currentMoney = getMoney(player);
    const itemInventoryCount = getItemCount(player, item.id);
    const isBuy = type === "BUY";

    // 変動後の現在価格を使用
    const activePrice = item.currentPrice;

    let maxLimit = MAX_TRADE_LIMIT;

    if (isBuy) {
        const maxAffordable = Math.floor(currentMoney / activePrice);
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

    const form = new ui.ModalFormData();
    form.title(`${item.name}${isBuy ? "購入" : "売却"}：個数選択`);

    form.textField(
        `現在の所持金: ${currentMoney} ¥\n${item.name}の所持数: ${itemInventoryCount} 個\n単価: 1個あたり ${activePrice} ¥\n\n下のスライダーで個数を指定してください。`,
        ""
    );

    form.slider("取引する個数", 1, maxLimit);

    form.show(player).then((response) => {
        if (response.canceled) return;

        const [_, countVal] = response.formValues;
        const selectedAmount = Math.floor(countVal);

        // 【修正箇所】売られた個数によってリアルタイムに変動する「合計金額」を計算！
        const totalPrice = calculateBulkPrice(item, selectedAmount, type);

        if (isBuy) {
            if (currentMoney < totalPrice) {
                player.sendMessage(`§cお金が足りません！売買による高騰を含め、 ${selectedAmount} 個買うには ${totalPrice} ¥ 必要です。(所持金: ${currentMoney} ¥)`);
                return;
            }
            addMoney(player, -totalPrice);
            player.runCommand(`give @s ${item.id} ${selectedAmount}`);
            
            // 価格データの確定と自動セーブ
            finalizeTradePrice(item, selectedAmount, "BUY");

            player.sendMessage(`§a${item.name}を ${selectedAmount} 個を合計 ${totalPrice} ¥ で購入しました！`);
            player.sendMessage(`§7[経済変動] 現在の単価は §e${item.currentPrice} ¥ §7に高騰しました。`);
            player.runCommand("playsound random.levelup @s ~ ~ ~ 1 1.5");
        } else {
            const req = [{ id: item.id, amount: selectedAmount }];
            if (checkAndConsumeItems(player, req)) {
                addMoney(player, totalPrice);
                
                // 価格データの確定と自動セーブ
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
// ==========================================
//  経済管理用 scriptevent コマンドシステム
// ==========================================

system.afterEvents.scriptEventReceive.subscribe((event) => {
    const { id, message, sourceEntity } = event;

    // 1 /scriptevent shop:economy reset (全商品の価格リセット)
    if (id === "shop:economy" && message === "reset") {
        resetAllEconomy();
        world.sendMessage("§e[経済ニュース] 国際市場が安定し、すべての商品価格が基準値に戻りました。");
        return;
    }

    // 2 /scriptevent shop:economy set <アイテムID> <数値> (指定アイテムの取引量調整)
    if (id === "shop:economy" && message.startsWith("set ")) {
        // メッセージから「アイテムID」と「取引量(数値)」を切り出す
        const args = message.split(" ");
        if (args.length < 3) {
            if (sourceEntity) sourceEntity.sendMessage("§c[エラー] 引数が足りません。書式: /scriptevent shop:economy set <アイテムID> <数値>");
            return;
        }

        const itemId = args[1];
        const volumeStr = args[2];
        const volume = parseInt(volumeStr, 10);

        if (isNaN(volume)) {
            if (sourceEntity) sourceEntity.sendMessage("§c[エラー] 数値の指定が不正です。");
            return;
        }

        // 経済データを適用
        const updatedItem = setEconomyVolume(itemId, volume);

        if (updatedItem) {
            // 特殊記号 "§s" とヤギの角笛などのアイコン化用記号 "団" などの代わりとして、
            // バニラで一般的に使われるニュースチャット用の記号（ や  など）または指定の §s を再現
            // ※ここでは画像テキスト通りの見た目を文字コードで再現しています
            world.sendMessage(`§s[経済ニュース] §f[${updatedItem.name}§f]の取引量が調整され、現在価格が §e[${updatedItem.currentPrice}] ¥ §fになりました。`);
        } else {
            if (sourceEntity) sourceEntity.sendMessage(`§c[エラー] アイテムID 「${itemId}」 がショップ設定に見つかりません。`);
        }
        return;
    }

    // 3 /scriptevent shop:init_economy (ワールド起動時の手動読み込み)
    // ※すでに「system.runTimeout」で自動ロードされる処理がありますが、コマンドでも実行できるように実装しています
    if (id === "shop:init_economy") {
        for (const item of SHOP_ITEMS) {
            const savedVolume = world.getDynamicProperty(`shop_v_${item.id}`);
            item.tradedVolume = savedVolume !== undefined ? savedVolume : 0;
            item.currentPrice = simulateSinglePrice(item, item.tradedVolume);
        }
        // 画面表示なしの仕様のため、実行した管理者(sourceEntity)にのみ完了通知を送信します
        if (sourceEntity) {
            sourceEntity.sendMessage("§g[システム] 前回の価格セーブデータを裏で自動読み込みしました。");
        }
        return;
    }
});

// ==========================================
//  実行ファイル（scriptevent）から呼び出す用の仲介関数
// ==========================================
/**
 * 管理者コマンドから直接、特定のアイテムの取引量を上書きして価格を再計算する関数
 */
export function updateItemPriceDirect(item, volume) {
    item.tradedVolume = volume;
    
    const VOLATILITY_FACTOR = 500; 
    const MAX_PRICE_MULTIPLIER = 5.0;
    const MIN_PRICE_MULTIPLIER = 0.1;

    const multiplier = Math.exp(item.tradedVolume / VOLATILITY_FACTOR);
    const finalMultiplier = Math.max(MIN_PRICE_MULTIPLIER, Math.min(MAX_PRICE_MULTIPLIER, multiplier));
    
    item.currentPrice = Math.round(item.basePrice * finalMultiplier * 100) / 100;
}
/**
 * 受注されたクエストを掲示板から外し、新しい別のクエストを1つ補充する関数
 */
export function replaceAcceptedQuest(acceptedQuestId) {
    let boardQuests = getBoardQuests();
    
    // 受注されたクエストが掲示板に存在しなければ何もしない
    if (!boardQuests.includes(acceptedQuestId)) return;

    // 掲示板から該当クエストを削除（2枠になる）
    boardQuests = boardQuests.filter(id => id !== acceptedQuestId);

    // 20個のプールから、現在掲示板に残っている2枠「以外」の候補を選出
    const availablePool = Object.keys(QUEST_POOL).filter(id => !boardQuests.includes(id));

    if (availablePool.length > 0) {
        // 残り物からランダムで1つ抽選して補充（3枠に戻る）
        const randomIndex = Math.floor(Math.random() * availablePool.length);
        boardQuests.push(availablePool[randomIndex]);
    }

    // 更新された掲示板データを保存
    world.setDynamicProperty("board_quests", JSON.stringify(boardQuests));
}

/**
 * プレイヤーに報酬アイテムを付与する関数
 */
export function giveQuestReward(player, rewardId, amount) {
    const invComponent = player.getComponent("minecraft:inventory") || player.getComponent("inventory");
    const container = invComponent?.container;
    if (!container) return;
    
    const rewardItem = new ItemStack(rewardId, amount);
    container.addItem(rewardItem);
}

// --- プレイヤー出品おつかいの管理ロジック ---

export function getPlayerQuests() {
    const json = world.getDynamicProperty("player_quests");
    return json ? JSON.parse(json) : {};
}

/**
 * 特定のプレイヤーが現在何個出品しているかを数える関数（最大3個制限用）
 */
export function getPlayerQuestCount(playerName) {
    const quests = getPlayerQuests();
    let count = 0;
    for (const key in quests) {
        if (quests[key].creator === playerName) {
            count++;
        }
    }
    return count;
}

export function addPlayerQuest(creatorName, targetId, targetAmount, targetText, rewardId, rewardAmount, rewardText) {
    const quests = getPlayerQuests();
    const id = `p_quest_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    quests[id] = {
        id: id,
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

export function removePlayerQuest(questId) {
    const quests = getPlayerQuests();
    if (quests[questId]) {
        delete quests[questId];
        world.setDynamicProperty("player_quests", JSON.stringify(quests));
        return true;
    }
    return false;
}

// --- システム掲示板の更新ロジック ---

export function getBoardQuests() {
    const json = world.getDynamicProperty("board_quests");
    return json ? JSON.parse(json) : [];
}

export function updateBoardIfNeeded() {
    const now = Date.now();
    const nextUpdate = world.getDynamicProperty("next_board_update") || 0;

    if (now >= nextUpdate) {
        refreshAllBoardQuests();
        return true;
    }
    return false;
}

/**
 * 【管理者用にも連動】掲示板の3枠を完全に新しく作り直す関数
 */
export function refreshAllBoardQuests() {
    const poolKeys = Object.keys(QUEST_POOL);
    const selected = [];
    while (selected.length < 3 && poolKeys.length > 0) {
        const randomIndex = Math.floor(Math.random() * poolKeys.length);
        selected.push(poolKeys.splice(randomIndex, 1)[0]);
    }
    world.setDynamicProperty("board_quests", JSON.stringify(selected));
    world.setDynamicProperty("next_board_update", Date.now() + (10 * 60 * 1000));
}

export function getNextUpdateTime() {
    const nextUpdate = world.getDynamicProperty("next_board_update") || 0;
    const remaining = Math.max(0, Math.floor((nextUpdate - Date.now()) / 1000));
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    return `${mins}分 ${secs}秒`;
}

// 20秒（400タイマー）ごとに、掲示板の更新時間（10分）が来たかチェックする
system.runInterval(() => {
    updateBoardIfNeeded();
}, 20);


// --- 【新規追加】通販サイト（マーケット）の管理ロジック ---

/**
 * プレイヤーのインベントリから特定のアイテムを指定個数、安全に消費する関数
 */
export function consumeQuestItem(player, itemId, amount) {
    const invComponent = player.getComponent("minecraft:inventory") || player.getComponent("inventory");
    const container = invComponent?.container;
    if (!container) return false;

    let targetName = itemId.toLowerCase().trim();
    if (targetName.includes(":")) {
        targetName = targetName.split(":")[1];
    }

    let totalCount = 0;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId) {
            let currentName = item.typeId.toLowerCase();
            if (currentName.includes(":")) {
                currentName = currentName.split(":")[1];
            }
            if (currentName === targetName) {
                totalCount += item.amount;
            }
        }
    }

    if (totalCount < amount) return false;

    let remainingToRemove = amount;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId) {
            let currentName = item.typeId.toLowerCase();
            if (currentName.includes(":")) {
                currentName = currentName.split(":")[1];
            }
            if (currentName === targetName) {
                if (item.amount > remainingToRemove) {
                    item.amount -= remainingToRemove;
                    container.setItem(i, item);
                    remainingToRemove = 0;
                    break;
                } else {
                    remainingToRemove -= item.amount;
                    container.setItem(i, null);
                    if (remainingToRemove <= 0) break;
                }
            }
        }
    }
    return true;
}

// ---  ネット通販（マーケット）のデータ管理ロジック ---

export function getMarketItems() {
    const json = world.getDynamicProperty("market_items");
    return json ? JSON.parse(json) : {};
}

export function getMarketItemCount(playerName) {
    const items = getMarketItems();
    let count = 0;
    for (const key in items) {
        if (items[key].seller === playerName) {
            count++;
        }
    }
    return count;
}

export function addMarketItem(sellerName, itemTypeId, amount, displayName, price) {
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

export function removeMarketItem(itemId) {
    const items = getMarketItems();
    if (items[itemId]) {
        delete items[itemId];
        world.setDynamicProperty("market_items", JSON.stringify(items));
        return true;
    }
    return false;
}

/**
 * アイテムのIDから日本語名を自動生成する関数
 */
export function getLocalizedItemName(itemTypeId) {
    let rawId = itemTypeId.toLowerCase().trim();
    if (rawId.includes(":")) {
        rawId = rawId.split(":")[1];
    }

    const jpDictionary = {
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

export function getActiveQuest(player) {
    return player.getDynamicProperty("active_quest");
}

export function setActiveQuest(player, questId) {
    player.setDynamicProperty("active_quest", questId);
}

export function clearActiveQuest(player) {
    player.setDynamicProperty("active_quest", undefined);
}

/**
 * 通販サイト（マーケット）のメインメニュー
 */
export function openMarketMainMenu(player) {
    const form = new ActionFormData();
    form.title("§l§bネット通販「マイカラン」");
    
    const myItemCount = getMarketItemCount(player.name);
    const myMoney = getMoney(player);
    
    form.body(`§7いつでもどこでも売り買いできるグローバルマーケットです。\n§7[あなたの出品数: ${myItemCount} / 10個]  [所持金: §6${myMoney}円§7]\n\n購入した商品はその場でインベントリに届きます。`);

    const displayKeys = [];

    form.button("§e 手持ちのアイテムを出品する\n§8売りたいアイテムをシステムに預けます");
    displayKeys.push({ id: "CREATE_SALE", type: "action" });

    const items = getMarketItems();
    const itemKeys = Object.keys(items);

    if (itemKeys.length === 0) {
        form.button("§e§l誰も出品してなくて草。砂漠かな？\n§f今ならあなたが「記念すべき最初の出品者」になれますよ！");
        displayKeys.push({ id: "EMPTY", type: "border" });
    } else {
        for (const key of itemKeys) {
            const marketItem = items[key];
            const prefix = (marketItem.seller === player.name) ? "§d【あなた】" : "§b";
            form.button(`${prefix}${marketItem.displayName} × ${marketItem.amount}個\n§e価格: §6${marketItem.price}円 §e 出品者: ${marketItem.seller}`);
            displayKeys.push({ id: key, type: "shop_item" });
        }
    }

    form.show(player).then((response) => {
        if (response.canceled) return;
        const selected = displayKeys[response.selection];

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

/**
 * 商品の詳細・購入確認画面
 */
export function openMarketDetailMenu(player, itemId, marketItem) {
    const form = new ActionFormData();
    form.title(`§l${marketItem.displayName}`);
    
    let bodyText = `【商品名】\n・${marketItem.displayName} × ${marketItem.amount}個\n\n` +
                   `【購入価格】\n・§6${marketItem.price} ¥§f\n\n` +
                   `【出品者】\n・${marketItem.seller}`;
    form.body(bodyText);

    // 引数の名前を「player」に統一したため、ここでの player.name 判定が正常に動くようになります
    if (marketItem.seller === player.name) {
        form.button("§cこの出品を取り下げる\n§8アイテムが手元に返却されます");
        form.button("§8戻る");
    } else {
        form.button("§aこの商品を購入する\n§8口座残高から支払って引き取ります");
        form.button("§8戻る");
    }

    form.show(player).then((response) => {
        if (response.canceled) return;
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
                    sellerPlayer.sendMessage(`§a 売上金として §6${marketItem.price}円§a が口座に直接振り込まれました。 (現在高: ${getMoney(sellerPlayer)}円)`);
                    sellerPlayer.playSound("random.levelup");
                } else {
                    const sellerSavedMoney = world.getDynamicProperty(`uncollected_sales_${marketItem.seller}`) || 0;
                    world.setDynamicProperty(`uncollected_sales_${marketItem.seller}`, sellerSavedMoney + marketItem.price);
                }

                removeMarketItem(itemId);

                player.runCommand(`title @s title §b購入完了！`);
                player.sendMessage(`§a[通販] ${marketItem.displayName} を §6${marketItem.price}¥§a で購入しました！ (残り残高: ${getMoney(player)}¥)`);
                player.playSound("random.levelup");
            }
        }
    });
}

/**
 * 商品を出品するための入力フォーム（2.0.0クラッシュ完全防止版）
 */
export function openCreateSaleForm(player) {
    const myItemCount = getMarketItemCount(player.name);
    if (myItemCount >= 10) {
        player.sendMessage("§c[出品エラー] あなたはすでに最大数の10個の商品を出品しています。これ以上登録できません。");
        player.playSound("note.bass");
        return;
    }

    const equippable = player.getComponent("minecraft:equippable") || player.getComponent("equippable");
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

    // server-ui: 2.0.0 環境で絶対にJSON破損（Rawtext: [null]）を起こさない、引数2つだけの安全なプレーン記述
    form.label(`【出品アイテム】 ${displayName} (${itemTypeId.replace("minecraft:", "")})`);
    form.slider(`売る個数 (あなたの手持ち最大: ${maxAmount}個)`, 1, maxAmount);
    form.textField("販売価格 (設定したい金額/円)", "100");

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        const [_, amountVal, priceStr] = response.formValues;
        
        const amount = parseInt(amountVal) || 1;
        const price = (priceStr === "" || priceStr === undefined) ? 100 : parseInt(priceStr);

        if (isNaN(price) || price <= 0) {
            player.sendMessage("§c[出品エラー] 販売価格には 1 以上の正しい整数を入力してください。");
            player.playSound("note.bass");
            return;
        }

        const depositSuccess = consumeQuestItem(player, itemTypeId, amount);
        if (!depositSuccess) {
            player.sendMessage(`§c[出品失敗] 出品しようとした [${displayName} × ${amount}個] が見つかりませんでした。`);
            player.playSound("note.bass");
            return;
        }

        addMarketItem(player.name, itemTypeId, amount, displayName, price);
        player.sendMessage(`§a[出品完了] 右手の「${displayName}」を ${amount}個 で出品しました！希望価格: §6${price}円`);
        player.playSound("random.levelup");
    });
}

export function openQuestMainMenu(player) {
    const form = new ActionFormData();
    form.title("§l§0おつかい総合掲示板");
    
    const activeQuestId = getActiveQuest(player);
    const timeLeft = getNextUpdateTime();
    const myQuestCount = getPlayerQuestCount(player.name); // 自分の現在の出品数を取得
    
    let bodyText = `§7[次更新まで: ${timeLeft}]\n`;
    bodyText += `§7[あなたの現在の出品数: ${myQuestCount} / 3個]\n\n`; // 出品数を可視化

    if (activeQuestId) {
        const isPlayerQuest = activeQuestId.startsWith("p_quest_");
        const currentQuest = isPlayerQuest ? getPlayerQuests()[activeQuestId] : QUEST_POOL[activeQuestId];
        if (currentQuest) {
            bodyText += `§e【現在進行中】 ${currentQuest.title}\n§7集めたら一番上の窓口ボタンから報告してください。`;
        }
    } else {
        bodyText += `システム依頼、または他のプレイヤーの依頼を受注できます。`;
    }
    form.body(bodyText);

    // 【最重要】ここより下でしか displayKeys は使えません
    const displayKeys = [];

    // 1. 進行中のクエストボタン
    if (activeQuestId) {
        const isPlayerQuest = activeQuestId.startsWith("p_quest_");
        const currentQuest = isPlayerQuest ? getPlayerQuests()[activeQuestId] : QUEST_POOL[activeQuestId];
        if (currentQuest) {
            form.button(`§6[進行中] ${currentQuest.title}\n§8ここを押して報告・辞退`);
            displayKeys.push({ id: activeQuestId, type: isPlayerQuest ? "player" : "system" });
        }
    }

    // 2. クエスト作成ボタン
    form.button("§d おつかいを掲示板に出す\n§8手持ちのアイテムで報酬と依頼を設定");
    displayKeys.push({ id: "CREATE_QUEST", type: "action" });

    // 3. 【プランB追加】保管庫ボタン
    const myStorage = getPlayerStorage(player.name);
    const hasItems = Object.keys(myStorage).length > 0;
    const storageColor = hasItems ? "§e" : "§0";
    const storageSub = hasItems ? "§6未受け取りのアイテムがあります！" : "§8おつかいの成果物を受け取ります";
    
    form.button(`${storageColor} おつかい成果物の受け取り箱\n${storageSub}`);
    displayKeys.push({ id: "OPEN_STORAGE", type: "action" });

    // 4. システムおつかい一覧
    const boardQuestKeys = getBoardQuests();
    for (const key of boardQuestKeys) {
        if (key === activeQuestId) continue;
        const quest = QUEST_POOL[key];
        if (!quest) continue;
        form.button(`§1${quest.title}\n§8【求】${quest.targetText} × ${quest.targetAmount}  【報】${quest.rewardText}`);
        displayKeys.push({ id: key, type: "system" });
    }

    // 5. 区切り線とプレイヤーおつかい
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
            form.button(`§a${quest.title}\n§8【求】${quest.targetText} × ${quest.targetAmount}  【報】${quest.rewardText}`);
            displayKeys.push({ id: key, type: "player" });
        }
    }

    // ボタン表示とクリック時の判定処理
    form.show(player).then((response) => {
        if (response.canceled) return;

        // 【ここが原因でした】ボタンを押した後に、最初にこの行で「selected」を定義します！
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

        // 保管庫UIを開く
        if (selected.id === "OPEN_STORAGE") {
            openStorageMenu(player);
            return;
        }

        const quest = selected.type === "player" ? pQuests[selected.id] : QUEST_POOL[selected.id];
        if (!quest) return;

        openQuestDetailMenu(player, selected.id, quest, selected.type);
    });
}

export function openQuestDetailMenu(player, questId, quest, type) {
    const form = new ActionFormData();
    form.title(`§l${quest.title}`);
    
    let info = `【依頼内容】\n${quest.description}\n\n` +
               `【必要アイテム】\n・${quest.targetText} × ${quest.targetAmount}\n\n` +
               `【報酬】\n・${quest.rewardText}`;
               
    if (type === "player") {
        info += `\n\n§7(依頼登録者: ${quest.creator})`;
    }
    form.body(info);

    const activeQuestId = getActiveQuest(player);

    if (activeQuestId === questId) {
        form.button("§2アイテムを渡して報告する");
        form.button("§4このクエストを辞退する");
        form.button("§8戻る");
    } else if (type === "player" && quest.creator === player.name) {
        form.button("§cこの依頼を掲示板から取り下げる");
        form.button("§8戻る");
    } else if (activeQuestId) {
        form.button("（他のクエストを進行中です）");
        form.button("§8戻る");
    } else {
        form.button("§1このクエストを受注する");
        form.button("§8戻る");
    }

    form.show(player).then((response) => {
        if (response.canceled) return;
        const selection = response.selection;

        if (activeQuestId === questId) {
            if (selection === 0) { // 報告する
                const success = consumeQuestItem(player, quest.targetId, quest.targetAmount);
                if (success) {
                    // 納品したプレイヤー（あなた）に報酬を渡す
                    giveQuestReward(player, quest.rewardId, quest.rewardAmount);
                    
                    // ==========================================
                    // 【修正】おつかい主にアイテムを送る（第4引数にquest.titleを追加）
                    // ==========================================
                    if (type === "player") {
                        giveQuestTargetToCreator(quest.creator, quest.targetId, quest.targetAmount, quest.title);
                    }

                    // 達成時の派手な演出（タイトル表示と緑のハッピーパーティクル）
                    player.runCommand(`title @s title §a おつかい達成 `);
                    player.runCommand(`title @s subtitle §e${quest.title}`);
                    player.runCommand(`particle minecraft:villager_happy ~ ~1 ~`);
                    player.playSound("random.levelup");
                    
                    clearActiveQuest(player);
                    if (type === "player") removePlayerQuest(questId);
                } else {
                    player.sendMessage(`§c[エラー] アイテムが足りません。 (${quest.targetText} が ${quest.targetAmount}個 必要です)`);
                    player.playSound("note.bass");
                }
            } else if (selection === 1) { // 辞退する
                clearActiveQuest(player);
                player.sendMessage(`§e[キャンセル] ${quest.title} を辞退しました。`);
                player.playSound("random.click");
            } else {
                openQuestMainMenu(player);
            }
        } 
        else if (type === "player" && quest.creator === player.name) {
            if (selection === 0) {
                giveQuestReward(player, quest.rewardId, quest.rewardAmount);
                removePlayerQuest(questId);
                player.sendMessage(`§e[取り下げ] 依頼を撤去し、預けていた報酬が返却されました。`);
                player.playSound("random.click");
            } else {
                openQuestMainMenu(player);
            }
        }
        else if (activeQuestId) {
            openQuestMainMenu(player);
        } 
        else {
            if (selection === 0) {
                setActiveQuest(player, questId);
                if (type === "system") {
                    replaceAcceptedQuest(questId);
                }
                player.sendMessage(`§b[クエスト受注] §e${quest.title}§f を引き受けました！アイテムを集めましょう。`);
                player.playSound("armor.equip_chain");
            } else {
                openQuestMainMenu(player);
            }
        }
    });
}

export function openCreateQuestForm(player) {
    // 【機能2】同時出品数がすでに3個以上の場合はフォームを開かせず弾く
    const myQuestCount = getPlayerQuestCount(player.name);
    if (myQuestCount >= 3) {
        player.sendMessage("§c[出品エラー] あなたはすでに最大数の3個の依頼を出品しています。これ以上登録できません。");
        player.playSound("note.bass");
        return;
    }

    const equippable = player.getComponent("minecraft:equippable") || player.getComponent("equippable");
    const handItem = equippable?.getEquipment("Mainhand");

    // 手に何も持っていない場合は弾く（お礼にするアイテムを手に持ってもらいます）
    if (!handItem || handItem.typeId === "minecraft:air") {
        player.sendMessage("§c[登録エラー] お礼（報酬）にしたいアイテムを右手に持った状態で開いてください。");
        player.playSound("note.bass");
        return;
    }

    const rewardId = handItem.typeId; // お礼のアイテムID（例: minecraft:emerald）
    const maxAmount = handItem.amount;  // 手持ちの最大数
    const rewardText = getLocalizedItemName(rewardId); // お礼の日本語名（例: エメラルド）

    const form = new ModalFormData();
    form.title("§l§dおつかいの新規登録 (最大3個まで)");
    
    // 2.0.0でクラッシュしない安全なテキストフィールド（プレースホルダーに案内を入れます）
    form.textField("欲しいアイテムのID\n(例: minecraft:diamond)", "minecraft:diamond");
    form.textField("欲しい個数", "1");
    
    // 【修正】存在しない form.label を廃止し、textField でお礼アイテムを表示
    form.label(`§7【お礼にするアイテム】${rewardText}`);
    
    // 【修正】4つ目の引数を2.0.0対応のオブジェクト形式に修正
    form.slider(`お礼の個数 (あなたの手持ち最大: ${maxAmount}個)`, 1, maxAmount, { valueStep: 1 });

    form.show(player).then((response) => {
        if (response.canceled) return;

        // 【重要バグ修正】並び順（textFieldが3つ、スライダーが1つ）に合わせて確実に4つの値を受け取る
        const [targetIdInput, targetAmountStr, _, rewardAmountVal] = response.formValues;
        
        // 入力値の整形
        const targetId = targetIdInput.toLowerCase().trim();
        const targetAmount = parseInt(targetAmountStr) || 1;
        const rewardAmount = parseInt(rewardAmountVal) || 1;

        // エラー・不正入力ガードロジック
        if (!targetId || !targetAmountStr || isNaN(targetAmount) || targetAmount <= 0) {
            player.sendMessage("§c[エラー] 欲しいアイテムのIDと個数を正しく入力してください。");
            player.playSound("note.bass");
            return;
        }

        // 詐欺防止：お礼として設定したアイテムを、手持ちから先払いでシステムに預かる
        const feeSuccess = consumeQuestItem(player, rewardId, rewardAmount);
        if (!feeSuccess) {
            player.sendMessage(`§c[登録失敗] 報酬として設定した [${rewardText} × ${rewardAmount}個] を持っていません！`);
            player.playSound("note.bass");
            return;
        }

        // 欲しいアイテムの日本語名を自動取得
        const targetText = getLocalizedItemName(targetId);

        // 【修正】存在しなかった変数エラーを無くし、確定したきれいな変数を渡して登録します
        const finalRewardText = `${rewardText} ${rewardAmount}個`;
        addPlayerQuest(player.name, targetId, targetAmount, targetText, rewardId, rewardAmount, finalRewardText);
        
        player.sendMessage(`§a[登録完了] 掲示板に依頼を出しました！(現在の出品数: ${myQuestCount + 1} / 3)`);
        player.playSound("random.levelup");
    });
}

/**
 * おつかい主に納品されたアイテムを届ける関数（プランB対応版）
 */
export function giveQuestTargetToCreator(creatorName, itemId, amount, questTitle) {
    const allPlayers = world.getPlayers(); 
    const creator = allPlayers.find(p => p.name === creatorName);

    if (creator) {
        // 【オンラインの場合】直接インベントリに付与する
        creator.runCommand(`give @s ${itemId} ${amount}`);
        creator.sendMessage(`§a[おつかい掲示板] §e${creatorName}§fさんがあなたの依頼「${questTitle || "おつかい"}」を達成しました！アイテムがインベントリに届きました。`);
        try { creator.runCommand(`playsound random.orb @s`); } catch(e) {}
    } else {
        // 【オフラインの場合】データ保管庫に安全に保存する
        addItemToStorage(creatorName, itemId, amount);
        console.warn(`[おつかい] 依頼主 ${creatorName} はオフラインのため、保管庫にアイテムを保存しました。`);
    }
}


/**
 * 【2.6.0対応】特定のプレイヤーの保管庫データを取得する
 */
export function getPlayerStorage(playerName) {
    // world.getDynamicProperty ではなく、2.6.0仕様の型に安全に対応した読み込み方法
    const rawData = world.getDynamicProperty ? world.getDynamicProperty("quest:storage_data") : undefined;
    if (!rawData) return {};
    try {
        const allStorage = JSON.parse(rawData);
        return allStorage[playerName] || {};
    } catch (e) {
        return {};
    }
}

/**
 * 【2.6.0対応】特定のプレイヤーの保管庫データを保存する
 */
export function savePlayerStorage(playerName, storageData) {
    let rawData = undefined;
    if (world.getDynamicProperty) {
        rawData = world.getDynamicProperty("quest:storage_data");
    }
    
    let allStorage = {};
    if (rawData) {
        try { allStorage = JSON.parse(rawData); } catch(e) {}
    }
    
    allStorage[playerName] = storageData;
    
    // 2.6.0仕様で安全にセットする
    if (world.setDynamicProperty) {
        world.setDynamicProperty("quest:storage_data", JSON.stringify(allStorage));
    }
}

/**
 * 保管庫にアイテムを追加する（オフライン対応）
 */
export function addItemToStorage(playerName, itemId, amount) {
    const storage = getPlayerStorage(playerName);
    if (storage[itemId]) {
        storage[itemId] += amount;
    } else {
        storage[itemId] = amount;
    }
    savePlayerStorage(playerName, storage);
}
// ---  5種類の現金データ定義（IDと価値の紐付け） ---
export const CASH_CONFIG = [
    { id: "haruneko:100kyen", value: 100000, text: "10万¥札" },
    { id: "haruneko:10kyen",  value: 10000,  text: "1万¥札" },
    { id: "haruneko:1000yen", value: 1000,   text: "1000¥札" },
    { id: "haruneko:100yen",  value: 100,    text: "100¥硬貨" },
    { id: "haruneko:10yen",   value: 10,     text: "10¥硬貨" }
];

/**
 * 手持ちの特定の現金アイテムを指定枚数消費して、電子マネーにチャージ（入金）する関数
 */
export function depositSpecificCash(player, cashId, count, valueEach) {
    // インベントリから該当の現金を指定枚数確実に消費
    const success = consumeQuestItem(player, cashId, count);
    if (!success) return false;

    // 電子マネーのスコアに加算（枚数 × 1枚あたりの価値）
    const totalAmount = count * valueEach;
    addMoney(player, totalAmount);
    return true;
}

/**
 * 指定された金額を口座から引き出し、大きいお札から順に自動両替して支給（出金）する関数
 */
export function withdrawSmartCash(player, totalWithdrawAmount) {
    const currentMoney = getMoney(player);

    // 口座残高が足りない場合は拒否
    if (currentMoney < totalWithdrawAmount) return false;

    // 口座から引き算
    addMoney(player, -totalWithdrawAmount);

    // 大きいお札から順番に、何枚支給できるか計算してインベントリに付与
    let remainingAmount = totalWithdrawAmount;
    for (const cash of CASH_CONFIG) {
        if (remainingAmount >= cash.value) {
            const count = Math.floor(remainingAmount / cash.value);
            remainingAmount -= count * cash.value;

            // プレイヤーに該当の現金アイテムを支給
            giveQuestReward(player, cash.id, count);
        }
    }
    return true;
}   

/**
 * 銀行・ATMのメインメニュー（一括入金対応版）
 */
export function openAtmMainMenu(player) {
    const form = new ActionFormData();
    form.title("§l§9中央銀行・ATM");
    
    const currentBalance = getMoney(player);
    
    let totalWalletAmount = 0;
    let bodyText = `§7【電子マネー口座】\n§e残高: §6${currentBalance} ¥\n\n§7【手持ちの現金内訳】\n`;

    const invComponent = player.getComponent("minecraft:inventory") || player.getComponent("inventory");
    const container = invComponent?.container;
    
    const myCashCounts = {};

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

    // ボタンの選択肢を変更
    form.button("§a選択して一括入金する\n§8複数のお金を選んでまとめて入金します");
    form.button("§2手持ちの現金をすべて入金する\n§8すべての現金を一瞬で口座にチャージします");
    form.button("§c出金する (口座  お札/硬貨)\n§8口座から指定した金額を引き出します");
    form.button("§8スマートフォンに戻る");

    form.show(player).then((response) => {
        if (response.canceled) return;

        // 0. 複数選択入金画面へ
        if (response.selection === 0) {
            openDepositSelectorForm(player, myCashCounts);
        }
        // 1. 全額一括入金処理
        if (response.selection === 1) {
            if (totalWalletAmount === 0) {
                player.sendMessage("§c[ATMエラー] 入金できる現金を1つも持っていません！");
                player.playSound("note.bass");
                return;
            }
            executeAllDeposit(player, myCashCounts, totalWalletAmount);
        }
        // 2. 出金画面へ
        if (response.selection === 2) {
            openWithdrawAmountForm(player, currentBalance);
        }
        // 3. スマホに戻る
        if (response.selection === 3) {
            show_smartphone_menu(player);
        }
    });
}

/**
 * 複数の種類にチェックを入れて同時に入金できる画面（スライダー引数修正版）
 */
export function openDepositSelectorForm(player, myCashCounts) {
    // 現在手持ちにある現金アイテムだけをリスト化
    const availableOptions = [];
    for (const cash of CASH_CONFIG) {
        const count = myCashCounts[cash.id] || 0;
        if (count > 0) {
            availableOptions.push({ id: cash.id, text: cash.text, value: cash.value, max: count });
        }
    }

    if (availableOptions.length === 0) {
        player.sendMessage("§c[ATMエラー] 入金できる現金（お札や硬貨）を1つも持っていません！");
        player.playSound("note.bass");
        return;
    }

    const form = new ModalFormData();
    form.title("§l§a複数まとめて入金する");
    
    form.label("§7入金したいお金にチェックを入れ、\nその下のスライダーで「枚数」を指定してください。\n※チェックがないお金は入金されません。");

    // 選択肢にある現金ごとに「トグル」と「枚数スライダー」を交互に配置
    for (const opt of availableOptions) {
        form.toggle(`【入金する】 ${opt.text} (所持: ${opt.max}枚)`, { defaultValue: true });
        //売る個数 (あなたの手持ち最大: ${maxAmount}個)`, 1, maxAmount
        // 【修正ポイント】引数を4つ（ラベル、最小値、最大値、ステップ値）に変更
        form.slider(" ┗ 入金する枚数", 1, opt.max);
    }

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        const formValues = response.formValues;
        let totalDepositedAmount = 0;
        let successCount = 0;

        // フォームの値（トグルとスライダー）を順番に解析
        for (let i = 0; i < availableOptions.length; i++) {
            const opt = availableOptions[i];
            const toggleIndex = 1 + (i * 2);
            const sliderIndex = 2 + (i * 2);

            const isChecked = formValues[toggleIndex];
            const countVal = formValues[sliderIndex];

            // チェックが入っている場合のみ入金処理を行う
            if (isChecked) {
                const count = Math.min(parseInt(countVal) || 1, opt.max);
                const success = depositSpecificCash(player, opt.id, count, opt.value);
                
                if (success) {
                    totalDepositedAmount += count * opt.value;
                    successCount++;
                }
            }
        }

        if (successCount > 0) {
            player.sendMessage(`§a[一括入金完了] 選択した現金をまとめて入金しました！ (+${totalDepositedAmount} ¥)`);
            player.playSound("random.levelup");
        } else {
            player.sendMessage("§c[入金キャンセル] 入金対象が選択されていないか、処理に失敗しました。");
            player.playSound("note.bass");
        }
    });
}

/**
 * 【システム用】手持ちの現金を完全にすべて一括入金する内部処理
 */
export function executeAllDeposit(player, myCashCounts, totalWalletAmount) {
    let successCount = 0;
    
    for (const cash of CASH_CONFIG) {
        const count = myCashCounts[cash.id] || 0;
        if (count > 0) {
            const success = depositSpecificCash(player, cash.id, count, cash.value);
            if (success) successCount++;
        }
    }

    if (successCount > 0) {
        player.sendMessage(`§2[全額入金完了] 手持ちのすべての現金をチャージしました！ (+${totalWalletAmount} ¥)`);
        player.playSound("random.levelup");
    } else {
        player.sendMessage("§c[入金失敗] 一括入金処理中にエラーが発生しました。");
        player.playSound("note.bass");
    }
}

/**
 * 出金する「金額（¥）」を直接入力する画面
 */
export function openWithdrawAmountForm(player, currentBalance) {
    if (currentBalance < 10) {
        player.sendMessage("§c[ATMエラー] 口座残高が 10¥ 未満のため、引き出すことができません。(最小単位は10¥です)");
        player.playSound("note.bass");
        return;
    }

    const form = new ModalFormData();
    form.title("§l§c金額を指定して引き出す");
    
    form.textField(`引き出す金額を入力してください\n(現在の口座残高: ${currentBalance} ¥)\n※最小単位は 10¥ です`, "1000");

    form.show(player).then((response) => {
        if (response.canceled) return;
        const [amountStr] = response.formValues;
        const withdrawAmount = parseInt(amountStr);

        // 出金金額のエラーチェック
        if (isNaN(withdrawAmount) || withdrawAmount <= 0 || amountStr.includes(".")) {
            player.sendMessage("§c[出金エラー] 引き出す金額には 正しい整数を入力してください。");
            player.playSound("note.bass");
            return;
        }

        // 10¥未満の端数入力はバグの元なので弾く
        if (withdrawAmount % 10 !== 0) {
            player.sendMessage("§c[出金エラー] 最小単位は 10¥ です。末尾が10¥単位になるように入力してください。(例: 150、2300など)");
            player.playSound("note.bass");
            return;
        }

        if (withdrawAmount > currentBalance) {
            player.sendMessage(`§c[出金エラー] 口座残高が足りません！ (入力: ${withdrawAmount}¥ / 残高: ${currentBalance}¥)`);
            player.playSound("note.bass");
            return;
        }

        // 出金処理（大きいお札から自動両替して支給）
        const success = withdrawSmartCash(player, withdrawAmount);
        if (success) {
            player.sendMessage(`§e[出金完了] 口座から ${withdrawAmount} ¥ を引き出しました。大きいお札から順に自動両替してインベントリへ支給されました。`);
            player.playSound("random.levelup");
        } else {
            player.sendMessage("§c[出金失敗] 処理中に問題が発生しました。");
            player.playSound("note.bass");
        }
    });
}

export function setScore(player, objectiveName, value) {
    try {
        const objective = server.world.scoreboard.getObjective(objectiveName);
        if (objective) {
            objective.setScore(player, value);
        } else {
            // スコアボードが存在しない場合はコンソールに警告を出す
            console.warn(`[ScoreboardError] ${objectiveName} が存在しません。`);
        }
    } catch (error) {
        console.error(`[setScoreError] スコアの設定に失敗しました: ${error}`);
    }
}

// ==========================================
//  預け入れ可能なアイテムの設定（大容量・無限金庫向け）
// ==========================================
const BANK_ITEMS = [
    // ---  鉱石・資産ブロック（要望分 ＆ 最重要の資産保管） ---
    { id: "minecraft:diamond", name: "§bダイヤモンド",texture:"minecraft:diamond" },
    { id: "minecraft:emerald", name: "§aエメラルド",texture:"minecraft:emerald"},
    { id: "minecraft:iron_ingot", name: "鉄インゴット",texture:"minecraft:iron_ingot" },
    { id: "minecraft:coal", name: "§8石炭",texture:"minecraft:coal" },
    { id: "minecraft:gold_ingot", name: "§e金インゴット",texture:"minecraft:gold_ingot" },
    { id: "minecraft:redstone_block", name: "§cレッドストーンブロック",texture:"minecraft:redstone" }, // 自動化施設で山ほど使う
    { id: "minecraft:netherite_ingot", name: "§5ネザライトインゴット",texture:"textures/items/netherite_ingot" },

    // ---  大規模整地・建材ブロック（要望分） ---
    { id: "minecraft:cobblestone", name: "丸石",texture:"minecraft:cobblestone" },
    { id: "minecraft:cobbled_deepslate", name: "§8深層岩の丸石",texture:"minecraft:cobbled_deepslate" },
    { id: "minecraft:dirt", name: "§6土ブロック",texture:"minecraft:dirt" },
    { id: "minecraft:sand", name: "§e砂ブロック",texture:"minecraft:sand" },
    { id: "minecraft:smooth_stone", name: "§f滑らかな石",texture:"minecraft:smooth_stone" },
    { id: "minecraft:quartz", name: "§dクォーツ",texture:"minecraft:quartz" },

    // ---  原木・燃料（要望分） ---
    { id: "minecraft:oak_log", name: "§6オークの原木",texture:"minecraft:oak_log" },
    { id: "minecraft:spruce_log", name: "§2マツの原木",texture:"minecraft:spruce_log" },
    { id: "minecraft:dark_oak_log", name: "§5ダークオークの原木",texture:"minecraft:dark_oak_log" },

    // ---  トラップ産物・特殊素材（要望分 ＆ AI厳選） ---
    { id: "minecraft:slime_ball", name: "§aスライムボール",texture:"minecraft:slime_ball" },
    { id: "minecraft:leather", name: "§6革",texture:"minecraft:leather" }, // 牛の本・額縁・装備量産用

    // ---  回路エンジニア・国家インフラ用（AI厳選） ---
    { id: "minecraft:glowstone", name: "§eグロウストーン",texture:"minecraft:glowstone" }, // 街灯や湧き潰しのインフラ用
    { id: "minecraft:obsidian", name: "§5黒曜石",texture:"minecraft:obsidian" }, // 国境の防壁や施設保護用
    
    // ---  食料（トラップ禁止世界の主食） ---
    { id: "minecraft:cooked_beef", name: "§6ステーキ",texture:"minecraft:cooked_beef" },
    { id: "haruneko:play_coin", name: "§bプレイコイン",texture:"textures/items/play_coin" },
];

// ==========================================
// ℹ 便利関数：データ保存・取得・アイテム数カウント（安全ガード付き）
// ==========================================
export function getBankStorage(player) {
    //  安全ガード: もし player が undefined や null だったら、クラッシュさせずに空のデータを返す
    if (!player || typeof player.getDynamicProperty !== "function") {
        console.warn("§c[銀行システム警告] getBankStorage に有効なプレイヤーオブジェクトが渡されませんでした。");
        return {};
    }
    
    const json = player.getDynamicProperty("item_bank_data");
    return json ? JSON.parse(json) : {};
}

export function saveBankStorage(player, data) {
    //  安全ガード: 保存時も player が空だったら処理をスキップしてクラッシュを防ぐ
    if (!player || typeof player.setDynamicProperty !== "function") {
        console.error("§c[銀行システムエラー] saveBankStorage のプレイヤーオブジェクトが不正です。");
        return;
    }

    try {
        player.setDynamicProperty("item_bank_data", JSON.stringify(data));
    } catch (e) {
        console.error("銀行データの保存に失敗しました: " + e);
    }
}

export function getInvItemCount(player, typeId) {
    const inv = player.getComponent("minecraft:inventory") || player.getComponent("inventory");
    const container = inv?.container;
    if (!container) return 0;
    
    let count = 0;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId === typeId) {
            count += item.amount;
        }
    }
    return count;
}

// ==========================================
//  銀行メインメニュー
// ==========================================
export function openItemBankMenu(player) {
    system.run(() => {
        const form = new ui.ActionFormData();
        form.title("§l§9中央銀行：アイテム無限金庫");
        
        const storage = getBankStorage(player);
        let bodyText = "§7【あなたの預託アイテム一覧】\n";
        
        for (const item of BANK_ITEMS) {
            const storedCount = storage[item.id] || 0;
            // 【変更】上限の表示をなくし、現在の保管数のみを表示
            bodyText += `・${item.name}: §e${storedCount} 個\n`;
        }
        form.body(bodyText);

        form.button("§aアイテムを預ける\n§8インベントリから金庫へ保管します");
        form.button("§cアイテムを引き出す\n§8金庫から手持ちへ戻します");
        form.button("§8戻る");

        form.show(player).then((response) => {
            if (response.canceled) return;

            if (response.selection === 0) openBankDepositMenu(player);
            if (response.selection === 1) openBankWithdrawMenu(player);
            if (response.selection === 2) {
                if (typeof show_smartphone_menu === "function") {
                    show_smartphone_menu(player);
                }
            }
        });
    });
}

// ==========================================
//  預け入れ画面（チェストUI版）
// ==========================================
export function openBankDepositMenu(player) {
    system.run(() => {
        const form = new ChestFormData("large")
            .title("§l§a金庫：預け入れ");

        const slotMap = {};
        const storage = getBankStorage(player);

        // 1行目の中央（スロット4）に案内アイコン（クリックで再読み込み）
        form.button(
            4,
            "§a§lアイテム預け入れ窓口",
            [
                "§7インベントリから金庫へ保管します",
                "§f預けたいアイテムをクリックしてください",
                "",
                "§8(クリックで画面を更新)"
            ],
            "minecraft:gold_nugget"
        );
        slotMap[4] = "reload";

        // 1行目の空きスロットを灰色のガラス板で装飾（クリックで再読み込み）
        for (let i = 0; i < 9; i++) {
            if (i === 4) continue;
            form.button(i, " ", [], "minecraft:gray_stained_glass_pane");
            slotMap[i] = "reload";
        }

        // 2行目（スロット9〜）に預け入れ対象アイテムを配置
        let lastItemSlot = 8;
        BANK_ITEMS.forEach((item, index) => {
            const slot = index + 9;
            if (slot >= 53) return;

            const invCount = getInvItemCount(player, item.id);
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

        // アイテムの次からスロット52までの隙間に灰色のガラス板を設置（クリックで再読み込み）
        for (let slot = lastItemSlot + 1; slot < 53; slot++) {
            form.button(slot, " ", [], "minecraft:gray_stained_glass_pane");
            slotMap[slot] = "reload";
        }

        // 右下（スロット53）に銀行メインメニューへ戻るボタンを配置
        form.button(
            53,
            "§c§l銀行メニューに戻る",
            ["§7メインメニューに戻ります"],
            "minecraft:barrier"
        );
        slotMap[53] = "back";

        form.show(player).then((response) => {
            if (response.canceled) return;

            const selected = slotMap[response.selection];

            // 金塊・灰色ガラス板が押された場合は再読み込み
            if (selected === "reload") {
                openBankDepositMenu(player);
                return;
            }

            // 戻るボタンが押された場合
            if (selected === "back") {
                openItemBankMenu(player);
                return;
            }

            if (!selected) return;

            const selectedItem = selected;
            const invCount = getInvItemCount(player, selectedItem.id);
            const currentStorage = getBankStorage(player);
            const storedCount = currentStorage[selectedItem.id] || 0;

            if (invCount <= 0) {
                player.sendMessage(`§c[金庫エラー] 預けるための ${selectedItem.name} を持っていません！`);
                player.runCommand("playsound note.bass @s");
                return;
            }

            system.run(() => {
                const countForm = new ui.ModalFormData();
                countForm.title(`${selectedItem.name} を預ける`);
                countForm.label(`現在の保管数: ${storedCount}個\n手持ちの数: ${invCount}個\n\n預ける個数を指定してください。`);
                countForm.slider("個数", 1, invCount, 1);

                countForm.show(player).then((res) => {
                    if (res.canceled) {
                        openBankDepositMenu(player);
                        return;
                    }

                    const [_, countVal] = res.formValues;
                    const amount = Math.floor(countVal);

                    const req = [{ id: selectedItem.id, amount: amount }];
                    if (typeof checkAndConsumeItems === "function" && checkAndConsumeItems(player, req)) {
                        currentStorage[selectedItem.id] = storedCount + amount;
                        saveBankStorage(player, currentStorage);
                        player.sendMessage(`§a[預入完了] ${selectedItem.name} を ${amount} 個預けました！`);
                        player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.2");
                    } else {
                        player.runCommand(`clear @s ${selectedItem.id} 0 ${amount}`);
                        currentStorage[selectedItem.id] = storedCount + amount;
                        saveBankStorage(player, currentStorage);
                        player.sendMessage(`§a[預入完了] ${selectedItem.name} を ${amount} 個預けました！`);
                        player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.2");
                    }
                    // 預入後に再び預け入れチェストUIを開く
                    openBankDepositMenu(player);
                });
            });
        });
    });
}

// ==========================================
//  引き出し画面（チェストUI版）
// ==========================================
export function openBankWithdrawMenu(player) {
    system.run(() => {
        const form = new ChestFormData("large")
            .title("§l§c金庫：引き出し");

        const slotMap = {};
        const storage = getBankStorage(player);

        // 1行目の中央（スロット4）に案内アイコン（クリックで再読み込み）
        form.button(
            4,
            "§c§lアイテム引き出し窓口",
            [
                "§7金庫からインベントリへ引き出します",
                "§f引き出したいアイテムをクリックしてください",
                "",
                "§8(クリックで画面を更新)"
            ],
            "minecraft:gold_nugget"
        );
        slotMap[4] = "reload";

        // 1行目の空きスロットを灰色のガラス板で装飾（クリックで再読み込み）
        for (let i = 0; i < 9; i++) {
            if (i === 4) continue;
            form.button(i, " ", [], "minecraft:gray_stained_glass_pane");
            slotMap[i] = "reload";
        }

        // 2行目（スロット9〜）に引き出し対象アイテムを配置
        let lastItemSlot = 8;
        BANK_ITEMS.forEach((item, index) => {
            const slot = index + 9;
            if (slot >= 53) return;

            const storedCount = storage[item.id] || 0;
            const invCount = getInvItemCount(player, item.id);
            const hasStored = storedCount > 0;

            form.button(
                slot,
                hasStored ? item.name : `§8${item.name.replace(/§[0-9a-fk-or]/g, "")}`,
                [
                    `§f金庫内の保管数: ${hasStored ? `§e${storedCount.toLocaleString()}` : "§c0"} 個`,
                    `§7現在の手持ち数: §a${invCount.toLocaleString()} 個`,
                    "",
                    hasStored ? "§a▶ クリックして引き出す" : "§c[金庫に在庫がありません]"
                ],
                item.texture
            );

            slotMap[slot] = item;
            lastItemSlot = slot;
        });

        // アイテムの次からスロット52までの隙間に灰色のガラス板を設置（クリックで再読み込み）
        for (let slot = lastItemSlot + 1; slot < 53; slot++) {
            form.button(slot, " ", [], "minecraft:gray_stained_glass_pane");
            slotMap[slot] = "reload";
        }

        // 右下（スロット53）に銀行メインメニューへ戻るボタンを配置
        form.button(
            53,
            "§c§l銀行メニューに戻る",
            ["§7メインメニューに戻ります"],
            "minecraft:barrier"
        );
        slotMap[53] = "back";

        form.show(player).then((response) => {
            if (response.canceled) return;

            const selected = slotMap[response.selection];

            // 金塊・灰色ガラス板が押された場合は再読み込み
            if (selected === "reload") {
                openBankWithdrawMenu(player);
                return;
            }

            // 戻るボタンが押された場合
            if (selected === "back") {
                openItemBankMenu(player);
                return;
            }

            if (!selected) return;

            const selectedItem = selected;
            const currentStorage = getBankStorage(player);
            const storedCount = currentStorage[selectedItem.id] || 0;

            if (storedCount <= 0) {
                player.sendMessage(`§c[金庫エラー] 金庫の中に ${selectedItem.name} がありません。`);
                player.runCommand("playsound note.bass @s");
                return;
            }

            const maxWithdrawable = Math.min(2304, storedCount);

            system.run(() => {
                const countForm = new ui.ModalFormData();
                countForm.title(`${selectedItem.name} を引き出す`);
                countForm.label(`金庫内の保管数: ${storedCount}個\n※1回につき最大2304個まで引き出せます。`);
                countForm.slider("個数", 1, maxWithdrawable, 1);

                countForm.show(player).then((res) => {
                    if (res.canceled) {
                        openBankWithdrawMenu(player);
                        return;
                    }

                    const [_, countVal] = res.formValues;
                    const amount = Math.floor(countVal);

                    currentStorage[selectedItem.id] = storedCount - amount;
                    saveBankStorage(player, currentStorage);

                    player.runCommand(`give @s ${selectedItem.id} ${amount}`);
                    player.sendMessage(`§e[引出完了] 金庫から ${selectedItem.name} を ${amount} 個引き出しました。`);
                    player.runCommand("playsound random.pop @s ~ ~ ~ 1 1.0");

                    // 引き出し後に再び引き出しチェストUIを開く
                    openBankWithdrawMenu(player);
                });
            });
        });
    });
}

/**
 * 保管庫（受け取り箱）のUI画面
 */
function openStorageMenu(player) {
    const form = new ActionFormData();
    form.title("§l§0おつかい成果物の受け取り箱");

    const storage = getPlayerStorage(player.name);
    const itemIds = Object.keys(storage);

    if (itemIds.length === 0) {
        form.body("§7現在、未受け取りのアイテムはありません。\nあなたが出したおつかいを誰かが達成すると、ここにアイテムが届きます。");
        form.button("§8戻る");
        
        form.show(player).then((response) => {
            if (response.canceled) return;
            openQuestMainMenu(player);
        });
        return;
    }

    // 届いているアイテム一覧を表示
    let bodyText = "§e以下のおつかい成果物が届いています：\n\n";
    for (const id of itemIds) {
        bodyText += `§f・ ${id} × ${storage[id]}個\n`;
    }
    bodyText += "\n§7※下のボタンを押すと、すべてのアイテムをインベントリに回収します。";
    form.body(bodyText);

    form.button("§a§l一括で受け取る");
    form.button("§8戻る");

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        if (response.selection === 0) {
            // 一括受け取り処理
            for (const id of itemIds) {
                const amount = storage[id];
                player.runCommand(`give @s ${id} ${amount}`);
            }
            
            // このプレイヤーの保管庫データを空にして保存
            savePlayerStorage(player.name, {});
            
            player.sendMessage("§a[おつかい] 保管庫からすべてのアイテムを回収しました！");
            try { player.runCommand(`playsound random.levelup @s`); } catch(e) {}
        } else {
            openQuestMainMenu(player);
        }
    });
}

export async function teleportRandomly(player) {
    const MIN_XZ = -100000;
    const MAX_XZ = 100000;
    const MAX_TRIES = 15;        
    const LOAD_TIMEOUT = 200;    
    const BAD_BLOCKS = ["cactus", "magma", "fire", "campfire", "powder_snow", "sweet_berry_bush", "air"]; 

    const sleep = (ticks) =>
        new Promise((resolve) => system.runTimeout(resolve, ticks));

    const dimension = player.dimension;
    player.sendMessage("§e[RTP] 安全な場所を探しています... これには少し時間がかかります");

    let found = undefined;

    for (let i = 0; i < MAX_TRIES && !found; i++) {
        const x = Math.floor(Math.random() * (MAX_XZ - MIN_XZ + 1)) + MIN_XZ;
        const z = Math.floor(Math.random() * (MAX_XZ - MIN_XZ + 1)) + MIN_XZ;
        const areaName = `rtp_${Date.now()}_${i}`;
        let keepArea = false;

        try {
            const result = dimension.runCommand(
                `tickingarea add ${x} 0 ${z} ${x} 0 ${z} ${areaName} true`
            );
            if (result.successCount === 0) continue; 

            let info = undefined;
            for (let t = 0; t < LOAD_TIMEOUT; t += 5) {
                try {
                    const block = dimension.getTopmostBlock({ x, z });
                    if (block) {
                        const y = block.y;
                        const above1 = dimension.getBlock({ x, y: y + 1, z });
                        const above2 = dimension.getBlock({ x, y: y + 2, z });

                        const around = [
                            { x: x + 1, y, z },
                            { x: x - 1, y, z },
                            { x, y, z: z + 1 },
                            { x, y, z: z - 1 },
                        ].map((p) => dimension.getBlock(p));

                        info = {
                            id: block.typeId,
                            liquid: block.isLiquid,
                            waterlogged: block.isWaterlogged === true,
                            y,
                            above1Ok: above1.isAir,
                            above2Ok: above2.isAir,
                            nearLiquid: around.some(
                                (b) => !b || b.isLiquid || b.typeId.includes("water")
                            ),
                        };
                        break;
                    }
                } catch {
                }
                await sleep(5);
            }

            if (
                info !== undefined &&
                !info.liquid &&
                !info.waterlogged &&
                !info.nearLiquid &&
                info.above1Ok &&
                info.above2Ok &&
                !info.id.includes("water") &&   
                !info.id.includes("lava") &&
                !info.id.includes("ice") &&
                !info.id.includes("kelp") &&
                !info.id.includes("seagrass") &&
                !BAD_BLOCKS.some((bad) => info.id.includes(bad))
            ) {
                found = { x, y: info.y + 1, z, areaName };
                keepArea = true; 
            }
        } catch (e) {
            console.warn(`[RTP] try ${i} failed: ${e}`);
        } finally {
            if (!keepArea) {
                try { dimension.runCommand(`tickingarea remove ${areaName}`); } catch {}
            }
        }
    }

    if (!found) {
        teleportRandomly(player)
        return;
    }

    player.teleport(
        { x: found.x + 0.5, y: found.y, z: found.z + 0.5 },
        { dimension }
    );
    player.sendMessage(`§a[RTP] X:${found.x} Y:${found.y} Z:${found.z}`);

    await sleep(40);
    try { dimension.runCommand(`tickingarea remove ${found.areaName}`); } catch {}
}

/**
 * 1. 出品前の最終確認フォーム（日本語1行スッキリ表示・完成版）
 */
export function openSaleConfirmForm(player, amount, price) {
    // 個数のバリデーション
    if (amount === undefined || isNaN(amount) || amount <= 0) {
        player.sendMessage("§c[出品エラー] 個数には 1 以上の正しい整数を入力してください。\n構文: /haruneko:market sale <個数> <価格>");
        player.playSound("note.bass");
        return;
    }

    // 価格のバリデーション
    if (price === undefined || isNaN(price) || price <= 0) {
        player.sendMessage("§c[出品エラー] 販売価格には 1 以上の正しい整数を入力してください。\n構文: /haruneko:market sale <個数> <価格>");
        player.playSound("note.bass");
        return;
    }

    // 出品上限チェック
    const myItemCount = getMarketItemCount(player.name);
    if (myItemCount >= 10) {
        player.sendMessage("§c[出品エラー] あなたはすでに最大数の10個の商品を出品しています。これ以上登録できません。");
        player.playSound("note.bass");
        return;
    }

    // 右手の手持ちアイテムを取得
    const equippable = player.getComponent("minecraft:equippable") || player.getComponent("equippable");
    const handItem = equippable?.getEquipment("Mainhand");

    if (!handItem || handItem.typeId === "minecraft:air") {
        player.sendMessage("§c[出品エラー] 売りたいアイテムを右手に持った状態でコマンドを実行してください。");
        player.playSound("note.bass");
        return;
    }

    // 指定された個数が手持ちの数を超えていないかチェック
    if (amount > handItem.amount) {
        player.sendMessage(`§c[出品エラー] 指定された個数 (${amount}個) が、手持ちの数 (${handItem.amount}個) を超えています。`);
        player.playSound("note.bass");
        return;
    }

    const itemTypeId = handItem.typeId;
    const cleanId = itemTypeId.replace("minecraft:", "");

    // ⭕ 100%日本語名だけを1行でスッキリ出すための、動的な翻訳キー単一割り当て処理
    let nameOptions = [];
    if (handItem.nameTag && handItem.nameTag !== "") {
        nameOptions.push(handItem.nameTag);
    } else {
        // 画像の検証結果から、設置できるアイテム（ボタン、ブロック等）は「tile.」、道具や素材は「item.」です。
        // マイクラ内部のコンポーネント（「minecraft:block」の有無）を調べて、完璧に正しいキーを1つだけ選別します。
        try {
            const itemType = world.getComponent("minecraft:item") || world.getComponent("item");
            const itemDef = itemType?.get?.(itemTypeId);
            
            // ブロック属性を持っていれば tile.〜 、そうでなければ item.〜
            if (itemDef && (itemTypeId.includes("button") || itemTypeId.includes("planks") || itemTypeId.includes("stone") || itemTypeId.includes("log"))) {
                nameOptions.push({ translate: `tile.${cleanId}.name` });
            } else {
                nameOptions.push({ translate: `item.${cleanId}.name` });
            }
        } catch (e) {
            // 万が一のフォールバック（画像で成功が確定した tile. 側を優先）
            nameOptions.push({ translate: `tile.${cleanId}.name` });
        }
    }

    const form = new ModalFormData();
    form.title("§l§e出品内容の最終確認");
    
    // 1. 基本情報をテキストラべルで表示
    form.label(`以下の内容でマーケットに出品しますか？\n\n§f出品数: §e${amount} 個\n§f設定価格: §6${price} 円\n\n`);
    
    // ⭕ 2. 厳選した正しいキー1つだけをドロップダウンに流し込むことで、1行だけの美しい日本語表示にします
    form.dropdown("【確認】出品する商品名", nameOptions);
    
    // 3. 確定用トグル
    form.toggle("上記の内容で出品を確定する");

    form.show(player).then((response) => {
        if (response.canceled) return;

        // ⭕ フォームの並び順に合わせて正しく値を受け取るように修正
        // index 0: label（値なしのため無視、通常は _ ）
        // index 1: dropdown（商品名の選択インデックス、今回は不要のため _ ）
        // index 2: toggle（確定チェックの真偽値：isConfirmed）
        const [_, __, isConfirmed] = response.formValues;

        if (!isConfirmed) {
            player.sendMessage("§c[出品キャンセル] 出品がキャンセルされました。");
            player.playSound("note.bass");
            return;
        }

        // 実際の消費・登録処理へ移行
        const stringName = typeof getLocalizedItemName === "function" ? getLocalizedItemName(itemTypeId) : itemTypeId.replace("minecraft:", "");
        executeHandItemSale(player, itemTypeId, amount, stringName, price);
    });
}

/**
 * 2. アイテムを消費してマーケットに登録する処理（指定個数消費版）
 */
export function executeHandItemSale(player, itemTypeId, amount, displayName, price) {
    // 最新の右手アイテムを再チェック（フォームを開いている間のすり替え・個数減少対策）
    const equippable = player.getComponent("minecraft:equippable") || player.getComponent("equippable");
    const handItem = equippable?.getEquipment("Mainhand");

    if (!handItem || handItem.typeId !== itemTypeId || handItem.amount < amount) {
        player.sendMessage(`§c[出品失敗] 右手のアイテム情報が変更されたか、数が不足しています。`);
        player.playSound("note.bass");
        return;
    }

    // アイテムの消費処理（指定された個数分だけ消費）
    const depositSuccess = consumeQuestItem(player, itemTypeId, amount);
    if (!depositSuccess) {
        player.sendMessage(`§c[出品失敗] 出品処理に失敗しました。`);
        player.playSound("note.bass");
        return;
    }

    // マーケットデータへの追加
    addMarketItem(player.name, itemTypeId, amount, displayName, price);
    player.sendMessage(`§a[出品完了] 右手の「${displayName}」を ${amount}個 で出品しました！希望価格: §6${price}円`);
    player.playSound("random.levelup");
}

/**
 * プレイヤーの現在座標を取得する（簡易判定用）
 */
export function getPlayerPosKey(player) {
    const loc = player.location;
    return `${Math.floor(loc.x)},${Math.floor(loc.y)},${Math.floor(loc.z)}`;
}

/**
 * 上空から見下ろすカメラ演出を開始する関数
 */
export function startCinematicCamera(player) {
    // 1. プレイヤーに「カメラ中」のタグを付与
    player.addTag(CAM_TAG);
    
    // 2. 画面下にスキップ方法を表示
    player.runCommand(`titleraw @s actionbar {"rawtext":[{"text":"§e[スニーク操作(しゃがみ)] で演出を終了§r"}]}`);

    // 3. 【スピード調整】上空50ブロックへ「2.5秒（元の5倍の時間）」かけてゆっくり上昇
    player.runCommand(`camera @s set minecraft:free ease 1.5 in_out_quad pos ~ ~50 ~ rot 90 0`);

    // ※自動で戻るタイマー（system.runTimeout）は完全に削除しました
}
// ==========================================
//  ドーナツSMP風：木の棒で即座に一括預け入れ
// ==========================================
world.beforeEvents.itemUse.subscribe((event) => {
    const player = event.source;
    const item = event.itemStack;

    // 手に持っているアイテムが「木の棒」だった場合
    if (item && item.typeId === "minecraft:command_block") {
        
        // 画面を挟まず、その場でインベントリの自動一括走査を開始
        system.run(() => {
            const inventoryComponent = player.getComponent("minecraft:inventory");
            if (!inventoryComponent || !inventoryComponent.container) {
                player.sendMessage("§c[銀行エラー] インベントリが取得できませんでした。");
                return;
            }

            const container = inventoryComponent.container;
            const storage = getBankStorage(player);
            let depositSummary = []; // チャット通知用のログ

            // プレイヤーのインベントリ全36スロットを裏側で1個ずつチェック
            for (let i = 0; i < container.size; i++) {
                const itemStack = container.getItem(i);
                if (!itemStack) continue;

                // そのアイテムが「銀行対象アイテム（BANK_ITEMS）」に含まれているか判定
                const bankItem = BANK_ITEMS.find(b => b.id === itemStack.typeId);
                if (bankItem) {
                    const amount = itemStack.amount;

                    // 銀行のセーブデータ（金庫内残高）に加算
                    const currentStored = storage[bankItem.id] || 0;
                    storage[bankItem.id] = currentStored + amount;

                    // 同一アイテムの合計数をまとめるログ処理
                    const alreadyLogged = depositSummary.find(s => s.id === bankItem.id);
                    if (alreadyLogged) {
                        alreadyLogged.amount += amount;
                    } else {
                        depositSummary.push({ id: bankItem.id, name: bankItem.name, amount: amount });
                    }

                    // インベントリの該当スロットからアイテムを消去（吸い込み）
                    container.setItem(i, undefined);
                }
            }

            // 1個でも預ける対象アイテムがあった場合、データをセーブして結果を表示
            if (depositSummary.length > 0) {
                saveBankStorage(player, storage);

                player.sendMessage("§a§l===  銀行一括預け入れ完了 ===");
                for (const summary of depositSummary) {
                    player.sendMessage(`§7・${summary.name} × §e${summary.amount} 個 §7を金庫に格納しました。`);
                }
                player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.4");
            } else {
                // 対象アイテムを持っていなかった場合
                player.sendMessage("§c[銀行通知] インベントリの中に預けられる対象アイテム（ダイヤモンド等）がありません。");
                player.runCommand("playsound note.bass @s");
            }
        });
    }
});

// ---ワープ待機マネージャー（ワープ完了音強化版）---
const activeWarps = new Map();
/**
 * ワープのカウントダウンを開始し、アクションバーに表示する関数
 */
export function startWarpCountdown(player, duration, callback) {
    const playerId = player.id;

    if (activeWarps.has(playerId)) {
        player.sendMessage(`§cエラー: すでにワープ待機中です！`);
        return;
    }

    // 内部カウント用に1増やした状態でスタート
    let timeLeft = duration + 1;
    const startPosKey = getPlayerPosKey(player);

    const runId = system.runInterval(() => {
        if (!player || !player.isValid) {
            system.clearRun(runId);
            activeWarps.delete(playerId);
            return;
        }

        // 移動検知
        const currentPosKey = getPlayerPosKey(player);
        // 【★修正】「スタート位置と現在位置が違う」かつ「warpareaタグを持っていない」ときだけキャンセルする
        if (startPosKey !== currentPosKey && !player.hasTag("warparea")) {
            system.clearRun(runId);
            activeWarps.delete(playerId);
            try {
                player.runCommand(`title @s actionbar §c§l移動したためワープをキャンセルしました`);
                player.runCommand(`playsound note.bass @s ~ ~ ~ 1 0.5`);
            } catch(e) {}
            return;
        }

        timeLeft--;

        if (timeLeft === duration) {
            // 【5秒前（開始時）】ピキーンという開始音
            try {
                player.runCommand(`title @s actionbar §eワープまであと §c${timeLeft} §e秒... 移動しないでください`);
                player.runCommand(`playsound random.orb @s ~ ~ ~ 1 1.5`); 
                const dimension = player.dimension;
                const loc = player.location;
                const radius = 1;   // 円の半径（好みに合わせて変更可能）
                const segments = 360;  // 360角形
                const y = loc.y + 1; // 地面から少し浮かせる
                
                for (let i = 0; i < segments; i++) {
                    // 360度を360等分してそれぞれの角度を計算
                    const angle = (2 * Math.PI / segments) * i;
                    
                    // プレイヤーの現在地を基準に、360角形の頂点座標を計算
                    const x = loc.x + radius * Math.sin(angle);
                    const z = loc.z + radius * Math.cos(angle);
                    
                    // 計算した座標にパーティクルを出現させる
                    dimension.spawnParticle("minecraft:white_smoke_particle", { x: x, y: y, z: z });
                }
            } catch(e) {}
        } else if (timeLeft > 0) {
            // 【4, 3, 2, 1秒】カチッ、カチッという秒針の音
            try {
                player.runCommand(`title @s actionbar §eワープまであと §c${timeLeft} §e秒... 移動しないでください`);
                player.runCommand(`playsound random.orb @s ~ ~ ~ 1 1.5`); 
                const dimension = player.dimension;
                const loc = player.location;
                const radius = 1;   // 円の半径（好みに合わせて変更可能）
                const segments = 360;  // 360角形
                const y = loc.y + 1; // 地面から少し浮かせる
                
                for (let i = 0; i < segments; i++) {
                    // 360度を360等分してそれぞれの角度を計算
                    const angle = (2 * Math.PI / segments) * i;
                    
                    // プレイヤーの現在地を基準に、360角形の頂点座標を計算
                    const x = loc.x + radius * Math.sin(angle);
                    const z = loc.z + radius * Math.cos(angle);
                    
                    // 計算した座標にパーティクルを出現させる
                    dimension.spawnParticle("minecraft:white_smoke_particle", { x: x, y: y, z: z });
                }
                
            } catch (e) {}
        } else {
            // カウントダウン終了（ワープ実行）
            system.clearRun(runId);
            activeWarps.delete(playerId);
            
            // 実際のテレポート処理（位置移動）を先に実行
            callback();

            // 【追加・変更】ワープ完了音：移動した「後」の座標で、プレイヤーに「ピピピピーン！シュパァーン！」とはっきり聞こえるように2つのSEを同時再生
            try {
                player.runCommand(`title @s actionbar §aワープ完了！`);
                // 派手なレベルアップ音（ピッチ高め）
                player.runCommand(`playsound random.levelup @s ~ ~ ~ 1 1.5`);
                // エンダーマンのテレポート音
                player.runCommand(`playsound mob.endermen.portal @s ~ ~ ~ 1 1`);
            } catch (e) {}
        }
    }, 20); // 20ティック = 1秒

    activeWarps.set(playerId, runId);
}

// ---ワープ待機マネージャー終わり---














// ==========================================
// 1. 中央取引所：常設アイテム（1日ごとの在庫補充・インフレ防止対応）
// ==========================================
export const MARKET_PRICES = {
    // --- バニラ鉱物・貴重品系 ---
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
    },
    "minecraft:amethyst_shard": {
        name: "アメジストの欠片",
        buy: 500,
        sell: 100,
        buttonText: "§dアメジストの欠片",
        initStock: 100,
        maxStock: 500,
        texture: "textures/items/amethyst_shard"
    },
    "minecraft:lapis_lazuli": {
        name: "ラピスラズリ",
        buy: 300,
        sell: 60,
        buttonText: "§9ラピスラズリ",
        initStock: 150,
        maxStock: 800,
        texture: "textures/ui/lapis"
    },
    "minecraft:quartz": { 
        name: "ネザークォーツ",
        buy: 300,
        sell: 60,
        buttonText: "§fネザークォーツ",
        initStock: 150,
        maxStock: 800,
        texture: "textures/items/quartz"
    },

    // --- 素材・ブロック・その他系 ---
    "minecraft:oak_log": {
        name: "オークの原木",
        buy: 100,   
        sell: 15,
        buttonText: "§6オークの原木",
        initStock: 300,
        maxStock: 2000,
        texture: "minecraft:oak_log"
    },
    "minecraft:cobblestone": { 
        name: "丸石",
        buy: 20,   
        sell: 3,
        buttonText: "§7丸石",
        initStock: 1000,
        maxStock: 5000,
        texture: "minecraft:cobblestone"
    },
    "minecraft:cooked_beef": { 
        name: "ステーキ",
        buy: 150,   
        sell: 30,
        buttonText: "§cステーキ",
        initStock: 150,
        maxStock: 800,
        texture: "textures/items/beef_cooked"
    },
    "haruneko:play_coin": { 
        name: "プレイコイン",
        buy: 50,
        sell: 10,
        buttonText: "§bプレイコイン",
        initStock: 50,
        maxStock: 200,
        texture: "textures/items/play_coin"
    },

    // --- カスタム宝石・鉱物系（購入不可：買値なし、売却専用・在庫なし） ---
    "haruneko:reddiamond": {
        name: "レッドダイヤモンド",
        buy: null,
        sell: 12000,
        buttonText: "§cレッドダイヤモンド",
        initStock: 0,
        maxStock: 100000000000,
        texture: "textures/items/ores/reddiamond"
    },
    "haruneko:rubi": {
        name: "ルビー",
        buy: null,
        sell: 8000,
        buttonText: "§4ルビー",
        initStock: 0,
        maxStock: 100000000000,
        texture: "textures/items/ores/rubi"
    },
    "haruneko:safaia": {
        name: "サファイア",
        buy: null,
        sell: 6000,
        buttonText: "§9サファイア",
        initStock: 0,
        maxStock: 100000000000,
        texture: "textures/items/ores/safaia"
    },
    "haruneko:akuamarin": {
        name: "アクアマリン",
        buy: null,
        sell: 4000,
        buttonText: "§bアクアマリン",
        initStock: 0,
        maxStock: 100000000000,
        texture: "textures/items/ores/akuamarin"
    },
    "haruneko:topazu": {
        name: "トパーズ",
        buy: null,
        sell: 3000,
        buttonText: "§eトパーズ",
        initStock: 0,
        maxStock: 100000000000,
        texture: "textures/items/ores/topazu"
    },
    "haruneko:ganetto": {
        name: "ガーネット",
        buy: null,
        sell: 2000,
        buttonText: "§cガーネット",
        initStock: 0,
        maxStock: 100000000000,
        texture: "textures/items/ores/ganetto"
    },
    "haruneko:hotarustone": {
        name: "蛍石",
        buy: null,
        sell: 1000,
        buttonText: "§a蛍石",
        initStock: 0,
        maxStock: 100000000000,
        texture: "textures/items/ores/hotarustone"
    },
    "haruneko:suishou": {
        name: "水晶",
        buy: null,
        sell: 500,
        buttonText: "§f水晶",
        initStock: 0,
        maxStock: 100000000000,
        texture: "textures/items/ores/suishou"
    }
};

// ==========================================
// 🔄 1日ごとの自動在庫補充システム
// ==========================================
function checkAndReplenishDailyStock() {
    const todayStr = getRealDateString();
    const lastStockUpdate = world.getDynamicProperty("market_last_stock_date") ?? "";

    // 日付が変わっている場合、在庫を一定数回復させる
    if (lastStockUpdate !== todayStr) {
        for (const [itemId, config] of Object.entries(MARKET_PRICES)) {
            if (config.buy === null) continue; // 宝石などの買取専用アイテムはスキップ

            const propertyKey = `sys_stock_${itemId}`;
            let currentStock = world.getDynamicProperty(propertyKey);

            if (currentStock === undefined) {
                currentStock = config.initStock;
            } else {
                // 1日ごとに「初期在庫の50%」または一定数を自然回復させる（上限は maxStock まで）
                const replenishAmount = Math.max(1, Math.floor(config.initStock * 0.5));
                currentStock = Math.min(config.maxStock, currentStock + replenishAmount);
            }

            world.setDynamicProperty(propertyKey, currentStock);
        }

        // 本日の日付を記録して更新完了とする
        world.setDynamicProperty("market_last_stock_date", todayStr);
        world.sendMessage("§e[経済ニュース] 中央取引所の在庫が1日経過により定期補充されました！");
    }
}

// サーバー起動時および定期実行で日付変更を監視
system.runInterval(() => {
    checkAndReplenishDailyStock();
}, 1200); // 1分ごとに日付チェック

// --- 在庫取得・変動用ヘルパー関数 ---
function getSystemStock(itemId) {
    checkAndReplenishDailyStock(); // 呼び出し時にも日付チェック
    const propertyKey = `sys_stock_${itemId}`;
    const savedStock = world.getDynamicProperty(propertyKey);
    if (savedStock === undefined) {
        const init = MARKET_PRICES[itemId]?.initStock ?? 100;
        world.setDynamicProperty(propertyKey, init);
        return init;
    }
    return savedStock;
}

function changeSystemStock(itemId, amount) {
    const propertyKey = `sys_stock_${itemId}`;
    const current = getSystemStock(itemId);
    const config = MARKET_PRICES[itemId];
    const max = config?.maxStock ?? 1000;
    
    // 0を下回らず、maxStockを超えないように安全に制御
    const newStock = Math.max(0, Math.min(max, current + amount));
    world.setDynamicProperty(propertyKey, newStock);
}



// 経済システム用のスコアボード目標名（あなたの環境のplayer_moneyに同期）
const ECONOMY_SCORE_NAME = "player_money"; 

// --- データ永続化（再起動対策）用のヘルパー関数 ---
function getOrderBook() {
    const data = world.getDynamicProperty("market_orderbook");
    return data ? JSON.parse(data) : { buy: {}, sell: {} };
}

function saveOrderBook(book) {
    world.setDynamicProperty("market_orderbook", JSON.stringify(book));
}

// --- アイテム操作用ヘルパー ---
function hasItem(player, itemId) {
    const comp = player.getComponent("inventory");
    const container = comp.container;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId === itemId) return true;
    }
    return false;
}

function removeItem(player, itemId) {
    const comp = player.getComponent("inventory");
    const container = comp.container;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId === itemId) {
            if (item.amount > 1) {
                item.amount -= 1;
                container.setItem(i, item);
            } else {
                container.setItem(i, undefined);
            }
            return true;
        }
    }
    return false;
}

// ==========================================
// 2. 中央取引所のメインメニュー（チェストフォーム版・金塊＆ガラス板リロード対応）
// ==========================================
export function showMainMenu(player) {
    const items = Object.entries(MARKET_PRICES);
    
    // 21アイテム＋装飾・戻るボタンを収めるため 54スロット（large）を使用
    const form = new ChestFormData("large")
        .title("§0§l中央取引所 - 銘柄選択");

    const slotMap = {};

    // 1行目の中央（スロット4）に所持金インフォメーションを表示（クリックで再読み込み）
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

    // 1行目の空きスロットを灰色のガラス板で装飾（クリックで再読み込み）
    for (let i = 0; i < 9; i++) {
        if (i === 4) continue;
        form.button(i, " ", [], "minecraft:gray_stained_glass_pane");
        slotMap[i] = "reload";
    }

    // 2行目（スロット9〜）にアイテムを順番に配置
    let lastItemSlot = 8;
    items.forEach(([id, config], index) => {
        const slot = index + 9; // スロット9以降に配置
        if (slot >= 53) return; // 53番は戻るボタン用に空ける

        // 買値・売値の表示テキストを作成
        const buyText = config.buy !== null ? `§c売り上限: ${config.buy.toLocaleString()}円` : `§8システム販売なし（買取専用）`;
        const sellText = `§e買い下限: ${config.sell.toLocaleString()}円`;
        const stockText = config.buy !== null ? `§7現在庫: ${getSystemStock(id)}個` : `§7買取上限: 無制限`;

        form.button(
            slot,
            config.buttonText,
            [
                buyText,
                sellText,
                stockText,
                "",
                "§a▶ クリックして取引画面へ"
            ],
            config.texture
        );

        slotMap[slot] = id;
        lastItemSlot = slot;
    });

    // アイテムの次からスロット52までの「隙間」に灰色のガラス板を設置（クリックで再読み込み）
    for (let slot = lastItemSlot + 1; slot < 53; slot++) {
        form.button(slot, " ", [], "minecraft:gray_stained_glass_pane");
        slotMap[slot] = "reload";
    }

    // 最下段の右端（スロット53）にスマートフォンに戻るボタンを配置
    form.button(
        53,
        "§c§lスマートフォンに戻る",
        ["§7メニューのホーム画面に戻ります"],
        "minecraft:barrier"
    );
    slotMap[53] = "back_to_smartphone";

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        const selected = slotMap[response.selection];

        // 金塊または灰色のガラス板が押された場合は再度このメニューを開く
        if (selected === "reload") {
            showMainMenu(player);
            return;
        }

        // スマホメニューに戻るボタンが押された場合
        if (selected === "back_to_smartphone") {
            if (typeof show_smartphone_menu === "function") {
                show_smartphone_menu(player);
            }
            return;
        }

        // 選択されたスロットに対応するアイテムがあれば取引画面を開く
        if (selected) {
            showTradeMenu(player, selected);
        }
    });
}

// --- 3. 個別銘柄の取引画面（キャンセルボタン ＆ システム在庫表示付き） ---
function showTradeMenu(player, itemId) {
    const config = MARKET_PRICES[itemId];
    const book = getOrderBook();
    
    // 現在の板データを取得
    const sellOrders = book.sell[itemId] || [];
    const buyOrders = book.buy[itemId] || [];
    
    // 【成行用のベストプライス計算】
    const bestSell = sellOrders.length > 0 ? Math.min(...sellOrders.map(o => o.price)) : config.buy;
    const bestBuy = buyOrders.length > 0 ? Math.max(...buyOrders.map(o => o.price)) : config.sell;

    // ---  フォーム内表示用のデータ整理（最大3件） ---
    const aggregateOrders = (orders) => {
        const counts = {};
        for (const o of orders) {
            counts[o.price] = (counts[o.price] || 0) + 1;
        }
        return Object.entries(counts).map(([price, amt]) => ({ price: parseInt(price), amount: amt }));
    };

    // 指値売り：買い手のために「安い順（昇順）」にソートして上から3件
    const aggregatedSells = aggregateOrders(sellOrders).sort((a, b) => a.price - b.price);
    let sellBoardText = `§7--- 売り指値板 (安い順から3件) ---\n`;
    if (aggregatedSells.length === 0) {
        sellBoardText += `§8注文なし (システムから購入になります)\n`;
    } else {
        aggregatedSells.slice(0, 3).forEach(o => {
            sellBoardText += `§c価格: ${o.price}円 / 数量: ${o.amount}個\n`;
        });
    }

    // 指値注文（買い）：売り手のために「高い順（降順）」にソートして上から3件
    const aggregatedBuys = aggregateOrders(buyOrders).sort((a, b) => a.price - b.price);
    let buyBoardText = `§7--- 買い指値板 (高い順から3件) ---\n`;
    if (aggregatedBuys.length === 0) {
        buyBoardText += `§8注文なし (システムへの売却になります)\n`;
    } else {
        aggregatedBuys.slice(0, 3).forEach(o => {
            buyBoardText += `§e価格: ${o.price}円 / 数量: ${o.amount}個\n`;
        });
    }

    const limitInfoText = `§c▶ 指値売り最大価格: ${config.buy}円\n§e▶ 指値注文最低価格: ${config.sell}円`;
    
    // 🌟 【新規追加】現在のシステム保有在庫と上限数を取得してテキスト化
    const currentStock = getSystemStock(itemId);
    const maxStock = config.maxStock ?? 1000;
    const systemStockText = `§6▶ システム保有在庫: ${currentStock}個 / 買取上限: ${maxStock}個`;

    // 4. 説明文（Body）の組み立て（システム在庫状況をここにドッキング！）
    const bodyContent = `【現在の市場相場】\n現在の最安売り値: ${bestSell}円\n現在の最高買い値: ${bestBuy}円\n\n${limitInfoText}\n${systemStockText}\n\n${sellBoardText}${buyBoardText}`;

    // --- フォームの構築 ---
    const form = new ActionFormData()
        .title(`${config.name} 取引窓口`)
        .label(`現在の所持金: ${getMoney(player)} ¥\n`)
        .body(bodyContent)
        .button(`§a【成行買い】\n即時購入 (価格: ${bestSell}円)`)
        .button(`§e【指値買い】\n希望価格で買い注文を出す`)
        .button(`§c【成行売り】\n即時売却 (価格: ${bestBuy}円)`)
        .button(`§6【指値売り】\n希望価格で売り注文を出す`)
        .button(`§b【表を提示】\nチャット欄に全板情報を出力する`)
        .button(`§d【自分の注文をキャンセル】\n出品中の指値を取り下げます`);

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        const hasSellOrder = sellOrders.length > 0;
        const hasBuyOrder = buyOrders.length > 0;

        if (response.selection === 0) handleMarketBuy(player, itemId, bestSell, hasSellOrder);
        if (response.selection === 1) openLimitForm(player, itemId, "buy");
        if (response.selection === 2) handleMarketSell(player, itemId, bestBuy, hasBuyOrder);
        if (response.selection === 3) openLimitForm(player, itemId, "sell");
        
        // 【表を提示】ボタンの処理
        if (response.selection === 4) {
            player.sendMessage(`\n§6==============  ${config.name} 板情報一覧 ==============`);
            player.sendMessage(`§c■ 売り注文一覧 (価格が安い順)`);
            const sortedSells = aggregateOrders(sellOrders).sort((a, b) => a.price - b.price);
            if (sortedSells.length === 0) {
                player.sendMessage(` §8(現在、売り指値の出品はありません)`);
            } else {
                sortedSells.forEach(o => {
                    player.sendMessage(` §7・ §c${o.price}円 §7: §f${o.amount}個`);
                });
            }

            player.sendMessage(`§e■ 買い注文一覧 (価格が高い順)`);
            const sortedBuys = aggregateOrders(buyOrders).sort((a, b) => a.price - b.price);
            if (sortedBuys.length === 0) {
                player.sendMessage(` §8(現在、買い指値の出品はありません)`);
            } else {
                sortedBuys.forEach(o => {
                    player.sendMessage(` §7・ §e${o.price}円 §7: §f${o.amount}個`);
                });
            }
            // 🌟 チャット欄の最下部にもシステム在庫情報を追記しました
            player.sendMessage(`§7---------------------------------------------------\n${limitInfoText}\n${systemStockText}`);
            player.sendMessage(`§6===================================================\n`);
        }

        //  6番目のボタン（インデックス5）が押されたら、キャンセル画面を起動する
        if (response.selection === 5) {
            openCancelMenu(player, itemId);
        }
    });
}
// --- 4. [修正] [成行買い] の処理（個数指定 ＆ 連続自動マッチング版） ---
function handleMarketBuy(player, itemId, bestSell, hasOrder) {
    const config = MARKET_PRICES[itemId];
    
    // 最初に個数を聞くポップアップを挟む
    const amountForm = new ModalFormData()
        .title(`${config.name} - 成行購入`)
        .textField("購入したい個数を入力してください：", "例: 5");
        
    amountForm.show(player).then((response) => {
        if (response.canceled) return;
        let needed = parseInt(response.formValues[0]);
        if (isNaN(needed) || needed <= 0) {
            player.sendMessage("§c[取引所] 正しい個数を入力してください。");
            return;
        }

        const book = getOrderBook();
        let sellOrders = book.sell[itemId] || [];
        
        // 売り指値を「価格の安い順」にソート
        sellOrders.sort((a, b) => a.price - b.price);
        
        let totalCost = 0;
        let matchedCount = 0;
        const ordersToDelete = [];

        // 1. まずはプレイヤーの指値板から安い順にマッチング
        for (let i = 0; i < sellOrders.length; i++) {
            if (needed <= 0) break;
            let order = sellOrders[i];
            
            if (order.amount >= needed) {
                // その指値の在庫だけで足りる場合
                totalCost += needed * order.price;
                if (getMoney(player) < totalCost) {
                    player.sendMessage(`§c[取引所] 所持金が足りません。取引を中断しました。`);
                    return;
                }
                order.amount -= needed;
                player.runCommand(`scoreboard players add "${order.seller}" ${ECONOMY_SCORE_NAME} ${needed * order.price}`);
                matchedCount += needed;
                needed = 0;
            } else {
                // その指値を買い占めてもまだ足りない場合
                totalCost += order.amount * order.price;
                if (getMoney(player) < totalCost) {
                    player.sendMessage(`§c[取引所] 所持金が足りません。取引を中断しました。`);
                    return;
                }
                player.runCommand(`scoreboard players add "${order.seller}" ${ECONOMY_SCORE_NAME} ${order.amount * order.price}`);
                matchedCount += order.amount;
                needed -= order.amount;
                order.amount = 0;
            }
            if (order.amount === 0) ordersToDelete.push(i);
        }

        // 2. 板の注文をすべて買ってもまだ残量（needed）がある場合、システム在庫から公定最高価格で購入
        if (needed > 0) {
            const systemStock = getSystemStock(itemId);
            if (systemStock < needed) {
                player.sendMessage(`§c[取引所] 市場およびシステムの在庫が不足しています。購入可能残り: ${systemStock}個`);
                return;
            }
            totalCost += needed * config.buy;
            if (getMoney(player) < totalCost) {
                player.sendMessage(`§c[取引所] 所持金が足りません。購入をキャンセルしました。`);
                return;
            }
            changeSystemStock(itemId, -needed);
            player.sendMessage(`§e[取引所] 不足分の ${needed}個 はシステム（単価: ${config.buy}円）から購入しました。`);
            matchedCount += needed;
            needed = 0;
        }

        // 最終的な決済とお金の引き落とし、アイテム一括付与
        addMoney(player, -totalCost);
        player.runCommand(`give @s ${itemId} ${matchedCount}`);
        player.sendMessage(`§a[取引所] 取引成立！合計 ${matchedCount}個 の ${config.name} を ${totalCost}円 で成行購入しました。`);

        // 残量0になった指値をデータから削除して保存
        book.sell[itemId] = sellOrders.filter(o => o.amount > 0);
        saveOrderBook(book);
    });
}
// --- 5. [修正] [成行売り] の処理（個数指定 ＆ 連続自動マッチング版） ---
function handleMarketSell(player, itemId, price, hasOrder) {
    const config = MARKET_PRICES[itemId];
    
    const amountForm = new ModalFormData()
        .title(`${config.name} - 成行売却`)
        .textField("売却したい個数を入力してください：", "例: 5");
        
    amountForm.show(player).then((response) => {
        if (response.canceled) return;
        let toSell = parseInt(response.formValues[0]);
        if (isNaN(toSell) || toSell <= 0) {
            player.sendMessage("§c[取引所] 正しい個数を入力してください。");
            return;
        }

        if (!hasItemAmount(player, itemId, toSell)) {
            player.sendMessage(`§c[取引所] 売却するためのアイテムが不足しています。所持: ${toSell}個必要`);
            return;
        }

        const book = getOrderBook();
        let buyOrders = book.buy[itemId] || [];
        
        // 買い指値を「価格の高い順」にソート
        buyOrders.sort((a, b) => b.price - a.price);
        
        let totalEarnings = 0;
        let soldCount = 0;

        // 1. まずはプレイヤーの買い指値板に対して高い順に売却マッチング
        for (let i = 0; i < buyOrders.length; i++) {
            if (toSell <= 0) break;
            let order = buyOrders[i];
            
            if (order.amount >= toSell) {
                totalEarnings += toSell * order.price;
                player.runCommand(`give "${order.buyer}" ${itemId} ${toSell}`);
                soldCount += toSell;
                order.amount -= toSell;
                toSell = 0;
            } else {
                totalEarnings += order.amount * order.price;
                player.runCommand(`give "${order.buyer}" ${itemId} ${order.amount}`);
                soldCount += order.amount;
                toSell -= order.amount;
                order.amount = 0;
            }
        }

        // 2. 買い板の注文上限を超えてまだ残量（toSell）がある場合、システムへ公定最低価格で売却
        if (toSell > 0) {
            const systemStock = getSystemStock(itemId);
            const maxStock = config.maxStock ?? 1000;
            if (systemStock + toSell > maxStock) {
                player.sendMessage(`§c[取引所] システム倉庫が満杯になるため、残りの ${toSell}個 はシステムに売却できません。`);
                return;
            }
            totalEarnings += toSell * config.sell;
            changeSystemStock(itemId, toSell);
            player.sendMessage(`§e[取引所] 溢れた分の ${toSell}個 はシステム（単価: ${config.sell}円）へ自動売却されました。`);
            soldCount += toSell;
            toSell = 0;
        }

        // 最終的な決済（アイテム回収とお金の付与）
        removeItemAmount(player, itemId, soldCount);
        addMoney(player, totalEarnings);
        player.sendMessage(`§a[取引所] 取引成立！合計 ${soldCount}個 の ${config.name} を売却し、${totalEarnings}円 を獲得しました。`);

        // 残量0になった買い指値をデータから削除して保存
        book.buy[itemId] = buyOrders.filter(o => o.amount > 0);
        saveOrderBook(book);
    });
}

// --- 6. [修正] [指値注文] 入力画面（個数指定対応版） ---
function openLimitForm(player, itemId, type) {
    const typeName = type === "buy" ? "買い" : "売り";
    const config = MARKET_PRICES[itemId];

    const form = new ModalFormData()
        .title(`指値${typeName}注文の登録`)
        .textField(`1個あたりの希望価格を入力：\n(有効範囲: ${config.sell}円 〜 ${config.buy}円)`, "例: 250")
        .textField(`取引したい個数を半角数字で入力：`, "例: 10"); // 🌟 個数入力を追加

    form.show(player).then((response) => {
        if (response.canceled) return;
        const price = parseInt(response.formValues[0]);
        const amount = parseInt(response.formValues[1]);

        if (isNaN(price) || price <= 0 || isNaN(amount) || amount <= 0) {
            player.sendMessage("§c[取引所] 正しい数値を入力してください。");
            return;
        }

        if (price < config.sell || price > config.buy) {
            player.sendMessage(`§c[取引所] 注文エラー！価格は ${config.sell}円 から ${config.buy}円 の間で設定してください。`);
            return;
        }

        const book = getOrderBook();
        const totalCost = price * amount;

        if (type === "buy") {
            if (getMoney(player) < totalCost) {
                player.sendMessage(`§c[取引所] 所持金が不足しています。必要: ${totalCost}円`);
                return;
            }
            // 指定個数分のお金を一括ホールド
            addMoney(player, -totalCost);
            if (!book.buy[itemId]) book.buy[itemId] = [];
            
            // 板には【価格】と【残量個数】をセットで記憶させる
            book.buy[itemId].push({ buyer: player.name, price: price, amount: amount });
            player.sendMessage(`§a[取引所] 単価 ${price}円 で ${amount}個 の買い注文を市場に提示しました。`);
        } else {
            // 指定個数分のアイテムを持っているかチェック
            // (hasItem/removeItem関数は1個用なので、一括チェック用の簡易ロジックにしています)
            if (!hasItemAmount(player, itemId, amount)) {
                player.sendMessage(`§c[取引所] アイテムの所持数が不足しています。必要: ${amount}個`);
                return;
            }
            // 指定個数分のアイテムを一括ホールド
            removeItemAmount(player, itemId, amount);
            if (!book.sell[itemId]) book.sell[itemId] = [];
            book.sell[itemId].push({ seller: player.name, price: price, amount: amount });
            player.sendMessage(`§a[取引所] 単価 ${price}円 で ${amount}個 の売り注文を市場に提示しました。`);
        }

        saveOrderBook(book);
    });
}

// ========================================================
//  追加機能: 自分の指値キャンセル（マイページ）画面の処理
// ========================================================
function openCancelMenu(player, itemId) {
    const config = MARKET_PRICES[itemId];
    const book = getOrderBook();
    
    // 現在の板（オーダーブック）から、実行したプレイヤー自身の注文だけを抜き出す
    const mySells = (book.sell[itemId] || []).filter(o => o.seller === player.name);
    const myBuys = (book.buy[itemId] || []).filter(o => o.buyer === player.name);

    // 自分の注文が1つもない場合はメッセージを出して終了
    if (mySells.length === 0 && myBuys.length === 0) {
        player.sendMessage(`§c[取引所] 現在、あなたが ${config.name} 市場に出品している指値注文はありません。`);
        return;
    }

    const form = new ActionFormData()
        .title("注文キャンセル窓口")
        .body("取り下げたいあなたの注文を選択してください。\n(キャンセルすると拘束されていたアイテム・お金が即座に返却されます)");

    // どのボタンが押されたかを判定するためのマッピング用配列
    const itemMap = [];

    // プレイヤー本人の売り指値をボタンに並べる（赤色表示）
    mySells.forEach(o => {
        form.button(`§c【売り取消】\n価格: ${o.price}円 (1個分)`);
        itemMap.push({ type: "sell", order: o });
    });

    // プレイヤー本人の買い指値をボタンに並べる（黄色表示）
    myBuys.forEach(o => {
        form.button(`§e【買い取消】\n価格: ${o.price}円 (1個分)`);
        itemMap.push({ type: "buy", order: o });
    });

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        const selected = itemMap[response.selection];
        const currentBook = getOrderBook(); // 常に最新のデータを取得

        if (selected.type === "sell") {
            // 【売り指値の取り下げ】：板のリストからデータを消し、預かっていたアイテムを本人に返却
            const list = currentBook.sell[itemId] || [];
            const idx = list.findIndex(o => o.seller === player.name && o.price === selected.order.price);
            if (idx !== -1) {
                list.splice(idx, 1);
                player.runCommand(`give @s ${itemId} 1`);
                player.sendMessage(`§a[取引所] 指値売り注文を取り下げました。${config.name}を1個返却しました。`);
            }
        } else {
            // 【買い指値の取り下げ】：板のリストからデータを消し、預かっていたお金（先払い分）を本人に返却
            const list = currentBook.buy[itemId] || [];
            const idx = list.findIndex(o => o.buyer === player.name && o.price === selected.order.price);
            if (idx !== -1) {
                list.splice(idx, 1);
                addMoney(player, selected.order.price); // あなたの既存のお金追加関数を使用
                player.sendMessage(`§a[取引所] 指値買い注文を取り下げました。お金 ${selected.order.price}円 を返却しました。`);
            }
        }

        // 変更された板データをワールドに保存
        saveOrderBook(currentBook);
    });
}
// --- 🌟 [新規追加] 複数個のアイテムを一括で判定・消去するヘルパー ---
function hasItemAmount(player, itemId, amount) {
    const comp = player.getComponent("inventory");
    const container = comp.container;
    let count = 0;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId === itemId) {
            count += item.amount;
        }
    }
    return count >= amount;
}

// プレイヤーのインベントリから指定個数を確実に引く処理
function removeItemAmount(player, itemId, amount) {
    const comp = player.getComponent("inventory");
    const container = comp.container;
    let remainder = amount;
    for (let i = 0; i < container.size; i++) {
        if (remainder <= 0) break;
        const item = container.getItem(i);
        if (item && item.typeId === itemId) {
            if (item.amount > remainder) {
                item.amount -= remainder;
                container.setItem(i, item);
                remainder = 0;
            } else {
                remainder -= item.amount;
                container.setItem(i, undefined);
            }
        }
    }
}










// ============================================================
// 💰 オフライン完全対応：フェイクプレイヤー式マネーセーブシステム
// ============================================================

// 毎秒（20ティックごと）に、オンラインプレイヤーの「現在のマネー」を表示専用スコアへ同期する処理
system.runInterval(() => {
    try {
        const players = world.getAllPlayers();
        
        // 1. 本人のリアルタイムのお金オブジェクト（player_money）を取得
        const realObjective = world.scoreboard.getObjective("player_money");
        if (!realObjective) return;

        // 2. ログアウトしても名前が消えない、表示専用オブジェクト（money_view）を取得（無ければ自動作成）
        let viewObjective = world.scoreboard.getObjective("money_view");
        if (!viewObjective) {
            viewObjective = world.scoreboard.addObjective("money_view", "§l§e所持金ランキング");
        }

        // オンラインのプレイヤー全員のスコアをループ処理でフェイクプレイヤーへ転写
        for (const player of players) {
            try {
                // 本人の現在のリアルタイムのスコア（お金）を取得
                const currentScore = realObjective.getScore(player);
                if (currentScore === undefined) continue;

                // 解説にある通り、本人と誤認識されないよう頭に「§r」を付与したフェイク名を作成
                // 例: "Naotora4189" ➡️ "§rNaotora4189"
                const fakePlayerName = `§r${player.name}`;

                // 表示専用のオブジェクト（money_view）に、フェイクプレイヤー名でスコアを保存！
                // これにより、本人がいなくなってもこの名前とスコアはスコアボード内に永久に残り続けます
                viewObjective.setScore(fakePlayerName, currentScore);
            } catch (e) {}
        }
    } catch (e) {}
}, 20); // 20ティック（＝1秒）に1回、超軽量にバックグラウンドで自動同期


//プレイ時間
// 毎秒（20ティックごと）に、オンラインプレイヤーの「現在のマネー」を表示専用スコアへ同期する処理
system.runInterval(() => {
    try {
        const players = world.getAllPlayers();
        
        // 1. 本人のリアルタイムのお金オブジェクト（player_money）を取得
        const realObjective = world.scoreboard.getObjective("play_timer");
        if (!realObjective) return;
        // 2. ログアウトしても名前が消えない、表示専用オブジェクト（money_view）を取得（無ければ自動作成）
        let viewObjective = world.scoreboard.getObjective("play_timer_view");
        if (!viewObjective) {
            viewObjective = world.scoreboard.addObjective("play_timer_view", "§l§eプレイ時間ランキング（秒）");
        }

        // オンラインのプレイヤー全員のスコアをループ処理でフェイクプレイヤーへ転写
        for (const player of players) {
            try {
                // 本人の現在のリアルタイムのスコア（お金）を取得
                const currentScore = realObjective.getScore(player);
                if (currentScore === undefined) continue;

                // 解説にある通り、本人と誤認識されないよう頭に「§r」を付与したフェイク名を作成
                // 例: "Naotora4189" ➡️ "§rNaotora4189"
                const fakePlayerName = `§r${player.name}`;

                // 表示専用のオブジェクト（money_view）に、フェイクプレイヤー名でスコアを保存！
                // これにより、本人がいなくなってもこの名前とスコアはスコアボード内に永久に残り続けます
                viewObjective.setScore(fakePlayerName, currentScore);
            } catch (e) {}
        }
    } catch (e) {}
}, 20); // 20ティック（＝1秒）に1回、超軽量にバックグラウンドで自動同期







// ==========================================
// 📅 現実世界連動＆アイテム別個数制限型：公式買取所
// ==========================================

// 2. 曜日ごとにジャンルが切り替わる買取プール
export const SEVEN_DAYS_BUYBACK_MARKETS = {
    "月": {
        title: "§l§b【月曜セクター】海産物・トレジャー市場",
        desc: "§bサケやタラなどの魚介類や、釣りのお宝を高価買取中！",
        items: [
            { id: "minecraft:salmon", name: "生のサケ", buy: 150, sell: 30, buttonText: "§b生のサケ", initStock: 100, maxStock: 500, limit: 64,texture:"textures/items/fish_salmon_raw" },
            { id: "minecraft:cod", name: "生のタラ", buy: 120, sell: 25, buttonText: "§b生のタラ", initStock: 100, maxStock: 500, limit: 64,texture:"textures/items/fish_raw" },
            { id: "minecraft:nautilus_shell", name: "オウムガイの殻", buy: 2500, sell: 500, buttonText: "§3オウムガイの殻", initStock: 20, maxStock: 100, limit: 16,texture:"textures/items/nautilus"},
            { id: "minecraft:name_tag", name: "名札", buy: 2000, sell: 400, buttonText: "§f名札", initStock: 30, maxStock: 150, limit: 16,texture:"textures/items/name_tag" }
        ]
    },
    "火": {
        title: "§l§b【火曜セクター】海産物・トレジャー市場",
        desc: "§bサケやタラなどの魚介類や、釣りのお宝を高価買取中！",
        items: [
            { id: "minecraft:salmon", name: "生のサケ", buy: 150, sell: 30, buttonText: "§b生のサケ", initStock: 100, maxStock: 500, limit: 64,texture:"textures/items/fish_salmon_raw" },
            { id: "minecraft:cod", name: "生のタラ", buy: 120, sell: 25, buttonText: "§b生のタラ", initStock: 100, maxStock: 500, limit: 64,texture:"textures/items/fish_raw" },
            { id: "minecraft:nautilus_shell", name: "オウムガイの殻", buy: 2500, sell: 500, buttonText: "§3オウムガイの殻", initStock: 20, maxStock: 100, limit: 16,texture:"textures/items/nautilus"},
            { id: "minecraft:name_tag", name: "名札", buy: 2000, sell: 400, buttonText: "§f名札", initStock: 30, maxStock: 150, limit: 16,texture:"textures/items/name_tag" }
        ]
    },
    "水": {
        title: "§l§b【水曜セクター】海産物・トレジャー市場",
        desc: "§bサケやタラなどの魚介類や、釣りのお宝を高価買取中！",
        items: [
            { id: "minecraft:salmon", name: "生のサケ", buy: 150, sell: 30, buttonText: "§b生のサケ", initStock: 100, maxStock: 500, limit: 64,texture:"textures/items/fish_salmon_raw" },
            { id: "minecraft:cod", name: "生のタラ", buy: 120, sell: 25, buttonText: "§b生のタラ", initStock: 100, maxStock: 500, limit: 64,texture:"textures/items/fish_raw" },
            { id: "minecraft:nautilus_shell", name: "オウムガイの殻", buy: 2500, sell: 500, buttonText: "§3オウムガイの殻", initStock: 20, maxStock: 100, limit: 16,texture:"textures/items/nautilus"},
            { id: "minecraft:name_tag", name: "名札", buy: 2000, sell: 400, buttonText: "§f名札", initStock: 30, maxStock: 150, limit: 16,texture:"textures/items/name_tag" }
        ]
    },
    "木": {
        title: "§l§a【木曜セクター】新鮮大農園",
        desc: "§a小麦や根菜など、みずみずしい畑の収穫物を高価買取中！",
        items: [
            { id: "minecraft:wheat", name: "小麦", buy: 75, sell: 15, buttonText: "§a小麦", initStock: 500, maxStock: 2000, limit: 128,texture:"textures/items/wheat" },
            { id: "minecraft:carrot", name: "ニンジン", buy: 60, sell: 12, buttonText: "§aニンジン", initStock: 500, maxStock: 2000, limit: 128,texture:"textures/items/carrot" },
            { id: "minecraft:beetroot", name: "ビートルート", buy: 75, sell: 15, buttonText: "§cビートルート", initStock: 400, maxStock: 1500, limit: 96,texture:"textures/items/beetroot" },
            { id: "minecraft:potato", name: "ジャガイモ", buy: 60, sell: 12, buttonText: "§eジャガイモ", initStock: 500, maxStock: 2000, limit: 128,texture:"textures/items/potato" }
        ]
    },
    "金": {
        title: "§l§a【金曜セクター】新鮮大農園",
        desc: "§a小麦や根菜など、みずみずしい畑の収穫物を高価買取中！",
        items: [
            { id: "minecraft:wheat", name: "小麦", buy: 75, sell: 15, buttonText: "§a小麦", initStock: 500, maxStock: 2000, limit: 128,texture:"textures/items/wheat" },
            { id: "minecraft:carrot", name: "ニンジン", buy: 60, sell: 12, buttonText: "§aニンジン", initStock: 500, maxStock: 2000, limit: 128,texture:"textures/items/carrot" },
            { id: "minecraft:beetroot", name: "ビートルート", buy: 75, sell: 15, buttonText: "§cビートルート", initStock: 400, maxStock: 1500, limit: 96,texture:"textures/items/beetroot" },
            { id: "minecraft:potato", name: "ジャガイモ", buy: 60, sell: 12, buttonText: "§eジャガイモ", initStock: 500, maxStock: 2000, limit: 128,texture:"textures/items/potato" }
        ]
    },
    "土": {
        title: "§l§5【土曜セクター】黒鉄基本金属",
        desc: "§5石炭・銅・鉄・金などの基本資源やインゴットを高価買取中！",
        items: [
            { id: "minecraft:coal", name: "石炭", buy: 150, sell: 30, buttonText: "§8石炭", initStock: 500, maxStock: 2000, limit: 64,texture:"textures/items/coal" },
            { id: "minecraft:copper_ingot", name: "銅インゴット", buy: 150, sell: 30, buttonText: "§6銅インゴット", initStock: 500, maxStock: 2000, limit: 64,texture:"textures/items/copper_ingot" },
            { id: "minecraft:iron_ingot", name: "鉄インゴット", buy: 500, sell: 100, buttonText: "§f鉄インゴット", initStock: 300, maxStock: 1000, limit: 32,texture:"textures/items/iron_ingot" },
            { id: "minecraft:gold_ingot", name: "金インゴット", buy: 1000, sell: 200, buttonText: "§e金インゴット", initStock: 200, maxStock: 800, limit: 32,texture:"textures/items/gold_ingot" }
        ]
    },
    "日": {
        title: "§l§d【日曜セクター】神話・禁断の超希少資源",
        desc: "§d基本金属に加え、ネザライトやボス・古代都市のお宝を限界買取！",
        items: [
            { id: "minecraft:coal", name: "石炭", buy: 150, sell: 30, buttonText: "§8石炭", initStock: 500, maxStock: 2000, limit: 64,texture:"textures/items/coal" },
            { id: "minecraft:copper_ingot", name: "銅インゴット", buy: 150, sell: 30, buttonText: "§6銅インゴット", initStock: 500, maxStock: 2000, limit: 64,texture:"textures/items/copper_ingot" },
            { id: "minecraft:iron_ingot", name: "鉄インゴット", buy: 500, sell: 100, buttonText: "§f鉄インゴット", initStock: 300, maxStock: 1000, limit: 32,texture:"textures/items/iron_ingot" },
            { id: "minecraft:gold_ingot", name: "金インゴット", buy: 1000, sell: 200, buttonText: "§e金インゴット", initStock: 200, maxStock: 800, limit: 32,texture:"textures/items/gold_ingot" },
            { id: "minecraft:netherite_ingot", name: "ネザライトインゴット", buy: 60000, sell: 12000, buttonText: "§5ネザライトインゴット", initStock: 10, maxStock: 50, limit: 2,texture:"textures/items/netherite_ingot" },
            { id: "minecraft:wither_skeleton_skull", name: "ウィザースケルトンの頭蓋骨", buy: 20000, sell: 4000, buttonText: "§8ウィザースケルトンの頭蓋骨", initStock: 15, maxStock: 60, limit: 4,texture:"textures/gui/newgui/mob_effects/wither_effect" },
            { id: "minecraft:end_crystal", name: "エンドクリスタル", buy: 17500, sell: 3500, buttonText: "§dエンドクリスタル", initStock: 15, maxStock: 60, limit: 4,texture:"textures/items/end_crystal" },
            { id: "minecraft:recovery_compass", name: "リカバリーコンパス", buy: 30000, sell: 6000, buttonText: "§bリカバリーコンパス", initStock: 10, maxStock: 40, limit: 2,texture:"textures/items/recovery_compass_item" }
        ]
    }
};


/**
 * 日本時間(JST)の日付文字列と曜日オブジェクトを返すヘルパー関数
 */
function getJSTDateTimeInfo() {
    const days = ["日", "月", "火", "水", "木", "金", "土"];
    const now = new Date();
    const jstOffset = 9 * 60 * 60 * 1000;
    const jstDate = new Date(now.getTime() + jstOffset);
    
    return {
        dateStr: `${jstDate.getUTCFullYear()}-${jstDate.getUTCMonth() + 1}-${jstDate.getUTCDate()}`,
        dayName: days[jstDate.getUTCDay()]
    };
}

/**
 * プレイヤーが本日特定のアイテムを何個売ったかカウント・管理するシステム
 */
function getPlayerDailySoldAmount(player, itemId, currentDateStr) {
    const propertyKey = `buyback_sold_${itemId}`;
    const rawData = player.getDynamicProperty(propertyKey) ?? "";
    
    if (!rawData) return 0;
    try {
        const parsed = JSON.parse(rawData);
        if (parsed.date === currentDateStr) {
            return parsed.amount ?? 0;
        }
    } catch (e) {}
    return 0;
}

function savePlayerDailySoldAmount(player, itemId, currentDateStr, newAmount) {
    const propertyKey = `buyback_sold_${itemId}`;
    const data = { date: currentDateStr, amount: newAmount };
    player.setDynamicProperty(propertyKey, JSON.stringify(data));
}

/**
 * スマホメニューから呼ばれる窓口（現実世界の今日の曜日フォームへ直行）
 */
export function openOfficialBuybackMenu(player) {
    const timeInfo = getJSTDateTimeInfo();
    openSpecificDayMarket(player, timeInfo.dayName, timeInfo.dateStr);
}

/**
- 現実世界の指定された曜日フォームをチェストUIで表示する関数
 */
function openSpecificDayMarket(player, dayKey, currentDateStr) {
    const market = SEVEN_DAYS_BUYBACK_MARKETS[dayKey];
    if (!market) {
        player.sendMessage("§c[買取エラー] 本日の市場データの読み込みに失敗しました。");
        return;
    }

    // 18スロットのチェストフォームを作成
    const form = new ChestFormData("18")
        .title(market.title);

    const slotMap = {};

    // 1行目の中央（スロット4）にプレイヤーの所持金や市場説明を表示
    form.button(
        4,
        "§e§l本日のセクター情報",
        [
            `§f所持金: §a${getMoney(player).toLocaleString()} ¥`,
            `§7本日: §b${dayKey}曜日`,
            `§7方針: §f${market.desc}`,
            "",
            `§c⚠️ 1日の買取上限あり（毎日0時リセット）`
        ],
        "minecraft:gold_nugget"
    );

    // 1行目の空きスロットを灰色のガラス板で装飾（クリックで再読み込み）
    for (let i = 0; i < 9; i++) {
        if (i === 4) continue;
        form.button(i, " ", [], "minecraft:gray_stained_glass_pane");
        slotMap[i] = "reload";
    }

    // 2行目（スロット9〜）に買取対象アイテムを配置
    let lastItemSlot = 8;

    market.items.forEach((item, index) => {
        const slot = index + 9; // スロット9以降に配置
        if (slot >= 17) return; // 17番は戻るボタン用に空ける

        const invCount = getItemCount(player, item.id);
        const alreadySold = getPlayerDailySoldAmount(player, item.id, currentDateStr);
        const remainingLimit = Math.max(0, item.limit - alreadySold);

        // 上限に達しているかどうかで表示や色を変更
        const isLimitReached = remainingLimit === 0;
        const statusColor = isLimitReached ? "§8§m" : "§f";

        form.button(
            slot,
            `${statusColor}${item.name}`,
            [
                `§e買取単価: ${(item.sell ?? 0).toLocaleString()} ¥`,
                `§7あなたの所持数: ${invCount} 個`,
                `§7本日の残り買取枠: ${remainingLimit} / ${item.limit} 個`,
                "",
                isLimitReached ? "§c§l[本日の上限に達しました]" : "§a▶ クリックして売却する"
            ],
            item.texture
        );

        slotMap[slot] = item;
        lastItemSlot = slot;
    });

    // アイテムの次からスロット16までの隙間にも、上段と同じ灰色のガラス板を設置
    for (let slot = lastItemSlot + 1; slot < 17; slot++) {
        form.button(slot, " ", [], "minecraft:gray_stained_glass_pane");
        slotMap[slot] = "reload";
    }

    // スマートフォンに戻るボタン（スロット17）
    form.button(
        17,
        "§c§lスマートフォンに戻る",
        ["§7メニューのホーム画面に戻ります"],
        "minecraft:barrier"
    );

    form.show(player).then((response) => {
        if (response.canceled) return;

        // 戻るボタンが押された場合
        if (response.selection === 17) {
            show_smartphone_menu(player);
            return;
        }
        // 金塊が押された場合
        if (response.selection === 4) {
            openSpecificDayMarket(player, dayKey, currentDateStr);
            return;
        }
        const selected = slotMap[response.selection];

        // 灰色のガラス板が押された場合は再度このメニューを開く
        if (selected === "reload") {
            openSpecificDayMarket(player, dayKey, currentDateStr);
            return;
        }

        // 選択されたスロットに対応するアイテムがあれば売却スライダーへ進む
        if (selected) {
            openBuybackSlider(player, dayKey, currentDateStr, selected);
        }
    }).catch(err => player.sendMessage("エラー: " + err.message));
}

/**
 * 数量選択スライダーUI（アイテム固有の上限値を超えないように自動セーフティブレーキ）
 */
function openBuybackSlider(player, dayKey, currentDateStr, item) {
    const invCount = getItemCount(player, item.id);
    const alreadySold = getPlayerDailySoldAmount(player, item.id, currentDateStr);
    
    // アイテムごとの個別上限（item.limit）から残り枠を計算
    const remainingLimit = Math.max(0, item.limit - alreadySold);

    if (remainingLimit <= 0) {
        player.sendMessage(`§c[制限エラー] 「${item.name}」の本日分の買取上限（${item.limit}個）に達しています。§r`);
        player.runCommand("playsound note.bass @s");
        return;
    }

    if (invCount <= 0) {
        player.sendMessage(`§c[買取エラー] 売却するためのアイテム「${item.name}」をインベントリに持っていません。§r`);
        player.runCommand("playsound note.bass @s");
        return;
    }

    // スライダーの最大値を「手持ち数」と「アイテム固有の残り制限数」の小さい方に制限
    const maxWithLimit = Math.min(invCount, remainingLimit);

    const form = new ui.ModalFormData();
    form.title(`${item.name} の買取精算`);
    form.label(`商品: ${item.name}\n単価: ${item.price} ¥ / 手持ち数: ${invCount} 個\n§e本日売却済み: ${alreadySold} / ${item.limit} 個§r`);
    form.slider(`売却する個数 (本日上限まであと ${remainingLimit} 個)`, 1, maxWithLimit,);

    form.show(player).then((response) => {
        if (response.canceled) {
            openSpecificDayMarket(player, dayKey, currentDateStr);
            return;
        }

        const [_, countVal] = response.formValues;
        const sellAmount = Math.floor(countVal);
        const totalPrice = sellAmount * item.sell;

        const req = [{ id: item.id, amount: sellAmount }];
        if (checkAndConsumeItems(player, req)) {
            addMoney(player, totalPrice);
            
            const newSoldTotal = alreadySold + sellAmount;
            savePlayerDailySoldAmount(player, item.id, currentDateStr, newSoldTotal);
            
            player.sendMessage(`§a[公式買取] ${item.name} を ${sellAmount} 個売却し、口座に §e${totalPrice} ¥§a が振り込まれました！`);
            player.runCommand("playsound random.orb @s ~ ~ ~ 1 1.4");
            } else {
            player.sendMessage("§c[買取エラー] アイテムの回収に失敗しました。");
            }
            system.run(() => {
            openSpecificDayMarket(player, dayKey, currentDateStr);
            });
            });
            }






world.beforeEvents.playerBreakBlock.subscribe((event) => {
    const { player, block } = event;

    if (block.typeId === "minecraft:structure_void") {
        if (!player) return;

        // ゲームモードを安全に取得
        let rawMode = player.gameMode;
        if (typeof player.getGameMode === "function") {
            rawMode = player.getGameMode();
        }

        if (rawMode && typeof rawMode === "string") {
            const currentMode = rawMode.toLowerCase();

            // 1. プレイヤーが「サバイバルモード」かどうか
            if (currentMode === "survival") {
                
                // 2. さらに「op」というタグを持って「いない」かどうかを判定
                if (!player.hasTag("op")) {
                    
                    // サバイバルで、かつopタグがない人だけ破壊をキャンセル！
                    event.cancel = true;
                }
            }
        }
    }
});

// ====================================================================
//  💼 【地味に高めコスト】ギルド転職所・職業切り替えシステム
// ====================================================================

// 4職業ごとの必要素材コストの定義
const DETAILED_JOB_COSTS = {
    miner: [
        { id: "minecraft:cobblestone", amount: 256, name: "丸石" },
        { id: "minecraft:coal", amount: 64, name: "石炭" }
    ],
    hunter: [
        { id: "minecraft:rotten_flesh", amount: 128, name: "腐った肉" },
        { id: "minecraft:bone", amount: 64, name: "骨" }
    ],
    farmer: [
        { id: "minecraft:wheat", amount: 128, name: "小麦" },
        { id: "minecraft:sugar_cane", amount: 64, name: "サトウキビ" }
    ],
    crafter: [
        { id: "minecraft:iron_ingot", amount: 32, name: "鉄インゴット" },
        { id: "minecraft:oak_log", amount: 64, name: "オークの原木" }
    ]
};

export function show_job_menu(player) {
    const form = new ActionFormData();
    form.title("§e§lギルド転職所");
    form.body("転向したい職業を選択してください。\n※別の職業に切り替えても、これまでの各職業レベル（XP）は内部に永久に保存されます！\n\n⚠️転職時には右記の『職人素材コスト』がインベントリから消費されます。");

    // ボタンの順番とインデックスを正確に一致させるため、農家(farmer)も含めるか、インデックスを詰めてください
    form.button("§6マイナー (採掘師) に転職\n§8【コスト】丸石×256 / 石炭×64");
    form.button("§cハンター (討伐職) に転職\n§8【コスト】腐った肉×128 / 骨×64");
    form.button("§aファーマー (農家) に転職\n§8【コスト】小麦×128 / サトウキビ×64");
    form.button("§bクラフター (匠職人) に転職\n§8【コスト】鉄インゴット×32 / オークの原木×64");

    form.show(player).then((response) => {
        if (response.canceled) return;

        let selectedJobKey = "";
        let targetTag = "";
        let jobDisplayName = "";

        // ボタンの選択インデックス（0, 1, 2, 3）に対応付け
        switch (response.selection) {
            case 0: selectedJobKey = "miner"; targetTag = "job_miner"; jobDisplayName = "§6マイナー(採掘師)"; break;
            case 1: selectedJobKey = "hunter"; targetTag = "job_hunter"; jobDisplayName = "§cハンター(討伐職)"; break;
            case 2: selectedJobKey = "farmer"; targetTag = "job_farmer"; jobDisplayName = "§aファーマー(農家)"; break;
            case 3: selectedJobKey = "crafter"; targetTag = "job_crafter"; jobDisplayName = "§bクラフター(匠の職人)"; break;
            default: return;
        }

        // すでにその職業についている場合は弾く
        if (player.hasTag(targetTag)) {
            player.sendMessage(`§c[ギルド通知] あなたはすでに ${jobDisplayName} です。`);
            player.playSound("note.bass");
            return;
        }

        const requirements = DETAILED_JOB_COSTS[selectedJobKey];

        // 1. まず「何が何個足りないか」を正確に計算・チェックする
        const missingItems = getMissingItems(player, requirements);
        if (missingItems.length > 0) {
            player.sendMessage(`§c【転職失敗】素材コストが足りません！`);
            for (const m of missingItems) {
                player.sendMessage(`§c・${m.name} が §eあと ${m.amount}個 §c必要です。`);
            }
            player.playSound("note.bass");
            return;
        }

        // 2. 素材が足りているのでインベントリから一括消費する
        if (!consumeItems(player, requirements)) {
            player.sendMessage(`§c【転職失敗】素材の消費処理に失敗しました。`);
            player.playSound("note.bass");
            return;
        }

        // 3. 古い職業タグを安全にリセット
        const allJobTags = ["job_miner", "job_hunter", "job_farmer", "job_crafter"];
        for (const tag of allJobTags) {
            if (player.hasTag(tag)) player.removeTag(tag);
        }

        // 新しい職業タグを付与
        player.addTag(targetTag);
        player.sendMessage(`§a【ギルド就職完了】今日からあなたの本職は ${jobDisplayName} です！誇りを持って励みましょう！`);
        player.playSound("random.levelup", { volume: 1.0, pitch: 1.2 });

    }).catch(err => console.warn(err));
}

/**
 * プレイヤーのインベントリを走査し、不足しているアイテムと個数をリストアップする関数
 */
function getMissingItems(player, requirements) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (!container) return requirements; // コンテナが取れない場合は全不足扱い

    let missing = [];

    for (const req of requirements) {
        let playerHasCount = 0;
        for (let i = 0; i < container.size; i++) {
            const item = container.getItem(i);
            if (item && item.typeId === req.id) {
                playerHasCount += item.amount;
            }
        }

        if (playerHasCount < req.amount) {
            missing.push({
                name: req.name,
                amount: req.amount - playerHasCount
            });
        }
    }
    return missing;
}

/**
 * 条件クリア後に安全にインベントリから素材を消費する関数
 */
function consumeItems(player, requirements) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (!container) return false;

    // 念のため二重チェック
    for (const req of requirements) {
        let playerHasCount = 0;
        for (let i = 0; i < container.size; i++) {
            const item = container.getItem(i);
            if (item && item.typeId === req.id) {
                playerHasCount += item.amount;
            }
        }
        if (playerHasCount < req.amount) return false;
    }

    // 実際の消費処理
    for (const req of requirements) {
        let remainingToConsume = req.amount;
        for (let i = 0; i < container.size; i++) {
            if (remainingToConsume <= 0) break;
            const item = container.getItem(i);
            if (item && item.typeId === req.id) {
                if (item.amount <= remainingToConsume) {
                    remainingToConsume -= item.amount;
                    container.setItem(i, undefined); // スロットを空にする
                } else {
                    item.amount -= remainingToConsume;
                    container.setItem(i, item);
                    remainingToConsume = 0;
                }
            }
        }
    }
    return true;
}

world.afterEvents.entityHurt.subscribe((event) => {
    const target = event.hurtEntity;
    const attacker = event.damageSource.damagingEntity;

    if (!target || !attacker) return;
    if (target.typeId !== "minecraft:player" || attacker.typeId !== "minecraft:player") return;

    const nationA = getPlayerNation(target.name);
    const nationB = getPlayerNation(attacker.name);

    // 同じ国のプレイヤー同士なら攻撃を無効化（誤爆防止）
    if (nationA && nationA === nationB) {
        event.cancel = true; // キャンセル処理
        attacker.sendMessage("§c同じ国のメンバーには攻撃できません！");
    }
});

